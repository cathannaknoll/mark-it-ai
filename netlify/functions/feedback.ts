import type { Config } from '@netlify/functions';
import { readConfig } from '../../server/config';
import { resolveSubject } from '../../server/auth';
import { dashboardSink } from '../../server/analytics';
import { handleFeedback } from '../../server/feedback';
import { services } from '../../server/wiring';

export default async (req: Request) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (Number(req.headers.get('content-length') ?? 0) > 2048) return new Response('Too large', { status: 413 });
  const config = readConfig();
  const s = await services(config);
  const result = await handleFeedback(await req.json().catch(() => null), {
    subject: await resolveSubject(req, config.hashSalt),
    events: s.events,
    analytics: dashboardSink(config.dashboardUrl, config.dashboardToken),
  });
  return Response.json(result.body, { status: result.status, headers: { 'Cache-Control': 'no-store' } });
};

export const config: Config = { path: '/api/feedback' };
