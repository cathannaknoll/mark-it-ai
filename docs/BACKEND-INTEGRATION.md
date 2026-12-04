# Backend integration

Everything below plugs into `netlify/functions/ask.ts`. Each step can be tested before Alfie is switched on.

## 1. Model (Phase Two)
- Adapter: `server/ai/provider.ts` (`anthropicProvider`). Swap or add providers by implementing `ModelProvider`.
- Set `ANTHROPIC_API_KEY`, `ALFIE_SYSTEM_PROMPT`, optionally `ALFIE_MODEL`.
- Output contract: `server/ai/format-contract.ts` (public). Validation: `server/ai/validate.ts`.
- Switch on with `ALFIE_LIVE=true` only after usage limits (step 4) are configured. Do not launch an unrestricted public endpoint.
- Streaming: the current function returns one JSON response. To stream, emit blocks as they validate (server-sent events) and render them progressively; the sparkle already marks the start of the answer.

## 2. Knowledge library (built on `feature/knowledge-engine`)
See `docs/KNOWLEDGE-ENGINE-PLAN.md` for the full design. Setup:
1. Create a Supabase project. Enable two-factor for administrators if `ADMIN_REQUIRE_MFA=true`.
2. Apply `supabase/migrations/*.sql` in order (`supabase db push`, or paste into the SQL editor).
3. In Supabase Auth, turn off public sign-ups and invite the administrator addresses. Set `ADMIN_EMAILS` to the same list.
4. Set the variables in `docs/ENVIRONMENT.md` (knowledge library and knowledge center sections), then `KNOWLEDGE_ENABLED=true`.
5. Sign in at `/admin`, add sources, approve them. Only approved, indexed, commercially usable content is retrievable; the database enforces this.
- Code: `server/knowledge/` (parsers, chunking, dedupe, versioning, URL safety, hybrid retriever, events), `server/admin/` (auth, routes, storage), `netlify/functions/admin.ts`, `ingest-background.ts`, `ingest-sweep.ts`.
- Do not ingest Gartner subscription research, proprietary analyst frameworks, confidential employer documents or other restricted content without written authorization.

## 3. Live web research
- Providers: `server/research/anthropic.ts` (Messages API, `web_search_20260318`) and `server/research/openai.ts` (Responses API, `web_search`). Choose with `RESEARCH_PROVIDER`.
- The research call only sees a sanitized, generic brief written by a planner step. Customer details never reach a search engine.
- Web text is wrapped as untrusted data, and only citations that match real search results survive.
- Budgets: `RESEARCH_MAX_SEARCHES` per request, `researchPerMonth` per plan, `RESEARCH_MONTHLY_BUDGET_USD` overall.

## 4. Usage and limits
- Allowances: `USAGE_LIMITS_JSON` per plan (requests per month, research per month, requests per minute, input size, output tokens). Placeholders are for development only; real allowances need approval.
- Store: Netlify Blobs (`server/usage/blobs-store.ts`). Counting and refusal happen before the model call.
- Token limits: `maxOutputTokens` per plan caps each response; add monthly token caps in `decide()` if needed.

## 5. Accounts (Phase Three)
- Use an established provider (for example Netlify Identity, Auth0, Clerk or Supabase Auth). Implement `AuthProvider.verify` to read the session server-side and return `{ key: accountId, plan }`.
- Move conversation history from browser storage to a per-account store; every read and write checks the account id.
- Add privacy preferences server-side (improvement sharing off by default) and account deletion.

## 6. Billing (Phase Four)
- Stripe Checkout and the customer portal; no card fields in this app. Implement `BillingProvider`; change entitlements only from verified webhooks (`STRIPE_WEBHOOK_SECRET`). Sandbox first. No prices until approved.

## 7. Private dashboard
- `server/analytics` posts `UsageEvent` metadata to `DASHBOARD_INGEST_URL`: event, plan, feature, status, provider, model, latency, input/output/cached tokens, search calls, estimated cost (flagged as estimate). Never conversation text, assumptions, files or raw IPs.
