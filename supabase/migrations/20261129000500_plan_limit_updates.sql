-- Plan limit updates
--   Starter: 10 live products (only live ones count), comment to DM automations on 30 posts,
--            free scheduler trial of 30 posts of which 20 can be videos
--   Posts a day: Starter 3, Creator 6, Pro 10
update public.plans set features = features || '{"max_products": 10, "max_automations": 30, "schedule_posts_per_month": 30, "schedule_videos_per_month": 20, "ig_posts_per_day": 3, "ig_reels_per_month": 20}'::jsonb where id = 'free';
update public.plans set features = features || '{"ig_posts_per_day": 6}'::jsonb where id = 'pro';
update public.plans set features = features || '{"ig_posts_per_day": 10}'::jsonb where id = 'business';
