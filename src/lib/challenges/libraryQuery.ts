import { z } from 'zod';
import { SAMPLE_CHALLENGES } from '@/lib/sample-challenges';
import { validateRawChallenge } from '@/lib/parser/challenge-validator';

export type LibraryTab = 'library' | 'shared' | 'mine';
export type LibraryVisibilityFilter = 'all' | 'built-in' | 'public' | 'private' | 'temporary';

export interface LibraryQueryParams {
  tab: LibraryTab;
  q: string;
  topic: string;
  language: string;
  level?: number;
  type: string;
  visibility: LibraryVisibilityFilter;
  page: number;
  limit: number;
}

export interface BuiltInCatalogItem {
  id: string;
  title: string;
  summary: string;
  topic: string;
  language: string;
  level: number;
  type: string;
  visibility: 'built-in';
  ownerName: 'KeepCoding';
}

const libraryQueryInputSchema = z.object({
  tab: z.enum(['library', 'shared', 'mine']).optional(),
  q: z.string().trim().max(100).optional(),
  topic: z.string().trim().max(80).optional(),
  language: z.string().trim().max(40).optional(),
  level: z.string().trim().optional(),
  type: z.string().trim().max(40).optional(),
  visibility: z.enum(['all', 'built-in', 'public', 'private', 'temporary']).optional(),
  page: z.string().trim().optional(),
  limit: z.string().trim().optional(),
});

/** Parses and clamps URL search parameters for the challenge library API. */
export function parseLibraryQueryParams(searchParams: URLSearchParams): LibraryQueryParams {
  const raw = libraryQueryInputSchema.safeParse({
    tab: searchParams.get('tab') ?? undefined,
    q: searchParams.get('q') ?? undefined,
    topic: searchParams.get('topic') ?? undefined,
    language: searchParams.get('language') ?? undefined,
    level: searchParams.get('level') ?? undefined,
    type: searchParams.get('type') ?? undefined,
    visibility: searchParams.get('visibility') ?? undefined,
    page: searchParams.get('page') ?? undefined,
    limit: searchParams.get('limit') ?? undefined,
  });

  const data = raw.success ? raw.data : {};
  const parsedLevel = data.level ? Number(data.level) : NaN;
  const level =
    Number.isInteger(parsedLevel) && parsedLevel >= 1 && parsedLevel <= 12
      ? parsedLevel
      : undefined;

  const parsedPage = data.page ? Number(data.page) : 1;
  const page =
    Number.isInteger(parsedPage) && parsedPage >= 1 && parsedPage <= 1000
      ? parsedPage
      : 1;

  const parsedLimit = data.limit ? Number(data.limit) : 20;
  const limit =
    Number.isInteger(parsedLimit) && parsedLimit >= 1 && parsedLimit <= 50
      ? parsedLimit
      : 20;

  return {
    tab: data.tab ?? 'library',
    q: data.q ?? '',
    topic: data.topic ?? '',
    language: data.language ?? '',
    level,
    type: data.type ?? '',
    visibility: data.visibility ?? 'all',
    page,
    limit,
  };
}

/** Strips PostgREST filter control characters so user search text cannot break .or() expressions. */
export function sanitizePostgrestSearch(query: string): string {
  return query
    .replace(/[,()*%_\\"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

let cachedBuiltIns: BuiltInCatalogItem[] | null = null;

/** Returns cached metadata for all 60 built-in curriculum challenges. */
export function getBuiltInCatalogItems(): BuiltInCatalogItem[] {
  if (cachedBuiltIns) return cachedBuiltIns;

  cachedBuiltIns = SAMPLE_CHALLENGES.flatMap((sample) => {
    const parsed = validateRawChallenge(sample.raw).challenge;
    if (!parsed) return [];
    return [
      {
        id: `builtin:${sample.id}`,
        title: sample.label.replace(/^Track \d+ \(Level \d+\) - /, ''),
        summary:
          parsed.task.split('\n').filter(Boolean)[0]?.slice(0, 220) ||
          'Built-in KeepCoding challenge.',
        topic: `Track ${sample.track}`,
        language: sample.language,
        level: sample.level,
        type: sample.type,
        visibility: 'built-in' as const,
        ownerName: 'KeepCoding' as const,
      },
    ];
  });

  return cachedBuiltIns;
}

/** Filters built-in challenges with the exact same predicates applied to DB challenges. */
export function filterBuiltInItems(
  items: BuiltInCatalogItem[],
  params: Pick<LibraryQueryParams, 'q' | 'topic' | 'language' | 'level' | 'type' | 'visibility'>
): BuiltInCatalogItem[] {
  if (params.visibility !== 'all' && params.visibility !== 'built-in') {
    return [];
  }

  const needle = params.q.trim().toLowerCase();
  return items.filter((item) => {
    if (params.topic && item.topic !== params.topic) return false;
    if (params.language && item.language.toLowerCase() !== params.language.toLowerCase()) return false;
    if (params.level !== undefined && item.level !== params.level) return false;
    if (params.type && item.type !== params.type) return false;
    if (needle) {
      const searchable = `${item.title} ${item.summary} ${item.topic} ${item.type} ${item.ownerName}`.toLowerCase();
      if (!searchable.includes(needle)) return false;
    }
    return true;
  });
}

/** Computes pagination slices across leading built-in items and trailing database rows. */
export function computeCombinedPagination(
  builtInCount: number,
  dbCount: number,
  page: number,
  limit: number
) {
  const totalCount = builtInCount + dbCount;
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const offset = (safePage - 1) * limit;

  const builtInStart = Math.min(offset, builtInCount);
  const builtInEnd = Math.min(offset + limit, builtInCount);
  const builtInSliceCount = builtInEnd - builtInStart;

  const dbNeeded = Math.max(0, limit - builtInSliceCount);
  const dbOffset = Math.max(0, offset - builtInCount);

  return {
    page: safePage,
    pageSize: limit,
    totalCount,
    totalPages,
    builtInStart,
    builtInEnd,
    dbOffset,
    dbNeeded,
  };
}
