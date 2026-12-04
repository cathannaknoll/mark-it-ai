export interface ModelMessage { role: 'user' | 'assistant'; content: string }

export interface ModelResult {
  text: string;
  usage: { inputTokens?: number; outputTokens?: number; cachedTokens?: number };
  model: string;
  provider: string;
}

export interface ModelProvider {
  readonly name: string;
  generate(input: { system: string; messages: ModelMessage[]; maxTokens: number }): Promise<ModelResult>;
}

/** Anthropic Messages API adapter. The key stays on the server. */
export function anthropicProvider(apiKey: string, model: string, fetchImpl: typeof fetch = fetch): ModelProvider {
  return {
    name: 'anthropic',
    async generate({ system, messages, maxTokens }) {
      const res = await fetchImpl('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model, max_tokens: maxTokens, system, messages }),
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) throw new Error(`provider_${res.status}`);
      const data = (await res.json()) as {
        content: { type: string; text?: string }[];
        model: string;
        usage?: { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number };
      };
      return {
        text: data.content.filter((c) => c.type === 'text').map((c) => c.text ?? '').join(''),
        usage: { inputTokens: data.usage?.input_tokens, outputTokens: data.usage?.output_tokens, cachedTokens: data.usage?.cache_read_input_tokens },
        model: data.model,
        provider: 'anthropic',
      };
    },
  };
}
