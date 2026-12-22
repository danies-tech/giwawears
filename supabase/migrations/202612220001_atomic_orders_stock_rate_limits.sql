-- Atomic checkout, stock reservation, safe status changes, and shared rate limits.
--
-- Before this migration the API checked stock but never reduced it, and saved
-- an order and its items in separate requests. Both now happen inside one
-- database transaction, so two customers cannot buy the same last item and a
-- failure can never leave an order without its items.

-- Orders created by place_order hold stock. Older orders never reduced stock,
-- so cancelling them must not add stock back.
alter table public.orders add column if not exists stock_reserved boolean not null default false;

comment on column public.orders.stock_reserved is 'True while this order holds variant stock. Cleared when cancellation returns the stock.';

-- Places an order in a single transaction.
-- Prices, product names and availability come only from the database.
-- Custom error codes: GW001 duplicate submission, GW002 product unavailable,
-- GW003 variant unavailable or not enough stock.
create or replace function public.place_order(p_order jsonb, p_items jsonb)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_item jsonb;
  v_quantity integer;
  v_product record;
  v_variant record;
  v_lines jsonb := '[]'::jsonb;
  v_subtotal integer := 0;
  v_delivery integer := (p_order->>'delivery_charge')::integer;
  v_order public.orders;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Order has no items' using errcode = '22023';
  end if;

  if exists (select 1 from public.orders where idempotency_key = p_order->>'idempotency_key') then
    raise exception 'This order has already been submitted' using errcode = 'GW001';
  end if;

  -- Lock every requested variant in a stable order so concurrent checkouts
  -- queue behind each other instead of deadlocking.
  perform 1
    from public.product_variants v
    join jsonb_to_recordset(p_items) as i("productId" text, size text, color text)
      on v.product_id = i."productId" and v.size = i.size and v.color = i.color
    order by v.id
    for update of v;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_quantity := (v_item->>'quantity')::integer;
    if v_quantity is null or v_quantity < 1 or v_quantity > 99 then
      raise exception 'Invalid quantity' using errcode = '22023';
    end if;

    select id, name, available into v_product
      from public.products where id = v_item->>'productId';
    if not found or not v_product.available then
      raise exception 'One or more products are unavailable' using errcode = 'GW002';
    end if;

    select id, size, color, price, stock_quantity, available into v_variant
      from public.product_variants
      where product_id = v_product.id and size = v_item->>'size' and color = v_item->>'color';
    if not found or not v_variant.available or (v_variant.stock_quantity is not null and v_variant.stock_quantity < v_quantity) then
      raise exception 'One or more selected variants are unavailable' using errcode = 'GW003';
    end if;

    -- NULL stock means unlimited. Repeated lines for one variant see the
    -- already-reduced value because this transaction holds the row lock.
    if v_variant.stock_quantity is not null then
      update public.product_variants set stock_quantity = stock_quantity - v_quantity where id = v_variant.id;
    end if;

    v_subtotal := v_subtotal + v_variant.price * v_quantity;
    v_lines := v_lines || jsonb_build_object(
      'productId', v_product.id,
      'variantId', v_variant.id,
      'productName', v_product.name,
      'selectedSize', v_variant.size,
      'selectedColor', v_variant.color,
      'quantity', v_quantity,
      'unitPrice', v_variant.price,
      'lineTotal', v_variant.price * v_quantity
    );
  end loop;

  insert into public.orders (
    order_reference, idempotency_key, access_token_hash, access_token_expires_at,
    customer_name, customer_email, customer_phone, delivery_details,
    status, subtotal, delivery_charge, total, currency, user_id, stock_reserved
  ) values (
    p_order->>'order_reference', p_order->>'idempotency_key', p_order->>'access_token_hash', (p_order->>'access_token_expires_at')::timestamptz,
    p_order->>'customer_name', p_order->>'customer_email', p_order->>'customer_phone', coalesce(p_order->'delivery_details', '{}'::jsonb),
    'PENDING_PAYMENT', v_subtotal, v_delivery, case when v_delivery is null then null else v_subtotal + v_delivery end, 'NGN', (p_order->>'user_id')::uuid, true
  ) returning * into v_order;

  insert into public.order_items (order_id, product_id, variant_id, product_name, selected_size, selected_color, quantity, unit_price, line_total)
  select v_order.id, l."productId", l."variantId", l."productName", l."selectedSize", l."selectedColor", l.quantity, l."unitPrice", l."lineTotal"
    from jsonb_to_recordset(v_lines) as l("productId" text, "variantId" uuid, "productName" text, "selectedSize" text, "selectedColor" text, quantity integer, "unitPrice" integer, "lineTotal" integer);

  return jsonb_build_object(
    'order', to_jsonb(v_order) - 'access_token_hash' - 'idempotency_key',
    'lines', v_lines
  );
end;
$$;

-- Changes an order's status, returns reserved stock on cancellation, and
-- records the admin event, all in one transaction. The API decides which
-- transitions are allowed and passes the status it saw as p_from_status; if
-- another admin changed the order in the meantime nothing is written.
-- Custom error codes: GW404 order not found, GW409 order changed meanwhile.
create or replace function public.admin_set_order_status(
  p_reference text,
  p_from_status text,
  p_to_status text,
  p_notes text,
  p_admin_user_id uuid,
  p_action text
)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_order record;
begin
  select id, status, stock_reserved into v_order
    from public.orders where order_reference = p_reference
    for update;
  if not found then
    raise exception 'Order not found' using errcode = 'GW404';
  end if;
  if v_order.status <> p_from_status then
    raise exception 'Order status changed. Refresh and try again.' using errcode = 'GW409';
  end if;

  if p_to_status = 'CANCELLED' and v_order.stock_reserved then
    update public.product_variants v
       set stock_quantity = v.stock_quantity + returned.quantity
      from (
        select variant_id, sum(quantity)::integer as quantity
          from public.order_items
         where order_id = v_order.id and variant_id is not null
         group by variant_id
      ) as returned
     where v.id = returned.variant_id and v.stock_quantity is not null;
    update public.orders set stock_reserved = false where id = v_order.id;
  end if;

  update public.orders set status = p_to_status where id = v_order.id;
  insert into public.admin_order_events (order_id, admin_user_id, action, from_status, to_status, notes)
    values (v_order.id, p_admin_user_id, p_action, v_order.status, p_to_status, nullif(p_notes, ''));

  return jsonb_build_object('reference', p_reference, 'status', p_to_status);
end;
$$;

-- Shared rate limiting. Serverless instances do not share memory, so the
-- counters live here. Buckets are hashed by the API and never contain raw IPs.
create table if not exists public.rate_limit_hits (
  id bigint generated always as identity primary key,
  bucket text not null,
  created_at timestamptz not null default now()
);

create index if not exists rate_limit_hits_bucket_created_idx on public.rate_limit_hits(bucket, created_at);

alter table public.rate_limit_hits enable row level security;
revoke all on public.rate_limit_hits from anon, authenticated;
grant all on public.rate_limit_hits to service_role;

-- Returns true and records a hit when the bucket is under its limit,
-- false when the limit is reached.
create or replace function public.hit_rate_limit(p_bucket text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
set search_path = public
as $$
declare
  v_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_bucket, 0));
  delete from public.rate_limit_hits
   where bucket = p_bucket and created_at < now() - make_interval(secs => p_window_seconds);
  select count(*) into v_count from public.rate_limit_hits where bucket = p_bucket;
  if v_count >= p_limit then
    return false;
  end if;
  insert into public.rate_limit_hits (bucket) values (p_bucket);
  -- Occasionally clear rows from buckets that stopped being used.
  if random() < 0.01 then
    delete from public.rate_limit_hits where created_at < now() - interval '1 day';
  end if;
  return true;
end;
$$;

-- These functions run with the caller's rights and are for the server only.
revoke all on function public.place_order(jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.admin_set_order_status(text, text, text, text, uuid, text) from public, anon, authenticated;
revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.place_order(jsonb, jsonb) to service_role;
grant execute on function public.admin_set_order_status(text, text, text, text, uuid, text) to service_role;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
