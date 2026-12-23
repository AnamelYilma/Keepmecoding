import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { resolveReportsSchema } from '@/lib/challenges/schemas';
import { apiErrorPayload } from '@/lib/errors';

// Both functions check the admin role in the database and answer 42501 to everyone else.
function failure(error: { code?: string }, fallback: string) {
  if (error.code === '42501') return NextResponse.json({ error: 'Only the site admin can do this.' }, { status: 403 });
  const { body, status } = apiErrorPayload(error, fallback);
  return NextResponse.json(body, { status });
}

// GET /api/admin/reports - Reported and hidden challenges
export async function GET() {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Storage not configured' }, { status: 503 });
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });

    const { data, error } = await supabase.rpc('admin_list_reports');
    if (error) return failure(error, 'Could not load reports.');
    return NextResponse.json({ items: data ?? [] });
  } catch (cause) {
    return failure(cause as { code?: string }, 'Could not load reports.');
  }
}

// POST /api/admin/reports - Hide, unhide, or dismiss the reports of one challenge
export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Storage not configured' }, { status: 503 });
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });

    const parsed = resolveReportsSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });

    const { data: found, error } = await supabase.rpc('admin_resolve_reports', {
      p_challenge_id: parsed.data.challengeId,
      p_action: parsed.data.action,
    });
    if (error) return failure(error, 'Could not update this challenge.');
    if (!found) return NextResponse.json({ error: 'Challenge not found.' }, { status: 404 });
    revalidatePath('/challenges');
    return NextResponse.json({ done: true });
  } catch (cause) {
    return failure(cause as { code?: string }, 'Could not update this challenge.');
  }
}
