create table if not exists public.delivery_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recipient_name text not null check (length(trim(recipient_name)) between 1 and 80),
  phone text not null check (length(trim(phone)) between 1 and 30),
  postal_code text not null check (length(trim(postal_code)) between 1 and 20),
  address text not null check (length(trim(address)) between 1 and 300),
  address_detail text not null default '' check (length(trim(address_detail)) <= 300),
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists delivery_addresses_one_default_per_user
  on public.delivery_addresses (user_id)
  where is_default;

alter table public.delivery_addresses enable row level security;

revoke all on table public.delivery_addresses from anon, authenticated;
grant select, insert, update, delete on table public.delivery_addresses to authenticated;

drop policy if exists "Users can view their own delivery addresses" on public.delivery_addresses;
create policy "Users can view their own delivery addresses"
  on public.delivery_addresses for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can add their own delivery addresses" on public.delivery_addresses;
create policy "Users can add their own delivery addresses"
  on public.delivery_addresses for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own delivery addresses" on public.delivery_addresses;
create policy "Users can update their own delivery addresses"
  on public.delivery_addresses for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own delivery addresses" on public.delivery_addresses;
create policy "Users can delete their own delivery addresses"
  on public.delivery_addresses for delete to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.set_default_delivery_address(target_address_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.delivery_addresses
  set is_default = false
  where user_id = auth.uid() and is_default;

  update public.delivery_addresses
  set is_default = true
  where id = target_address_id and user_id = auth.uid();

  if not found then
    raise exception 'Delivery address not found or not permitted';
  end if;
end;
$$;

revoke all on function public.set_default_delivery_address(uuid) from public, anon;
grant execute on function public.set_default_delivery_address(uuid) to authenticated;
