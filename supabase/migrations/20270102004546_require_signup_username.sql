-- Require a display name when someone registers and provision their leaderboard profile.
-- No existing users, profiles, or scores are modified.
create or replace function arcade_age.signup_username_status(p_name text)
returns text language sql stable security definer set search_path to ''
as $function$
  select case
    when p_name is null or trim(p_name) !~ '^[A-Za-z0-9_]{3,20}$' then 'invalid'
    when exists(select 1 from public.arcade_profiles p where lower(p.username)=lower(trim(p_name))) then 'taken'
    else 'available' end;
$function$;
revoke all on function arcade_age.signup_username_status(text) from public, anon, authenticated, service_role;
grant execute on function arcade_age.signup_username_status(text) to supabase_auth_admin;

create or replace function public.arcade_before_user_created(event jsonb)
returns jsonb language plpgsql set search_path to ''
as $function$
declare metadata jsonb := event->'user'->'user_metadata';
        username text := trim(metadata->>'arcade_username');
begin
  if jsonb_typeof(metadata->'arcade_username') is distinct from 'string'
    or username is null or username !~ '^[A-Za-z0-9_]{3,20}$' then
    return jsonb_build_object('error',jsonb_build_object('http_code',400,'message','Choose a username with 3–20 letters, numbers or underscores.'));
  end if;
  if not arcade_age.consume_ticket(metadata->>'arcade_age_ticket') then
    return jsonb_build_object('error',jsonb_build_object('http_code',403,'message','Please complete the account eligibility check on RetroPlayForge.'));
  end if;
  if arcade_age.signup_username_status(username)='taken' then
    return jsonb_build_object('error',jsonb_build_object('http_code',409,'message','That username is taken. Choose a different username.'));
  end if;
  return '{}'::jsonb;
end;
$function$;
-- Retain original hook permissions: auth server only, never browser roles.

create or replace function arcade_age.provision_signup_profile()
returns trigger language plpgsql security definer set search_path to ''
as $function$
declare username text := trim(new.raw_user_meta_data->>'arcade_username');
begin
  -- Metadata supplies a display name only. Never use it for authorization.
  -- The existing case-insensitive unique index is the final atomic race guard.
  if jsonb_typeof(new.raw_user_meta_data->'arcade_username') is distinct from 'string'
    or username is null or username !~ '^[A-Za-z0-9_]{3,20}$' then
    raise exception 'A valid username is required for new accounts' using errcode='22023';
  end if;
  insert into public.arcade_profiles(user_id,username) values(new.id,username);
  return new;
end;
$function$;
revoke all on function arcade_age.provision_signup_profile() from public, anon, authenticated, service_role;
create trigger arcade_provision_signup_profile
after insert on auth.users for each row execute function arcade_age.provision_signup_profile();

