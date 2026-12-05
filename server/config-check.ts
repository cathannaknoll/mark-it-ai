/**
 * Readiness check for configuration. Reports names, presence and format only:
 * never values, prefixes beyond the documented key type, or lengths.
 */
export type CheckStatus = 'ok' | 'missing' | 'invalid' | 'off';
export interface CheckItem { name: string; area: string; status: CheckStatus; required: boolean; note: string }

type Env = Record<string, string | undefined>;

function jwtRole(v: string): string | null {
  const parts = v.split('.');
  if (parts.length !== 3) return null;
  try { return (JSON.parse(Buffer.from(parts[1], 'base64url').toString()) as { role?: string }).role ?? null; } catch { return null; }
}

export function serverKeyKind(v: string | undefined): 'secret' | 'legacy_service_role' | 'publishable' | 'unknown' | null {
  if (!v) return null;
  if (v.startsWith('sb_secret_')) return 'secret';
  if (v.startsWith('sb_publishable_')) return 'publishable';
  if (jwtRole(v) === 'service_role') return 'legacy_service_role';
  return 'unknown';
}

export function browserKeyKind(v: string | undefined): 'publishable' | 'legacy_anon' | 'secret' | 'unknown' | null {
  if (!v) return null;
  if (v.startsWith('sb_publishable_')) return 'publishable';
  if (v.startsWith('sb_secret_') || jwtRole(v) === 'service_role') return 'secret';
  if (jwtRole(v) === 'anon') return 'legacy_anon';
  return 'unknown';
}

const EMAIL = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;

export function checkConfig(env: Env = process.env): CheckItem[] {
  const out: CheckItem[] = [];
  const add = (name: string, area: string, required: boolean, status: CheckStatus, note: string) => out.push({ name, area, required, status, note });
  const has = (k: string) => Boolean(env[k] && env[k]!.trim());

  // Supabase
  const url = env.SUPABASE_URL;
  add('SUPABASE_URL', 'Supabase', true, !url ? 'missing' : /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) ? 'ok' : 'invalid', 'Project URL, https://<ref>.supabase.co');
  const skName = has('SUPABASE_SECRET_KEY') ? 'SUPABASE_SECRET_KEY' : 'SUPABASE_SERVICE_ROLE_KEY';
  const sk = serverKeyKind(env[skName]);
  add(skName, 'Supabase', true, sk === null ? 'missing' : sk === 'secret' || sk === 'legacy_service_role' ? 'ok' : 'invalid',
    sk === 'publishable' ? 'This holds a publishable key. It needs the secret key (sb_secret_...).' : sk === 'unknown' ? 'Not a Supabase secret key. Paste the full sb_secret_... value.' : 'Server only. sb_secret_... or legacy service_role.');
  const vu = env.VITE_SUPABASE_URL;
  add('VITE_SUPABASE_URL', 'Supabase', true, !vu ? 'missing' : vu.replace(/\/$/, '') === (url ?? '').replace(/\/$/, '') ? 'ok' : 'invalid', 'Must equal SUPABASE_URL');
  const bkName = has('VITE_SUPABASE_PUBLISHABLE_KEY') ? 'VITE_SUPABASE_PUBLISHABLE_KEY' : 'VITE_SUPABASE_ANON_KEY';
  const bk = browserKeyKind(env[bkName]);
  add(bkName, 'Supabase', true, bk === null ? 'missing' : bk === 'publishable' || bk === 'legacy_anon' ? 'ok' : 'invalid',
    bk === 'secret' ? 'DANGER: a secret key in a browser variable. Remove it and rotate the key in Supabase.' : 'Browser, sign-in only. sb_publishable_...');
  const db = env.SUPABASE_DB_URL;
  let dbOk: CheckStatus = 'missing';
  if (db) {
    try {
      const u = new URL(db);
      dbOk = /^postgres(ql)?:$/.test(u.protocol) && Boolean(u.password) && /pooler\.supabase\.com$/.test(u.hostname) && u.port === '6543' ? 'ok' : 'invalid';
    } catch { dbOk = 'invalid'; }
  }
  add('SUPABASE_DB_URL', 'Supabase', true, dbOk, 'Transaction pooler connection string (port 6543) with the database password');

  // Knowledge and admin
  add('KNOWLEDGE_ENABLED', 'Knowledge', false, env.KNOWLEDGE_ENABLED === 'true' ? 'ok' : 'off', 'Set to true after migrations and first approved sources');
  add('OPENAI_API_KEY', 'Knowledge', true, !has('OPENAI_API_KEY') ? 'missing' : env.OPENAI_API_KEY!.startsWith('sk-') ? 'ok' : 'invalid', 'Embeddings (text-embedding-3-small) and OpenAI research');
  const emails = (env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim()).filter(Boolean);
  add('ADMIN_EMAILS', 'Knowledge center', true, !emails.length ? 'missing' : emails.every((e) => EMAIL.test(e)) ? 'ok' : 'invalid', 'Comma-separated administrator emails');
  add('INGEST_SECRET', 'Knowledge center', true, !has('INGEST_SECRET') ? 'missing' : env.INGEST_SECRET!.length >= 32 ? 'ok' : 'invalid', 'Random, at least 32 characters');
  add('URL_INGEST_ALLOWED_DOMAINS', 'Knowledge center', false, has('URL_INGEST_ALLOWED_DOMAINS') ? 'ok' : 'off', 'Needed only for web page ingestion');
  add('ADMIN_REQUIRE_MFA', 'Knowledge center', false, env.ADMIN_REQUIRE_MFA === 'true' ? 'ok' : 'off', 'Recommended: true');

  // Product safety
  add('USAGE_HASH_SALT', 'Product', true, !has('USAGE_HASH_SALT') ? 'missing' : env.USAGE_HASH_SALT!.length >= 32 ? 'ok' : 'invalid', 'Random, at least 32 characters. Without it visitor hashes use a development salt.');
  add('ALFIE_LIVE', 'Live AI', false, env.ALFIE_LIVE === 'true' ? 'ok' : 'off', 'Leave off until acceptance tests pass');
  add('ANTHROPIC_API_KEY', 'Live AI', false, has('ANTHROPIC_API_KEY') ? 'ok' : 'off', 'Needed when live answers are switched on');
  add('ALFIE_SYSTEM_PROMPT', 'Live AI', false, has('ALFIE_SYSTEM_PROMPT') ? 'ok' : 'off', 'Private system prompt, needed for live answers');
  add('RESEARCH_ENABLED', 'Live research', false, env.RESEARCH_ENABLED === 'true' ? 'ok' : 'off', 'Leave off until live answers are tested');
  add('RESEARCH_MONTHLY_BUDGET_USD', 'Live research', false, has('RESEARCH_MONTHLY_BUDGET_USD') ? 'ok' : 'off', 'Set before research is switched on');

  // Leak guard: no secret material in any browser variable.
  for (const [k, v] of Object.entries(env)) {
    if (k.startsWith('VITE_') && v && browserKeyKind(v) === 'secret') add(k, 'Security', true, 'invalid', 'Secret key in a browser variable. Remove it and rotate the key.');
  }
  return out;
}

export function readiness(items: CheckItem[]) {
  const blocking = items.filter((i) => i.required && i.status !== 'ok').map((i) => i.name);
  return { ready: blocking.length === 0, blocking };
}
