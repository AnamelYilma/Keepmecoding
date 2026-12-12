-- Make invite acceptance atomic and bound to the signed-in user.
-- Fixes in accept_challenge_invite (from 202611090001_challenge_invitations.sql):
-- 1. The invite row is locked (for update), so concurrent accepts cannot both pass the max_uses check.
-- 2. uses_count increments only when a new challenge_access row is inserted; repeat accepts by a member are free.
-- 3. A user who already has access is never blocked by an exhausted link.
-- 4. The enrolled user is auth.uid(), never a caller-supplied id. p_user_id is kept for API compatibility
--    and must match the signed-in user.
-- Invite use rule: previewing an invite is read-only; only this function consumes a use.

create or replace function public.accept_challenge_invite(p_token text, p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_invite record;
  v_challenge record;
  v_inserted_id uuid;
begin
  if v_uid is null or p_user_id is distinct from v_uid then
    return jsonb_build_object('success', false, 'error', 'Please sign in to accept this challenge invitation.');
  end if;

  -- Find active, unrevoked invite and lock it until this transaction ends
  select * into v_invite
  from public.challenge_invites
  where token = p_token
    and not is_revoked
    and (expires_at is null or expires_at > now())
  for update;

  if not found then
    return jsonb_build_object('success', false, 'error', 'Invalid, expired, or revoked invitation link.');
  end if;

  -- Get challenge info
  select id, owner_id, title, visibility into v_challenge
  from public.challenges
  where id = v_invite.challenge_id;

  if not found then
    return jsonb_build_object('success', false, 'error', 'The referenced challenge no longer exists.');
  end if;

  -- If user is the owner, no need to enroll
  if v_challenge.owner_id = v_uid then
    return jsonb_build_object('success', true, 'challenge_id', v_challenge.id, 'status', 'owner');
  end if;

  -- Existing members re-accepting do not consume a use and are not blocked by the limit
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

  -- Check use limit (safe: the invite row is locked)
  if v_invite.max_uses is not null and v_invite.uses_count >= v_invite.max_uses then
    return jsonb_build_object('success', false, 'error', 'This invitation link has reached its maximum usage limit.');
  end if;

  insert into public.challenge_access (challenge_id, user_id, invite_id)
  values (v_challenge.id, v_uid, v_invite.id)
  on conflict (challenge_id, user_id) do nothing
  returning id into v_inserted_id;

  -- Count a use only for a real new enrollment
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

-- Only signed-in users call this; auth.uid() is null for service_role, so it is not granted there
revoke all on function public.accept_challenge_invite(text, uuid) from public, anon, service_role;
grant execute on function public.accept_challenge_invite(text, uuid) to authenticated;
