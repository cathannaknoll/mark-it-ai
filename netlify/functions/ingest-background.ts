import { timingSafeEqual } from 'node:crypto';
import { readConfig } from '../../server/config';
import { postgresDb } from '../../server/knowledge/db';
import { openAiEmbedder } from '../../server/knowledge/embed';
import { nextJobs, processJob } from '../../server/knowledge/pipeline';
import { safeFetch } from '../../server/knowledge/url';
import { supabaseStorage } from '../../server/admin/storage';

/**
 * Background ingestion (up to 15 minutes). Started by the admin API and by the
 * scheduled sweep. Requires the shared INGEST_SECRET header.
 */
export default async (req: Request) => {
  const secret = process.env.INGEST_SECRET ?? '';
  const given = req.headers.get('x-ingest-secret') ?? '';
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret))) return new Response('Forbidden', { status: 403 });
  const c = readConfig();
  if (!c.databaseUrl || !c.supabaseUrl || !c.supabaseServiceKey) return;
  const db = await postgresDb(c.databaseUrl);
  const storage = await supabaseStorage(c.supabaseUrl, c.supabaseServiceKey);
  const embedder = c.openAiKey ? openAiEmbedder(c.openAiKey, c.embeddingModel) : null;
  const deadline = Date.now() + 13 * 60_000;
  while (Date.now() < deadline) {
    const jobs = await nextJobs(db, 3);
    if (!jobs.length) break;
    for (const id of jobs) {
      const r = await processJob(id, { db, embedder, loadFile: (p) => storage.download(p), fetchUrl: (u) => safeFetch(u, c.urlIngestAllowedDomains) });
      console.log('ingest', id, r.status);
    }
  }
};
