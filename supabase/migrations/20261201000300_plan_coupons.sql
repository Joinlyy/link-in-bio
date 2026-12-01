-- Coupons for buying a plan (Creator or Pro). They are made by the super admin, or for an influencer partner's audience.
-- A coupon takes a percentage or an amount off the plan price before GST. The discount lasts for as long as the subscription runs,
-- because a Razorpay subscription charges the same amount every cycle.

create table public.plan_coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9]{3,24}$'),
  label text check (char_length(label) <= 100),
  percent_off numeric(5, 2) check (percent_off > 0 and percent_off <= 90),
  amount_off_inr numeric(8, 2) check (amount_off_inr > 0),
  plans text[] not null default '{pro,business}',
  period text not null default 'any' check (period in ('any', 'month', 'year')),
  max_uses integer check (max_uses > 0),
  used_count integer not null default 0,
  expires_at timestamptz,
  partner_id uuid references public.partners (id) on delete set null,
  status text not null default 'active' check (status in ('active', 'paused', 'stopped')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  constraint plan_coupons_one_kind check ((percent_off is null) <> (amount_off_inr is null))
);

alter table public.plan_coupons enable row level security;
revoke all on public.plan_coupons from anon, authenticated;
create policy "plan_coupons: admin all" on public.plan_coupons for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, insert, update, delete on public.plan_coupons to authenticated;

alter table public.billing_subscriptions add column if not exists coupon_id uuid references public.plan_coupons (id) on delete set null;
alter table public.billing_subscriptions add column if not exists coupon_code text;
alter table public.billing_subscriptions add column if not exists list_base_inr numeric(10, 2);

-- Works out what a coupon does to a plan price. With p_reserve it also uses one redemption (used by the payment function).
create or replace function public.plan_coupon_apply(p_user uuid, p_code text, p_plan text, p_period text, p_reserve boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.plan_coupons;
  v_base numeric;
  v_new numeric;
  v_partner_status text;
  v_n integer;
begin
  select * into c from public.plan_coupons where code = lower(btrim(coalesce(p_code, '')));
  if not found then return jsonb_build_object('ok', false, 'message', 'That coupon code is not valid'); end if;
  if c.status <> 'active' then return jsonb_build_object('ok', false, 'message', 'That coupon is not active'); end if;
  if c.expires_at is not null and c.expires_at < now() then return jsonb_build_object('ok', false, 'message', 'That coupon has expired'); end if;
  if c.max_uses is not null and c.used_count >= c.max_uses then return jsonb_build_object('ok', false, 'message', 'That coupon has been fully used'); end if;
  if not (p_plan = any (c.plans)) then return jsonb_build_object('ok', false, 'message', 'That coupon is not for this plan'); end if;
  if c.period <> 'any' and c.period <> p_period then return jsonb_build_object('ok', false, 'message', case when c.period = 'year' then 'That coupon is for yearly plans only' else 'That coupon is for monthly plans only' end); end if;
  if c.partner_id is not null then
    select status into v_partner_status from public.partners where id = c.partner_id;
    if v_partner_status is distinct from 'active' then return jsonb_build_object('ok', false, 'message', 'That coupon is not active'); end if;
  end if;
  if exists (select 1 from public.billing_subscriptions where user_id = p_user and coupon_id = c.id and paid_count > 0) then
    return jsonb_build_object('ok', false, 'message', 'You have already used that coupon');
  end if;

  select case when p_period = 'year' then price_yearly_inr else price_monthly_inr end into v_base from public.plans where id = p_plan and is_active;
  if v_base is null or v_base <= 0 then return jsonb_build_object('ok', false, 'message', 'That plan can not be bought'); end if;
  v_new := case when c.percent_off is not null then round(v_base * (1 - c.percent_off / 100), 2) else round(v_base - c.amount_off_inr, 2) end;
  if v_new < 10 then return jsonb_build_object('ok', false, 'message', 'That coupon takes too much off this plan'); end if;

  if p_reserve then
    update public.plan_coupons set used_count = used_count + 1 where id = c.id and (max_uses is null or used_count < max_uses);
    get diagnostics v_n = row_count;
    if v_n = 0 then return jsonb_build_object('ok', false, 'message', 'That coupon has been fully used'); end if;
    -- A creator who uses an influencer's coupon is tied to that partner if nobody else brought them
    if c.partner_id is not null and exists (select 1 from public.profiles where id = p_user and role = 'creator') then
      insert into public.partner_referrals (user_id, partner_id, via) values (p_user, c.partner_id, 'coupon') on conflict (user_id) do nothing;
    end if;
  end if;
  return jsonb_build_object('ok', true, 'coupon_id', c.id, 'code', c.code, 'label', c.label, 'list_base', v_base, 'base', v_new, 'discount', round(v_base - v_new, 2));
end $$;
revoke execute on function public.plan_coupon_apply(uuid, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.plan_coupon_apply(uuid, text, text, text, boolean) to service_role;

-- What the Billing page asks before it opens the payment window
create or replace function public.check_plan_coupon(p_code text, p_plan text, p_period text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if not public.rate_hit('pc:' || auth.uid()::text, 20) then return jsonb_build_object('ok', false, 'message', 'Too many tries. Please wait a minute.'); end if;
  return public.plan_coupon_apply(auth.uid(), p_code, p_plan, p_period, false);
end $$;
revoke execute on function public.check_plan_coupon(text, text, text) from public, anon;
grant execute on function public.check_plan_coupon(text, text, text) to authenticated;

-- A checkout that never gets paid gives its redemption back
create or replace function public.billing_subscription_release_coupon()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.coupon_id is not null and new.status in ('expired', 'cancelled') and old.status = 'created' and coalesce(new.paid_count, 0) = 0 then
    update public.plan_coupons set used_count = greatest(used_count - 1, 0) where id = new.coupon_id;
  end if;
  return new;
end $$;
drop trigger if exists billing_subscription_release_coupon on public.billing_subscriptions;
create trigger billing_subscription_release_coupon after update of status on public.billing_subscriptions for each row execute function public.billing_subscription_release_coupon();
