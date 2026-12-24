-- Migration: Admin dashboard
-- 1. Visits, practice events and an admin action log. Only the server (service role) writes the first two.
-- 2. Admin functions. Each one checks is_site_admin() and answers 42501 to everyone else.
--    A challenge that is not public never gives its title or content to an admin.
-- 3. Banned users: their agent keys stop working and they cannot save challenges.

-- 1. Tables
create table if not exists public.site_visits (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete cascade,
  guest_key text check (char_length(guest_key) <= 64),
  saw_landing boolean not null default false,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  check ((user_id is null) <> (guest_key is null))
);
create index if not exists idx_site_visits_started on public.site_visits (started_at);
create index if not exists idx_site_visits_user on public.site_visits (user_id, last_seen_at desc) where user_id is not null;
create index if not exists idx_site_visits_guest on public.site_visits (guest_key, last_seen_at desc) where guest_key is not null;

create table if not exists public.practice_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null check (source in ('library', 'builtin', 'pasted')),
  challenge_id uuid references public.challenges(id) on delete set null,
  builtin_id text check (char_length(builtin_id) <= 120),
  language text not null default '' check (char_length(language) <= 60),
  event text not null check (event in ('open', 'pass', 'fail', 'giveup')),
  created_at timestamptz not null default now()
);
create index if not exists idx_practice_events_created on public.practice_events (created_at);
create index if not exists idx_practice_events_user on public.practice_events (user_id, created_at desc);
create index if not exists idx_practice_events_challenge on public.practice_events (challenge_id) where challenge_id is not null;

create table if not exists public.admin_actions (
  id bigint generated always as identity primary key,
  admin_id uuid references auth.users(id) on delete set null,
  admin_email text not null default '',
  action text not null check (action in (
    'edit_challenge', 'hide_challenge', 'unhide_challenge', 'delete_challenge', 'dismiss_reports',
    'ban_user', 'unban_user', 'delete_user'
  )),
  target_id text not null,
  target_label text not null default '',
  created_at timestamptz not null default now()
);

alter table public.site_visits enable row level security;
alter table public.practice_events enable row level security;
alter table public.admin_actions enable row level security;
revoke all on public.site_visits, public.practice_events, public.admin_actions from anon, authenticated;
grant all on public.site_visits, public.practice_events, public.admin_actions to service_role;

-- Practice from before this migration. Old give-ups were saved as FAIL, so they stay 'fail'.
insert into public.practice_events (user_id, source, challenge_id, builtin_id, language, event, created_at)
select old.* from (
  select a.solver_id, 'library', a.challenge_id, null::text, c.language, 'open', a.started_at
  from public.challenge_attempts a join public.challenges c on c.id = a.challenge_id
  union all
  select a.solver_id, 'library', a.challenge_id, null, c.language, 'pass', a.completed_at
  from public.challenge_attempts a join public.challenges c on c.id = a.challenge_id
  where a.completed_at is not null
  union all
  select h.user_id,
         case when h.challenge_id is not null then 'library' when h.builtin_id is not null then 'builtin' else 'pasted' end,
         h.challenge_id, h.builtin_id, h.language,
         case h.verdict when 'PASS' then 'pass' else 'fail' end,
         least(h.completed_at, now())
  from public.practice_history h
) old
where not exists (select 1 from public.practice_events);

-- A visit continues while the same person was seen in the last 30 minutes.
create or replace function public.record_visit(p_user_id uuid, p_guest_key text, p_landing boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('visit:' || coalesce(p_user_id::text, p_guest_key)));
  update public.site_visits v
  set last_seen_at = now(), saw_landing = v.saw_landing or p_landing
  where v.id = (
    select s.id from public.site_visits s
    where ((p_user_id is not null and s.user_id = p_user_id)
        or (p_user_id is null and s.guest_key = p_guest_key))
      and s.last_seen_at > now() - interval '30 minutes'
    order by s.last_seen_at desc
    limit 1
  );
  if not found then
    insert into public.site_visits (user_id, guest_key, saw_landing)
    values (p_user_id, case when p_user_id is null then p_guest_key end, p_landing);
  end if;
end;
$$;

-- Opening the same challenge again within 30 minutes (a page reload) is one open.
create or replace function public.record_practice_event(
  p_user_id uuid, p_challenge_id uuid, p_builtin_id text, p_language text, p_event text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source text := case when p_challenge_id is not null then 'library' when p_builtin_id is not null then 'builtin' else 'pasted' end;
begin
  if p_event = 'open' then
    perform pg_advisory_xact_lock(hashtext('practice_open:' || p_user_id::text));
    if exists (
      select 1 from public.practice_events e
      where e.user_id = p_user_id and e.event = 'open' and e.source = v_source
        and e.challenge_id is not distinct from p_challenge_id
        and e.builtin_id is not distinct from p_builtin_id
        and e.created_at > now() - interval '30 minutes'
    ) then
      return;
    end if;
  end if;
  insert into public.practice_events (user_id, source, challenge_id, builtin_id, language, event)
  values (p_user_id, v_source, p_challenge_id, p_builtin_id, left(coalesce(p_language, ''), 60), p_event);
end;
$$;

-- Ends every login of a banned user. The ban itself is set through the Supabase Auth API.
create or replace function public.end_user_sessions(p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.sessions where user_id = p_user_id;
$$;

revoke all on function public.record_visit(uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.record_practice_event(uuid, uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.end_user_sessions(uuid) from public, anon, authenticated;
grant execute on function public.record_visit(uuid, text, boolean) to service_role;
grant execute on function public.record_practice_event(uuid, uuid, text, text, text) to service_role;
grant execute on function public.end_user_sessions(uuid) to service_role;

-- 2. Admin functions
create or replace function public.require_site_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_site_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.log_admin_action(p_action text, p_target_id text, p_target_label text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.admin_actions (admin_id, admin_email, action, target_id, target_label)
  select u.id, coalesce(u.email, ''), p_action, p_target_id, p_target_label
  from auth.users u where u.id = auth.uid();
$$;

create or replace function public.account_name(p_meta jsonb, p_email text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(nullif(left(trim(p_meta ->> 'full_name'), 80), ''), split_part(p_email, '@', 1), 'Unnamed');
$$;

-- One row per person and challenge, without admin accounts.
-- Pasted challenges have no id, so one day of them counts as one row.
create or replace view public.practice_runs with (security_invoker = true) as
select e.user_id, e.source, e.challenge_id, e.builtin_id,
       max(e.language) as language,
       min(e.created_at) as first_at,
       max(e.created_at) as last_at,
       count(*) filter (where e.event in ('pass', 'fail')) as checks,
       case
         when bool_or(e.event = 'pass') then 'finished'
         when bool_or(e.event = 'giveup') then 'gave_up'
         when max(e.created_at) < now() - interval '24 hours' then 'left'
         else 'in_progress'
       end as status
from public.practice_events e
join auth.users u on u.id = e.user_id and u.raw_app_meta_data ->> 'role' is distinct from 'admin'
group by e.user_id, e.source, e.challenge_id, e.builtin_id,
         case when e.challenge_id is null and e.builtin_id is null then (e.created_at at time zone 'utc')::date end;
revoke all on public.practice_runs from public, anon, authenticated;

create or replace function public.admin_overview(p_days integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 7), 1), 90);
  v_today timestamp := date_trunc('day', now() at time zone 'utc');
  v_from timestamptz := (v_today - make_interval(days => v_days - 1)) at time zone 'utc';
  v_unit text := case when v_days = 1 then 'hour' else 'day' end;
  v_result jsonb;
begin
  perform public.require_site_admin();

  with visits as (
    select v.* from public.site_visits v
    left join auth.users u on u.id = v.user_id
    where v.started_at >= v_from and u.raw_app_meta_data ->> 'role' is distinct from 'admin'
  ), events as (
    select e.user_id, e.event from public.practice_events e
    join auth.users u on u.id = e.user_id and u.raw_app_meta_data ->> 'role' is distinct from 'admin'
    where e.created_at >= v_from
  ), slots as (
    select s as slot from generate_series(
      v_from at time zone 'utc',
      case when v_days = 1 then v_today + interval '23 hours' else v_today end,
      ('1 ' || v_unit)::interval
    ) s
  )
  select jsonb_build_object(
    'users', jsonb_build_object(
      'total', (select count(*) from auth.users),
      'new', (select count(*) from auth.users u where u.created_at >= v_from),
      'banned', (select count(*) from auth.users u where u.banned_until > now())
    ),
    'visits', jsonb_build_object(
      'total', (select count(*) from visits),
      'landing', (select count(*) from visits where saw_landing),
      'guests', (select count(*) from visits where user_id is null),
      'members', (select count(*) from visits where user_id is not null),
      'people', (select count(distinct user_id) from visits)
    ),
    'practice', jsonb_build_object(
      'tried', (select count(distinct user_id) from events),
      'finished', (select count(distinct user_id) from events where event = 'pass'),
      'gave_up', (select count(distinct user_id) from events where event = 'giveup'),
      'left', (select count(distinct user_id) from public.practice_runs r where r.status = 'left' and r.last_at >= v_from)
    ),
    'challenges', (
      select jsonb_build_object(
        'total', count(*),
        'public', count(*) filter (where c.visibility = 'public' and c.hidden_at is null),
        'hidden', count(*) filter (where c.visibility = 'public' and c.hidden_at is not null),
        'private', count(*) filter (where c.visibility <> 'public'),
        'new', count(*) filter (where c.created_at >= v_from)
      ) from public.challenges c
    ),
    'languages', coalesce((
      select jsonb_agg(to_jsonb(l) order by l.total desc, l.language) from (
        select lower(c.language) as language, count(*) as total,
               count(*) filter (where c.visibility <> 'public') as private
        from public.challenges c group by lower(c.language)
      ) l
    ), '[]'::jsonb),
    'series', (
      select jsonb_agg(jsonb_build_object(
        'at', s.slot at time zone 'utc',
        'guests', (select count(*) from visits v where v.user_id is null and date_trunc(v_unit, v.started_at at time zone 'utc') = s.slot),
        'members', (select count(*) from visits v where v.user_id is not null and date_trunc(v_unit, v.started_at at time zone 'utc') = s.slot)
      ) order by s.slot) from slots s
    ),
    'newest', coalesce((
      select jsonb_agg(to_jsonb(n) order by n.created_at desc) from (
        select c.id, case when c.visibility = 'public' then c.title end as title, c.owner_id, c.owner_name,
               c.language, c.visibility <> 'public' as is_private, c.hidden_at, c.created_at
        from public.challenges c order by c.created_at desc limit 8
      ) n
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

-- Search never looks at the title of a private challenge, so it cannot be guessed word by word.
create or replace function public.admin_list_challenges(p_query text, p_language text, p_status text, p_page integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_query text := lower(trim(coalesce(p_query, '')));
  v_result jsonb;
begin
  perform public.require_site_admin();

  with matches as (
    select c.id, c.created_at from public.challenges c
    where (v_query = '' or position(v_query in lower(c.owner_name)) > 0
           or (c.visibility = 'public' and position(v_query in lower(c.title)) > 0))
      and (coalesce(p_language, '') = '' or lower(c.language) = lower(p_language))
      and case coalesce(p_status, '')
            when 'public' then c.visibility = 'public' and c.hidden_at is null
            when 'hidden' then c.visibility = 'public' and c.hidden_at is not null
            when 'private' then c.visibility <> 'public'
            else true
          end
  ), page as (
    select m.id from matches m order by m.created_at desc, m.id
    limit 25 offset (greatest(coalesce(p_page, 1), 1) - 1) * 25
  )
  select jsonb_build_object(
    'total', (select count(*) from matches),
    'languages', coalesce((select jsonb_agg(distinct lower(c.language)) from public.challenges c), '[]'::jsonb),
    'items', coalesce((
      select jsonb_agg(to_jsonb(i) order by i.created_at desc, i.id) from (
        select c.id, case when c.visibility = 'public' then c.title end as title, c.owner_id, c.owner_name,
               c.language, c.level, c.visibility <> 'public' as is_private, c.hidden_at, c.created_at,
               r.tried, r.finished, r.gave_up
        from page p
        join public.challenges c on c.id = p.id
        cross join lateral (
          select count(*) as tried,
                 count(*) filter (where x.status = 'finished') as finished,
                 count(*) filter (where x.status = 'gave_up') as gave_up
          from public.practice_runs x where x.challenge_id = c.id
        ) r
      ) i
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

-- Null for a challenge that is missing or not public.
create or replace function public.admin_get_challenge(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_site_admin();
  return (
    select to_jsonb(c) || jsonb_build_object(
      'reference_solution', coalesce(s.reference_solution, ''),
      'author_explanation', coalesce(s.author_explanation, ''),
      'source_urls', coalesce(s.source_urls, '[]'::jsonb)
    )
    from public.challenges c
    left join public.challenge_solutions s on s.challenge_id = c.id
    where c.id = p_id and c.visibility = 'public'
  );
end;
$$;

-- p_challenge and p_solution hold only the columns to change.
create or replace function public.admin_update_challenge(p_id uuid, p_challenge jsonb, p_solution jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
begin
  perform public.require_site_admin();
  update public.challenges c set
    title = coalesce(p_challenge ->> 'title', c.title),
    summary = coalesce(p_challenge ->> 'summary', c.summary),
    topic = coalesce(p_challenge ->> 'topic', c.topic),
    reason = coalesce(p_challenge ->> 'reason', c.reason),
    learning_goal = coalesce(p_challenge ->> 'learning_goal', c.learning_goal),
    language = coalesce(p_challenge ->> 'language', c.language),
    track = coalesce((p_challenge ->> 'track')::smallint, c.track),
    level = coalesce((p_challenge ->> 'level')::smallint, c.level),
    challenge_type = coalesce(p_challenge ->> 'challenge_type', c.challenge_type),
    challenge = coalesce(p_challenge -> 'challenge', c.challenge),
    updated_at = now()
  where c.id = p_id and c.visibility = 'public'
  returning c.title into v_title;
  if not found then
    return false;
  end if;
  update public.challenge_solutions s set
    reference_solution = coalesce(p_solution ->> 'reference_solution', s.reference_solution),
    author_explanation = coalesce(p_solution ->> 'author_explanation', s.author_explanation),
    source_urls = coalesce(p_solution -> 'source_urls', s.source_urls)
  where s.challenge_id = p_id;
  perform public.log_admin_action('edit_challenge', p_id::text, v_title);
  return true;
end;
$$;

create or replace function public.admin_delete_challenge(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
begin
  perform public.require_site_admin();
  delete from public.challenges c where c.id = p_id and c.visibility = 'public' returning c.title into v_title;
  if not found then
    return false;
  end if;
  perform public.log_admin_action('delete_challenge', p_id::text, v_title);
  return true;
end;
$$;

-- Used when a ban also hides the person's public challenges. Returns how many were hidden.
create or replace function public.admin_hide_user_challenges(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
  v_count integer := 0;
begin
  perform public.require_site_admin();
  for v_row in
    update public.challenges c set hidden_at = now()
    where c.owner_id = p_user_id and c.visibility = 'public' and c.hidden_at is null
    returning c.id, c.title
  loop
    perform public.log_admin_action('hide_challenge', v_row.id::text, v_row.title);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

create or replace function public.admin_list_activity(p_status text, p_days integer, p_user_id uuid, p_page integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_from timestamptz := (date_trunc('day', now() at time zone 'utc') - make_interval(days => p_days - 1)) at time zone 'utc';
  v_result jsonb;
begin
  perform public.require_site_admin();

  with matches as (
    select r.* from public.practice_runs r
    where (p_days is null or r.last_at >= v_from)
      and (coalesce(p_status, '') = '' or r.status = p_status)
      and (p_user_id is null or r.user_id = p_user_id)
  ), page as (
    select * from matches m order by m.last_at desc, m.user_id
    limit 25 offset (greatest(coalesce(p_page, 1), 1) - 1) * 25
  )
  select jsonb_build_object(
    'total', (select count(*) from matches),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', p.user_id,
        'user_name', public.account_name(u.raw_user_meta_data, u.email),
        'source', p.source,
        'challenge_id', case when c.visibility = 'public' then c.id end,
        'builtin_id', p.builtin_id,
        'title', case when c.visibility = 'public' then c.title end,
        'is_private', coalesce(c.visibility <> 'public', false),
        'language', p.language,
        'checks', p.checks,
        'status', p.status,
        'first_at', p.first_at,
        'last_at', p.last_at
      ) order by p.last_at desc, p.user_id)
      from page p
      join auth.users u on u.id = p.user_id
      left join public.challenges c on c.id = p.challenge_id
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

-- p_user_id returns one person, used by the detail page and before a ban or delete.
create or replace function public.admin_list_users(p_query text, p_status text, p_user_id uuid, p_page integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_query text := lower(trim(coalesce(p_query, '')));
  v_result jsonb;
begin
  perform public.require_site_admin();

  with matches as (
    select u.id, u.created_at from auth.users u
    where (p_user_id is null or u.id = p_user_id)
      and (v_query = '' or position(v_query in lower(coalesce(u.email, ''))) > 0
           or position(v_query in lower(coalesce(u.raw_user_meta_data ->> 'full_name', ''))) > 0)
      and case coalesce(p_status, '')
            when 'banned' then coalesce(u.banned_until > now(), false)
            when 'admin' then coalesce(u.raw_app_meta_data ->> 'role' = 'admin', false)
            else true
          end
  ), page as (
    select m.id from matches m order by m.created_at desc, m.id
    limit 25 offset (greatest(coalesce(p_page, 1), 1) - 1) * 25
  )
  select jsonb_build_object(
    'total', (select count(*) from matches),
    'items', coalesce((
      select jsonb_agg(to_jsonb(i) order by i.created_at desc, i.id) from (
        select u.id, public.account_name(u.raw_user_meta_data, u.email) as name, coalesce(u.email, '') as email,
               u.created_at, coalesce(u.banned_until > now(), false) as is_banned,
               coalesce(u.raw_app_meta_data ->> 'role' = 'admin', false) as is_admin,
               v.visits, v.last_visit_at, r.tried, r.finished, r.gave_up, c.public_challenges, c.private_challenges
        from page p
        join auth.users u on u.id = p.id
        cross join lateral (
          select count(*) as visits, max(x.last_seen_at) as last_visit_at from public.site_visits x where x.user_id = u.id
        ) v
        cross join lateral (
          select count(*) as tried,
                 count(*) filter (where x.status = 'finished') as finished,
                 count(*) filter (where x.status = 'gave_up') as gave_up
          from public.practice_runs x where x.user_id = u.id
        ) r
        cross join lateral (
          select count(*) filter (where x.visibility = 'public') as public_challenges,
                 count(*) filter (where x.visibility <> 'public') as private_challenges
          from public.challenges x where x.owner_id = u.id
        ) c
      ) i
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

create or replace function public.admin_list_visits(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_site_admin();
  return coalesce((
    select jsonb_agg(to_jsonb(v) order by v.started_at desc) from (
      select s.started_at, s.last_seen_at from public.site_visits s
      where s.user_id = p_user_id order by s.started_at desc limit 20
    ) v
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_list_actions(p_page integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_site_admin();
  return jsonb_build_object(
    'total', (select count(*) from public.admin_actions),
    'items', coalesce((
      select jsonb_agg(to_jsonb(a) order by a.id desc) from (
        select x.id, x.admin_email, x.action, x.target_id, x.target_label, x.created_at
        from public.admin_actions x order by x.id desc
        limit 25 offset (greatest(coalesce(p_page, 1), 1) - 1) * 25
      ) a
    ), '[]'::jsonb)
  );
end;
$$;

-- Existing report functions: a challenge made private after a report no longer shows its title,
-- only public challenges can be hidden or shown, and each action is logged.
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
  perform public.require_site_admin();
  return query
  select c.id, case when c.visibility = 'public' then c.title end, c.owner_name, c.hidden_at, count(r.id), max(r.created_at),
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

create or replace function public.admin_resolve_reports(p_challenge_id uuid, p_action text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_label text;
begin
  perform public.require_site_admin();
  if p_action not in ('hide', 'unhide', 'dismiss') then
    raise exception 'Unknown action' using errcode = '22023';
  end if;
  select case when c.visibility = 'public' then c.title else 'Private challenge' end into v_label
  from public.challenges c
  where c.id = p_challenge_id and (p_action = 'dismiss' or c.visibility = 'public');
  if not found then
    return false;
  end if;
  if p_action <> 'dismiss' then
    update public.challenges
    set hidden_at = case when p_action = 'hide' then now() end
    where id = p_challenge_id;
  end if;
  delete from public.challenge_reports where challenge_id = p_challenge_id;
  perform public.log_admin_action(
    case p_action when 'hide' then 'hide_challenge' when 'unhide' then 'unhide_challenge' else 'dismiss_reports' end,
    p_challenge_id::text, v_label
  );
  return true;
end;
$$;

revoke all on function public.require_site_admin() from public, anon, authenticated;
revoke all on function public.log_admin_action(text, text, text) from public, anon, authenticated;
revoke all on function public.account_name(jsonb, text) from public, anon, authenticated;
revoke all on function public.admin_overview(integer) from public, anon;
revoke all on function public.admin_list_challenges(text, text, text, integer) from public, anon;
revoke all on function public.admin_get_challenge(uuid) from public, anon;
revoke all on function public.admin_update_challenge(uuid, jsonb, jsonb) from public, anon;
revoke all on function public.admin_delete_challenge(uuid) from public, anon;
revoke all on function public.admin_hide_user_challenges(uuid) from public, anon;
revoke all on function public.admin_list_activity(text, integer, uuid, integer) from public, anon;
revoke all on function public.admin_list_users(text, text, uuid, integer) from public, anon;
revoke all on function public.admin_list_visits(uuid) from public, anon;
revoke all on function public.admin_list_actions(integer) from public, anon;
grant execute on function public.admin_overview(integer) to authenticated;
grant execute on function public.admin_list_challenges(text, text, text, integer) to authenticated;
grant execute on function public.admin_get_challenge(uuid) to authenticated;
grant execute on function public.admin_update_challenge(uuid, jsonb, jsonb) to authenticated;
grant execute on function public.admin_delete_challenge(uuid) to authenticated;
grant execute on function public.admin_hide_user_challenges(uuid) to authenticated;
grant execute on function public.admin_list_activity(text, integer, uuid, integer) to authenticated;
grant execute on function public.admin_list_users(text, text, uuid, integer) to authenticated;
grant execute on function public.admin_list_visits(uuid) to authenticated;
grant execute on function public.admin_list_actions(integer) to authenticated;

-- 3. Bans reach agent keys and direct database writes, not only the login page
create or replace function public.is_banned(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from auth.users u where u.id = p_user_id and u.banned_until > now());
$$;
revoke all on function public.is_banned(uuid) from public, anon, authenticated;

create or replace function public.agent_key_owner(p_key text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key public.agent_api_keys%rowtype;
begin
  select * into v_key from public.agent_api_keys k
  where k.key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex') and k.revoked_at is null;

  if not found or public.is_banned(v_key.user_id) then
    return null;
  end if;

  if v_key.last_used_at is null or v_key.last_used_at < now() - interval '1 minute' then
    update public.agent_api_keys set last_used_at = now() where id = v_key.id;
  end if;

  return v_key.user_id;
end;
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
  if v_uid is not null and public.is_banned(v_uid) then
    raise exception 'Account is banned' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    -- Agent keys (agent_create_challenge) arrive as anon. Service role and content tools have no limit.
    if v_uid is null and auth.role() is distinct from 'anon' then
      return new;
    end if;
    v_uid := coalesce(v_uid, new.owner_id);
    new.created_at := now();
    new.hidden_at := null;
    perform pg_advisory_xact_lock(hashtext('challenge_create:' || v_uid::text));
    delete from public.challenge_creations
    where user_id = v_uid and created_at <= now() - interval '1 hour';
    if (select count(*) from public.challenge_creations where user_id = v_uid) >= 20 then
      raise exception 'Hourly challenge limit reached' using errcode = 'P0001';
    end if;
    insert into public.challenge_creations (user_id) values (v_uid);
    return new;
  end if;

  if v_uid is null then
    return new;
  end if;
  new.created_at := old.created_at;
  if new.hidden_at is distinct from old.hidden_at and not public.is_site_admin() then
    new.hidden_at := old.hidden_at;
  end if;
  return new;
end;
$$;

notify pgrst, 'reload schema';
