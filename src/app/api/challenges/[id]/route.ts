import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { apiErrorPayload } from '@/lib/errors';
import { normalizeSources } from '@/lib/challenges/library';
import { patchChallengeSchema, uuidSchema } from '@/lib/challenges/schemas';
import { validateRawChallenge } from '@/lib/parser/challenge-validator';

const solverColumns =
  'id,owner_id,owner_name,title,summary,topic,language,track,level,challenge_type,visibility,challenge,reason,learning_goal,created_at,updated_at,hidden_at';
const publicMetadataColumns =
  'id,owner_id,owner_name,title,summary,topic,language,track,level,challenge_type,visibility,reason,learning_goal,created_at,updated_at';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Challenge storage is not configured.' }, { status: 503 });
  }

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: 'Challenge not found.' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const inviteToken = searchParams.get('invite');
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Sign in to view this challenge.' }, { status: 401 });
    }

    const initialRes = await supabase
      .from('challenges')
      .select(solverColumns)
      .eq('id', id)
      .maybeSingle();

    let data = initialRes.data;
    const error = initialRes.error;

    if (error) {
      const { body, status } = apiErrorPayload(error, 'Could not load this challenge.', 503);
      return NextResponse.json(body, { status });
    }

    // If RLS hid a private challenge before invite acceptance, verify the invite token server-side via admin client.
    // Preview is read-only: a valid invite grants viewing here without consuming a use (see /api/invites/[token]).
    let validInviteToken = false;
    if (inviteToken && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const admin = createSupabaseAdminClient();
      const { data: invite } = await admin
        .from('challenge_invites')
        .select('id,expires_at,max_uses,uses_count,is_revoked,recipient_email')
        .eq('challenge_id', id)
        .eq('token', inviteToken)
        .eq('is_revoked', false)
        .maybeSingle();

      const notExpired = !invite?.expires_at || new Date(invite.expires_at).getTime() > Date.now();
      const hasRemainingUses = invite?.max_uses === null || invite?.max_uses === undefined || invite.uses_count < invite.max_uses;
      // An invite addressed to one email previews the challenge only for that account, the same rule as accepting it.
      const recipient = invite?.recipient_email?.trim().toLowerCase();
      const isForThisUser = !recipient || recipient === user.email?.toLowerCase();
      validInviteToken = Boolean(invite && notExpired && hasRemainingUses && isForThisUser);

      if (!data && validInviteToken) {
        const adminRes = await admin
          .from('challenges')
          .select(solverColumns)
          .eq('id', id)
          .maybeSingle();
        data = adminRes.data;
      }
    }

    if (!data) {
      return NextResponse.json({ error: 'Challenge not found.' }, { status: 404 });
    }

    // Access control for private challenges
    if (data.visibility === 'private') {
      const isOwner = user.id === data.owner_id;
      let hasAccess = isOwner;

      if (!hasAccess) {
        const { data: access } = await supabase
          .from('challenge_access')
          .select('id')
          .eq('challenge_id', id)
          .eq('user_id', user.id)
          .maybeSingle();
        hasAccess = Boolean(access);
      }

      if (!hasAccess && validInviteToken) {
        hasAccess = true;
      }

      if (!hasAccess) {
        return NextResponse.json(
          { error: 'This is a private challenge. You need a valid invitation link to access it.' },
          { status: 403 }
        );
      }
    }

    const isOwner = user.id === data.owner_id;
    let attempts = undefined;
    if (isOwner) {
      const { data: attemptRows, error: attemptsError } = await supabase.rpc('get_challenge_attempts', { p_challenge_id: id });
      if (attemptsError) {
        console.warn('[API /api/challenges/[id] GET] get_challenge_attempts failed:', attemptsError.code ?? 'unknown');
      }
      attempts = attemptRows ?? [];
    }

    return NextResponse.json({ challenge: data, attempts, isOwner });
  } catch (cause) {
    const { body, status } = apiErrorPayload(cause, 'Could not load this challenge.', 503);
    return NextResponse.json(body, { status });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Challenge storage is not configured.' }, { status: 503 });
  }

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: 'Invalid challenge ID.' }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Sign in to edit this challenge.' }, { status: 401 });
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const parsed = patchChallengeSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid challenge update payload.' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const normalizedSources = input.sources !== undefined ? normalizeSources(input.sources) : undefined;
    if (input.sources !== undefined && !normalizedSources) {
      return NextResponse.json({ error: 'Provide valid HTTP or HTTPS source links.' }, { status: 400 });
    }

    const { data: existing, error: fetchError } = await supabase
      .from('challenges')
      .select('id, owner_id')
      .eq('id', id)
      .maybeSingle();

    if (fetchError) {
      const { body, status } = apiErrorPayload(fetchError, 'Could not verify challenge ownership.', 503);
      return NextResponse.json(body, { status });
    }
    if (!existing) {
      return NextResponse.json({ error: 'Challenge not found.' }, { status: 404 });
    }
    if (existing.owner_id !== user.id) {
      return NextResponse.json({ error: 'Only the challenge author can edit this challenge.' }, { status: 403 });
    }

    const challengeUpdates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (input.title !== undefined) challengeUpdates.title = input.title;
    if (input.summary !== undefined) challengeUpdates.summary = input.summary;
    if (input.topic !== undefined) challengeUpdates.topic = input.topic;
    if (input.reason !== undefined) challengeUpdates.reason = input.reason;
    if (input.learningGoal !== undefined) challengeUpdates.learning_goal = input.learningGoal;
    if (input.visibility !== undefined) challengeUpdates.visibility = input.visibility;

    let updatedReference: string | undefined;
    if (input.rawText !== undefined) {
      const validation = validateRawChallenge(input.rawText);
      if (!validation.valid || !validation.challenge) {
        return NextResponse.json(
          { error: 'The challenge format needs correction.', validationErrors: validation.errors },
          { status: 400 }
        );
      }
      const { reference, ...solverChallenge } = validation.challenge;
      if (!reference.trim() || !validation.challenge.metadata.editableLanguage?.trim()) {
        return NextResponse.json({ error: 'Challenge is missing a language or reference solution.' }, { status: 400 });
      }
      challengeUpdates.language = validation.challenge.metadata.editableLanguage.trim();
      challengeUpdates.track = validation.challenge.metadata.track;
      challengeUpdates.level = validation.challenge.metadata.level;
      challengeUpdates.challenge_type = validation.challenge.metadata.type;
      challengeUpdates.challenge = solverChallenge;
      updatedReference = reference;
    }

    const { data: updated, error: updateError } = await supabase
      .from('challenges')
      .update(challengeUpdates)
      .eq('id', id)
      .eq('owner_id', user.id)
      .select(publicMetadataColumns)
      .maybeSingle();

    if (updateError) {
      const { body, status } = apiErrorPayload(updateError, 'Could not update this challenge.', 503);
      return NextResponse.json(body, { status });
    }
    if (!updated) {
      return NextResponse.json({ error: 'Challenge not found.' }, { status: 404 });
    }

    const solutionUpdates: Record<string, unknown> = {};
    if (input.explanation !== undefined) solutionUpdates.author_explanation = input.explanation;
    if (normalizedSources !== undefined) solutionUpdates.source_urls = normalizedSources;
    if (updatedReference !== undefined) solutionUpdates.reference_solution = updatedReference;

    if (Object.keys(solutionUpdates).length > 0) {
      const { error: solError } = await supabase
        .from('challenge_solutions')
        .update(solutionUpdates)
        .eq('challenge_id', id);

      if (solError) {
        const { body, status } = apiErrorPayload(solError, 'Challenge metadata saved, but solution details could not be updated.', 503);
        return NextResponse.json(body, { status });
      }
    }

    revalidatePath('/challenges');
    revalidatePath(`/challenges/${id}`);

    return NextResponse.json({ challenge: updated });
  } catch (cause) {
    const { body, status } = apiErrorPayload(cause, 'Could not update this challenge.', 503);
    return NextResponse.json(body, { status });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Challenge storage is not configured.' }, { status: 503 });
  }

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: 'Invalid challenge ID.' }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Sign in to delete this challenge.' }, { status: 401 });
    }

    const { data: existing, error: fetchError } = await supabase
      .from('challenges')
      .select('id, owner_id')
      .eq('id', id)
      .maybeSingle();

    if (fetchError) {
      const { body, status } = apiErrorPayload(fetchError, 'Could not verify challenge ownership.', 503);
      return NextResponse.json(body, { status });
    }
    if (!existing) {
      return NextResponse.json({ error: 'Challenge not found.' }, { status: 404 });
    }
    if (existing.owner_id !== user.id) {
      return NextResponse.json({ error: 'Only the challenge author can delete this challenge.' }, { status: 403 });
    }

    const { error: deleteError } = await supabase
      .from('challenges')
      .delete()
      .eq('id', id)
      .eq('owner_id', user.id);

    if (deleteError) {
      const { body, status } = apiErrorPayload(deleteError, 'Could not delete this challenge.', 503);
      return NextResponse.json(body, { status });
    }

    revalidatePath('/challenges');
    revalidatePath(`/challenges/${id}`);

    return NextResponse.json({ deleted: true, id });
  } catch (cause) {
    const { body, status } = apiErrorPayload(cause, 'Could not delete this challenge.', 503);
    return NextResponse.json(body, { status });
  }
}
