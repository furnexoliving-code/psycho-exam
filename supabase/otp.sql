-- ---------------------------------------------------------------------------
-- One-time codes by SMS (run once in the Supabase SQL editor)
--
-- A six-digit code is sent to a mobile number in two places only: when a
-- student makes an account, and when a student has forgotten the password.
-- Signing in stays the mobile number and the password; no code is sent.
--
-- The code itself is never kept: only a keyed hash of it, which the
-- server makes with a secret this database does not hold. Nobody reads
-- this table from a browser: row level security is on, with no policy.
--
-- Every code costs money to send, so the limits are counted here, in one
-- place, under a lock on the number: two requests at once cannot both
-- slip under a limit.
--
-- Safe to run again: nothing here drops a table or a row.
-- ---------------------------------------------------------------------------

create table if not exists public.phone_otps (
  id          uuid primary key default gen_random_uuid(),
  phone       text not null,
  purpose     text not null check (purpose in ('signup', 'reset')),
  code_hash   text not null,
  expires_at  timestamptz not null,
  /* Wrong codes typed against this one. */
  tries       integer not null default 0,
  used_at     timestamptz,
  ip          text not null default '',
  created_at  timestamptz not null default now()
);
create index if not exists phone_otps_phone_idx on public.phone_otps (phone, created_at desc);
create index if not exists phone_otps_ip_idx on public.phone_otps (ip, created_at desc);
create index if not exists phone_otps_at_idx on public.phone_otps (created_at);

alter table public.phone_otps enable row level security;
revoke all on public.phone_otps from anon, authenticated;

-- Keeps a new code for a number, if the limits allow one. Returns:
--   ok     kept; the server may send it
--   wait   one was sent to this number under a minute ago
--   phone  this number has had its share for the hour or the day
--   ip     this connection has asked for too many in the hour
--   cap    the whole portal has reached its codes for the day
create or replace function public.otp_issue(
  p_phone text, p_purpose text, p_hash text, p_ip text, p_ttl_sec integer,
  p_phone_hour integer, p_phone_day integer, p_ip_hour integer, p_day_cap integer
)
returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext('otp:' || p_phone));

  if exists (select 1 from public.phone_otps o where o.phone = p_phone and o.created_at > now() - interval '60 seconds') then
    return 'wait';
  end if;
  if (select count(*) from public.phone_otps o where o.phone = p_phone and o.created_at > now() - interval '1 hour') >= p_phone_hour
     or (select count(*) from public.phone_otps o where o.phone = p_phone and o.created_at > now() - interval '1 day') >= p_phone_day then
    return 'phone';
  end if;
  if p_ip <> '' and (select count(*) from public.phone_otps o where o.ip = p_ip and o.created_at > now() - interval '1 hour') >= p_ip_hour then
    return 'ip';
  end if;
  if (select count(*) from public.phone_otps o where o.created_at > now() - interval '1 day') >= p_day_cap then
    return 'cap';
  end if;

  /* Old rows go as new ones come; a week is kept for looking into a complaint. */
  delete from public.phone_otps o where o.created_at < now() - interval '7 days';

  insert into public.phone_otps (phone, purpose, code_hash, expires_at, ip)
  values (p_phone, p_purpose, p_hash, now() + make_interval(secs => p_ttl_sec), coalesce(p_ip, ''));
  return 'ok';
end;
$$;

-- Checks a typed code against the newest code sent to the number for the
-- purpose. A code is good once. Returns:
--   ok      right; the code is now spent
--   wrong   not the code; one try gone
--   locked  too many wrong codes against this one: a new code is needed
--   none    no code waiting (never sent, already used, or out of time)
create or replace function public.otp_check(p_phone text, p_purpose text, p_hash text, p_max_tries integer)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.phone_otps%rowtype;
begin
  select * into o from public.phone_otps x
   where x.phone = p_phone and x.purpose = p_purpose
   order by x.created_at desc
   limit 1
   for update;
  if not found or o.used_at is not null or o.expires_at < now() then
    return 'none';
  end if;
  if o.tries >= p_max_tries then
    return 'locked';
  end if;
  if o.code_hash = p_hash then
    update public.phone_otps set used_at = now() where id = o.id;
    return 'ok';
  end if;
  update public.phone_otps set tries = tries + 1 where id = o.id;
  return case when o.tries + 1 >= p_max_tries then 'locked' else 'wrong' end;
end;
$$;

/* The server alone calls these. */
revoke all on function public.otp_issue(text, text, text, text, integer, integer, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.otp_check(text, text, text, integer) from public, anon, authenticated;
grant execute on function public.otp_issue(text, text, text, text, integer, integer, integer, integer, integer) to service_role;
grant execute on function public.otp_check(text, text, text, integer) to service_role;
grant select, insert, update, delete on public.phone_otps to service_role;
