alter table public.orders alter column customer_email drop not null;

comment on column public.orders.customer_email is 'Optional customer email collected at checkout.';
