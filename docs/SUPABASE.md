# Supabase database integration

GIWA WEARS now has a reproducible Supabase/PostgreSQL schema and a server-only data adapter.

## Configuration

Copy `.env.example` to `.env` and set `SUPABASE_URL` plus `SUPABASE_SECRET_KEY` (preferred) or the legacy `SUPABASE_SERVICE_ROLE_KEY`. Set `GIWA_WHATSAPP_NUMBER` in international digits as an environment fallback, or configure the number through the authorized admin settings.

The secret key is read only by `server.js` and `server/supabase.js`. Do not prefix it with `VITE_`, place it in browser code, or commit `.env`.

## Apply the database

Run the migration and product-only seed with the Supabase CLI or in the Supabase SQL editor:

```text
supabase db push
```

The migration is [202611230001_initial_schema.sql](../supabase/migrations/202611230001_initial_schema.sql). The seed is [seed.sql](../supabase/seed.sql).

The bank-transfer checkout additions are in [202611240001_checkout_flow.sql](../supabase/migrations/202611240001_checkout_flow.sql). Apply it after the initial migration. It adds pending-payment statuses, nullable delivery totals for quotations, idempotency keys, and expiring order-access token hashes.

Apply [202611300001_optional_checkout_email.sql](../supabase/migrations/202611300001_optional_checkout_email.sql) after the checkout migration. It allows checkout email to remain empty; the server still validates an email when the customer provides one.

The seed imports the six existing catalogue products, their declared sizes, catalogue colors, approved image paths, two collections, and site settings. Customer orders are created in Supabase only.

## Runtime behavior

- `GET /api/products` reads Supabase when configured and falls back to `data/products.json` for local development without credentials.
- `GET /api/products/:id` returns the product and its variants/images.
- `GET /api/products/:id/variants` returns the variant list.
- `POST /api/orders` validates the request with Zod, resolves product/variant records server-side, ignores browser prices, calculates integer NGN totals, and stores historical snapshots in Supabase.
- `POST /api/orders` creates a `PENDING_PAYMENT` order and returns a one-time response access token. Duplicate submissions with the same idempotency key are rejected.
- `GET /api/orders/:reference?token=...` exposes only the order associated with a valid, expiring access token.
- Without Supabase credentials, catalogue reads can use the local development product file, but order creation is disabled with a clear `503` response. Customer orders are never written to local JSON files.
- Delivery is calculated only when administrator-managed `delivery_config` is verified as either `{"mode":"free"}` or `{"mode":"flat","amount":<integer>}`. Otherwise the order remains a quotation with no payable total or payment instructions.
- The order endpoint applies a short in-memory request limit and the idempotency key is enforced by the database. Use an edge/server rate limiter as well for multi-instance production deployments.

## Verified payment settings

Bank details and the WhatsApp number are not seeded or hardcoded. After verifying the official business account, an administrator can set them in Supabase SQL Editor:

```sql
insert into public.site_settings (key, value) values
  ('payment_bank_details', '{"verified":true,"bankName":"OFFICIAL BANK","accountName":"GIWA WEARS","accountNumber":"0000000000"}'::jsonb),
  ('whatsapp_number', '"2348000000000"'::jsonb)
on conflict (key) do update set value = excluded.value, updated_at = now();
```

Replace the placeholder values with verified details before enabling payment collection. Until then, checkout creates a pending order but withholds payment instructions because delivery and the final total are unconfirmed.

To enable a server-calculated delivery total, save one of these verified delivery configurations through the admin dashboard:

```json
{"mode":"flat","amount":5000}
```

or:

```json
{"mode":"free"}
```

The amount is an integer NGN value. Any missing or unsupported delivery configuration keeps the order total unconfirmed.

## Security model

RLS is enabled on every table. Public roles can read only available catalogue rows and related images/collections. Orders, order items, site settings, and administrative profiles have no public grants. The secret/service key is server-only and is used for server-side order creation.

## Checks

```text
npm run db:check
npm run typecheck
npm run lint
npm run test
npm run build
```

`npm run db:check` skips cleanly when Supabase environment variables are absent; with credentials it verifies the connection and retrieves catalogue rows.

## Admin dashboard setup

Apply the migrations in order, including `supabase/migrations/202611240002_admin_system.sql`. This adds the administrative audit log and the protected product-image storage bucket.

Create an administrator in Supabase Authentication, copy that user's UUID, then add the authorization record from the SQL editor:

```sql
insert into public.admin_profiles (user_id, role)
values ('AUTH_USER_UUID', 'admin')
on conflict (user_id) do update set role = excluded.role;
```

The dashboard is available at `/admin`. It uses the browser-safe `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` values for sign-in, while all privileged data access uses the server-only `SUPABASE_SECRET_KEY`. Never place the secret key in a `VITE_*` variable or commit it.

Administrative operations are exposed only through authenticated `/api/admin/*` routes. Customer orders are not publicly readable. Payment verification is recorded in `admin_order_events` and cannot be performed by customers.

The payment-confirmation page loads the saved order record using its expiring access token, then generates a `https://wa.me/<international-number>?text=...` link from that record. It does not include bank credentials, access tokens, or secrets in the URL. WhatsApp cannot attach a local receipt automatically, so the customer must attach the transfer receipt manually before pressing Send. Opening WhatsApp never changes the order payment status.

