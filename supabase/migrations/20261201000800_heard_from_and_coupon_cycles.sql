-- 1. "How did you hear about us?" A new creator answers once after their first sign-in. Choosing a partner ties them to that
--    partner (and shows the partner's coupon on the Billing page).
-- 2. A coupon lasts for a number of payments: for example the first 6 monthly payments, or the first yearly payment.
--    A Razorpay subscription charges the same amount every cycle, so after the last discounted payment the subscription is switched to the
--    full-price plan from the next cycle on.

alter table public.profiles add column if not exists heard_from text check (heard_from in ('social', 'friends', 'partner', 'existing'));
alter table public.profiles add column if not exists heard_from_at timestamptz;
-- Accounts that exist today are not asked
update public.profiles set heard_from = 'existing', heard_from_at = now() where heard_from is null;
grant select (heard_from, heard_from_at) on public.profiles to authenticated;

alter table public.partner_referrals drop constraint if exists partner_referrals_via_check;
alter table public.partner_referrals add constraint partner_referrals_via_check check (via in ('link', 'coupon', 'survey'));

alter table public.plan_coupons add column if not exists cycles_month integer default 6 check (cycles_month > 0);
alter table public.plan_coupons add column if not exists cycles_year integer default 1 check (cycles_year > 0);

alter table public.billing_subscriptions add column if not exists coupon_cycles_left integer;
alter table public.billing_subscriptions add column if not exists next_base_inr numeric(10, 2);
alter table public.billing_subscriptions add column if not exists next_gst_inr numeric(10, 2);
alter table public.billing_subscriptions add column if not exists next_total_inr numeric(10, 2);
alter table public.billing_subscriptions add column if not exists switch_requested_at timestamptz;
alter table public.billing_subscriptions add column if not exists rzp_switched_at timestamptz;


-- The partner names a creator can choose from
create or replace function public.partner_choices()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name) order by lower(name)), '[]'::jsonb)
  from public.partners where status = 'active';
$$;
revoke execute on function public.partner_choices() from public, anon;
grant execute on function public.partner_choices() to authenticated;

create or replace function public.set_heard_from(p_source text, p_partner uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if p_source not in ('social', 'friends', 'partner') then raise exception 'Choose where you heard about us' using errcode = 'P0001'; end if;
  if p_source = 'partner' then
    if p_partner is null or not exists (select 1 from public.partners where id = p_partner and status = 'active') then
      raise exception 'Choose the creator who told you about us' using errcode = 'P0001';
    end if;
    if exists (select 1 from public.profiles where id = v_uid and role = 'creator') then
      insert into public.partner_referrals (user_id, partner_id, via) values (v_uid, p_partner, 'survey') on conflict (user_id) do nothing;
    end if;
  end if;
  update public.profiles set heard_from = p_source, heard_from_at = now() where id = v_uid and heard_from is null;
end $$;
revoke execute on function public.set_heard_from(text, uuid) from public, anon;
grant execute on function public.set_heard_from(text, uuid) to authenticated;

-- The coupon of the partner this creator came from: shown on the Billing page before their first purchase
create or replace function public.my_partner_offer()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', c.code, 'label', c.label, 'partner', p.name, 'percent_off', c.percent_off, 'amount_off_inr', c.amount_off_inr,
                            'cycles_month', c.cycles_month, 'cycles_year', c.cycles_year)
  from public.partner_referrals r
  join public.partners p on p.id = r.partner_id and p.status = 'active'
  join public.plan_coupons c on c.partner_id = p.id and c.status = 'active'
    and (c.expires_at is null or c.expires_at > now()) and (c.max_uses is null or c.used_count < c.max_uses)
  where r.user_id = auth.uid()
    and not exists (select 1 from public.billing_subscriptions b where b.user_id = auth.uid() and b.coupon_id = c.id and b.paid_count > 0)
  order by c.created_at limit 1;
$$;
revoke execute on function public.my_partner_offer() from public, anon;
grant execute on function public.my_partner_offer() to authenticated;

-- ---------------------------------------------------------------------------
-- Coupons last for a number of payments (empty = every payment)
-- ---------------------------------------------------------------------------
-- plan_coupon_apply now also says how many payments the discount lasts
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
  v_cycles := case when p_period = 'year' then c.cycles_year else c.cycles_month end;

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

-- A payment is expected at the current price, or, once the discount ran out, at the full price (switched by the payment function)
create or replace function public.billing_apply_charge(
  p_subscription uuid, p_payment_id text, p_invoice_id text, p_amount_paise bigint, p_period_end timestamptz, p_method text, p_paid_at timestamptz
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  s public.billing_subscriptions;
  pay public.billing_payments;
  v_expires timestamptz;
  pr public.profiles;
  v_base numeric;
  v_gst numeric;
  v_total numeric;
  v_rolled boolean := false;
begin
  select * into s from public.billing_subscriptions where id = p_subscription for update;
  if not found then raise exception 'Unknown subscription'; end if;

  v_base := s.base_inr; v_gst := s.gst_inr; v_total := s.total_inr;
  if s.next_total_inr is not null and p_amount_paise = round(s.next_total_inr * 100)::bigint then
    v_base := s.next_base_inr; v_gst := s.next_gst_inr; v_total := s.next_total_inr; v_rolled := true;
  end if;

  if p_amount_paise is distinct from round(v_total * 100)::bigint then
    insert into public.billing_issues (kind, severity, user_id, subscription_id, rzp_payment_id, details)
    values ('amount_mismatch', 'high', s.user_id, s.id, p_payment_id, jsonb_build_object('paid_paise', p_amount_paise, 'expected_paise', round(s.total_inr * 100)))
    on conflict do nothing;
    insert into public.billing_payments (user_id, subscription_id, rzp_payment_id, rzp_invoice_id, status, amount_inr, method, error, paid_at)
    values (s.user_id, s.id, p_payment_id, p_invoice_id, 'authorized', p_amount_paise / 100.0, p_method, 'Amount does not match the plan price', p_paid_at)
    on conflict (rzp_payment_id) do nothing;
    return jsonb_build_object('applied', false, 'reason', 'amount_mismatch');
  end if;

  insert into public.billing_payments as bp (user_id, subscription_id, rzp_payment_id, rzp_invoice_id, status, amount_inr, base_inr, gst_inr, method, period_end, paid_at)
  values (s.user_id, s.id, p_payment_id, p_invoice_id, 'captured', v_total, v_base, v_gst, p_method, p_period_end, coalesce(p_paid_at, now()))
  on conflict (rzp_payment_id) do update
    set status = 'captured', amount_inr = excluded.amount_inr, base_inr = excluded.base_inr, gst_inr = excluded.gst_inr,
        method = coalesce(excluded.method, bp.method), period_end = excluded.period_end, paid_at = excluded.paid_at, error = null,
        rzp_invoice_id = coalesce(excluded.rzp_invoice_id, bp.rzp_invoice_id)
    where bp.status in ('authorized', 'failed')
  returning * into pay;
  if pay.id is null then
    return jsonb_build_object('applied', false, 'reason', 'duplicate'); -- this payment was already counted
  end if;

  update public.billing_subscriptions set
    status = case when status in ('cancelled', 'completed', 'halted') and not cancel_at_cycle_end then status else 'active' end,
    paid_count = paid_count + 1,
    current_end = greatest(coalesce(current_end, p_period_end), p_period_end),
    updated_at = now()
  where id = s.id;

  if v_rolled then
    -- the discount is over: from now on the subscription runs at the full price
    update public.billing_subscriptions set base_inr = v_base, gst_inr = v_gst, total_inr = v_total,
      next_base_inr = null, next_gst_inr = null, next_total_inr = null, coupon_cycles_left = null, switch_requested_at = null where id = s.id;
  elsif s.coupon_cycles_left is not null then
    update public.billing_subscriptions set coupon_cycles_left = greatest(coupon_cycles_left - 1, 0) where id = s.id;
    if s.coupon_cycles_left - 1 <= 0 and s.list_base_inr is not null and s.next_total_inr is null then
      -- that was the last discounted payment: ask for the full price from the next cycle on
      update public.billing_subscriptions set next_base_inr = s.list_base_inr, next_gst_inr = round(s.list_base_inr * 0.18, 2),
        next_total_inr = round(s.list_base_inr * 1.18, 2), switch_requested_at = now() where id = s.id;
    end if;
  end if;

  select * into pr from public.profiles where id = s.user_id;
  v_expires := case when pr.plan = s.plan and pr.plan_expires_at is not null and pr.plan_expires_at > p_period_end then pr.plan_expires_at else p_period_end end;
  perform set_config('app.bypass_protect', 'on', true);
  update public.profiles set plan = s.plan, plan_expires_at = v_expires where id = s.user_id;
  perform set_config('app.bypass_protect', 'off', true);

  insert into public.subscriptions (user_id, plan, period, amount_inr, provider, starts_at, ends_at)
  values (s.user_id, s.plan, s.period, round(v_base)::integer, 'razorpay', coalesce(p_paid_at, now()), p_period_end);

  perform public.notify_email('billing_payment', pay.id::text);
  return jsonb_build_object('applied', true, 'payment_id', pay.id, 'plan_expires_at', v_expires);
end $$;
revoke execute on function public.billing_apply_charge(uuid, text, text, bigint, timestamptz, text, timestamptz) from public, anon, authenticated;
