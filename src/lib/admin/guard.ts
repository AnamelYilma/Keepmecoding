import { NextResponse } from 'next/server';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { apiErrorPayload } from '@/lib/errors';

/** The admin functions check the role in the database and answer 42501 to everyone else. */
export function adminFailure(error: unknown, fallback: string) {
  if ((error as { code?: string } | null)?.code === '42501') {
    return NextResponse.json({ error: 'Only the site admin can do this.' }, { status: 403 });
  }
  const { body, status } = apiErrorPayload(error, fallback);
  return NextResponse.json(body, { status });
}

/** First line of every admin API route: a signed-in admin, or the response to send back. */
export async function requireAdminApi() {
  if (!isSupabaseConfigured()) {
    return { response: NextResponse.json({ error: 'Storage not configured' }, { status: 503 }) };
  }
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { response: NextResponse.json({ error: 'Sign in required.' }, { status: 401 }) };

  const { data: isAdmin, error } = await supabase.rpc('is_site_admin');
  if (error) return { response: adminFailure(error, 'Could not check your access.') };
  if (isAdmin !== true) return { response: adminFailure({ code: '42501' }, '') };
  return { supabase, user };
}
