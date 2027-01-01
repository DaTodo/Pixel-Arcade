-- Pixel Arcade: add optional avatar and server-derived player progression.
-- Run after 001. Existing profiles and scores are preserved.
begin;
alter table public.arcade_profiles add column if not exists avatar text not null default 'pilot'
  check (avatar in ('pilot','robot','knight','chicken','fox','star'));

create or replace function public.arcade_set_avatar(p_avatar text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if p_avatar is null or p_avatar not in ('pilot','robot','knight','chicken','fox','star') then
    raise exception 'Choose a preset avatar';
  end if;
  update public.arcade_profiles set avatar=p_avatar where user_id=auth.uid();
  if not found then raise exception 'Create your player profile first'; end if;
  return p_avatar;
end;$$;

-- 25 XP per positive-score completed run; every 100 XP adds one level.
-- These totals are calculated from saved runs, including existing records.
create or replace function public.arcade_my_progress() returns jsonb
language sql stable security definer set search_path = '' as $$
  with stats as (
    select count(*) as plays, count(distinct game_id) as games
    from public.arcade_runs
    where user_id=auth.uid() and finished_at is not null and score>0
  )
  select jsonb_build_object(
    'avatar', p.avatar, 'xp', s.plays*25, 'level', 1+(s.plays*25)/100,
    'achievements', to_jsonb(array_remove(array[
      case when s.plays>=1 then 'first_run' end,
      case when s.plays>=10 then 'ten_runs' end,
      case when s.plays>=25 then 'twenty_five_runs' end,
      case when s.games>=3 then 'explorer' end,
      case when s.games>=5 then 'all_games' end,
      case when s.plays>=36 then 'level_ten' end
    ]::text[], null))
  )
  from public.arcade_profiles p cross join stats s where p.user_id=auth.uid();
$$;

revoke execute on function public.arcade_set_avatar(text),public.arcade_my_progress() from public,anon,authenticated;
grant execute on function public.arcade_set_avatar(text),public.arcade_my_progress() to authenticated;
notify pgrst, 'reload schema';
commit;
