// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { pgliteDb, type Db } from '../knowledge/db';
import * as ws from './store';

let db: Db;
const owner = '00000000-0000-0000-0000-00000000aaaa';
const stranger = '00000000-0000-0000-0000-00000000bbbb';

beforeAll(async () => {
  const pg = new PGlite({ extensions: { vector } });
  for (const f of readdirSync(join(__dirname, '../../supabase/migrations')).sort()) await pg.exec(readFileSync(join(__dirname, '../../supabase/migrations', f), 'utf8'));
  db = pgliteDb(pg);
}, 60_000);

describe('configurable prompts', () => {
  it('versions drafts and keeps one active version per key', async () => {
    const v1 = await ws.draftPrompt(db, { key: 'mode.challenge', kind: 'mode', mode: 'challenge', title: 'Challenge', body: 'Test the assumptions.' }, null);
    const v2 = await ws.draftPrompt(db, { key: 'mode.challenge', kind: 'mode', mode: 'challenge', title: 'Challenge', body: 'Test assumptions and name the riskiest one.' }, null);
    expect([v1.version, v2.version]).toEqual([1, 2]);
    expect(await ws.activePrompts(db, { mode: 'challenge' })).toEqual([]);
    await ws.activatePrompt(db, v1.id, owner);
    await ws.activatePrompt(db, v2.id, owner);
    const active = await ws.activePrompts(db, { mode: 'challenge' });
    expect(active.map((p) => p.version)).toEqual([2]);
  });
});

describe('customer context, projects and memory across stages', () => {
  it('carries confirmed memory and project history from Research into Model, and ignores unconfirmed proposals', async () => {
    const acct = await ws.createAccount(db, 'Test Co', owner);
    expect(await ws.memberRole(db, acct, owner)).toBe('owner');
    expect(await ws.memberRole(db, acct, stranger)).toBeNull();
    await ws.updateContext(db, acct, { industry: 'LTL freight', objectives: ['Grow SMB share'], kpis: ['Win rate'] }, owner);

    const project = await ws.createProject(db, acct, { title: 'SMB growth plan' }, owner);
    const research = await ws.startConversation(db, { accountId: acct, userId: owner, projectId: project, mode: 'research', clientId: 'c1' });
    await ws.appendMessage(db, research, { role: 'user', mode: 'research', question: 'Size the SMB market' });
    await ws.appendMessage(db, research, { role: 'assistant', mode: 'research', answer: { blocks: [{ type: 'prose', text: 'finding' }] }, answerId: 'a1' });

    await ws.rememberFromCustomer(db, acct, { kind: 'fact', content: 'Average shipment value is known internally', projectId: project }, owner);
    const proposed = await ws.proposeMemory(db, acct, { kind: 'assumption', content: 'SMB churn is higher', projectId: project, mode: 'model' });
    await ws.proposeMemory(db, acct, { kind: 'decision', content: 'Research only note', projectId: project, mode: 'research' });

    let ctx = await ws.workingContext(db, { accountId: acct, projectId: project, mode: 'model' });
    expect(ctx.context).toMatchObject({ industry: 'LTL freight', objectives: ['Grow SMB share'] });
    expect(ctx.memory.map((m) => m.content)).toEqual(['Average shipment value is known internally']);
    expect(ctx.recent.map((r) => r.mode)).toEqual(['research', 'research']);

    await ws.reviewMemory(db, acct, proposed, 'confirmed');
    ctx = await ws.workingContext(db, { accountId: acct, projectId: project, mode: 'model' });
    expect(ctx.memory.map((m) => m.content)).toContain('SMB churn is higher');

    await ws.forgetMemory(db, acct, proposed);
    ctx = await ws.workingContext(db, { accountId: acct, projectId: project, mode: 'model' });
    expect(ctx.memory.map((m) => m.content)).not.toContain('SMB churn is higher');

    // Another account cannot touch this account's memory.
    const other = await ws.createAccount(db, 'Other', stranger);
    const [{ id: itemId }] = await db.query<{ id: string }>(`select id from memory_items where account_id = $1 and status = 'confirmed' and deleted_at is null limit 1`, [acct]);
    await ws.forgetMemory(db, other, itemId);
    expect((await ws.workingContext(db, { accountId: acct, projectId: project, mode: 'build' })).memory).toHaveLength(1);
  });

  it('enforces ownership and shape in the database', async () => {
    await expect(db.query(`insert into conversations (mode) values ('general')`)).rejects.toThrow(/conversation_owner/);
    const acct = await ws.createAccount(db, 'Shape', owner);
    await expect(db.query(`insert into memory_items (account_id, kind, content, source, status) values ($1, 'fact', 'x', 'customer', 'proposed')`, [acct])).rejects.toThrow(/customer_items_confirmed/);
    const conv = await ws.startConversation(db, { subjectKey: 'v:abc', clientId: 'local-1' });
    await expect(db.query(`insert into conversation_messages (conversation_id, role) values ($1, 'user')`, [conv])).rejects.toThrow(/message_shape/);
  });

  it('keeps RLS on for every workspace table', async () => {
    const r = await db.query<{ relname: string; relrowsecurity: boolean }>(
      `select relname, relrowsecurity from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace`,
    );
    expect(r.filter((x) => !x.relrowsecurity)).toEqual([]);
  });
});
