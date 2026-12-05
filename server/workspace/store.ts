import type { Db } from '../knowledge/db';

/**
 * Persistent workspace: prompts, customer context, strategy projects,
 * conversations and memory. Every read and write is scoped by account on the
 * server; the browser never queries these tables.
 */
export type Mode = 'research' | 'challenge' | 'model' | 'build' | 'general';
export const MODES: Mode[] = ['research', 'challenge', 'model', 'build', 'general'];

export interface CustomerContext {
  companyName?: string | null;
  industry?: string | null;
  geography?: string | null;
  companySize?: string | null;
  businessModel?: string | null;
  objectives?: string[];
  kpis?: string[];
  constraints?: string[];
  competitors?: string[];
  budgetNotes?: string | null;
  notes?: string | null;
}

// ---------- Prompts ----------
export async function activePrompts(db: Db, filter: { kind?: string; mode?: Mode } = {}) {
  return db.query<{ key: string; kind: string; mode: Mode | null; title: string; body: string; sort_order: number; version: number }>(
    `select key, kind, mode, title, body, sort_order, version from prompt_templates
     where status = 'active' and ($1::text is null or kind::text = $1) and ($2::text is null or mode::text = $2 or mode is null)
     order by sort_order, key`,
    [filter.kind ?? null, filter.mode ?? null],
  );
}

/** Saves a new draft version of a prompt key. */
export async function draftPrompt(db: Db, p: { key: string; kind: string; mode?: Mode | null; title: string; body: string; sortOrder?: number; notes?: string }, by: string | null) {
  const [row] = await db.query<{ id: string; version: number }>(
    `insert into prompt_templates (key, kind, mode, title, body, sort_order, notes, created_by, version)
     values ($1, $2::prompt_kind, $3::alfie_mode, $4, $5, $6, $7, $8,
       coalesce((select max(version) from prompt_templates where key = $1), 0) + 1)
     returning id, version`,
    [p.key, p.kind, p.mode ?? null, p.title, p.body, p.sortOrder ?? 0, p.notes ?? null, by],
  );
  return row;
}

/** Activates one version; the previous active version of that key is retired. */
export async function activatePrompt(db: Db, id: string, by: string) {
  const [p] = await db.query<{ key: string }>(`select key from prompt_templates where id = $1`, [id]);
  if (!p) return false;
  await db.query(`update prompt_templates set status = 'retired', updated_at = now() where key = $1 and status = 'active'`, [p.key]);
  await db.query(`update prompt_templates set status = 'active', activated_by = $2, activated_at = now(), updated_at = now() where id = $1`, [id, by]);
  return true;
}

// ---------- Accounts and context ----------
export async function createAccount(db: Db, name: string, ownerUserId: string) {
  const [a] = await db.query<{ id: string }>(`insert into customer_accounts (name) values ($1) returning id`, [name]);
  await db.query(`insert into account_members (account_id, user_id, role) values ($1, $2, 'owner')`, [a.id, ownerUserId]);
  await db.query(`insert into customer_context (account_id, updated_by) values ($1, $2)`, [a.id, ownerUserId]);
  return a.id;
}

/** Ownership check used by every account-scoped call. */
export async function memberRole(db: Db, accountId: string, userId: string): Promise<string | null> {
  const [m] = await db.query<{ role: string }>(
    `select m.role from account_members m join customer_accounts a on a.id = m.account_id
     where m.account_id = $1 and m.user_id = $2 and a.deleted_at is null`,
    [accountId, userId],
  );
  return m?.role ?? null;
}

const CTX_COLS: [keyof CustomerContext, string, 'text' | 'json'][] = [
  ['companyName', 'company_name', 'text'], ['industry', 'industry', 'text'], ['geography', 'geography', 'text'], ['companySize', 'company_size', 'text'],
  ['businessModel', 'business_model', 'text'], ['objectives', 'objectives', 'json'], ['kpis', 'kpis', 'json'], ['constraints', 'constraints', 'json'],
  ['competitors', 'competitors', 'json'], ['budgetNotes', 'budget_notes', 'text'], ['notes', 'notes', 'text'],
];

export async function updateContext(db: Db, accountId: string, ctx: CustomerContext, by: string) {
  const sets: string[] = [];
  const vals: unknown[] = [accountId, by];
  for (const [k, col, t] of CTX_COLS) {
    if (ctx[k] === undefined) continue;
    vals.push(t === 'json' ? JSON.stringify((ctx[k] as string[]).map((x) => String(x).slice(0, 300)).slice(0, 20)) : (ctx[k] as string | null)?.slice(0, 2000) ?? null);
    sets.push(`${col} = $${vals.length}${t === 'json' ? '::jsonb' : ''}`);
  }
  if (!sets.length) return;
  await db.query(`update customer_context set ${sets.join(', ')}, updated_by = $2, updated_at = now() where account_id = $1`, vals);
}

// ---------- Projects, conversations, messages ----------
export async function createProject(db: Db, accountId: string, p: { title: string; objective?: string }, by: string) {
  const [r] = await db.query<{ id: string }>(`insert into strategy_projects (account_id, title, objective, created_by) values ($1, $2, $3, $4) returning id`, [accountId, p.title.slice(0, 200), p.objective?.slice(0, 1000) ?? null, by]);
  return r.id;
}

export async function setProjectMode(db: Db, accountId: string, projectId: string, mode: Mode) {
  await db.query(`update strategy_projects set current_mode = $3::alfie_mode, updated_at = now() where id = $2 and account_id = $1`, [accountId, projectId, mode]);
}

export async function startConversation(db: Db, o: { accountId?: string; userId?: string; subjectKey?: string; clientId?: string; projectId?: string; mode?: Mode; title?: string }) {
  const [r] = await db.query<{ id: string }>(
    `insert into conversations (account_id, user_id, subject_key, client_id, project_id, mode, title) values ($1, $2, $3, $4, $5, $6::alfie_mode, $7) returning id`,
    [o.accountId ?? null, o.userId ?? null, o.subjectKey ?? null, o.clientId ?? null, o.projectId ?? null, o.mode ?? 'general', o.title?.slice(0, 200) ?? null],
  );
  return r.id;
}

export async function appendMessage(db: Db, conversationId: string, m: { role: 'user'; mode: Mode; question: string } | { role: 'assistant'; mode: Mode; answer: unknown; answerId?: string }) {
  await db.query(
    `insert into conversation_messages (conversation_id, role, mode, question, answer, answer_id) values ($1, $2, $3::alfie_mode, $4, $5::jsonb, $6)`,
    [conversationId, m.role, m.mode, m.role === 'user' ? m.question : null, m.role === 'assistant' ? JSON.stringify(m.answer) : null, m.role === 'assistant' ? m.answerId ?? null : null],
  );
  await db.query(`update conversations set updated_at = now(), mode = $2::alfie_mode where id = $1`, [conversationId, m.mode]);
}

// ---------- Memory ----------
export async function rememberFromCustomer(db: Db, accountId: string, m: { kind: string; content: string; projectId?: string; mode?: Mode | null }, by: string) {
  const [r] = await db.query<{ id: string }>(
    `insert into memory_items (account_id, project_id, mode, kind, content, source, status, created_by) values ($1, $2, $3::alfie_mode, $4, $5, 'customer', 'confirmed', $6) returning id`,
    [accountId, m.projectId ?? null, m.mode ?? null, m.kind, m.content.slice(0, 2000), by],
  );
  return r.id;
}

/** Alfie may only propose. Proposed items are never used until the customer confirms them. */
export async function proposeMemory(db: Db, accountId: string, m: { kind: string; content: string; projectId?: string; mode?: Mode | null; conversationId?: string }) {
  const [r] = await db.query<{ id: string }>(
    `insert into memory_items (account_id, project_id, mode, kind, content, source, status, source_conversation_id) values ($1, $2, $3::alfie_mode, $4, $5, 'alfie', 'proposed', $6) returning id`,
    [accountId, m.projectId ?? null, m.mode ?? null, m.kind, m.content.slice(0, 2000), m.conversationId ?? null],
  );
  return r.id;
}

export async function reviewMemory(db: Db, accountId: string, id: string, decision: 'confirmed' | 'dismissed') {
  await db.query(`update memory_items set status = $3, updated_at = now() where id = $2 and account_id = $1 and deleted_at is null`, [accountId, id, decision]);
}

export async function forgetMemory(db: Db, accountId: string, id: string) {
  await db.query(`update memory_items set deleted_at = now(), content = '[deleted]' where id = $2 and account_id = $1`, [accountId, id]);
}

/**
 * Everything Alfie may use for this account, project and stage: the customer's
 * context, confirmed memory for this stage or all stages, and the recent turns
 * of the project across stages, so Research findings carry into Challenge,
 * Model and Build.
 */
export async function workingContext(db: Db, o: { accountId: string; projectId?: string; mode: Mode; recentTurns?: number }) {
  const [context] = await db.query(`select * from customer_context where account_id = $1`, [o.accountId]);
  const memory = await db.query<{ kind: string; content: string; mode: Mode | null }>(
    `select kind, content, mode from usable_memory where account_id = $1
       and (project_id is null or project_id = $2) and (mode is null or mode = $3::alfie_mode)
     order by created_at`,
    [o.accountId, o.projectId ?? null, o.mode],
  );
  const recent = o.projectId
    ? await db.query<{ role: string; mode: Mode; question: string | null; answer: unknown }>(
        `select m.role, m.mode, m.question, m.answer from conversation_messages m join conversations c on c.id = m.conversation_id
         where c.project_id = $1 and c.account_id = $2 and c.deleted_at is null order by m.id desc limit $3`,
        [o.projectId, o.accountId, o.recentTurns ?? 12],
      )
    : [];
  return { context: context ?? null, memory, recent: recent.reverse() };
}

export async function deleteConversation(db: Db, accountId: string, id: string) {
  await db.query(`update conversations set deleted_at = now() where id = $2 and account_id = $1`, [accountId, id]);
  await db.query(`delete from conversation_messages where conversation_id = $1`, [id]);
}
