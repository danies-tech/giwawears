# GIWA WEARS Technical Architecture Proposal

**Status:** Proposed target architecture; not implemented. This document records a direction for review before Milestone 1.

## Principles

- Preserve the requested TanStack Start, React, TypeScript, and Tailwind CSS stack. The audit found no technical reason to replace it; those tools are not yet configured in this workspace.
- Use the approved GIWA screens as the visual and interaction reference. Keep the official elephant emblem and use **WEAR YOUR STORY** as the official tagline.
- Treat the current static page as a prototype. Reuse its verified requirements and content only after catalog confirmation; do not carry over its guessed product data as truth.
- Keep product data, image mapping, checkout provider, persistence, and customer identity behind explicit boundaries. Do not invent a backend, credentials, payment provider, or product assets.
- Build route-level experiences from a small set of shared, domain-relevant components; avoid speculative or one-off component proliferation.

## Proposed application shape

```text
src/
├── routes/
│   ├── __root.tsx                 # document shell, global styles, metadata, error boundary
│   ├── index.tsx                  # home / editorial collection entry
│   ├── collections/
│   │   ├── index.tsx              # collection discovery
│   │   └── $collectionId.tsx      # collection listing
│   ├── products/
│   │   └── $productId.tsx         # product details and variants
│   ├── studio.tsx                 # GIWA custom design flow
│   ├── bag.tsx                    # selected line items and totals
│   ├── checkout.tsx               # details, delivery, payment handoff
│   ├── order-confirmation.tsx     # order result/status
│   ├── account/
│   │   ├── index.tsx              # account overview
│   │   └── orders.tsx             # order history
│   └── admin/                     # only after admin scope/auth is agreed
├── components/
│   ├── layout/                    # site header, footer, navigation, page shell
│   ├── catalog/                   # product card, gallery, filters, sort, price
│   ├── commerce/                  # bag line, totals, checkout summary
│   └── ui/                        # only repeated primitives with clear shared use
├── features/
│   ├── catalog/                   # typed product model, query and image mapping
│   ├── bag/                       # line item and cart-state rules
│   ├── wishlist/                  # favourite-state rules
│   ├── studio/                    # configuration state and design output contract
│   ├── checkout/                  # address, delivery, payment-provider interface
│   └── account/                   # identity and order history interfaces
├── lib/
│   ├── currency.ts                # Naira formatting
│   └── validation/                # shared schemas after API contracts are known
├── styles/
│   └── app.css                    # Tailwind entry, approved theme tokens, base layer
└── types/
    └── domain.ts                  # shared domain types only where needed

public/
└── images/                        # approved source assets; no generated stand-ins
```

This is a proposed folder map, not a mandate to create every route/component in one batch. TanStack Start's current route conventions and the selected version must be confirmed when the project manifest and version are established. Keep server-only data access out of browser bundles, and keep route loaders/actions responsible for route-bound data mutations rather than embedding commerce logic in presentational components.

## Routing and experiences

| Experience | Purpose / boundary |
|---|---|
| `/` | Editorial home page and entry to current collections. Rebuild only after Milestone 1 approval. |
| `/collections` | Collection discovery. |
| `/collections/$collectionId` | Search/filter/sort a confirmed collection. |
| `/products/$productId` | Product details, approved gallery, size/color selection, availability and add-to-bag. |
| `/studio` | Custom design experience. Save/export scope depends on approved design workflow and asset formats. |
| `/bag` | Actual line items, quantities, prices and recalculated totals. |
| `/checkout` | Customer/delivery details and payment handoff via an agreed provider. |
| `/order-confirmation` | Confirmation derived from a trusted order response. |
| `/account`, `/account/orders` | Customer identity and order history, subject to agreed auth/API. |
| `/admin/*` | Separate protected area only if required; the design reference alone does not define permissions or data operations. |

## Data boundaries

The UI needs stable product identities and a typed contract before implementation. A future `Product` model should capture only confirmed fields such as identifier, display name, description, category, price/currency, option variants, availability, and an ordered list of approved image references. Do not assume current array entries, prices, stock, sizes, or colors are authoritative.

Keep catalogue source replaceable (initial curated local data only if the owner approves it; API/CMS if one exists). Validate data at the boundary. Keep payment secrets and provider calls server-side; never collect/store card data in the storefront itself. Store a bag as line items, not a count. Decide persistence only after the commerce/backend source is known. Wishlist persistence similarly depends on whether accounts are in scope.

## Visual system and assets

- Define Tailwind theme tokens from the approved dark charcoal, warm gold, neutral type, spacing, and focus-state language.
- Keep typography pairing close to the references while documenting the approved font sources and local fallbacks.
- Add the supplied elephant mark as the official brand emblem. Preserve its shape and gold treatment; do not redraw it. Request a production transparent/vector source if the owner has one.
- Keep product imagery linked to a confirmed product/variant and gallery order. Separate editorial campaign media from product photography.
- Avoid using `studio-reference.png` or UI-screen crops as product or production hero imagery.
- Provide responsive image sizes and descriptive alt text when approved assets are available. Do not create synthetic substitutes for missing SKUs.

## Validation and quality gates

No tooling currently exists, so add only the minimum checks when Milestone 1 is approved and the stack/version is chosen: formatting/lint, TypeScript check, production build, focused unit tests for domain calculations/filtering, component tests for key controls, and browser-level checks for the core shopping journey. Add end-to-end tooling only when the chosen runtime can support it and the project scope requires it. Verify the route tree, local asset resolution, mobile layout, keyboard operation, and screen-reader names. Do not report checks passing until they have run against the configured app.

## Decisions required before integration work

1. Confirm authoritative product catalog, taxonomy, prices, variants, inventory, and images.
2. Identify existing API/CMS, commerce, authentication, payment, delivery, and order services, if any.
3. Confirm the approved production logo package, hero campaign media, and product-gallery assets.
4. Establish the project Git root and branch/review workflow.
5. Confirm whether customer accounts, admin operations, and design-studio persistence are in Milestone 1 or later.
6. Confirm delivery/payment requirements for the launch market; no provider should be presumed.
