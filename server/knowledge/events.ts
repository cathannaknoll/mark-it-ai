import type { Db } from './db';
import type { ResearchRunRecord } from '../research';

/**
 * Durable product analytics in Postgres. Metadata only: no question text,
 * answer text or document content. Knowledge gaps store a redacted topic label.
 */
export interface AnswerEventRow {
  conversationId?: string;
  answerId: string;
  subjectKey: string;
  plan: string;
  mode: string;
  provider?: string;
  model?: string;
  status: string;
  latencyMs?: number;
  knowledgeHits: number;
  webSearches: number;
  citations: number;
  inputTokens?: number;
  outputTokens?: number;
  cachedTokens?: number;
  estimatedCostUsd?: number | null;
}

export interface GapRow {
  topic: string;
  reason: 'no_knowledge' | 'low_rating';
  answerId?: string;
  conversationId?: string;
}

export interface FeedbackRow {
  answerId: string;
  conversationId?: string;
  rating: number;
  reason?: 'inaccurate' | 'not_specific' | 'missing_sources' | 'too_long' | 'other';
  subjectKey: string;
  /** Redacted topic, carried by the client from the answer, used for gap tracking. */
  topic?: string;
}

export interface EventStore {
  answer(e: AnswerEventRow): Promise<void>;
  gap(g: GapRow): Promise<void>;
  feedback(f: FeedbackRow): Promise<void>;
  researchRun(r: ResearchRunRecord): Promise<void>;
  researchSpendThisMonth(): Promise<number>;
}

export const noEvents: EventStore = {
  async answer() {},
  async gap() {},
  async feedback() {},
  async researchRun() {},
  async researchSpendThisMonth() { return 0; },
};

export function dbEvents(db: Db): EventStore {
  const safe = async (fn: () => Promise<unknown>) => { try { await fn(); } catch { /* analytics never breaks a request */ } };
  return {
    answer: (e) => safe(() => db.query(
      `insert into answer_events (conversation_id, answer_id, subject_key, plan, mode, provider, model, status, latency_ms, knowledge_hits, web_searches, citations, input_tokens, output_tokens, cached_tokens, estimated_cost_usd)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [e.conversationId ?? null, e.answerId, e.subjectKey, e.plan, e.mode, e.provider ?? null, e.model ?? null, e.status, e.latencyMs ?? null, e.knowledgeHits, e.webSearches, e.citations, e.inputTokens ?? null, e.outputTokens ?? null, e.cachedTokens ?? null, e.estimatedCostUsd ?? null],
    )),
    gap: (g) => safe(() => db.query(`insert into knowledge_gaps (topic, reason, answer_id, conversation_id) values ($1,$2,$3,$4)`, [g.topic.slice(0, 120), g.reason, g.answerId ?? null, g.conversationId ?? null])),
    feedback: async (f) => {
      await db.query(`insert into feedback (answer_id, conversation_id, rating, reason, subject_key) values ($1,$2,$3,$4,$5)`, [f.answerId, f.conversationId ?? null, f.rating, f.reason ?? null, f.subjectKey]);
    },
    researchRun: (r) => safe(() => db.query(
      `insert into research_runs (conversation_id, answer_id, provider, model, searches, input_tokens, output_tokens, estimated_cost_usd, citations, status) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [r.conversationId ?? null, r.answerId ?? null, r.provider, r.model, r.searches, r.inputTokens ?? null, r.outputTokens ?? null, r.estimatedCostUsd, r.citations, r.status],
    )),
    async researchSpendThisMonth() {
      const [row] = await db.query<{ total: string | number }>(`select research_spend_this_month() as total`);
      return Number(row?.total ?? 0);
    },
  };
}
