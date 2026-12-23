-- Migration: Lock down challenge_invites and challenge_access RLS
-- Fixes two critical security holes from 202611090001_challenge_invitations.sql:
-- 1. Anyone with the public anon key could SELECT all active invite tokens and recipient_email values.
-- 2. Any signed-in user could INSERT directly into challenge_access and bypass invite validation.

-- 1. Remove broad public SELECT on challenge_invites (authors keep their own SELECT policy)
drop policy if exists "Anyone can validate active invite tokens" on public.challenge_invites;
revoke select on public.challenge_invites from anon;

-- 2. Remove self-enrollment INSERT policy on challenge_access (only accept_challenge_invite inserts)
drop policy if exists "Users can enroll themselves into challenge access" on public.challenge_access;
revoke insert on public.challenge_access from authenticated;

-- 3. Narrow SECURITY DEFINER RPC to preview a single invite by exact token (never exposes recipient_email)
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

  select id, challenge_id, token, max_uses, uses_count, expires_at, is_revoked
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

revoke all on function public.preview_challenge_invite(text) from public;
grant execute on function public.preview_challenge_invite(text) to anon, authenticated;

-- 4. Enforce recipient_email when accepting an email-restricted invite
create or replace function public.accept_challenge_invite(p_token text, p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_user_email text;
  v_invite record;
  v_challenge record;
  v_inserted_id uuid;
begin
  if v_uid is null or p_user_id is distinct from v_uid then
    return jsonb_build_object('success', false, 'error', 'Please sign in to accept this challenge invitation.');
  end if;

  select * into v_invite
  from public.challenge_invites
  where token = p_token
    and not is_revoked
    and (expires_at is null or expires_at > now())
  for update;

  if not found then
    return jsonb_build_object('success', false, 'error', 'Invalid, expired, or revoked invitation link.');
  end if;

  if v_invite.recipient_email is not null and trim(v_invite.recipient_email) <> '' then
    select lower(email) into v_user_email from auth.users where id = v_uid;
    if v_user_email is null or v_user_email <> lower(trim(v_invite.recipient_email)) then
      return jsonb_build_object('success', false, 'error', 'This invitation was issued for a different email address.');
    end if;
  end if;

  select id, owner_id, title, visibility into v_challenge
  from public.challenges
  where id = v_invite.challenge_id;

  if not found then
    return jsonb_build_object('success', false, 'error', 'The referenced challenge no longer exists.');
  end if;

  if v_challenge.owner_id = v_uid then
    return jsonb_build_object('success', true, 'challenge_id', v_challenge.id, 'status', 'owner');
  end if;

  if exists (
    select 1 from public.challenge_access
    where challenge_id = v_challenge.id and user_id = v_uid
  ) then
    return jsonb_build_object(
      'success', true,
      'challenge_id', v_challenge.id,
      'challenge_title', v_challenge.title,
      'status', 'joined'
    );
  end if;

  if v_invite.max_uses is not null and v_invite.uses_count >= v_invite.max_uses then
    return jsonb_build_object('success', false, 'error', 'This invitation link has reached its maximum usage limit.');
  end if;

  insert into public.challenge_access (challenge_id, user_id, invite_id)
  values (v_challenge.id, v_uid, v_invite.id)
  on conflict (challenge_id, user_id) do nothing
  returning id into v_inserted_id;

  if v_inserted_id is not null then
    update public.challenge_invites
    set uses_count = uses_count + 1
    where id = v_invite.id;
  end if;

  return jsonb_build_object(
    'success', true,
    'challenge_id', v_challenge.id,
    'challenge_title', v_challenge.title,
    'status', 'joined'
  );
end;
$$;

revoke all on function public.accept_challenge_invite(text, uuid) from public, anon, service_role;
grant execute on function public.accept_challenge_invite(text, uuid) to authenticated;
