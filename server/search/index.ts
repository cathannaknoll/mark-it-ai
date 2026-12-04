import type { Source } from '../../shared/answer';

/**
 * Server-side live web search interface (Phase Two). A provider adapter turns
 * results into Sources with real URLs and publication dates. Results without
 * a date are marked undated and never presented as current.
 */
export interface SearchResult {
  source: Source;
  snippet: string;
}

export interface WebSearch {
  readonly name: string;
  search(query: string, opts?: { maxResults?: number; recencyDays?: number }): Promise<SearchResult[]>;
}

export const noSearch: WebSearch = {
  name: 'none',
  async search() {
    return [];
  },
};
