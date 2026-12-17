alter table public.order_catalog
  add column if not exists stock_quantity integer
  check (stock_quantity is null or stock_quantity >= 0);

alter table public.orders
  add column if not exists tracking_number text not null default ''
  check (length(btrim(tracking_number)) <= 100);

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
revoke all on table public.admin_users from public, anon, authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
  )
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create or replace view public.store_products
with (security_barrier = true)
as
select
  product_id,
  product_name,
  unit_price,
  image_path,
  (stock_quantity is not null) as stock_configured,
  coalesce(stock_quantity > 0, false) as in_stock
from public.order_catalog
where is_active;

grant select on public.store_products to anon, authenticated;
revoke all on table public.order_catalog from public, anon, authenticated;

insert into storage.buckets (id, name, public)
values ('baram-product-images', 'baram-product-images', true)
on conflict (id) do update set public = true;

drop policy if exists "Public can read baram product images" on storage.objects;
create policy "Public can read baram product images"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'baram-product-images');

drop policy if exists "Admins can upload baram product images" on storage.objects;
create policy "Admins can upload baram product images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'baram-product-images'
    and public.is_admin()
  );

drop policy if exists "Admins can update baram product images" on storage.objects;
create policy "Admins can update baram product images"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'baram-product-images'
    and public.is_admin()
  )
  with check (
    bucket_id = 'baram-product-images'
    and public.is_admin()
  );

drop policy if exists "Admins can delete baram product images" on storage.objects;
create policy "Admins can delete baram product images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'baram-product-images'
    and public.is_admin()
  );

create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stats jsonb;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges are required';
  end if;

  select jsonb_build_object(
    'total_products', (select count(*) from public.order_catalog),
    'total_members', (select count(*) from auth.users),
    'total_orders', (select count(*) from public.orders),
    'paid_order_amount', coalesce((
      select sum(total_amount)
      from public.orders
      where status = 'paid'
    ), 0),
    'shipping_pending_orders', (
      select count(*)
      from public.orders
      where status = 'preparing_shipment'
    ),
    'recent_orders', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', recent.id,
          'order_number', recent.order_number,
          'created_at', recent.created_at,
          'customer_name', recent.customer_name,
          'customer_email', recent.customer_email,
          'total_amount', recent.total_amount,
          'status', recent.status
        )
        order by recent.created_at desc
      )
      from (
        select
          id,
          order_number,
          created_at,
          customer_name,
          customer_email,
          total_amount,
          status
        from public.orders
        order by created_at desc
        limit 10
      ) as recent
    ), '[]'::jsonb)
  )
  into v_stats;

  return v_stats;
end;
$$;

create or replace function public.admin_list_products()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_products jsonb;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges are required';
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'product_id', product.product_id,
      'product_name', product.product_name,
      'unit_price', product.unit_price,
      'image_path', product.image_path,
      'stock_quantity', product.stock_quantity,
      'is_active', product.is_active
    )
    order by product.product_name
  ), '[]'::jsonb)
  into v_products
  from public.order_catalog as product;

  return v_products;
end;
$$;

create or replace function public.admin_upsert_product(
  p_product_id text,
  p_product_name text,
  p_unit_price integer,
  p_stock_quantity integer,
  p_is_active boolean,
  p_image_path text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.order_catalog;
  v_product_id text := btrim(coalesce(p_product_id, ''));
  v_product_name text := btrim(coalesce(p_product_name, ''));
  v_image_path text := btrim(coalesce(p_image_path, ''));
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges are required';
  end if;

  if v_product_id !~ '^[A-Za-z0-9_-]{1,40}$'
    or length(v_product_name) not between 1 and 120
    or p_unit_price is null
    or p_unit_price < 0
    or p_stock_quantity is null
    or p_stock_quantity < 0
    or p_is_active is null
    or length(v_image_path) > 2048
    or not (v_image_path like 'https://%' or v_image_path like './images/%') then
    raise exception 'Product information is invalid';
  end if;

  insert into public.order_catalog (
    product_id,
    product_name,
    unit_price,
    stock_quantity,
    is_active,
    image_path
  )
  values (
    v_product_id,
    v_product_name,
    p_unit_price,
    p_stock_quantity,
    p_is_active,
    v_image_path
  )
  on conflict (product_id) do update
  set product_name = excluded.product_name,
      unit_price = excluded.unit_price,
      stock_quantity = excluded.stock_quantity,
      is_active = excluded.is_active,
      image_path = excluded.image_path
  returning * into v_product;

  return to_jsonb(v_product);
end;
$$;

create or replace function public.admin_delete_product(p_product_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges are required';
  end if;

  delete from public.order_catalog
  where product_id = p_product_id;

  if not found then
    raise exception 'Product not found';
  end if;
end;
$$;

create or replace function public.admin_list_orders(
  p_search text default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges are required';
  end if;

  select jsonb_build_object(
    'total_count', (
      select count(*)
      from public.orders as order_row
      where v_search is null
        or order_row.order_number ilike '%' || v_search || '%'
        or order_row.customer_name ilike '%' || v_search || '%'
        or order_row.customer_email ilike '%' || v_search || '%'
        or order_row.customer_phone ilike '%' || v_search || '%'
    ),
    'items', coalesce((
      select jsonb_agg(to_jsonb(page_rows) order by page_rows.created_at desc)
      from (
        select
          id,
          order_number,
          created_at,
          customer_name,
          customer_phone,
          customer_email,
          total_amount,
          status,
          tracking_number
        from public.orders as order_row
        where v_search is null
          or order_row.order_number ilike '%' || v_search || '%'
          or order_row.customer_name ilike '%' || v_search || '%'
          or order_row.customer_email ilike '%' || v_search || '%'
          or order_row.customer_phone ilike '%' || v_search || '%'
        order by created_at desc
        limit v_limit
        offset v_offset
      ) as page_rows
    ), '[]'::jsonb)
  )
  into v_result;

  return v_result;
end;
$$;

create or replace function public.admin_get_order(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges are required';
  end if;

  select jsonb_build_object(
    'order', to_jsonb(order_row) - 'user_id',
    'items', coalesce((
      select jsonb_agg(to_jsonb(item_row) order by item_row.product_name)
      from public.order_items as item_row
      where item_row.order_id = order_row.id
    ), '[]'::jsonb)
  )
  into v_result
  from public.orders as order_row
  where order_row.id = p_order_id;

  if v_result is null then
    raise exception 'Order not found';
  end if;

  return v_result;
end;
$$;

create or replace function public.admin_update_order(
  p_order_id uuid,
  p_status text,
  p_tracking_number text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_status text;
  v_tracking_number text := btrim(coalesce(p_tracking_number, ''));
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges are required';
  end if;

  if p_status is null or p_status not in (
    'order_received',
    'payment_pending',
    'paid',
    'preparing_shipment',
    'in_transit',
    'delivered',
    'canceled'
  ) or length(v_tracking_number) > 100 then
    raise exception 'Order update information is invalid';
  end if;

  select status
  into v_old_status
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Order not found';
  end if;

  update public.orders
  set status = p_status,
      tracking_number = v_tracking_number
  where id = p_order_id;

  if p_status = 'canceled' and v_old_status <> 'canceled' then
    update public.order_catalog as product
    set stock_quantity = product.stock_quantity + item.quantity
    from public.order_items as item
    where item.order_id = p_order_id
      and item.product_id = product.product_id
      and product.stock_quantity is not null;
  end if;
end;
$$;

create or replace function public.admin_list_members(
  p_email_search text default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_search text := nullif(btrim(coalesce(p_email_search, '')), '');
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges are required';
  end if;

  with filtered_users as (
    select id, email, created_at
    from auth.users
    where v_search is null or email ilike '%' || v_search || '%'
  )
  select jsonb_build_object(
    'total_count', (select count(*) from filtered_users),
    'items', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'email', members.email,
          'created_at', members.created_at,
          'order_count', members.order_count
        )
        order by members.created_at desc
      )
      from (
        select
          filtered_users.id,
          filtered_users.email,
          filtered_users.created_at,
          count(order_row.id) as order_count
        from filtered_users
        left join public.orders as order_row
          on order_row.user_id = filtered_users.id
        group by filtered_users.id, filtered_users.email, filtered_users.created_at
        order by filtered_users.created_at desc
        limit v_limit
        offset v_offset
      ) as members
    ), '[]'::jsonb)
  )
  into v_result;

  return v_result;
end;
$$;

create or replace function public.create_order(
  p_orderer_name text,
  p_orderer_phone text,
  p_recipient_name text,
  p_recipient_phone text,
  p_postal_code text,
  p_address text,
  p_address_detail text,
  p_delivery_request text,
  p_order_items jsonb
)
returns table (order_id uuid, order_number text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_customer_email text;
  v_orderer_name text := btrim(coalesce(p_orderer_name, ''));
  v_orderer_phone text := btrim(coalesce(p_orderer_phone, ''));
  v_recipient_name text := btrim(coalesce(p_recipient_name, ''));
  v_recipient_phone text := btrim(coalesce(p_recipient_phone, ''));
  v_postal_code text := btrim(coalesce(p_postal_code, ''));
  v_address text := btrim(coalesce(p_address, ''));
  v_address_detail text := btrim(coalesce(p_address_detail, ''));
  v_delivery_request text := btrim(coalesce(p_delivery_request, ''));
  v_line jsonb;
  v_product_id text;
  v_quantity_text text;
  v_quantity integer;
  v_product_name text;
  v_image_path text;
  v_unit_price integer;
  v_stock_quantity integer;
  v_line_total bigint;
  v_subtotal bigint := 0;
  v_shipping_fee integer;
  v_discount_amount bigint := 0;
  v_total_amount bigint;
  v_seen_product_ids text[] := array[]::text[];
  v_validated_items jsonb := '[]'::jsonb;
  v_order_id uuid;
  v_order_number text;
begin
  if v_user_id is null then
    raise exception 'Authentication is required to create an order';
  end if;

  select users.email
    into v_customer_email
  from auth.users as users
  where users.id = v_user_id;

  if v_customer_email is null then
    raise exception 'A verified account email is required to create an order';
  end if;

  if length(v_orderer_name) not between 1 and 80
    or length(v_orderer_phone) not between 1 and 30
    or length(v_recipient_name) not between 1 and 80
    or length(v_recipient_phone) not between 1 and 30
    or length(v_postal_code) not between 1 and 20
    or length(v_address) not between 1 and 300
    or length(v_address_detail) > 300
    or length(v_delivery_request) > 500 then
    raise exception 'Required order information is invalid';
  end if;

  if jsonb_typeof(p_order_items) is distinct from 'array'
    or jsonb_array_length(p_order_items) not between 1 and 50 then
    raise exception 'At least one valid order item is required';
  end if;

  for v_line in
    select item.value
    from jsonb_array_elements(p_order_items) as item(value)
    order by item.value ->> 'productId'
  loop
    v_product_id := nullif(btrim(v_line ->> 'productId'), '');
    v_quantity_text := v_line ->> 'quantity';

    if v_product_id is null
      or v_quantity_text is null
      or v_quantity_text !~ '^[1-9][0-9]?$' then
      raise exception 'An order item has an invalid product or quantity';
    end if;

    v_quantity := v_quantity_text::integer;
    if v_quantity > 99 or v_product_id = any(v_seen_product_ids) then
      raise exception 'An order item is duplicated or its quantity is invalid';
    end if;

    select
      catalog.product_name,
      catalog.unit_price,
      catalog.image_path,
      catalog.stock_quantity
    into
      v_product_name,
      v_unit_price,
      v_image_path,
      v_stock_quantity
    from public.order_catalog as catalog
    where catalog.product_id = v_product_id
      and catalog.is_active
    for update;

    if not found then
      raise exception 'An order item is unavailable';
    end if;
    if v_stock_quantity is null or v_stock_quantity < v_quantity then
      raise exception 'There is not enough stock for an order item';
    end if;

    v_seen_product_ids := array_append(v_seen_product_ids, v_product_id);
    v_line_total := v_unit_price::bigint * v_quantity;
    v_subtotal := v_subtotal + v_line_total;
    v_validated_items := v_validated_items || jsonb_build_array(jsonb_build_object(
      'product_id', v_product_id,
      'product_name', v_product_name,
      'image_path', v_image_path,
      'unit_price', v_unit_price,
      'quantity', v_quantity,
      'line_total', v_line_total
    ));
  end loop;

  v_shipping_fee := case
    when v_subtotal = 0 or v_subtotal >= 30000 then 0
    else 3000
  end;
  v_total_amount := v_subtotal - v_discount_amount + v_shipping_fee;

  insert into public.orders (
    user_id,
    customer_name,
    customer_phone,
    customer_email,
    recipient_name,
    recipient_phone,
    postal_code,
    address,
    address_detail,
    delivery_request,
    subtotal,
    shipping_fee,
    discount_amount,
    total_amount,
    status
  )
  values (
    v_user_id,
    v_orderer_name,
    v_orderer_phone,
    v_customer_email,
    v_recipient_name,
    v_recipient_phone,
    v_postal_code,
    v_address,
    v_address_detail,
    v_delivery_request,
    v_subtotal,
    v_shipping_fee,
    v_discount_amount,
    v_total_amount,
    'order_received'
  )
  returning id, orders.order_number into v_order_id, v_order_number;

  for v_line in
    select item.value
    from jsonb_array_elements(v_validated_items) as item(value)
  loop
    insert into public.order_items (
      order_id,
      product_id,
      product_name,
      image_path,
      unit_price,
      quantity,
      line_total
    )
    values (
      v_order_id,
      v_line ->> 'product_id',
      v_line ->> 'product_name',
      v_line ->> 'image_path',
      (v_line ->> 'unit_price')::integer,
      (v_line ->> 'quantity')::integer,
      (v_line ->> 'line_total')::bigint
    );

    update public.order_catalog
    set stock_quantity = stock_quantity - (v_line ->> 'quantity')::integer
    where product_id = v_line ->> 'product_id';
  end loop;

  return query select v_order_id, v_order_number;
end;
$$;

revoke all on function public.admin_dashboard_stats() from public, anon;
revoke all on function public.admin_list_products() from public, anon;
revoke all on function public.admin_upsert_product(text, text, integer, integer, boolean, text) from public, anon;
revoke all on function public.admin_delete_product(text) from public, anon;
revoke all on function public.admin_list_orders(text, integer, integer) from public, anon;
revoke all on function public.admin_get_order(uuid) from public, anon;
revoke all on function public.admin_update_order(uuid, text, text) from public, anon;
revoke all on function public.admin_list_members(text, integer, integer) from public, anon;

grant execute on function public.admin_dashboard_stats() to authenticated;
grant execute on function public.admin_list_products() to authenticated;
grant execute on function public.admin_upsert_product(text, text, integer, integer, boolean, text) to authenticated;
grant execute on function public.admin_delete_product(text) to authenticated;
grant execute on function public.admin_list_orders(text, integer, integer) to authenticated;
grant execute on function public.admin_get_order(uuid) to authenticated;
grant execute on function public.admin_update_order(uuid, text, text) to authenticated;
grant execute on function public.admin_list_members(text, integer, integer) to authenticated;

revoke all on function public.create_order(
  text, text, text, text, text, text, text, text, jsonb
) from public, anon;
grant execute on function public.create_order(
  text, text, text, text, text, text, text, text, jsonb
) to authenticated;
