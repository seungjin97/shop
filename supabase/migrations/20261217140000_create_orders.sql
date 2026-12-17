create sequence if not exists public.order_number_seq;

create or replace function public.generate_order_number()
returns text
language sql
volatile
security definer
set search_path = ''
as $$
  select
    'BS'
    || to_char(timezone('Asia/Seoul', clock_timestamp()), 'YYYYMMDDHH24MISS')
    || '-'
    || nextval('public.order_number_seq')::text
$$;

revoke all on function public.generate_order_number() from public, anon, authenticated;

create table if not exists public.order_catalog (
  product_id text primary key,
  product_name text not null,
  unit_price integer not null check (unit_price >= 0),
  image_path text not null,
  is_active boolean not null default true
);

alter table public.order_catalog enable row level security;
revoke all on table public.order_catalog from public, anon, authenticated;
grant select on table public.order_catalog to authenticated;

drop policy if exists "Authenticated users can view active order catalog items" on public.order_catalog;
create policy "Authenticated users can view active order catalog items"
  on public.order_catalog for select to authenticated
  using (is_active);

insert into public.order_catalog (product_id, product_name, unit_price, image_path, is_active)
values
  ('P01', '머그컵', 12000, './images/mug_photo.png', true),
  ('P02', '에코백', 18000, './images/ecobag_photo.png', true),
  ('P03', '노트', 5000, './images/note_photo.png', true)
on conflict (product_id) do update
set product_name = excluded.product_name,
    unit_price = excluded.unit_price,
    image_path = excluded.image_path,
    is_active = excluded.is_active;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default public.generate_order_number(),
  user_id uuid not null references auth.users (id) on delete cascade,
  customer_name text not null check (length(btrim(customer_name)) between 1 and 80),
  customer_phone text not null check (length(btrim(customer_phone)) between 1 and 30),
  customer_email text not null check (length(btrim(customer_email)) between 3 and 320),
  recipient_name text not null check (length(btrim(recipient_name)) between 1 and 80),
  recipient_phone text not null check (length(btrim(recipient_phone)) between 1 and 30),
  postal_code text not null check (length(btrim(postal_code)) between 1 and 20),
  address text not null check (length(btrim(address)) between 1 and 300),
  address_detail text not null default '' check (length(btrim(address_detail)) <= 300),
  delivery_request text not null default '' check (length(btrim(delivery_request)) <= 500),
  subtotal bigint not null check (subtotal >= 0),
  shipping_fee integer not null check (shipping_fee >= 0),
  discount_amount bigint not null check (discount_amount >= 0),
  total_amount bigint not null check (total_amount >= 0),
  status text not null default 'order_received'
    check (status in (
      'order_received',
      'payment_pending',
      'paid',
      'preparing_shipment',
      'in_transit',
      'delivered',
      'canceled'
    )),
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id text not null,
  product_name text not null,
  image_path text not null,
  unit_price integer not null check (unit_price >= 0),
  quantity integer not null check (quantity between 1 and 99),
  line_total bigint not null check (line_total >= 0),
  unique (order_id, product_id)
);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

revoke all on table public.orders, public.order_items from public, anon, authenticated;
grant select on table public.orders, public.order_items to authenticated;

drop policy if exists "Users can view their own orders" on public.orders;
create policy "Users can view their own orders"
  on public.orders for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can view items from their own orders" on public.order_items;
create policy "Users can view items from their own orders"
  on public.order_items for select to authenticated
  using (
    exists (
      select 1
      from public.orders
      where orders.id = order_items.order_id
        and orders.user_id = (select auth.uid())
    )
  );

create or replace function public.prevent_invalid_order_status_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = old.status then
    return new;
  end if;

  if (old.status = 'order_received' and new.status in ('payment_pending', 'canceled'))
    or (old.status = 'payment_pending' and new.status in ('paid', 'canceled'))
    or (old.status = 'paid' and new.status = 'preparing_shipment')
    or (old.status = 'preparing_shipment' and new.status = 'in_transit')
    or (old.status = 'in_transit' and new.status = 'delivered') then
    return new;
  end if;

  raise exception 'Invalid order status transition: % -> %', old.status, new.status;
end;
$$;

revoke all on function public.prevent_invalid_order_status_transition() from public, anon, authenticated;
drop trigger if exists orders_status_transition_guard on public.orders;
create trigger orders_status_transition_guard
  before update of status on public.orders
  for each row
  execute function public.prevent_invalid_order_status_transition();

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

    select catalog.product_name, catalog.unit_price, catalog.image_path
      into v_product_name, v_unit_price, v_image_path
    from public.order_catalog as catalog
    where catalog.product_id = v_product_id
      and catalog.is_active;

    if not found then
      raise exception 'An order item is unavailable';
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
  end loop;

  return query select v_order_id, v_order_number;
end;
$$;

revoke all on function public.create_order(
  text, text, text, text, text, text, text, text, jsonb
) from public, anon;
grant execute on function public.create_order(
  text, text, text, text, text, text, text, text, jsonb
) to authenticated;
