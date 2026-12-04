import type { ServerConfig } from './config';
import { noKnowledge, type KnowledgeRetriever } from './retrieval';
import { postgresDb, type Db } from './knowledge/db';
import { openAiEmbedder, type Embedder } from './knowledge/embed';
import { libraryRetriever } from './knowledge/retriever';
import { dbEvents, noEvents, type EventStore } from './knowledge/events';
import { anthropicResearch } from './research/anthropic';
import { openAiResearch } from './research/openai';
import { anthropicProvider, type ModelProvider } from './ai/provider';
import type { AskDeps } from './ask';

/** Builds the optional services from configuration. Anything not configured stays off. */
export async function services(config: ServerConfig): Promise<{
  db: Db | null;
  embedder: Embedder | null;
  knowledge: KnowledgeRetriever;
  events: EventStore;
  research: AskDeps['research'];
  model: ModelProvider | null;
}> {
  const model = config.live && config.apiKey ? anthropicProvider(config.apiKey, config.model) : null;
  const db = config.databaseUrl ? await postgresDb(config.databaseUrl) : null;
  const embedder = config.openAiKey ? openAiEmbedder(config.openAiKey, config.embeddingModel) : null;
  const knowledge = config.knowledge && db ? libraryRetriever(db, embedder) : noKnowledge;
  const events = db ? dbEvents(db) : noEvents;
  let research: AskDeps['research'] = null;
  if (config.research) {
    const provider = config.searchProvider === 'openai'
      ? openAiResearch(config.openAiKey!, config.openAiResearchModel)
      : anthropicResearch(config.apiKey!, config.anthropicResearchModel);
    research = {
      provider,
      planner: model,
      budget: {
        maxSearches: config.researchMaxSearches,
        monthlyBudgetUsd: config.researchMonthlyBudgetUsd,
        pricePerThousandSearches: config.priceWebSearchPer1k,
        priceInputPerMTok: config.priceInputPerMTok,
        priceOutputPerMTok: config.priceOutputPerMTok,
        allowedDomains: config.researchAllowedDomains,
        blockedDomains: config.researchBlockedDomains,
      },
    };
  }
  return { db, embedder, knowledge, events, research, model };
}
