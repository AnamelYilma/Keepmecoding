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
  'w-full rounded-lg border border-control bg-canvas px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-1 focus-visible:ring-brand-primary';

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
  const [tabCounts, setTabCounts] = useState<{ library: number; shared: number; mine: number } | null>(null);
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
          setTabCounts(body.tabCounts as NonNullable<typeof tabCounts>);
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
  // Filters inside the phone "Filters" panel (search stays outside it).
  const activeFilterCount = [topic, language, level, type, visibility !== 'all' ? visibility : '', sort !== 'newest' ? sort : '']
    .filter(Boolean).length;
  const [filtersOpen, setFiltersOpen] = useState(false);
  // A collection with nothing in it, so filters would only get in the way of the next action.
  const collectionEmpty = !loading && !error && !hasActiveFilters && totalCount === 0;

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
    <div className="min-h-dvh bg-canvas text-foreground flex flex-col font-sans">
      <AppNav user={user} />

      <main className="flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
          {/* Header & Sub-Tabs */}
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border-subtle pb-4 sm:pb-6">
            <div>
              <div
                className="inline-flex items-center p-1 rounded-xl bg-surface border border-border-subtle"
                role="tablist"
                aria-label="Challenge library views"
              >
                <Link
                  href="/challenges"
                  role="tab"
                  aria-selected={activeTab === 'library'}
                  className={`inline-flex min-h-11 items-center gap-1 px-2 sm:px-3 py-2 rounded-lg text-xs font-semibold ${
                    activeTab === 'library'
                      ? 'bg-selected text-foreground border border-control'
                      : 'text-secondary hover:text-foreground hover:bg-surface-hover'
                  }`}
                >
                  <span>Library</span>
                  {tabCounts && <span className="font-mono text-foreground">{tabCounts.library}</span>}
                </Link>
                {user && (
                  <Link
                    href="/challenges?tab=shared"
                    role="tab"
                    aria-selected={activeTab === 'shared'}
                    className={`inline-flex min-h-11 items-center gap-1 px-2 sm:px-3 py-2 rounded-lg text-xs font-semibold ${
                      activeTab === 'shared'
                        ? 'bg-selected text-foreground border border-control'
                        : 'text-secondary hover:text-foreground hover:bg-surface-hover'
                    }`}
                  >
                    <span>Shared</span>
                    {tabCounts && <span className="font-mono text-foreground">{tabCounts.shared}</span>}
                  </Link>
                )}
                <Link
                  href="/challenges?tab=mine"
                  role="tab"
                  aria-selected={activeTab === 'mine'}
                  className={`inline-flex min-h-11 items-center gap-1 px-2 sm:px-3 py-2 rounded-lg text-xs font-semibold ${
                    activeTab === 'mine'
                      ? 'bg-selected text-foreground border border-control'
                      : 'text-secondary hover:text-foreground hover:bg-surface-hover'
                  }`}
                >
                  <span>Mine</span>
                  {user && tabCounts && <span className="font-mono text-foreground">{tabCounts.mine}</span>}
                </Link>
              </div>

              <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
                {activeTab === 'mine'
                  ? 'My Challenges'
                  : activeTab === 'shared'
                  ? 'Shared with Me'
                  : 'Challenge Library'}
              </h1>
              <p className="mt-1 hidden text-sm text-secondary sm:block">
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
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-brand-primary-foreground hover:bg-brand-primary-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                <Plus size={16} aria-hidden="true" /> Create challenge
              </Link>
            </div>
          </header>

          {activeTab === 'library' && (
            <SpacedRepetitionPanel key={user?.id ?? 'guest'} userId={user?.id ?? null} />
          )}

          {/* Filters Bar: phones show search and one Filters toggle; wider screens show every control. */}
          {!collectionEmpty && (
          <section
            className="mt-4 rounded-xl border border-border-subtle bg-surface p-3 sm:mt-6 sm:p-4"
            aria-label="Challenge filters"
          >
            <div className="flex items-center gap-2">
              <label className="relative min-w-0 flex-1">
                <span className="sr-only">Search challenges</span>
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary pointer-events-none" aria-hidden="true" />
                <input
                  type="search"
                  className={`${inputClass} min-h-11 pl-9 md:min-h-0`}
                  value={queryInput}
                  onChange={(event) => setQueryInput(event.target.value)}
                  placeholder="Search challenges"
                />
              </label>
              <button
                type="button"
                onClick={() => setFiltersOpen((open) => !open)}
                aria-expanded={filtersOpen}
                aria-controls="library-filter-controls"
                className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-control bg-canvas px-3 text-sm font-medium text-foreground hover:bg-selected cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary md:hidden"
              >
                Filters
                {activeFilterCount > 0 && (
                  <span className="font-mono text-xs text-brand-primary">({activeFilterCount})</span>
                )}
                <ChevronDown
                  size={14}
                  className={`transition-transform motion-reduce:transition-none ${filtersOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>
            <div
              id="library-filter-controls"
              className={`${filtersOpen ? 'grid' : 'hidden'} mt-3 gap-3 sm:grid-cols-2 md:grid md:grid-cols-3 lg:grid-cols-6`}
            >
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
            <div>
              <CustomSelect
                value={sort}
                onChange={(val) => updateSearchParams({ sort: val })}
                options={SORT_OPTIONS}
                aria-label="Sort challenges"
              />
            </div>
            </div>
          </section>
          )}

          {/* Results count: shown only once loaded, so loading has a single status line below. */}
          {!loading && enrichedItems.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-secondary">
              <span className="font-mono" role="status" aria-live="polite">
                {`${totalCount} ${totalCount === 1 ? 'challenge' : 'challenges'}`}
                {hasActiveFilters ? ' match your filters' : ''}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="min-h-11 text-foreground underline hover:text-foreground cursor-pointer md:min-h-0"
                >
                  Clear filters
                </button>
              )}
            </div>
          )}

          {/* Status & Error Messages */}
          {statusMessage && (
            <p
              role="status"
              aria-live="polite"
              className="mt-4 rounded-lg border border-border-subtle bg-surface px-4 py-3 text-sm text-status-pass"
            >
              {statusMessage}
            </p>
          )}

          {error && (
            <div
              className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface px-4 py-3 text-sm text-status-fail"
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
                className="min-h-11 rounded-md border border-control bg-canvas px-3 text-sm text-foreground hover:bg-selected cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary md:min-h-8 md:text-xs"
              >
                Retry
              </button>
            </div>
          )}

          {/* Loading State */}
          {loading ? (
            <p role="status" aria-live="polite" className="py-12 text-center text-sm text-secondary">
              Loading challenges…
            </p>
          ) : null}

          {/* Empty State: four distinct cases, each with one next action. */}
          {!loading && !error && enrichedItems.length === 0 ? (
            <div className="mt-6 rounded-xl border border-border-subtle bg-surface p-6 text-center sm:p-8">
              <BookOpen className="mx-auto text-secondary" size={24} aria-hidden="true" />
              <h2 className="mt-3 font-medium text-foreground">
                {hasActiveFilters
                  ? 'No challenges match your filters'
                  : activeTab === 'mine'
                  ? 'You have not created any challenges yet'
                  : activeTab === 'shared'
                  ? 'No challenges shared with you yet'
                  : 'The library has no challenges right now'}
              </h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-foreground">
                {hasActiveFilters
                  ? 'Clear the filters or try a shorter search.'
                  : activeTab === 'mine'
                  ? 'Paste a challenge you generated with an AI, check it, then practice it or share it.'
                  : activeTab === 'shared'
                  ? 'When someone sends you an invite link, open it while signed in and the challenge appears here.'
                  : 'This usually means the list failed to load. Try again in a moment.'}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-control bg-canvas px-4 text-sm font-semibold text-foreground hover:bg-selected cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                  >
                    Clear filters
                  </button>
                )}
                {activeTab === 'shared' && !hasActiveFilters && (
                  <Link
                    href="/challenges"
                    className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-control bg-canvas px-4 text-sm font-semibold text-foreground hover:bg-selected focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                  >
                    Browse the library
                  </Link>
                )}
                {activeTab === 'library' && !hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => setRefreshNonce((n) => n + 1)}
                    className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-control bg-canvas px-4 text-sm font-semibold text-foreground hover:bg-selected cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                  >
                    Try again
                  </button>
                )}
              </div>
            </div>
          ) : !loading && enrichedItems.length > 0 ? (
            <>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {enrichedItems.map((item) => {
                  const solversData = attemptsByChallenge[item.id];
                  const totalAttempts = solversData?.total ?? 0;

                  return (
                    <article
                      key={item.id}
                      className="flex min-h-64 flex-col rounded-xl border border-border-subtle bg-surface p-5 transition-colors hover:border-control"
                    >
                      {/* Challenge details and attempt status */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1 text-xs font-mono">
                          <span className="text-foreground font-semibold">
                            {item.language}
                          </span>
                          <span className="text-secondary">
                            · Level {item.level}
                          </span>
                          <span className="text-secondary">
                            · {item.type}
                          </span>
                          <span className="text-secondary">· {item.topic}</span>
                        </div>

                        {/* Visibility & User Attempt Status */}
                        <div className="flex items-center gap-2">
                          {item.visibility === 'temporary' && (
                            <span className="inline-flex items-center gap-1 text-xs text-status-warn">
                              <Timer size={12} aria-hidden="true" /> Temporary
                            </span>
                          )}
                          {item.visibility === 'private' && (
                            <span className="inline-flex items-center gap-1 text-xs text-secondary">
                              <Lock size={12} aria-hidden="true" /> Private
                            </span>
                          )}
                          {item.visibility === 'public' && (
                            <span className="inline-flex items-center gap-1 text-xs text-status-pass">
                              <Globe size={12} aria-hidden="true" /> Public
                            </span>
                          )}

                          {item.attemptStatus === 'Completed' ? (
                            <span className="inline-flex items-center gap-1 text-xs text-status-pass">
                              <CheckCircle2 size={13} aria-hidden="true" /> Completed
                            </span>
                          ) : item.attemptStatus === 'In progress' ? (
                            <span className="inline-flex items-center gap-1 text-xs text-status-warn">
                              <Clock size={13} aria-hidden="true" /> In progress
                            </span>
                          ) : (
                            <span className="text-xs text-secondary">Not started</span>
                          )}
                        </div>
                      </div>

                      {/* Title & Summary */}
                      <h2 className="mt-3 text-lg font-semibold tracking-tight text-foreground">{item.title}</h2>
                      {item.summary && (
                        <p className="mt-2 line-clamp-3 text-sm leading-6 text-foreground">{item.summary}</p>
                      )}

                      {item.reason && (
                        <p className="mt-3 text-xs text-foreground">
                          <span className="font-medium text-foreground">Why it matters: </span>
                          {item.reason}
                        </p>
                      )}

                      {/* Author Statistics (For user-created challenges) */}
                      {activeTab === 'mine' && (
                        <div className="mt-4 rounded-lg border border-border-subtle bg-canvas p-3 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1 text-foreground font-medium">
                              <Users size={14} className="text-secondary" aria-hidden="true" />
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
                                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-primary ${
                                      isOpen
                                        ? 'bg-selected text-brand-primary border border-brand-primary '
                                        : 'bg-selected hover:bg-selected text-foreground hover:text-foreground border border-control'
                                    }`}
                                  >
                                    <span>{isOpen ? 'Close' : 'View solvers'}</span>
                                    <ChevronDown
                                      size={12}
                                      className={`transition-transform duration-200 ${
                                        isOpen ? 'rotate-180 text-brand-primary' : 'text-secondary'
                                      }`}
                                      aria-hidden="true"
                                    />
                                  </button>
                                )}
                              >
                                {() => (
                                  <div>
                                    <div className="flex items-center justify-between pb-2 border-b border-border-subtle text-xs font-semibold text-foreground">
                                      <span>Solvers list ({totalAttempts})</span>
                                      <span className="text-xs font-mono text-secondary">Activity</span>
                                    </div>
                                    <ul className="divide-y divide-border-subtle pt-1 text-xs">
                                      {solversData.solvers.map((solv, idx) => (
                                        <li
                                          key={`${solv.solver_id}-${idx}`}
                                          className="py-2 px-1 flex items-center justify-between hover:bg-surface-elevated rounded-md transition-colors"
                                        >
                                          <span className="text-foreground font-medium">{solv.solver_name}</span>
                                          <span
                                            className={`text-xs font-mono ${
                                              solv.completed_at ? 'text-status-pass' : 'text-secondary'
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
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-border-subtle">
                        <p className="text-xs text-secondary">
                          By <span className="text-foreground">{item.ownerName}</span>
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
                                className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-control bg-selected px-3 md:min-h-8 md:px-2 text-xs font-medium text-foreground hover:border-border-subtle hover:text-foreground transition-colors cursor-pointer"
                                title="Edit challenge"
                              >
                                <Pencil size={12} aria-hidden="true" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void toggleChallengeVisibility(item)}
                                disabled={togglingId === item.id}
                                className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-control bg-selected px-3 md:min-h-8 md:px-2 text-xs font-medium text-foreground hover:border-border-subtle hover:text-foreground disabled:opacity-50 transition-colors cursor-pointer"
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
                                className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-border-subtle bg-surface px-3 md:min-h-8 md:px-2 text-xs font-medium text-status-fail hover:bg-selected transition-colors cursor-pointer"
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
                                className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-control bg-selected px-4 text-sm font-medium text-foreground hover:border-border-subtle hover:bg-selected hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary cursor-pointer md:min-h-9 md:px-3 md:text-xs"
                                title="Share or invite developers to practice this challenge"
                              >
                                <Share2 size={13} className="text-brand-primary" aria-hidden="true" />
                                <span>Share</span>
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => void startChallenge(item)}
                            disabled={Boolean(startingId)}
                            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border-subtle px-4 text-sm font-semibold text-foreground hover:border-border-subtle hover:bg-selected transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary cursor-pointer md:min-h-9 md:px-4 md:text-xs"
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
                className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface px-4 py-3 text-xs text-secondary"
              >
                <span className="font-mono">
                  Showing {rangeStart} to {rangeEnd} of {totalCount}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateSearchParams({ page: String(page - 1) }, false)}
                    className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-control bg-canvas px-3 text-xs font-medium text-foreground hover:bg-selected disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary md:min-h-8"
                  >
                    <ChevronLeft size={14} aria-hidden="true" />
                    <span>Previous</span>
                  </button>
                  <span className="px-2 font-mono text-foreground">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => updateSearchParams({ page: String(page + 1) }, false)}
                    className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-control bg-canvas px-3 text-xs font-medium text-foreground hover:bg-selected disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary md:min-h-8"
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
