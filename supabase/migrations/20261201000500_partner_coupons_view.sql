-- A partner sees the plan coupons made for their audience (codes, discount, how often used)
create or replace function public.my_partner_coupons()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', c.code, 'label', c.label, 'percent_off', c.percent_off, 'amount_off_inr', c.amount_off_inr,
      'plans', c.plans, 'period', c.period, 'max_uses', c.max_uses, 'used_count', c.used_count, 'expires_at', c.expires_at, 'status', c.status) order by c.created_at desc), '[]'::jsonb)
  from public.plan_coupons c join public.partners p on p.id = c.partner_id
  where p.user_id = auth.uid();
$$;
revoke execute on function public.my_partner_coupons() from public, anon;
grant execute on function public.my_partner_coupons() to authenticated;
