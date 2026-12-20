'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  EyeOff,
  Globe,
  Lock,
  Pencil,
  Plus,
  Search,
  Share2,
  Timer,
  Trash2,
  Users,
} from 'lucide-react';
import SmartPopover from '@/components/common/SmartPopover';
import { CustomSelect, SelectOption } from '@/components/ui/CustomSelect';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ChallengeEditModal, type EditableChallengeData } from '@/components/challenges/ChallengeEditModal';
import { SAMPLE_CHALLENGES } from '@/lib/sample-challenges';
import { validateRawChallenge } from '@/lib/parser/challenge-validator';
import AppNav from '@/components/navigation/AppNav';
import { InviteModal } from '@/components/challenges/InviteModal';
import { SpacedRepetitionPanel } from '@/components/challenges/SpacedRepetitionPanel';
import { humanizeClientError, readJsonSafely, responseErrorMessage } from '@/lib/errors';
import { formatChallengeDate } from '@/lib/challenges/library';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

type LibraryItem = {
  id: string;
  ownerId?: string;
  title: string;
  summary: string;
  topic: string;
  language: string;
  level: number;
  type: string;
  visibility: 'public' | 'private' | 'temporary' | 'built-in';
  ownerName: string;
  reason?: string;
  learningGoal?: string;
  createdAt?: string;
  attemptStatus?: 'In progress' | 'Completed';
};

const SORT_OPTIONS: SelectOption<string>[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'title_asc', label: 'Name (A-Z)' },
  { value: 'level_asc', label: 'Level (Low to High)' },
  { value: 'level_desc', label: 'Level (High to Low)' },
];

const VALID_SORTS = new Set(SORT_OPTIONS.map((o) => o.value));

type AuthorAttempt = {
  challenge_id: string;
  solver_id: string;
  solver_name: string;
  started_at: string;
  completed_at: string | null;
};

const inputClass =
  'w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus-visible:ring-1 focus-visible:ring-zinc-400';

export default function ChallengeLibraryPage({
  initialUser = null,
}: {
  initialUser?: { id: string; email?: string; name: string } | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const tabParam = searchParams.get('tab');
  const activeTab: 'library' | 'shared' | 'mine' =
    tabParam === 'mine' ? 'mine' : tabParam === 'shared' ? 'shared' : 'library';
  const urlQuery = searchParams.get('q') ?? '';
  const topic = searchParams.get('topic') ?? '';
  const language = searchParams.get('language') ?? '';
  const level = searchParams.get('level') ?? '';
  const type = searchParams.get('type') ?? '';
  const visibility = searchParams.get('visibility') ?? 'all';
  const rawSort = searchParams.get('sort') ?? 'newest';
  const sort = VALID_SORTS.has(rawSort) ? rawSort : 'newest';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);

  const [queryInput, setQueryInput] = useState(urlQuery);
  const [prevUrlQuery, setPrevUrlQuery] = useState(urlQuery);
  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery);
    setQueryInput(urlQuery);
  }

  const [items, setItems] = useState<LibraryItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [tabCounts, setTabCounts] = useState({ library: 60, shared: 0, mine: 0 });
  const [facets, setFacets] = useState<{ topics: string[]; languages: string[]; types: string[] }>({
    topics: [],
    languages: [],
    types: [],
  });
  const [myAttempts, setMyAttempts] = useState<
    { challenge_id: string; started_at: string; completed_at: string | null }[]
  >([]);
  const [authorAttempts, setAuthorAttempts] = useState<AuthorAttempt[]>([]);
  const [user, setUser] = useState<{ id: string; email?: string; name: string } | null>(initialUser);
  const [inviteTarget, setInviteTarget] = useState<{
    id: string;
    title: string;
    visibility: string;
    isOwner: boolean;
  } | null>(null);
  const [editTarget, setEditTarget] = useState<EditableChallengeData | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [togglingId, setTogglingId] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [startingId, setStartingId] = useState('');

  const apiQueryString = useMemo(() => {
    const next = new URLSearchParams();
    next.set('tab', activeTab);
    if (urlQuery.trim()) next.set('q', urlQuery.trim());
    if (topic) next.set('topic', topic);
    if (language) next.set('language', language);
    if (level) next.set('level', level);
    if (type) next.set('type', type);
    if (visibility && visibility !== 'all') next.set('visibility', visibility);
    if (sort !== 'newest') next.set('sort', sort);
    next.set('page', String(page));
    next.set('limit', '20');
    return next.toString();
  }, [activeTab, urlQuery, topic, language, level, type, visibility, sort, page]);

  const currentFetchKey = `${apiQueryString}:${refreshNonce}`;
  const loading = loadedKey !== currentFetchKey;

  function updateSearchParams(patch: Record<string, string | null>, resetPage = true) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (!v || (k === 'visibility' && v === 'all') || (k === 'tab' && v === 'library') || (k === 'sort' && v === 'newest')) {
        next.delete(k);
      } else {
        next.set(k, v);
      }
    }
    if (resetPage) {
      next.delete('page');
    } else if (next.get('page') === '1') {
      next.delete('page');
    }
    const qs = next.toString();
    router.replace(qs ? `/challenges?${qs}` : '/challenges', { scroll: false });
  }

  // Debounce text search updates into URL params
  useEffect(() => {
    if (queryInput.trim() === urlQuery.trim()) return;
    const timer = window.setTimeout(() => {
      updateSearchParams({ q: queryInput.trim() || null }, true);
    }, 300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryInput, urlQuery]);

  useEffect(() => {
    let active = true;
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    supabase.auth
      .getUser()
      .then(({ data: { user: authUser } }) => {
        if (active && authUser) {
          setUser({
            id: authUser.id,
            email: authUser.email,
            name:
              (authUser.user_metadata?.full_name as string) ||
              authUser.email?.split('@')[0] ||
              'KeepCoding developer',
          });
        }
      })
      .catch(() => {
        // Ignore transient auth check failures; /api/challenges handles public/auth state.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetch(`/api/challenges?${apiQueryString}`, { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const body = await readJsonSafely(response);
        if (!response.ok || !body) {
          throw new Error(responseErrorMessage(body, response.status, 'Could not load challenges.'));
        }
        if (!active) return;

        setError('');
        setItems((body.items as LibraryItem[]) ?? []);
        setTotalCount(Number(body.totalCount ?? 0));
        setTotalPages(Math.max(1, Number(body.totalPages ?? 1)));
        setPageSize(Number(body.pageSize ?? 20));
        if (body.tabCounts) {
          setTabCounts(body.tabCounts as { library: number; shared: number; mine: number });
        }
        if (body.facets) {
          setFacets(body.facets as { topics: string[]; languages: string[]; types: string[] });
        }
        setMyAttempts(
          (body.myAttempts as { challenge_id: string; started_at: string; completed_at: string | null }[]) ?? []
        );
        setAuthorAttempts((body.authorAttempts as AuthorAttempt[]) ?? []);
        if (body.user) {
          setUser(body.user as { id: string; email?: string; name: string });
        }
        setLoadedKey(currentFetchKey);
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setError(humanizeClientError(cause, 'We could not load challenges right now. Please try again.'));
        setLoadedKey(currentFetchKey);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [apiQueryString, currentFetchKey]);

  const enrichedItems = useMemo<LibraryItem[]>(
    () =>
      items.map((item) => {
        const attempt = myAttempts.find((a) => a.challenge_id === item.id);
        return {
          ...item,
          attemptStatus: attempt ? (attempt.completed_at ? 'Completed' : 'In progress') : undefined,
        };
      }),
    [items, myAttempts]
  );

  const attemptsByChallenge = useMemo(() => {
    const map: Record<string, { total: number; solvers: AuthorAttempt[] }> = {};
    for (const att of authorAttempts) {
      if (!map[att.challenge_id]) {
        map[att.challenge_id] = { total: 0, solvers: [] };
      }
      map[att.challenge_id].total++;
      map[att.challenge_id].solvers.push(att);
    }
    return map;
  }, [authorAttempts]);

  const topicOptions = useMemo<SelectOption[]>(
    () => [{ value: '', label: 'All topics' }, ...facets.topics.map((t) => ({ value: t, label: t }))],
    [facets.topics]
  );
  const languageOptions = useMemo<SelectOption[]>(
    () => [{ value: '', label: 'All languages' }, ...facets.languages.map((l) => ({ value: l, label: l }))],
    [facets.languages]
  );
  const levelOptions = useMemo<SelectOption[]>(
    () => [
      { value: '', label: 'All levels' },
      ...Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `Level ${i + 1}` })),
    ],
    []
  );
  const typeOptions = useMemo<SelectOption[]>(
    () => [{ value: '', label: 'All types' }, ...facets.types.map((t) => ({ value: t, label: t }))],
    [facets.types]
  );
  const visibilityOptions = useMemo<SelectOption[]>(
    () => [
      { value: 'all', label: 'All visibilities' },
      { value: 'built-in', label: 'Built-in' },
      { value: 'public', label: 'Public' },
      { value: 'private', label: 'Private' },
      { value: 'temporary', label: 'Temporary' },
    ],
    []
  );

  const hasActiveFilters = Boolean(
    urlQuery || topic || language || level || type || (visibility && visibility !== 'all')
  );

  function clearFilters() {
    setQueryInput('');
    updateSearchParams(
      { q: null, topic: null, language: null, level: null, type: null, visibility: null },
      true
    );
  }

  async function startChallenge(item: LibraryItem) {
    if (!item.id.startsWith('builtin:')) {
      router.push(`/challenges/${item.id}`);
      return;
    }
    setError('');
    setStartingId(item.id);
    try {
      const builtinId = item.id.replace('builtin:', '');
      const sample = SAMPLE_CHALLENGES.find((s) => s.id === builtinId);
      const parsed = sample ? validateRawChallenge(sample.raw).challenge : null;
      if (parsed) {
        sessionStorage.setItem('active_workspace_challenge', JSON.stringify(parsed));
        sessionStorage.setItem('active_workspace_id', item.id);
        sessionStorage.setItem('pending_challenge', JSON.stringify(parsed));
        sessionStorage.setItem('pending_challenge_id', item.id);
      }
      router.push(`/studio?builtin=${builtinId}`);
    } catch (cause) {
      setError(humanizeClientError(cause, 'We could not start this challenge. Please try again.'));
    } finally {
      setStartingId('');
    }
  }

  async function toggleChallengeVisibility(item: LibraryItem) {
    if (togglingId) return;
    const nextVisibility = item.visibility === 'public' ? 'private' : 'public';
    setTogglingId(item.id);
    setError('');
    setStatusMessage('');
    try {
      const response = await fetch(`/api/challenges/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visibility: nextVisibility }),
      });
      const body = await readJsonSafely(response);
      if (!response.ok || !body?.challenge) {
        throw new Error(responseErrorMessage(body, response.status, 'Could not update visibility.'));
      }
      setStatusMessage(
        nextVisibility === 'private'
          ? `"${item.title}" unpublished and moved to private.`
          : `"${item.title}" published to the community library.`
      );
      setRefreshNonce((n) => n + 1);
      router.refresh();
    } catch (cause) {
      setError(humanizeClientError(cause, 'We could not update visibility. Please try again.'));
    } finally {
      setTogglingId('');
    }
  }

  async function confirmDeleteChallenge() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError('');
    setStatusMessage('');
    try {
      const response = await fetch(`/api/challenges/${deleteTarget.id}`, { method: 'DELETE' });
      const body = await readJsonSafely(response);
      if (!response.ok) {
        throw new Error(responseErrorMessage(body, response.status, 'Could not delete challenge.'));
      }
      const deletedTitle = deleteTarget.title;
      setDeleteTarget(null);
      setStatusMessage(`Deleted "${deletedTitle}".`);
      setRefreshNonce((n) => n + 1);
      router.refresh();
    } catch (cause) {
      setDeleteError(humanizeClientError(cause, 'We could not delete this challenge. Please try again.'));
    } finally {
      setDeleting(false);
    }
  }

  const rangeStart = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(totalCount, (page - 1) * pageSize + enrichedItems.length);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans">
      <AppNav user={user} />

      <main className="flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
          {/* Header & Sub-Tabs */}
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-6">
            <div>
              <div
                className="inline-flex items-center p-1 rounded-xl bg-zinc-900 border border-zinc-800"
                role="tablist"
                aria-label="Challenge library views"
              >
                <Link
                  href="/challenges"
                  role="tab"
                  aria-selected={activeTab === 'library'}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    activeTab === 'library'
                      ? 'bg-zinc-800 text-zinc-100 shadow-sm border border-zinc-700/60'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40'
                  }`}
                >
                  <span>Challenge Library</span>
                  <span className="rounded-full bg-zinc-800 px-1.5 py-0.2 text-[10px] text-zinc-400 font-mono">
                    {tabCounts.library}
                  </span>
                </Link>
                {user && (
                  <Link
                    href="/challenges?tab=shared"
                    role="tab"
                    aria-selected={activeTab === 'shared'}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeTab === 'shared'
                        ? 'bg-zinc-800 text-zinc-100 shadow-sm border border-zinc-700/60'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40'
                    }`}
                  >
                    <span>Shared with Me</span>
                    <span className="rounded-full bg-zinc-800 px-1.5 py-0.2 text-[10px] text-[#88BDA4] font-mono border border-zinc-700">
                      {tabCounts.shared}
                    </span>
                  </Link>
                )}
                <Link
                  href="/challenges?tab=mine"
                  role="tab"
                  aria-selected={activeTab === 'mine'}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    activeTab === 'mine'
                      ? 'bg-zinc-800 text-zinc-100 shadow-sm border border-zinc-700/60'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40'
                  }`}
                >
                  <span>My Created Challenges</span>
                  {user && (
                    <span className="rounded-full bg-zinc-800 px-1.5 py-0.2 text-[10px] text-[#88BDA4] font-mono border border-zinc-700">
                      {tabCounts.mine}
                    </span>
                  )}
                </Link>
              </div>

              <h1 className="mt-3 text-3xl font-semibold tracking-tight">
                {activeTab === 'mine'
                  ? 'My Challenges'
                  : activeTab === 'shared'
                  ? 'Shared with Me'
                  : 'Challenge Library'}
              </h1>
              <p className="mt-1 text-sm text-zinc-400">
                {activeTab === 'mine'
                  ? 'Track and review the challenges you created, their visibility, and solver activity.'
                  : activeTab === 'shared'
                  ? 'Private challenges shared with you directly via invitation links.'
                  : 'Find production coding challenges, test your intuition, or author a new challenge.'}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href="/challenges/create"
                className="inline-flex items-center gap-2 rounded-lg bg-[#88BDA4] px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-[#9cd1b8] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400"
              >
                <Plus size={16} aria-hidden="true" /> Create challenge
              </Link>
            </div>
          </header>

          {activeTab === 'library' && (
            <SpacedRepetitionPanel key={user?.id ?? 'guest'} userId={user?.id ?? null} />
          )}

          {/* Filters Bar */}
          <section
            className="mt-6 grid gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4 sm:grid-cols-2 lg:grid-cols-6"
            aria-label="Challenge filters"
          >
            <div className="relative sm:col-span-2 lg:col-span-1">
              <span className="sr-only">Search challenges</span>
              <Search size={15} className="absolute left-3 top-2.5 text-zinc-500 pointer-events-none" aria-hidden="true" />
              <input
                className={`${inputClass} pl-9`}
                value={queryInput}
                onChange={(event) => setQueryInput(event.target.value)}
                placeholder="Search challenges"
              />
            </div>
            <div>
              <CustomSelect
                value={topic}
                onChange={(val) => updateSearchParams({ topic: val || null })}
                options={topicOptions}
                aria-label="Filter by topic"
              />
            </div>
            <div>
              <CustomSelect
                value={language}
                onChange={(val) => updateSearchParams({ language: val || null })}
                options={languageOptions}
                aria-label="Filter by language"
              />
            </div>
            <div>
              <CustomSelect
                value={level}
                onChange={(val) => updateSearchParams({ level: val || null })}
                options={levelOptions}
                aria-label="Filter by difficulty level"
              />
            </div>
            <div>
              <CustomSelect
                value={type}
                onChange={(val) => updateSearchParams({ type: val || null })}
                options={typeOptions}
                aria-label="Filter by challenge type"
              />
            </div>
            <div>
              <CustomSelect
                value={visibility}
                onChange={(val) => updateSearchParams({ visibility: val })}
                options={visibilityOptions}
                aria-label="Filter by visibility"
              />
            </div>
          </section>

          {/* Results Count & Sort Bar */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
              <span className="font-mono">
                {loading
                  ? 'Loading challenges...'
                  : `${totalCount} ${totalCount === 1 ? 'challenge' : 'challenges'}`}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-zinc-300 underline hover:text-zinc-100 cursor-pointer"
                >
                  Clear filters
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-zinc-400 whitespace-nowrap">Sort by</span>
              <div className="w-48">
                <CustomSelect
                  value={sort}
                  onChange={(val) => updateSearchParams({ sort: val })}
                  options={SORT_OPTIONS}
                  aria-label="Sort challenges"
                />
              </div>
            </div>
          </div>

          {/* Status & Error Messages */}
          {statusMessage && (
            <p
              role="status"
              aria-live="polite"
              className="mt-4 rounded-lg border border-emerald-500/30 bg-zinc-900 px-4 py-3 text-sm text-emerald-400"
            >
              {statusMessage}
            </p>
          )}

          {error && (
            <div
              className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-zinc-900 px-4 py-3 text-sm text-rose-300"
              role="alert"
            >
              <span>
                {error}{' '}
                {!user && (
                  <Link href="/login" className="underline font-medium">
                    Sign in
                  </Link>
                )}
              </span>
              <button
                type="button"
                onClick={() => setRefreshNonce((n) => n + 1)}
                className="rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-800 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* Loading State */}
          {loading ? (
            <p className="py-12 text-center text-sm text-zinc-400">Loading challenges...</p>
          ) : null}

          {/* Empty State */}
          {!loading && enrichedItems.length === 0 ? (
            <div className="mt-8 rounded-xl border border-zinc-800 bg-zinc-900 p-8 text-center">
              <BookOpen className="mx-auto text-zinc-500" size={24} aria-hidden="true" />
              <h2 className="mt-3 font-medium text-zinc-200">
                {activeTab === 'mine' && !hasActiveFilters
                  ? 'You have not created any challenges yet'
                  : activeTab === 'shared' && !hasActiveFilters
                  ? 'No challenges shared with you yet'
                  : 'No matching challenges found'}
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                {hasActiveFilters
                  ? 'Try adjusting or clearing your active filters.'
                  : activeTab === 'mine'
                  ? 'Author your first challenge to practice a real production bug or test cases.'
                  : activeTab === 'shared'
                  ? 'When another developer shares a challenge invite link with you, opening it adds the challenge here.'
                  : 'Try adjusting your search filters or author a new challenge.'}
              </p>
              <div className="mt-4 flex items-center justify-center gap-3">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
                {activeTab === 'mine' && !hasActiveFilters && (
                  <Link
                    href="/challenges/create"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#88BDA4] px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-[#9cd1b8]"
                  >
                    <Plus size={14} aria-hidden="true" /> Create challenge
                  </Link>
                )}
              </div>
            </div>
          ) : !loading ? (
            <>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {enrichedItems.map((item) => {
                  const solversData = attemptsByChallenge[item.id];
                  const totalAttempts = solversData?.total ?? 0;

                  return (
                    <article
                      key={item.id}
                      className="flex min-h-64 flex-col rounded-xl border border-zinc-800 bg-zinc-900 p-5 transition-colors hover:border-zinc-700/70"
                    >
                      {/* Header Row: Badges & Attempt Status */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                          <span className="rounded bg-zinc-800 px-2 py-0.5 text-zinc-300 border border-zinc-700/60 font-semibold">
                            {item.language}
                          </span>
                          <span className="rounded bg-zinc-800 px-2 py-0.5 text-zinc-400 border border-zinc-700/60">
                            Level {item.level}
                          </span>
                          <span className="rounded bg-zinc-800 px-2 py-0.5 text-zinc-400 border border-zinc-700/60">
                            {item.type}
                          </span>
                          <span className="text-zinc-500">· {item.topic}</span>
                        </div>

                        {/* Visibility & User Attempt Status */}
                        <div className="flex items-center gap-2">
                          {item.visibility === 'temporary' && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-amber-400 bg-zinc-950 px-2 py-0.5 rounded border border-amber-500/30">
                              <Timer size={12} aria-hidden="true" /> Temporary
                            </span>
                          )}
                          {item.visibility === 'private' && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400 bg-zinc-800 px-2 py-0.5 rounded border border-zinc-700">
                              <Lock size={12} aria-hidden="true" /> Private
                            </span>
                          )}
                          {item.visibility === 'public' && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 bg-zinc-950 px-2 py-0.5 rounded border border-emerald-500/30">
                              <Globe size={12} aria-hidden="true" /> Public
                            </span>
                          )}

                          {item.attemptStatus === 'Completed' ? (
                            <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                              <CheckCircle2 size={13} aria-hidden="true" /> Completed
                            </span>
                          ) : item.attemptStatus === 'In progress' ? (
                            <span className="inline-flex items-center gap-1 text-xs text-amber-400">
                              <Clock size={13} aria-hidden="true" /> In progress
                            </span>
                          ) : (
                            <span className="text-xs text-zinc-500">Not started</span>
                          )}
                        </div>
                      </div>

                      {/* Title & Summary */}
                      <h2 className="mt-3 text-lg font-semibold tracking-tight text-zinc-100">{item.title}</h2>
                      <p className="mt-2 line-clamp-3 text-sm leading-6 text-zinc-400">{item.summary}</p>

                      {item.reason && (
                        <p className="mt-3 border-l-2 border-zinc-700 pl-3 text-xs text-zinc-300">
                          <span className="font-medium text-zinc-200">Why it matters: </span>
                          {item.reason}
                        </p>
                      )}

                      {/* Author Statistics (For user-created challenges) */}
                      {activeTab === 'mine' && (
                        <div className="mt-4 rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-zinc-300 font-medium">
                              <Users size={14} className="text-zinc-500" aria-hidden="true" />
                              {totalAttempts === 0
                                ? 'No solvers attempted yet'
                                : `${totalAttempts} ${totalAttempts === 1 ? 'solver' : 'solvers'} attempted`}
                            </span>
                            {totalAttempts > 0 && solversData && (
                              <SmartPopover
                                align="right"
                                trigger={({ isOpen, toggle, ref, ...ariaProps }) => (
                                  <button
                                    type="button"
                                    ref={ref as React.Ref<HTMLButtonElement>}
                                    onClick={toggle}
                                    {...ariaProps}
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#88BDA4] ${
                                      isOpen
                                        ? 'bg-zinc-800 text-[#88BDA4] border border-[#88BDA4]/40 shadow-sm'
                                        : 'bg-zinc-800/70 hover:bg-zinc-800 text-zinc-300 hover:text-zinc-100 border border-zinc-700/60'
                                    }`}
                                  >
                                    <span>{isOpen ? 'Close' : 'View solvers'}</span>
                                    <ChevronDown
                                      size={12}
                                      className={`transition-transform duration-200 ${
                                        isOpen ? 'rotate-180 text-[#88BDA4]' : 'text-zinc-400'
                                      }`}
                                      aria-hidden="true"
                                    />
                                  </button>
                                )}
                              >
                                {() => (
                                  <div>
                                    <div className="flex items-center justify-between pb-2 border-b border-zinc-800 text-[11px] font-semibold text-zinc-300">
                                      <span>Solvers list ({totalAttempts})</span>
                                      <span className="text-[10px] font-mono text-zinc-500">Activity</span>
                                    </div>
                                    <ul className="divide-y divide-zinc-800/60 pt-1 text-xs">
                                      {solversData.solvers.map((solv, idx) => (
                                        <li
                                          key={`${solv.solver_id}-${idx}`}
                                          className="py-2 px-1 flex items-center justify-between hover:bg-white/5 rounded-md transition-colors"
                                        >
                                          <span className="text-zinc-200 font-medium">{solv.solver_name}</span>
                                          <span
                                            className={`text-[11px] font-mono ${
                                              solv.completed_at ? 'text-emerald-400' : 'text-zinc-500'
                                            }`}
                                          >
                                            {solv.completed_at ? 'Completed' : 'Started'} ·{' '}
                                            {new Date(solv.started_at).toLocaleDateString()}
                                          </span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </SmartPopover>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Footer Row */}
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-zinc-800/50">
                        <p className="text-xs text-zinc-500">
                          By <span className="text-zinc-400">{item.ownerName}</span>
                          {item.createdAt ? (
                            <>
                              {' · '}
                              <time dateTime={item.createdAt}>{formatChallengeDate(item.createdAt)}</time>
                            </>
                          ) : item.visibility === 'built-in' ? (
                            ' · Built-in'
                          ) : null}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          {activeTab === 'mine' && user && item.ownerId === user.id && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setEditTarget({
                                    id: item.id,
                                    title: item.title,
                                    summary: item.summary,
                                    topic: item.topic,
                                    visibility: item.visibility === 'public' ? 'public' : 'private',
                                    reason: item.reason ?? '',
                                    learning_goal: item.learningGoal ?? '',
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700/80 bg-zinc-800/60 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-500 hover:text-zinc-100 transition-colors cursor-pointer"
                                title="Edit challenge"
                              >
                                <Pencil size={12} aria-hidden="true" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void toggleChallengeVisibility(item)}
                                disabled={togglingId === item.id}
                                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700/80 bg-zinc-800/60 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-500 hover:text-zinc-100 disabled:opacity-50 transition-colors cursor-pointer"
                                title={item.visibility === 'public' ? 'Make private' : 'Publish to library'}
                              >
                                {item.visibility === 'public' ? (
                                  <>
                                    <EyeOff size={12} aria-hidden="true" />
                                    <span>{togglingId === item.id ? 'Updating...' : 'Unpublish'}</span>
                                  </>
                                ) : (
                                  <>
                                    <Globe size={12} aria-hidden="true" />
                                    <span>{togglingId === item.id ? 'Updating...' : 'Publish'}</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteError('');
                                  setDeleteTarget({ id: item.id, title: item.title });
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-rose-400 hover:bg-zinc-800 transition-colors cursor-pointer"
                                title="Delete challenge"
                              >
                                <Trash2 size={12} aria-hidden="true" />
                                <span>Delete</span>
                              </button>
                            </>
                          )}
                          {(item.visibility === 'public' ||
                            item.visibility === 'built-in' ||
                            (user && item.ownerId === user.id)) &&
                            item.visibility !== 'temporary' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setInviteTarget({
                                    id: item.id,
                                    title: item.title,
                                    visibility: item.visibility,
                                    isOwner: Boolean(user && item.ownerId === user.id),
                                  })
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-800/60 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-500 hover:bg-zinc-800 hover:text-zinc-100 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400 cursor-pointer"
                                title="Share or invite developers to practice this challenge"
                              >
                                <Share2 size={13} className="text-[#88BDA4]" aria-hidden="true" />
                                <span>Share</span>
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => void startChallenge(item)}
                            disabled={Boolean(startingId)}
                            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-3.5 py-1.5 text-xs font-semibold text-zinc-100 hover:border-zinc-500 hover:bg-zinc-800 transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400 cursor-pointer"
                          >
                            {startingId === item.id
                              ? 'Opening...'
                              : item.visibility === 'built-in'
                              ? 'Try challenge'
                              : 'View challenge'}{' '}
                            <ArrowRight size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Pagination Controls */}
              <nav
                aria-label="Challenge library pagination"
                className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-xs text-zinc-400"
              >
                <span className="font-mono">
                  Showing {rangeStart} to {rangeEnd} of {totalCount}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateSearchParams({ page: String(page - 1) }, false)}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ChevronLeft size={14} aria-hidden="true" />
                    <span>Previous</span>
                  </button>
                  <span className="px-2 font-mono text-zinc-300">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => updateSearchParams({ page: String(page + 1) }, false)}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight size={14} aria-hidden="true" />
                  </button>
                </div>
              </nav>
            </>
          ) : null}

          {inviteTarget && (
            <InviteModal
              challengeId={inviteTarget.id}
              challengeTitle={inviteTarget.title}
              visibility={inviteTarget.visibility}
              isOwner={inviteTarget.isOwner}
              isOpen={Boolean(inviteTarget)}
              onClose={() => setInviteTarget(null)}
            />
          )}

          {editTarget && (
            <ChallengeEditModal
              challenge={editTarget}
              isOpen={Boolean(editTarget)}
              onClose={() => setEditTarget(null)}
              onSaved={(updated) => {
                setStatusMessage(`Updated "${updated.title}".`);
                setRefreshNonce((n) => n + 1);
                router.refresh();
              }}
            />
          )}

          <ConfirmDialog
            isOpen={Boolean(deleteTarget)}
            title="Delete challenge?"
            description={
              deleteTarget
                ? `Permanently delete "${deleteTarget.title}"? This removes its reference solution, invites, and solver access records.`
                : ''
            }
            confirmLabel="Delete challenge"
            loading={deleting}
            error={deleteError}
            onCancel={() => !deleting && setDeleteTarget(null)}
            onConfirm={confirmDeleteChallenge}
          />
        </div>
      </main>
    </div>
  );
}
