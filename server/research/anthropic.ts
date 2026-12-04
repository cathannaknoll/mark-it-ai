import type { Source } from '../../shared/answer';
import { neutralize } from './untrusted';
import { hostname, pageDate, RESEARCH_INSTRUCTIONS, urlKey, type ResearchProvider, type ResearchResult } from './types';

type Block =
  | { type: 'text'; text: string; citations?: { type: string; url: string; title?: string; cited_text?: string }[] | null }
  | { type: 'server_tool_use'; id: string; name: string; input: { query?: string } }
  | { type: 'web_search_tool_result'; tool_use_id: string; content: { type: string; url?: string; title?: string; page_age?: string | null; error_code?: string }[] | { type: string; error_code: string } }
  | { type: string; [k: string]: unknown };

interface Resp {
  content: Block[];
  model: string;
  stop_reason: string;
  usage?: { input_tokens?: number; output_tokens?: number; server_tool_use?: { web_search_requests?: number } };
}

export const ANTHROPIC_SEARCH_TOOL = 'web_search_20260318';

/** Anthropic Messages API with the native server-side web search tool. */
export function anthropicResearch(apiKey: string, model: string, fetchImpl: typeof fetch = fetch): ResearchProvider {
  return {
    name: 'anthropic',
    async research(brief, opts) {
      const tool: Record<string, unknown> = { type: ANTHROPIC_SEARCH_TOOL, name: 'web_search', max_uses: opts.maxSearches, allowed_callers: ['direct'] };
      if (opts.allowedDomains?.length) tool.allowed_domains = opts.allowedDomains;
      else if (opts.blockedDomains?.length) tool.blocked_domains = opts.blockedDomains;
      const user = `Research brief: ${brief.topic}\nSuggested searches:\n${brief.queries.map((q) => `- ${q}`).join('\n')}`;
      const messages: { role: string; content: unknown }[] = [{ role: 'user', content: user }];
      const blocks: Block[] = [];
      let inTok = 0;
      let outTok = 0;
      let searches = 0;
      let usedModel = model;
      for (let turn = 0; turn < 3; turn++) {
        const res = await fetchImpl('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({ model, max_tokens: 2500, system: RESEARCH_INSTRUCTIONS, messages, tools: [tool] }),
          signal: AbortSignal.timeout(90_000),
        });
        if (!res.ok) throw new Error(`research_provider_${res.status}`);
        const data = (await res.json()) as Resp;
        usedModel = data.model;
        inTok += data.usage?.input_tokens ?? 0;
        outTok += data.usage?.output_tokens ?? 0;
        searches += data.usage?.server_tool_use?.web_search_requests ?? 0;
        blocks.push(...data.content);
        if (data.stop_reason !== 'pause_turn') break;
        messages.push({ role: 'assistant', content: data.content });
      }
      return parseAnthropic(blocks, { model: usedModel, inTok, outTok, searches });
    },
  };
}

export function parseAnthropic(blocks: Block[], m: { model: string; inTok: number; outTok: number; searches: number }): ResearchResult {
  const results = new Map<string, Source>();
  const queries: string[] = [];
  let n = 0;
  for (const b of blocks) {
    if (b.type === 'server_tool_use' && typeof (b as { input?: { query?: string } }).input?.query === 'string') queries.push((b as { input: { query: string } }).input.query);
    if (b.type === 'web_search_tool_result' && Array.isArray((b as { content: unknown }).content)) {
      for (const r of (b as { content: { type: string; url?: string; title?: string; page_age?: string | null }[] }).content) {
        if (r.type !== 'web_search_result' || !r.url || !/^https?:\/\//.test(r.url)) continue;
        const key = urlKey(r.url);
        if (results.has(key)) continue;
        results.set(key, { id: `web-${++n}`, title: neutralize(r.title ?? hostname(r.url), 200), publisher: hostname(r.url), url: r.url, published: pageDate(r.page_age), origin: 'web' });
      }
    }
  }
  const findings: ResearchResult['findings'] = [];
  let dropped = 0;
  for (const b of blocks) {
    if (b.type !== 'text') continue;
    const t = b as { text: string; citations?: { url: string; cited_text?: string }[] | null };
    if (!t.citations?.length) continue; // uncited text is not research
    const ids: string[] = [];
    for (const c of t.citations) {
      const s = results.get(urlKey(c.url));
      if (!s) { dropped++; continue; }
      if (!s.excerpt && c.cited_text) s.excerpt = neutralize(c.cited_text, 300);
      if (!ids.includes(s.id)) ids.push(s.id);
    }
    const text = neutralize(t.text, 800);
    if (ids.length && text) findings.push({ text, sourceIds: ids });
  }
  return {
    provider: 'anthropic', model: m.model, findings, sources: [...results.values()], searches: m.searches || queries.length, queries,
    usage: { inputTokens: m.inTok, outputTokens: m.outTok }, droppedCitations: dropped,
  };
}
