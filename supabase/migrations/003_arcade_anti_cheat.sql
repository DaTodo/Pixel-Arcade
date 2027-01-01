-- RetroPlayForge: server-side anti-cheat v1 (run after 001 and 002).
-- Existing completed scores, XP and profiles are preserved. Unfinished ranked
-- runs are closed during the migration. RPC signatures remain compatible.
begin;

alter table public.arcade_runs
  add column closed_at timestamptz,
  add column close_reason text check (close_reason in ('superseded','expired','invalid_score','migration')),
  add column xp_eligible boolean not null default true,
  add column disqualified_at timestamptz;
alter table public.arcade_runs add constraint arcade_run_closed_state
  check ((closed_at is null) = (close_reason is null) and
         (closed_at is null or finished_at is null));
update public.arcade_runs set closed_at=clock_timestamp(),close_reason='migration'
  where finished_at is null;
create unique index arcade_one_open_run on public.arcade_runs(user_id)
  where finished_at is null and closed_at is null;
create index arcade_xp_recent on public.arcade_runs(user_id,finished_at desc)
  where finished_at is not null and score>0 and xp_eligible and disqualified_at is null;

-- Conservative upper bounds derived from current game mechanics, with slack
-- for old clients / network latency, plus exact score units where applicable.
-- These checks detect impossible submissions; they do NOT replay the game.
create function public.arcade_score_plausible(p_game text,p_score integer,p_elapsed double precision)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p_elapsed between 0 and 7200 and p_score between 0 and 10000000 and
    case p_game
      when 'star' then p_score%25=0 and p_score<=500+300*(p_elapsed+2)
      when 'survive' then p_score%10=0 and p_score<=120+60*(1+floor((p_elapsed+2)/greatest(0.15,0.8-(p_elapsed+2)*0.006)))
      when 'dungeon' then p_score%50=0 and p_score<=800+600*(p_elapsed+2)
      when 'sky' then p_score<=3*(1+floor((p_elapsed+2)/1.63))
      when 'coop' then p_score%100=0 and p_score<=1000+800*(p_elapsed+2)
      else false end, false);
$$;
revoke all on function public.arcade_score_plausible(text,integer,double precision) from public,anon,authenticated;

create or replace function public.arcade_begin_run(p_game_id text,p_version text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid:=auth.uid(); run uuid; stamp timestamptz;
begin
  if u is null or not exists(select 1 from public.arcade_profiles p where p.user_id=u) then
    raise exception 'Create your player profile first';
  end if;
  if p_game_id is null or p_game_id not in ('star','survive','dungeon','sky','coop') or p_version is distinct from '1' then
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
end;$$;

create or replace function public.arcade_finish_run(p_run_id uuid,p_score integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare u uuid:=auth.uid(); r public.arcade_runs%rowtype; stamp timestamptz;
  elapsed double precision; earns_xp boolean;
begin
  if u is null then raise exception 'Sign in first'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  select * into r from public.arcade_runs where id=p_run_id and user_id=u for update;
  if not found then raise exception 'Invalid run'; end if;
  if r.finished_at is not null or r.closed_at is not null then raise exception 'Run already closed'; end if;
  stamp:=clock_timestamp();
  elapsed:=extract(epoch from (stamp-r.started_at));
  if elapsed<0 or elapsed>7200 then
    update public.arcade_runs set closed_at=stamp,close_reason='expired' where id=r.id;
    return null;
  end if;
  if not public.arcade_score_plausible(r.game_id,p_score,elapsed) then
    -- Return NULL instead of raising: the rejection and closure must commit,
    -- so the same ticket cannot be retried with a different score.
    update public.arcade_runs set closed_at=stamp,close_reason='invalid_score' where id=r.id;
    return null;
  end if;
  -- Legitimate short games still count for high scores, but cannot be used
  -- to rapidly farm player progression. Preserve all pre-migration XP.
  earns_xp:=p_score>0 and elapsed>=10 and
    (select count(*) from public.arcade_runs x where x.user_id=u
      and x.finished_at>stamp-interval '1 day' and x.score>0
      and x.xp_eligible and x.disqualified_at is null)<100;
  update public.arcade_runs set score=p_score,finished_at=stamp,xp_eligible=earns_xp where id=r.id;
  return p_score;
end;$$;

create or replace function public.arcade_personal_bests()
returns table(game_id text,score integer)
language sql stable security definer set search_path = '' as $$
  select r.game_id,max(r.score) from public.arcade_runs r
  where r.user_id=auth.uid() and r.finished_at is not null and r.disqualified_at is null group by r.game_id;
$$;
create or replace function public.arcade_leaderboard(p_game_id text,p_period text)
returns table(username text,score integer)
language sql stable security definer set search_path = '' as $$
  select p.username,max(r.score) from public.arcade_runs r
  join public.arcade_profiles p on p.user_id=r.user_id
  where p_game_id in ('star','survive','dungeon','sky','coop') and r.game_id=p_game_id
    and r.finished_at is not null and r.disqualified_at is null
    and (p_period='all' or (p_period='week' and r.finished_at>=date_trunc('week',now() at time zone 'UTC') at time zone 'UTC')
      or (p_period='month' and r.finished_at>=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC'))
  group by p.username order by max(r.score) desc,p.username asc limit 50;
$$;
create or replace function public.arcade_my_progress() returns jsonb
language sql stable security definer set search_path = '' as $$
  with stats as (
    select count(*) filter (where xp_eligible) as xp_plays,
      count(*) as plays, count(distinct game_id) as games
    from public.arcade_runs
    where user_id=auth.uid() and finished_at is not null and score>0 and disqualified_at is null
  )
  select jsonb_build_object(
    'avatar',p.avatar,'xp',s.xp_plays*25,'level',1+(s.xp_plays*25)/100,
    'achievements',to_jsonb(array_remove(array[
      case when s.plays>=1 then 'first_run' end,
      case when s.xp_plays>=10 then 'ten_runs' end,
      case when s.xp_plays>=25 then 'twenty_five_runs' end,
      case when s.games>=3 then 'explorer' end,
      case when s.games>=5 then 'all_games' end,
      case when s.xp_plays>=36 then 'level_ten' end
    ]::text[],null))
  ) from public.arcade_profiles p cross join stats s where p.user_id=auth.uid();
$$;

alter table public.arcade_runs enable row level security;
revoke all on public.arcade_runs from public,anon,authenticated;
revoke execute on function public.arcade_begin_run(text,text),public.arcade_finish_run(uuid,integer),
  public.arcade_personal_bests(),public.arcade_my_progress(),public.arcade_leaderboard(text,text)
  from public,anon,authenticated;
grant execute on function public.arcade_begin_run(text,text),public.arcade_finish_run(uuid,integer),
  public.arcade_personal_bests(),public.arcade_my_progress() to authenticated;
grant execute on function public.arcade_leaderboard(text,text) to anon,authenticated;

notify pgrst,'reload schema';
commit;
