create table if not exists public.wishlist_items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id text not null,
  created_at timestamptz not null default now(),
  constraint wishlist_items_user_product_pk primary key (user_id, product_id)
);

alter table public.wishlist_items enable row level security;

revoke all on table public.wishlist_items from anon, authenticated;
grant select, insert, delete on table public.wishlist_items to authenticated;

drop policy if exists "Users can view their own wishlist" on public.wishlist_items;
create policy "Users can view their own wishlist"
  on public.wishlist_items for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can add to their own wishlist" on public.wishlist_items;
create policy "Users can add to their own wishlist"
  on public.wishlist_items for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can remove from their own wishlist" on public.wishlist_items;
create policy "Users can remove from their own wishlist"
  on public.wishlist_items for delete to authenticated
  using ((select auth.uid()) = user_id);
