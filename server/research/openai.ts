import type { Source } from '../../shared/answer';
import { neutralize } from './untrusted';
import { hostname, RESEARCH_INSTRUCTIONS, urlKey, type ResearchProvider, type ResearchResult } from './types';

interface Item {
  type: string;
  action?: { type?: string; query?: string; queries?: string[]; url?: string; sources?: { type?: string; url?: string }[] };
  content?: { type: string; text?: string; annotations?: { type: string; url?: string; title?: string; start_index?: number; end_index?: number }[] }[];
}
interface Resp { model: string; output: Item[]; usage?: { input_tokens?: number; output_tokens?: number } }

/** OpenAI Responses API with the native web search tool. */
export function openAiResearch(apiKey: string, model: string, fetchImpl: typeof fetch = fetch): ResearchProvider {
  return {
    name: 'openai',
    async research(brief, opts) {
      const tool: Record<string, unknown> = { type: 'web_search' };
      if (opts.allowedDomains?.length) tool.filters = { allowed_domains: opts.allowedDomains };
      const res = await fetchImpl('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          model,
          instructions: RESEARCH_INSTRUCTIONS,
          input: `Research brief: ${brief.topic}\nSuggested searches:\n${brief.queries.map((q) => `- ${q}`).join('\n')}`,
          tools: [tool],
          tool_choice: 'auto',
          max_tool_calls: opts.maxSearches,
          include: ['web_search_call.action.sources'],
          store: false,
        }),
        signal: AbortSignal.timeout(90_000),
      });
      if (!res.ok) throw new Error(`research_provider_${res.status}`);
      return parseOpenAi((await res.json()) as Resp, opts.blockedDomains ?? []);
    },
  };
}

export function parseOpenAi(data: Resp, blocked: string[] = []): ResearchResult {
  const allowedUrls = new Set<string>();
  const queries: string[] = [];
  let searches = 0;
  for (const it of data.output) {
    if (it.type !== 'web_search_call') continue;
    searches++;
    if (it.action?.query) queries.push(it.action.query);
    for (const q of it.action?.queries ?? []) queries.push(q);
    if (it.action?.url) allowedUrls.add(urlKey(it.action.url));
    for (const s of it.action?.sources ?? []) if (s.url) allowedUrls.add(urlKey(s.url));
  }
  const isBlocked = (url: string) => blocked.some((d) => hostname(url) === d || hostname(url).endsWith(`.${d}`));
  const sources = new Map<string, Source>();
  const findings: ResearchResult['findings'] = [];
  let dropped = 0;
  let n = 0;
  for (const it of data.output) {
    if (it.type !== 'message') continue;
    for (const c of it.content ?? []) {
      if (c.type !== 'output_text' || !c.text) continue;
      const text = c.text;
      // Split into paragraphs and attach the citations that fall inside each one.
      let offset = 0;
      for (const para of text.split(/\n{2,}|\n(?=[-*•])/)) {
        const start = text.indexOf(para, offset);
        const end = start + para.length;
        offset = end;
        const ids: string[] = [];
        for (const a of c.annotations ?? []) {
          if (a.type !== 'url_citation' || !a.url || (a.start_index ?? -1) < start || (a.start_index ?? -1) > end) continue;
          const key = urlKey(a.url);
          if (!allowedUrls.has(key) || isBlocked(a.url) || !/^https?:\/\//.test(a.url)) { dropped++; continue; }
          if (!sources.has(key)) sources.set(key, { id: `web-${++n}`, title: neutralize(a.title ?? hostname(a.url), 200), publisher: hostname(a.url), url: a.url, published: 'undated', origin: 'web' });
          const id = sources.get(key)!.id;
          if (!ids.includes(id)) ids.push(id);
        }
        const clean = neutralize(para.replace(/\(\[[^\]]*\]\([^)]*\)\)/g, '').replace(/\[([^\]]+)\]\(https?:[^)]*\)/g, '$1'), 800);
        if (ids.length && clean) findings.push({ text: clean, sourceIds: ids });
      }
    }
  }
  return {
    provider: 'openai', model: data.model, findings, sources: [...sources.values()], searches, queries,
    usage: { inputTokens: data.usage?.input_tokens, outputTokens: data.usage?.output_tokens }, droppedCitations: dropped,
  };
}
