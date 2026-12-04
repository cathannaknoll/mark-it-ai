import { handleAsk, type AskDeps } from './ask';
import { readConfig } from './config';
import { MemoryUsageStore } from './usage';
import { noKnowledge } from './retrieval';
import { noSearch } from './search';
import type { ModelProvider } from './ai/provider';

const subject = { key: 'v:test', plan: 'visitor' as const, accountId: null };
const events: unknown[] = [];
const fakeModel = (text: string): ModelProvider => ({ name: 'fake', generate: async () => ({ text, usage: { inputTokens: 10, outputTokens: 20 }, model: 'fake-1', provider: 'fake' }) });
const deps = (over: Partial<AskDeps> = {}): AskDeps => ({
  config: readConfig({ ALFIE_LIVE: 'true', ANTHROPIC_API_KEY: 'k', ALFIE_SYSTEM_PROMPT: 'private' }),
  subject, usage: new MemoryUsageStore(), model: fakeModel('{"blocks":[{"type":"prose","text":"Hi"}]}'),
  knowledge: noKnowledge, search: noSearch, analytics: { send: async (e) => { events.push(e); } }, ...over,
});

describe('handleAsk', () => {
  it('is offline unless explicitly switched on with a key and private prompt', async () => {
    const r = await handleAsk({ question: 'x' }, deps({ config: readConfig({ ANTHROPIC_API_KEY: 'k' }) }));
    expect(r.body.status).toBe('offline');
    expect(readConfig({ ALFIE_LIVE: 'true', ANTHROPIC_API_KEY: 'k' }).live).toBe(false);
  });
  it('rejects empty questions', async () => {
    expect((await handleAsk({ question: '  ' }, deps())).status).toBe(400);
  });
  it('enforces the monthly allowance on the server', async () => {
    const d = deps({ now: (() => { let t = Date.UTC(2026, 11, 4); return () => (t += 61_000); })() });
    for (let i = 0; i < 5; i++) expect((await handleAsk({ question: 'q' }, d)).body.status).toBe('ok');
    const r = await handleAsk({ question: 'q' }, d);
    expect(r.status).toBe(429);
    expect(r.body.status).toBe('limited');
  });
  it('refuses research mode when search is not connected', async () => {
    expect((await handleAsk({ question: 'q', mode: 'research' }, deps())).status).toBe(409);
  });
  it('drops citations that do not resolve and never shows unsourced benchmarks as research', async () => {
    const text = JSON.stringify({ blocks: [
      { type: 'findings', items: [{ text: 'Made-up finding', sourceIds: ['fake'] }] },
      { type: 'stats', items: [{ label: 'CAC', value: 100, unit: 'currency', evidence: 'benchmark', sourceId: 'fake' }] },
    ] });
    const r = await handleAsk({ question: 'q' }, deps({ model: fakeModel(text) }));
    if (r.body.status !== 'ok') throw new Error('expected ok');
    const blocks = r.body.answer.blocks;
    expect(blocks.find((b) => b.type === 'findings')).toBeUndefined();
    const stats = blocks.find((b) => b.type === 'stats');
    expect(stats && stats.type === 'stats' && stats.items[0].evidence).toBe('illustrative');
    expect(r.body.answer.sources).toEqual([]);
  });
  it('falls back to prose when the model returns plain text', async () => {
    const r = await handleAsk({ question: 'q' }, deps({ model: fakeModel('Plain answer.') }));
    expect(r.body.status === 'ok' && r.body.answer.blocks[0]).toMatchObject({ type: 'prose', text: 'Plain answer.' });
  });
  it('sends metadata, never question text, to analytics', async () => {
    events.length = 0;
    await handleAsk({ question: 'SECRET STRATEGY' }, deps());
    expect(JSON.stringify(events)).not.toContain('SECRET');
  });
});
