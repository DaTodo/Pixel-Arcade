-- RetroPlayForge: private operator dashboard, following 003.
-- No admin accounts are seeded here. Project owner must grant one separately.
begin;
create schema arcade_operator;
revoke all on schema arcade_operator from public,anon,authenticated;
grant usage on schema arcade_operator to authenticated;

create table arcade_operator.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now()
);
create table arcade_operator.moderation_audit (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  run_id uuid not null references public.arcade_runs(id) on delete cascade,
  action text not null check(action in ('disqualify','restore')),
  reason text not null check(char_length(reason) between 3 and 240),
  created_at timestamptz not null default now()
);
create index arcade_moderation_run_recent on arcade_operator.moderation_audit(run_id,created_at desc);
alter table arcade_operator.admins enable row level security;
alter table arcade_operator.moderation_audit enable row level security;
revoke all on all tables in schema arcade_operator from public,anon,authenticated;
revoke all on all sequences in schema arcade_operator from public,anon,authenticated;

-- Check the server-maintained admin UUID and current Auth session on every
-- privileged call. A display name or client-side flag is never authorization.
create function arcade_operator.allowed() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(
  select 1 from arcade_operator.admins a
  join auth.sessions s on s.user_id=a.user_id
  join auth.users u on u.id=a.user_id
  where a.user_id=auth.uid() and s.id=case when coalesce(auth.jwt()->>'session_id','') ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then (auth.jwt()->>'session_id')::uuid else null end
    and (s.not_after is null or s.not_after>now())
    and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until<=now())
 );
$$;

create function arcade_operator.overview() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not arcade_operator.allowed() then raise exception 'Administrator access required' using errcode='42501'; end if;
 return jsonb_build_object(
  'accounts',(select count(*) from auth.users),
  'profiles',(select count(*) from public.arcade_profiles),
  'completed',(select count(*) from public.arcade_runs where finished_at is not null and disqualified_at is null),
  'players_today',(select count(distinct user_id) from public.arcade_runs where started_at>=now()-interval '24 hours'),
  'rejected',(select count(*) from public.arcade_runs where close_reason='invalid_score'),
  'disqualified',(select count(*) from public.arcade_runs where disqualified_at is not null),
  'games',(select coalesce(jsonb_agg(to_jsonb(g) order by g.game_id),'[]'::jsonb) from (
   select game_id,count(*) filter(where finished_at is not null and disqualified_at is null) completed,
    count(*) filter(where close_reason='invalid_score') rejected,
    max(score) filter(where finished_at is not null and disqualified_at is null) best
   from public.arcade_runs group by game_id
  ) g)
 );
end;$$;

create function arcade_operator.players(p_search text,p_page integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare search_text text:=lower(trim(coalesce(p_search,''))); page_no integer:=greatest(0,least(10000,coalesce(p_page,0)));
begin
 if not arcade_operator.allowed() then raise exception 'Administrator access required' using errcode='42501'; end if;
 if char_length(search_text)>50 then raise exception 'Search is too long'; end if;
 return (select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc,q.username),'[]'::jsonb) from (
  select p.username,p.avatar,p.created_at,
   (select count(*) from public.arcade_runs r where r.user_id=p.user_id and r.finished_at is not null and r.disqualified_at is null) completed,
   (select count(*)*25 from public.arcade_runs r where r.user_id=p.user_id and r.finished_at is not null and r.score>0 and r.xp_eligible and r.disqualified_at is null) xp
  from public.arcade_profiles p
  where search_text='' or strpos(lower(p.username),search_text)>0
  order by p.created_at desc,p.username limit 51 offset page_no*50
 ) q);
end;$$;

create function arcade_operator.runs(p_filter text,p_game text,p_page integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare page_no integer:=greatest(0,least(10000,coalesce(p_page,0)));
begin
 if not arcade_operator.allowed() then raise exception 'Administrator access required' using errcode='42501'; end if;
 if p_filter is null or p_filter not in ('all','accepted','rejected','disqualified') then raise exception 'Unknown filter'; end if;
 if p_game is null or p_game not in ('all','star','survive','dungeon','sky','coop') then raise exception 'Unknown game'; end if;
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
end;$$;

create function arcade_operator.moderate(p_run uuid,p_disqualify boolean,p_reason text) returns boolean
language plpgsql security definer set search_path='' as $$
declare r public.arcade_runs%rowtype; reason_text text:=trim(coalesce(p_reason,''));
begin
 if not arcade_operator.allowed() then raise exception 'Administrator access required' using errcode='42501'; end if;
 if p_disqualify is null or char_length(reason_text) not between 3 and 240 then raise exception 'Enter a moderation reason (3–240 characters)'; end if;
 select * into r from public.arcade_runs where id=p_run and finished_at is not null for update;
 if not found then raise exception 'Completed run not found'; end if;
 if (r.disqualified_at is not null)=p_disqualify then return false; end if;
 update public.arcade_runs set disqualified_at=case when p_disqualify then clock_timestamp() else null end where id=r.id;
 insert into arcade_operator.moderation_audit(actor_id,run_id,action,reason)
 values(auth.uid(),r.id,case when p_disqualify then 'disqualify' else 'restore' end,reason_text);
 return true;
end;$$;

-- Expose invoker-only wrappers. Privileged logic is in a non-API schema.
create function public.arcade_is_admin() returns boolean language sql stable security invoker set search_path='' as $$ select arcade_operator.allowed(); $$;
create function public.arcade_admin_overview() returns jsonb language sql stable security invoker set search_path='' as $$ select arcade_operator.overview(); $$;
create function public.arcade_admin_players(p_search text,p_page integer) returns jsonb language sql stable security invoker set search_path='' as $$ select arcade_operator.players(p_search,p_page); $$;
create function public.arcade_admin_runs(p_filter text,p_game text,p_page integer) returns jsonb language sql stable security invoker set search_path='' as $$ select arcade_operator.runs(p_filter,p_game,p_page); $$;
create function public.arcade_admin_moderate(p_run uuid,p_disqualify boolean,p_reason text) returns boolean language sql security invoker set search_path='' as $$ select arcade_operator.moderate(p_run,p_disqualify,p_reason); $$;
revoke execute on all functions in schema arcade_operator from public,anon,authenticated;
grant execute on all functions in schema arcade_operator to authenticated;
revoke execute on function public.arcade_is_admin(),public.arcade_admin_overview(),public.arcade_admin_players(text,integer),public.arcade_admin_runs(text,text,integer),public.arcade_admin_moderate(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.arcade_is_admin(),public.arcade_admin_overview(),public.arcade_admin_players(text,integer),public.arcade_admin_runs(text,text,integer),public.arcade_admin_moderate(uuid,boolean,text) to authenticated;
notify pgrst,'reload schema';
commit;
