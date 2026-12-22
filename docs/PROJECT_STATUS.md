# GIWA WEARS Project Status

## Checkout integrity and navigation update — 22 December 2026

- Orders are placed by the `place_order` database function. Stock is checked, reduced and saved with the order and its items in one transaction, so two customers cannot buy the last item and no order can be left without items.
- Cancelling an order returns its stock. Orders placed before this change are marked as not holding stock, so cancelling them changes nothing.
- Admin status changes follow the allowed moves in [order-status.js](../server/order-status.js). Cancelled is final. The admin dropdown shows only allowed moves.
- Sign-up and order rate limits are stored in Supabase, so they work across Vercel instances. Client addresses are hashed before storage.
- The header is shared by every page, stays pinned to the top, and keeps its links visible on phones.
- **Action required:** apply `supabase/migrations/202612220001_atomic_orders_stock_rate_limits.sql` before deploying. Without it, checkout and admin status changes fail.
- Not done: variants removed in the admin form are still kept in the database.

## Customer authentication update — 1 December 2026

Customer authentication, protected checkout/order access, profiles, saved addresses, and account security are implemented. The customer schema is now available, and the live API integration test passed with synthetic users and an order, all subsequently removed. Moniepoint details supplied by the owner and garments-first/separate-delivery settings were saved and read back. Saved-order pricing, NULL optional email, order ownership, RLS isolation, duplicate rejection, unauthorized payment rejection, and WhatsApp text/destination were verified without sending a message or making a payment. See [CUSTOMER_AUTH.md](./CUSTOMER_AUTH.md) for remaining email/browser/deployment checks; this is not a blanket production-ready declaration.

The milestone-01 snapshot below is historical and does not describe the current checkout/authentication feature set.

**As of:** 23 November 2026  
**Milestone:** 01 — Production architecture and security foundation  
**Status:** Foundation implemented and validated locally.

## Completed

- The legacy static prototype has been removed from the deployable project boundary.
- Hardened `server.js` with an explicit asset allowlist, request-size limits, safe errors, method handling, and security headers.
- Initialized React, TypeScript, TanStack Start, TanStack Router, Vite, and Tailwind CSS v4.
- Added organized `src/components`, `src/routes`, `src/lib`, `src/services`, `src/hooks`, `src/stores`, `src/types`, and `src/styles` directories.
- Migrated the branded homepage and collection experience into React components while preserving the existing visual stylesheet and supplied assets.
- Added a typed product contract and API service boundary.
- Added a local bag store using browser storage for the existing add-to-bag interaction.
- Added ESLint, Vitest, React Testing Library setup, TypeScript checking, and production build scripts.
- Added architecture and security documentation.

## Validation

- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm run test` — passed: 1 test file, 1 test.
- `npm run build` — passed: client and SSR bundles generated.
- Browser validation — passed: React route loaded, six API-backed product cards rendered, no page errors.
- Security endpoint checks — passed; see [SECURITY_AUDIT.md](./SECURITY_AUDIT.md).

## Files added or materially changed

- `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig.json`, `vitest.config.ts`, `eslint.config.js`
- `server.js`, `scripts/dev.mjs`
- `src/` architecture and React route/components
- `data/products.json`
- `docs/ARCHITECTURE.md`, `docs/SECURITY_AUDIT.md`, this status file

The production frontend is the React/TanStack application under `src/`. Product fallback data remains available for local development without Supabase; order creation requires Supabase and never writes local customer order files.

## Outstanding issues

- The catalogue and prices are still prototype data pending an authoritative business source.
- JSON files are development persistence, not production storage.
- Payment, checkout, auth, delivery, inventory, admin, and order tracking were intentionally not started.
- A project-specific Git repository has not been established in this workspace.
- The production deployment adapter and environment/secrets management still need to be chosen.

