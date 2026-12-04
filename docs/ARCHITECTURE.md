# Architecture

## Principles
- **The prompt is the product.** The homepage opens on the composer; the workspace keeps it docked.
- **Honest by construction.** The UI enables only what `/api/health` reports as connected. Without a model, questions are saved and Alfie says he is not connected. The only answer shown is a fixed sample labeled "Sample answer · not live".
- **Server decides.** Limits, plans and access are enforced in functions against a server store. Browser storage holds conversation history for convenience only.
- **Deterministic math.** Financial outputs come from pure functions in `shared/models`, never from the language model.
- **Evidence is typed.** Every figure carries an `EvidenceKind` (verified, benchmark, assumption, illustrative, modeled, forecast). Benchmarks need a resolvable source or they are downgraded to illustrative.

## Request flow (`POST /api/ask`)
1. Check the master switch (`ALFIE_LIVE`, key, private prompt). Off: return `offline`.
2. Validate input and resolve the subject (visitor = salted IP hash; account later).
3. Enforce allowance and rate limit from the server usage store (Netlify Blobs).
4. Retrieve relevant approved knowledge (`server/retrieval`), top passages only.
5. Research mode only: live web search (`server/search`).
6. Call the model with the private prompt, the public format contract and the retrieved context.
7. Validate the JSON blocks: drop unknown shapes, strip citations that do not resolve to supplied sources, downgrade unsourced benchmarks.
8. Send operational metadata (no content) to the private dashboard.

## Intelligence layers
Foundational knowledge and original Mark-It frameworks, independently authored research and licensed research live in the private knowledge library (built separately) and reach Alfie only through `KnowledgeRetriever`. Live web results arrive through `WebSearch`. User-authorized business information arrives with the question or (later) project files. Deterministic tools run in `shared/models`.

## Frontend
React + TypeScript + Vite, React Router. Fonts are self-hosted (Latin subsets). The brand guide and account pages are lazy-loaded so the homepage renders first. No splash screen.

## Future
Projects (persistent workspaces with conversations, files, findings, models), research library, saved strategies and team accounts slot into the same conversation and answer contracts. They are not shown in navigation until they work.
