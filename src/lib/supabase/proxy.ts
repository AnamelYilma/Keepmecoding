import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { safeDestination } from '@/lib/utils';

function buildRedirectWithCookies(
  request: NextRequest,
  pathname: string,
  search: string,
  sourceResponse: NextResponse
) {
  const redirectUrl = request.nextUrl.clone();
  redirectUrl.pathname = pathname;
  redirectUrl.search = search;
  const redirectResponse = NextResponse.redirect(redirectUrl);
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });
  return redirectResponse;
}

export async function updateSupabaseSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) return response;

  // These GET handlers verify the user and refresh session cookies themselves.
  if (request.method === 'GET' && /^\/api\/challenges(?:\/[^/]+)?$/.test(request.nextUrl.pathname)) {
    return response;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  let user = null;
  let authLookupFailed = false;
  try {
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();
    user = authUser;
  } catch {
    authLookupFailed = true;
    // Allow public routes to render and avoid kicking cookie-holding users to /login during brief outages.
  }

  const pathname = request.nextUrl.pathname;
  const hasAuthCookie = request.cookies.getAll().some((c) => c.name.startsWith('sb-') && c.name.includes('auth-token'));

  // 1. Authenticated users cannot view login, signup, or forgot-password (redirect to next or /challenges)
  const isAuthPage =
    pathname === '/login' ||
    pathname === '/signup' ||
    pathname === '/forgot-password';

  if (user && (isAuthPage || pathname === '/')) {
    const target = isAuthPage
      ? safeDestination(request.nextUrl.searchParams.get('next'))
      : '/challenges';
    const targetUrl = new URL(target, 'http://localhost');
    return buildRedirectWithCookies(request, targetUrl.pathname, targetUrl.search, response);
  }

  // 2. Unauthenticated visitors cannot view practice or account pages (redirect to /login?next=...)
  const isProtectedPage =
    pathname.startsWith('/challenges') ||
    pathname.startsWith('/studio') ||
    pathname.startsWith('/prompt') ||
    pathname.startsWith('/history') ||
    pathname.startsWith('/settings') ||
    pathname.startsWith('/admin');

  if (!user && isProtectedPage && !(authLookupFailed && hasAuthCookie)) {
    const nextPath = `${pathname}${request.nextUrl.search}`;
    return buildRedirectWithCookies(request, '/login', `?next=${encodeURIComponent(nextPath)}`, response);
  }

  return response;
}
