-- The sign-in service stores app metadata after it creates the user, so the trigger cannot see it yet.
-- The partners function now records the partner's email here first, and a new account with that email becomes a partner at once
-- (no creator welcome email, no creator page).
create table public.partner_invites (
  email text primary key,
  created_at timestamptz not null default now()
);
alter table public.partner_invites enable row level security;
revoke all on public.partner_invites from anon, authenticated;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_ref uuid;
  v_partner uuid;
  v_role text := case when exists (select 1 from public.partner_invites where email = lower(new.email))
                        or coalesce(new.raw_app_meta_data ->> 'partner', '') = 'true' then 'partner' else 'creator' end;
  v_code text := lower(nullif(trim(new.raw_user_meta_data ->> 'ref'), ''));
begin
  if v_role = 'creator' and v_code is not null then
    select id into v_partner from public.partners where code = v_code and status = 'active';
    if v_partner is null then
      select id into v_ref from public.profiles where referral_code = v_code;
    end if;
  end if;
  insert into public.profiles (id, email, full_name, role, referral_code, referred_by)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    v_role,
    substr(md5(new.id::text || clock_timestamp()::text), 1, 8),
    v_ref
  )
  on conflict (id) do nothing;
  if v_partner is not null then
    insert into public.partner_referrals (user_id, partner_id, via) values (new.id, v_partner, 'link') on conflict do nothing;
  end if;
  return new;
end $$;

-- The partner made in the first test was created as a creator by mistake
update public.profiles set role = 'partner' where id in (select user_id from public.partners) and role <> 'partner';
