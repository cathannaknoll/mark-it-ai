import { randomUUID } from 'node:crypto';
import type { Db } from '../knowledge/db';
import { detectKind, MAX_FILE_BYTES } from '../knowledge/parse';
import {
  approveDocument, createFileDocument, createUrlDocument, deleteDocument, metaColumns, queueReindex, rejectDocument, validateMeta, type DocumentMeta,
} from '../knowledge/pipeline';
import { checkUrl, UrlRefused, type Resolver } from '../knowledge/url';
import { authenticateAdmin, type TokenVerifier } from './auth';
import { checkConfig, readiness } from '../config-check';
import type { FileStorage } from './storage';

export interface AdminDeps {
  db: Db;
  verify: TokenVerifier;
  bootstrapEmails: string[];
  requireMfa?: boolean;
  storage: FileStorage | null;
  urlAllowlist: string[];
  /** Starts the background ingester. Fire and forget. */
  kick: () => Promise<void>;
  resolve?: Resolver;
}

type Res = { status: number; body: unknown };
const ok = (body: unknown = { ok: true }): Res => ({ status: 200, body });
const bad = (message: string, status = 400): Res => ({ status, body: { error: message } });
const UUID = /^[0-9a-f-]{36}$/i;

const DOC_FIELDS = `id, title, publisher, authors, source_type, source_url, mime_type, category, tags, industry, geography, company_size, sample,
  methodology, published_on, published_label, usage_rights, license_note, approval_status, approved_at, rejected_reason, status, error,
  current_version, created_at, updated_at`;

function readMeta(raw: unknown): Partial<DocumentMeta> {
  const m = (raw ?? {}) as Record<string, unknown>;
  const str = (k: string, max = 500) => (typeof m[k] === 'string' && (m[k] as string).trim() ? (m[k] as string).trim().slice(0, max) : null);
  const arr = (k: string) => (Array.isArray(m[k]) ? (m[k] as unknown[]).filter((x): x is string => typeof x === 'string').map((x) => x.trim().slice(0, 80)).filter(Boolean).slice(0, 20) : []);
  return {
    title: str('title', 300) ?? undefined,
    publisher: str('publisher', 200),
    authors: arr('authors'),
    category: str('category', 80),
    tags: arr('tags'),
    industry: str('industry', 120),
    geography: str('geography', 120),
    companySize: str('companySize', 120),
    sample: str('sample', 300),
    methodology: str('methodology', 1000),
    publishedOn: str('publishedOn', 10),
    publishedLabel: str('publishedLabel', 40),
    usageRights: (str('usageRights', 40) ?? undefined) as DocumentMeta['usageRights'],
    licenseNote: str('licenseNote', 1000),
  };
}

const safeName = (n: string) => n.normalize('NFKD').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').slice(-120) || 'file';

export async function handleAdmin(req: Request, d: AdminDeps): Promise<Res> {
  const auth = await authenticateAdmin(req, d);
  if (!auth.ok) return bad(auth.message, auth.status);
  const admin = auth.admin;
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/api\/admin\/?/, '').split('/').filter(Boolean);
  const body = req.method === 'GET' || req.method === 'DELETE' ? {} : ((await req.json().catch(() => ({}))) as Record<string, unknown>);
  const needAdmin = () => (admin.role !== 'admin' ? bad('Only administrators can do this.', 403) : null);

  try {
    // GET /me
    if (parts[0] === 'me') return ok({ email: admin.email, role: admin.role });
    // GET /config: readiness by variable name and format. Never returns values.
    if (parts[0] === 'config' && req.method === 'GET') {
      const items = checkConfig();
      return ok({ ...readiness(items), items });
    }

    if (parts[0] === 'documents') {
      const id = parts[1];
      if (id && !UUID.test(id) && id !== 'upload' && id !== 'url') return bad('Unknown document.', 404);

      if (req.method === 'GET' && !id) {
        const rows = await d.db.query(
          `select ${DOC_FIELDS} from knowledge_documents where deleted_at is null
             and ($1::text is null or status::text = $1) and ($2::text is null or approval_status::text = $2)
             and ($3::text is null or title ilike '%' || $3 || '%' or publisher ilike '%' || $3 || '%' or category ilike '%' || $3 || '%')
           order by updated_at desc limit 500`,
          [url.searchParams.get('status'), url.searchParams.get('approval'), url.searchParams.get('q')?.slice(0, 100) ?? null],
        );
        return ok({ documents: rows });
      }
      if (req.method === 'GET' && id) {
        const [doc] = await d.db.query(`select ${DOC_FIELDS} from knowledge_documents where id = $1`, [id]);
        if (!doc) return bad('Unknown document.', 404);
        const versions = await d.db.query(`select version, content_hash, byte_size, char_count, chunk_count, created_at from document_versions where document_id = $1 order by version desc`, [id]);
        const jobs = await d.db.query(`select id, kind, status, attempts, error, created_at, finished_at from ingestion_jobs where document_id = $1 order by created_at desc limit 20`, [id]);
        return ok({ document: doc, versions, jobs });
      }

      // POST /documents/upload: create the record and a signed upload URL for the private bucket.
      if (req.method === 'POST' && id === 'upload') {
        if (!d.storage) return bad('File storage is not configured.', 503);
        if (body.confirmAuthorized !== true) return bad('Confirm that you are authorized to use this source in a commercial product.');
        const meta = readMeta(body.meta);
        const err = validateMeta(meta);
        if (err) return bad(err);
        const filename = typeof body.filename === 'string' ? body.filename : '';
        const mimeType = typeof body.mimeType === 'string' ? body.mimeType.slice(0, 120) : '';
        const size = typeof body.size === 'number' ? body.size : 0;
        const kind = detectKind(filename, mimeType);
        if (!kind || kind === 'html') return bad('Supported files: PDF, DOCX, PPTX, XLSX, CSV and TXT.');
        if (size <= 0 || size > MAX_FILE_BYTES) return bad('Files must be under 25 MB.');
        const storagePath = `${randomUUID()}/${safeName(filename)}`;
        const created = await createFileDocument(d.db, meta as DocumentMeta, { storagePath, mimeType }, admin.userId);
        const upload = await d.storage.createSignedUploadUrl(storagePath);
        return ok({ ...created, storagePath, upload });
      }
      // POST /documents/url
      if (req.method === 'POST' && id === 'url') {
        if (body.confirmAuthorized !== true) return bad('Confirm that you are authorized to use this source in a commercial product.');
        const raw = typeof body.url === 'string' ? body.url.trim() : '';
        let checked: URL;
        try { checked = await checkUrl(raw, d.urlAllowlist, d.resolve); } catch (e) { return bad(e instanceof UrlRefused ? e.message : 'Invalid URL.'); }
        const meta = readMeta({ ...(body.meta as object), title: (body.meta as Record<string, unknown>)?.title || checked.toString() });
        const err = validateMeta(meta);
        if (err) return bad(err);
        const created = await createUrlDocument(d.db, meta as DocumentMeta, checked.toString(), admin.userId);
        await d.kick().catch(() => {});
        return ok(created);
      }
      if (!id) return bad('Not found.', 404);

      if (req.method === 'POST' && parts[2] === 'uploaded') {
        await d.kick().catch(() => {});
        return ok();
      }
      if (req.method === 'POST' && parts[2] === 'reindex') {
        const jobId = await queueReindex(d.db, id);
        await d.kick().catch(() => {});
        return ok({ jobId });
      }
      if (req.method === 'POST' && parts[2] === 'approve') {
        const denied = needAdmin(); if (denied) return denied;
        const note = typeof body.licenseNote === 'string' ? body.licenseNote.trim().slice(0, 1000) : undefined;
        try {
          const done = await approveDocument(d.db, id, admin.userId, note);
          if (!done) return bad('Only indexed documents can be approved.', 409);
        } catch (e) {
          const msg = (e as Error).message;
          if (msg.includes('internal_never_commercial')) return bad('Internal-only sources can never be approved for the product.', 409);
          if (msg.includes('licensed_needs_note')) return bad('Add a license note that records the permission before approving restricted or licensed research.', 409);
          throw e;
        }
        return ok();
      }
      if (req.method === 'POST' && parts[2] === 'reject') {
        const denied = needAdmin(); if (denied) return denied;
        await rejectDocument(d.db, id, typeof body.reason === 'string' && body.reason.trim() ? body.reason : 'Not approved');
        return ok();
      }
      if (req.method === 'PATCH') {
        const meta = readMeta({ ...body });
        const keep = Object.fromEntries(Object.entries(meta).filter(([k, v]) => k in (body as object) && v !== undefined));
        if ('usageRights' in keep || 'licenseNote' in keep) {
          // Changing rights or license sends the document back for approval.
          await d.db.query(`update knowledge_documents set approval_status = 'pending', approved_at = null, approved_by = null where id = $1`, [id]);
        }
        const { cols, vals } = metaColumns(keep);
        if (!cols.length) return bad('Nothing to update.');
        await d.db.query(`update knowledge_documents set ${cols.map((c, i) => `${c} = $${i + 2}`).join(', ')}, updated_at = now() where id = $1`, [id, ...vals]);
        return ok();
      }
      if (req.method === 'DELETE') {
        const denied = needAdmin(); if (denied) return denied;
        const [doc] = await d.db.query<{ storage_path: string | null }>(`select storage_path from knowledge_documents where id = $1`, [id]);
        await deleteDocument(d.db, id);
        if (doc?.storage_path && d.storage) await d.storage.remove(doc.storage_path).catch(() => {});
        return ok();
      }
    }

    if (parts[0] === 'benchmarks') {
      const id = parts[1];
      if (id && !UUID.test(id)) return bad('Unknown benchmark.', 404);
      if (req.method === 'GET') return ok({ benchmarks: await d.db.query(`select * from benchmarks order by updated_at desc limit 1000`) });
      const b = body;
      const fields: Record<string, unknown> = {};
      const s = (k: string, max = 300) => (typeof b[k] === 'string' && (b[k] as string).trim() ? (b[k] as string).trim().slice(0, max) : null);
      for (const k of ['metric', 'currency', 'period', 'geography', 'industry', 'company_size', 'sample', 'methodology', 'source_url', 'publisher', 'published_label', 'license_note', 'notes']) if (k in b) fields[k] = s(k, k === 'methodology' || k === 'notes' ? 1000 : 300);
      if ('value' in b) fields.value = typeof b.value === 'number' && Number.isFinite(b.value) ? b.value : null;
      if ('unit' in b) fields.unit = s('unit');
      if ('usage_rights' in b) fields.usage_rights = s('usage_rights');
      if ('source_document_id' in b) fields.source_document_id = typeof b.source_document_id === 'string' && UUID.test(b.source_document_id) ? b.source_document_id : null;
      if (fields.source_url && !/^https:\/\//.test(String(fields.source_url))) return bad('Source URL must start with https://');
      if (req.method === 'POST' && !id) {
        for (const k of ['metric', 'value', 'unit', 'publisher', 'published_label']) if (fields[k] == null) return bad(`${k.replace('_', ' ')} is required.`);
        const cols = Object.keys(fields);
        const [row] = await d.db.query(`insert into benchmarks (${cols.join(', ')}, created_by) values (${cols.map((_, i) => `$${i + 1}`).join(', ')}, $${cols.length + 1}) returning id`, [...Object.values(fields), admin.userId]);
        return ok(row);
      }
      if (req.method === 'PATCH' && id) {
        const cols = Object.keys(fields);
        if (!cols.length) return bad('Nothing to update.');
        await d.db.query(`update benchmarks set ${cols.map((c, i) => `${c} = $${i + 2}`).join(', ')}, approval_status = 'pending', updated_at = now() where id = $1`, [id, ...Object.values(fields)]);
        return ok();
      }
      if (req.method === 'POST' && id && parts[2] === 'approve') {
        const denied = needAdmin(); if (denied) return denied;
        try {
          await d.db.query(`update benchmarks set approval_status = 'approved', updated_at = now() where id = $1`, [id]);
        } catch (e) {
          if ((e as Error).message.includes('internal_never_commercial')) return bad('Internal-only benchmarks can never be approved for the product.', 409);
          throw e;
        }
        return ok();
      }
      if (req.method === 'DELETE' && id) {
        const denied = needAdmin(); if (denied) return denied;
        await d.db.query(`delete from benchmarks where id = $1`, [id]);
        return ok();
      }
    }

    if (parts[0] === 'insights' && req.method === 'GET') {
      const [counts] = await d.db.query(`select
          count(*) filter (where deleted_at is null) as documents,
          count(*) filter (where deleted_at is null and approval_status = 'approved' and status = 'indexed') as live,
          count(*) filter (where deleted_at is null and approval_status = 'pending') as pending,
          count(*) filter (where deleted_at is null and status = 'failed') as failed
        from knowledge_documents`);
      const gaps = await d.db.query(`select * from knowledge_gaps_summary limit 50`);
      const [research] = await d.db.query(`select research_spend_this_month() as spend, coalesce(sum(searches), 0) as searches, count(*) as runs from research_runs where created_at >= date_trunc('month', now())`);
      const [answers] = await d.db.query(`select count(*) as answers, coalesce(avg(knowledge_hits), 0) as avg_knowledge_hits, coalesce(sum(citations), 0) as citations,
          count(*) filter (where knowledge_hits = 0) as no_knowledge from answer_events where created_at >= now() - interval '30 days'`);
      const [fb] = await d.db.query(`select count(*) as ratings, coalesce(avg(rating), 0) as avg_rating, count(*) filter (where rating <= 2) as low from feedback where created_at >= now() - interval '30 days'`);
      return ok({ counts, gaps, research, answers, feedback: fb });
    }

    return bad('Not found.', 404);
  } catch (e) {
    console.error('admin_error', (e as Error).message);
    return bad('Something went wrong. Try again.', 500);
  }
}
