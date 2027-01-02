-- Official Marsh Hunter ranked support. Existing run data, RLS and RPC grants stay intact.

alter table public.arcade_runs drop constraint arcade_runs_game_id_check, add constraint arcade_runs_game_id_check check (game_id in ('star','survive','dungeon','sky','coop','marsh'));

CREATE OR REPLACE FUNCTION public.arcade_begin_run(p_game_id text, p_version text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); run uuid; stamp timestamptz;
begin
  if u is null or not exists(select 1 from public.arcade_profiles p where p.user_id=u) then
    raise exception 'Create your player profile first';
  end if;
  if p_game_id is null or p_game_id not in ('star','survive','dungeon','sky','coop','marsh') or p_version is distinct from '1' then
    raise exception 'Unsupported game version';
  end if;
  -- Serialize every ranked start and finish for the same account.
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  stamp:=clock_timestamp();
  if exists(select 1 from public.arcade_runs r where r.user_id=u and r.started_at > stamp-interval '1 second') then
    raise exception 'Please wait a moment before starting another ranked run';
  end if;
  if (select count(*) from public.arcade_runs r where r.user_id=u and r.started_at > stamp-interval '1 minute')>=30 then
    raise exception 'Ranked start limit reached. Try again in a minute';
  end if;
  if (select count(*) from public.arcade_runs r where r.user_id=u and r.started_at > stamp-interval '1 day')>=500 then
    raise exception 'Daily ranked start limit reached';
  end if;
  update public.arcade_runs set closed_at=stamp,close_reason='superseded'
    where user_id=u and finished_at is null and closed_at is null;
  insert into public.arcade_runs(user_id,game_id,version,started_at,xp_eligible)
    values(u,p_game_id,p_version,stamp,false) returning id into run;
  return run;
end;$function$;

CREATE OR REPLACE FUNCTION public.arcade_leaderboard(p_game_id text, p_period text)
 RETURNS TABLE(username text, score integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p.username,max(r.score) from public.arcade_runs r
  join public.arcade_profiles p on p.user_id=r.user_id
  where p_game_id in ('star','survive','dungeon','sky','coop','marsh') and r.game_id=p_game_id
    and r.finished_at is not null and r.disqualified_at is null
    and (p_period='all' or (p_period='week' and r.finished_at>=date_trunc('week',now() at time zone 'UTC') at time zone 'UTC')
      or (p_period='month' and r.finished_at>=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC'))
  group by p.username order by max(r.score) desc,p.username asc limit 50;
$function$;

CREATE OR REPLACE FUNCTION public.arcade_score_plausible(p_game text, p_score integer, p_elapsed double precision)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select coalesce(p_elapsed between 0 and 7200 and p_score between 0 and 10000000 and
    case p_game
      when 'star' then p_score%25=0 and p_score<=500+300*(p_elapsed+2)
      when 'survive' then p_score%10=0 and p_score<=120+60*(1+floor((p_elapsed+2)/greatest(0.15,0.8-(p_elapsed+2)*0.006)))
      when 'dungeon' then p_score%50=0 and p_score<=800+600*(p_elapsed+2)
      when 'sky' then p_score<=3*(1+floor((p_elapsed+2)/1.63))
      when 'coop' then p_score%100=0 and p_score<=1000+800*(p_elapsed+2)
      -- Duck count, not points. At most five hits per flock; successive shots
      -- take 0.30s and each completed flock has a 1.35s transition.
      when 'marsh' then 0.30 * greatest(0,p_score-ceil(p_score/5.0))
        + 1.35 * greatest(0,ceil(p_score/5.0)-1) <= p_elapsed+2
      else false end, false);
$function$;

CREATE OR REPLACE FUNCTION arcade_operator.runs(p_filter text, p_game text, p_page integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare page_no integer:=greatest(0,least(10000,coalesce(p_page,0)));
begin
 if not arcade_operator.allowed() then raise exception 'Administrator access required' using errcode='42501'; end if;
 if p_filter is null or p_filter not in ('all','accepted','rejected','disqualified') then raise exception 'Unknown filter'; end if;
 if p_game is null or p_game not in ('all','star','survive','dungeon','sky','coop','marsh') then raise exception 'Unknown game'; end if;
 return (select coalesce(jsonb_agg(to_jsonb(q) order by q.event_at desc,q.id),'[]'::jsonb) from (
  select r.id,p.username,r.game_id,r.score,r.disqualified_at,r.close_reason,
    extract(epoch from (coalesce(r.finished_at,r.closed_at)-r.started_at))::integer duration,
    coalesce(r.finished_at,r.closed_at) event_at,
    case when r.disqualified_at is not null then 'disqualified' when r.finished_at is not null then 'accepted' else 'rejected' end status,
    (select a.reason from arcade_operator.moderation_audit a where a.run_id=r.id order by a.created_at desc,a.id desc limit 1) moderation_reason
  from public.arcade_runs r join public.arcade_profiles p on p.user_id=r.user_id
  where (r.finished_at is not null or r.close_reason='invalid_score')
    and (p_game='all' or r.game_id=p_game)
    and (p_filter='all' or (p_filter='accepted' and r.finished_at is not null and r.disqualified_at is null)
      or (p_filter='rejected' and r.close_reason='invalid_score')
      or (p_filter='disqualified' and r.disqualified_at is not null))
  order by coalesce(r.finished_at,r.closed_at) desc,r.id limit 51 offset page_no*50
 ) q);
end;$function$;

