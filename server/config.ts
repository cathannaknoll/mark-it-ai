/**
 * Server configuration, read only from environment variables (see
 * docs/ENVIRONMENT.md). Nothing secret is ever bundled into the frontend.
 */
export type Plan = 'visitor' | 'free' | 'paid' | 'team';

export interface PlanLimits {
  requestsPerMonth: number | null;
  researchPerMonth: number | null;
  requestsPerMinute: number;
  maxInputChars: number;
  maxOutputTokens: number;
}

/** Placeholder allowances for development only. Real allowances are not approved yet: set USAGE_LIMITS_JSON. */
const DEV_LIMITS: Record<Plan, PlanLimits> = {
  visitor: { requestsPerMonth: 5, researchPerMonth: 0, requestsPerMinute: 3, maxInputChars: 4000, maxOutputTokens: 1500 },
  free: { requestsPerMonth: 30, researchPerMonth: 0, requestsPerMinute: 6, maxInputChars: 8000, maxOutputTokens: 2000 },
  paid: { requestsPerMonth: 500, researchPerMonth: 50, requestsPerMinute: 12, maxInputChars: 20000, maxOutputTokens: 4000 },
  team: { requestsPerMonth: null, researchPerMonth: null, requestsPerMinute: 20, maxInputChars: 20000, maxOutputTokens: 4000 },
};

export interface ServerConfig {
  /** Master switch. Live answers run only when this is exactly "true" AND a provider key exists. */
  live: boolean;
  provider: 'anthropic' | 'openai' | null;
  model: string;
  apiKey: string | null;
  /** Private system instructions. Env only, never committed, never sent to the browser. */
  systemPrompt: string | null;
  research: boolean;
  searchProvider: string | null;
  limits: Record<Plan, PlanLimits>;
  hashSalt: string;
  dashboardUrl: string | null;
  dashboardToken: string | null;
  /** Rough per-million-token prices used only to ESTIMATE cost. Actual billing comes from the provider. */
  priceInputPerMTok: number | null;
  priceOutputPerMTok: number | null;
}

const num = (v: string | undefined) => (v && !Number.isNaN(Number(v)) ? Number(v) : null);

export function readConfig(env: Record<string, string | undefined> = process.env): ServerConfig {
  let limits = DEV_LIMITS;
  if (env.USAGE_LIMITS_JSON) {
    try {
      limits = { ...DEV_LIMITS, ...(JSON.parse(env.USAGE_LIMITS_JSON) as Partial<Record<Plan, PlanLimits>>) };
    } catch {
      limits = DEV_LIMITS;
    }
  }
  const selected = env.ALFIE_PROVIDER || 'anthropic';
  const provider = selected === 'openai' || selected === 'anthropic' ? selected : null;
  const apiKey = provider === 'openai' ? env.OPENAI_API_KEY || null :
    provider === 'anthropic' ? env.ANTHROPIC_API_KEY || null : null;
  return {
    live: env.ALFIE_LIVE === 'true' && Boolean(apiKey) && Boolean(env.ALFIE_SYSTEM_PROMPT),
    provider: apiKey ? provider : null,
    model: env.ALFIE_MODEL || (provider === 'openai' ? 'gpt-6.1-terra' : 'claude-sonnet-5-5'),
    apiKey,
    systemPrompt: env.ALFIE_SYSTEM_PROMPT || null,
    research: false, // No real web search adapter is wired yet.
    searchProvider: env.SEARCH_PROVIDER || null,
    limits,
    hashSalt: env.USAGE_HASH_SALT || 'dev-only-salt',
    dashboardUrl: env.DASHBOARD_INGEST_URL || null,
    dashboardToken: env.DASHBOARD_INGEST_TOKEN || null,
    priceInputPerMTok: num(env.PRICE_INPUT_PER_MTOK),
    priceOutputPerMTok: num(env.PRICE_OUTPUT_PER_MTOK),
  };
}
