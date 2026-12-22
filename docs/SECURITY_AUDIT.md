# GIWA WEARS Security Audit

**Milestone:** 01  
**Date:** 23 November 2026  
**Scope:** Node API and static asset boundary.

> Historical record. The `server.js` file named below was later replaced by [server/api-server.js](../server/api-server.js), and static files are now served by Vercel. See [PROJECT_STATUS.md](./PROJECT_STATUS.md) for current changes.

## Findings addressed

### Project-root file exposure — corrected

The original server resolved arbitrary request paths from the project root. That could expose `data/orders.json`, `server.js`, package files, backups, and internal documentation. The hardened server now serves only:

- API routes under `/api/*` only
- explicitly approved files under `/images/`
- documented `/api/*` endpoints

All other paths return JSON `404` responses.

### Customer data exposure — corrected

Orders are not in the public static allowlist. There is no public order-list endpoint. Customer records are only written by the order creation handler and returned to the request that created the order.

### Source/config/backup exposure — corrected

`server.js`, package files, `data/`, `docs/`, `backups/`, `dist/`, and arbitrary project paths are not served. The React frontend is served separately by the TanStack/Vite deployment runtime.

### Unbounded request bodies — corrected

JSON request bodies are capped at 1,000,000 bytes and oversized requests return `413`.

### Unsafe error disclosure — corrected

Clients receive generic `500` responses. Server logs contain method, path, and status only; raw exception messages are not returned for unexpected failures.

### Response hardening — added

The API and approved static responses include `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Content-Security-Policy`, and `Cache-Control` headers.

## Validation performed

| Check | Result |
|---|---|
| `/data/orders.json` | 404 |
| `/server.js` | 404 |
| `/package.json` | 404 |
| approved `/images/giwa-elephant.png` | 200 |
| `/api/products` | 200, six products |
| invalid route | 404 |
| oversized order body | 413 |

## Remaining security work

- Replace JSON persistence with a database and transactional order writes.
- Add authentication/authorization before account or admin routes.
- Add CSRF/origin protections when browser mutations and session cookies are introduced.
- Add rate limiting, structured redacted logging, dependency scanning, secret management, and deployment security headers at the edge.
- Integrate a verified payment provider without handling card data in this application.

