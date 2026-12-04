# Testing and implementation report: Phase One

Date: 2026-12-04. Build: Vite production build, Node 22.

## Automated tests (`npm test`): 26 passing
| Area | Covered |
| --- | --- |
| Composer | Placeholder rotates every 5 s only while idle; stops on focus or prompt selection; never auto-submits; Enter sends, Shift+Enter adds a line; empty input focuses the field instead of sending; research mode hidden until search is connected; starters fill without sending |
| Answers | Approved CMO signature sections render; sample answer labeled "not live" with no sources; follow-up questions route to the handler; financial model recalculates deterministically and relabels edited inputs as "Your assumption" |
| Deterministic model | Funnel math, zero-division guards, rate clamping, absolute and relative change |
| Usage | Monthly allowance, per-minute rate limit, monthly reset, research not in plan, allowance reporting |
| Ask handler | Offline unless switched on with key and private prompt; empty input rejected; server-side monthly limit; research refused without search; unresolvable citations removed; unsourced benchmarks downgraded to illustrative; plain-text fallback; analytics receive no question text |

## Rendered checks (Chromium, production build)
| Check | Result |
| --- | --- |
| First contentful paint, homepage, local | 140 ms |
| Cumulative layout shift, homepage | 0.01 |
| Console errors | None |
| Horizontal scroll at 390 px (workspace, brand guide) | None |
| Reduced motion | Placeholder does not rotate; spark does not animate |
| Keyboard | Logical tab order: logo, Conversations, Account, composer |
| Flows | Homepage question to workspace without reload; offline notice; sample answer; follow-up dock |

## Not yet tested (needs the backend)
Live model responses and streaming, real source links and research results, authentication and account isolation, billing sandbox, dashboard ingestion with real events, deployed function routing on Netlify. These stay switched off until verified.

## Known limits
- Conversation history is stored in the browser until accounts exist.
- The privacy preference is stored in the browser until accounts exist; the server never logs conversation content regardless.
- Usage allowances are development placeholders until approved values are set in `USAGE_LIMITS_JSON`.

## Homepage refinement (Dec 4, second pass)
Ported the approved Product-First board into the app: hero label, smaller headline with the lavender underline, Ask Alfie action with Alfie beside it, seven shortcuts, the differentiation section with four capabilities and analytical illustrations, the prompt library with a tonal teal CMO feature, Meet Alfie and a get-started band. Purple interface treatments removed; lavender kept for the mark, spark, underline and the recommendation accent. Rendered previews: `public/brand/screens/`.

## Knowledge engine (branch `feature/knowledge-engine`)
`npm test`: 69 passing. New coverage, mapped to the acceptance tests in `KNOWLEDGE-ENGINE-PLAN.md`:

| # | Result | Where |
| --- | --- | --- |
| A1 Migrations apply on Postgres + pgvector, RLS on every table | Pass | `server/knowledge/migrations.test.ts` (PGlite) |
| A2 Hybrid search fuses keyword-only and vector-only matches | Pass | same |
| A3 Pending, rejected, internal-only, failed, deleted and old-version content never returned | Pass | same |
| A4 PDF, DOCX, PPTX (with speaker notes), XLSX, CSV, TXT extract text | Pass | `server/knowledge/ingest.test.ts` |
| A5 Dedupe, versioning, approval reset on change, only current version served | Pass | same |
| A6 URL ingest refuses http, IPs, off-allowlist domains, private DNS, unsafe redirects, oversize bodies | Pass | same |
| A7 Sanitizer removes emails, phones, amounts, links, references, named terms | Pass | `server/research/research.test.ts` |
| A8 Invented citations dropped, injected instructions neutralized, web text wrapped as untrusted | Pass | `research.test.ts`, `server/ask.test.ts` |
| A9 Research refused when the monthly budget is spent; answer says so | Pass | `server/ask.test.ts` |
| A10 Admin API: 401 without or with a bad token, 403 for non-admins and unconfirmed emails | Pass | `server/admin/admin.test.ts` |
| A11 Analytics and GA4 parameters carry no question or document text | Pass | `server/ask.test.ts`, `src/lib/analytics.test.ts` |
| A12 Knowledge gaps recorded for zero-hit and low-rated answers with redacted topics | Pass | `server/ask.test.ts`, `server/feedback.test.ts` |

Rendered checks: answer with provenance labels, impact block, labeled sources and feedback; `/admin` sign-in with `noindex`.

Still to run on a staging deploy (S1 to S4): real Supabase project, uploads through `/admin`, both research providers against live APIs, non-admin access check, GA4 DebugView.

Known limits: topic labels drop capitalized words to avoid names, so some brand-like terms in camel case (for example "LinkedIn") are kept. URL safety resolves DNS before fetching; a host that changes its DNS between check and fetch is mitigated by the allowlist, not eliminated.
