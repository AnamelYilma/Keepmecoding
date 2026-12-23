import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/challenges/schemas';
import { apiErrorPayload } from '@/lib/errors';

// DELETE /api/agent-keys/[id] - Revoke a key. It stops working on the agent's next call.
export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Storage not configured' }, { status: 503 });
  }

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: 'Invalid key ID.' }, { status: 400 });
    }
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });

    const { data, error } = await supabase
      .from('agent_api_keys')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', user.id)
      .is('revoked_at', null)
      .select('id')
      .maybeSingle();

    if (error) {
      const { body, status } = apiErrorPayload(error, 'Could not revoke the key.');
      return NextResponse.json(body, { status });
    }
    if (!data) return NextResponse.json({ error: 'Key not found or already revoked.' }, { status: 404 });
    return NextResponse.json({ revoked: true });
  } catch (cause) {
    const { body, status } = apiErrorPayload(cause, 'Could not revoke the key.');
    return NextResponse.json(body, { status });
  }
}
