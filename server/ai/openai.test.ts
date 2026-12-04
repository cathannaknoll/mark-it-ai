import { openaiProvider } from './provider';
import { readConfig } from '../config';

describe('OpenAI provider', () => {
  it('uses the private Responses endpoint and extracts text and usage', async () => {
    const mock = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => Response.json({
      status: 'completed', model: 'test-model',
      output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text: '{"blocks":[]}' }] }],
      usage: { input_tokens: 50, output_tokens: 20, input_tokens_details: { cached_tokens: 10 } },
    }));
    const result = await openaiProvider('test-key', 'test-model', mock as typeof fetch)
      .generate({ system: 'Return JSON', messages: [{ role: 'user', content: 'Test' }], maxTokens: 100 });
    expect(mock.mock.calls[0][0]).toBe('https://api.openai.com/v1/responses');
    const body = JSON.parse(String(mock.mock.calls[0][1]?.body));
    expect(body).toMatchObject({ instructions: 'Return JSON', max_output_tokens: 100, store: false, text: { format: { type: 'json_object' } } });
    expect(result).toMatchObject({ text: '{"blocks":[]}', provider: 'openai', usage: { inputTokens: 50, outputTokens: 20, cachedTokens: 10 } });
  });
  it('rejects incomplete responses rather than returning partial answers', async () => {
    const mock = vi.fn(async () => Response.json({ status: 'incomplete', output: [] }));
    await expect(openaiProvider('test-key', 'test-model', mock as typeof fetch).generate({ system: 'Return JSON', messages: [], maxTokens: 100 })).rejects.toThrow('provider_incomplete');
  });
  it('requires explicitly selected credentials and private instructions', () => {
    const env = { ALFIE_PROVIDER: 'openai', OPENAI_API_KEY: 'k', ALFIE_SYSTEM_PROMPT: 'private' };
    expect(readConfig(env).live).toBe(false);
    expect(readConfig({ ...env, ALFIE_LIVE: 'true' })).toMatchObject({ live: true, provider: 'openai', model: 'gpt-6.1-terra' });
    expect(readConfig({ ALFIE_PROVIDER: 'openai', ANTHROPIC_API_KEY: 'wrong', ALFIE_LIVE: 'true', ALFIE_SYSTEM_PROMPT: 'private' }).live).toBe(false);
    expect(readConfig({ ...env, RESEARCH_ENABLED: 'true', SEARCH_PROVIDER: 'placeholder' }).research).toBe(false);
  });
});
