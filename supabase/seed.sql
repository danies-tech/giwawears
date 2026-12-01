insert into public.products (id, name, category, currency, base_price, default_color, image_path, fit, tag, available) values
  ('giwa-heritage-shirt', 'Checked Short Sleeve Shirt', 'Shirts', 'NGN', 68000, 'black', '/images/heritage-shirt.jpeg', 'model', 'NEW', true),
  ('giwa-ivory-zip-jacket', 'Ivory Zip Pocket Jacket', 'Jackets', 'NGN', 72000, 'ivory', '/images/ivory-jacket.png', 'contain', 'BESTSELLER', true),
  ('giwa-emerald-zip-jacket', 'Emerald Zip Pocket Jacket', 'Jackets', 'NGN', 75000, 'green', '/images/emerald-jacket.png', 'contain', null, true),
  ('giwa-brown-field-jacket', 'Heritage Brown Field Jacket', 'Jackets', 'NGN', 89000, 'brown', '/images/brown-jacket.png', 'contain', null, true),
  ('giwa-marbled-zip-shirt', 'Marbled Zip Shirt', 'Shirts', 'NGN', 64000, 'ivory', '/images/marbled-shirt.png', 'contain', null, true),
  ('giwa-heritage-overshirt', 'GIWA Heritage Overshirt', 'Tops', 'NGN', 58000, 'black', '/images/heritage-campaign.jpeg', 'model', null, true)
on conflict (id) do update set name = excluded.name, category = excluded.category, currency = excluded.currency, base_price = excluded.base_price, default_color = excluded.default_color, image_path = excluded.image_path, fit = excluded.fit, tag = excluded.tag, available = excluded.available, updated_at = now();

insert into public.product_variants (product_id, size, color, price, stock_quantity, available)
select p.id, size_map.size, p.default_color, p.base_price, null, p.available
from public.products p
join (values
  ('giwa-heritage-shirt', 'S'), ('giwa-heritage-shirt', 'M'), ('giwa-heritage-shirt', 'L'), ('giwa-heritage-shirt', 'XL'), ('giwa-heritage-shirt', 'XXL'),
  ('giwa-ivory-zip-jacket', 'S'), ('giwa-ivory-zip-jacket', 'M'), ('giwa-ivory-zip-jacket', 'L'), ('giwa-ivory-zip-jacket', 'XL'),
  ('giwa-emerald-zip-jacket', 'M'), ('giwa-emerald-zip-jacket', 'L'), ('giwa-emerald-zip-jacket', 'XL'),
  ('giwa-brown-field-jacket', 'S'), ('giwa-brown-field-jacket', 'M'), ('giwa-brown-field-jacket', 'L'), ('giwa-brown-field-jacket', 'XL'),
  ('giwa-marbled-zip-shirt', 'S'), ('giwa-marbled-zip-shirt', 'M'), ('giwa-marbled-zip-shirt', 'L'),
  ('giwa-heritage-overshirt', 'M'), ('giwa-heritage-overshirt', 'L'), ('giwa-heritage-overshirt', 'XL')
) as size_map(product_id, size) on size_map.product_id = p.id
on conflict (product_id, size, color) do update set price = excluded.price, available = excluded.available;

insert into public.product_images (product_id, image_path, alt_text, sort_order)
select id, image_path, name, 0 from public.products
on conflict (product_id, image_path) do nothing;

insert into public.collections (id, slug, name, description, hero_image) values
  ('collection-001', 'collection-001', 'The Heritage Form', 'Contemporary pieces rooted in identity.', '/images/heritage-shirt.jpeg'),
  ('outerwear', 'outerwear', 'Outerwear / Presence', 'Layered silhouettes with quiet confidence.', '/images/emerald-jacket.png')
on conflict (id) do update set name = excluded.name, description = excluded.description, hero_image = excluded.hero_image;

insert into public.collection_products (collection_id, product_id, sort_order)
select 'collection-001', id, row_number() over (order by created_at)::integer from public.products
on conflict do nothing;
insert into public.collection_products (collection_id, product_id, sort_order)
select 'outerwear', id, row_number() over (order by created_at)::integer from public.products where category = 'Jackets'
on conflict do nothing;

insert into public.site_settings (key, value) values ('brand_tagline', '"WEAR YOUR STORY."'::jsonb), ('catalogue_source', '"GIWA WEARS Collection 001"'::jsonb)
on conflict (key) do update set value = excluded.value, updated_at = now();

-- Orders are intentionally not seeded. Production order history must come from server-side order creation.
