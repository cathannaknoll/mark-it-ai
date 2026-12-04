# Environment variables

Set these in the mark-it ai Netlify project (Site configuration › Environment variables). Values are never committed. `.env.example` lists the names.

| Variable | Required for | Notes |
| --- | --- | --- |
| `ALFIE_LIVE` | Live answers | Must be exactly `true`. Live answers also need the two variables below. |
| `ANTHROPIC_API_KEY` | Live answers | Server only. Never exposed to the browser. |
| `ALFIE_SYSTEM_PROMPT` | Live answers | Alfie's private instructions. Environment only, never in the repository. |
| `ALFIE_MODEL` | Optional | Defaults to `claude-sonnet-5-5`. |
| `RESEARCH_ENABLED` | Research mode | `true` only after a search adapter is connected. |
| `SEARCH_PROVIDER`, `SEARCH_API_KEY` | Research mode | Used by the adapter in `server/search`. |
| `USAGE_LIMITS_JSON` | Production | Allowances per plan. Unset means development placeholders, which are **not** approved allowances. |
| `USAGE_HASH_SALT` | Production | Random secret for hashing visitor IPs. |
| `PRICE_INPUT_PER_MTOK`, `PRICE_OUTPUT_PER_MTOK` | Optional | Only for **estimated** cost in analytics. Actual cost comes from provider billing. |
| `DASHBOARD_INGEST_URL`, `DASHBOARD_INGEST_TOKEN` | Optional | Private dashboard endpoint for operational metadata. |
| `AUTH_PROVIDER` | Phase Three | Not used yet. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Phase Four | Not used yet. Use test-mode keys first. |
