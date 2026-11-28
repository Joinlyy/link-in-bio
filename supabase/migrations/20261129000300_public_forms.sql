-- Public forms: a creator (or the admin) builds a form, shares a link, and reads the responses in a table.
-- Every form always asks for a name and an email or a phone number. The rest is the creator's own fields:
-- short answer, long answer, dropdown (pick one) and multi-select (pick several).
--   Starter: 5 new forms a month. Creator and Pro: no limit on creating. Everyone: at most 5 forms active at a time.

update public.plans set features = features || '{"forms_per_month": 5, "forms_active_max": 5}'::jsonb where id = 'free';
update public.plans set features = features || '{"forms_per_month": null, "forms_active_max": 5}'::jsonb where id in ('pro', 'business');
insert into public.reserved_usernames (username) values ('f') on conflict do nothing;

create table public.forms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  slug text not null unique,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  description text not null default '' check (char_length(description) <= 500),
  fields jsonb not null default '[]'::jsonb,
  submit_label text not null default 'Submit' check (char_length(submit_label) between 1 and 30),
  success_message text not null default 'Thank you! We got your response.' check (char_length(success_message) <= 300),
  is_active boolean not null default true,
  response_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index forms_owner_idx on public.forms (owner_id, created_at desc);

create table public.form_responses (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references public.forms (id) on delete cascade,
  name text not null,
  email text,
  phone text,
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index form_responses_form_idx on public.form_responses (form_id, created_at desc);

-- How many forms an owner has created this month (deleting a form does not give one back)
create table public.form_monthly (
  owner_id uuid not null references public.profiles (id) on delete cascade,
  month date not null,
  n integer not null default 0,
  primary key (owner_id, month)
);
alter table public.form_monthly enable row level security;
revoke all on public.form_monthly from anon, authenticated;

-- ---------------------------------------------------------------------------
-- The shape of the custom fields
-- ---------------------------------------------------------------------------
create or replace function public.forms_check_fields(p_fields jsonb)
returns void language plpgsql immutable set search_path = '' as $$
declare
  f jsonb;
  o jsonb;
  v_ids text[] := '{}';
  v_type text;
begin
  if jsonb_typeof(p_fields) <> 'array' then raise exception 'The form fields are not valid' using errcode = 'P0001'; end if;
  if jsonb_array_length(p_fields) > 20 then raise exception 'A form can have up to 20 questions' using errcode = 'P0001'; end if;
  for f in select * from jsonb_array_elements(p_fields) loop
    if jsonb_typeof(f) <> 'object' then raise exception 'The form fields are not valid' using errcode = 'P0001'; end if;
    if coalesce(f ->> 'id', '') !~ '^[a-z0-9_-]{1,40}$' or (f ->> 'id') = any (v_ids) then raise exception 'The form fields are not valid' using errcode = 'P0001'; end if;
    v_ids := v_ids || (f ->> 'id');
    v_type := f ->> 'type';
    if v_type not in ('text', 'long', 'select', 'multi') then raise exception 'Choose a question type' using errcode = 'P0001'; end if;
    if char_length(btrim(coalesce(f ->> 'label', ''))) not between 1 and 120 then raise exception 'Every question needs a label (up to 120 characters)' using errcode = 'P0001'; end if;
    if char_length(coalesce(f ->> 'placeholder', '')) > 80 then raise exception 'A hint is too long (80 characters at most)' using errcode = 'P0001'; end if;
    if jsonb_typeof(coalesce(f -> 'required', 'false'::jsonb)) <> 'boolean' then raise exception 'The form fields are not valid' using errcode = 'P0001'; end if;
    if v_type in ('select', 'multi') then
      if jsonb_typeof(f -> 'options') <> 'array' or jsonb_array_length(f -> 'options') not between 2 and 30 then
        raise exception 'Choice questions need 2 to 30 options' using errcode = 'P0001';
      end if;
      for o in select * from jsonb_array_elements(f -> 'options') loop
        if jsonb_typeof(o) <> 'string' or char_length(btrim(o #>> '{}')) not between 1 and 80 then raise exception 'Each option can be up to 80 characters' using errcode = 'P0001'; end if;
      end loop;
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Guard: share link, field shape, plan limits
-- ---------------------------------------------------------------------------
create or replace function public.forms_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  f jsonb;
  v_limit integer;
  v_active integer := coalesce((public.plan_features(new.owner_id) ->> 'forms_active_max')::integer, 5);
  v_n integer;
begin
  perform public.forms_check_fields(new.fields);
  new.title := btrim(new.title);
  new.updated_at := now();

  if tg_op = 'INSERT' then
    new.slug := lower(encode(extensions.gen_random_bytes(6), 'hex'));
    new.response_count := 0;
    v_limit := nullif(public.plan_features(new.owner_id) ->> 'forms_per_month', '')::integer;
    if v_limit is not null and not exists (select 1 from public.profiles where id = new.owner_id and role = 'admin') then
      insert into public.form_monthly (owner_id, month, n)
      values (new.owner_id, date_trunc('month', now() at time zone 'Asia/Kolkata')::date, 1)
      on conflict (owner_id, month) do update set n = public.form_monthly.n + 1
      returning n into v_n;
      if v_n > v_limit then
        raise exception 'Your plan allows % new forms a month. Come back next month, or upgrade for no limit.', v_limit using errcode = 'P0001';
      end if;
    end if;
  else
    new.owner_id := old.owner_id;
    new.slug := old.slug;
    new.response_count := old.response_count;
    new.created_at := old.created_at;
  end if;

  if new.is_active and (tg_op = 'INSERT' or not old.is_active) then
    if (select count(*) from public.forms where owner_id = new.owner_id and is_active and id <> new.id) >= v_active then
      raise exception 'You can have % active forms at a time. Turn one off first.', v_active using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
create trigger forms_guard before insert or update on public.forms for each row execute function public.forms_guard();

-- ---------------------------------------------------------------------------
-- Who can see what
-- ---------------------------------------------------------------------------
alter table public.forms enable row level security;
alter table public.form_responses enable row level security;
revoke all on public.forms, public.form_responses from anon, authenticated;

create policy "forms: owner select" on public.forms for select to authenticated using (owner_id = (select auth.uid()));
create policy "forms: owner insert" on public.forms for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "forms: owner update" on public.forms for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "forms: owner delete" on public.forms for delete to authenticated using (owner_id = (select auth.uid()));
grant select on public.forms to authenticated;
grant insert (owner_id, title, description, fields, submit_label, success_message, is_active) on public.forms to authenticated;
grant update (title, description, fields, submit_label, success_message, is_active) on public.forms to authenticated;
grant delete on public.forms to authenticated;

create policy "form_responses: owner select" on public.form_responses for select to authenticated
  using (exists (select 1 from public.forms f where f.id = form_id and f.owner_id = (select auth.uid())));
create policy "form_responses: owner delete" on public.form_responses for delete to authenticated
  using (exists (select 1 from public.forms f where f.id = form_id and f.owner_id = (select auth.uid())));
grant select, delete on public.form_responses to authenticated;

-- ---------------------------------------------------------------------------
-- The public page: read a form and send a response. No sign-in needed.
-- ---------------------------------------------------------------------------
create or replace function public.get_public_form(p_slug text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'slug', f.slug, 'title', f.title, 'description', f.description, 'fields', f.fields,
    'submit_label', f.submit_label,
    'by', coalesce((select pg.display_name from public.pages pg where pg.owner_id = f.owner_id order by pg.created_at limit 1), 'Joinlyy'))
  from public.forms f join public.profiles p on p.id = f.owner_id
  where f.slug = lower(p_slug) and f.is_active and p.status = 'active';
$$;
grant execute on function public.get_public_form(text) to anon, authenticated;

create or replace function public.submit_form_response(p_slug text, p_name text, p_email text, p_phone text, p_answers jsonb, p_hp text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  f public.forms;
  fld jsonb;
  v_name text := regexp_replace(btrim(coalesce(p_name, '')), '[\x00-\x08\x0B\x0C\x0E-\x1F]', '', 'g');
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
  v_clean jsonb := '{}'::jsonb;
  v_val jsonb;
  v_txt text;
  v_arr jsonb;
  v_key text;
  v_contact text;
  v_max integer;
begin
  -- A hidden field only bots fill in: pretend it worked
  if coalesce(p_hp, '') <> '' then return jsonb_build_object('ok', true); end if;

  select * into f from public.forms x where x.slug = lower(coalesce(p_slug, '')) and x.is_active
     and exists (select 1 from public.profiles pr where pr.id = x.owner_id and pr.status = 'active');
  if not found then raise exception 'This form is closed' using errcode = 'P0001'; end if;
  if f.response_count >= 5000 then raise exception 'This form is not taking more responses' using errcode = 'P0001'; end if;

  if not public.rate_hit('form:' || f.id::text, 120) then raise exception 'Too many responses right now. Please try again in a minute.' using errcode = 'P0001'; end if;

  if char_length(v_name) not between 1 and 100 then raise exception 'Please enter your name' using errcode = 'P0001'; end if;
  if v_email <> '' and (char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then raise exception 'Please enter a valid email address' using errcode = 'P0001'; end if;
  if v_phone <> '' and v_phone !~ '^\+?[0-9]{7,15}$' then raise exception 'Please enter a valid phone number' using errcode = 'P0001'; end if;
  if v_email = '' and v_phone = '' then raise exception 'Please enter an email address or a phone number' using errcode = 'P0001'; end if;

  v_contact := case when v_email <> '' then v_email else v_phone end;
  if not public.rate_hit('formc:' || f.id::text || ':' || v_contact, 3) or
     (select count(*) from public.form_responses r where r.form_id = f.id and r.created_at > now() - interval '1 hour'
        and (r.email = nullif(v_email, '') or r.phone = nullif(v_phone, ''))) >= 3 then
    raise exception 'You already sent this form. Thank you!' using errcode = 'P0001';
  end if;

  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then p_answers := '{}'::jsonb; end if;
  for fld in select * from jsonb_array_elements(f.fields) loop
    v_key := fld ->> 'id';
    v_val := p_answers -> v_key;
    if fld ->> 'type' in ('text', 'long') then
      v_txt := regexp_replace(btrim(coalesce(case when jsonb_typeof(v_val) = 'string' then v_val #>> '{}' end, '')), '[\x00-\x08\x0B\x0C\x0E-\x1F]', '', 'g');
      if v_txt = '' then
        if coalesce((fld ->> 'required')::boolean, false) then raise exception 'Please answer: %', fld ->> 'label' using errcode = 'P0001'; end if;
      else
        v_max := case when fld ->> 'type' = 'long' then 3000 else 500 end;
        if char_length(v_txt) > v_max then raise exception 'Your answer to % is too long', fld ->> 'label' using errcode = 'P0001'; end if;
        v_clean := v_clean || jsonb_build_object(v_key, v_txt);
      end if;
    elsif fld ->> 'type' = 'select' then
      v_txt := case when jsonb_typeof(v_val) = 'string' then v_val #>> '{}' else '' end;
      if v_txt = '' then
        if coalesce((fld ->> 'required')::boolean, false) then raise exception 'Please choose an answer: %', fld ->> 'label' using errcode = 'P0001'; end if;
      else
        if not (fld -> 'options') @> to_jsonb(v_txt) then raise exception 'That is not one of the choices for %', fld ->> 'label' using errcode = 'P0001'; end if;
        v_clean := v_clean || jsonb_build_object(v_key, v_txt);
      end if;
    else
      v_arr := case when jsonb_typeof(v_val) = 'array' then v_val else '[]'::jsonb end;
      if jsonb_array_length(v_arr) = 0 then
        if coalesce((fld ->> 'required')::boolean, false) then raise exception 'Please choose at least one: %', fld ->> 'label' using errcode = 'P0001'; end if;
      else
        if jsonb_array_length(v_arr) > jsonb_array_length(fld -> 'options')
           or exists (select 1 from jsonb_array_elements(v_arr) e where jsonb_typeof(e) <> 'string' or not (fld -> 'options') @> e) then
          raise exception 'That is not one of the choices for %', fld ->> 'label' using errcode = 'P0001';
        end if;
        v_clean := v_clean || jsonb_build_object(v_key, (select jsonb_agg(distinct e) from jsonb_array_elements(v_arr) e));
      end if;
    end if;
  end loop;

  insert into public.form_responses (form_id, name, email, phone, answers) values (f.id, v_name, nullif(v_email, ''), nullif(v_phone, ''), v_clean);
  update public.forms set response_count = response_count + 1 where id = f.id;
  return jsonb_build_object('ok', true, 'message', f.success_message);
end $$;
grant execute on function public.submit_form_response(text, text, text, text, jsonb, text) to anon, authenticated;
