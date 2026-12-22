# GIWA WEARS Architecture

## Current customer-account extension — 1 December 2026

See [CUSTOMER_AUTH.md](./CUSTOMER_AUTH.md) for server-verified bearer authentication, account-owned orders, profile/address RLS, callback configuration, and migration prerequisites. The milestone-01 foundation notes below are historical; Supabase and manual-transfer checkout now exist, and the customer schema and API checkout integration have been verified live with temporary QA records. New garments-only payment terms are snapshotted in the existing delivery JSON; final delivery charges remain separate and unknown.

**Milestone:** 01 — Production architecture and security foundation  
**Status:** Implemented locally; payment and checkout intentionally excluded.

## Runtime

- React 19 with TanStack Start and TanStack Router.
- Vite build pipeline with Tailwind CSS v4 through `@tailwindcss/vite`.
- Frontend development server on port 3000.
- Node API service on port 3001, proxied by Vite under `/api`.
- Local JSON persistence remains a development-only boundary for products and orders.

## Source layout

```text
src/
├── components/
│   ├── catalog/       # product cards and collection filters
│   └── layout/        # site shell/header
├── hooks/             # reserved for cross-feature hooks
├── lib/               # currency and shared pure utilities
├── routes/            # TanStack Router route modules
├── services/          # API/data access boundaries
├── stores/            # client state such as the bag
├── styles/            # Tailwind entry and preserved visual stylesheet
└── types/             # domain contracts
```

The existing visual direction remains in `src/styles/legacy.css`, imported by the Tailwind entry at `src/styles/app.css`. This keeps the approved dark charcoal, warm gold, serif/sans pairing, supplied elephant mark, and local clothing imagery intact while components are migrated incrementally.

## Route foundation

The initial route is `/`. The route tree is composed in `src/routeTree.gen.ts` for this milestone and is ready for the file-based route generator as additional routes are added. Checkout, accounts, studio persistence, and admin routes are intentionally not implemented in Milestone 01.

## Data boundaries

- `src/services/catalog.ts` owns catalogue retrieval.
- `src/types/catalog.ts` defines the product contract used by React components.
- `server/api-server.js` owns API routing and validation. Vercel serves it through the `api/` entry files.
- The `place_order` database function prices orders, reserves stock and saves the order with its items in one transaction.
- Customer orders are stored in Supabase; no local order snapshot is used in production.

## Commands

```text
npm run dev        # Vite frontend + Node API
npm run typecheck
npm run lint
npm run test
npm run build
```

