-- Migration: Usage limits, completion integrity and moderation
-- 1. Solvers can no longer write completed_at themselves (it unlocks the reference solution).
-- 2. The 20-per-hour save limit and size limits hold for direct database writes, not only the web route.
-- 3. A daily AI judge allowance per user, shared by every server instance.
-- 4. Members can report public challenges; a site admin can hide them.
-- Admins are users whose auth.users.raw_app_meta_data has role = 'admin'. Users cannot edit that field.

-- 1. Completion integrity: only the server (service role) records a pass
revoke all on public.challenge_attempts from authenticated;
grant select on public.challenge_attempts to authenticated;
grant insert (challenge_id, solver_id) on public.challenge_attempts to authenticated;

-- 2. Save limits
alter table public.challenges add column if not exists hidden_at timestamptz;

alter table public.challenges
  add constraint challenges_text_size check (
    char_length(owner_name) <= 80
    and char_length(topic) <= 80
    and char_length(language) <= 60
    and char_length(challenge_type) <= 120
    and char_length(reason) <= 2000
    and char_length(learning_goal) <= 500
  ),
  add constraint challenges_content_shape check (
    jsonb_typeof(challenge) = 'object'
    and coalesce(jsonb_typeof(challenge -> 'task') = 'string', false)
    and coalesce(jsonb_typeof(challenge -> 'files') = 'array', false)
    and coalesce(jsonb_typeof(challenge -> 'tests') = 'array', false)
    and octet_length(challenge::text) <= 4000000
  );

alter table public.challenge_solutions
  add constraint challenge_solutions_size check (
    char_length(reference_solution) <= 300000
    and char_length(author_explanation) <= 8000
    and octet_length(source_urls::text) <= 100000
  );

create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = (select auth.uid()) and u.raw_app_meta_data ->> 'role' = 'admin'
  );
$$;

create or replace function public.guard_challenge_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  -- No signed-in user: service role, content tools, or agent_create_challenge (which has its own limit)
  if v_uid is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.created_at := now();
    new.hidden_at := null;
    perform pg_advisory_xact_lock(hashtext('challenge_create:' || v_uid::text));
    if (select count(*) from public.challenges c
        where c.owner_id = v_uid and c.created_at > now() - interval '1 hour') >= 20 then
      raise exception 'Hourly challenge limit reached' using errcode = 'P0001';
    end if;
    return new;
  end if;

  new.created_at := old.created_at;
  if new.hidden_at is distinct from old.hidden_at and not public.is_site_admin() then
    new.hidden_at := old.hidden_at;
  end if;
  return new;
end;
$$;

drop trigger if exists challenges_guard_write on public.challenges;
create trigger challenges_guard_write
  before insert or update on public.challenges
  for each row execute function public.guard_challenge_write();

-- 3. Daily judge allowance. Only the function writes, so a user cannot reset their own count.
create table if not exists public.judge_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  used integer not null default 0,
  primary key (user_id, day)
);
alter table public.judge_usage enable row level security;
revoke all on public.judge_usage from anon, authenticated;
grant all on public.judge_usage to service_role;

-- Returns true and counts one use, or false when the day's allowance (UTC) is spent.
create or replace function public.consume_judge_use(p_limit integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or p_limit is null or p_limit < 1 then
    return false;
  end if;
  insert into public.judge_usage as j (user_id, day, used)
  values (v_uid, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update set used = j.used + 1 where j.used < p_limit;
  return found;
end;
$$;

-- 4. Reports and hiding
drop policy if exists "Public challenge listing" on public.challenges;
create policy "Public challenge listing"
  on public.challenges for select to anon, authenticated
  using (visibility = 'public' and hidden_at is null);

create table if not exists public.challenge_reports (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('spam', 'offensive', 'incorrect', 'other')),
  details text not null default '' check (char_length(details) <= 500),
  created_at timestamptz not null default now(),
  unique (challenge_id, reporter_id)
);
create index if not exists idx_challenge_reports_reporter
  on public.challenge_reports (reporter_id, created_at desc);
alter table public.challenge_reports enable row level security;
revoke all on public.challenge_reports from anon, authenticated;
grant all on public.challenge_reports to service_role;

create or replace function public.report_challenge(p_challenge_id uuid, p_reason text, p_details text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return 'signed_out';
  end if;
  if not exists (
    select 1 from public.challenges c
    where c.id = p_challenge_id and c.visibility = 'public' and c.hidden_at is null and c.owner_id <> v_uid
  ) then
    return 'not_found';
  end if;
  perform pg_advisory_xact_lock(hashtext('challenge_report:' || v_uid::text));
  if (select count(*) from public.challenge_reports r
      where r.reporter_id = v_uid and r.created_at > now() - interval '1 day') >= 20 then
    return 'limit';
  end if;
  insert into public.challenge_reports (challenge_id, reporter_id, reason, details)
  values (p_challenge_id, v_uid, p_reason, coalesce(p_details, ''))
  on conflict (challenge_id, reporter_id) do nothing;
  return 'ok';
end;
$$;

create or replace function public.admin_list_reports()
returns table (
  challenge_id uuid,
  title text,
  owner_name text,
  hidden_at timestamptz,
  report_count bigint,
  last_reported_at timestamptz,
  reports jsonb
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_site_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  return query
  select c.id, c.title, c.owner_name, c.hidden_at, count(r.id), max(r.created_at),
         coalesce(
           jsonb_agg(jsonb_build_object('reason', r.reason, 'details', r.details) order by r.created_at desc)
             filter (where r.id is not null),
           '[]'::jsonb
         )
  from public.challenges c
  left join public.challenge_reports r on r.challenge_id = c.id
  where r.id is not null or c.hidden_at is not null
  group by c.id
  order by max(r.created_at) desc nulls last
  limit 200;
end;
$$;

-- hide / unhide set the flag and clear the reports; dismiss only clears the reports
create or replace function public.admin_resolve_reports(p_challenge_id uuid, p_action text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_site_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if p_action not in ('hide', 'unhide', 'dismiss') then
    raise exception 'Unknown action' using errcode = '22023';
  end if;
  if not exists (select 1 from public.challenges c where c.id = p_challenge_id) then
    return false;
  end if;
  if p_action <> 'dismiss' then
    update public.challenges
    set hidden_at = case when p_action = 'hide' then now() end
    where id = p_challenge_id;
  end if;
  delete from public.challenge_reports where challenge_id = p_challenge_id;
  return true;
end;
$$;

revoke all on function public.guard_challenge_write() from public, anon, authenticated;
revoke all on function public.is_site_admin() from public, anon;
revoke all on function public.consume_judge_use(integer) from public, anon;
revoke all on function public.report_challenge(uuid, text, text) from public, anon;
revoke all on function public.admin_list_reports() from public, anon;
revoke all on function public.admin_resolve_reports(uuid, text) from public, anon;
grant execute on function public.is_site_admin() to authenticated;
grant execute on function public.consume_judge_use(integer) to authenticated;
grant execute on function public.report_challenge(uuid, text, text) to authenticated;
grant execute on function public.admin_list_reports() to authenticated;
grant execute on function public.admin_resolve_reports(uuid, text) to authenticated;

notify pgrst, 'reload schema';
