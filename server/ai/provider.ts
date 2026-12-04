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


/** OpenAI Responses API adapter. No hosted tools are enabled here.
 * Research will be wired separately with source provenance. */
export function openaiProvider(apiKey: string, model: string, fetchImpl: typeof fetch = fetch): ModelProvider {
  return {
    name: 'openai',
    async generate({ system, messages, maxTokens }) {
      const res = await fetchImpl('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model, instructions: system, input: messages,
          max_output_tokens: maxTokens, store: false,
          text: { format: { type: 'json_object' } },
        }),
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) throw new Error(`provider_${res.status}`);
      const data = await res.json() as {
        status?: string;
        model: string;
        output?: { type: string; content?: { type: string; text?: string }[] }[];
        usage?: { input_tokens?: number; output_tokens?: number; input_tokens_details?: { cached_tokens?: number } };
      };
      if (data.status !== 'completed') throw new Error('provider_incomplete');
      const text = (data.output ?? []).filter(item => item.type === 'message')
        .flatMap(item => item.content ?? []).filter(part => part.type === 'output_text')
        .map(part => part.text ?? '').join('');
      if (!text.trim()) throw new Error('provider_empty');
      return {
        text,
        usage: { inputTokens: data.usage?.input_tokens, outputTokens: data.usage?.output_tokens,
          cachedTokens: data.usage?.input_tokens_details?.cached_tokens },
        model: data.model || model, provider: 'openai',
      };
    },
  };
}
