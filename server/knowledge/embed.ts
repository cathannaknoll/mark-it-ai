/** Embeddings. OpenAI text-embedding-3-small (1536 dims) by default. */
export interface Embedder {
  readonly model: string;
  readonly dimensions: number;
  embed(texts: string[]): Promise<number[][]>;
}

export const EMBEDDING_DIMENSIONS = 1536;

export function openAiEmbedder(apiKey: string, model = 'text-embedding-3-small', fetchImpl: typeof fetch = fetch): Embedder {
  return {
    model,
    dimensions: EMBEDDING_DIMENSIONS,
    async embed(texts) {
      const out: number[][] = [];
      for (let i = 0; i < texts.length; i += 96) {
        const batch = texts.slice(i, i + 96).map((t) => t.slice(0, 24_000));
        const res = await fetchImpl('https://api.openai.com/v1/embeddings', {
          method: 'POST',
          headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
          body: JSON.stringify({ model, input: batch, dimensions: EMBEDDING_DIMENSIONS }),
        });
        if (!res.ok) throw new Error(`Embedding request failed (${res.status})`);
        const json = (await res.json()) as { data: { index: number; embedding: number[] }[] };
        out.push(...json.data.sort((a, b) => a.index - b.index).map((d) => d.embedding));
      }
      return out;
    },
  };
}

export const toPgVector = (v: number[]) => `[${v.join(',')}]`;
