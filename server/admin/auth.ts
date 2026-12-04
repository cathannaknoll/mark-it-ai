import type { Db } from '../knowledge/db';

/**
 * Administrator authentication. The browser signs in with Supabase Auth; every
 * admin request carries the access token, which the server verifies with
 * Supabase (never trusting the browser) and then checks against admin_users.
 * The first sign-in of an address listed in ADMIN_EMAILS adds it to admin_users.
 */
export interface AuthUser {
  id: string;
  email: string;
  emailConfirmed: boolean;
  aal?: string;
}

export interface Admin {
  userId: string;
  email: string;
  role: 'admin' | 'editor';
}

export type TokenVerifier = (token: string) => Promise<AuthUser | null>;

export function supabaseTokenVerifier(supabaseUrl: string, apiKey: string, fetchImpl: typeof fetch = fetch): TokenVerifier {
  return async (token) => {
    const res = await fetchImpl(`${supabaseUrl.replace(/\/$/, '')}/auth/v1/user`, {
      headers: { authorization: `Bearer ${token}`, apikey: apiKey },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const u = (await res.json()) as { id?: string; email?: string; email_confirmed_at?: string | null };
    if (!u.id || !u.email) return null;
    let aal: string | undefined;
    try { aal = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).aal; } catch { aal = undefined; }
    return { id: u.id, email: u.email.toLowerCase(), emailConfirmed: Boolean(u.email_confirmed_at), aal };
  };
}

export type AuthResult = { ok: true; admin: Admin } | { ok: false; status: 401 | 403; message: string };

export async function authenticateAdmin(
  req: Request,
  d: { db: Db; verify: TokenVerifier; bootstrapEmails: string[]; requireMfa?: boolean },
): Promise<AuthResult> {
  const header = req.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token || token.length > 4096) return { ok: false, status: 401, message: 'Sign in required.' };
  const user = await d.verify(token).catch(() => null);
  if (!user) return { ok: false, status: 401, message: 'Your session has expired. Sign in again.' };
  if (d.requireMfa && user.aal !== 'aal2') return { ok: false, status: 403, message: 'Two-factor verification is required for the knowledge center.' };
  let [row] = await d.db.query<{ user_id: string; email: string; role: 'admin' | 'editor' }>(`select user_id, email, role from admin_users where user_id = $1`, [user.id]);
  if (!row && user.emailConfirmed && d.bootstrapEmails.includes(user.email)) {
    [row] = await d.db.query(`insert into admin_users (user_id, email, role) values ($1, $2, 'admin') on conflict (user_id) do update set email = excluded.email returning user_id, email, role`, [user.id, user.email]);
  }
  if (!row) return { ok: false, status: 403, message: 'This account does not have access.' };
  return { ok: true, admin: { userId: row.user_id, email: row.email, role: row.role } };
}
