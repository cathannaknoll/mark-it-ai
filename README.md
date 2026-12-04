# mark-it ai

Strategic marketing intelligence, built for better business decisions. **Make your mark.**

mark-it ai is the product. **Alfie** is the strategic marketing agent inside it. Research and intelligence features carry the name **Mark-It Intelligence**.

This repository holds the product only. It is separate from catherineknoll.com, the personal website repository and the private management dashboard.

## Status: Phase One (product foundation)

| Area | State |
| --- | --- |
| Brand identity, tokens, logo and Alfie assets | Done |
| Product-first homepage and prompt composer | Done |
| Conversational workspace, desktop and mobile | Done |
| Signature answer components | Done, shown with a labeled sample answer |
| Server functions for ask, usage, health | Built; live answers **off** by default |
| Model, knowledge retrieval, web search | Interfaces ready; not connected (Phase Two) |
| Accounts, billing | Interfaces and UI ready; not active (Phases Three and Four) |

Nothing is presented as working until it is. While the model is not connected, the app says so and only shows a clearly labeled sample answer.

## Run it

```bash
npm install
npm run dev          # frontend at http://localhost:5173 (Alfie shows as not connected)
npx netlify dev      # frontend + functions, reads .env
npm test             # unit tests
npm run build        # production build to dist/
```

## Structure

```
src/                 Frontend application (React + TypeScript + Vite)
  brand/             Logo, mark, sparkle, Alfie components
  components/        Composer, answer component library, workspace UI
  pages/             Home, Workspace, Account, Brand guidelines (/brand-guidelines, noindex)
  styles/tokens.css  Design tokens (single source for color, type, space, motion)
shared/              Answer contract and deterministic models shared by client and server
server/              Server-side logic, one folder per concern
  ai/                Model provider adapter, output contract, output validation
  retrieval/         Private knowledge retrieval interface (RAG)
  search/            Live web search interface
  usage/             Allowances, rate limits, server-side enforcement
  auth/              Subject resolution; auth provider interface
  billing/           Billing interface (Stripe, not active)
  analytics/         Operational metadata for the private dashboard
netlify/functions/   /api/ask, /api/usage, /api/health
public/brand/        Logo, icon, social and Alfie asset files
brand/source/        Approved Alfie source SVG
scripts/             Brand asset generator
docs/                Architecture, integration, environment, testing report, knowledge engine plan
supabase/migrations/ Postgres + pgvector schema for the knowledge library (tested with PGlite)
```

See [docs/BACKEND-INTEGRATION.md](docs/BACKEND-INTEGRATION.md) to connect the model, knowledge and search, and [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md) for environment variables.
