import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { prepareChallenge } from '@/lib/challenges/prepare';
import { apiErrorPayload } from '@/lib/errors';
import {
  computeCombinedPagination,
  filterBuiltInItems,
  getBuiltInCatalogItems,
  parseLibraryQueryParams,
  sanitizePostgrestSearch,
  sortBuiltInItems,
  type LibraryQueryParams,
  type LibrarySortOption,
} from '@/lib/challenges/libraryQuery';

const publicColumns =
  'id,owner_id,owner_name,title,summary,topic,language,track,level,challenge_type,visibility,reason,learning_goal,created_at';

function applyDbFilters<T extends {
  or: (filter: string) => T;
  eq: (col: string, val: string | number) => T;
  ilike: (col: string, pattern: string) => T;
}>(queryBuilder: T, params: LibraryQueryParams, searchSafe: string): T {
  let q = queryBuilder;
  if (searchSafe) {
    q = q.or(
      `title.ilike.%${searchSafe}%,summary.ilike.%${searchSafe}%,topic.ilike.%${searchSafe}%,owner_name.ilike.%${searchSafe}%`
    );
  }
  if (params.topic) q = q.eq('topic', params.topic);
  if (params.language) q = q.ilike('language', params.language);
  if (params.level !== undefined) q = q.eq('level', params.level);
  if (params.type) q = q.eq('challenge_type', params.type);
  if (
    params.visibility === 'public' ||
    params.visibility === 'private' ||
    params.visibility === 'temporary'
  ) {
    q = q.eq('visibility', params.visibility);
  }
  return q;
}

function applyDbSort<T extends {
  order: (col: string, opts: { ascending: boolean }) => T;
}>(queryBuilder: T, sort: LibrarySortOption): T {
  switch (sort) {
    case 'oldest':
      return queryBuilder
        .order('created_at', { ascending: true })
        .order('id', { ascending: true });
    case 'title_asc':
      return queryBuilder
        .order('title', { ascending: true })
        .order('created_at', { ascending: false });
    case 'level_asc':
      return queryBuilder
        .order('level', { ascending: true })
        .order('created_at', { ascending: false });
    case 'level_desc':
      return queryBuilder
        .order('level', { ascending: false })
        .order('created_at', { ascending: false });
    case 'newest':
    default:
      return queryBuilder
        .order('created_at', { ascending: false })
        .order('id', { ascending: false });
  }
}

export async function GET(request: NextRequest) {
  const params = parseLibraryQueryParams(new URL(request.url).searchParams);
  const allBuiltIns = getBuiltInCatalogItems();

  if (!isSupabaseConfigured()) {
    const filteredBuiltIns =
      params.tab === 'library'
        ? sortBuiltInItems(filterBuiltInItems(allBuiltIns, params), params.sort)
        : [];
    const paging = computeCombinedPagination(filteredBuiltIns.length, 0, params.page, params.limit);
    const items = filteredBuiltIns.slice(paging.builtInStart, paging.builtInEnd);
    return NextResponse.json({
      items,
      challenges: [],
      sharedChallenges: [],
      totalCount: paging.totalCount,
      page: paging.page,
      pageSize: paging.pageSize,
      totalPages: paging.totalPages,
      sort: params.sort,
      tabCounts: { library: allBuiltIns.length, shared: 0, mine: 0 },
      facets: {
        topics: Array.from(new Set(allBuiltIns.map((b) => b.topic))).sort(),
        languages: Array.from(new Set(allBuiltIns.map((b) => b.language))).sort(),
        types: Array.from(new Set(allBuiltIns.map((b) => b.type))).sort(),
      },
      configured: false,
    });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const searchSafe = sanitizePostgrestSearch(params.q);

    // Unauthenticated users have empty mine/shared tabs
    if ((params.tab === 'mine' || params.tab === 'shared') && !user) {
      return NextResponse.json({
        items: [],
        challenges: [],
        sharedChallenges: [],
        totalCount: 0,
        page: 1,
        pageSize: params.limit,
        totalPages: 1,
        tabCounts: { library: allBuiltIns.length, shared: 0, mine: 0 },
        facets: {
          topics: Array.from(new Set(allBuiltIns.map((b) => b.topic))).sort(),
          languages: Array.from(new Set(allBuiltIns.map((b) => b.language))).sort(),
          types: Array.from(new Set(allBuiltIns.map((b) => b.type))).sort(),
        },
        myAttempts: [],
        authorAttempts: [],
        user: null,
        configured: true,
      });
    }

    // Gather shared challenge IDs when authenticated (for tab=shared and tab count)
    let sharedIds: string[] = [];
    if (user) {
      const { data: accessRows } = await supabase
        .from('challenge_access')
        .select('challenge_id')
        .eq('user_id', user.id)
        .limit(500);
      sharedIds = (accessRows ?? []).map((r: { challenge_id: string }) => r.challenge_id);
    }

    // Compute tab counts in parallel
    const [publicCountRes, mineCountRes] = await Promise.all([
      supabase
        .from('challenges')
        .select('id', { count: 'exact', head: true })
        .eq('visibility', 'public'),
      user
        ? supabase
            .from('challenges')
            .select('id', { count: 'exact', head: true })
            .eq('owner_id', user.id)
        : Promise.resolve({ count: 0 }),
    ]);

    const tabCounts = {
      library: allBuiltIns.length + (publicCountRes.count ?? 0),
      shared: sharedIds.length,
      mine: mineCountRes.count ?? 0,
    };

    // Determine built-in and DB counts for the requested tab + filters
    const filteredBuiltIns =
      params.tab === 'library'
        ? sortBuiltInItems(filterBuiltInItems(allBuiltIns, params), params.sort)
        : [];
    // Show newest database challenges ahead of undated built-ins on the main library tab.
    const dbFirst = params.tab === 'library' && params.sort === 'newest';

    const shouldSkipDb =
      (params.tab === 'library' && params.visibility === 'built-in') ||
      (params.tab === 'shared' && sharedIds.length === 0);

    let dbCount = 0;
    if (!shouldSkipDb) {
      let countQuery = supabase
        .from('challenges')
        .select('id', { count: 'exact', head: true });

      if (params.tab === 'library') {
        countQuery = countQuery.eq('visibility', 'public');
      } else if (params.tab === 'mine' && user) {
        countQuery = countQuery.eq('owner_id', user.id);
      } else if (params.tab === 'shared') {
        countQuery = countQuery.in('id', sharedIds);
      }

      countQuery = applyDbFilters(countQuery, params, searchSafe);
      const countRes = await countQuery;
      if (countRes.error) {
        const { body, status } = apiErrorPayload(countRes.error, 'Could not load challenges.', 503);
        return NextResponse.json(body, { status });
      }
      dbCount = countRes.count ?? 0;
    }

    const paging = computeCombinedPagination(
      filteredBuiltIns.length,
      dbCount,
      params.page,
      params.limit,
      dbFirst
    );

    const builtInSlice = filteredBuiltIns.slice(paging.builtInStart, paging.builtInEnd);

    let dbRows: Array<Record<string, unknown>> = [];
    if (!shouldSkipDb && paging.dbNeeded > 0 && dbCount > 0) {
      let rowsQuery = supabase.from('challenges').select(publicColumns);

      if (params.tab === 'library') {
        rowsQuery = rowsQuery.eq('visibility', 'public');
      } else if (params.tab === 'mine' && user) {
        rowsQuery = rowsQuery.eq('owner_id', user.id);
      } else if (params.tab === 'shared') {
        rowsQuery = rowsQuery.in('id', sharedIds);
      }

      rowsQuery = applyDbSort(applyDbFilters(rowsQuery, params, searchSafe), params.sort)
        .range(paging.dbOffset, paging.dbOffset + paging.dbNeeded - 1);

      const rowsRes = await rowsQuery;
      if (rowsRes.error) {
        const { body, status } = apiErrorPayload(rowsRes.error, 'Could not load community challenges.', 503);
        return NextResponse.json(body, { status });
      }
      dbRows = rowsRes.data ?? [];
    }

    // Load facet options from visible DB rows + built-ins (lightweight metadata columns)
    const [facetRes] = await Promise.all([
      supabase
        .from('challenges')
        .select('topic,language,challenge_type')
        .or(user ? `visibility.eq.public,owner_id.eq.${user.id}` : 'visibility.eq.public')
        .limit(500),
    ]);

    const topicSet = new Set(allBuiltIns.map((b) => b.topic));
    const languageSet = new Set(allBuiltIns.map((b) => b.language));
    const typeSet = new Set(allBuiltIns.map((b) => b.type));
    for (const row of facetRes.data ?? []) {
      if (typeof row.topic === 'string' && row.topic) topicSet.add(row.topic);
      if (typeof row.language === 'string' && row.language) languageSet.add(row.language);
      if (typeof row.challenge_type === 'string' && row.challenge_type) typeSet.add(row.challenge_type);
    }

    let userProfile: { id: string; email?: string; name: string } | null = null;
    let myAttempts: { challenge_id: string; started_at: string; completed_at: string | null }[] = [];
    let authorAttempts: {
      challenge_id: string;
      solver_id: string;
      solver_name: string;
      started_at: string;
      completed_at: string | null;
    }[] = [];

    if (user) {
      userProfile = {
        id: user.id,
        email: user.email,
        name:
          (user.user_metadata?.full_name as string) ||
          user.email?.split('@')[0] ||
          'KeepCoding developer',
      };

      const visibleDbIds = dbRows.map((row) => row.id as string).filter(Boolean);
      const ownedIds = dbRows
        .filter((row) => row.owner_id === user.id)
        .map((row) => row.id as string);

      try {
        const [attemptsRes, authorAttemptsRes] = await Promise.allSettled([
          visibleDbIds.length > 0
            ? supabase
                .from('challenge_attempts')
                .select('challenge_id,started_at,completed_at')
                .eq('solver_id', user.id)
                .in('challenge_id', visibleDbIds)
            : Promise.resolve({ data: [], error: null }),
          ownedIds.length > 0
            ? supabase
                .from('challenge_attempts')
                .select('challenge_id,solver_id,started_at,completed_at')
                .in('challenge_id', ownedIds)
                .limit(500)
            : Promise.resolve({ data: [], error: null }),
        ]);

        if (attemptsRes.status === 'fulfilled' && attemptsRes.value.data) {
          myAttempts = attemptsRes.value.data;
        }
        if (authorAttemptsRes.status === 'fulfilled' && authorAttemptsRes.value.data) {
          const rawAuthorAttempts = authorAttemptsRes.value.data as {
            challenge_id: string;
            solver_id: string;
            started_at: string;
            completed_at: string | null;
          }[];
          const activeOwnedIds = Array.from(new Set(rawAuthorAttempts.map((r) => r.challenge_id))).slice(0, 25);
          const rpcResults = await Promise.allSettled(
            activeOwnedIds.map(async (challengeId) => {
              const { data: rows, error: rpcError } = await supabase.rpc('get_challenge_attempts', {
                p_challenge_id: challengeId,
              });
              if (rpcError || !Array.isArray(rows)) return null;
              return rows.map((row: {
                solver_id: string;
                solver_name: string;
                started_at: string;
                completed_at: string | null;
              }) => ({
                challenge_id: challengeId,
                solver_id: row.solver_id,
                solver_name: row.solver_name || 'KeepCoding developer',
                started_at: row.started_at,
                completed_at: row.completed_at,
              }));
            })
          );

          const byChallenge = new Map<string, typeof authorAttempts>();
          rpcResults.forEach((res, idx) => {
            if (res.status === 'fulfilled' && res.value) {
              byChallenge.set(activeOwnedIds[idx], res.value);
            }
          });

          authorAttempts = rawAuthorAttempts.map((row) => {
            const enriched = byChallenge.get(row.challenge_id)?.find((item) => item.solver_id === row.solver_id);
            return enriched ?? { ...row, solver_name: 'KeepCoding developer' };
          });
        }
      } catch (auxError) {
        console.warn('[API /api/challenges GET] Failed to fetch attempt metadata:', auxError);
      }
    }

    const mappedDbItems = dbRows.map((row) => ({
      id: String(row.id),
      ownerId: String(row.owner_id),
      ownerName: String(row.owner_name || 'KeepCoding developer'),
      title: String(row.title),
      summary: String(row.summary),
      topic: String(row.topic),
      language: String(row.language),
      level: Number(row.level),
      type: String(row.challenge_type),
      visibility: row.visibility as 'public' | 'private' | 'temporary',
      reason: typeof row.reason === 'string' ? row.reason : '',
      learningGoal: typeof row.learning_goal === 'string' ? row.learning_goal : '',
      createdAt: typeof row.created_at === 'string' ? row.created_at : undefined,
    }));

    return NextResponse.json({
      items: dbFirst ? [...mappedDbItems, ...builtInSlice] : [...builtInSlice, ...mappedDbItems],
      challenges: dbRows,
      sharedChallenges: params.tab === 'shared' ? dbRows : [],
      totalCount: paging.totalCount,
      page: paging.page,
      pageSize: paging.pageSize,
      totalPages: paging.totalPages,
      sort: params.sort,
      tabCounts,
      facets: {
        topics: Array.from(topicSet).sort(),
        languages: Array.from(languageSet).sort(),
        types: Array.from(typeSet).sort(),
      },
      myAttempts,
      authorAttempts,
      user: userProfile,
      configured: true,
    });
  } catch (cause) {
    console.error('[API /api/challenges GET] Unexpected error:', cause);
    const { body, status } = apiErrorPayload(cause, 'Could not load challenges.', 503);
    return NextResponse.json(body, { status });
  }
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Challenge storage is not configured.' }, { status: 503 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Sign in to save a challenge.' }, { status: 401 });

    let payload: Record<string, unknown>;
    try {
      const raw: unknown = await request.json();
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
      }
      payload = raw as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const prepared = prepareChallenge(payload);
    if (!prepared.ok) {
      return NextResponse.json(
        { error: prepared.error, validationErrors: prepared.validationErrors },
        { status: prepared.status }
      );
    }

    const { reference, explanation, sources, solverChallenge, ...fields } = prepared.challenge;
    const fullName = typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name.trim().slice(0, 80)
      : '';

    const { data: saved, error: saveError } = await supabase
      .from('challenges')
      .insert({
        owner_id: user.id,
        owner_name: fullName || 'KeepCoding developer',
        title: fields.title,
        summary: fields.summary,
        topic: fields.topic,
        language: fields.language,
        track: fields.track,
        level: fields.level,
        challenge_type: fields.challengeType,
        visibility: fields.visibility,
        challenge: solverChallenge,
        reason: fields.reason,
        learning_goal: fields.learningGoal,
      })
      .select('id')
      .single();

    if (saveError || !saved) {
      const { body, status } = apiErrorPayload(saveError, 'Could not store this challenge. Please retry.');
      return NextResponse.json(body, { status });
    }

    const { error: solutionError } = await supabase.from('challenge_solutions').insert({
      challenge_id: saved.id,
      reference_solution: reference,
      author_explanation: explanation,
      source_urls: sources,
    });

    if (solutionError) {
      await supabase.from('challenges').delete().eq('id', saved.id).eq('owner_id', user.id);
      const { body, status } = apiErrorPayload(solutionError, 'Could not save the reference solution. Challenge discarded.');
      return NextResponse.json(body, { status });
    }

    revalidatePath('/challenges');
    return NextResponse.json({ id: saved.id }, { status: 201 });
  } catch (cause) {
    const { body, status } = apiErrorPayload(cause, 'Could not save challenge.');
    return NextResponse.json(body, { status });
  }
}
