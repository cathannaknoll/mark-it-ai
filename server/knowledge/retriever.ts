import type { Source } from '../../shared/answer';
import type { KnowledgeRetriever, Passage } from '../retrieval';
import type { Db } from './db';
import type { Embedder } from './embed';
import { toPgVector } from './embed';

interface MatchRow {
  chunk_id: number | string;
  document_id: string;
  content: string;
  score: number;
  title: string;
  publisher: string | null;
  source_url: string | null;
  published_label: string | null;
  industry: string | null;
  geography: string | null;
  company_size: string | null;
  sample: string | null;
  methodology: string | null;
}

interface BenchmarkRow {
  id: string;
  metric: string;
  value: string | number;
  unit: string;
  currency: string | null;
  period: string | null;
  geography: string | null;
  industry: string | null;
  company_size: string | null;
  sample: string | null;
  methodology: string | null;
  source_url: string | null;
  publisher: string;
  published_label: string;
  notes: string | null;
}

export function formatBenchmark(b: BenchmarkRow): string {
  const v = Number(b.value);
  const val = b.unit === 'percent' ? `${v}%` : b.unit === 'currency' ? `${b.currency ?? 'USD'} ${v.toLocaleString('en-US')}` : `${v} ${b.unit === 'count' || b.unit === 'ratio' ? '' : b.unit}`.trim();
  const ctx = [b.industry, b.geography, b.company_size, b.period].filter(Boolean).join(', ');
  return `${b.metric}: ${val}${ctx ? ` (${ctx})` : ''}${b.sample ? `. Sample: ${b.sample}` : ''}${b.methodology ? `. Method: ${b.methodology}` : ''}`;
}

/**
 * Hybrid retrieval over approved knowledge plus structured benchmarks.
 * Falls back to keyword-only search when embeddings are unavailable.
 */
export function libraryRetriever(db: Db, embedder: Embedder | null): KnowledgeRetriever & { lastHits: number } {
  const r = {
    name: 'library',
    lastHits: 0,
    async retrieve(query: string, opts?: { k?: number }): Promise<Passage[]> {
      const k = opts?.k ?? 6;
      let emb: string | null = null;
      if (embedder) {
        try { emb = toPgVector((await embedder.embed([query]))[0]); } catch { emb = null; }
      }
      const rows = await db.query<MatchRow>(`select * from match_knowledge($1::vector, $2, $3)`, [emb, query, k]);
      const bench = await db.query<BenchmarkRow>(`select * from search_benchmarks($1, 4)`, [query]).catch(() => [] as BenchmarkRow[]);
      const passages: Passage[] = rows.map((row) => {
        const source: Source = {
          id: `kb-${row.document_id.slice(0, 8)}`,
          title: row.title,
          publisher: row.publisher ?? 'Knowledge library',
          url: row.source_url ?? '',
          published: row.published_label ?? 'undated',
          origin: 'library',
          context: { industry: row.industry ?? undefined, geography: row.geography ?? undefined, companySize: row.company_size ?? undefined, sample: row.sample ?? undefined },
          limitations: row.methodology ? `Method: ${row.methodology}` : undefined,
        };
        return { documentId: row.document_id, text: row.content, score: Number(row.score), source };
      });
      for (const b of bench) {
        passages.push({
          documentId: `bm-${b.id}`,
          text: formatBenchmark(b),
          score: 0,
          source: {
            id: `bm-${b.id.slice(0, 8)}`,
            title: b.metric,
            publisher: b.publisher,
            url: b.source_url ?? '',
            published: b.published_label,
            origin: 'library',
            context: { industry: b.industry ?? undefined, geography: b.geography ?? undefined, companySize: b.company_size ?? undefined, sample: b.sample ?? undefined, period: b.period ?? undefined },
            limitations: b.notes ?? undefined,
          },
        });
      }
      r.lastHits = passages.length;
      return passages;
    },
  };
  return r;
}
