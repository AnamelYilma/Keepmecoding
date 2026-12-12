-- Migration: Invite Revocation & Member Access Removal
-- Description: Allows challenge authors to remove member access via RLS and safely list member display names.

-- 1. Allow challenge authors to remove members from challenge_access
drop policy if exists "Authors can remove members from their challenges" on public.challenge_access;
create policy "Authors can remove members from their challenges"
  on public.challenge_access for delete to authenticated
  using (public.is_challenge_owner(challenge_access.challenge_id));

-- 2. RPC to list members with access to a challenge (author-only, never exposes emails)
create or replace function public.get_challenge_members(p_challenge_id uuid)
returns table (
  access_id uuid,
  user_id uuid,
  member_name text,
  granted_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_challenge_owner(p_challenge_id) then
    raise exception 'Not authorized';
  end if;

  return query
  select ca.id as access_id,
         ca.user_id,
         coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), 'KeepCoding developer') as member_name,
         ca.granted_at
  from public.challenge_access ca
  join auth.users u on u.id = ca.user_id
  where ca.challenge_id = p_challenge_id
  order by ca.granted_at desc;
end;
$$;

revoke all on function public.get_challenge_members(uuid) from public, anon;
grant execute on function public.get_challenge_members(uuid) to authenticated;
