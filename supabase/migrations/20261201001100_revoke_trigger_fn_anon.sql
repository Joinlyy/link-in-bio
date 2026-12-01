-- Trigger functions are never called through the API: take the public execute right away
revoke execute on function public.partner_on_payment() from public, anon, authenticated;
revoke execute on function public.billing_subscription_release_coupon() from public, anon, authenticated;
revoke execute on function public.billing_subscriptions_email_notify() from public, anon, authenticated;
