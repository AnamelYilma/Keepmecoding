-- Migration: Invite preview recipient check, judge refunds and a creation log
-- 1. An invite addressed to one email no longer previews the challenge for anyone else.
-- 2. The server can give back a daily AI check when Google failed.
-- 3. The 20-per-hour save limit counts creations, so deleting a challenge does not free a slot.

-- 1. Same function as 202612230001, plus the recipient check
create or replace function public.preview_challenge_invite(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invite record;
  v_challenge record;
  v_uid uuid := auth.uid();
  v_is_owner boolean := false;
  v_is_member boolean := false;
begin
  if p_token is null or char_length(p_token) < 8 or char_length(p_token) > 128 then
    return jsonb_build_object('ok', false, 'status', 404, 'error', 'Invalid or unknown invitation link.');
  end if;

  select id, challenge_id, token, max_uses, uses_count, expires_at, is_revoked, recipient_email
    into v_invite
  from public.challenge_invites
  where token = p_token;

  if not found then
    return jsonb_build_object('ok', false, 'status', 404, 'error', 'Invalid or unknown invitation link.');
  end if;

  if v_invite.is_revoked then
    return jsonb_build_object('ok', false, 'status', 410, 'error', 'This invitation has been revoked by the author.');
  end if;

  if v_invite.expires_at is not null and v_invite.expires_at <= now() then
    return jsonb_build_object('ok', false, 'status', 410, 'error', 'This invitation link has expired.');
  end if;

  if v_invite.max_uses is not null and v_invite.uses_count >= v_invite.max_uses then
    return jsonb_build_object('ok', false, 'status', 410, 'error', 'This invitation link has reached its maximum usage limit.');
  end if;

  select id, owner_id, owner_name, title, summary, topic, language, track, level,
         challenge_type, visibility, reason, learning_goal, created_at
    into v_challenge
  from public.challenges
  where id = v_invite.challenge_id;

  if not found then
    return jsonb_build_object('ok', false, 'status', 404, 'error', 'The challenge associated with this invite no longer exists.');
  end if;

  if v_uid is not null then
    v_is_owner := (v_uid = v_challenge.owner_id);
    if not v_is_owner then
      v_is_member := exists (
        select 1 from public.challenge_access
        where challenge_id = v_challenge.id and user_id = v_uid
      );
    end if;
  end if;

  -- An invite addressed to one email previews only for that account, the same rule as accepting it
  if nullif(trim(v_invite.recipient_email), '') is not null and not v_is_owner and not v_is_member then
    if v_uid is null then
      return jsonb_build_object('ok', false, 'status', 401, 'error', 'This invitation was sent to one email address.');
    end if;
    if not exists (
      select 1 from auth.users u
      where u.id = v_uid and lower(u.email) = lower(trim(v_invite.recipient_email))
    ) then
      return jsonb_build_object('ok', false, 'status', 403, 'error', 'This invitation was issued for a different email address.');
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'invite', jsonb_build_object(
      'id', v_invite.id,
      'token', v_invite.token,
      'expires_at', v_invite.expires_at,
      'uses_count', v_invite.uses_count,
      'max_uses', v_invite.max_uses
    ),
    'challenge', to_jsonb(v_challenge),
    'user', case
      when v_uid is not null then jsonb_build_object('id', v_uid, 'isOwner', v_is_owner, 'isMember', v_is_member)
      else null
    end
  );
end;
$$;

-- 2. Service role only: a user who could call this would have unlimited checks
create or replace function public.refund_judge_use(p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.judge_usage
  set used = used - 1
  where user_id = p_user_id and day = (now() at time zone 'utc')::date and used > 0;
$$;
revoke all on function public.refund_judge_use(uuid) from public, anon, authenticated;
grant execute on function public.refund_judge_use(uuid) to service_role;

-- 3. One row per creation. It outlives the challenge and is pruned after an hour.
create table if not exists public.challenge_creations (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists idx_challenge_creations_user
  on public.challenge_creations (user_id, created_at);
alter table public.challenge_creations enable row level security;
revoke all on public.challenge_creations from anon, authenticated;
grant all on public.challenge_creations to service_role;

insert into public.challenge_creations (user_id, created_at)
select owner_id, created_at from public.challenges
where owner_id is not null and created_at > now() - interval '1 hour';

create or replace function public.guard_challenge_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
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
