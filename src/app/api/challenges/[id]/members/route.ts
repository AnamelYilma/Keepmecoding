import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { apiErrorPayload } from '@/lib/errors';
import { removeMemberSchema, uuidSchema } from '@/lib/challenges/schemas';

// GET /api/challenges/[id]/members - List enrolled members for the challenge author
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Storage not configured' }, { status: 503 });
  }

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: 'Invalid challenge ID.' }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    }

    const { data: challenge, error: challengeError } = await supabase
      .from('challenges')
      .select('id, owner_id')
      .eq('id', id)
      .maybeSingle();

    if (challengeError) {
      const { body, status } = apiErrorPayload(challengeError, 'Could not load challenge.', 503);
      return NextResponse.json(body, { status });
    }
    if (!challenge) {
      return NextResponse.json({ error: 'Challenge not found.' }, { status: 404 });
    }
    if (challenge.owner_id !== user.id) {
      return NextResponse.json({ error: 'Only the challenge author can view members.' }, { status: 403 });
    }

    const { data: members, error } = await supabase.rpc('get_challenge_members', {
      p_challenge_id: id,
    });

    if (error) {
      const { body, status } = apiErrorPayload(error, 'Could not list challenge members.', 503);
      return NextResponse.json(body, { status });
    }

    return NextResponse.json({ members: members ?? [] });
  } catch (err) {
    const { body, status } = apiErrorPayload(err, 'Could not list challenge members.');
    return NextResponse.json(body, { status });
  }
}

// DELETE /api/challenges/[id]/members - Remove a member's access (author only)
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Storage not configured' }, { status: 503 });
  }

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: 'Invalid challenge ID.' }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    }

    const queryUserId = new URL(request.url).searchParams.get('userId');
    let rawPayload: unknown = queryUserId ? { userId: queryUserId } : null;
    if (!rawPayload) {
      try {
        rawPayload = await request.json();
      } catch {
        return NextResponse.json({ error: 'Invalid JSON request payload.' }, { status: 400 });
      }
    }

    const parsed = removeMemberSchema.safeParse(rawPayload);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Provide a valid userId to remove.' }, { status: 400 });
    }

    const { data: challenge, error: challengeError } = await supabase
      .from('challenges')
      .select('id, owner_id')
      .eq('id', id)
      .maybeSingle();

    if (challengeError) {
      const { body, status } = apiErrorPayload(challengeError, 'Could not load challenge.', 503);
      return NextResponse.json(body, { status });
    }
    if (!challenge) {
      return NextResponse.json({ error: 'Challenge not found.' }, { status: 404 });
    }
    if (challenge.owner_id !== user.id) {
      return NextResponse.json({ error: 'Only the challenge author can remove members.' }, { status: 403 });
    }

    const { data: removed, error: deleteError } = await supabase
      .from('challenge_access')
      .delete()
      .eq('challenge_id', id)
      .eq('user_id', parsed.data.userId)
      .select('id')
      .maybeSingle();

    if (deleteError) {
      const { body, status } = apiErrorPayload(deleteError, 'Could not remove member access.', 503);
      return NextResponse.json(body, { status });
    }
    if (!removed) {
      return NextResponse.json({ error: 'Member access record not found.' }, { status: 404 });
    }

    return NextResponse.json({ removed: true, userId: parsed.data.userId });
  } catch (err) {
    const { body, status } = apiErrorPayload(err, 'Could not remove member access.');
    return NextResponse.json(body, { status });
  }
}
