create table public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null unique
    references public.order_items (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id text not null,
  rating smallint not null check (rating between 1 and 5),
  title text not null check (length(btrim(title)) between 1 and 120),
  content text not null check (length(btrim(content)) between 1 and 3000),
  display_name text not null check (length(btrim(display_name)) between 1 and 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_hidden boolean not null default false,
  hidden_at timestamptz,
  hidden_by uuid references auth.users (id) on delete set null,
  check (
    (is_hidden and hidden_at is not null)
    or (not is_hidden and hidden_at is null)
  )
);

create index product_reviews_visible_product_created_idx
  on public.product_reviews (product_id, created_at desc, id desc)
  where not is_hidden;
create index product_reviews_visible_product_rating_idx
  on public.product_reviews (product_id, rating, created_at desc)
  where not is_hidden;

create table public.product_review_reports (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null
    references public.product_reviews (id) on delete cascade,
  reporter_id uuid not null references auth.users (id) on delete cascade,
  reason text not null check (length(btrim(reason)) between 1 and 500),
  created_at timestamptz not null default now(),
  unique (review_id, reporter_id)
);

create index product_review_reports_review_created_idx
  on public.product_review_reports (review_id, created_at desc);

alter table public.product_reviews enable row level security;
alter table public.product_review_reports enable row level security;
revoke all on table public.product_reviews, public.product_review_reports
  from public, anon, authenticated;

create or replace function public.get_product_reviews(
  p_product_id text,
  p_sort text default 'latest',
  p_limit integer default 20,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_sort text := lower(coalesce(p_sort, 'latest'));
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_result jsonb;
begin
  if v_sort not in ('latest', 'highest', 'lowest') then
    raise exception 'Review sort order is invalid';
  end if;

  select jsonb_build_object(
    'average_rating', coalesce(round(avg(review.rating)::numeric, 1), 0),
    'review_count', count(*),
    'rating_counts', jsonb_build_object(
      '1', count(*) filter (where review.rating = 1),
      '2', count(*) filter (where review.rating = 2),
      '3', count(*) filter (where review.rating = 3),
      '4', count(*) filter (where review.rating = 4),
      '5', count(*) filter (where review.rating = 5)
    ),
    'items', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', page_row.id,
          'product_id', page_row.product_id,
          'display_name', page_row.display_name,
          'rating', page_row.rating,
          'title', page_row.title,
          'content', page_row.content,
          'created_at', page_row.created_at,
          'updated_at', page_row.updated_at,
          'is_mine', page_row.user_id = auth.uid(),
          'reported_by_me', page_row.reported_by_me,
          'verified_purchase', true
        )
        order by
          case when v_sort = 'highest' then page_row.rating end desc,
          case when v_sort = 'lowest' then page_row.rating end asc,
          case when v_sort = 'latest' then page_row.created_at end desc,
          page_row.created_at desc,
          page_row.id desc
      )
      from (
        select
          review_row.id,
          review_row.product_id,
          review_row.user_id,
          review_row.display_name,
          review_row.rating,
          review_row.title,
          review_row.content,
          review_row.created_at,
          review_row.updated_at,
          exists (
            select 1
            from public.product_review_reports as report
            where report.review_id = review_row.id
              and report.reporter_id = auth.uid()
          ) as reported_by_me
        from public.product_reviews as review_row
        where review_row.product_id = p_product_id
          and not review_row.is_hidden
        order by
          case when v_sort = 'highest' then review_row.rating end desc,
          case when v_sort = 'lowest' then review_row.rating end asc,
          case when v_sort = 'latest' then review_row.created_at end desc,
          review_row.created_at desc,
          review_row.id desc
        limit v_limit
        offset v_offset
      ) as page_row
    ), '[]'::jsonb),
    'total_count', count(*)
  )
  into v_result
  from public.product_reviews as review
  where review.product_id = p_product_id
    and not review.is_hidden;

  return v_result;
end;
$$;

create or replace function public.get_reviewable_order_items(p_product_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_items jsonb;
begin
  if v_user_id is null then
    raise exception 'Authentication is required to review a purchase';
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'order_item_id', order_item.id,
      'order_number', order_row.order_number,
      'order_date', order_row.created_at,
      'product_name', order_item.product_name,
      'quantity', order_item.quantity
    )
    order by order_row.created_at desc, order_item.id
  ), '[]'::jsonb)
  into v_items
  from public.order_items as order_item
  join public.orders as order_row
    on order_row.id = order_item.order_id
  where order_row.user_id = v_user_id
    and order_row.status = 'delivered'
    and order_item.product_id = p_product_id
    and not exists (
      select 1
      from public.product_reviews as review
      where review.order_item_id = order_item.id
    );

  return v_items;
end;
$$;

create or replace function public.create_product_review(
  p_order_item_id uuid,
  p_rating smallint,
  p_title text,
  p_content text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_product_id text;
  v_review_id uuid;
  v_title text := btrim(coalesce(p_title, ''));
  v_content text := btrim(coalesce(p_content, ''));
begin
  if v_user_id is null then
    raise exception 'Authentication is required to write a review';
  end if;
  if p_rating is null or p_rating not between 1 and 5
    or length(v_title) not between 1 and 120
    or length(v_content) not between 1 and 3000 then
    raise exception 'Review information is invalid';
  end if;

  select order_item.product_id
  into v_product_id
  from public.order_items as order_item
  join public.orders as order_row
    on order_row.id = order_item.order_id
  where order_item.id = p_order_item_id
    and order_row.user_id = v_user_id
    and order_row.status = 'delivered'
  for update of order_row;

  if not found then
    raise exception 'A review can only be written for your delivered purchase';
  end if;

  insert into public.product_reviews (
    order_item_id,
    user_id,
    product_id,
    rating,
    title,
    content,
    display_name
  )
  values (
    p_order_item_id,
    v_user_id,
    v_product_id,
    p_rating,
    v_title,
    v_content,
    '바람친구-' || substr(md5(v_user_id::text), 1, 6)
  )
  returning id into v_review_id;

  return v_review_id;
end;
$$;

create or replace function public.update_product_review(
  p_review_id uuid,
  p_rating smallint,
  p_title text,
  p_content text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_title text := btrim(coalesce(p_title, ''));
  v_content text := btrim(coalesce(p_content, ''));
begin
  if v_user_id is null then
    raise exception 'Authentication is required to update a review';
  end if;
  if p_rating is null or p_rating not between 1 and 5
    or length(v_title) not between 1 and 120
    or length(v_content) not between 1 and 3000 then
    raise exception 'Review information is invalid';
  end if;

  update public.product_reviews
  set rating = p_rating,
      title = v_title,
      content = v_content,
      updated_at = now()
  where id = p_review_id
    and user_id = v_user_id;

  if not found then
    raise exception 'Review not found or update is not permitted';
  end if;
end;
$$;

create or replace function public.delete_product_review(p_review_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication is required to delete a review';
  end if;

  delete from public.product_reviews
  where id = p_review_id
    and user_id = v_user_id;

  if not found then
    raise exception 'Review not found or deletion is not permitted';
  end if;
end;
$$;

create or replace function public.report_product_review(
  p_review_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_author_id uuid;
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if v_user_id is null then
    raise exception 'Authentication is required to report a review';
  end if;
  if length(v_reason) not between 1 and 500 then
    raise exception 'A report reason is required';
  end if;

  select user_id
  into v_author_id
  from public.product_reviews
  where id = p_review_id
    and not is_hidden;

  if not found then
    raise exception 'Review not found';
  end if;
  if v_author_id = v_user_id then
    raise exception 'You cannot report your own review';
  end if;

  insert into public.product_review_reports (review_id, reporter_id, reason)
  values (p_review_id, v_user_id, v_reason);
end;
$$;

create or replace function public.my_product_reviews()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_reviews jsonb;
begin
  if v_user_id is null then
    raise exception 'Authentication is required to read your reviews';
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', review.id,
      'product_id', review.product_id,
      'product_name', order_item.product_name,
      'order_number', order_row.order_number,
      'rating', review.rating,
      'title', review.title,
      'content', review.content,
      'created_at', review.created_at,
      'updated_at', review.updated_at,
      'is_hidden', review.is_hidden
    )
    order by review.created_at desc, review.id desc
  ), '[]'::jsonb)
  into v_reviews
  from public.product_reviews as review
  join public.order_items as order_item
    on order_item.id = review.order_item_id
  join public.orders as order_row
    on order_row.id = order_item.order_id
  where review.user_id = v_user_id;

  return v_reviews;
end;
$$;

create or replace function public.admin_list_product_reviews(
  p_product_id text default null,
  p_reported_only boolean default false,
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product_id text := nullif(btrim(coalesce(p_product_id, '')), '');
  v_reported_only boolean := coalesce(p_reported_only, false);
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
      from public.product_reviews as review
      where (v_product_id is null or review.product_id = v_product_id)
        and (
          not v_reported_only
          or exists (
            select 1
            from public.product_review_reports as report
            where report.review_id = review.id
          )
        )
    ),
    'items', coalesce((
      select jsonb_agg(to_jsonb(page_row) order by page_row.created_at desc, page_row.id desc)
      from (
        select
          review.id,
          review.product_id,
          order_item.product_name,
          review.display_name,
          review.rating,
          review.title,
          review.content,
          review.created_at,
          review.updated_at,
          review.is_hidden,
          review.hidden_at,
          coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'reason', report_page.reason,
                'created_at', report_page.created_at
              )
              order by report_page.created_at desc
            )
            from (
              select report.reason, report.created_at
              from public.product_review_reports as report
              where report.review_id = review.id
              order by report.created_at desc
              limit 20
            ) as report_page
          ), '[]'::jsonb) as reports,
          (
            select count(*)
            from public.product_review_reports as report
            where report.review_id = review.id
          ) as report_count
        from public.product_reviews as review
        join public.order_items as order_item
          on order_item.id = review.order_item_id
        where (v_product_id is null or review.product_id = v_product_id)
          and (
            not v_reported_only
            or exists (
              select 1
              from public.product_review_reports as report
              where report.review_id = review.id
            )
          )
        order by review.created_at desc, review.id desc
        limit v_limit
        offset v_offset
      ) as page_row
    ), '[]'::jsonb)
  )
  into v_result;

  return v_result;
end;
$$;

create or replace function public.admin_set_product_review_hidden(
  p_review_id uuid,
  p_is_hidden boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges are required';
  end if;
  if p_is_hidden is null then
    raise exception 'Review visibility is required';
  end if;

  update public.product_reviews
  set is_hidden = p_is_hidden,
      hidden_at = case when p_is_hidden then now() else null end,
      hidden_by = case when p_is_hidden then auth.uid() else null end
  where id = p_review_id;

  if not found then
    raise exception 'Review not found';
  end if;
end;
$$;

revoke all on function public.get_product_reviews(text, text, integer, integer)
  from public, anon, authenticated;
revoke all on function public.get_reviewable_order_items(text)
  from public, anon, authenticated;
revoke all on function public.create_product_review(uuid, smallint, text, text)
  from public, anon, authenticated;
revoke all on function public.update_product_review(uuid, smallint, text, text)
  from public, anon, authenticated;
revoke all on function public.delete_product_review(uuid)
  from public, anon, authenticated;
revoke all on function public.report_product_review(uuid, text)
  from public, anon, authenticated;
revoke all on function public.my_product_reviews()
  from public, anon, authenticated;
revoke all on function public.admin_list_product_reviews(text, boolean, integer, integer)
  from public, anon, authenticated;
revoke all on function public.admin_set_product_review_hidden(uuid, boolean)
  from public, anon, authenticated;

grant execute on function public.get_product_reviews(text, text, integer, integer)
  to anon, authenticated;
grant execute on function public.get_reviewable_order_items(text)
  to authenticated;
grant execute on function public.create_product_review(uuid, smallint, text, text)
  to authenticated;
grant execute on function public.update_product_review(uuid, smallint, text, text)
  to authenticated;
grant execute on function public.delete_product_review(uuid)
  to authenticated;
grant execute on function public.report_product_review(uuid, text)
  to authenticated;
grant execute on function public.my_product_reviews()
  to authenticated;
grant execute on function public.admin_list_product_reviews(text, boolean, integer, integer)
  to authenticated;
grant execute on function public.admin_set_product_review_hidden(uuid, boolean)
  to authenticated;
