import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { USER_AI_KEY_HEADER, isAiKeyFormat, isRejectedKey } from '@/lib/ai-key';
import { checkRateLimit, clientIpFromRequest } from '@/lib/rate-limit';
import { apiErrorPayload } from '@/lib/errors';

// POST /api/ai-key - Asks Google whether a user's own Gemini key works. The key is not stored or logged.
export async function POST(request: NextRequest) {
  try {
    let rateKey = `ai-key:ip:${clientIpFromRequest(request)}`;
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return NextResponse.json({ error: 'Sign in to test a key.' }, { status: 401 });
      rateKey = `ai-key:user:${user.id}`;
    }
    const rate = checkRateLimit(rateKey, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many tests. Wait a minute and try again.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    const key = request.headers.get(USER_AI_KEY_HEADER)?.trim() ?? '';
    if (!isAiKeyFormat(key)) {
      return NextResponse.json({ error: 'This does not look like a Gemini key. Copy the whole key and try again.' }, { status: 400 });
    }

    // Listing models checks the key without spending any of its AI allowance.
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', {
      headers: { 'x-goog-api-key': key },
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return NextResponse.json({ valid: true });
    if (isRejectedKey(res.status, await res.text())) {
      return NextResponse.json({ error: 'Google did not accept this key. Check it in Google AI Studio.' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Google could not check this key right now. Try again in a moment.' }, { status: 503 });
  } catch (cause) {
    const { body, status } = apiErrorPayload(cause, 'Could not test this key right now.', 503);
    return NextResponse.json(body, { status });
  }
}
