import type { Source } from '../../shared/answer';

/**
 * Knowledge retrieval (RAG) interface. The private knowledge library and its
 * ingestion pipeline are built separately and plug in here. Only passages
 * relevant to the question are retrieved; the library is never sent whole.
 *
 * Content rules: only sources approved for commercial AI use. No Gartner
 * subscription research, proprietary analyst frameworks, confidential
 * employer documents or other restricted material without authorization.
 */
export interface KnowledgeDocument {
  id: string;
  title: string;
  publisher: string;
  url?: string;
  published: string;
  /** Licence or approval that permits use in a commercial AI product. Required. */
  usageApproval: string;
  layer: 'foundational' | 'framework' | 'original-research' | 'licensed-research';
  context?: Source['context'];
}

export interface Passage {
  documentId: string;
  text: string;
  score: number;
  source: Source;
}

export interface Ingestor {
  /** Chunk, embed and index a document whose usageApproval has been checked. */
  ingest(doc: KnowledgeDocument, content: string): Promise<{ chunks: number }>;
  remove(documentId: string): Promise<void>;
}

export interface KnowledgeRetriever {
  readonly name: string;
  retrieve(query: string, opts?: { k?: number; layers?: KnowledgeDocument['layer'][] }): Promise<Passage[]>;
}

/** Used until the private library is connected: retrieves nothing, claims nothing. */
export const noKnowledge: KnowledgeRetriever = {
  name: 'none',
  async retrieve() {
    return [];
  },
};
