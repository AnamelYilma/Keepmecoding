import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/challenges/schemas';
import { SAMPLE_CHALLENGES } from '@/lib/sample-challenges';
import { checkRateLimit } from '@/lib/rate-limit';
import { apiErrorPayload } from '@/lib/errors';
import { recordPracticeEvent } from '@/lib/tracking';

const openSchema = z
  .object({
    challengeId: uuidSchema.optional(),
    builtinId: z.string().max(120).optional(),
    language: z.string().max(60).optional(),
  })
  .strict();

// POST /api/practice/open - Records that the signed-in user opened a challenge in the editor
export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Storage not configured' }, { status: 503 });
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });

    const parsed = openSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
    if (!checkRateLimit(`practice-open:${user.id}`, 30, 60_000).allowed) {
      return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
    }

    const { challengeId, builtinId } = parsed.data;
    let { language } = parsed.data;
    if (challengeId) {
      // Row level security decides which challenges this user may open.
      const { data, error } = await supabase.from('challenges').select('language').eq('id', challengeId).maybeSingle();
      if (error) throw error;
      if (!data) return NextResponse.json({ error: 'Challenge not found.' }, { status: 404 });
      language = data.language;
    } else if (builtinId) {
      const builtin = SAMPLE_CHALLENGES.find((sample) => sample.id === builtinId);
      if (!builtin) return NextResponse.json({ error: 'Challenge not found.' }, { status: 404 });
      language = builtin.language;
    }
    await recordPracticeEvent({ userId: user.id, challengeId, builtinId: challengeId ? null : builtinId, language, event: 'open' });
    return NextResponse.json({ recorded: true });
  } catch (cause) {
    const { body, status } = apiErrorPayload(cause, 'Could not record this practice.', 503);
    return NextResponse.json(body, { status });
  }
}
