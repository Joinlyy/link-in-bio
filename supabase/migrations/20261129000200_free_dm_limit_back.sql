-- Starter keeps its original DM allowance of 1,000 a month (the 30 a month idea was dropped before launch).
update public.plans set features = features || '{"dm_monthly_limit": 1000}'::jsonb where id = 'free';
