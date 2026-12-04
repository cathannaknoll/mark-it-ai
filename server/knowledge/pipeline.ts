import type { Db } from './db';
import type { Embedder } from './embed';
import { toPgVector } from './embed';
import { chunkParsed } from './chunk';
import { contentHash } from './hash';
import { detectKind, htmlToText, parseFile, ParseError, type FileKind } from './parse';
import { UrlRefused, type Fetched } from './url';

export type UsageRights = 'public' | 'licensed_commercial' | 'internal_only' | 'restricted';

export interface DocumentMeta {
  title: string;
  publisher?: string | null;
  authors?: string[];
  category?: string | null;
  tags?: string[];
  industry?: string | null;
  geography?: string | null;
  companySize?: string | null;
  sample?: string | null;
  methodology?: string | null;
  publishedOn?: string | null;
  publishedLabel?: string | null;
  usageRights: UsageRights;
  licenseNote?: string | null;
}

const META_COLUMNS: [keyof DocumentMeta, string][] = [
  ['title', 'title'], ['publisher', 'publisher'], ['authors', 'authors'], ['category', 'category'], ['tags', 'tags'],
  ['industry', 'industry'], ['geography', 'geography'], ['companySize', 'company_size'], ['sample', 'sample'],
  ['methodology', 'methodology'], ['publishedOn', 'published_on'], ['publishedLabel', 'published_label'],
  ['usageRights', 'usage_rights'], ['licenseNote', 'license_note'],
];

export function metaColumns(meta: Partial<DocumentMeta>): { cols: string[]; vals: unknown[] } {
  const cols: string[] = [];
  const vals: unknown[] = [];
  for (const [k, c] of META_COLUMNS) {
    if (meta[k] !== undefined) { cols.push(c); vals.push(meta[k]); }
  }
  return { cols, vals };
}

const USAGE: UsageRights[] = ['public', 'licensed_commercial', 'internal_only', 'restricted'];

/** Validates admin-entered metadata. Returns an error message or null. */
export function validateMeta(m: Partial<DocumentMeta>): string | null {
  if (!m.title || !m.title.trim()) return 'A title is required.';
  if (m.title.length > 300) return 'Title is too long.';
  if (!m.usageRights || !USAGE.includes(m.usageRights)) return 'Choose the usage rights for this source.';
  if (m.publishedOn && !/^\d{4}-\d{2}-\d{2}$/.test(m.publishedOn)) return 'Publication date must be YYYY-MM-DD.';
  return null;
}

async function createDocument(db: Db, meta: DocumentMeta, extra: Record<string, unknown>, createdBy: string | null) {
  const { cols, vals } = metaColumns(meta);
  const extraCols = Object.keys(extra);
  const all = [...cols, ...extraCols, 'created_by'];
  const params = [...vals, ...Object.values(extra), createdBy];
  const [doc] = await db.query<{ id: string }>(
    `insert into knowledge_documents (${all.join(', ')}) values (${all.map((_, i) => `$${i + 1}`).join(', ')}) returning id`,
    params,
  );
  const [job] = await db.query<{ id: string }>(`insert into ingestion_jobs (document_id, kind) values ($1, 'ingest') returning id`, [doc.id]);
  return { documentId: doc.id, jobId: job.id };
}

export function createFileDocument(db: Db, meta: DocumentMeta, file: { storagePath: string; mimeType: string }, createdBy: string | null) {
  return createDocument(db, meta, { source_type: 'file', storage_path: file.storagePath, mime_type: file.mimeType }, createdBy);
}

export async function createUrlDocument(db: Db, meta: DocumentMeta, url: string, createdBy: string | null) {
  const existing = await db.query<{ id: string }>(`select id from knowledge_documents where source_url = $1 and deleted_at is null`, [url]);
  if (existing.length) {
    const [job] = await db.query<{ id: string }>(`insert into ingestion_jobs (document_id, kind) values ($1, 'reindex') returning id`, [existing[0].id]);
    return { documentId: existing[0].id, jobId: job.id, existing: true };
  }
  return { ...(await createDocument(db, meta, { source_type: 'url', source_url: url }, createdBy)), existing: false };
}

export async function queueReindex(db: Db, documentId: string) {
  const [job] = await db.query<{ id: string }>(`insert into ingestion_jobs (document_id, kind) values ($1, 'reindex') returning id`, [documentId]);
  await db.query(`update knowledge_documents set status = 'queued', error = null, updated_at = now() where id = $1`, [documentId]);
  return job.id;
}

export interface PipelineDeps {
  db: Db;
  embedder: Embedder | null;
  loadFile: (storagePath: string) => Promise<Uint8Array>;
  fetchUrl: (url: string) => Promise<Fetched>;
}

export type JobOutcome =
  | { status: 'indexed'; version: number; chunks: number; changed: boolean }
  | { status: 'duplicate'; duplicateOf: string }
  | { status: 'failed'; error: string };

interface DocRow {
  id: string;
  source_type: 'file' | 'url' | 'drive';
  storage_path: string | null;
  source_url: string | null;
  mime_type: string | null;
  title: string;
  current_version: number;
  content_hash: string | null;
  deleted_at: string | null;
}

async function setStatus(db: Db, docId: string, jobId: string, status: string, error: string | null = null) {
  await db.query(`update knowledge_documents set status = $2::ingestion_status, error = $3, updated_at = now() where id = $1`, [docId, status, error]);
  await db.query(
    `update ingestion_jobs set status = $2::ingestion_status, error = $3, started_at = coalesce(started_at, now()),
       finished_at = case when $2::text in ('indexed', 'failed') then now() else null end where id = $1`,
    [jobId, status, error],
  );
}

/**
 * Parse, dedupe, chunk, embed and index one job. Identical content is linked
 * to the existing document; changed content creates a new version, and only
 * the current version is retrievable. A content change resets approval to
 * pending so new material is always reviewed before it reaches the product.
 */
export async function processJob(jobId: string, d: PipelineDeps): Promise<JobOutcome> {
  const [job] = await d.db.query<{ document_id: string; attempts: number }>(
    `update ingestion_jobs set attempts = attempts + 1, started_at = now(), status = 'parsing' where id = $1 returning document_id, attempts`,
    [jobId],
  );
  if (!job) return { status: 'failed', error: 'Job not found.' };
  const [doc] = await d.db.query<DocRow>(`select * from knowledge_documents where id = $1`, [job.document_id]);
  if (!doc || doc.deleted_at) {
    await d.db.query(`update ingestion_jobs set status = 'failed', error = 'Document was deleted.', finished_at = now() where id = $1`, [jobId]);
    return { status: 'failed', error: 'Document was deleted.' };
  }
  try {
    await setStatus(d.db, doc.id, jobId, 'parsing');
    let bytes: Uint8Array;
    let kind: FileKind | null;
    let publishedHint: string | null = null;
    if (doc.source_type === 'url') {
      const got = await d.fetchUrl(doc.source_url!);
      bytes = got.body;
      kind = detectKind(new URL(got.finalUrl).pathname, got.contentType) ?? 'html';
      publishedHint = got.lastModified;
      if (kind === 'html' && doc.title === doc.source_url) {
        const t = htmlToText(new TextDecoder().decode(bytes)).title;
        if (t) await d.db.query(`update knowledge_documents set title = $2 where id = $1`, [doc.id, t.slice(0, 300)]);
      }
    } else {
      bytes = await d.loadFile(doc.storage_path!);
      kind = detectKind(doc.storage_path!, doc.mime_type);
    }
    if (!kind) throw new ParseError('This file type is not supported.');
    const parsed = await parseFile(bytes, kind);
    const hash = contentHash(parsed.text);

    const dup = await d.db.query<{ id: string; title: string }>(
      `select id, title from knowledge_documents where content_hash = $1 and id <> $2 and deleted_at is null limit 1`,
      [hash, doc.id],
    );
    if (dup.length) {
      const msg = `Duplicate of "${dup[0].title}". Not indexed.`;
      await d.db.query(`update knowledge_documents set status = 'failed', error = $2, deleted_at = now(), updated_at = now() where id = $1`, [doc.id, msg]);
      await d.db.query(`update ingestion_jobs set status = 'failed', error = $2, finished_at = now() where id = $1`, [jobId, msg]);
      return { status: 'duplicate', duplicateOf: dup[0].id };
    }

    const unchanged = doc.content_hash === hash && doc.current_version > 0;
    const version = unchanged ? doc.current_version : doc.current_version + 1;
    const chunks = chunkParsed(parsed);
    await setStatus(d.db, doc.id, jobId, 'embedding');
    let vectors: (number[] | null)[] = chunks.map(() => null);
    if (d.embedder) vectors = await d.embedder.embed(chunks.map((c) => `${doc.title}\n${c.location}\n${c.content}`));

    await d.db.query(`delete from knowledge_chunks where document_id = $1 and version = $2`, [doc.id, version]);
    for (const [i, c] of chunks.entries()) {
      await d.db.query(
        `insert into knowledge_chunks (document_id, version, chunk_index, content, token_count, embedding, embedding_model, metadata)
         values ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [doc.id, version, c.index, c.content, c.tokenCount, vectors[i] ? toPgVector(vectors[i]!) : null, d.embedder?.model ?? null, JSON.stringify({ location: c.location })],
      );
    }
    if (!unchanged) {
      await d.db.query(
        `insert into document_versions (document_id, version, content_hash, storage_path, byte_size, char_count, chunk_count)
         values ($1, $2, $3, $4, $5, $6, $7)`,
        [doc.id, version, hash, doc.storage_path, bytes.byteLength, parsed.text.length, chunks.length],
      );
    } else {
      await d.db.query(`update document_versions set chunk_count = $3 where document_id = $1 and version = $2`, [doc.id, version, chunks.length]);
    }
    await d.db.query(
      `update knowledge_documents set current_version = $2, content_hash = $3,
         approval_status = case when $4::boolean then approval_status else 'pending'::approval_status end,
         approved_at = case when $4::boolean then approved_at else null end,
         approved_by = case when $4::boolean then approved_by else null end,
         published_label = coalesce(published_label, $5), updated_at = now()
       where id = $1`,
      [doc.id, version, hash, unchanged, publishedHint ? new Date(publishedHint).toISOString().slice(0, 10) : null],
    );
    await setStatus(d.db, doc.id, jobId, 'indexed');
    return { status: 'indexed', version, chunks: chunks.length, changed: !unchanged };
  } catch (e) {
    const msg = e instanceof ParseError || e instanceof UrlRefused ? e.message : `Ingestion failed: ${(e as Error).message.slice(0, 300)}`;
    await setStatus(d.db, doc.id, jobId, 'failed', msg);
    return { status: 'failed', error: msg };
  }
}

/** Claim queued jobs oldest first (used by the background function). */
export async function nextJobs(db: Db, limit = 5): Promise<string[]> {
  const rows = await db.query<{ id: string }>(
    `select id from ingestion_jobs where status = 'queued' and attempts < 3 order by created_at limit $1`,
    [limit],
  );
  return rows.map((r) => r.id);
}

export async function approveDocument(db: Db, id: string, adminId: string, licenseNote?: string | null) {
  if (licenseNote !== undefined) await db.query(`update knowledge_documents set license_note = $2 where id = $1`, [id, licenseNote]);
  const rows = await db.query<{ id: string }>(
    `update knowledge_documents set approval_status = 'approved', approved_by = $2, approved_at = now(), rejected_reason = null, updated_at = now()
     where id = $1 and deleted_at is null and status = 'indexed' returning id`,
    [id, adminId],
  );
  return rows.length === 1;
}

export async function rejectDocument(db: Db, id: string, reason: string) {
  await db.query(
    `update knowledge_documents set approval_status = 'rejected', rejected_reason = $2, approved_at = null, approved_by = null, updated_at = now() where id = $1`,
    [id, reason.slice(0, 500)],
  );
}

/** Soft delete: removed from retrieval immediately; chunks are dropped. */
export async function deleteDocument(db: Db, id: string) {
  await db.query(`update knowledge_documents set deleted_at = now(), updated_at = now() where id = $1`, [id]);
  await db.query(`delete from knowledge_chunks where document_id = $1`, [id]);
}
