import type { ModelProvider } from '../ai/provider';
import { redact, leaks } from './sanitize';
import type { ResearchBrief, ResearchProvider, ResearchResult } from './types';

export * from './types';
export { redact, leaks } from './sanitize';
export { neutralize, wrapUntrusted, UNTRUSTED_RULE } from './untrusted';

const STOP = new Set('a an and are as at be but by can could do does for from had has have how i if in into is it its me my of on or our should so than that the their them then there these they this to us we what when where which who why will with would you your'.split(' '));

/** A short, redacted topic label: used for knowledge-gap tracking instead of raw text. */
export function topicLabel(question: string, privateTerms: string[] = []): string {
  // Capitalized words after the first word of a sentence are likely names or brands: drop them.
  // Short all-caps terms (SEO, B2B, CAC) are kept.
  const text = redact(question, privateTerms).replace(/\[[a-z]+\]/g, ' ');
  const kept = text.split(/(?<=[.!?])\s+/).flatMap((sentence) =>
    sentence.split(/\s+/).filter((w, i) => {
      const bare = w.replace(/[^A-Za-z0-9-]/g, '');
      if (/^[A-Z0-9]{2,5}$/.test(bare) || /^[A-Za-z][a-z]*[A-Z]/.test(bare)) return true;
      return i === 0 || !/^[A-Z]/.test(bare);
    }),
  );
  const words = kept.join(' ').toLowerCase().match(/[a-z][a-z0-9-]{2,}/g) ?? [];
  return [...new Set(words.filter((w) => !STOP.has(w)))].slice(0, 6).join(' ') || 'general';
}

const PLANNER = `Turn the user's marketing question into a generic web research brief.
Remove every company name, brand, product name, person, customer, location more specific than a country or region, internal project name, financial figure and any other confidential detail. Keep only the industry, function, channel and type of evidence needed.
Respond with JSON only: {"topic": string (max 20 words), "queries": string[] (1 to 3 search queries, max 12 words each)}.`;

export async function planBrief(question: string, model: ModelProvider | null, privateTerms: string[] = []): Promise<ResearchBrief> {
  const safe = redact(question, privateTerms).slice(0, 2000);
  const fallback: ResearchBrief = { topic: topicLabel(question, privateTerms), queries: [topicLabel(question, privateTerms)] };
  if (!model) return fallback;
  try {
    const out = await model.generate({ system: PLANNER, messages: [{ role: 'user', content: safe }], maxTokens: 300 });
    const json = JSON.parse(out.text.slice(out.text.indexOf('{'), out.text.lastIndexOf('}') + 1)) as { topic?: unknown; queries?: unknown };
    const topic = typeof json.topic === 'string' ? redact(json.topic, privateTerms).slice(0, 200) : fallback.topic;
    const queries = (Array.isArray(json.queries) ? json.queries : [])
      .filter((q): q is string => typeof q === 'string' && q.trim().length > 2)
      .map((q) => q.trim().slice(0, 120))
      .filter((q) => !leaks(q, privateTerms))
      .slice(0, 3);
    return { topic, queries: queries.length ? queries : fallback.queries };
  } catch {
    return fallback;
  }
}

export interface ResearchBudget {
  maxSearches: number;
  monthlyBudgetUsd: number | null;
  pricePerThousandSearches: number;
  priceInputPerMTok: number | null;
  priceOutputPerMTok: number | null;
  allowedDomains: string[];
  blockedDomains: string[];
}

export interface ResearchRunRecord {
  provider: string;
  model: string;
  searches: number;
  inputTokens?: number;
  outputTokens?: number;
  estimatedCostUsd: number;
  citations: number;
  status: 'ok' | 'error' | 'budget';
  conversationId?: string;
  answerId?: string;
}

export interface ResearchDeps {
  provider: ResearchProvider;
  planner: ModelProvider | null;
  budget: ResearchBudget;
  /** Research spend recorded so far this calendar month (USD). */
  spendThisMonth: () => Promise<number>;
  record: (r: ResearchRunRecord) => Promise<void>;
}

export type ResearchOutcome =
  | { ok: true; result: ResearchResult; brief: ResearchBrief; estimatedCostUsd: number }
  | { ok: false; reason: 'budget' | 'error' };

export function estimateResearchCost(r: Pick<ResearchResult, 'searches' | 'usage'>, b: ResearchBudget): number {
  const search = (r.searches * b.pricePerThousandSearches) / 1000;
  const tokens = b.priceInputPerMTok !== null && b.priceOutputPerMTok !== null
    ? ((r.usage.inputTokens ?? 0) * b.priceInputPerMTok + (r.usage.outputTokens ?? 0) * b.priceOutputPerMTok) / 1_000_000
    : 0;
  return Math.round((search + tokens) * 1e6) / 1e6;
}

export async function runResearch(question: string, d: ResearchDeps, ids: { conversationId?: string; answerId?: string; privateTerms?: string[] } = {}): Promise<ResearchOutcome> {
  if (d.budget.monthlyBudgetUsd !== null) {
    const spent = await d.spendThisMonth().catch(() => Number.POSITIVE_INFINITY);
    if (spent >= d.budget.monthlyBudgetUsd) {
      await d.record({ provider: d.provider.name, model: '', searches: 0, estimatedCostUsd: 0, citations: 0, status: 'budget', ...ids }).catch(() => {});
      return { ok: false, reason: 'budget' };
    }
  }
  const brief = await planBrief(question, d.planner, ids.privateTerms);
  try {
    const result = await d.provider.research(brief, { maxSearches: d.budget.maxSearches, allowedDomains: d.budget.allowedDomains, blockedDomains: d.budget.blockedDomains });
    const cost = estimateResearchCost(result, d.budget);
    await d.record({
      provider: result.provider, model: result.model, searches: result.searches, inputTokens: result.usage.inputTokens, outputTokens: result.usage.outputTokens,
      estimatedCostUsd: cost, citations: result.findings.reduce((n, f) => n + f.sourceIds.length, 0), status: 'ok', conversationId: ids.conversationId, answerId: ids.answerId,
    }).catch(() => {});
    return { ok: true, result, brief, estimatedCostUsd: cost };
  } catch {
    await d.record({ provider: d.provider.name, model: '', searches: 0, estimatedCostUsd: 0, citations: 0, status: 'error', ...ids }).catch(() => {});
    return { ok: false, reason: 'error' };
  }
}
