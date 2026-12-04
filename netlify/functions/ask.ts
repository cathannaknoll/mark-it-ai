import type { Config } from '@netlify/functions';
import { readConfig } from '../../server/config';
import { resolveSubject } from '../../server/auth';
import { BlobsUsageStore } from '../../server/usage/blobs-store';
import { dashboardSink } from '../../server/analytics';
import { handleAsk } from '../../server/ask';
import { services } from '../../server/wiring';

export default async (req: Request) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const config = readConfig();
  const body = await req.json().catch(() => null);
  const s = await services(config);
  const result = await handleAsk(body, {
    config,
    subject: await resolveSubject(req, config.hashSalt),
    usage: new BlobsUsageStore(),
    model: s.model,
    knowledge: s.knowledge,
    research: s.research,
    events: s.events,
    analytics: dashboardSink(config.dashboardUrl, config.dashboardToken),
  });
  return Response.json(result.body, { status: result.status, headers: { 'Cache-Control': 'no-store' } });
};

export const config: Config = { path: '/api/ask' };
