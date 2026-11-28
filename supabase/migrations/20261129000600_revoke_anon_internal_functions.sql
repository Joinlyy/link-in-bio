-- Defence in depth: functions that only a signed-in user (or admin) should call are no longer open to signed-out visitors.
-- Each one already checked the caller inside, but a signed-out visitor should not even be able to run them.
-- Nothing signed-out uses them: no row-level-security policy for the public or anon role calls them.
do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f' and p.proname in (
      'plan_features', 'my_plan', 'cancel_plan', 'accept_invites', 'claim_referral', 'refresh_my_stats', 'referral_stats',
      'referral_leaderboard', 'admin_stats', 'admin_block_domain', 'admin_resolve_dispute', 'refund_order', 'answer_question',
      'respond_dispute', 'audience', 'reorder_blocks', 'page_milestones', 'can_edit_page', 'can_manage_page', 'can_view_page',
      'page_role', 'is_admin', 'is_active_user', 'can_write_owner_folder')
  loop
    execute format('revoke execute on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated, service_role', r.sig);
  end loop;
end $$;
