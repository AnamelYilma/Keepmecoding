import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { reportChallengeSchema, uuidSchema } from '@/lib/challenges/schemas';
import { apiErrorPayload } from '@/lib/errors';

// POST /api/challenges/[id]/report - Report a public challenge to the site admin
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Challenge storage is not configured.' }, { status: 503 });

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: 'Invalid challenge ID.' }, { status: 400 });
    }
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Sign in to report a challenge.' }, { status: 401 });

    const parsed = reportChallengeSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid report.' }, { status: 400 });
    }

    // The function checks visibility, ownership and the daily report limit.
    const { data: result, error } = await supabase.rpc('report_challenge', {
      p_challenge_id: id,
      p_reason: parsed.data.reason,
      p_details: parsed.data.details,
    });
    if (error) {
      const { body, status } = apiErrorPayload(error, 'Could not send this report.');
      return NextResponse.json(body, { status });
    }
    if (result === 'limit') {
      return NextResponse.json({ error: 'You have sent 20 reports today. Try again tomorrow.' }, { status: 429 });
    }
    if (result !== 'ok') return NextResponse.json({ error: 'Challenge not found.' }, { status: 404 });
    return NextResponse.json({ reported: true });
  } catch (cause) {
    const { body, status } = apiErrorPayload(cause, 'Could not send this report.');
    return NextResponse.json(body, { status });
  }
}
