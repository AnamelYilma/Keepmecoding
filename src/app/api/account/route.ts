import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { apiErrorPayload, formatAuthError } from '@/lib/errors';
import { checkRateLimit } from '@/lib/rate-limit';
import { deleteAccountSchema, patchAccountSchema } from '@/lib/account/schemas';

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Accounts are not configured.' }, { status: 503 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
    }

    const providers = Array.isArray(user.app_metadata?.providers)
      ? (user.app_metadata.providers as string[])
      : [];
    const hasEmailProvider =
      providers.includes('email') ||
      Boolean(user.identities?.some((id) => id.provider === 'email')) ||
      Boolean(user.email);

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email ?? '',
        fullName:
          (user.user_metadata?.full_name as string) ||
          user.email?.split('@')[0] ||
          'Keep Me Coding developer',
        hasPasswordProvider: hasEmailProvider,
        createdAt: user.created_at,
      },
    });
  } catch (cause) {
    const { body, status } = apiErrorPayload(cause, 'Could not load account details.', 503);
    return NextResponse.json(body, { status });
  }
}

export async function PATCH(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Accounts are not configured.' }, { status: 503 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const parsed = patchAccountSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid account update payload.' },
        { status: 400 }
      );
    }

    if (parsed.data.action === 'update_profile') {
      const { fullName } = parsed.data;
      const { error: updateError } = await supabase.auth.updateUser({
        data: { full_name: fullName },
      });
      if (updateError) {
        return NextResponse.json(
          { error: formatAuthError(updateError, 'Could not update your display name.') },
          { status: 400 }
        );
      }

      // Keep authored challenge cards in sync with the updated display name
      const { error: syncError } = await supabase
        .from('challenges')
        .update({ owner_name: fullName })
        .eq('owner_id', user.id);
      if (syncError) {
        console.warn('[API /api/account PATCH] Failed to sync owner_name on challenges:', syncError.code ?? 'unknown');
      }

      return NextResponse.json({ updated: true, fullName });
    }

    // Change password: verify current password before updating
    if (!user.email) {
      return NextResponse.json(
        { error: 'Password changes require an email-based account.' },
        { status: 400 }
      );
    }

    const pwRate = checkRateLimit(`pwchange:${user.id}`, 10, 5 * 60_000);
    if (!pwRate.allowed) {
      return NextResponse.json(
        { error: 'Too many password attempts. Please wait a few minutes and try again.' },
        { status: 429, headers: { 'Retry-After': String(pwRate.retryAfterSeconds) } }
      );
    }

    const { currentPassword, newPassword } = parsed.data;
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    });
    if (verifyError && verifyError.code !== 'invalid_credentials') {
      return NextResponse.json({ error: 'Verification failed. Please try again later.' }, { status: 503 });
    }
    if (verifyError) {
      return NextResponse.json(
        { error: 'Current password is incorrect.' },
        { status: 403 }
      );
    }

    const { error: pwError } = await supabase.auth.updateUser({ password: newPassword });
    if (pwError) {
      return NextResponse.json(
        { error: formatAuthError(pwError, 'Could not update your password.') },
        { status: 400 }
      );
    }

    return NextResponse.json({ updated: true });
  } catch (cause) {
    const { body, status } = apiErrorPayload(cause, 'Could not update account settings.', 503);
    return NextResponse.json(body, { status });
  }
}

export async function DELETE(request: NextRequest) {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: 'Account deletion is not configured.' }, { status: 503 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const parsed = deleteAccountSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Type DELETE to confirm account deletion.' },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();
    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) {
      const { body, status } = apiErrorPayload(deleteError, 'Could not delete your account.', 503);
      return NextResponse.json(body, { status });
    }

    try {
      await supabase.auth.signOut();
    } catch {
      // Session already invalidated by user deletion
    }

    return NextResponse.json({ deleted: true });
  } catch (cause) {
    const { body, status } = apiErrorPayload(cause, 'Could not delete your account.', 503);
    return NextResponse.json(body, { status });
  }
}
