create extension if not exists pgcrypto;

create table if not exists public.products (
  id text primary key,
  name text not null,
  category text not null,
  description text,
  currency text not null default 'NGN' check (currency = 'NGN'),
  base_price integer not null check (base_price >= 0),
  default_color text not null,
  image_path text not null,
  fit text not null check (fit in ('model', 'contain')),
  tag text,
  available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(id) on delete cascade,
  size text not null,
  color text not null,
  price integer not null check (price >= 0),
  stock_quantity integer check (stock_quantity is null or stock_quantity >= 0),
  available boolean not null default true,
  created_at timestamptz not null default now(),
  unique (product_id, size, color)
);

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete set null,
  image_path text not null,
  alt_text text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (product_id, image_path)
);

create table if not exists public.collections (
  id text primary key,
  slug text not null unique,
  name text not null,
  description text,
  hero_image text,
  available boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.collection_products (
  collection_id text not null references public.collections(id) on delete cascade,
  product_id text not null references public.products(id) on delete cascade,
  sort_order integer not null default 0,
  primary key (collection_id, product_id)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_reference text not null unique,
  customer_name text not null,
  customer_email text not null,
  customer_phone text,
  delivery_details jsonb not null default '{}'::jsonb,
  status text not null default 'awaiting_payment' check (status in ('awaiting_payment', 'processing', 'shipped', 'completed', 'cancelled')),
  subtotal integer not null check (subtotal >= 0),
  delivery_charge integer not null default 0 check (delivery_charge >= 0),
  total integer not null check (total = subtotal + delivery_charge),
  currency text not null default 'NGN' check (currency = 'NGN'),
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id text references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null,
  selected_size text not null,
  selected_color text not null,
  quantity integer not null check (quantity > 0 and quantity <= 99),
  unit_price integer not null check (unit_price >= 0),
  line_total integer not null check (line_total = quantity * unit_price)
);

create table if not exists public.admin_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role in ('admin', 'editor')),
  created_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.collections enable row level security;
alter table public.collection_products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.admin_profiles enable row level security;
alter table public.site_settings enable row level security;

revoke all on public.products, public.product_variants, public.product_images, public.collections, public.collection_products, public.orders, public.order_items, public.admin_profiles, public.site_settings from anon, authenticated;
grant select on public.products, public.product_images, public.collections, public.collection_products to anon, authenticated;
grant all on public.products, public.product_variants, public.product_images, public.collections, public.collection_products, public.orders, public.order_items, public.admin_profiles, public.site_settings to service_role;

create policy "public can read available products" on public.products for select to anon, authenticated using (available = true);
create policy "public can read product images" on public.product_images for select to anon, authenticated using (true);
create policy "public can read available collections" on public.collections for select to anon, authenticated using (available = true);
create policy "public can read collection products" on public.collection_products for select to anon, authenticated using (exists (select 1 from public.collections c where c.id = collection_id and c.available = true));
create policy "admins can read their profile" on public.admin_profiles for select to authenticated using (user_id = auth.uid());

create index if not exists product_variants_product_id_idx on public.product_variants(product_id);
create index if not exists product_images_product_id_idx on public.product_images(product_id, sort_order);
create index if not exists order_items_order_id_idx on public.order_items(order_id);
create index if not exists orders_created_at_idx on public.orders(created_at desc);
