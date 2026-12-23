import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { normalizeSources, type ChallengeLearning } from '@/lib/challenges/library';
import { uuidSchema } from '@/lib/challenges/schemas';
import { apiErrorPayload } from '@/lib/errors';

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Challenge storage is not configured.' }, { status: 503 });

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: 'Invalid challenge ID.' }, { status: 400 });
    }
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Sign in to view the explanation.' }, { status: 401 });

    const { data: challenge, error: challengeError } = await supabase
      .from('challenges')
      .select('owner_id')
      .eq('id', id)
      .maybeSingle();
    if (challengeError) {
      const { body, status } = apiErrorPayload(challengeError, 'Could not load this challenge.', 503);
      return NextResponse.json(body, { status });
    }
    if (!challenge) return NextResponse.json({ error: 'Challenge not found.' }, { status: 404 });

    const isOwner = challenge.owner_id === user.id;
    if (!isOwner) {
      const { data: attempt, error: attemptError } = await supabase
        .from('challenge_attempts')
        .select('completed_at')
        .eq('challenge_id', id)
        .eq('solver_id', user.id)
        .maybeSingle();
      if (attemptError) {
        const { body, status } = apiErrorPayload(attemptError, 'Could not verify challenge completion.', 503);
        return NextResponse.json(body, { status });
      }
      if (!attempt?.completed_at) {
        return NextResponse.json({ error: 'Finish the challenge before viewing its solution.' }, { status: 403 });
      }
      if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
        return NextResponse.json({ error: 'Solution storage is not configured.' }, { status: 503 });
      }
    }

    const storage = isOwner ? supabase : createSupabaseAdminClient();
    const { data: solution, error } = await storage
      .from('challenge_solutions')
      .select('reference_solution,author_explanation,source_urls')
      .eq('challenge_id', id)
      .maybeSingle();
    if (error) {
      const { body, status } = apiErrorPayload(error, 'Could not load the solution.', 503);
      return NextResponse.json(body, { status });
    }
    if (!solution) return NextResponse.json({ error: 'Solution not found.' }, { status: 404 });

    const learning: ChallengeLearning = {
      explanation: solution.author_explanation,
      sources: normalizeSources(solution.source_urls) ?? [],
      referenceSolution: solution.reference_solution,
    };
    return NextResponse.json({ learning });
  } catch (cause) {
    const { body, status } = apiErrorPayload(cause, 'Could not load the solution.', 503);
    return NextResponse.json(body, { status });
  }
}
