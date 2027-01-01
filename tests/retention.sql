-- Rollback-only retention fixture test; requires an existing test player profile.
-- Use a test project for repeat runs. No fixture is committed.
begin;
do $test$
declare
  owner_id uuid;
  ticket_expired uuid;
  ticket_valid uuid;
  old_unfinished uuid;
  recent_unfinished uuid;
  old_completed uuid;
  before_completed bigint;
  before_profiles bigint;
begin
  select user_id into strict owner_id from public.arcade_profiles limit 1;
  select count(*) into before_completed from public.arcade_runs where finished_at is not null;
  select count(*) into before_profiles from public.arcade_profiles;
  insert into arcade_age.signup_tickets(expires_at) values(now()-interval '1 hour') returning id into ticket_expired;
  insert into arcade_age.signup_tickets(expires_at) values(now()+interval '1 hour') returning id into ticket_valid;
  insert into public.arcade_runs(user_id,game_id,version,started_at,closed_at,close_reason,xp_eligible)
    values(owner_id,'coop','1',now()-interval '31 days',now()-interval '31 days','expired',false) returning id into old_unfinished;
  insert into public.arcade_runs(user_id,game_id,version,started_at,closed_at,close_reason,xp_eligible)
    values(owner_id,'coop','1',now()-interval '29 days',now()-interval '29 days','expired',false) returning id into recent_unfinished;
  insert into public.arcade_runs(user_id,game_id,version,started_at,finished_at,score,xp_eligible)
    values(owner_id,'coop','1',now()-interval '31 days',now()-interval '31 days'+interval '60 seconds',100,true) returning id into old_completed;
  perform arcade_operator.prune_retention();
  if exists(select 1 from arcade_age.signup_tickets where id=ticket_expired) or
     exists(select 1 from public.arcade_runs where id=old_unfinished) then
     raise exception 'Retention failed to delete expired fixture';
  end if;
  if not exists(select 1 from arcade_age.signup_tickets where id=ticket_valid) or
     not exists(select 1 from public.arcade_runs where id=recent_unfinished) or
     not exists(select 1 from public.arcade_runs where id=old_completed) then
     raise exception 'Retention deleted a protected fixture';
  end if;
  if (select count(*) from public.arcade_runs where finished_at is not null) <> before_completed+1 or
     (select count(*) from public.arcade_profiles) <> before_profiles then
     raise exception 'Completed records or profiles changed';
  end if;
  if has_function_privilege('anon','arcade_operator.prune_retention()','execute')
     or has_function_privilege('authenticated','arcade_operator.prune_retention()','execute')
     or has_function_privilege('service_role','arcade_operator.prune_retention()','execute') then
     raise exception 'Retention is publicly callable';
  end if;
end;
$test$;
rollback;
