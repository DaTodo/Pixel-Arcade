-- Pixel Arcade: initial, non-destructive migration for a new Supabase project.
-- Apply once in the Supabase SQL editor. All writes go through scoped RPCs.
begin;
create table public.arcade_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  created_at timestamptz not null default now()
);
create unique index arcade_profiles_username_ci on public.arcade_profiles(lower(username));
create table public.arcade_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.arcade_profiles(user_id) on delete cascade,
  game_id text not null check (game_id in ('star','survive','dungeon','sky','coop')),
  version text not null check (version = '1'),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  score integer check (score between 0 and 10000000),
  check ((finished_at is null) = (score is null))
);
create index arcade_runs_user_started on public.arcade_runs(user_id,started_at desc);
create index arcade_runs_board on public.arcade_runs(game_id,finished_at desc,score desc) where finished_at is not null;
alter table public.arcade_profiles enable row level security;
alter table public.arcade_runs enable row level security;
-- Direct Data API access is deliberately disabled, including from authenticated clients.
revoke all on public.arcade_profiles,public.arcade_runs from public,anon,authenticated;

create function public.arcade_set_profile(p_username text) returns text
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); name text := trim(p_username);
begin
  if u is null then raise exception 'Sign in first'; end if;
  if name is null or name !~ '^[A-Za-z0-9_]{3,20}$' then raise exception 'Use 3–20 letters, numbers or underscores'; end if;
  insert into public.arcade_profiles(user_id,username) values(u,name)
    on conflict(user_id) do update set username=excluded.username;
  return name;
exception when unique_violation then raise exception 'That username is taken';
end;$$;
create function public.arcade_my_profile() returns text
language sql stable security definer set search_path = '' as $$
  select p.username from public.arcade_profiles p where p.user_id=auth.uid();
$$;
create function public.arcade_begin_run(p_game_id text,p_version text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid:=auth.uid(); run uuid;
begin
  if u is null or not exists(select 1 from public.arcade_profiles p where p.user_id=u) then raise exception 'Create your player profile first'; end if;
  if p_game_id is null or p_game_id not in ('star','survive','dungeon','sky','coop') or p_version is distinct from '1' then raise exception 'Unsupported game version'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  if exists(select 1 from public.arcade_runs r where r.user_id=u and r.started_at > now()-interval '1 second') then raise exception 'Please wait a moment before starting another run'; end if;
  if (select count(*) from public.arcade_runs r where r.user_id=u and r.started_at > now()-interval '1 day') >= 1000 then raise exception 'Daily run limit reached'; end if;
  insert into public.arcade_runs(user_id,game_id,version) values(u,p_game_id,p_version) returning id into run;
  return run;
end;$$;
-- Basic plausibility checks only: this endpoint does not replay the game.
-- Scores must be presented as unverified community scores, not cheat-proof results.
create function public.arcade_finish_run(p_run_id uuid,p_score integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare u uuid:=auth.uid(); r public.arcade_runs%rowtype; elapsed double precision; ceiling double precision;
begin
  if u is null then raise exception 'Sign in first'; end if;
  select * into r from public.arcade_runs where id=p_run_id and user_id=u for update;
  if not found then raise exception 'Invalid run'; end if;
  if r.finished_at is not null then raise exception 'Run already submitted'; end if;
  elapsed:=extract(epoch from (now()-r.started_at));
  if elapsed<0 or elapsed>7200 then raise exception 'Run expired'; end if;
  ceiling:=case r.game_id when 'sky' then 12*elapsed+20 when 'coop' then 1500*elapsed+2000 else 2000*elapsed+1000 end;
  if p_score is null or p_score<0 or p_score>10000000 or p_score>ceiling then raise exception 'Score outside allowed range'; end if;
  update public.arcade_runs set score=p_score,finished_at=now() where id=r.id;
  return p_score;
end;$$;
create function public.arcade_personal_bests()
returns table(game_id text,score integer)
language sql stable security definer set search_path = '' as $$
  select r.game_id,max(r.score) from public.arcade_runs r
  where r.user_id=auth.uid() and r.finished_at is not null group by r.game_id;
$$;
create function public.arcade_leaderboard(p_game_id text,p_period text)
returns table(username text,score integer)
language sql stable security definer set search_path = '' as $$
  select p.username,max(r.score) from public.arcade_runs r
  join public.arcade_profiles p on p.user_id=r.user_id
  where p_game_id in ('star','survive','dungeon','sky','coop') and r.game_id=p_game_id and r.finished_at is not null
  and (p_period='all' or (p_period='week' and r.finished_at >= date_trunc('week',now() at time zone 'UTC') at time zone 'UTC')
       or (p_period='month' and r.finished_at >= date_trunc('month',now() at time zone 'UTC') at time zone 'UTC'))
  group by p.username order by max(r.score) desc,p.username asc limit 50;
$$;
-- Do not expose email addresses, auth IDs, or raw run records in leaderboard results.
revoke execute on function public.arcade_set_profile(text),public.arcade_my_profile(),public.arcade_begin_run(text,text),public.arcade_finish_run(uuid,integer),public.arcade_personal_bests(),public.arcade_leaderboard(text,text) from public,anon,authenticated;
grant execute on function public.arcade_set_profile(text),public.arcade_my_profile(),public.arcade_begin_run(text,text),public.arcade_finish_run(uuid,integer),public.arcade_personal_bests() to authenticated;
grant execute on function public.arcade_leaderboard(text,text) to anon,authenticated;
notify pgrst, 'reload schema';
commit;
