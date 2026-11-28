-- The response counter must go up when a response is saved. The guard that stops creators editing it also blocked
-- our own update, so the counter stayed at 0 (and the 5,000 responses cap never counted). The submit function now marks its own update.
do $$
declare
  d text;
begin
  select pg_get_functiondef('public.forms_guard()'::regprocedure) into d;
  if d not like '%new.response_count := old.response_count;%' then raise exception 'guard text not found'; end if;
  d := replace(d, 'new.response_count := old.response_count;', 'if coalesce(current_setting(''app.form_response'', true), '''') <> ''1'' then new.response_count := old.response_count; end if;');
  execute d;

  select pg_get_functiondef('public.submit_form_response(text, text, text, text, jsonb, text)'::regprocedure) into d;
  if d not like '%update public.forms set response_count = response_count + 1 where id = f.id;%' then raise exception 'submit text not found'; end if;
  d := replace(d, 'update public.forms set response_count = response_count + 1 where id = f.id;', 'perform set_config(''app.form_response'', ''1'', true);' || chr(10) || '  update public.forms set response_count = response_count + 1 where id = f.id;' || chr(10) || '  perform set_config(''app.form_response'', '''', true);');
  execute d;
end $$;

-- Fix the counts of forms that already have responses
update public.forms f set response_count = (select count(*) from public.form_responses r where r.form_id = f.id);
