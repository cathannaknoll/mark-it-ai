import { createHash } from 'node:crypto';
import type { Plan } from '../config';

/**
 * Who is asking. Until an established auth service is connected (Phase Three:
 * e.g. Netlify Identity, Auth0, Clerk or Supabase Auth), everyone is a
 * visitor identified only by a salted hash of their IP address. The raw IP is
 * never stored. No custom password system is built here on purpose.
 */
export interface Subject {
  /** Stable, privacy-preserving key used for usage counting. */
  key: string;
  plan: Plan;
  accountId: string | null;
}

export interface AuthProvider {
  /** Verify the session on the server and return the subject, or null if not signed in. */
  verify(req: Request): Promise<Subject | null>;
}

export function visitorSubject(req: Request, salt: string): Subject {
  const ip = req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const key = createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 32);
  return { key: `v:${key}`, plan: 'visitor', accountId: null };
}

export async function resolveSubject(req: Request, salt: string, auth?: AuthProvider): Promise<Subject> {
  const signedIn = auth ? await auth.verify(req) : null;
  return signedIn ?? visitorSubject(req, salt);
}
