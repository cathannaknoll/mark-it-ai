import type { Answer, AskRequest, AskResponse, Source } from '../shared/answer';
import type { ServerConfig } from './config';
import type { ModelProvider } from './ai/provider';
import { FORMAT_CONTRACT } from './ai/format-contract';
import { parseModelText, validateBlocks } from './ai/validate';
import type { KnowledgeRetriever } from './retrieval';
import type { WebSearch } from './search';
import type { Subject } from './auth';
import { decide, LIMIT_MESSAGE, toAllowance, type UsageStore } from './usage';
import { estimateCost, type AnalyticsSink } from './analytics';

export interface AskDeps {
  config: ServerConfig;
  subject: Subject;
  usage: UsageStore;
  model: ModelProvider | null;
  knowledge: KnowledgeRetriever;
  search: WebSearch;
  analytics: AnalyticsSink;
  now?: () => number;
}

/**
 * One question in, one structured answer out. Order matters:
 * validate input -> enforce limits (server side) -> retrieve approved
 * knowledge -> search (research mode only) -> model -> validate output.
 */
export async function handleAsk(body: unknown, d: AskDeps): Promise<{ status: number; body: AskResponse }> {
  const now = d.now ?? Date.now;
  const started = now();
  if (!d.config.live || !d.model) {
    return { status: 503, body: { status: 'offline', message: 'Alfie’s live answers are not switched on yet.' } };
  }

  const req = body as Partial<AskRequest> | null;
  const limits = d.config.limits[d.subject.plan];
  const question = typeof req?.question === 'string' ? req.question.trim() : '';
  if (!question) return { status: 400, body: { status: 'error', message: 'Ask a question to get started.' } };
  if (question.length > limits.maxInputChars) return { status: 413, body: { status: 'error', message: 'That question is too long for your plan. Shorten it and try again.' } };
  const mode = req?.mode === 'research' ? 'research' : 'standard';
  if (mode === 'research' && !d.config.research) {
    return { status: 409, body: { status: 'error', message: 'Research mode is not available yet.' } };
  }

  const rec = await d.usage.get(d.subject.key);
  const decision = decide(rec, limits, mode, now());
  if (!decision.allowed) {
    await d.analytics.send({ event: decision.reason === 'rate' ? 'rate_limited' : 'limit_reached', at: new Date(now()).toISOString(), subjectKey: d.subject.key, plan: d.subject.plan, feature: mode, status: 'limited' });
    return { status: 429, body: { status: 'limited', message: LIMIT_MESSAGE[decision.reason], allowance: toAllowance(d.subject.plan, decision.record, limits) } };
  }
  await d.usage.set(d.subject.key, decision.record);

  const passages = await d.knowledge.retrieve(question, { k: 6 });
  const results = mode === 'research' ? await d.search.search(question, { maxResults: 8 }) : [];
  const sources: Source[] = [];
  const seen = new Set<string>();
  for (const s of [...passages.map((p) => p.source), ...results.map((r) => r.source)]) {
    if (!seen.has(s.id)) {
      seen.add(s.id);
      sources.push(s);
    }
  }
  const context = [
    ...passages.map((p) => `[${p.source.id}] ${p.source.publisher}, ${p.source.published}: ${p.text}`),
    ...results.map((r) => `[${r.source.id}] ${r.source.publisher}, ${r.source.published}: ${r.snippet}`),
  ].join('\n');

  const history = Array.isArray(req?.history) ? req!.history.slice(-8).filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string') : [];
  const system = `${d.config.systemPrompt}\n\n${FORMAT_CONTRACT}\n\nCONTEXT (cite only these ids; if empty, answer from reasoning and say so):\n${context || '(none)'}`;

  try {
    const out = await d.model.generate({
      system,
      messages: [...history.map((m) => ({ role: m.role, content: m.text.slice(0, 4000) })), { role: 'user', content: question }],
      maxTokens: limits.maxOutputTokens,
    });
    const blocks = validateBlocks(parseModelText(out.text), sources);
    const usedIds = new Set<string>();
    JSON.stringify(blocks, (k, v) => {
      if (k === 'sourceId' && typeof v === 'string') usedIds.add(v);
      if (k === 'sourceIds' && Array.isArray(v)) v.forEach((x) => usedIds.add(String(x)));
      return v;
    });
    const answer: Answer = {
      id: `${started}`,
      question,
      createdAt: new Date(started).toISOString(),
      kind: 'live',
      blocks: blocks.length ? blocks : [{ type: 'prose', text: 'Alfie could not produce a usable answer. Try rephrasing the question.', basis: 'reasoning' }],
      sources: sources.filter((s) => usedIds.has(s.id)),
      usage: { inputTokens: out.usage.inputTokens, outputTokens: out.usage.outputTokens, model: out.model },
    };
    await d.analytics.send({
      event: 'request', at: new Date(now()).toISOString(), subjectKey: d.subject.key, plan: d.subject.plan, feature: mode, status: 'ok',
      provider: out.provider, model: out.model, latencyMs: now() - started, inputTokens: out.usage.inputTokens, outputTokens: out.usage.outputTokens,
      cachedTokens: out.usage.cachedTokens, searchCalls: mode === 'research' ? 1 : 0,
      estimatedCostUsd: estimateCost(out.usage.inputTokens, out.usage.outputTokens, d.config.priceInputPerMTok, d.config.priceOutputPerMTok), costIsEstimate: true,
    });
    return { status: 200, body: { status: 'ok', answer, allowance: toAllowance(d.subject.plan, decision.record, limits) } };
  } catch {
    await d.analytics.send({ event: 'request', at: new Date(now()).toISOString(), subjectKey: d.subject.key, plan: d.subject.plan, feature: mode, status: 'error', latencyMs: now() - started });
    return { status: 502, body: { status: 'error', message: 'Alfie could not finish that answer. Try again in a moment.' } };
  }
}
