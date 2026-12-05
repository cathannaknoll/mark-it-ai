# Activation Checklist: Knowledge Engine and Workspace Memory

Status as of December 5, 2026. Live AI stays off (`ALFIE_LIVE` unset) until every item below passes.

## 1. Supabase key formats
The code supports Supabase's publishable and secret keys and the legacy keys.
- Server: `SUPABASE_SECRET_KEY` (preferred name) or `SUPABASE_SERVICE_ROLE_KEY`, holding `sb_secret_...`. Used only in Netlify functions, sent in the `apikey` header by supabase-js and by the admin token check.
- Browser: `VITE_SUPABASE_PUBLISHABLE_KEY` (preferred name) or `VITE_SUPABASE_ANON_KEY`, holding `sb_publishable_...`. Used only for administrator sign-in and signed uploads.
- The build fails if any `VITE_` variable holds a secret key, a service_role JWT or an OpenAI key.
- `GET /api/admin/config` (administrators only) reports each variable by name and format, never its value.

## 2. Environment variables
| Variable | Needed for | Notes |
| --- | --- | --- |
| `SUPABASE_URL`, `VITE_SUPABASE_URL` | Everything | Same project URL |
| `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` | Admin, storage | `sb_secret_...`, functions scope only, secret |
| `VITE_SUPABASE_PUBLISHABLE_KEY` or `VITE_SUPABASE_ANON_KEY` | Admin sign-in | `sb_publishable_...` |
| `SUPABASE_DB_URL` | Knowledge, workspace, analytics | Transaction pooler string, port 6543, includes the database password. Secret |
| `OPENAI_API_KEY` | Embeddings | Secret |
| `ADMIN_EMAILS` | Admin access | Comma-separated |
| `INGEST_SECRET` | Background ingestion | 32+ random characters. Secret |
| `USAGE_HASH_SALT` | Visitor privacy | 32+ random characters. Secret |
| `ADMIN_REQUIRE_MFA` | Recommended | `true` once two-factor is set up |
| `URL_INGEST_ALLOWED_DOMAINS` | Optional | Only for web page ingestion |
| `KNOWLEDGE_ENABLED` | Later | `true` after the first sources are approved |
| `ALFIE_LIVE`, `ANTHROPIC_API_KEY`, `ALFIE_SYSTEM_PROMPT`, `RESEARCH_*` | Later | Leave unset now |

Set secrets for the **Deploy Previews** context too, so the branch can be tested before anything reaches production.

## 3. Database migrations (apply in order)
1. `20261204000001_knowledge_engine.sql`: knowledge documents, versions, chunks (pgvector + full text), ingestion jobs, benchmarks, admin users, research runs, answer events, feedback, knowledge gaps, hybrid search.
2. `20261204000002_benchmarks_search.sql`: benchmark search, research spend.
3. `20261204000003_storage_bucket.sql`: private `knowledge` bucket.
4. `20261205000004_workspace_memory.sql`: configurable prompts, customer accounts, members, customer context, strategy projects, conversations, messages, memory items.

Apply with `supabase db push`, or paste each file into the Supabase SQL editor in order.

## 4. Security policies
- Row Level Security is on for every table, with no policies for `anon` or `authenticated`. The publishable key cannot read or write any table.
- Views run with the caller's rights (`security_invoker`), and table and function access is revoked from `anon` and `authenticated`.
- The approval gate, internal-only rule and license-note rule are database constraints.
- Workspace data is always scoped by account in server code; Alfie can only propose memory, and only customer-confirmed memory is used.
- Supabase Auth: turn off public sign-ups, invite administrators, set the Site URL to https://mark-it.ai and add https://mark-it.ai/admin as a redirect URL.

## 5. Tests before production activation
- `npm test` passes (migrations, retrieval gate, ingestion, URL safety, sanitizer, injection guard, budgets, admin access, analytics redaction, workspace memory).
- On a deploy preview: `/api/admin/config` shows `ready: true`; sign in at `/admin`; upload each file type; approve; confirm a question retrieves it; confirm a non-admin gets 403.
- Then, separately: switch on live answers in a preview only, run sample questions, then research mode with a monthly budget set.
