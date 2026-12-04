import type { Config } from '@netlify/functions';
import { readConfig } from '../../server/config';

/** What is actually connected. The interface only enables these features. No secrets returned. */
export default async () => {
  const c = readConfig();
  return Response.json(
    { live: c.live, research: c.live && c.research, knowledge: c.live && c.knowledge, accounts: false, billing: false },
    { headers: { 'Cache-Control': 'no-store' } },
  );
};

export const config: Config = { path: '/api/health' };
