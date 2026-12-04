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
