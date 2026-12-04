import type { Config } from '@netlify/functions';

/** Every 10 minutes: start the background ingester in case a kick was missed. */
export default async () => {
  const base = process.env.URL;
  if (!base || !process.env.INGEST_SECRET) return;
  await fetch(`${base}/.netlify/functions/ingest-background`, { method: 'POST', headers: { 'x-ingest-secret': process.env.INGEST_SECRET } }).catch(() => {});
};

export const config: Config = { schedule: '*/10 * * * *' };
