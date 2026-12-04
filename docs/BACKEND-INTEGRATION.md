# Backend integration

Everything below plugs into `netlify/functions/ask.ts`. Each step can be tested before Alfie is switched on.

## 1. Model (Phase Two)
- Adapter: `server/ai/provider.ts` (`anthropicProvider`). Swap or add providers by implementing `ModelProvider`.
- Set `ANTHROPIC_API_KEY`, `ALFIE_SYSTEM_PROMPT`, optionally `ALFIE_MODEL`.
- Output contract: `server/ai/format-contract.ts` (public). Validation: `server/ai/validate.ts`.
- Switch on with `ALFIE_LIVE=true` only after usage limits (step 4) are configured. Do not launch an unrestricted public endpoint.
- Streaming: the current function returns one JSON response. To stream, emit blocks as they validate (server-sent events) and render them progressively; the sparkle already marks the start of the answer.

## 2. Private knowledge retrieval (RAG)
- Implement `KnowledgeRetriever` and `Ingestor` from `server/retrieval/index.ts` against the private library (vector store of your choice).
- Every `KnowledgeDocument` needs `usageApproval`. Do not ingest Gartner subscription research, proprietary analyst frameworks, confidential employer documents or other restricted content without authorization.
- Return only the top passages for each question. Each passage carries a full `Source` (publisher, date, URL, context) so citations resolve.

## 3. Live web search (research mode)
- Implement `WebSearch` in `server/search/index.ts`. Map results to `Source` with real URLs and publication dates.
- Set `SEARCH_PROVIDER`, `SEARCH_API_KEY`, `RESEARCH_ENABLED=true`. Research usage is counted separately.
- Show progress messages only for steps that really run (for example, emit "Searching current sources" when the search call starts).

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
