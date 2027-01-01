-- Neutral signup screening: no birth dates in arcade tables.
create schema arcade_age;
revoke all on schema arcade_age from public, anon, authenticated, supabase_auth_admin;
grant usage on schema arcade_age to anon, supabase_auth_admin;
create table arcade_age.signup_tickets (
 id uuid primary key default gen_random_uuid(),
 expires_at timestamptz not null
);
alter table arcade_age.signup_tickets enable row level security;
revoke all on arcade_age.signup_tickets from public, anon, authenticated, supabase_auth_admin;
create index signup_tickets_expiration on arcade_age.signup_tickets(expires_at);
create function arcade_age.issue_ticket(p_birth_month integer,p_birth_year integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare today date := (now() at time zone 'UTC')::date; ticket uuid;
begin
 if p_birth_month is null or p_birth_year is null or p_birth_month not between 1 and 12
 or p_birth_year not between extract(year from today)::integer-130 and extract(year from today)::integer then
  return null;
 end if;
 -- Month-only screening cannot determine the birthday within the current month.
 if (extract(year from today)::integer-p_birth_year)*12+extract(month from today)::integer-p_birth_month <= 156 then
  return null;
 end if;
 delete from arcade_age.signup_tickets where expires_at<=now();
 insert into arcade_age.signup_tickets(expires_at) values(now()+interval '15 minutes') returning id into ticket;
 return ticket;
end; $$;
revoke all on function arcade_age.issue_ticket(integer,integer) from public, anon, authenticated, supabase_auth_admin;
grant execute on function arcade_age.issue_ticket(integer,integer) to anon;
create function public.arcade_signup_ticket(p_birth_month integer,p_birth_year integer)
returns uuid language sql security invoker set search_path='' as $$
 select arcade_age.issue_ticket(p_birth_month,p_birth_year);
$$;
revoke all on function public.arcade_signup_ticket(integer,integer) from public, anon, authenticated, supabase_auth_admin;
grant execute on function public.arcade_signup_ticket(integer,integer) to anon;
create function arcade_age.consume_ticket(p_ticket text)
returns boolean language plpgsql security definer set search_path='' as $$
declare consumed uuid;
begin
 if p_ticket is null or p_ticket !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
 delete from arcade_age.signup_tickets where id=p_ticket::uuid and expires_at>now() returning id into consumed;
 return consumed is not null;
end; $$;
revoke all on function arcade_age.consume_ticket(text) from public, anon, authenticated, supabase_auth_admin;
grant execute on function arcade_age.consume_ticket(text) to supabase_auth_admin;
create function public.arcade_before_user_created(event jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 if arcade_age.consume_ticket(event->'user'->'user_metadata'->>'arcade_age_ticket') then
  return '{}'::jsonb;
 end if;
 return jsonb_build_object('error',jsonb_build_object('http_code',403,'message','Please complete the account eligibility check on RetroPlayForge.'));
end; $$;
revoke all on function public.arcade_before_user_created(jsonb) from public, anon, authenticated, supabase_auth_admin;
grant execute on function public.arcade_before_user_created(jsonb) to supabase_auth_admin;
