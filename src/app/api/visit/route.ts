import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { checkRateLimit, clientIpFromRequest } from '@/lib/rate-limit';
import { guestKey, isBot, recordVisit } from '@/lib/tracking';

// POST /api/visit - Counts a visit. Always answers 204: statistics never disturb the page.
export async function POST(request: NextRequest) {
  const done = new NextResponse(null, { status: 204 });
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const userAgent = request.headers.get('user-agent') ?? '';
  const site = request.headers.get('sec-fetch-site');
  if (!isSupabaseConfigured() || !secret || isBot(userAgent) || (site && site !== 'same-origin')) return done;

  const ip = clientIpFromRequest(request);
  if (!checkRateLimit(`visit:${ip}`, 30, 60_000).allowed) return done;

  try {
    const body = (await request.json().catch(() => null)) as { landing?: unknown } | null;
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    await recordVisit(user?.id ?? null, guestKey(ip, userAgent, secret), body?.landing === true);
  } catch {
    console.warn('[API /api/visit] Visit was not counted.');
  }
  return done;
}
