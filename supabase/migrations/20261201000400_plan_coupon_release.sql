-- Gives a coupon redemption back when the payment function could not finish creating the subscription
create or replace function public.plan_coupon_release(p_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.plan_coupons set used_count = greatest(used_count - 1, 0) where id = p_id;
$$;
revoke execute on function public.plan_coupon_release(uuid) from public, anon, authenticated;
grant execute on function public.plan_coupon_release(uuid) to service_role;
