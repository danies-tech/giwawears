# Customer authentication and protected checkout

## Deployment prerequisite

Apply [202612010001_customer_accounts.sql](../supabase/migrations/202612010001_customer_accounts.sql) through the authorized Supabase migration workflow before deploying the new API. It adds customer profiles, customer addresses, and nullable `orders.user_id`; it does not assign or delete historical orders. Do not replay already applied migrations.

The initial live schema probe on 1 December 2026 found missing customer tables and order ownership. A subsequent read-only check during the garments-payment update confirmed all required customer-profile, address, and order columns are now available. No migration was replayed. The optional-email migration was preserved.

## Environment and email configuration

- Existing `SUPABASE_URL` and server-only secret/service-role key remain on the API server.
- Existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` initialize browser Supabase Auth. Never expose the secret key through Vite.
- Set `APP_URL` to the trusted storefront origin. Local development uses `http://localhost:3000`; production must use its HTTPS origin.
- In Supabase Authentication URL Configuration, set the Site URL and allow the exact storefront callback and password-reset URLs (`/auth/callback` and `/reset-password`, including the application's redirect query when used).
- Keep the intended email-confirmation policy enabled. Registration uses ordinary `signUp`, not administrative auto-confirmation. Configure an appropriate SMTP service and test actual verification/recovery email delivery before launch.
- Supabase Auth enforces its own password-login/recovery rate limits. The application additionally rate-limits registration and order creation; configure a trusted edge/distributed rate limiter for multiple API instances. Do not trust arbitrary forwarded-IP headers.

## Authentication and authorization model

Public browsing and the local shopping bag do not require authentication. `/checkout`, `/account`, and order-review pages require sign-in. Safe local redirects retain the original checkout destination; authentication does not clear or merge cart contents.

This implementation retains the installed Supabase browser SDK's persistent session and refresh flow. API requests explicitly carry a bearer access token, which the server verifies remotely with `auth.getUser`. Browser session state alone is not authorization. No application authentication cookies are introduced, so cookie SameSite/HttpOnly settings and cookie-based CSRF tokens do not apply to these bearer-only endpoints. Deploy over HTTPS and retain XSS protections; do not add untrusted scripts that can read browser storage.

New orders take `user_id` exclusively from the verified user, not the request body. Owners can retrieve their orders without a guest token. A nonowner cannot use a copied order token to bypass ownership. Historical orders with a null owner retain the existing unexpired token path, now after login; they are not claimed by matching an email or telephone number.

Customer profile/address queries are scoped to the verified owner. RLS also restricts direct authenticated database access to the customer's own profile/address rows. Order records remain server-only; customer APIs select fields without token hashes. Administrative permissions are independent of customer login and payment verification stays restricted to admin operations.

## Payment behavior preserved

### Garments paid now; delivery charged separately

The owner-approved store policy is now `delivery_config.mode = "separate"`. Moniepoint account details supplied by the owner were saved to `payment_bank_details` in live administrator settings, then read back successfully; they are not hardcoded in the UI. The owner confirmation is not an independent bank-account identity check.

For new orders, the server snapshots `delivery_details.paymentScope = "garments_only"` from administrator settings, never from checkout input. The API exposes that saved agreement as `paymentScope`. The amount due now is the server-priced garment subtotal; `delivery_charge` and the final all-in `total` remain NULL because delivery is neither free nor included. This uses the existing JSON order column and requires no additional schema migration. Historical orders without this agreement keep their original quotation behavior; no real existing orders were changed.

Customers see the bank details and garment amount, then open a prefilled WhatsApp payment-proof message. The message explains that delivery will be discussed and charged separately when the package is ready. Customers must manually attach the receipt and press Send. Link generation never updates payment status; GIWA must independently verify receipt of funds. For garments-only orders, recording PAID means the garment payment was verified, not that delivery was paid.

Settings location: `/admin` → Settings → bank details and Delivery configuration JSON (`{"mode":"separate"}`). Refresh the dashboard to load the saved settings and restart the development API after backend changes.

### Other delivery modes and historical orders

Prices and variants are validated server-side. Free/fixed delivery uses the administrator configuration; absent delivery pricing leaves totals unconfirmed. Quotation orders offer “Send order on WhatsApp” with saved customer, delivery, product, variant, and subtotal details so GIWA can communicate the delivery charge. This message explicitly requests delivery confirmation, does not claim a bank transfer was made, and does not present a final payable total. Customers must press Send themselves; a copy-summary fallback is available. Payment confirmation remains separate and requires a finalized delivery charge and total. The WhatsApp destination is unchanged, and opening a link never changes payment status.

## Verification commands

```text
npm run typecheck
npm run lint
npm run test
npm run check
npm run build
npm run db:check
npm run db:check:customers
npm run test:customer:live
```

`db:check:customers` is read-only and retrieves no customer records. `test:customer:live` first checks required schema; only after success does it create uniquely identified QA Auth users and a test order, run API/ownership checks, and remove its own fixtures. It does not send verification emails, WhatsApp messages, or payments. Its confirmed fixture users do not prove registration email delivery. Recovery tokens are generated without sending mail. Run this opt-in command only in an authorized test environment.

The migration, live RLS checks, registration/verification delivery, password-recovery email round trip, and desktop/mobile browser journey must all be verified before describing the milestone as production-ready. Business-approved Terms and Privacy Policy text must be supplied before customer launch.

## Verification results — 1 December 2026

### Latest live result: garments-first checkout

The customer schema probe now passes. `npm run test:customer:live` passed against the actual database using two temporary QA accounts and an order. Verified: login/session restoration; wrong-password denial; profile/address RLS between users; order creation and item persistence; NULL email; server prices; saved garments-only agreement with NULL delivery/final total; owner-only reads; duplicate rejection; anonymous/customer payment-update denial; password recovery token/password change/logout. The WhatsApp builder used the retrieved saved order, verified destination `2348141245141`, decoded customer/product/address details, separate-delivery timing, and absence of access tokens or account numbers. Generating the URL left status PENDING_PAYMENT. No WhatsApp link was opened, no messages/payment were sent, and all created QA users/orders were removed. Confirmed fixtures do not establish actual verification/recovery email delivery or a complete visual browser journey.

### Earlier checks (before the customer migration became available)

- TypeScript, repository ESLint, syntax checks, and production build passed.
- Vitest: 81 tests across 11 files passed. Tests cover registration validation, verification-required signup, callback/session restoration, invalid credentials, recovery UI, logout, safe redirects, cart preservation, address selection/ownership, owner-only order reads, legacy token rules, customer payment denial, optional email, and WhatsApp formatting. Supabase calls in unit/component tests are mocked; these are not proof of live authentication.
- Live catalogue connection passed: six products retrieved.
- The customer schema probe failed as documented above. The opt-in live integration test stopped at schema preflight before creating any QA users or orders. No cleanup was needed, no emails/messages were sent, and no payment was made.
- An isolated HTTP instance of the updated API returned 401 for anonymous profile, order-list, order-review, and order-creation requests.
- Browser checks confirmed anonymous checkout redirects to login, campaign photography loads, and registration has no horizontal overflow at 320, 375, 768, 1024, and 1440 pixels. These checks do not establish the authenticated live checkout journey.
- The existing long-running development API still held the old implementation. After applying the migration, stop the existing development command and restart `npm run dev` to load the updated backend.
- Build succeeded with the existing large-client-chunk advisory (approximately 767 kB uncompressed); code splitting is a follow-up performance improvement.

## Implementation inventory

WhatsApp quotation follow-up: added the delivery-request message builder and [DeliveryWhatsApp](../src/components/DeliveryWhatsApp.tsx) UI to order review. All 87 tests in 12 files, TypeScript, lint, syntax checks, and production build passed. Tests use synthetic saved-order fixtures; no live order, WhatsApp message, or payment was created in this follow-up. The earlier live customer-schema blocker remains unverified.

- Server: [api-server.js](../server/api-server.js), [customer.js](../server/customer.js), [supabase.js](../server/supabase.js), and [customer.test.js](../server/customer.test.js).
- Database: [customer-account migration](../supabase/migrations/202612010001_customer_accounts.sql). Existing migrations were preserved.
- Auth UI: [AuthPage](../src/components/AuthPage.tsx), [AuthCallback](../src/components/AuthCallback.tsx), [PasswordField](../src/components/PasswordField.tsx), and [AccountSecurity](../src/components/AccountSecurity.tsx).
- Routes: [login](../src/routes/login.tsx), [register](../src/routes/register.tsx), [forgot-password](../src/routes/forgot-password.tsx), [reset-password](../src/routes/reset-password.tsx), [auth.callback](../src/routes/auth.callback.tsx), [account](../src/routes/account.tsx), [checkout](../src/routes/checkout.tsx), [order review](../src/routes/order.$reference.tsx), [root provider](../src/routes/__root.tsx), and generated route registration.
- Shared integration: [customer-auth](../src/lib/customer-auth.tsx), [customer service](../src/services/customer.ts), [checkout service](../src/services/checkout.ts), [StoreHeader](../src/components/layout/StoreHeader.tsx), and [account styles](../src/styles/account.css).
- Tests: customer-auth, AuthPage, AuthCallback, AuthProvider, AccountSecurity, Account, and Checkout test files alongside the corresponding source areas.
- Verification/configuration: [package.json](../package.json), [schema probe](../scripts/check-customer-schema.mjs), [live integration harness](../scripts/check-customer-auth.mjs), and [.env.example](../.env.example). Local ignored environment received only the trusted `APP_URL`; privileged credentials were not changed or exposed.
- Documentation: this guide, [ARCHITECTURE](./ARCHITECTURE.md), and [PROJECT_STATUS](./PROJECT_STATUS.md).

Before launch, rotate any privileged Supabase key previously pasted into chat, configure approved policy text and email delivery, apply the migration, then rerun the live integration and real email-link/browser checks. Do not deploy the new customer API against the old schema.

## References

- [Supabase server verification with getUser](https://supabase.com/docs/reference/javascript/auth-getuser)
- [Supabase signup and confirmation policy](https://supabase.com/docs/reference/javascript/auth-signup)
- [Supabase password and recovery flows](https://supabase.com/docs/guides/auth/passwords)
