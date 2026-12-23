import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { apiErrorPayload } from '@/lib/errors';
import { uuidSchema } from '@/lib/challenges/schemas';
import {
  historyQuerySchema,
  postHistoryBodySchema,
  type HistoryRecordInput,
} from '@/lib/history/schemas';

const historyColumns =
  'id,client_record_id,challenge_id,builtin_id,track,track_name,level,challenge_type,task_title,verdict,language,completed_at';

function toDbRow(userId: string, item: HistoryRecordInput) {
  const completedAt =
    item.timestamp && Number.isFinite(item.timestamp)
      ? new Date(item.timestamp).toISOString()
      : new Date().toISOString();

  return {
    user_id: userId,
    client_record_id: item.clientRecordId ?? null,
    challenge_id: item.challengeId ?? null,
    builtin_id: item.builtinId ?? null,
    track: item.track,
    track_name: item.trackName ?? null,
    level: item.level,
    challenge_type: item.type,
    task_title: item.taskTitle.slice(0, 200),
    verdict: item.verdict,
    language: item.language,
    completed_at: completedAt,
  };
}

function mapDbRowToClient(row: Record<string, unknown>) {
  const completedAt = typeof row.completed_at === 'string' ? row.completed_at : new Date().toISOString();
  return {
    id: String(row.id),
    clientRecordId: typeof row.client_record_id === 'string' ? row.client_record_id : undefined,
    challengeId: typeof row.challenge_id === 'string' ? row.challenge_id : undefined,
    builtinId: typeof row.builtin_id === 'string' ? row.builtin_id : undefined,
    timestamp: new Date(completedAt).getTime(),
    completedAt,
    track: Number(row.track),
    trackName: typeof row.track_name === 'string' ? row.track_name : undefined,
    level: Number(row.level),
    type: String(row.challenge_type),
    taskTitle: String(row.task_title),
    verdict: String(row.verdict) as 'PASS' | 'PARTIAL' | 'FAIL',
    language: String(row.language),
  };
}

// GET /api/history - Fetch paginated practice history and stats for signed-in user
export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'History storage is not configured.' }, { status: 503 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Sign in to view account history.' }, { status: 401 });
    }

    const searchParams = new URL(request.url).searchParams;
    const parsedQuery = historyQuerySchema.safeParse({
      page: searchParams.get('page') ?? undefined,
      limit: searchParams.get('limit') ?? undefined,
      verdict: searchParams.get('verdict') || undefined,
      language: searchParams.get('language') || undefined,
    });

    if (!parsedQuery.success) {
      return NextResponse.json({ error: 'Invalid history query parameters.' }, { status: 400 });
    }

    const { page, limit, verdict, language } = parsedQuery.data;
    const offset = (page - 1) * limit;

    let query = supabase
      .from('practice_history')
      .select(historyColumns, { count: 'exact' })
      .eq('user_id', user.id);

    if (verdict) query = query.eq('verdict', verdict);
    if (language) query = query.ilike('language', language);

    const [rowsRes, statsRes] = await Promise.all([
      query.order('completed_at', { ascending: false }).range(offset, offset + limit - 1),
      supabase
        .from('practice_history')
        .select('verdict,track,language')
        .eq('user_id', user.id)
        .limit(1000),
    ]);

    if (rowsRes.error) {
      const { body, status } = apiErrorPayload(rowsRes.error, 'Could not load practice history.', 503);
      return NextResponse.json(body, { status });
    }
    if (statsRes.error) {
      console.warn('[API /api/history GET] Stats query failed:', statsRes.error.code ?? 'unknown');
    }

    const allStatsRows = (statsRes.data ?? []) as Array<{
      verdict: string;
      track: number;
      language: string;
    }>;
    const totalAll = allStatsRows.length;
    const passCount = allStatsRows.filter((r) => r.verdict === 'PASS').length;
    const passRate = totalAll > 0 ? Math.round((passCount / totalAll) * 100) : 0;
    const uniqueTracks = Array.from(new Set(allStatsRows.map((r) => r.track))).sort((a, b) => a - b);
    const languages = Array.from(new Set(allStatsRows.map((r) => r.language))).sort();

    const totalCount = rowsRes.count ?? 0;
    const totalPages = Math.max(1, Math.ceil(totalCount / limit));

    return NextResponse.json({
      records: (rowsRes.data ?? []).map((row) => mapDbRowToClient(row as Record<string, unknown>)),
      totalCount,
      page,
      pageSize: limit,
      totalPages,
      stats: {
        total: totalAll,
        passCount,
        passRate,
        uniqueTracks,
      },
      facets: { languages },
    });
  } catch (cause) {
    const { body, status } = apiErrorPayload(cause, 'Could not load practice history.', 503);
    return NextResponse.json(body, { status });
  }
}

// POST /api/history - Record a finished attempt or migrate local history batch
export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'History storage is not configured.' }, { status: 503 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Sign in to save practice history.' }, { status: 401 });
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const parsed = postHistoryBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid history record payload.' },
        { status: 400 }
      );
    }

    const inputs = 'records' in parsed.data ? parsed.data.records : [parsed.data];
    const rowsWithClientId = inputs.filter((r) => Boolean(r.clientRecordId)).map((r) => toDbRow(user.id, r));
    const rowsWithoutClientId = inputs.filter((r) => !r.clientRecordId).map((r) => toDbRow(user.id, r));

    const savedRows: Array<Record<string, unknown>> = [];

    if (rowsWithClientId.length > 0) {
      const { data, error } = await supabase
        .from('practice_history')
        .upsert(rowsWithClientId, { onConflict: 'user_id,client_record_id', ignoreDuplicates: true })
        .select(historyColumns);

      if (error) {
        const { body, status } = apiErrorPayload(error, 'Could not save practice history.', 503);
        return NextResponse.json(body, { status });
      }
      if (data) savedRows.push(...(data as Array<Record<string, unknown>>));
    }

    if (rowsWithoutClientId.length > 0) {
      const { data, error } = await supabase
        .from('practice_history')
        .insert(rowsWithoutClientId)
        .select(historyColumns);

      if (error) {
        const { body, status } = apiErrorPayload(error, 'Could not save practice history.', 503);
        return NextResponse.json(body, { status });
      }
      if (data) savedRows.push(...(data as Array<Record<string, unknown>>));
    }

    return NextResponse.json(
      {
        records: savedRows.map(mapDbRowToClient),
        insertedCount: savedRows.length,
      },
      { status: 201 }
    );
  } catch (cause) {
    const { body, status } = apiErrorPayload(cause, 'Could not save practice history.', 503);
    return NextResponse.json(body, { status });
  }
}

// DELETE /api/history - Delete a single history record (?id=) or clear all history for current user
export async function DELETE(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'History storage is not configured.' }, { status: 503 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Sign in to clear practice history.' }, { status: 401 });
    }

    const idParam = new URL(request.url).searchParams.get('id');
    if (idParam) {
      if (!uuidSchema.safeParse(idParam).success) {
        return NextResponse.json({ error: 'Invalid history record ID.' }, { status: 400 });
      }

      const { data: deleted, error } = await supabase
        .from('practice_history')
        .delete()
        .eq('id', idParam)
        .eq('user_id', user.id)
        .select('id')
        .maybeSingle();

      if (error) {
        const { body, status } = apiErrorPayload(error, 'Could not delete history entry.', 503);
        return NextResponse.json(body, { status });
      }
      if (!deleted) {
        return NextResponse.json({ error: 'History entry not found.' }, { status: 404 });
      }
      return NextResponse.json({ deleted: true, id: deleted.id });
    }

    const { error } = await supabase
      .from('practice_history')
      .delete()
      .eq('user_id', user.id);

    if (error) {
      const { body, status } = apiErrorPayload(error, 'Could not clear practice history.', 503);
      return NextResponse.json(body, { status });
    }

    return NextResponse.json({ deleted: true });
  } catch (cause) {
    const { body, status } = apiErrorPayload(cause, 'Could not clear practice history.', 503);
    return NextResponse.json(body, { status });
  }
}
