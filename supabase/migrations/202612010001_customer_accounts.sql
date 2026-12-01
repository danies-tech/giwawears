begin;

-- No historical order is assigned to an account based on email or phone.
alter table public.orders add column user_id uuid references auth.users(id) on delete set null;
create index orders_user_id_created_at_idx on public.orders(user_id, created_at desc);

create table public.customer_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (length(full_name) <= 120),
  phone_number text not null default '' check (phone_number = '' or phone_number ~ '^[+0-9()[:space:]-]{7,40}$'),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recipient_name text not null check (length(trim(recipient_name)) between 2 and 120),
  phone_number text not null check (phone_number ~ '^[+0-9()[:space:]-]{7,40}$'),
  state text not null check (length(trim(state)) between 2 and 80),
  city text not null check (length(trim(city)) between 2 and 80),
  address_line text not null check (length(trim(address_line)) between 5 and 300),
  additional_directions text not null default '' check (length(additional_directions) <= 500),
  is_default boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index customer_addresses_user_id_idx on public.customer_addresses(user_id);
create unique index customer_addresses_one_default_per_user on public.customer_addresses(user_id) where is_default;

create function public.set_customer_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.set_customer_updated_at() from public, anon, authenticated;
create trigger customer_profiles_updated_at before update on public.customer_profiles
  for each row execute function public.set_customer_updated_at();
create trigger customer_addresses_updated_at before update on public.customer_addresses
  for each row execute function public.set_customer_updated_at();

alter table public.customer_profiles enable row level security;
alter table public.customer_addresses enable row level security;
revoke all on public.customer_profiles, public.customer_addresses from anon, authenticated;
grant select, insert, update, delete on public.customer_profiles, public.customer_addresses to authenticated;
grant all on public.customer_profiles, public.customer_addresses to service_role;
create policy profiles_self on public.customer_profiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy addresses_self on public.customer_addresses for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Metadata is untrusted, including signups made directly through Supabase.
create function public.create_customer_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  customer_name text := trim(coalesce(new.raw_user_meta_data->>'full_name', ''));
  customer_phone text := trim(coalesce(new.raw_user_meta_data->>'phone_number', ''));
begin
  if jsonb_typeof(new.raw_user_meta_data->'full_name') is distinct from 'string'
    or length(customer_name) not between 2 and 120 then customer_name := ''; end if;
  if jsonb_typeof(new.raw_user_meta_data->'phone_number') is distinct from 'string'
    or customer_phone !~ '^[+0-9()[:space:]-]{7,40}$' then customer_phone := ''; end if;
  insert into public.customer_profiles(user_id, full_name, phone_number)
    values (new.id, customer_name, customer_phone) on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke all on function public.create_customer_profile() from public, anon, authenticated;
create trigger customer_profile_after_signup after insert on auth.users
  for each row execute function public.create_customer_profile();

-- Invoker privileges retain RLS for direct customer writes. The unique index
-- also protects concurrent writers; conflicts roll back the whole statement.
create function public.switch_customer_default_address() returns trigger
language plpgsql set search_path = '' as $$
begin
  if TG_OP = 'UPDATE' and new.user_id is distinct from old.user_id then
    raise exception 'Address owner cannot change' using errcode = '42501';
  end if;
  if new.is_default then
    perform 1 from public.customer_profiles where user_id = new.user_id for update;
    update public.customer_addresses set is_default = false
      where user_id = new.user_id and id <> new.id and is_default;
  end if;
  return new;
end;
$$;
revoke all on function public.switch_customer_default_address() from public, anon, authenticated;
create trigger addresses_switch_default before insert or update of is_default, user_id on public.customer_addresses
  for each row execute function public.switch_customer_default_address();

-- Existing orders/order_items remain service-only; customer API filters owners
-- and explicitly selects safe fields so order access-token hashes stay private.
commit;
