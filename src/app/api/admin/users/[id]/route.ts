import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { AdminPage, AdminUserRow } from '@/lib/admin/data';
import { adminFailure, requireAdminApi } from '@/lib/admin/guard';
import { uuidSchema } from '@/lib/challenges/schemas';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

type Context = { params: Promise<{ id: string }> };

const banSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('ban'), hideChallenges: z.boolean() }).strict(),
  z.object({ action: z.literal('unban') }).strict(),
]);

// Supabase bans need an end date. 100 years means "until an admin lifts it".
const BAN_DURATION = '876000h';

/** The admin and the account they may act on: never their own, and never another admin's. */
async function requireTarget(context: Context) {
  const access = await requireAdminApi();
  if (access.response) return { response: access.response };
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { response: NextResponse.json({ error: 'User management is not configured.' }, { status: 503 }) };
  }
  const { id } = await context.params;
  const missing = { response: NextResponse.json({ error: 'User not found.' }, { status: 404 }) };
  if (!uuidSchema.safeParse(id).success) return missing;

  const { data, error } = await access.supabase.rpc('admin_list_users', {
    p_query: '', p_status: '', p_user_id: id, p_page: 1,
  });
  if (error) return { response: adminFailure(error, 'Could not load this user.') };
  const target = (data as AdminPage<AdminUserRow>).items[0];
  if (!target) return missing;
  if (target.id === access.user.id || target.is_admin) {
    return { response: NextResponse.json({ error: 'Admin accounts cannot be banned or deleted here.' }, { status: 403 }) };
  }

  const service = createSupabaseAdminClient();
  const log = async (action: 'ban_user' | 'unban_user' | 'delete_user') => {
    const { error: logError } = await service.from('admin_actions').insert({
      admin_id: access.user.id,
      admin_email: access.user.email ?? '',
      action,
      target_id: target.id,
      target_label: target.email || target.name,
    });
    if (logError) console.error(`[admin] ${action} was done but not logged:`, logError.code ?? 'unknown');
  };
  return { response: undefined, supabase: access.supabase, service, target, log };
}

// PATCH /api/admin/users/[id] - Ban or unban a user
export async function PATCH(request: NextRequest, context: Context) {
  try {
    const access = await requireTarget(context);
    if (access.response) return access.response;
    const { supabase, service, target, log } = access;

    const parsed = banSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });

    const ban = parsed.data.action === 'ban';
    const { error } = await service.auth.admin.updateUserById(target.id, { ban_duration: ban ? BAN_DURATION : 'none' });
    if (error) return adminFailure(error, ban ? 'Could not ban this user.' : 'Could not unban this user.');
    await log(ban ? 'ban_user' : 'unban_user');

    if (ban) {
      const { error: sessionError } = await service.rpc('end_user_sessions', { p_user_id: target.id });
      if (sessionError) {
        return adminFailure(sessionError, 'The user is banned, but could not be signed out. Try the ban again.');
      }
    }
    if (parsed.data.action === 'ban' && parsed.data.hideChallenges) {
      const { error: hideError } = await supabase.rpc('admin_hide_user_challenges', { p_user_id: target.id });
      if (hideError) {
        return adminFailure(hideError, 'The user is banned, but their challenges are still visible. Hide them on the Challenges page.');
      }
      revalidatePath('/challenges');
    }
    return NextResponse.json({ done: true });
  } catch (cause) {
    return adminFailure(cause, 'Could not update this user.');
  }
}

// DELETE /api/admin/users/[id] - Delete an account with its challenges and history
export async function DELETE(_request: NextRequest, context: Context) {
  try {
    const access = await requireTarget(context);
    if (access.response) return access.response;
    const { service, target, log } = access;

    const { error } = await service.auth.admin.deleteUser(target.id);
    if (error) return adminFailure(error, 'Could not delete this user.');
    await log('delete_user');
    revalidatePath('/challenges');
    return NextResponse.json({ done: true });
  } catch (cause) {
    return adminFailure(cause, 'Could not delete this user.');
  }
}
