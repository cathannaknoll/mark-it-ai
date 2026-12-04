/**
 * Operational metadata for the separate private management dashboard.
 * Never includes conversation text, financial assumptions, uploaded files or
 * raw IP addresses. Cost is an ESTIMATE from configured prices; actual cost
 * comes from provider billing and is reconciled in the dashboard.
 */
export interface UsageEvent {
  event: 'request' | 'feedback' | 'account_created' | 'rate_limited' | 'limit_reached' | 'subscription_changed';
  at: string;
  subjectKey: string; // salted hash, not an identity
  plan: string;
  feature?: 'standard' | 'research';
  status?: 'ok' | 'error' | 'limited' | 'offline';
  provider?: string;
  model?: string;
  latencyMs?: number;
  inputTokens?: number;
  outputTokens?: number;
  cachedTokens?: number;
  searchCalls?: number;
  conversationId?: string;
  knowledgeHits?: number;
  citations?: number;
  researchCostUsd?: number | null;
  rating?: number;
  estimatedCostUsd?: number | null;
  costIsEstimate?: true;
}

export interface AnalyticsSink {
  send(e: UsageEvent): Promise<void>;
}

export function estimateCost(inputTokens = 0, outputTokens = 0, pin: number | null, pout: number | null): number | null {
  if (pin === null || pout === null) return null;
  return Math.round(((inputTokens * pin + outputTokens * pout) / 1_000_000) * 1e6) / 1e6;
}

export function dashboardSink(url: string | null, token: string | null): AnalyticsSink {
  return {
    async send(e) {
      if (!url) return;
      try {
        await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: JSON.stringify(e),
          signal: AbortSignal.timeout(2500),
        });
      } catch {
        /* analytics must never break a request */
      }
    },
  };
}
