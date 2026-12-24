import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { adminFailure, requireAdminApi } from '@/lib/admin/guard';
import { patchChallengeSchema, uuidSchema } from '@/lib/challenges/schemas';
import { buildChallengeUpdates } from '@/lib/challenges/updates';

type Context = { params: Promise<{ id: string }> };

const notFound = () => NextResponse.json({ error: 'Challenge not found, or it is private.' }, { status: 404 });

// PATCH /api/admin/challenges/[id] - Edit a public challenge
export async function PATCH(request: NextRequest, context: Context) {
  try {
    const access = await requireAdminApi();
    if (access.response) return access.response;
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) return notFound();

    const parsed = patchChallengeSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid request.' }, { status: 400 });
    }
    if (parsed.data.visibility !== undefined) {
      return NextResponse.json({ error: 'Only the author can change who sees a challenge. Hide it instead.' }, { status: 400 });
    }
    const updates = buildChallengeUpdates(parsed.data);
    if (!updates.ok) {
      return NextResponse.json({ error: updates.error, validationErrors: updates.validationErrors }, { status: 400 });
    }

    const { data: found, error } = await access.supabase.rpc('admin_update_challenge', {
      p_id: id,
      p_challenge: updates.challenge,
      p_solution: updates.solution,
    });
    if (error) return adminFailure(error, 'Could not save this challenge.');
    if (!found) return notFound();
    revalidatePath('/challenges');
    revalidatePath(`/challenges/${id}`);
    return NextResponse.json({ done: true });
  } catch (cause) {
    return adminFailure(cause, 'Could not save this challenge.');
  }
}

// DELETE /api/admin/challenges/[id] - Delete a public challenge for good
export async function DELETE(_request: NextRequest, context: Context) {
  try {
    const access = await requireAdminApi();
    if (access.response) return access.response;
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) return notFound();

    const { data: found, error } = await access.supabase.rpc('admin_delete_challenge', { p_id: id });
    if (error) return adminFailure(error, 'Could not delete this challenge.');
    if (!found) return notFound();
    revalidatePath('/challenges');
    revalidatePath(`/challenges/${id}`);
    return NextResponse.json({ done: true });
  } catch (cause) {
    return adminFailure(cause, 'Could not delete this challenge.');
  }
}
