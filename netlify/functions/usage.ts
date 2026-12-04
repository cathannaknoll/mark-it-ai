import type { Config } from '@netlify/functions';
import { readConfig } from '../../server/config';
import { resolveSubject } from '../../server/auth';
import { BlobsUsageStore } from '../../server/usage/blobs-store';
import { toAllowance } from '../../server/usage';

/** The caller's own allowance. Read-only; counting happens in /api/ask. */
export default async (req: Request) => {
  const config = readConfig();
  if (!config.live) return new Response(null, { status: 204 });
  const subject = await resolveSubject(req, config.hashSalt);
  const rec = await new BlobsUsageStore().get(subject.key);
  return Response.json(toAllowance(subject.plan, rec, config.limits[subject.plan]), { headers: { 'Cache-Control': 'no-store' } });
};

export const config: Config = { path: '/api/usage' };
