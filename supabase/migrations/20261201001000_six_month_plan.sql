-- A 6 month billing period: pay for 5 months, get 6 (one month free). The yearly period stays 10 for 12.
alter table public.plans add column if not exists price_halfyear_inr numeric(10, 2) not null default 0;
update public.plans set price_halfyear_inr = price_monthly_inr * 5 where price_monthly_inr > 0;

do $$
declare
  r record;
begin
  for r in select conrelid::regclass::text as t, conname from pg_constraint
            where contype = 'c' and connamespace = 'public'::regnamespace and conrelid::regclass::text in ('razorpay_plans', 'billing_subscriptions', 'subscriptions', 'plan_coupons')
              and pg_get_constraintdef(oid) like '%period%' loop
    execute format('alter table public.%I drop constraint %I', r.t, r.conname);
  end loop;
end $$;
alter table public.razorpay_plans add constraint razorpay_plans_period_check check (period in ('month', 'half', 'year', 'test'));
alter table public.billing_subscriptions add constraint billing_subscriptions_period_check check (period in ('month', 'half', 'year', 'test'));
alter table public.subscriptions add constraint subscriptions_period_check check (period in ('month', 'half', 'year', 'referral', 'admin', 'test'));
alter table public.plan_coupons add constraint plan_coupons_period_check check (period in ('any', 'month', 'half', 'year'));
alter table public.plan_coupons add column if not exists cycles_half integer default 1 check (cycles_half > 0);

create or replace function public.plan_coupon_apply(p_user uuid, p_code text, p_plan text, p_period text, p_reserve boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.plan_coupons;
  v_base numeric;
  v_new numeric;
  v_partner_status text;
  v_n integer;
  v_cycles integer;
begin
  select * into c from public.plan_coupons where code = lower(btrim(coalesce(p_code, '')));
  if not found then return jsonb_build_object('ok', false, 'message', 'That coupon code is not valid'); end if;
  if c.status <> 'active' then return jsonb_build_object('ok', false, 'message', 'That coupon is not active'); end if;
  if c.expires_at is not null and c.expires_at < now() then return jsonb_build_object('ok', false, 'message', 'That coupon has expired'); end if;
  if c.max_uses is not null and c.used_count >= c.max_uses then return jsonb_build_object('ok', false, 'message', 'That coupon has been fully used'); end if;
  if not (p_plan = any (c.plans)) then return jsonb_build_object('ok', false, 'message', 'That coupon is not for this plan'); end if;
  if c.period <> 'any' and c.period <> p_period then
    return jsonb_build_object('ok', false, 'message', 'That coupon is for ' || case c.period when 'year' then 'yearly' when 'half' then '6 month' else 'monthly' end || ' plans only');
  end if;
  if c.partner_id is not null then
    select status into v_partner_status from public.partners where id = c.partner_id;
    if v_partner_status is distinct from 'active' then return jsonb_build_object('ok', false, 'message', 'That coupon is not active'); end if;
  end if;
  if exists (select 1 from public.billing_subscriptions where user_id = p_user and coupon_id = c.id and paid_count > 0) then
    return jsonb_build_object('ok', false, 'message', 'You have already used that coupon');
  end if;

  select case p_period when 'year' then price_yearly_inr when 'half' then price_halfyear_inr else price_monthly_inr end into v_base from public.plans where id = p_plan and is_active;
  if v_base is null or v_base <= 0 then return jsonb_build_object('ok', false, 'message', 'That plan can not be bought'); end if;
  v_new := case when c.percent_off is not null then round(v_base * (1 - c.percent_off / 100), 2) else round(v_base - c.amount_off_inr, 2) end;
  if v_new < 10 then return jsonb_build_object('ok', false, 'message', 'That coupon takes too much off this plan'); end if;
  v_cycles := case p_period when 'year' then c.cycles_year when 'half' then c.cycles_half else c.cycles_month end;

  if p_reserve then
    update public.plan_coupons set used_count = used_count + 1 where id = c.id and (max_uses is null or used_count < max_uses);
    get diagnostics v_n = row_count;
    if v_n = 0 then return jsonb_build_object('ok', false, 'message', 'That coupon has been fully used'); end if;
    if c.partner_id is not null and exists (select 1 from public.profiles where id = p_user and role = 'creator') then
      insert into public.partner_referrals (user_id, partner_id, via) values (p_user, c.partner_id, 'coupon') on conflict (user_id) do nothing;
    end if;
  end if;
  return jsonb_build_object('ok', true, 'coupon_id', c.id, 'code', c.code, 'label', c.label, 'list_base', v_base, 'base', v_new, 'discount', round(v_base - v_new, 2), 'cycles', v_cycles);
end $$;
revoke execute on function public.plan_coupon_apply(uuid, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.plan_coupon_apply(uuid, text, text, text, boolean) to service_role;

create or replace function public.my_partner_offer()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', c.code, 'label', c.label, 'partner', p.name, 'percent_off', c.percent_off, 'amount_off_inr', c.amount_off_inr,
                            'cycles_month', c.cycles_month, 'cycles_half', c.cycles_half, 'cycles_year', c.cycles_year)
  from public.partner_referrals r
  join public.partners p on p.id = r.partner_id and p.status = 'active'
  join public.plan_coupons c on c.partner_id = p.id and c.status = 'active'
    and (c.expires_at is null or c.expires_at > now()) and (c.max_uses is null or c.used_count < c.max_uses)
  where r.user_id = auth.uid()
    and not exists (select 1 from public.billing_subscriptions b where b.user_id = auth.uid() and b.coupon_id = c.id and b.paid_count > 0)
  order by c.created_at limit 1;
$$;

create or replace function public.my_partner_coupons()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', c.code, 'label', c.label, 'percent_off', c.percent_off, 'amount_off_inr', c.amount_off_inr,
      'plans', c.plans, 'period', c.period, 'max_uses', c.max_uses, 'used_count', c.used_count, 'expires_at', c.expires_at, 'status', c.status,
      'cycles_month', c.cycles_month, 'cycles_half', c.cycles_half, 'cycles_year', c.cycles_year) order by c.created_at desc), '[]'::jsonb)
  from public.plan_coupons c join public.partners p on p.id = c.partner_id
  where p.user_id = auth.uid();
$$;
