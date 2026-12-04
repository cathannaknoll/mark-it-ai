# mark-it ai: Knowledge Engine and Live Research Plan

Branch: `feature/knowledge-engine`. Nothing here is merged to `main` or deployed until reviewed.

## 1. Audit of the current repository (main @ 5d07ca1)

| Capability | What exists today | Decision |
| --- | --- | --- |
| Database | None | Add Supabase Postgres + pgvector |
| Document storage | None. Netlify Blobs holds usage counters only | Add a private Supabase Storage bucket for source files; keep Blobs for usage counters |
| Authentication | None. Visitors are a salted IP hash; `AuthProvider` interface only | Use Supabase Auth for administrators only, behind an allowlist; public accounts stay Phase Three |
| Web search | Interface only (`noSearch`) | Add native Anthropic and OpenAI web search adapters |
| Knowledge retrieval | Interface only (`noKnowledge`) | Implement hybrid retrieval against Supabase |
| Model provider routing | One Anthropic adapter, live answers off by default | Keep it; add provider routing for research (Anthropic or OpenAI) |
| Conversation IDs | Client-generated IDs, history in browser storage | Preserved unchanged; server now records conversation ID on events |
| Analytics | Server-side operational metadata to the private dashboard (`server/analytics`) | Preserved and extended |
| GA4 | **Not present in this repository** | Added as opt-in (`VITE_GA4_MEASUREMENT_ID`), content-free events only. If GA4 lives on another property today, give me the measurement ID to match it |

Nothing in this branch changes the website design, brand system, Alfie artwork or existing behavior. All new capability stays off until its environment variables are set.

## 2. Architecture

```
Browser (React)                     Netlify Functions (server only)                Supabase
───────────────                     ───────────────────────────────                ────────
Homepage / Workspace  ──/api/ask──▶ ask pipeline                                   Postgres + pgvector
  feedback buttons    ──/api/feedback▶   1 limits (Blobs)                          ├ knowledge_documents
  GA4 (opt-in, no text)                  2 retrieve approved knowledge ───RPC────▶ ├ document_versions
                                         3 research (if mode=research)            ├ knowledge_chunks (vector + tsvector)
/admin (lazy, noindex) ─/api/admin/*▶    │   a sanitize query (no customer data)  ├ ingestion_jobs
  Supabase Auth sign-in                  │   b native web search (Anthropic/OpenAI)├ benchmarks
  upload ──signed URL──────────────────────────────────────────────────────────▶ ├ admin_users
                                         4 strategic answer (evidence as data)    ├ research_runs, answer_events
                                         5 validate + resolve citations            ├ feedback, knowledge_gaps
                                         6 events → dashboard + Postgres           Storage: private "knowledge" bucket
ingest-background (15 min) ◀── jobs ── parse → chunk → embed → index             Auth: admin users only
```

### Intelligence layers and provenance
Every claim and source carries one of three provenance labels, shown in the answer:
- **Live research**: found by web search during this request (`origin: "web"`), with clickable links and retrieval date.
- **Stored knowledge**: retrieved from the approved knowledge library (`origin: "library"`), with publisher, publication date, methodology and usage rights.
- **Alfie's reasoning**: model inference with no source (`basis: "reasoning"`), never presented as research.

Benchmarks additionally come from the structured `benchmarks` table, which the answer can cite like any other source.

### Hybrid retrieval
`match_knowledge(query_embedding, query_text, match_count, filters)` runs a vector search (cosine, HNSW index) and a keyword search (`websearch_to_tsquery`, GIN index) and fuses them with Reciprocal Rank Fusion. It only returns chunks whose document is **indexed, approved and cleared for commercial use**, so restricted research can never reach the product before approval.

### Ingestion
Formats: PDF (unpdf), DOCX (mammoth), PPTX (slide XML via JSZip), XLSX (ExcelJS), CSV (PapaParse), TXT, and approved public URLs (HTML to text).
1. Upload: admin gets a signed upload URL for the private bucket, or submits a URL.
2. A job row is created (`queued`). The background function parses, chunks (~900 tokens, overlap), embeds, and indexes. Status moves `queued → parsing → embedding → indexed` or `failed` with the error.
3. Deduplication: SHA-256 of normalized text. An identical file is linked to the existing document instead of re-indexed. Changed content for the same source creates a new **version**; only the current version is retrievable; older versions are kept for audit.
4. Metadata preserved per document: title, publisher, authors, URL, publication date, industry, geography, company size, sample, methodology, usage rights, license note, category, tags.
5. Google Drive: `DriveSync` interface (folder ID → list → changed files → ingest) is prepared; connecting it needs a Google service account and folder ID.

### Usage rights and approval
`usage_rights`: `public`, `licensed_commercial`, `internal_only`, `restricted`. Every new document starts `pending`. `restricted` and `internal_only` documents need an administrator to record a license note before approval, and `internal_only` never becomes commercially retrievable. Gartner subscription research, proprietary analyst frameworks and confidential employer documents must not be uploaded without written authorization; the upload form states this and requires the uploader to confirm.

### Live research
- Anthropic: Messages API with `web_search_20260318` (`allowed_callers: ["direct"]`, `max_uses` from budget, optional allowed or blocked domains). Citations come from `web_search_result_location` blocks.
- OpenAI: Responses API with `{ "type": "web_search" }`, `include: ["web_search_call.action.sources"]`, domain filters. Citations come from `url_citation` annotations.
- Router: `RESEARCH_PROVIDER=anthropic|openai`.
- **Privacy**: research runs as a separate call that only sees a sanitized, generic research brief. A first step redacts emails, phone numbers, URLs, currency amounts and long numbers, and a planner call rewrites the question without company names, people, financials or confidential details. The user's private context and documents never enter the search call.
- **Prompt injection**: web text is treated as untrusted data, wrapped in delimiters and marked as such; the research call has no tools other than search; the answer call has no tools at all; only URLs that appeared in actual search results survive as citations; instruction-like text in snippets is neutralized.
- **Budgets**: per request (`RESEARCH_MAX_SEARCHES`), per plan per month (existing usage limits), and a monthly spend ceiling (`RESEARCH_MONTHLY_BUDGET_USD`) checked against recorded research cost.

### Strategic reasoning
The answer call receives approved knowledge, benchmarks and (in research mode) live findings, each labeled by provenance. The output contract adds an `impact` block that links a recommendation to the business objective, financial impact, execution priority and KPIs. Validation keeps the existing rules: unresolved citations are removed, unsourced "benchmark" figures are downgraded, findings without a resolvable source are dropped.

### Administrator knowledge center (`/admin`)
Supabase Auth email sign-in; the server verifies the JWT on every call and checks `admin_users`. Non-admins get 403 and the route is not linked anywhere, `noindex`, and excluded from GA4. Features: upload, URL ingest, document list with category, status, version and errors, approve or reject with license note, delete, reindex, and a benchmark editor.

### Analytics
- Preserved: existing dashboard sink events.
- Added server events: retrieval hits, web search count, research cost (estimated vs provider-reported), citations shown, provider, model, latency, feedback.
- Knowledge gaps: questions with no approved knowledge hits or a rating of 2 or lower create a `knowledge_gaps` row with a **redacted topic label**, not the raw question, unless the user opted in to improvement sharing.
- GA4: only `ask_submitted` (mode), `answer_feedback` (rating), `citation_click` (domain), `sample_viewed`. No prompt text, document content or numbers.

## 3. Implementation sequence

1. Migrations and hybrid search function; tested locally against Postgres + pgvector (PGlite).
2. Ingestion library (parsers, chunking, dedup, versioning, URL safety) with unit tests.
3. Supabase-backed retriever and ingestion job runner.
4. Research adapters, sanitizer, injection guards, budgets; wired into the ask pipeline.
5. Admin API and `/admin` UI.
6. Feedback, events, knowledge gaps, opt-in GA4.
7. Staging: create a Supabase project, apply migrations, set env vars on a Netlify deploy preview for this branch, run acceptance tests, then review before any merge.

## 4. Environment variables (new)

| Variable | Where | Purpose |
| --- | --- | --- |
| `SUPABASE_URL` | server | Project URL |
| `SUPABASE_DB_URL` | server only | Pooled Postgres connection (transaction mode). The same SQL is tested locally with PGlite |
| `ADMIN_EMAILS` | server | Allowlist; a confirmed sign-in from one becomes an administrator |
| `ADMIN_REQUIRE_MFA` | server | Require Supabase two-factor (AAL2) for `/admin` |
| `INGEST_SECRET` | server | Shared secret for the background ingester |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | Server access; never exposed |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | browser | Admin sign-in only (RLS denies all table access to anon) |
| `KNOWLEDGE_ENABLED` | server | `true` to use the knowledge library |
| `EMBEDDING_PROVIDER`, `EMBEDDING_MODEL` | server | Default `openai`, `text-embedding-3-small` (1536 dims) |
| `OPENAI_API_KEY` | server | Embeddings and OpenAI research |
| `RESEARCH_PROVIDER` | server | `anthropic` or `openai` |
| `ANTHROPIC_RESEARCH_MODEL`, `OPENAI_RESEARCH_MODEL` | server | Research models |
| `RESEARCH_MAX_SEARCHES` | server | Searches per request (default 5) |
| `RESEARCH_MONTHLY_BUDGET_USD` | server | Hard ceiling for research spend |
| `RESEARCH_ALLOWED_DOMAINS` / `RESEARCH_BLOCKED_DOMAINS` | server | Optional domain controls (one or the other) |
| `URL_INGEST_ALLOWED_DOMAINS` | server | Approved public domains for URL ingestion |
| `PRICE_WEB_SEARCH_PER_1K` | server | For estimated research cost (Anthropic lists $10 per 1,000 searches) |
| `GOOGLE_DRIVE_FOLDER_ID`, `GOOGLE_SERVICE_ACCOUNT_JSON` | server | Drive sync (prepared, not active) |
| `VITE_GA4_MEASUREMENT_ID` | browser | Opt-in GA4 |

Existing variables are unchanged.

## 5. Database migrations
`supabase/migrations/20261204000001_knowledge_engine.sql` creates the extension, enums, tables, indexes, the `match_knowledge` function, RLS policies (enabled on every table, no anon or authenticated policies: only the service role reads or writes), and the `knowledge_gaps_summary` view. `supabase/migrations/20261204000002_benchmarks_search.sql` adds benchmark keyword search and the monthly research spend function. `supabase/migrations/20261204000003_storage_bucket.sql` creates the private `knowledge` bucket.

## 6. Security considerations
- Service role key only in functions. The browser never talks to tables directly.
- Admin endpoints verify the Supabase JWT server-side on every request and check the allowlist; failures are logged without tokens.
- Storage bucket is private; uploads use short-lived signed URLs restricted to the admin's job path; file size and MIME type are checked server-side.
- URL ingestion: HTTPS only, domain allowlist, DNS resolution blocks private, loopback and link-local addresses (SSRF), size and time limits, no redirects off the allowlist.
- Parsers run with size limits; macros and embedded objects are ignored.
- Web research: sanitized queries, no customer data, untrusted-content wrapping, citation allowlisting, budgets.
- Approval gate enforced in SQL, not only in the UI.
- No raw prompts, document text or financial assumptions in GA4 or dashboard events.
- Restricted research requires a license note and admin approval; internal-only documents are never commercially retrievable.

## 7. Acceptance tests

| # | Test | How |
| --- | --- | --- |
| A1 | Migrations apply cleanly on Postgres with pgvector | `npm test` (PGlite) |
| A2 | Hybrid search returns keyword-only and vector-only matches, fused | `npm test` (PGlite) |
| A3 | Pending, rejected, internal-only and failed documents are never returned | `npm test` (PGlite) |
| A4 | Each format (PDF, DOCX, PPTX, XLSX, CSV, TXT) extracts text | `npm test` with generated fixtures |
| A5 | Identical upload is deduplicated; changed content creates version 2 and only v2 is retrievable | `npm test` |
| A6 | URL ingest refuses http, off-allowlist domains, private IPs and oversize bodies | `npm test` |
| A7 | Research query sanitizer removes emails, phones, amounts, URLs | `npm test` |
| A8 | Web citations not present in search results are dropped; injected instructions are neutralized | `npm test` |
| A9 | Research refused when budget is exhausted | `npm test` |
| A10 | Admin endpoints return 401 without a token and 403 for a non-admin | `npm test` |
| A11 | Analytics events contain no question or document text | `npm test` |
| A12 | Knowledge gap recorded for zero-hit and low-rated answers, with redacted topic | `npm test` |
| S1 | Staging: upload each format through `/admin`, approve, ask a question that retrieves it | Manual on deploy preview |
| S2 | Staging: research mode on each provider returns clickable citations labeled "Live research" | Manual |
| S3 | Staging: non-admin account cannot reach `/admin` data | Manual |
| S4 | Staging: GA4 DebugView shows events with no prompt text | Manual |
