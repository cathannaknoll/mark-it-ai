# Environment variables

Set these in the mark-it ai Netlify project (Site configuration › Environment variables). Values are never committed. `.env.example` lists the names.

| Variable | Required for | Notes |
| --- | --- | --- |
| `ALFIE_LIVE` | Live answers | Must be exactly `true`. Live answers also need the two variables below. |
| `ANTHROPIC_API_KEY` | Live answers | Server only. Never exposed to the browser. |
| `ALFIE_SYSTEM_PROMPT` | Live answers | Alfie's private instructions. Environment only, never in the repository. |
| `ALFIE_MODEL` | Optional | Defaults to `claude-sonnet-5-5`. |
| `RESEARCH_ENABLED` | Live research | `true` to allow research mode. Also needs the chosen provider's key. |
| `RESEARCH_PROVIDER` | Live research | `anthropic` (uses `ANTHROPIC_API_KEY`) or `openai` (uses `OPENAI_API_KEY`). |
| `ANTHROPIC_RESEARCH_MODEL`, `OPENAI_RESEARCH_MODEL` | Optional | Research models. Defaults: `ALFIE_MODEL`, `gpt-5.5`. |
| `RESEARCH_MAX_SEARCHES` | Optional | Searches per request, 1 to 20. Default 5. |
| `RESEARCH_MONTHLY_BUDGET_USD` | Recommended | Research stops for the month once estimated spend reaches this. Answers continue without live research and say so. |
| `RESEARCH_ALLOWED_DOMAINS` / `RESEARCH_BLOCKED_DOMAINS` | Optional | Comma-separated. Allowed takes precedence. |
| `PRICE_WEB_SEARCH_PER_1K` | Optional | For estimates. Default 10 (Anthropic's listed price per 1,000 searches). |
| `KNOWLEDGE_ENABLED` | Knowledge library | `true` to retrieve approved knowledge. Needs `SUPABASE_DB_URL`. |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) | Knowledge center | Server only. `sb_secret_...` or legacy service_role. Storage and token verification. |
| `SUPABASE_DB_URL` | Knowledge library | Pooled Postgres connection string (transaction mode). Server only. |
| `OPENAI_API_KEY` | Embeddings, OpenAI research | Without it, retrieval falls back to keyword search. |
| `EMBEDDING_MODEL` | Optional | Default `text-embedding-3-small` (1536 dimensions, matches the migration). |
| `URL_INGEST_ALLOWED_DOMAINS` | URL ingestion | Comma-separated. Empty means no URLs can be ingested. |
| `INGEST_SECRET` | Knowledge center | Random secret for the background ingester. |
| `ADMIN_EMAILS` | Knowledge center | Comma-separated. A confirmed sign-in from one of these becomes an administrator. |
| `ADMIN_REQUIRE_MFA` | Recommended | `true` requires Supabase two-factor (AAL2) for the knowledge center. |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (or `VITE_SUPABASE_ANON_KEY`) | Knowledge center | `sb_publishable_...`. Administrator sign-in only. RLS blocks every table for this key. The build fails if a secret key is placed in any `VITE_` variable. |
| `GOOGLE_DRIVE_FOLDER_ID`, `GOOGLE_SERVICE_ACCOUNT_JSON` | Drive sync | Prepared, not active yet. |
| `VITE_GA4_MEASUREMENT_ID` | Optional | Enables GA4 with content-free events only. Never loads on `/admin`. |
| `USAGE_LIMITS_JSON` | Production | Allowances per plan. Unset means development placeholders, which are **not** approved allowances. |
| `USAGE_HASH_SALT` | Production | Random secret for hashing visitor IPs. |
| `PRICE_INPUT_PER_MTOK`, `PRICE_OUTPUT_PER_MTOK` | Optional | Only for **estimated** cost in analytics. Actual cost comes from provider billing. |
| `DASHBOARD_INGEST_URL`, `DASHBOARD_INGEST_TOKEN` | Optional | Private dashboard endpoint for operational metadata. |
| `AUTH_PROVIDER` | Phase Three | Not used yet. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Phase Four | Not used yet. Use test-mode keys first. |
