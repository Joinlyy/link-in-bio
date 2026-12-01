insert into public.reserved_usernames (username) values ('partner'), ('partners') on conflict do nothing;
