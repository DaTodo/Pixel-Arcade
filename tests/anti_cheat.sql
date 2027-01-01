-- Regression checks for a DISPOSABLE Supabase database after migrations 001–003.
-- Run as postgres; all fixture changes are rolled back. Never use production.
begin;
do $$
declare
  u uuid:='4720eedd-1299-4aea-a282-810b4007cb50';
  other_uid uuid:='4720eedd-1299-4aea-a282-810b4007cb51';
  old_run uuid; r uuid; result integer;
begin
  if not public.arcade_score_plausible('sky',15,10) or public.arcade_score_plausible('sky',100,1) then raise exception 'Sky ceiling'; end if;
  if public.arcade_score_plausible('star',101,60) or public.arcade_score_plausible('coop',99,60)
    or public.arcade_score_plausible('survive',51,60) or public.arcade_score_plausible('dungeon',51,60) then raise exception 'Score units'; end if;
  if public.arcade_score_plausible('sky',null,60) or public.arcade_score_plausible('sky',1,-1)
    or public.arcade_score_plausible('unknown',0,60) then raise exception 'Input validation'; end if;
  if has_function_privilege('anon','public.arcade_finish_run(uuid,integer)','execute') or
     has_table_privilege('authenticated','public.arcade_runs','insert') then raise exception 'Public score writes'; end if;
  insert into auth.users(id) values (u),(other_uid);
  insert into public.arcade_profiles(user_id,username) values (u,'AC_TestPlayer'),(other_uid,'AC_TestOther');
  perform set_config('request.jwt.claim.sub',u::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',u::text,'role','authenticated')::text,true);
  old_run:=public.arcade_begin_run('sky','1');
  update public.arcade_runs set started_at=clock_timestamp()-interval '20 seconds' where id=old_run;
  r:=public.arcade_begin_run('coop','1');
  if not exists(select 1 from public.arcade_runs where id=old_run and close_reason='superseded') then raise exception 'Ticket not superseded'; end if;
  begin perform public.arcade_finish_run(old_run,0); raise exception 'Superseded ticket accepted';
    exception when others then if sqlerrm<>'Run already closed' then raise; end if; end;
  perform set_config('request.jwt.claim.sub',other_uid::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',other_uid::text,'role','authenticated')::text,true);
  begin perform public.arcade_finish_run(r,100); raise exception 'Foreign ticket accepted';
    exception when others then if sqlerrm<>'Invalid run' then raise; end if; end;
  perform set_config('request.jwt.claim.sub',u::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',u::text,'role','authenticated')::text,true);
  result:=public.arcade_finish_run(r,123);
  if result is not null or not exists(select 1 from public.arcade_runs where id=r and close_reason='invalid_score') then raise exception 'Invalid score not closed'; end if;
  begin perform public.arcade_finish_run(r,100); raise exception 'Rejected ticket accepted';
    exception when others then if sqlerrm<>'Run already closed' then raise; end if; end;
  update public.arcade_runs set started_at=clock_timestamp()-interval '2 seconds' where id=r;
  r:=public.arcade_begin_run('sky','1');
  if public.arcade_finish_run(r,3) is distinct from 3 then raise exception 'Valid short score'; end if;
  if (public.arcade_my_progress()->>'xp')::integer<>0 then raise exception 'Short run earned XP'; end if;
  update public.arcade_runs set started_at=clock_timestamp()-interval '2 seconds' where id=r;
  r:=public.arcade_begin_run('coop','1');
  update public.arcade_runs set started_at=clock_timestamp()-interval '30 seconds' where id=r;
  if public.arcade_finish_run(r,2100) is distinct from 2100 then raise exception 'Valid score rejected'; end if;
  if (public.arcade_my_progress()->>'xp')::integer<>25 then raise exception 'Valid XP missing'; end if;
  begin perform public.arcade_finish_run(r,2100); raise exception 'Duplicate score accepted';
    exception when others then if sqlerrm<>'Run already closed' then raise; end if; end;
  update public.arcade_runs set disqualified_at=clock_timestamp() where id=r;
  if exists(select 1 from public.arcade_personal_bests() where game_id='coop') or
    exists(select 1 from public.arcade_leaderboard('coop','all') where username='AC_TestPlayer') or
    (public.arcade_my_progress()->>'xp')::integer<>0 then raise exception 'Disqualified run still counted'; end if;
end;$$;
rollback;
