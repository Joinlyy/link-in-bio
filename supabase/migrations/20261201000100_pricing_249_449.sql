-- New prices (before 18% GST): Creator 249 a month, Pro 449 a month. A year is 10 months (two months free).
-- Razorpay plans are created by amount the first time someone subscribes, so nothing else needs to change there.
update public.plans set price_monthly_inr = 249, price_yearly_inr = 2490 where id = 'pro';
update public.plans set price_monthly_inr = 449, price_yearly_inr = 4490 where id = 'business';
