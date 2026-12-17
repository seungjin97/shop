create table if not exists public.store_events (
  event_key text primary key check (event_key in ('discount', 'coupon', 'attendance', 'trial')),
  title text not null,
  description text not null,
  starts_on date,
  ends_on date,
  is_active boolean not null default false,
  check (starts_on is null or ends_on is null or starts_on <= ends_on)
);

insert into public.store_events (event_key, title, description)
values
  ('discount', '바람상점 특별 할인 이벤트', '바람상점의 인기 생활소품을 특별한 혜택으로 만나보세요.'),
  ('coupon', '바람상점 쿠폰 이벤트', '바람상점에서 사용할 수 있는 특별한 할인 쿠폰을 받아보세요.'),
  ('attendance', '매일매일 출석 체크', '바람상점에 방문하고 매일 출석 체크에 참여해 보세요.'),
  ('trial', '바람상점 신상품 체험단 모집', '바람상점의 생활소품을 직접 체험하고 솔직한 후기를 남겨주세요.')
on conflict (event_key) do nothing;

create table if not exists public.store_event_discounts (
  product_id text primary key references public.order_catalog (product_id) on delete cascade,
  discount_percent integer not null check (discount_percent between 1 and 99),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.store_event_coupons (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  description text not null default '' check (length(description) <= 500),
  discount_type text not null check (discount_type in ('amount', 'percent')),
  discount_value integer not null check (discount_value > 0),
  max_discount_amount integer check (max_discount_amount is null or max_discount_amount > 0),
  minimum_subtotal integer not null default 0 check (minimum_subtotal >= 0),
  issue_starts_on date not null,
  issue_ends_on date not null,
  use_starts_on date not null,
  use_ends_on date not null,
  issue_limit integer check (issue_limit is null or issue_limit > 0),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  check (issue_starts_on <= issue_ends_on),
  check (use_starts_on <= use_ends_on),
  check (discount_type <> 'percent' or discount_value <= 100),
  check (discount_type <> 'amount' or max_discount_amount is null)
);

create table if not exists public.store_event_coupon_issues (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.store_event_coupons (id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete cascade,
  issued_at timestamptz not null default now(),
  used_at timestamptz,
  used_order_id uuid references public.orders (id) on delete restrict,
  unique (coupon_id, user_id),
  check ((used_at is null) = (used_order_id is null))
);

create table if not exists public.store_event_attendance (
  event_key text not null default 'attendance'
    references public.store_events (event_key) on delete cascade
    check (event_key = 'attendance'),
  user_id uuid not null references auth.users (id) on delete cascade,
  attendance_date date not null,
  created_at timestamptz not null default now(),
  primary key (event_key, user_id, attendance_date)
);

create table if not exists public.store_event_attendance_rewards (
  event_key text not null,
  user_id uuid not null,
  attendance_date date not null,
  points integer not null check (points > 0),
  created_at timestamptz not null default now(),
  primary key (event_key, user_id, attendance_date),
  foreign key (event_key, user_id, attendance_date)
    references public.store_event_attendance (event_key, user_id, attendance_date)
    on delete cascade
);

create table if not exists public.store_event_attendance_config (
  event_key text primary key default 'attendance'
    references public.store_events (event_key) on delete cascade
    check (event_key = 'attendance'),
  reward_points integer check (reward_points is null or reward_points > 0),
  updated_at timestamptz not null default now()
);
alter table public.store_event_attendance_config enable row level security;
revoke all on public.store_event_attendance_config from public, anon, authenticated;

create table if not exists public.store_event_trial_campaigns (
  event_key text primary key default 'trial'
    references public.store_events (event_key) on delete cascade
    check (event_key = 'trial'),
  product_id text references public.order_catalog (product_id) on delete set null,
  starts_on date,
  ends_on date,
  participant_limit integer check (participant_limit is null or participant_limit > 0),
  eligibility text not null default '' check (length(eligibility) <= 1000),
  activities text not null default '' check (length(activities) <= 1000),
  announcement_on date,
  is_open boolean not null default false,
  updated_at timestamptz not null default now(),
  check (starts_on is null or ends_on is null or starts_on <= ends_on)
);

create table if not exists public.store_event_trial_applications (
  id uuid primary key default gen_random_uuid(),
  event_key text not null default 'trial'
    references public.store_event_trial_campaigns (event_key) on delete cascade
    check (event_key = 'trial'),
  user_id uuid not null references auth.users (id) on delete cascade,
  applicant_name text not null check (length(btrim(applicant_name)) between 1 and 80),
  phone text not null check (length(btrim(phone)) between 1 and 30),
  email text not null check (length(btrim(email)) between 3 and 320),
  reason text not null check (length(btrim(reason)) between 1 and 2000),
  consented_at timestamptz not null,
  status text not null default 'submitted'
    check (status in ('submitted', 'selected', 'not_selected', 'canceled')),
  created_at timestamptz not null default now(),
  unique (event_key, user_id)
);

alter table public.store_events enable row level security;
alter table public.store_event_discounts enable row level security;
alter table public.store_event_coupons enable row level security;
alter table public.store_event_coupon_issues enable row level security;
alter table public.store_event_attendance enable row level security;
alter table public.store_event_attendance_rewards enable row level security;
alter table public.store_event_trial_campaigns enable row level security;
alter table public.store_event_trial_applications enable row level security;

revoke all on public.store_events, public.store_event_discounts,
  public.store_event_coupons, public.store_event_coupon_issues,
  public.store_event_attendance, public.store_event_attendance_rewards,
  public.store_event_trial_campaigns, public.store_event_trial_applications
from public, anon, authenticated;

create or replace function public.store_event_is_open(p_event_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.store_events e
    where e.event_key = p_event_key
      and e.is_active
      and e.starts_on is not null
      and e.ends_on is not null
      and (now() at time zone 'Asia/Seoul')::date between e.starts_on and e.ends_on
  );
$$;

create or replace view public.store_products
with (security_barrier = true)
as
select
  c.product_id,
  c.product_name,
  c.unit_price,
  c.image_path,
  (c.stock_quantity is not null) as stock_configured,
  coalesce(c.stock_quantity > 0, false) as in_stock,
  coalesce(
    public.store_event_is_open('discount') and d.discount_percent is not null,
    false
  ) as sale_active,
  case
    when public.store_event_is_open('discount') and d.discount_percent is not null
      then floor(c.unit_price * (100 - d.discount_percent) / 100.0)::integer
    else c.unit_price
  end as sale_price,
  case when public.store_event_is_open('discount') then d.discount_percent else null end
    as discount_percent
from public.order_catalog c
left join public.store_event_discounts d on d.product_id = c.product_id
where c.is_active;

grant select on public.store_products to anon, authenticated;

create or replace function public.store_event_public_list()
returns table (
  event_key text,
  title text,
  description text,
  starts_on date,
  ends_on date,
  is_active boolean,
  is_open boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.event_key, e.title, e.description, e.starts_on, e.ends_on,
    e.is_active, public.store_event_is_open(e.event_key)
  from public.store_events e
  order by case e.event_key
    when 'discount' then 1 when 'coupon' then 2 when 'attendance' then 3 else 4 end;
$$;

create or replace function public.store_event_discount_products()
returns table (
  product_id text,
  product_name text,
  original_price integer,
  sale_price integer,
  discount_percent integer,
  image_path text,
  stock_configured boolean,
  in_stock boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.product_id, c.product_name, c.unit_price,
    floor(c.unit_price * (100 - d.discount_percent) / 100.0)::integer,
    d.discount_percent, c.image_path,
    c.stock_quantity is not null,
    coalesce(c.stock_quantity > 0, false)
  from public.store_event_discounts d
  join public.order_catalog c on c.product_id = d.product_id
  where public.store_event_is_open('discount')
    and c.is_active
  order by c.product_name;
$$;

create or replace function public.store_event_coupon_list()
returns table (
  id uuid,
  name text,
  description text,
  discount_type text,
  discount_value integer,
  max_discount_amount integer,
  minimum_subtotal integer,
  issue_starts_on date,
  issue_ends_on date,
  use_starts_on date,
  use_ends_on date,
  can_issue boolean,
  already_issued boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, c.description, c.discount_type, c.discount_value,
    c.max_discount_amount, c.minimum_subtotal,
    c.issue_starts_on, c.issue_ends_on, c.use_starts_on, c.use_ends_on,
    public.store_event_is_open('coupon')
      and (now() at time zone 'Asia/Seoul')::date between c.issue_starts_on and c.issue_ends_on
      and (c.issue_limit is null or (
        select count(*) from public.store_event_coupon_issues i where i.coupon_id = c.id
      ) < c.issue_limit),
    auth.uid() is not null and exists (
      select 1 from public.store_event_coupon_issues i
      where i.coupon_id = c.id and i.user_id = auth.uid()
    )
  from public.store_event_coupons c
  where c.is_active
    and c.issue_ends_on >= (now() at time zone 'Asia/Seoul')::date
  order by c.issue_starts_on, c.created_at desc;
$$;

create or replace function public.store_event_trial_public()
returns table (
  product_id text,
  product_name text,
  image_path text,
  starts_on date,
  ends_on date,
  participant_limit integer,
  eligibility text,
  activities text,
  announcement_on date,
  is_open boolean,
  application_count bigint,
  already_applied boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.product_id, p.product_name, p.image_path, c.starts_on, c.ends_on,
    c.participant_limit, c.eligibility, c.activities, c.announcement_on,
    c.is_open
      and c.starts_on is not null
      and c.ends_on is not null
      and (now() at time zone 'Asia/Seoul')::date between c.starts_on and c.ends_on
      and public.store_event_is_open('trial'),
    (select count(*) from public.store_event_trial_applications a
      where a.event_key = c.event_key and a.status <> 'canceled'),
    auth.uid() is not null and exists (
      select 1 from public.store_event_trial_applications a
      where a.event_key = c.event_key and a.user_id = auth.uid()
    )
  from public.store_event_trial_campaigns c
  left join public.order_catalog p on p.product_id = c.product_id
  where c.event_key = 'trial';
$$;

create or replace function public.store_event_claim_coupon(p_coupon_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_coupon public.store_event_coupons%rowtype;
  v_issue_id uuid;
  v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if v_user_id is null then
    raise exception '쿠폰을 받으려면 로그인해 주세요.';
  end if;
  if not public.store_event_is_open('coupon') then
    raise exception '쿠폰 이벤트가 진행 중이 아닙니다.';
  end if;

  select * into v_coupon
  from public.store_event_coupons c
  where c.id = p_coupon_id and c.is_active
    and v_today between c.issue_starts_on and c.issue_ends_on
  for update;
  if not found then
    raise exception '발급 가능한 쿠폰이 아닙니다.';
  end if;
  if exists (
    select 1 from public.store_event_coupon_issues i
    where i.coupon_id = p_coupon_id and i.user_id = v_user_id
  ) then
    raise exception '이미 발급받은 쿠폰입니다.';
  end if;
  if v_coupon.issue_limit is not null and (
    select count(*) from public.store_event_coupon_issues i where i.coupon_id = p_coupon_id
  ) >= v_coupon.issue_limit then
    raise exception '쿠폰 발급 수량이 모두 소진되었습니다.';
  end if;

  insert into public.store_event_coupon_issues (coupon_id, user_id)
  values (p_coupon_id, v_user_id)
  returning id into v_issue_id;
  return v_issue_id;
end;
$$;

create or replace function public.store_event_my_coupons()
returns table (
  issue_id uuid,
  coupon_id uuid,
  name text,
  description text,
  discount_type text,
  discount_value integer,
  max_discount_amount integer,
  minimum_subtotal integer,
  use_starts_on date,
  use_ends_on date,
  issued_at timestamptz,
  used_at timestamptz,
  order_number text,
  is_usable boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, c.id, c.name, c.description, c.discount_type, c.discount_value,
    c.max_discount_amount, c.minimum_subtotal, c.use_starts_on, c.use_ends_on,
    i.issued_at, i.used_at, o.order_number,
    i.used_at is null and c.is_active
      and public.store_event_is_open('coupon')
      and (now() at time zone 'Asia/Seoul')::date between c.use_starts_on and c.use_ends_on
  from public.store_event_coupon_issues i
  join public.store_event_coupons c on c.id = i.coupon_id
  left join public.orders o on o.id = i.used_order_id and o.user_id = auth.uid()
  where auth.uid() is not null and i.user_id = auth.uid()
  order by i.issued_at desc;
$$;

create or replace function public.store_event_attendance_summary()
returns table (
  attendance_dates date[],
  total_days bigint,
  all_time_days bigint,
  streak_days integer,
  reward_total integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with records as (
    select a.attendance_date,
      row_number() over (order by a.attendance_date desc) as rn
    from public.store_event_attendance a
    where a.user_id = auth.uid()
  ),
  streak as (
    select count(*)::integer as days
    from records
    where attendance_date =
      (now() at time zone 'Asia/Seoul')::date
        - case when exists (
          select 1 from public.store_event_attendance today
          where today.user_id = auth.uid()
            and today.attendance_date = (now() at time zone 'Asia/Seoul')::date
        ) then 0 else 1 end
        - (rn - 1)::integer
  )
  select coalesce(array_agg(a.attendance_date order by a.attendance_date), '{}'::date[]),
    count(a.attendance_date),
    (select count(*) from public.store_event_attendance all_records
      where all_records.user_id = auth.uid()),
    coalesce((select s.days from streak s), 0),
    coalesce((select sum(r.points)::integer from public.store_event_attendance_rewards r
      where r.user_id = auth.uid()), 0)
  from public.store_event_attendance a
  where a.user_id = auth.uid()
    and a.attendance_date >= date_trunc('month', (now() at time zone 'Asia/Seoul'))::date;
$$;

create or replace function public.store_event_attendance_reward_policy()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select c.reward_points
  from public.store_event_attendance_config c
  where c.event_key = 'attendance';
$$;

create or replace function public.store_event_check_in()
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_reward integer;
begin
  if v_user_id is null then
    raise exception '출석하려면 로그인해 주세요.';
  end if;
  if not public.store_event_is_open('attendance') then
    raise exception '출석 이벤트가 진행 중이 아닙니다.';
  end if;

  insert into public.store_event_attendance (user_id, attendance_date)
  values (v_user_id, v_today);

  select reward_points into v_reward
  from public.store_event_attendance_config
  where event_key = 'attendance';
  if v_reward is not null and v_reward > 0 then
    insert into public.store_event_attendance_rewards (event_key, user_id, attendance_date, points)
    values ('attendance', v_user_id, v_today, v_reward);
  end if;
  return v_today;
exception
  when unique_violation then
    raise exception '오늘은 이미 출석했습니다.';
end;
$$;



create or replace function public.store_event_submit_trial_application(
  p_name text,
  p_phone text,
  p_email text,
  p_reason text,
  p_consent boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_campaign public.store_event_trial_campaigns%rowtype;
  v_application_id uuid;
  v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if v_user_id is null then
    raise exception '체험단 신청은 로그인 후 이용할 수 있습니다.';
  end if;
  if not coalesce(p_consent, false) then
    raise exception '개인정보 수집 및 이용에 동의해 주세요.';
  end if;
  if length(btrim(coalesce(p_name, ''))) not between 1 and 80
    or length(btrim(coalesce(p_phone, ''))) not between 1 and 30
    or length(btrim(coalesce(p_email, ''))) not between 3 and 320
    or lower(btrim(coalesce(p_email, ''))) !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$'
    or length(btrim(coalesce(p_reason, ''))) not between 1 and 2000 then
    raise exception '신청 정보를 올바르게 입력해 주세요.';
  end if;

  select * into v_campaign
  from public.store_event_trial_campaigns
  where event_key = 'trial'
  for update;
  if not found or not v_campaign.is_open
    or not public.store_event_is_open('trial')
    or v_campaign.product_id is null
    or v_campaign.starts_on is null
    or v_campaign.ends_on is null
    or v_today not between v_campaign.starts_on and v_campaign.ends_on
    or v_campaign.participant_limit is null
    or length(btrim(v_campaign.eligibility)) = 0
    or length(btrim(v_campaign.activities)) = 0
    or v_campaign.announcement_on is null then
    raise exception '체험단 모집 준비 중입니다.';
  end if;
  if exists (
    select 1 from public.store_event_trial_applications a
    where a.event_key = 'trial' and a.user_id = v_user_id
  ) then
    raise exception '이미 신청한 체험단입니다.';
  end if;
  if (
    select count(*) from public.store_event_trial_applications a
    where a.event_key = 'trial' and a.status <> 'canceled'
  ) >= v_campaign.participant_limit then
    raise exception '모집 인원이 마감되었습니다.';
  end if;

  insert into public.store_event_trial_applications (
    user_id, applicant_name, phone, email, reason, consented_at
  ) values (
    v_user_id, btrim(p_name), btrim(p_phone), lower(btrim(p_email)),
    btrim(p_reason), now()
  )
  returning id into v_application_id;
  return v_application_id;
end;
$$;

create or replace function public.store_event_my_trial_applications()
returns table (
  id uuid,
  applicant_name text,
  status text,
  created_at timestamptz,
  product_id text,
  product_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.applicant_name, a.status, a.created_at,
    c.product_id, p.product_name
  from public.store_event_trial_applications a
  join public.store_event_trial_campaigns c on c.event_key = a.event_key
  left join public.order_catalog p on p.product_id = c.product_id
  where auth.uid() is not null and a.user_id = auth.uid()
  order by a.created_at desc;
$$;

create or replace function public.store_event_cancel_trial_application(p_application_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.store_event_trial_applications
  set status = 'canceled'
  where id = p_application_id and user_id = auth.uid() and status = 'submitted';
  if not found then
    raise exception '취소할 수 있는 본인 신청을 찾을 수 없습니다.';
  end if;
end;
$$;

create or replace function public.store_event_coupon_discount(p_issue_id uuid, p_subtotal integer)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_coupon public.store_event_coupons%rowtype;
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_discount integer;
begin
  if auth.uid() is null or p_subtotal < 0 or p_issue_id is null then
    raise exception '쿠폰 정보를 확인할 수 없습니다.';
  end if;
  if not public.store_event_is_open('coupon') then
    raise exception '쿠폰 이벤트가 진행 중이 아닙니다.';
  end if;
  select c.* into v_coupon
  from public.store_event_coupon_issues i
  join public.store_event_coupons c on c.id = i.coupon_id
  where i.id = p_issue_id and i.user_id = auth.uid()
    and i.used_at is null and c.is_active
    and v_today between c.use_starts_on and c.use_ends_on;
  if not found or p_subtotal < v_coupon.minimum_subtotal then
    raise exception '사용할 수 없는 쿠폰이거나 최소 주문 금액에 도달하지 않았습니다.';
  end if;
  if v_coupon.discount_type = 'amount' then
    v_discount := least(v_coupon.discount_value, p_subtotal);
  else
    v_discount := floor(p_subtotal * v_coupon.discount_value / 100.0)::integer;
    if v_coupon.max_discount_amount is not null then
      v_discount := least(v_discount, v_coupon.max_discount_amount);
    end if;
  end if;
  if v_discount <= 0 then
    raise exception '쿠폰을 적용할 주문 금액이 없습니다.';
  end if;
  return v_discount;
end;
$$;

create or replace function public.store_event_apply_order_discount()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rate integer;
  v_discount bigint;
begin
  if not public.store_event_is_open('discount') then
    return new;
  end if;
  select d.discount_percent into v_rate
  from public.store_event_discounts d
  join public.orders o on o.id = new.order_id
  where d.product_id = new.product_id
    and o.status = 'order_received';
  if v_rate is null then
    return new;
  end if;

  v_discount := (
    new.unit_price - floor(new.unit_price * (100 - v_rate) / 100.0)::integer
  )::bigint * new.quantity::bigint;
  update public.orders
  set discount_amount = discount_amount + v_discount,
      total_amount = total_amount - v_discount
  where id = new.order_id;
  return new;
end;
$$;

drop trigger if exists store_event_order_item_discount on public.order_items;
create trigger store_event_order_item_discount
after insert on public.order_items
for each row execute function public.store_event_apply_order_discount();

create or replace function public.create_order_with_coupon(
  p_orderer_name text,
  p_orderer_phone text,
  p_recipient_name text,
  p_recipient_phone text,
  p_postal_code text,
  p_address text,
  p_address_detail text,
  p_delivery_request text,
  p_order_items jsonb,
  p_coupon_issue_id uuid default null
)
returns table (order_id uuid, order_number text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coupon public.store_event_coupons%rowtype;
  v_order record;
  v_order_subtotal bigint;
  v_event_discount bigint;
  v_coupon_discount bigint;
  v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if auth.uid() is null then
    raise exception '주문하려면 로그인해 주세요.';
  end if;
  if p_coupon_issue_id is not null then
    select c.* into v_coupon
    from public.store_event_coupon_issues i
    join public.store_event_coupons c on c.id = i.coupon_id
    where i.id = p_coupon_issue_id and i.user_id = auth.uid()
      and i.used_at is null and c.is_active
      and v_today between c.use_starts_on and c.use_ends_on
    for update of i, c;
    if not found or not public.store_event_is_open('coupon') then
      raise exception '사용할 수 없는 쿠폰입니다.';
    end if;
  end if;

  select * into v_order from public.create_order(
    p_orderer_name, p_orderer_phone, p_recipient_name, p_recipient_phone,
    p_postal_code, p_address, p_address_detail, p_delivery_request, p_order_items
  );
  if p_coupon_issue_id is null then
    return query select v_order.order_id, v_order.order_number;
    return;
  end if;

  select o.subtotal, o.discount_amount
  into v_order_subtotal, v_event_discount
  from public.orders o where o.id = v_order.order_id and o.user_id = auth.uid();
  if v_order_subtotal - v_event_discount < v_coupon.minimum_subtotal then
    raise exception '쿠폰 최소 주문 금액에 도달하지 않았습니다.';
  end if;
  if v_coupon.discount_type = 'amount' then
    v_coupon_discount := least(v_coupon.discount_value, v_order_subtotal - v_event_discount);
  else
    v_coupon_discount := floor(
      (v_order_subtotal - v_event_discount) * v_coupon.discount_value / 100.0
    )::integer;
    if v_coupon.max_discount_amount is not null then
      v_coupon_discount := least(v_coupon_discount, v_coupon.max_discount_amount);
    end if;
  end if;
  if v_coupon_discount <= 0 then
    raise exception '쿠폰을 적용할 주문 금액이 없습니다.';
  end if;
  update public.orders
  set discount_amount = discount_amount + v_coupon_discount,
      total_amount = total_amount - v_coupon_discount
  where id = v_order.order_id and user_id = auth.uid();
  update public.store_event_coupon_issues
  set used_at = now(), used_order_id = v_order.order_id
  where id = p_coupon_issue_id and user_id = auth.uid() and used_at is null;
  if not found then
    raise exception '쿠폰이 이미 사용되었습니다.';
  end if;

  return query select v_order.order_id, v_order.order_number;
end;
$$;

create or replace function public.admin_event_overview()
returns table (
  event_key text,
  title text,
  starts_on date,
  ends_on date,
  is_active boolean,
  is_open boolean,
  participation_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  return query
  select e.event_key, e.title, e.starts_on, e.ends_on, e.is_active,
    public.store_event_is_open(e.event_key),
    case e.event_key
      when 'discount' then (select count(*) from public.store_event_discounts)
      when 'coupon' then (select count(*) from public.store_event_coupon_issues)
      when 'attendance' then (select count(*) from public.store_event_attendance)
      else (select count(*) from public.store_event_trial_applications
        where status <> 'canceled')
    end
  from public.store_events e
  order by e.event_key;
end;
$$;

create or replace function public.admin_save_event(
  p_event_key text,
  p_starts_on date,
  p_ends_on date,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  if p_starts_on is null or p_ends_on is null or p_starts_on > p_ends_on then
    raise exception '이벤트 시작일과 종료일을 확인해 주세요.';
  end if;
  update public.store_events
  set starts_on = p_starts_on, ends_on = p_ends_on, is_active = p_is_active
  where event_key = p_event_key;
  if not found then
    raise exception '이벤트 설정을 찾을 수 없습니다.';
  end if;
end;
$$;

create or replace function public.admin_save_event_discount(
  p_product_id text,
  p_discount_percent integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  if p_discount_percent not between 1 and 99 then
    raise exception '할인율은 1~99 사이의 정수로 설정해 주세요.';
  end if;
  insert into public.store_event_discounts (product_id, discount_percent, updated_at)
  values (p_product_id, p_discount_percent, now())
  on conflict (product_id) do update
  set discount_percent = excluded.discount_percent, updated_at = now();
end;
$$;

create or replace function public.admin_delete_event_discount(p_product_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  delete from public.store_event_discounts where product_id = p_product_id;
end;
$$;

create or replace function public.admin_event_discount_list()
returns table (product_id text, discount_percent integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  return query
  select d.product_id, d.discount_percent
  from public.store_event_discounts d
  order by d.product_id;
end;
$$;

create or replace function public.admin_save_event_coupon(
  p_id uuid,
  p_name text,
  p_description text,
  p_discount_type text,
  p_discount_value integer,
  p_max_discount_amount integer,
  p_minimum_subtotal integer,
  p_issue_starts_on date,
  p_issue_ends_on date,
  p_use_starts_on date,
  p_use_ends_on date,
  p_issue_limit integer,
  p_is_active boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  if p_issue_starts_on is null or p_issue_ends_on is null
    or p_use_starts_on is null or p_use_ends_on is null then
    raise exception '쿠폰 발급일과 사용 기간을 모두 설정해 주세요.';
  end if;
  if p_id is null then
    insert into public.store_event_coupons (
      name, description, discount_type, discount_value, max_discount_amount,
      minimum_subtotal, issue_starts_on, issue_ends_on, use_starts_on,
      use_ends_on, issue_limit, is_active
    ) values (
      p_name, p_description, p_discount_type, p_discount_value, p_max_discount_amount,
      p_minimum_subtotal, p_issue_starts_on, p_issue_ends_on, p_use_starts_on,
      p_use_ends_on, p_issue_limit, p_is_active
    ) returning id into v_id;
  else
    update public.store_event_coupons set
      name = p_name, description = p_description, discount_type = p_discount_type,
      discount_value = p_discount_value, max_discount_amount = p_max_discount_amount,
      minimum_subtotal = p_minimum_subtotal, issue_starts_on = p_issue_starts_on,
      issue_ends_on = p_issue_ends_on, use_starts_on = p_use_starts_on,
      use_ends_on = p_use_ends_on, issue_limit = p_issue_limit, is_active = p_is_active
    where id = p_id returning id into v_id;
    if not found then
      raise exception '수정할 쿠폰을 찾을 수 없습니다.';
    end if;
  end if;
  return v_id;
end;
$$;

create or replace function public.admin_event_coupon_list()
returns table (
  id uuid,
  name text,
  description text,
  discount_type text,
  discount_value integer,
  max_discount_amount integer,
  minimum_subtotal integer,
  issue_starts_on date,
  issue_ends_on date,
  use_starts_on date,
  use_ends_on date,
  issue_limit integer,
  issue_count bigint,
  is_active boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  return query
  select c.id, c.name, c.description, c.discount_type, c.discount_value,
    c.max_discount_amount, c.minimum_subtotal, c.issue_starts_on,
    c.issue_ends_on, c.use_starts_on, c.use_ends_on, c.issue_limit,
    (select count(*) from public.store_event_coupon_issues i where i.coupon_id = c.id),
    c.is_active
  from public.store_event_coupons c order by c.created_at desc;
end;
$$;

create or replace function public.admin_event_coupon_issues(p_coupon_id uuid default null)
returns table (
  coupon_name text,
  user_id uuid,
  issued_at timestamptz,
  used_at timestamptz,
  order_number text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  return query
  select c.name, i.user_id, i.issued_at, i.used_at, o.order_number
  from public.store_event_coupon_issues i
  join public.store_event_coupons c on c.id = i.coupon_id
  left join public.orders o on o.id = i.used_order_id
  where p_coupon_id is null or i.coupon_id = p_coupon_id
  order by i.issued_at desc;
end;
$$;

create or replace function public.admin_event_attendance_list()
returns table (
  user_id uuid,
  attendance_date date,
  created_at timestamptz,
  reward_points integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  return query
  select a.user_id, a.attendance_date, a.created_at, r.points
  from public.store_event_attendance a
  left join public.store_event_attendance_rewards r
    on r.event_key = a.event_key and r.user_id = a.user_id
    and r.attendance_date = a.attendance_date
  order by a.attendance_date desc, a.created_at desc;
end;
$$;

create or replace function public.admin_save_attendance_reward(p_reward_points integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  if p_reward_points is not null and p_reward_points <= 0 then
    raise exception '보상 포인트는 양의 정수로 입력하거나 비워 두세요.';
  end if;
  insert into public.store_event_attendance_config (event_key, reward_points, updated_at)
  values ('attendance', p_reward_points, now())
  on conflict (event_key) do update
  set reward_points = excluded.reward_points, updated_at = now();
end;
$$;

create or replace function public.admin_save_trial_campaign(
  p_product_id text,
  p_starts_on date,
  p_ends_on date,
  p_participant_limit integer,
  p_eligibility text,
  p_activities text,
  p_announcement_on date,
  p_is_open boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  if p_is_open and (
    p_product_id is null or p_starts_on is null or p_ends_on is null
    or p_participant_limit is null
    or length(btrim(coalesce(p_eligibility, ''))) = 0
    or length(btrim(coalesce(p_activities, ''))) = 0
    or p_announcement_on is null
  ) then
    raise exception '체험단 모집을 열기 전에 모든 모집 정보를 설정해 주세요.';
  end if;
  insert into public.store_event_trial_campaigns (
    event_key, product_id, starts_on, ends_on, participant_limit,
    eligibility, activities, announcement_on, is_open, updated_at
  ) values (
    'trial', p_product_id, p_starts_on, p_ends_on, p_participant_limit,
    coalesce(p_eligibility, ''), coalesce(p_activities, ''),
    p_announcement_on, p_is_open, now()
  )
  on conflict (event_key) do update set
    product_id = excluded.product_id, starts_on = excluded.starts_on,
    ends_on = excluded.ends_on, participant_limit = excluded.participant_limit,
    eligibility = excluded.eligibility, activities = excluded.activities,
    announcement_on = excluded.announcement_on, is_open = excluded.is_open,
    updated_at = now();
end;
$$;

create or replace function public.admin_event_trial_applications(p_status text default null)
returns table (
  id uuid,
  user_id uuid,
  applicant_name text,
  phone text,
  email text,
  reason text,
  status text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  return query
  select a.id, a.user_id, a.applicant_name, a.phone, a.email, a.reason,
    a.status, a.created_at
  from public.store_event_trial_applications a
  where p_status is null or a.status = p_status
  order by a.created_at desc;
end;
$$;

create or replace function public.admin_set_trial_application_status(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception '관리자 권한이 필요합니다.';
  end if;
  if p_status not in ('selected', 'not_selected', 'canceled') then
    raise exception '신청 상태가 올바르지 않습니다.';
  end if;
  update public.store_event_trial_applications
  set status = p_status where id = p_id;
  if not found then
    raise exception '신청 내역을 찾을 수 없습니다.';
  end if;
end;
$$;

grant execute on function public.store_event_is_open(text),
  public.store_event_public_list(),
  public.store_event_discount_products(),
  public.store_event_coupon_list(),
  public.store_event_trial_public()
to anon, authenticated;
grant execute on function public.store_event_claim_coupon(uuid),
  public.store_event_my_coupons(),
  public.store_event_attendance_summary(),
  public.store_event_attendance_reward_policy(),
  public.store_event_check_in(),
  public.store_event_submit_trial_application(text, text, text, text, boolean),
  public.store_event_my_trial_applications(),
  public.store_event_cancel_trial_application(uuid),
  public.store_event_coupon_discount(uuid, integer),
  public.create_order_with_coupon(text, text, text, text, text, text, text, text, jsonb, uuid)
to authenticated;
grant execute on function public.admin_event_overview(),
  public.admin_save_event(text, date, date, boolean),
  public.admin_save_event_discount(text, integer),
  public.admin_delete_event_discount(text),
  public.admin_event_discount_list(),
  public.admin_save_event_coupon(uuid, text, text, text, integer, integer, integer, date, date, date, date, integer, boolean),
  public.admin_event_coupon_list(),
  public.admin_event_coupon_issues(uuid),
  public.admin_event_attendance_list(),
  public.admin_save_attendance_reward(integer),
  public.admin_save_trial_campaign(text, date, date, integer, text, text, date, boolean),
  public.admin_event_trial_applications(text),
  public.admin_set_trial_application_status(uuid, text)
to authenticated;

revoke all on function public.store_event_is_open(text),
  public.store_event_public_list(),
  public.store_event_discount_products(),
  public.store_event_coupon_list(),
  public.store_event_trial_public(),
  public.store_event_claim_coupon(uuid),
  public.store_event_my_coupons(),
  public.store_event_attendance_summary(),
  public.store_event_attendance_reward_policy(),
  public.store_event_check_in(),
  public.store_event_submit_trial_application(text, text, text, text, boolean),
  public.store_event_my_trial_applications(),
  public.store_event_cancel_trial_application(uuid),
  public.store_event_coupon_discount(uuid, integer),
  public.create_order_with_coupon(text, text, text, text, text, text, text, text, jsonb, uuid),
  public.admin_event_overview(),
  public.admin_save_event(text, date, date, boolean),
  public.admin_save_event_discount(text, integer),
  public.admin_delete_event_discount(text),
  public.admin_event_discount_list(),
  public.admin_save_event_coupon(uuid, text, text, text, integer, integer, integer, date, date, date, date, integer, boolean),
  public.admin_event_coupon_list(),
  public.admin_event_coupon_issues(uuid),
  public.admin_event_attendance_list(),
  public.admin_save_attendance_reward(integer),
  public.admin_save_trial_campaign(text, date, date, integer, text, text, date, boolean),
  public.admin_event_trial_applications(text),
  public.admin_set_trial_application_status(uuid, text)
from public, anon;
grant execute on function public.store_event_is_open(text),
  public.store_event_public_list(),
  public.store_event_discount_products(),
  public.store_event_coupon_list(),
  public.store_event_trial_public()
to anon;
grant select on public.store_events, public.store_event_discounts,
  public.store_event_coupons to anon, authenticated;
revoke insert, update, delete on public.store_events, public.store_event_discounts,
  public.store_event_coupons from anon, authenticated;
