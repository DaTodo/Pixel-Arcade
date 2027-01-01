-- RetroPlayForge: approved automatic retention for expired signup tickets
-- and abandoned/rejected unscored runs. All completed and audited runs survive.
begin;
create extension if not exists pg_cron with schema pg_catalog;

create index arcade_unfinished_retention_idx on public.arcade_runs(started_at,id)
  where finished_at is null and score is null;

-- Invoker-only, private, no parameters or public API. Runs under postgres
-- from the named cron job. Work is bounded and skips rows locked by gameplay.
create function arcade_operator.prune_retention() returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  cutoff timestamptz := now();
  removed_tickets bigint;
  removed_runs bigint;
begin
  with candidates as (
    select t.id from arcade_age.signup_tickets t
    where t.expires_at <= cutoff
    order by t.expires_at,t.id limit 5000 for update skip locked
  )
  delete from arcade_age.signup_tickets t using candidates c where t.id=c.id;
  get diagnostics removed_tickets = row_count;

  with candidates as (
    select r.id from public.arcade_runs r
    where r.finished_at is null and r.score is null
      and r.started_at < cutoff - interval '30 days'
      -- Preserve moderation history: foreign key would otherwise cascade.
      and not exists(select 1 from arcade_operator.moderation_audit a where a.run_id=r.id)
    order by r.started_at,r.id limit 5000 for update skip locked
  )
  delete from public.arcade_runs r using candidates c where r.id=c.id;
  get diagnostics removed_runs = row_count;
  return jsonb_build_object('expired_tickets_removed',removed_tickets,'unfinished_runs_removed',removed_runs);
end; $$;
revoke all on function arcade_operator.prune_retention() from public, anon, authenticated, service_role, supabase_auth_admin;
grant execute on function arcade_operator.prune_retention() to postgres;

select cron.schedule('retroplayforge-retention-hourly','17 * * * *',
  $job$select arcade_operator.prune_retention();$job$);
commit;
