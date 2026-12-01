alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check check (status in ('PENDING_PAYMENT', 'PAYMENT_REVIEW', 'PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'));
alter table public.orders alter column delivery_charge drop not null;
alter table public.orders alter column total drop not null;
alter table public.orders drop constraint if exists orders_total_check;
alter table public.orders add constraint orders_total_check check (total is null or total = subtotal + coalesce(delivery_charge, 0));
alter table public.orders add column if not exists idempotency_key text unique;
alter table public.orders add column if not exists access_token_hash text unique;
alter table public.orders add column if not exists access_token_expires_at timestamptz;

comment on column public.orders.delivery_charge is 'Null until GIWA confirms the delivery quotation.';
comment on column public.orders.total is 'Null while the delivery quotation is pending.';

-- Payment settings are intentionally not seeded. GIWA staff must add verified values:
-- payment_bank_details = {"verified":true,"bankName":"...","accountName":"...","accountNumber":"..."}
-- whatsapp_number = "+234..."
