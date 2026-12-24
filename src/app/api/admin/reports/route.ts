import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { adminFailure, requireAdminApi } from '@/lib/admin/guard';
import { resolveReportsSchema } from '@/lib/challenges/schemas';

// GET /api/admin/reports - Reported and hidden challenges
export async function GET() {
  try {
    const access = await requireAdminApi();
    if (access.response) return access.response;

    const { data, error } = await access.supabase.rpc('admin_list_reports');
    if (error) return adminFailure(error, 'Could not load reports.');
    return NextResponse.json({ items: data ?? [] });
  } catch (cause) {
    return adminFailure(cause, 'Could not load reports.');
  }
}

// POST /api/admin/reports - Hide, unhide, or dismiss the reports of one challenge
export async function POST(request: NextRequest) {
  try {
    const access = await requireAdminApi();
    if (access.response) return access.response;

    const parsed = resolveReportsSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });

    const { data: found, error } = await access.supabase.rpc('admin_resolve_reports', {
      p_challenge_id: parsed.data.challengeId,
      p_action: parsed.data.action,
    });
    if (error) return adminFailure(error, 'Could not update this challenge.');
    if (!found) return NextResponse.json({ error: 'Challenge not found, or it is private.' }, { status: 404 });
    revalidatePath('/challenges');
    return NextResponse.json({ done: true });
  } catch (cause) {
    return adminFailure(cause, 'Could not update this challenge.');
  }
}
