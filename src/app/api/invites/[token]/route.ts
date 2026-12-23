import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { apiErrorPayload } from '@/lib/errors';

// GET /api/invites/[token] - Validate token and fetch challenge preview
// Invite use rule: previewing (this GET, and GET /api/challenges/[id]?invite=) is read-only and never consumes a use.
// Only accepting (POST below, via the accept_challenge_invite RPC) increments uses_count and is checked against max_uses.
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Storage not configured' }, { status: 503 });
  }

  try {
    const { token } = await context.params;
    if (!token || token.length < 8 || token.length > 128) {
      return NextResponse.json({ error: 'Invalid or unknown invitation link.' }, { status: 404 });
    }

    const supabase = await createSupabaseServerClient();

    // Token-scoped SECURITY DEFINER RPC: never exposes other invites or recipient emails.
    const { data: preview, error: previewError } = await supabase.rpc('preview_challenge_invite', {
      p_token: token,
    });

    if (previewError) {
      console.error('[API /api/invites GET] preview RPC failed:', previewError.code ?? 'unknown');
      const { body, status } = apiErrorPayload(previewError, 'Could not validate invitation.', 503);
      return NextResponse.json(body, { status });
    }

    if (!preview || typeof preview !== 'object') {
      return NextResponse.json({ error: 'Could not validate invitation.' }, { status: 503 });
    }

    if (!preview.ok) {
      const status = [401, 403, 410].includes(preview.status) ? preview.status : 404;
      return NextResponse.json(
        { error: typeof preview.error === 'string' ? preview.error : 'Invalid or unknown invitation link.' },
        { status }
      );
    }

    return NextResponse.json({
      valid: true,
      invite: preview.invite,
      challenge: preview.challenge,
      user: preview.user ?? null,
    });
  } catch (err) {
    const { body, status } = apiErrorPayload(err, 'Could not validate invitation.');
    return NextResponse.json(body, { status });
  }
}

// POST /api/invites/[token] - Accept the invitation and enroll user
export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Storage not configured' }, { status: 503 });
  }

  try {
    const { token } = await context.params;
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Please sign in to accept this challenge invitation.' }, { status: 401 });
    }

    // Execute atomic RPC
    const { data: result, error } = await supabase.rpc('accept_challenge_invite', {
      p_token: token,
      p_user_id: user.id,
    });

    if (error) {
      const { body, status } = apiErrorPayload(error, 'Could not accept invitation.');
      return NextResponse.json(body, { status });
    }

    if (!result?.success) {
      return NextResponse.json({ error: result?.error || 'Could not join challenge.' }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      challengeId: result.challenge_id,
      status: result.status,
    });
  } catch (err) {
    const { body, status } = apiErrorPayload(err, 'Could not accept invitation.');
    return NextResponse.json(body, { status });
  }
}
