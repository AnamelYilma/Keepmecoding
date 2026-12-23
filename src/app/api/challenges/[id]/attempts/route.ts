import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/challenges/schemas';
import { apiErrorPayload } from '@/lib/errors';

export async function POST(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Challenge storage is not configured.' }, { status: 503 });

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: 'Invalid challenge ID.' }, { status: 400 });
    }
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Sign in to try a challenge.' }, { status: 401 });

    const { error } = await supabase.from('challenge_attempts').insert({
      challenge_id: id,
      solver_id: user.id,
    });
    if (error && error.code !== '23505') {
      const { body, status } = apiErrorPayload(error, 'Could not record this challenge attempt.', 400);
      return NextResponse.json(body, { status });
    }

    return NextResponse.json({ started: true });
  } catch (cause) {
    const { body, status } = apiErrorPayload(cause, 'Could not start this challenge.', 503);
    return NextResponse.json(body, { status });
  }
}
