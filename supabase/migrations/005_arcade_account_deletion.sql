-- RetroPlayForge self-service account deletion authorization.
-- Run after 004. Deletion itself uses the Auth Admin API in an Edge Function.
begin;
create function arcade_operator.self_delete_allowed() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(
  select 1 from auth.users u join auth.sessions s on s.user_id=u.id
  where u.id=auth.uid() and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until<=now())
    and s.id=case when coalesce(auth.jwt()->>'session_id','') ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then (auth.jwt()->>'session_id')::uuid else null end
    and (s.not_after is null or s.not_after>now())
    and s.created_at>=now()-interval '5 minutes'
    and not exists(select 1 from arcade_operator.admins a where a.user_id=u.id)
    and exists(
      select 1 from jsonb_array_elements(case when jsonb_typeof(auth.jwt()->'amr')='array' then auth.jwt()->'amr' else '[]'::jsonb end) amr
      where amr->>'method'='password'
        and case when jsonb_typeof(amr->'timestamp')='number'
          then (amr->>'timestamp')::numeric between extract(epoch from now()-interval '5 minutes') and extract(epoch from now()+interval '30 seconds')
          else false end
    )
 );
$$;
create function public.arcade_self_delete_allowed() returns boolean language sql stable security invoker set search_path='' as $$ select arcade_operator.self_delete_allowed(); $$;
revoke execute on function arcade_operator.self_delete_allowed(),public.arcade_self_delete_allowed() from public,anon,authenticated;
grant execute on function arcade_operator.self_delete_allowed(),public.arcade_self_delete_allowed() to authenticated;
notify pgrst,'reload schema';
commit;
