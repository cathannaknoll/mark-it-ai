import type { Config } from '@netlify/functions';
import { readConfig } from '../../server/config';
import { postgresDb } from '../../server/knowledge/db';
import { supabaseTokenVerifier } from '../../server/admin/auth';
import { supabaseStorage } from '../../server/admin/storage';
import { handleAdmin } from '../../server/admin/routes';
import { checkConfig, readiness } from '../../server/config-check';

/** Administrator knowledge center API. Every call is authenticated and authorized on the server. */
export default async (req: Request) => {
  const c = readConfig();
  const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };
  if (!c.databaseUrl || !c.supabaseUrl || !c.supabaseServiceKey) {
    // Names only, so setup problems are diagnosable without exposing any value.
    const { blocking } = readiness(checkConfig());
    return Response.json({ error: 'The knowledge center is not configured.', missing: blocking }, { status: 503, headers });
  }
  const origin = new URL(req.url).origin;
  const result = await handleAdmin(req, {
    db: await postgresDb(c.databaseUrl),
    verify: supabaseTokenVerifier(c.supabaseUrl, c.supabaseServiceKey),
    bootstrapEmails: c.adminAllowedEmails,
    requireMfa: process.env.ADMIN_REQUIRE_MFA === 'true',
    storage: await supabaseStorage(c.supabaseUrl, c.supabaseServiceKey),
    urlAllowlist: c.urlIngestAllowedDomains,
    kick: async () => {
      await fetch(`${origin}/.netlify/functions/ingest-background`, { method: 'POST', headers: { 'x-ingest-secret': process.env.INGEST_SECRET ?? '' } });
    },
  });
  return Response.json(result.body, { status: result.status, headers });
};

export const config: Config = { path: ['/api/admin', '/api/admin/*'] };
