import { z } from 'zod';
import { SAMPLE_CHALLENGES } from '@/lib/sample-challenges';
import { TRACK_DEFINITIONS } from '@/lib/prompts/master-prompt';
import { validateRawChallenge } from '@/lib/parser/challenge-validator';

export type LibraryTab = 'library' | 'shared' | 'mine';
export type LibraryVisibilityFilter = 'all' | 'built-in' | 'public' | 'private' | 'temporary';
export type LibrarySortOption = 'mixed' | 'newest' | 'oldest' | 'title_asc' | 'title_desc' | 'level_asc' | 'level_desc';

export interface LibraryQueryParams {
  tab: LibraryTab;
  q: string;
  topic: string;
  language: string;
  level?: number;
  type: string;
  visibility: LibraryVisibilityFilter;
  sort: LibrarySortOption;
  /** Picks one order for the mixed sort, so its pages stay consistent. */
  seed: string;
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
  ownerName: 'Keep Me Coding';
}

const libraryQueryInputSchema = z.object({
  tab: z.enum(['library', 'shared', 'mine']).optional(),
  q: z.string().trim().max(100).optional(),
  topic: z.string().trim().max(80).optional(),
  language: z.string().trim().max(40).optional(),
  level: z.string().trim().optional(),
  type: z.string().trim().max(40).optional(),
  visibility: z.enum(['all', 'built-in', 'public', 'private', 'temporary']).optional(),
  sort: z.enum(['mixed', 'newest', 'oldest', 'title_asc', 'title_desc', 'level_asc', 'level_desc']).optional(),
  seed: z.string().trim().max(20).optional(),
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
    sort: searchParams.get('sort') ?? undefined,
    seed: searchParams.get('seed') ?? undefined,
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
    sort: data.sort ?? 'newest',
    // Without a seed the mix changes once a day.
    seed: data.seed || new Date().toISOString().slice(0, 10),
    page,
    limit,
  };
}

const LANGUAGE_ALIASES: Record<string, string> = { golang: 'go', ts: 'typescript', js: 'javascript', py: 'python' };

/**
 * Splits a search into words that must all match, in any order.
 * A language name matches the language only, so "go" does not find "algorithm".
 */
export function searchWords(query: string): { text: string; language: string | null }[] {
  const known = new Set(['javascript', ...getBuiltInCatalogItems().map((item) => item.language.toLowerCase())]);
  return sanitizePostgrestSearch(query)
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 8)
    .map((text) => {
      const name = LANGUAGE_ALIASES[text] ?? text;
      return { text, language: known.has(name) ? name : null };
    });
}

/** Strips PostgREST filter control characters so user search text cannot break .or() expressions. */
export function sanitizePostgrestSearch(query: string): string {
  return query
    .replace(/[,()*%_\\"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

const SUMMARY_MAX_LENGTH = 220;

/** Removes list markers and collapses whitespace in one summary candidate. */
function cleanSummaryText(text: string): string {
  return text
    .split('\n')
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Shortens text to the length limit on a word boundary. */
function limitLength(text: string): string {
  if (text.length <= SUMMARY_MAX_LENGTH) return text;
  const cut = text.slice(0, SUMMARY_MAX_LENGTH);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[,;:]$/, '')}…`;
}

/** Keeps the first sentence of a GOAL block, then applies the length limit. */
function firstSentence(text: string): string {
  const match = text.match(/^.+?[.!?](?=\s|$)/);
  return limitLength(match ? match[0] : text);
}

/**
 * Builds the library summary for a built-in challenge.
 * Uses the authored metadata summary when present, otherwise the first sentence of the GOAL block.
 * Returns an empty string when neither exists, so the UI can omit the line instead of showing a label.
 */
export function extractBuiltInSummary(task: string, authoredSummary?: string): string {
  const authored = cleanSummaryText(authoredSummary ?? '');
  if (authored) return limitLength(authored);

  const lines = task.split('\n');
  const goalIndex = lines.findIndex((line) => /^\s*GOAL\s*:/i.test(line));
  if (goalIndex === -1) return '';

  const inline = lines[goalIndex].replace(/^\s*GOAL\s*:/i, '');
  const body: string[] = [inline];
  for (let i = goalIndex + 1; i < lines.length; i += 1) {
    const line = lines[i];
    // Next section heading such as "CURRENT VS EXPECTED BEHAVIOR:" ends the GOAL block.
    if (/^\s*[A-Z][A-Z0-9 /&()-]*:\s*$/.test(line) || /^\s*[A-Z][A-Z0-9 /&()-]{2,}:\s/.test(line)) break;
    // A blank line after content also ends it.
    if (!line.trim() && body.some((b) => b.trim())) break;
    body.push(line);
  }

  const goal = cleanSummaryText(body.join('\n'));
  return goal ? firstSentence(goal) : '';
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
        title: sample.label.replace(/^Track \d+ \(Level \d+\) - /, '').replace(` (${sample.language})`, ''),
        summary: extractBuiltInSummary(parsed.task, parsed.metadata.summary),
        topic: `Track ${sample.track}`,
        language: sample.language,
        level: sample.level,
        type: sample.type,
        visibility: 'built-in' as const,
        ownerName: 'Keep Me Coding' as const,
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

  const words = searchWords(params.q);
  return items.filter((item) => {
    if (params.topic && item.topic !== params.topic) return false;
    if (params.language && item.language.toLowerCase() !== params.language.toLowerCase()) return false;
    if (params.level !== undefined && item.level !== params.level) return false;
    if (params.type && item.type !== params.type) return false;
    const trackTitle = TRACK_DEFINITIONS[Number(item.topic.replace('Track ', ''))]?.title ?? '';
    const searchable = `${item.title} ${item.summary} ${item.topic} ${trackTitle} ${item.type} ${item.ownerName} ${item.language}`.toLowerCase();
    if (!words.every((word) => (word.language ? item.language.toLowerCase() === word.language : searchable.includes(word.text)))) return false;
    return true;
  });
}

/** Returns the built-in spelling of a language, so saved "go" and "Go" count as one. */
export function languageLabel(language: string): string {
  const known = getBuiltInCatalogItems().find((item) => item.language.toLowerCase() === language.toLowerCase());
  return known?.language ?? language;
}

/** Small stable string hash (FNV-1a). Only used for ordering, never for security. */
function orderHash(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  return (hash ^ (hash >>> 13)) >>> 0;
}

export interface LibraryIndexRow {
  id: string;
  title: string;
  level: number;
}

/** Sorts built-in and community challenges together, so neither group is pushed to the end. */
export function sortLibraryIndex<T extends LibraryIndexRow>(rows: T[], sort: LibrarySortOption, seed: string): T[] {
  const copy = [...rows];
  const byTitle = (a: T, b: T) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
  switch (sort) {
    case 'mixed': {
      const order = new Map(copy.map((row) => [row.id, orderHash(`${seed}:${row.id}`)]));
      return copy.sort((a, b) => order.get(a.id)! - order.get(b.id)! || a.id.localeCompare(b.id));
    }
    case 'title_asc':
      return copy.sort(byTitle);
    case 'title_desc':
      return copy.sort((a, b) => byTitle(b, a));
    case 'level_asc':
      return copy.sort((a, b) => a.level - b.level || byTitle(a, b));
    case 'level_desc':
      return copy.sort((a, b) => b.level - a.level || byTitle(a, b));
    default:
      return copy;
  }
}

/** Sorts built-in challenges to match the selected library sort option. */
export function sortBuiltInItems(
  items: BuiltInCatalogItem[],
  sort: LibrarySortOption,
  seed = ''
): BuiltInCatalogItem[] {
  return sort === 'oldest' ? [...items].reverse() : sortLibraryIndex(items, sort, seed);
}

/** Computes pagination slices across built-in items and database rows. */
export function computeCombinedPagination(
  builtInCount: number,
  dbCount: number,
  page: number,
  limit: number,
  dbFirst = false
) {
  const totalCount = builtInCount + dbCount;
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const offset = (safePage - 1) * limit;

  if (dbFirst) {
    const dbOffset = Math.min(offset, dbCount);
    const dbEnd = Math.min(offset + limit, dbCount);
    const dbNeeded = dbEnd - dbOffset;

    const builtInStart = Math.max(0, offset - dbCount);
    const builtInEnd = Math.min(builtInCount, builtInStart + (limit - dbNeeded));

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
