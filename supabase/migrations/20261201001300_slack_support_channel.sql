-- Support requests, creator messages, buyer disputes and page reports go to #user-problems, everything else stays in #daily-reports.
drop function if exists public.slack_notify(text);
create or replace function public.slack_notify(p_text text, p_channel text default 'alerts')
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(
    url := 'https://sdxvwmkzjqwmvsyscxup.supabase.co/functions/v1/slack',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', s.secret),
    body := jsonb_build_object('text', p_text, 'channel', p_channel),
    timeout_milliseconds := 15000)
  from (select (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret') as secret) s
  where coalesce(s.secret, '') <> '';
exception when others then
  null;
end $$;
revoke execute on function public.slack_notify(text, text) from public, anon, authenticated;
grant execute on function public.slack_notify(text, text) to service_role;

create or replace function public.slack_trigger()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_text text;
  v_name text;
  v_channel text := 'alerts';
begin
  if tg_table_name = 'billing_payments' then
    if tg_op = 'INSERT' and new.status = 'captured' then
      v_text := ':moneybag: *Plan payment* Rs ' || new.amount_inr || ' received (' || coalesce(new.method, 'online') || ')';
    elsif new.status = 'failed' and tg_op = 'INSERT' then
      v_text := ':x: *Plan payment failed* Rs ' || new.amount_inr || ' - ' || coalesce(left(new.error, 120), 'no reason given');
    elsif tg_op = 'UPDATE' and new.status = 'refunded' and old.status is distinct from 'refunded' then
      v_text := ':leftwards_arrow_with_hook: *Plan payment refunded* Rs ' || new.amount_inr;
    end if;
  elsif tg_table_name = 'orders' then
    if tg_op = 'UPDATE' and new.status = 'paid' and old.status is distinct from 'paid' and coalesce(new.amount_inr, 0) > 0 then
      v_text := ':shopping_bags: *Creator sale* Rs ' || new.amount_inr || ' - ' || coalesce(left(new.product_title, 80), 'order');
    elsif tg_op = 'UPDATE' and new.status = 'refunded' and old.status is distinct from 'refunded' then
      v_text := ':leftwards_arrow_with_hook: *Order refunded* Rs ' || new.amount_inr || ' - ' || coalesce(left(new.product_title, 80), 'order');
    end if;
  elsif tg_table_name = 'billing_issues' then
    v_text := ':rotating_light: *Billing problem* (' || new.severity || ') ' || new.kind;
  elsif tg_table_name = 'support_tickets' then
    v_channel := 'support';
    v_text := ':ticket: *New support request* #' || new.ticket_no || ' (' || coalesce(new.category, 'general') || ', ' || coalesce(new.priority, 'normal') || ') - ' || left(new.message, 160);
  elsif tg_table_name = 'support_messages' then
    v_channel := 'support';
    if new.sender = 'creator' then
      v_text := ':speech_balloon: *Message from a creator* - ' || left(new.body, 160);
    end if;
  elsif tg_table_name = 'disputes' then
    v_channel := 'support';
    v_text := ':warning: *Buyer dispute opened* - ' || coalesce(left(new.reason, 80), 'no reason');
  elsif tg_table_name = 'reports' then
    v_channel := 'support';
    v_text := ':triangular_flag_on_post: *Page reported* - ' || coalesce(left(new.reason, 80), 'no reason');
  elsif tg_table_name = 'fraud_flags' then
    v_text := ':shield: *Fraud flag* (' || new.severity || ') ' || new.kind;
  elsif tg_table_name = 'partner_reset_requests' then
    select name into v_name from public.partners where id = new.partner_id;
    v_text := ':key: *Partner password reset requested* by ' || coalesce(v_name, 'a partner');
  elsif tg_table_name = 'profiles' then
    if tg_op = 'INSERT' and new.role = 'creator' then
      v_text := ':tada: *New signup* ' || coalesce(nullif(new.full_name, ''), 'a new creator');
    elsif tg_op = 'UPDATE' and new.status = 'suspended' and old.status is distinct from 'suspended' then
      v_text := ':no_entry: *Creator suspended* ' || coalesce(nullif(new.full_name, ''), 'a creator') || ' - ' || coalesce(left(new.suspended_reason, 100), 'no reason');
    elsif tg_op = 'UPDATE' and new.role is distinct from old.role then
      v_text := ':lock: *Role changed* ' || coalesce(nullif(new.full_name, ''), 'an account') || ': ' || old.role || ' to ' || new.role;
    end if;
  end if;
  if v_text is not null then perform public.slack_notify(v_text, v_channel); end if;
  return null;
exception when others then
  return null;
end $$;
revoke execute on function public.slack_trigger() from public, anon, authenticated;

-- The daily summary calls slack_notify with the default channel
create or replace function public.slack_daily_digest()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_since timestamptz := now() - interval '24 hours';
begin
  perform public.slack_notify(
    ':sunrise: *Joinlyy daily summary*' || E'\n' ||
    '- New signups: ' || (select count(*) from public.profiles where role = 'creator' and created_at >= v_since) || E'\n' ||
    '- Plan payments: ' || (select count(*) from public.billing_payments where status = 'captured' and created_at >= v_since)
      || ' (Rs ' || (select coalesce(sum(amount_inr), 0) from public.billing_payments where status = 'captured' and created_at >= v_since) || ')' || E'\n' ||
    '- Creator sales: ' || (select count(*) from public.orders where status = 'paid' and paid_at >= v_since)
      || ' (Rs ' || (select coalesce(sum(amount_inr), 0) from public.orders where status = 'paid' and paid_at >= v_since) || ')' || E'\n' ||
    '- Open billing problems: ' || (select count(*) from public.billing_issues where status = 'open') || E'\n' ||
    '- Open support requests: ' || (select count(*) from public.support_tickets where status not in ('resolved', 'closed')) || E'\n' ||
    '- Open disputes: ' || (select count(*) from public.disputes where status not in ('resolved', 'closed', 'refunded')) || E'\n' ||
    '- Open fraud flags: ' || (select count(*) from public.fraud_flags where status = 'open'));
end $$;
revoke execute on function public.slack_daily_digest() from public, anon, authenticated;
