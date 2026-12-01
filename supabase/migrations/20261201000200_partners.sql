-- Influencer partners.
-- A partner is a new kind of sign-in (role 'partner') created only by the super admin. A partner shares a link, ?ref=<code>.
-- Every creator who signs up through it is tied to the partner for good. A partner earns
--   * a fixed bounty when a creator becomes "activated" (published a page and did one real thing), and
--   * a percentage of each plan payment of that creator for a number of months.
-- The admin sets the terms for each partner, can pause or stop a partner, and records every payout (paid by hand to the partner's UPI ID).

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('creator', 'admin', 'partner'));

create table public.partners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  code text not null unique check (code ~ '^[a-z0-9]{3,20}$'),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  contact text check (char_length(contact) <= 200),
  note text check (char_length(note) <= 1000),
  bounty_inr numeric(8, 2) not null default 30 check (bounty_inr between 0 and 5000),
  share_pct numeric(5, 2) not null default 30 check (share_pct between 0 and 100),
  share_months integer not null default 12 check (share_months between 0 and 60),
  status text not null default 'active' check (status in ('active', 'paused', 'stopped')),
  upi_id text check (char_length(upi_id) <= 80),
  upi_name text check (char_length(upi_name) <= 100),
  created_at timestamptz not null default now()
);

create table public.partner_referrals (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  partner_id uuid not null references public.partners (id) on delete cascade,
  via text not null default 'link' check (via in ('link', 'coupon')),
  created_at timestamptz not null default now(),
  activated_at timestamptz,
  first_paid_at timestamptz
);
create index partner_referrals_partner_idx on public.partner_referrals (partner_id, created_at desc);

-- Money the partner has earned. A creator who later deletes their account does not remove what was earned.
create table public.partner_earnings (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  kind text not null check (kind in ('bounty', 'share', 'reversal')),
  amount_inr numeric(10, 2) not null,
  source text not null unique,
  created_at timestamptz not null default now()
);
create index partner_earnings_partner_idx on public.partner_earnings (partner_id, created_at desc);

create table public.partner_payouts (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners (id) on delete cascade,
  amount_inr numeric(12, 2) not null check (amount_inr > 0),
  upi_id text,
  reference text,
  note text,
  paid_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index partner_payouts_partner_idx on public.partner_payouts (partner_id, created_at desc);

-- A partner who forgot their password asks the super admin, who sets a new one
create table public.partner_reset_requests (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners (id) on delete cascade,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

alter table public.partners enable row level security;
alter table public.partner_referrals enable row level security;
alter table public.partner_earnings enable row level security;
alter table public.partner_payouts enable row level security;
alter table public.partner_reset_requests enable row level security;
revoke all on public.partners, public.partner_referrals, public.partner_earnings, public.partner_payouts, public.partner_reset_requests from anon, authenticated;

-- ---------------------------------------------------------------------------
-- New accounts: a partner account is made only with app metadata the super admin sets (users cannot set it).
-- A creator who arrives through a partner link is tied to that partner.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_ref uuid;
  v_partner uuid;
  v_role text := case when coalesce(new.raw_app_meta_data ->> 'partner', '') = 'true' then 'partner' else 'creator' end;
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

-- Google sign-ups carry no metadata, so the code is claimed within 2 days of joining
create or replace function public.claim_referral(p_code text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_ref uuid;
  v_partner uuid;
  v_n integer;
begin
  select id into v_partner from public.partners where code = lower(trim(p_code)) and status = 'active';
  if v_partner is not null then
    insert into public.partner_referrals (user_id, partner_id, via)
    select p.id, v_partner, 'link' from public.profiles p
     where p.id = auth.uid() and p.role = 'creator' and p.created_at > now() - interval '2 days'
    on conflict (user_id) do nothing;
    get diagnostics v_n = row_count;
    return v_n > 0;
  end if;
  select id into v_ref from public.profiles where referral_code = lower(trim(p_code)) and id <> auth.uid();
  if v_ref is null then return false; end if;
  perform set_config('app.bypass_protect', 'on', true);
  update public.profiles set referred_by = v_ref
   where id = auth.uid() and referred_by is null and created_at > now() - interval '2 days';
  return found;
end $$;

-- ---------------------------------------------------------------------------
-- Activated: the creator published a page and did one real thing with Joinlyy
-- ---------------------------------------------------------------------------
create or replace function public.partner_user_activated(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pages where owner_id = p_user and is_published)
     and (exists (select 1 from public.instagram_accounts where owner_id = p_user)
       or exists (select 1 from public.social_accounts where owner_id = p_user)
       or exists (select 1 from public.ig_scheduled_posts where owner_id = p_user)
       or exists (select 1 from public.social_posts where owner_id = p_user)
       or exists (select 1 from public.products where owner_id = p_user and is_published)
       or exists (select 1 from public.forms where owner_id = p_user));
$$;
revoke execute on function public.partner_user_activated(uuid) from public, anon, authenticated;

-- Marks newly activated creators and adds the bounty (once for each creator). Stopped partners earn nothing new.
create or replace function public.partner_refresh()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v_n integer := 0;
begin
  for r in
    select pr.user_id, pr.partner_id, p.bounty_inr, p.status
      from public.partner_referrals pr join public.partners p on p.id = pr.partner_id
     where pr.activated_at is null
  loop
    if public.partner_user_activated(r.user_id) then
      update public.partner_referrals set activated_at = now() where user_id = r.user_id and activated_at is null;
      if r.status <> 'stopped' and r.bounty_inr > 0 then
        insert into public.partner_earnings (partner_id, user_id, kind, amount_inr, source)
        values (r.partner_id, r.user_id, 'bounty', r.bounty_inr, 'bounty:' || r.user_id::text)
        on conflict (source) do nothing;
      end if;
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;
revoke execute on function public.partner_refresh() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'partner-refresh';
select cron.schedule('partner-refresh', '*/30 * * * *', $$select public.partner_refresh()$$);

-- ---------------------------------------------------------------------------
-- A plan payment of a referred creator earns the partner a share (for a number of months from the first payment).
-- A refunded payment takes that share back.
-- ---------------------------------------------------------------------------
create or replace function public.partner_on_payment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  r public.partner_referrals;
  p public.partners;
  v_paid timestamptz;
  v_amount numeric;
begin
  select * into r from public.partner_referrals where user_id = new.user_id;
  if not found then return new; end if;
  select * into p from public.partners where id = r.partner_id;
  if p.status = 'stopped' then return new; end if;

  if new.status = 'captured' and (tg_op = 'INSERT' or old.status is distinct from 'captured') then
    v_paid := coalesce(new.paid_at, now());
    if r.first_paid_at is null then
      update public.partner_referrals set first_paid_at = v_paid where user_id = r.user_id;
      r.first_paid_at := v_paid;
    end if;
    if p.share_pct > 0 and v_paid <= r.first_paid_at + make_interval(months => p.share_months) then
      v_amount := round(new.base_inr * p.share_pct / 100, 2);
      if v_amount > 0 then
        insert into public.partner_earnings (partner_id, user_id, kind, amount_inr, source)
        values (p.id, new.user_id, 'share', v_amount, 'pay:' || new.rzp_payment_id)
        on conflict (source) do nothing;
      end if;
    end if;
  elsif new.status = 'refunded' and tg_op = 'UPDATE' and old.status is distinct from 'refunded' then
    select amount_inr into v_amount from public.partner_earnings where source = 'pay:' || new.rzp_payment_id;
    if v_amount is not null then
      insert into public.partner_earnings (partner_id, user_id, kind, amount_inr, source)
      values (p.id, new.user_id, 'reversal', -v_amount, 'refund:' || new.rzp_payment_id)
      on conflict (source) do nothing;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists partner_on_payment on public.billing_payments;
create trigger partner_on_payment after insert or update of status on public.billing_payments for each row execute function public.partner_on_payment();

-- ---------------------------------------------------------------------------
-- What a partner sees about themselves
-- ---------------------------------------------------------------------------
create or replace function public.partner_stats(p_partner uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'signups', (select count(*) from public.partner_referrals where partner_id = p_partner),
    'activated', (select count(*) from public.partner_referrals where partner_id = p_partner and activated_at is not null),
    'paid', (select count(*) from public.partner_referrals where partner_id = p_partner and first_paid_at is not null),
    'earned', coalesce((select sum(amount_inr) from public.partner_earnings where partner_id = p_partner), 0),
    'bounty', coalesce((select sum(amount_inr) from public.partner_earnings where partner_id = p_partner and kind = 'bounty'), 0),
    'share', coalesce((select sum(amount_inr) from public.partner_earnings where partner_id = p_partner and kind in ('share', 'reversal')), 0),
    'paid_out', coalesce((select sum(amount_inr) from public.partner_payouts where partner_id = p_partner), 0));
$$;
revoke execute on function public.partner_stats(uuid) from public, anon, authenticated;

create or replace function public.my_partner()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  p public.partners;
  v_stats jsonb;
begin
  select * into p from public.partners where user_id = auth.uid();
  if not found then return null; end if;
  perform public.partner_refresh();
  v_stats := public.partner_stats(p.id);
  return jsonb_build_object(
    'name', p.name, 'code', p.code, 'status', p.status, 'upi_id', p.upi_id, 'upi_name', p.upi_name,
    'bounty_inr', p.bounty_inr, 'share_pct', p.share_pct, 'share_months', p.share_months,
    'stats', v_stats || jsonb_build_object('owed', greatest((v_stats ->> 'earned')::numeric - (v_stats ->> 'paid_out')::numeric, 0)),
    'payouts', coalesce((select jsonb_agg(jsonb_build_object('amount_inr', x.amount_inr, 'reference', x.reference, 'created_at', x.created_at) order by x.created_at desc)
                          from (select * from public.partner_payouts where partner_id = p.id order by created_at desc limit 50) x), '[]'::jsonb));
end $$;
revoke execute on function public.my_partner() from public, anon;
grant execute on function public.my_partner() to authenticated;

create or replace function public.partner_set_upi(p_upi text, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.partners where user_id = auth.uid()) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if nullif(btrim(p_upi), '') is not null and btrim(p_upi) !~ '^[A-Za-z0-9._-]{2,64}@[A-Za-z][A-Za-z0-9]{1,30}$' then
    raise exception 'Enter a valid UPI ID, for example name@bank' using errcode = 'P0001';
  end if;
  update public.partners set upi_id = nullif(btrim(p_upi), ''), upi_name = nullif(left(btrim(coalesce(p_name, '')), 100), '') where user_id = auth.uid();
end $$;
revoke execute on function public.partner_set_upi(text, text) from public, anon;
grant execute on function public.partner_set_upi(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Forgot password: partners ask the super admin
-- ---------------------------------------------------------------------------
create or replace function public.request_partner_reset(p_email text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  select pa.id into v_id from public.partners pa join public.profiles pr on pr.id = pa.user_id where lower(pr.email) = lower(btrim(coalesce(p_email, '')));
  if v_id is null then return jsonb_build_object('partner', false); end if;
  if public.rate_hit('prr:' || v_id::text, 3) and not exists (select 1 from public.partner_reset_requests where partner_id = v_id and resolved_at is null) then
    insert into public.partner_reset_requests (partner_id) values (v_id);
  end if;
  return jsonb_build_object('partner', true);
end $$;
grant execute on function public.request_partner_reset(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Super admin
-- ---------------------------------------------------------------------------
create or replace function public.admin_partners()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v jsonb;
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  perform public.partner_refresh();
  select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t.created_at desc), '[]'::jsonb) into v from (
    select p.id, p.name, p.code, p.contact, p.note, p.status, p.bounty_inr, p.share_pct, p.share_months, p.upi_id, p.upi_name, p.created_at,
           pr.email, s.signups, s.activated, s.paid, s.earned, s.paid_out,
           greatest(s.earned - s.paid_out, 0) as owed,
           exists (select 1 from public.partner_reset_requests q where q.partner_id = p.id and q.resolved_at is null) as reset_requested,
           (select count(*) from public.plan_coupons c where c.partner_id = p.id) as coupons
      from public.partners p
      join public.profiles pr on pr.id = p.user_id
      cross join lateral (select (x ->> 'signups')::int as signups, (x ->> 'activated')::int as activated, (x ->> 'paid')::int as paid,
                                 (x ->> 'earned')::numeric as earned, (x ->> 'paid_out')::numeric as paid_out
                            from (select public.partner_stats(p.id) as x) y) s
  ) t;
  return v;
end $$;
revoke execute on function public.admin_partners() from public, anon;
grant execute on function public.admin_partners() to authenticated;

create or replace function public.admin_partner_referrals(p_partner uuid)
returns table (name text, email text, created_at timestamptz, activated_at timestamptz, first_paid_at timestamptz, plan text, via text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  perform public.admin_log_view('partner_referrals', p_partner::text);
  return query
    select pr.full_name, pr.email, r.created_at, r.activated_at, r.first_paid_at, pr.plan, r.via
      from public.partner_referrals r join public.profiles pr on pr.id = r.user_id
     where r.partner_id = p_partner order by r.created_at desc limit 500;
end $$;
revoke execute on function public.admin_partner_referrals(uuid) from public, anon;
grant execute on function public.admin_partner_referrals(uuid) to authenticated;

create or replace function public.admin_partner_payouts(p_partner uuid)
returns setof public.partner_payouts language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select * from public.partner_payouts where partner_id = p_partner order by created_at desc limit 200;
end $$;
revoke execute on function public.admin_partner_payouts(uuid) from public, anon;
grant execute on function public.admin_partner_payouts(uuid) to authenticated;

create or replace function public.admin_update_partner(p_id uuid, p_name text, p_contact text, p_note text, p_bounty numeric, p_share numeric, p_months integer, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_status not in ('active', 'paused', 'stopped') then raise exception 'Choose active, paused or stopped' using errcode = 'P0001'; end if;
  update public.partners set name = btrim(p_name), contact = nullif(btrim(coalesce(p_contact, '')), ''), note = nullif(btrim(coalesce(p_note, '')), ''),
         bounty_inr = p_bounty, share_pct = p_share, share_months = p_months, status = p_status
   where id = p_id;
  if not found then raise exception 'Partner not found' using errcode = 'P0001'; end if;
  perform public.admin_log('partner_updated', 'partners', p_id::text, jsonb_build_object('status', p_status, 'bounty', p_bounty, 'share_pct', p_share, 'months', p_months));
end $$;
revoke execute on function public.admin_update_partner(uuid, text, text, text, numeric, numeric, integer, text) from public, anon;
grant execute on function public.admin_update_partner(uuid, text, text, text, numeric, numeric, integer, text) to authenticated;

create or replace function public.admin_record_partner_payout(p_partner uuid, p_amount numeric, p_reference text, p_note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_stats jsonb;
  v_owed numeric;
  v_upi text;
  v_id uuid;
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  v_stats := public.partner_stats(p_partner);
  v_owed := (v_stats ->> 'earned')::numeric - (v_stats ->> 'paid_out')::numeric;
  select upi_id into v_upi from public.partners where id = p_partner;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount above zero' using errcode = 'P0001'; end if;
  if round(p_amount, 2) > round(v_owed, 2) then raise exception 'That is more than the partner is owed (₹%)', round(v_owed, 2) using errcode = 'P0001'; end if;
  insert into public.partner_payouts (partner_id, amount_inr, upi_id, reference, note, paid_by)
  values (p_partner, round(p_amount, 2), v_upi, nullif(btrim(coalesce(p_reference, '')), ''), nullif(btrim(coalesce(p_note, '')), ''), auth.uid())
  returning id into v_id;
  perform public.admin_log('partner_payout_recorded', 'partner_payouts', v_id::text, jsonb_build_object('partner', p_partner, 'amount', round(p_amount, 2), 'reference', p_reference));
  return v_id;
end $$;
revoke execute on function public.admin_record_partner_payout(uuid, numeric, text, text) from public, anon;
grant execute on function public.admin_record_partner_payout(uuid, numeric, text, text) to authenticated;

create or replace function public.admin_partner_reset_requests()
returns table (id uuid, partner_id uuid, name text, email text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select q.id, q.partner_id, p.name, pr.email, q.created_at
    from public.partner_reset_requests q join public.partners p on p.id = q.partner_id join public.profiles pr on pr.id = p.user_id
   where q.resolved_at is null order by q.created_at;
end $$;
revoke execute on function public.admin_partner_reset_requests() from public, anon;
grant execute on function public.admin_partner_reset_requests() to authenticated;
