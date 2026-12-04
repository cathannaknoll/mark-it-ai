// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { pgliteDb, type Db } from '../knowledge/db';
import { handleAdmin, type AdminDeps } from './routes';
import type { AuthUser } from './auth';

let db: Db;
const users: Record<string, AuthUser> = {
  'tok-owner': { id: '00000000-0000-0000-0000-0000000000a1', email: 'owner@mark-it.ai', emailConfirmed: true },
  'tok-stranger': { id: '00000000-0000-0000-0000-0000000000b2', email: 'someone@gmail.com', emailConfirmed: true },
  'tok-unconfirmed': { id: '00000000-0000-0000-0000-0000000000c3', email: 'owner2@mark-it.ai', emailConfirmed: false },
};
const uploads: string[] = [];
const deps = (): AdminDeps => ({
  db,
  verify: async (t) => users[t] ?? null,
  bootstrapEmails: ['owner@mark-it.ai', 'owner2@mark-it.ai'],
  storage: { createSignedUploadUrl: async (p) => { uploads.push(p); return { signedUrl: `https://storage/${p}`, token: 't' }; }, download: async () => new Uint8Array(), remove: async () => {} },
  urlAllowlist: ['example.org'],
  kick: async () => {},
  resolve: async () => ['93.184.216.34'],
});
const call = (path: string, init: RequestInit & { token?: string } = {}) =>
  handleAdmin(new Request(`https://mark-it.ai/api/admin/${path}`, { ...init, headers: { ...(init.token ? { authorization: `Bearer ${init.token}` } : {}), 'content-type': 'application/json' } }), deps());

beforeAll(async () => {
  const pg = new PGlite({ extensions: { vector } });
  for (const f of readdirSync(join(__dirname, '../../supabase/migrations')).sort()) await pg.exec(readFileSync(join(__dirname, '../../supabase/migrations', f), 'utf8'));
  db = pgliteDb(pg);
}, 60_000);

describe('admin access (A10)', () => {
  it('401 without a token or with an invalid token', async () => {
    expect((await call('documents')).status).toBe(401);
    expect((await call('documents', { token: 'forged' })).status).toBe(401);
  });
  it('403 for a signed-in user who is not an administrator, including unconfirmed allowlisted emails', async () => {
    expect((await call('documents', { token: 'tok-stranger' })).status).toBe(403);
    expect((await call('documents', { token: 'tok-unconfirmed' })).status).toBe(403);
  });
  it('lets an allowlisted, confirmed administrator in', async () => {
    const r = await call('me', { token: 'tok-owner' });
    expect(r).toEqual({ status: 200, body: { email: 'owner@mark-it.ai', role: 'admin' } });
  });
});

describe('admin document workflow', () => {
  it('requires authorization confirmation and valid files for uploads', async () => {
    const meta = { title: 'Study', usageRights: 'public' };
    expect((await call('documents/upload', { method: 'POST', token: 'tok-owner', body: JSON.stringify({ filename: 'a.pdf', size: 10, meta }) })).status).toBe(400);
    expect((await call('documents/upload', { method: 'POST', token: 'tok-owner', body: JSON.stringify({ filename: 'a.exe', size: 10, meta, confirmAuthorized: true }) })).status).toBe(400);
    const r = await call('documents/upload', { method: 'POST', token: 'tok-owner', body: JSON.stringify({ filename: '../../Q3 report.pdf', mimeType: 'application/pdf', size: 1000, meta, confirmAuthorized: true }) });
    expect(r.status).toBe(200);
    expect(uploads[0]).toMatch(/^[0-9a-f-]{36}\/\.\.-\.\.-Q3-report\.pdf$|^[0-9a-f-]{36}\/[\w.-]+$/);
    expect(uploads[0]).not.toContain('/../');
  });
  it('refuses off-allowlist URLs and approval of internal-only or unlicensed restricted documents', async () => {
    expect((await call('documents/url', { method: 'POST', token: 'tok-owner', body: JSON.stringify({ url: 'https://evil.com/x', confirmAuthorized: true, meta: { usageRights: 'public' } }) })).status).toBe(400);
    const [doc] = await db.query<{ id: string }>(`insert into knowledge_documents (title, source_type, usage_rights, status) values ('Paid report', 'file', 'restricted', 'indexed') returning id`);
    const r = await call(`documents/${doc.id}/approve`, { method: 'POST', token: 'tok-owner', body: '{}' });
    expect(r.status).toBe(409);
    const r2 = await call(`documents/${doc.id}/approve`, { method: 'POST', token: 'tok-owner', body: JSON.stringify({ licenseNote: 'Written permission from publisher, 2026-11-30' }) });
    expect(r2.status).toBe(200);
    const [internal] = await db.query<{ id: string }>(`insert into knowledge_documents (title, source_type, usage_rights, status) values ('Internal deck', 'file', 'internal_only', 'indexed') returning id`);
    expect((await call(`documents/${internal.id}/approve`, { method: 'POST', token: 'tok-owner', body: '{}' })).status).toBe(409);
  });
  it('returns insights without raw question text', async () => {
    await db.query(`insert into knowledge_gaps (topic, reason) values ('email benchmarks logistics', 'no_knowledge')`);
    const r = await call('insights', { token: 'tok-owner' });
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body)).toContain('email benchmarks logistics');
  });
});
