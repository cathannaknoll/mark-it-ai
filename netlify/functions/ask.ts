import type { Config } from '@netlify/functions';
import { readConfig } from '../../server/config';
import { resolveSubject } from '../../server/auth';
import { anthropicProvider, openaiProvider } from '../../server/ai/provider';
import { BlobsUsageStore } from '../../server/usage/blobs-store';
import { noKnowledge } from '../../server/retrieval';
import { noSearch } from '../../server/search';
import { dashboardSink } from '../../server/analytics';
import { handleAsk } from '../../server/ask';

export default async (req: Request) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const config = readConfig();
  const body = await req.json().catch(() => null);
  const result = await handleAsk(body, {
    config,
    subject: await resolveSubject(req, config.hashSalt),
    usage: new BlobsUsageStore(),
    model: config.live && config.apiKey && config.provider
      ? (config.provider === 'openai' ? openaiProvider : anthropicProvider)(config.apiKey, config.model)
      : null,
    knowledge: noKnowledge, // replace with the private knowledge retriever (docs/BACKEND-INTEGRATION.md)
    search: noSearch, // replace with the live web search adapter
    analytics: dashboardSink(config.dashboardUrl, config.dashboardToken),
  });
  return Response.json(result.body, { status: result.status, headers: { 'Cache-Control': 'no-store' } });
};

export const config: Config = { path: '/api/ask' };
