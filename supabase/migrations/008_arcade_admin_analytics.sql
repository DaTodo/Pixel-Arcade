-- Admin-only aggregate analytics; no new data collection.
begin;
create function arcade_operator.analytics(p_days integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare first_day date; today date := (now() at time zone 'UTC')::date;
begin
 if not arcade_operator.allowed() then raise exception 'Administrator access required' using errcode='42501'; end if;
 if p_days is null or p_days not in (7,30,90) then raise exception 'Choose 7, 30 or 90 days' using errcode='22023'; end if;
 first_day := today - (p_days-1);
 return (
 with accepted as (
  select r.game_id,r.user_id,r.finished_at, greatest(0,extract(epoch from (r.finished_at-r.started_at))) seconds
  from public.arcade_runs r
  where r.finished_at >= (first_day::timestamp at time zone 'UTC')
    and r.finished_at <= now() and r.disqualified_at is null
 ), daily_runs as (
  select (finished_at at time zone 'UTC')::date as activity_date, count(*) completed, count(distinct user_id) players from accepted group by 1
 ), daily_new as (
  select (created_at at time zone 'UTC')::date as activity_date,count(*) registrations
  from auth.users where created_at >= (first_day::timestamp at time zone 'UTC') and created_at <= now() group by 1
 ), days as (
  select first_day + n as activity_date from pg_catalog.generate_series(0,p_days-1) as n
 ), games as (
  select game_id,count(*) completed,count(distinct user_id) players,round(avg(seconds)) avg_seconds from accepted group by game_id
 )
 select jsonb_build_object(
  'days',p_days,'start_date',first_day,'end_date',today,
  'completed',(select count(*) from accepted),
  'players',(select count(distinct user_id) from accepted),
  'registrations',(select coalesce(sum(registrations),0) from daily_new),
  'avg_seconds',(select round(avg(seconds)) from accepted),
  'returning_players',(select count(*) from (select user_id from accepted group by user_id having count(distinct (finished_at at time zone 'UTC')::date)>1) p),
  'daily',(select coalesce(jsonb_agg(jsonb_build_object('date',d.activity_date,'completed',coalesce(r.completed,0),'players',coalesce(r.players,0),'registrations',coalesce(n.registrations,0)) order by d.activity_date),'[]'::jsonb) from days d left join daily_runs r on r.activity_date=d.activity_date left join daily_new n on n.activity_date=d.activity_date),
  'games',(select coalesce(jsonb_agg(to_jsonb(g) order by g.completed desc,g.game_id),'[]'::jsonb) from games g)
 )
 );
end;$$;
create function public.arcade_admin_analytics(p_days integer) returns jsonb
language sql stable security invoker set search_path='' as $$ select arcade_operator.analytics(p_days); $$;
revoke execute on function arcade_operator.analytics(integer),public.arcade_admin_analytics(integer) from public,anon,authenticated;
grant execute on function arcade_operator.analytics(integer),public.arcade_admin_analytics(integer) to authenticated;
notify pgrst,'reload schema';
commit;
