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
  provider: 'anthropic' | null;
  model: string;
  apiKey: string | null;
  /** Private system instructions. Env only, never committed, never sent to the browser. */
  systemPrompt: string | null;
  /** Live web research: on only with RESEARCH_ENABLED=true and the chosen provider's key. */
  research: boolean;
  searchProvider: 'anthropic' | 'openai' | null;
  openAiKey: string | null;
  anthropicResearchModel: string;
  openAiResearchModel: string;
  researchMaxSearches: number;
  researchMonthlyBudgetUsd: number | null;
  priceWebSearchPer1k: number;
  researchAllowedDomains: string[];
  researchBlockedDomains: string[];
  /** Knowledge library (Supabase). */
  knowledge: boolean;
  supabaseUrl: string | null;
  supabaseServiceKey: string | null;
  databaseUrl: string | null;
  embeddingModel: string;
  urlIngestAllowedDomains: string[];
  adminAllowedEmails: string[];
  limits: Record<Plan, PlanLimits>;
  hashSalt: string;
  dashboardUrl: string | null;
  dashboardToken: string | null;
  /** Rough per-million-token prices used only to ESTIMATE cost. Actual billing comes from the provider. */
  priceInputPerMTok: number | null;
  priceOutputPerMTok: number | null;
}

const num = (v: string | undefined) => (v && !Number.isNaN(Number(v)) ? Number(v) : null);
const list = (v: string | undefined) => (v ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);

export function readConfig(env: Record<string, string | undefined> = process.env): ServerConfig {
  let limits = DEV_LIMITS;
  if (env.USAGE_LIMITS_JSON) {
    try {
      limits = { ...DEV_LIMITS, ...(JSON.parse(env.USAGE_LIMITS_JSON) as Partial<Record<Plan, PlanLimits>>) };
    } catch {
      limits = DEV_LIMITS;
    }
  }
  const apiKey = env.ANTHROPIC_API_KEY || null;
  const rp = (env.RESEARCH_PROVIDER || env.SEARCH_PROVIDER || '').toLowerCase();
  const researchProvider = rp === 'anthropic' || rp === 'openai' ? rp : null;
  return {
    live: env.ALFIE_LIVE === 'true' && Boolean(apiKey) && Boolean(env.ALFIE_SYSTEM_PROMPT),
    provider: apiKey ? 'anthropic' : null,
    model: env.ALFIE_MODEL || 'claude-sonnet-5-5',
    apiKey,
    systemPrompt: env.ALFIE_SYSTEM_PROMPT || null,
    research: env.RESEARCH_ENABLED === 'true' && (researchProvider === 'anthropic' ? Boolean(apiKey) : researchProvider === 'openai' ? Boolean(env.OPENAI_API_KEY) : false),
    searchProvider: researchProvider,
    openAiKey: env.OPENAI_API_KEY || null,
    anthropicResearchModel: env.ANTHROPIC_RESEARCH_MODEL || env.ALFIE_MODEL || 'claude-sonnet-5-5',
    openAiResearchModel: env.OPENAI_RESEARCH_MODEL || 'gpt-5.5',
    researchMaxSearches: Math.min(Math.max(num(env.RESEARCH_MAX_SEARCHES) ?? 5, 1), 20),
    researchMonthlyBudgetUsd: num(env.RESEARCH_MONTHLY_BUDGET_USD),
    priceWebSearchPer1k: num(env.PRICE_WEB_SEARCH_PER_1K) ?? 10,
    researchAllowedDomains: list(env.RESEARCH_ALLOWED_DOMAINS),
    researchBlockedDomains: env.RESEARCH_ALLOWED_DOMAINS ? [] : list(env.RESEARCH_BLOCKED_DOMAINS),
    knowledge: env.KNOWLEDGE_ENABLED === 'true' && Boolean(env.SUPABASE_DB_URL),
    supabaseUrl: env.SUPABASE_URL || null,
    supabaseServiceKey: env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || null,
    databaseUrl: env.SUPABASE_DB_URL || null,
    embeddingModel: env.EMBEDDING_MODEL || 'text-embedding-3-small',
    urlIngestAllowedDomains: list(env.URL_INGEST_ALLOWED_DOMAINS),
    adminAllowedEmails: list(env.ADMIN_EMAILS),
    limits,
    hashSalt: env.USAGE_HASH_SALT || 'dev-only-salt',
    dashboardUrl: env.DASHBOARD_INGEST_URL || null,
    dashboardToken: env.DASHBOARD_INGEST_TOKEN || null,
    priceInputPerMTok: num(env.PRICE_INPUT_PER_MTOK),
    priceOutputPerMTok: num(env.PRICE_OUTPUT_PER_MTOK),
  };
}
