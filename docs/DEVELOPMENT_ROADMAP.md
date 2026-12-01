# GIWA WEARS Development Roadmap

**Status:** Proposed sequence for approval. No milestone work has started in this audit.

The approved screens describe a broad shopping and brand experience. Deliver the work in small, verifiable slices so catalogue, asset, and commerce assumptions are resolved before they shape application behavior. The visual references are the primary direction; the current static prototype is an implementation artifact, not a replacement specification.

## Before Milestone 1: project and product decisions

- Establish the actual project Git root, branch/review workflow, and intended package manager. The current workspace has no `.git`; Git resolves to the parent user folder.
- Confirm whether there is a canonical catalogue, CMS, commerce API, identity service, payment provider, order system, or delivery integration outside this workspace.
- Confirm product names, categories, Naira prices, sizes, color variants, inventory/availability, and supported delivery areas using an authoritative source.
- Identify approved production-ready brand/logo files and campaign imagery. Map each planned product/variant to supplied original images. Do not generate or invent absent assets.
- Agree the initial launch surface and whether the design studio, accounts, order tracking, and admin screens are launch requirements.
- Confirm minimum supported browsers/devices, accessibility expectations, and performance target.

## Milestone 1 — Establish the application foundation

**Proposed scope:** Create the TanStack Start + React + TypeScript + Tailwind app foundation, repository checks, root route/document shell, and a token layer that expresses the approved visual direction. Do not rebuild the homepage in this milestone unless the approved milestone explicitly includes it.

**Acceptance:**

- The app starts and produces a production build from a documented project command.
- TypeScript and lint/format checks are configured and run successfully.
- Route tree and error/not-found handling are explicit.
- Tailwind tokens preserve the approved dark/gold/neutral direction, the official elephant emblem, and **WEAR YOUR STORY**.
- No unapproved assets, product claims, payment assumptions, or unrelated components are introduced.
- A minimal smoke check can confirm the app shell loads.

## Milestone 2 — Catalogue contracts and collection browsing

**Proposed scope:** Implement a validated typed product contract connected to the confirmed catalogue source, collection routes, product cards, image mapping, filtering, sorting, and search. Bring in only approved assets.

**Acceptance:** Correct product/category/price/variant mappings; empty/loading/error states; keyboard-accessible filters and controls; no broken product images; focused tests for catalogue transformations.

## Milestone 3 — Product detail and bag

**Proposed scope:** Product detail route, approved galleries and variants, size/availability behavior, and real line-item bag with quantity, subtotal, and currency formatting.

**Acceptance:** Variant selection affects the correct item/price/availability; bag totals derive from line items; empty bag and invalid/unavailable states work; refresh behavior matches the agreed persistence model.

## Milestone 4 — Checkout and order status

**Proposed scope:** Delivery details, fees, payment handoff, confirmation and order status using agreed server-side commerce/payment integrations.

**Acceptance:** No client-only false payment confirmation; order state is returned by the service; address/payment errors are clear; sensitive provider keys remain server-side; a test/sandbox flow is verified before launch.

## Milestone 5 — Studio and customer account

**Proposed scope:** Design studio workflow, saved designs, account, order history, and wishlist persistence where those services and launch requirements are confirmed.

**Acceptance:** Designs and account data follow agreed ownership/access rules; studio exports use approved formats and garment options; no unsupported save/upload claims.

## Milestone 6 — Operations, security, and release readiness

**Proposed scope:** Admin surface if required, access control, observability, content/product operations, performance/accessibility review, deployment setup, and runbook.

**Acceptance:** Protected operations have role checks; production configuration is documented; supported devices, route journeys, and payment sandbox are verified; rollback and incident ownership are known.

## Sequencing constraints

- Do not start Milestone 1 until the project root and Git boundary are corrected and the owner approves the milestone.
- Catalogue and asset truth must precede catalogue expansion. Pricing, stock, size, color and availability should not be inferred from screenshots.
- Payment, shipping, auth, and admin integration require confirmed providers and access boundaries.
- Milestone estimates should be added after the external systems, launch surface, and canonical product data are known; this audit does not invent durations or staffing assumptions.
