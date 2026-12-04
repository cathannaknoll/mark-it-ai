// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { pgliteDb, type Db } from './db';
import { parseFile } from './parse';
import { chunkParsed } from './chunk';
import { approveDocument, createFileDocument, createUrlDocument, deleteDocument, processJob, queueReindex, validateMeta, type PipelineDeps } from './pipeline';
import { libraryRetriever } from './retriever';
import { checkUrl, isPrivateAddress, safeFetch, UrlRefused } from './url';
import { fakeEmbedder, minimalDocx, minimalPdf, minimalPptx, minimalXlsx } from './fixtures';

const MIG = join(__dirname, '../../supabase/migrations');
let db: Db;
const files = new Map<string, Uint8Array>();
const deps = (): PipelineDeps => ({
  db,
  embedder: fakeEmbedder(),
  loadFile: async (p) => files.get(p)!,
  fetchUrl: async () => ({ finalUrl: 'https://example.org/report', contentType: 'text/html', body: new TextEncoder().encode('<html><title>Example report</title><body><p>Lifecycle email programs lift repeat purchase rates.</p><script>evil()</script></body></html>'), lastModified: null }),
});
const meta = (title: string) => ({ title, usageRights: 'public' as const, publisher: 'Test Publisher', publishedLabel: '2026' });

beforeAll(async () => {
  const pg = new PGlite({ extensions: { vector } });
  for (const f of readdirSync(MIG).sort()) await pg.exec(readFileSync(join(MIG, f), 'utf8'));
  db = pgliteDb(pg);
}, 60_000);

describe('parsers (A4)', () => {
  it('PDF', async () => expect((await parseFile(minimalPdf('Pipeline velocity benchmark'), 'pdf')).text).toContain('Pipeline velocity benchmark'));
  it('DOCX', async () => expect((await parseFile(await minimalDocx(['Brand lift study', 'Second para']), 'docx')).text).toMatch(/Brand lift study[\s\S]*Second para/));
  it('PPTX with notes', async () => {
    const p = await parseFile(await minimalPptx([['Title slide'], ['Churn drivers', 'Onboarding gaps']], { 2: 'Say this out loud' }), 'pptx');
    expect(p.sections.map((s) => s.label)).toEqual(['Slide 1', 'Slide 2']);
    expect(p.sections[1].text).toContain('Speaker notes: Say this out loud');
  });
  it('XLSX rows keep their headers', async () => {
    const p = await parseFile(await minimalXlsx([['Metric', 'Value'], ['Open rate', 21.5]]), 'xlsx');
    expect(p.text).toContain('Metric: Open rate; Value: 21.5');
  });
  it('CSV', async () => expect((await parseFile(new TextEncoder().encode('Channel,CAC\nPaid search,410\n'), 'csv')).text).toContain('Channel: Paid search; CAC: 410'));
  it('TXT', async () => expect((await parseFile(new TextEncoder().encode('plain notes'), 'txt')).text).toBe('plain notes'));
  it('rejects empty documents with a clear error', async () => {
    await expect(parseFile(new TextEncoder().encode('   '), 'txt')).rejects.toThrow(/No readable text/);
  });
});

describe('chunking', () => {
  it('splits long sections, keeps location, overlaps', () => {
    const para = 'Marketing mix modeling estimates channel contribution. '.repeat(200);
    const chunks = chunkParsed({ text: para, sections: [{ label: 'Page 3', text: para }] }, { targetTokens: 200, overlapTokens: 20 });
    expect(chunks.length).toBeGreaterThan(5);
    expect(chunks.every((c) => c.location === 'Page 3' && c.content.length <= 820 + 100)).toBe(true);
  });
});

describe('pipeline (A5)', () => {
  it('indexes, gates on approval, dedupes and versions', async () => {
    files.set('a/v1.docx', await minimalDocx(['Freight shippers respond to quarterly business reviews with higher retention.']));
    const { documentId, jobId } = await createFileDocument(db, meta('Retention study'), { storagePath: 'a/v1.docx', mimeType: '' }, null);
    const r1 = await processJob(jobId, deps());
    expect(r1).toMatchObject({ status: 'indexed', version: 1 });

    const retriever = libraryRetriever(db, fakeEmbedder());
    expect(await retriever.retrieve('quarterly business reviews retention')).toEqual([]); // pending
    expect(await approveDocument(db, documentId, '00000000-0000-0000-0000-000000000001')).toBe(true);
    const hits = await retriever.retrieve('quarterly business reviews retention');
    expect(hits[0].source).toMatchObject({ title: 'Retention study', origin: 'library', published: '2026' });

    // Identical content uploaded again is linked, not re-indexed.
    files.set('b/copy.docx', await minimalDocx(['Freight  shippers respond to quarterly business reviews with higher retention.']));
    const dup = await createFileDocument(db, meta('Copy'), { storagePath: 'b/copy.docx', mimeType: '' }, null);
    expect(await processJob(dup.jobId, deps())).toEqual({ status: 'duplicate', duplicateOf: documentId });

    // Reindex with no change keeps version and approval.
    const same = await queueReindex(db, documentId);
    expect(await processJob(same, deps())).toMatchObject({ status: 'indexed', version: 1, changed: false });
    expect((await retriever.retrieve('quarterly business reviews')).length).toBeGreaterThan(0);

    // Changed content: version 2, back to pending, old version never served.
    files.set('a/v1.docx', await minimalDocx(['Updated finding: proactive outreach reduces churn among regional carriers.']));
    const changed = await queueReindex(db, documentId);
    expect(await processJob(changed, deps())).toMatchObject({ status: 'indexed', version: 2, changed: true });
    expect(await retriever.retrieve('quarterly business reviews')).toEqual([]);
    await approveDocument(db, documentId, '00000000-0000-0000-0000-000000000001');
    const v2 = await retriever.retrieve('proactive outreach churn');
    expect(v2[0].text).toContain('proactive outreach');
    expect(await retriever.retrieve('quarterly business reviews')).toEqual([]);
    const versions = await db.query(`select version from document_versions where document_id = $1 order by version`, [documentId]);
    expect(versions.map((v) => v.version)).toEqual([1, 2]);

    await deleteDocument(db, documentId);
    expect(await retriever.retrieve('proactive outreach churn')).toEqual([]);
  });

  it('records parse failures on the document and job', async () => {
    files.set('c/bad.pdf', new TextEncoder().encode('not a pdf'));
    const { documentId, jobId } = await createFileDocument(db, meta('Broken'), { storagePath: 'c/bad.pdf', mimeType: 'application/pdf' }, null);
    const r = await processJob(jobId, deps());
    expect(r.status).toBe('failed');
    const [doc] = await db.query<{ status: string; error: string }>(`select status, error from knowledge_documents where id = $1`, [documentId]);
    expect(doc.status).toBe('failed');
    expect(doc.error).toMatch(/Could not read this PDF/);
  });

  it('ingests approved URLs as HTML text without scripts', async () => {
    const { documentId, jobId } = await createUrlDocument(db, { ...meta('https://example.org/report') }, 'https://example.org/report', null);
    expect(await processJob(jobId, deps())).toMatchObject({ status: 'indexed' });
    const [doc] = await db.query<{ title: string }>(`select title from knowledge_documents where id = $1`, [documentId]);
    expect(doc.title).toBe('Example report');
    const chunks = await db.query<{ content: string }>(`select content from knowledge_chunks where document_id = $1`, [documentId]);
    expect(chunks[0].content).not.toContain('evil');
  });

  it('validates metadata', () => {
    expect(validateMeta({ title: '', usageRights: 'public' })).toMatch(/title/);
    expect(validateMeta({ title: 'x' })).toMatch(/usage rights/);
    expect(validateMeta({ title: 'x', usageRights: 'public', publishedOn: '2026' })).toMatch(/YYYY-MM-DD/);
    expect(validateMeta({ title: 'x', usageRights: 'restricted' })).toBeNull();
  });
});

describe('URL safety (A6)', () => {
  const allow = ['example.org'];
  const pub = async () => ['93.184.216.34'];
  it('refuses http, IPs, other domains, credentials and private DNS', async () => {
    await expect(checkUrl('http://example.org/x', allow, pub)).rejects.toThrow(UrlRefused);
    await expect(checkUrl('https://93.184.216.34/x', allow, pub)).rejects.toThrow(/IP address/);
    await expect(checkUrl('https://evil.com/x', allow, pub)).rejects.toThrow(/approved domain/);
    await expect(checkUrl('https://example.org.evil.com/x', allow, pub)).rejects.toThrow(/approved domain/);
    await expect(checkUrl('https://u:p@example.org/x', allow, pub)).rejects.toThrow(/credentials/);
    await expect(checkUrl('https://example.org/x', allow, async () => ['10.0.0.5'])).rejects.toThrow(/private/);
    await expect(checkUrl('https://example.org/x', [], pub)).rejects.toThrow(/approved domain/);
    expect((await checkUrl('https://www.example.org/x#frag', allow, pub)).toString()).toBe('https://www.example.org/x');
  });
  it('classifies private addresses', () => {
    for (const ip of ['127.0.0.1', '10.1.1.1', '172.16.0.1', '192.168.1.1', '169.254.169.254', '::1', 'fd00::1', '::ffff:127.0.0.1', '100.64.0.1']) expect(isPrivateAddress(ip), ip).toBe(true);
    for (const ip of ['8.8.8.8', '2606:4700::1111']) expect(isPrivateAddress(ip), ip).toBe(false);
  });
  it('re-checks redirects and caps size', async () => {
    const redirect = (async () => new Response(null, { status: 302, headers: { location: 'https://internal.corp/' } })) as unknown as typeof fetch;
    await expect(safeFetch('https://example.org/a', allow, { resolve: pub, fetchImpl: redirect })).rejects.toThrow(/approved domain/);
    const big = (async () => new Response('x'.repeat(2000))) as unknown as typeof fetch;
    await expect(safeFetch('https://example.org/a', allow, { resolve: pub, fetchImpl: big, maxBytes: 1000 })).rejects.toThrow(/size limit/);
    const ok = (async () => new Response('hello', { headers: { 'content-type': 'text/plain' } })) as unknown as typeof fetch;
    expect(new TextDecoder().decode((await safeFetch('https://example.org/a', allow, { resolve: pub, fetchImpl: ok })).body)).toBe('hello');
  });
});
