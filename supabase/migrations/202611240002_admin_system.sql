create table if not exists public.admin_order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  admin_user_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (action in ('PAYMENT_VERIFIED', 'STATUS_CHANGED', 'NOTE_ADDED')),
  from_status text,
  to_status text,
  notes text,
  created_at timestamptz not null default now()
);

alter table public.admin_order_events enable row level security;
revoke all on public.admin_order_events from anon, authenticated;
grant all on public.admin_order_events to service_role;

create policy "admins can read their own order events" on public.admin_order_events
  for select to authenticated
  using (admin_user_id = auth.uid());

create index if not exists admin_order_events_order_idx on public.admin_order_events(order_id, created_at desc);
create index if not exists admin_order_events_admin_idx on public.admin_order_events(admin_user_id, created_at desc);

-- Product photographs use a public read bucket, while uploads and mutations stay server-only.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

drop policy if exists "public can view product images" on storage.objects;
create policy "public can view product images" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'product-images');

drop policy if exists "admins can upload product images" on storage.objects;
create policy "admins can upload product images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and exists (select 1 from public.admin_profiles where user_id = auth.uid()));

drop policy if exists "admins can update product images" on storage.objects;
create policy "admins can update product images" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and exists (select 1 from public.admin_profiles where user_id = auth.uid()))
  with check (bucket_id = 'product-images' and exists (select 1 from public.admin_profiles where user_id = auth.uid()));

drop policy if exists "admins can delete product images" on storage.objects;
create policy "admins can delete product images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and exists (select 1 from public.admin_profiles where user_id = auth.uid()));
