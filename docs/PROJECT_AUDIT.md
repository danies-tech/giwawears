# GIWA WEARS Project Audit

**Audit date:** 22 November 2026  
**Scope:** Files under the current `giwabrand` workspace and the supplied design and image references. This is a read-only audit; no application code was changed.

## Executive summary

This document is the historical audit of the hand-built static storefront that preceded the current production application. The legacy prototype has since been removed; the active application is the TanStack Start, React, TypeScript, and Tailwind project under `src/`.

The desired stack can be adopted without replacing the brand direction. The approved screenshots should guide the information architecture and visual language; use the supplied GIWA elephant emblem and the official tagline **WEAR YOUR STORY**. The product information and photography must be confirmed against an authoritative catalogue before implementation expands.

## 1. Project structure

The complete workspace inventory is:

```text
giwabrand/
├── app.js
├── index.html
├── styles.css
├── public/
│   └── images/
│       ├── brown-jacket.png
│       ├── emerald-jacket.png
│       ├── giwa-elephant.png
│       ├── heritage-campaign.jpeg
│       ├── heritage-shirt.jpeg
│       ├── hero-campaign.png
│       ├── ivory-jacket.png
│       ├── marbled-shirt.png
│       └── studio-reference.png
└── docs/ (created by this audit)
```

No `README`, `AGENTS.md`, `package.json`, lockfile, TypeScript config, Tailwind config, source directory, test directory, or build configuration was present at audit time. There are no ignored or hidden project files inside the workspace. See [TECHNICAL_ARCHITECTURE.md](./TECHNICAL_ARCHITECTURE.md) for the proposed target layout.

## 2. Framework and dependencies

| Area | Observed state |
|---|---|
| Framework | Plain HTML, CSS, and browser JavaScript |
| React / TypeScript | Not present |
| TanStack Start / Router | Not present |
| Tailwind CSS | Not present; styling is in one CSS file |
| Package manager / dependencies | No project manifest or lockfile; no project dependencies installed or declared |
| External runtime resource | Google Fonts stylesheet linked from `index.html`; local fallback font stacks are present |
| Build / deploy configuration | None found |

There is no observed technical limitation that argues against the requested TanStack Start, React, TypeScript, and Tailwind direction. The actual framework baseline is simply missing. Preserve the requested stack when establishing the application; do not mistake the existing static prototype for an existing TanStack implementation.

## 3. Routes and page coverage

There is one document, `index.html`. It has in-page anchors for `#home`, `#shop`, `#story`, and `#craft`; these are sections on the same document, not application routes. The audit checked all 10 hash links in the loaded page and found their targets.

The design references depict a broader product and commerce experience, including collection browsing, a custom design studio, product detail, bag, checkout, order confirmation, customer orders, and an admin dashboard. None of those screens/routes or their underlying workflows exist in the current code. Header links currently point back to sections on the same page. Account and bag actions display notices; they do not navigate to account, checkout, or order pages.

## 4. Product catalogue

The catalogue is an in-memory array in `app.js` with six entries. It is not loaded from a CMS, API, or data file and has no stable product IDs, SKUs, variant records, image galleries, size availability, inventory, product copy, or merchandising timestamps.

| Current display name | Category | Price | Color key | Current image |
|---|---:|---:|---|---|
| Checked Short Sleeve Shirt | Shirts | ₦68,000 | black | `heritage-shirt.jpeg` |
| Ivory Zip Pocket Shirt | Jackets | ₦72,000 | ivory | `ivory-jacket.png` |
| Emerald Zip Pocket Jacket | Jackets | ₦75,000 | green | `emerald-jacket.png` |
| Heritage Brown Field Jacket | Jackets | ₦89,000 | brown | `brown-jacket.png` |
| Marbled Zip Shirt | Shirts | ₦64,000 | ivory | `marbled-shirt.png` |
| GIWA Heritage Overshirt | Tops | ₦58,000 | black | `heritage-campaign.jpeg` |

These values are existing prototype content, not independently verified business data. The ivory entry is named a shirt while assigned to the Jackets category and shown with the supplied long-sleeved jacket image. The last entry uses a campaign collage rather than a product-only view. The Sets category aliases Tops, while Accessories always returns no results. Product labels, taxonomy, prices, and category assignments require owner/catalogue confirmation before they are treated as authoritative.

## 5. Logos and images

The project contains nine image files, totalling approximately 7.7 MB. Dimensions were read from the image files.

| File | Dimensions | Audit classification |
|---|---:|---|
| `giwa-elephant.png` | 768 × 768 | Supplied GIWA elephant emblem; only logo asset found. Keep the official emblem. No vector logo or separate production wordmark was found. |
| `heritage-shirt.jpeg` | 1024 × 768 | Supplied plaid shirt campaign/product collage; contains a model and garment views. |
| `heritage-campaign.jpeg` | 960 × 768 | Supplied branded campaign collage, not a clean product photograph. |
| `hero-campaign.png` | 508 × 405 | Crop derived from the supplied storefront screenshot for the prototype hero. It is mockup-derived imagery, not an original production photo asset. |
| `ivory-jacket.png` | 768 × 768 | Supplied ivory zip jacket front view. |
| `emerald-jacket.png` | 768 × 768 | Supplied emerald zip jacket front view. |
| `brown-jacket.png` | 768 × 768 | Supplied brown jacket front view. |
| `marbled-shirt.png` | 768 × 768 | Supplied marbled shirt front view. |
| `studio-reference.png` | 1152 × 768 | Supplied design/reference screenshot. It is not product photography. |

### Asset gaps

- The supplied light gray zip jacket and white jacket images are not staged under `public/images/` in this workspace.
- The product images staged for the zip jackets and marbled shirt are front-only; separate front/back/detail views, model photography, and gallery ordering are not present for these products.
- The plaid shirt has a collage, not a set of individually prepared gallery assets. The second collage used for the overshirt card also contains campaign material.
- The storefront hero uses a crop from a UI reference screenshot. A source-approved hero campaign photograph/video suitable for production has not been identified in the project.
- No product-specific asset manifest, variant-to-image mapping, image usage rights/approval metadata, or responsive image variants were found.
- Only a raster emblem is present. A transparent or vector production logo/wordmark was not found. Preserve this supplied emblem; request an official production-ready file if one is available rather than redrawing it.
- Additional catalogue cards shown in the designs cannot be mapped to verified products or assets from the workspace alone. Do not create substitute assets or infer product specifications.

The images described as supplied are those actually staged in this workspace. Other user-provided attachments remain outside the project inventory until explicitly staged as source assets.

## 6. Styling and components

`index.html` contains the full page structure. `styles.css` contains all styling on a single very long line, including CSS variables, desktop/mobile breakpoints, and visual states. The page uses DM Sans and Playfair Display from Google Fonts with local system fallbacks. The styling is not Tailwind and there is no component system or reusable design-token package.

The visual treatment already echoes several approved references: charcoal backgrounds, gold accents, serif editorial headings, the supplied elephant emblem, responsive product cards, and the **WEAR YOUR STORY** message. The current hero crop and product-card imagery are prototype treatments and should be reconciled with approved, original assets before a production launch.

## 7. Reusable functionality

The following behaviors exist in `app.js` and can guide future requirements. They are tightly coupled to the static page today and are not production-ready modules:

- Client-side category, color, and maximum-price filtering.
- Newest and price sorting (the “newest” order is currently just array order).
- Name-based search opened from the header.
- Wishlist toggle with a transient notice.
- A bag count increment with a transient notice.
- A three-position hero-background shift, mobile menu toggle, and basic empty-results state.
- Naira price formatting through `Intl.NumberFormat` locale behavior.

Search/category/price state, favourites, and bag contents are not persisted. The bag stores only a count, not selected products, quantities, or prices. Filters, sorting, cart state, and search are lost on refresh. There are no reusable React components or typed service boundaries to carry over directly; behavior should be reimplemented as intentional, testable feature modules after requirements and data contracts are agreed.

## 8. Existing testing and project checks

No test framework, test files, lint configuration, type check, build script, or package-level check command was found. Consequently, there is no existing test suite to run, and `npm test`/build commands are not available from this project.

Checks run for this audit:

| Check | Result |
|---|---|
| `node --check app.js` | Passed: no JavaScript syntax error reported. |
| Browser load of `index.html` and referenced page images | Passed for the loaded static page: all seven `<img>` references reported complete with nonzero natural width. The CSS hero background URL also resolved in the loaded browser. |
| In-page anchor targets | Passed: all 10 `href="#…"` links target an element in the document. |
| Project build, type check, automated unit/e2e tests | Not available: no manifest, framework configuration, or test runner exists. No claim is made that such checks pass. |

The browser check verifies the static prototype at its local file URL, not a deployed build or runtime server configuration.

## 9. Git/repository boundary

There is no `.git` directory in the workspace. Git discovery resolves upward to `C:\Users\danju`, reports no commits on the current branch, and `git status` enumerates unrelated user-profile files. This is not a usable project repository boundary. Do not use broad Git operations from this state. Establish or attach the intended project-specific Git repository before Milestone 1.

## 10. Findings summary

1. **Existing project status:** Static single-page storefront prototype, not a configured application project.
2. **Reusable code:** Catalogue filter/sort/search, wishlist toggle, transient bag count, responsive navigation and Naira formatting are behavior references, not framework-level reusable modules.
3. **Technical problems:** Requested stack absent; no build/deploy path, typed data layer, real routes, persistence, checkout/account services, tests, or project Git root. Catalogue has inconsistent classification and placeholder coverage.
4. **Missing assets:** Some supplied jacket images are not staged; product galleries/detail/model views and production hero imagery are incomplete; no vector/transparent logo variant found. Do not fabricate replacements.
5. **Proposed architecture:** See [TECHNICAL_ARCHITECTURE.md](./TECHNICAL_ARCHITECTURE.md).
6. **Recommended development sequence:** See [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md).
7. **Verification results:** `node --check` and static browser asset/anchor checks passed. Build, type, and automated test verification are unavailable until project tooling exists; details in [PROJECT_STATUS.md](./PROJECT_STATUS.md).
