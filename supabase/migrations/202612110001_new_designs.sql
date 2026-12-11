insert into public.products (id, name, category, currency, base_price, default_color, image_path, fit, tag, available) values
  ('giwa-brown-plaid-toggle-shirt', 'Brown Plaid Toggle Shirt', 'Shirts', 'NGN', 35000, 'brown', '/images/brown-plaid-toggle-shirt.jpeg', 'model', 'NEW', true),
  ('giwa-blue-striped-half-zip', 'Blue Striped Half-Zip Shirt', 'Shirts', 'NGN', 35000, 'blue', '/images/blue-striped-half-zip-shirt.jpeg', 'model', 'NEW', true),
  ('giwa-black-pinstripe-jacket', 'Black Pinstripe Jacket', 'Jackets', 'NGN', 35000, 'black', '/images/black-pinstripe-jacket.jpeg', 'model', 'NEW', true),
  ('giwa-black-plaid-overshirt', 'Black Plaid Overshirt', 'Tops', 'NGN', 35000, 'black', '/images/black-plaid-overshirt.jpeg', 'model', 'NEW', true),
  ('giwa-ivory-zip-jacket-new', 'Ivory Signature Zip Jacket', 'Jackets', 'NGN', 35000, 'ivory', '/images/ivory-zip-jacket-new.jpeg', 'contain', 'NEW', true),
  ('giwa-cream-textured-zip-shirt', 'Cream Textured Zip Shirt', 'Shirts', 'NGN', 35000, 'cream', '/images/cream-textured-zip-shirt.jpeg', 'model', 'NEW', true),
  ('giwa-tan-heritage-zip-jacket', 'Tan Heritage Zip Jacket', 'Jackets', 'NGN', 35000, 'tan', '/images/tan-heritage-zip-jacket.jpeg', 'contain', 'NEW', true),
  ('giwa-marbled-utility-zip-shirt', 'Marbled Utility Zip Shirt', 'Shirts', 'NGN', 35000, 'ivory', '/images/marbled-utility-zip-shirt.jpeg', 'contain', 'NEW', true)
on conflict (id) do update set name = excluded.name, category = excluded.category, base_price = excluded.base_price, default_color = excluded.default_color, image_path = excluded.image_path, fit = excluded.fit, tag = excluded.tag, available = excluded.available, updated_at = now();

insert into public.product_variants (product_id, size, color, price, stock_quantity, available)
select products.id, sizes.size, products.default_color, products.base_price, null, products.available
from public.products
cross join (values ('S'), ('M'), ('L'), ('XL')) as sizes(size)
where products.id in ('giwa-brown-plaid-toggle-shirt', 'giwa-blue-striped-half-zip', 'giwa-black-pinstripe-jacket', 'giwa-black-plaid-overshirt', 'giwa-ivory-zip-jacket-new', 'giwa-cream-textured-zip-shirt', 'giwa-tan-heritage-zip-jacket', 'giwa-marbled-utility-zip-shirt')
on conflict (product_id, size, color) do update set price = excluded.price, available = excluded.available;

insert into public.product_images (product_id, image_path, alt_text, sort_order)
select id, image_path, name, 0 from public.products
where id in ('giwa-brown-plaid-toggle-shirt', 'giwa-blue-striped-half-zip', 'giwa-black-pinstripe-jacket', 'giwa-black-plaid-overshirt', 'giwa-ivory-zip-jacket-new', 'giwa-cream-textured-zip-shirt', 'giwa-tan-heritage-zip-jacket', 'giwa-marbled-utility-zip-shirt')
on conflict (product_id, image_path) do nothing;

insert into public.collections (id, slug, name, description, hero_image, available) values
  ('new-designs', 'new-designs', 'New Designs', 'Fresh GIWA silhouettes made for the next chapter.', '/images/brown-plaid-toggle-shirt.jpeg', true)
on conflict (id) do update set name = excluded.name, description = excluded.description, hero_image = excluded.hero_image, available = excluded.available;

insert into public.collection_products (collection_id, product_id, sort_order)
select 'new-designs', id, row_number() over (order by created_at)::integer from public.products
where id in ('giwa-brown-plaid-toggle-shirt', 'giwa-blue-striped-half-zip', 'giwa-black-pinstripe-jacket', 'giwa-black-plaid-overshirt', 'giwa-ivory-zip-jacket-new', 'giwa-cream-textured-zip-shirt', 'giwa-tan-heritage-zip-jacket', 'giwa-marbled-utility-zip-shirt')
on conflict (collection_id, product_id) do update set sort_order = excluded.sort_order;

insert into public.collection_products (collection_id, product_id, sort_order)
select 'collection-001', id, row_number() over (order by created_at)::integer from public.products
where id in ('giwa-brown-plaid-toggle-shirt', 'giwa-blue-striped-half-zip', 'giwa-black-pinstripe-jacket', 'giwa-black-plaid-overshirt', 'giwa-ivory-zip-jacket-new', 'giwa-cream-textured-zip-shirt', 'giwa-tan-heritage-zip-jacket', 'giwa-marbled-utility-zip-shirt')
on conflict (collection_id, product_id) do nothing;

insert into public.collection_products (collection_id, product_id, sort_order)
select 'outerwear', id, row_number() over (order by created_at)::integer from public.products
where id in ('giwa-black-pinstripe-jacket', 'giwa-ivory-zip-jacket-new', 'giwa-tan-heritage-zip-jacket')
on conflict (collection_id, product_id) do nothing;
