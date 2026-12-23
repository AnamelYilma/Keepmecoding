import type { EmailOtpType } from '@supabase/supabase-js';
import { NextRequest, NextResponse, connection } from 'next/server';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { safeDestination } from '@/lib/utils';

function resolveRedirectOrigin(request: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/$/, '');
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0].trim();
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim() || 'https';
  if (forwardedHost) return `${forwardedProto}://${forwardedHost}`;
  return new URL(request.url).origin;
}

// Email templates pass next={{ .RedirectTo }}, our own callback URL with the real destination inside it.
function destinationFrom(next: string | null, origin: string): string {
  if (next?.startsWith(`${origin}/auth/callback`)) {
    return safeDestination(new URL(next).searchParams.get('next'));
  }
  return safeDestination(next);
}

export async function GET(request: NextRequest) {
  await connection();
  const origin = resolveRedirectOrigin(request);
  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/auth/link-error`);
  }

  const { searchParams } = new URL(request.url);
  const destination = destinationFrom(searchParams.get('next'), origin);
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const code = searchParams.get('code');

  const isReset = destination.startsWith('/reset-password') || type === 'recovery';

  try {
    const supabase = await createSupabaseServerClient();

    if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      if (!error) return NextResponse.redirect(`${origin}${destination}`);
    } else if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(`${origin}${destination}`);
    }

    // A second click on a used link: the person is already signed in, so there is nothing to fix.
    if (!isReset) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) return NextResponse.redirect(`${origin}${destination}`);
    }
  } catch (err) {
    console.error('[Auth callback] Verification failed:', err instanceof Error ? err.message : 'unknown');
  }

  if (isReset) return NextResponse.redirect(`${origin}/auth/link-error?type=reset`);
  // Supabase sends a code only after it accepted the link. The email is confirmed even when this browser
  // cannot finish the sign-in, for example when the email opened in a different browser.
  if (code) return NextResponse.redirect(`${origin}/login?confirmed=1&next=${encodeURIComponent(destination)}`);
  return NextResponse.redirect(`${origin}/auth/link-error`);
}
