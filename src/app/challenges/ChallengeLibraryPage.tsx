'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight, Shuffle } from 'lucide-react';
import SmartPopover from '@/components/common/SmartPopover';
import { CustomSelect, SelectOption } from '@/components/ui/CustomSelect';
import { LANGUAGE_LOGOS, LanguageLogo } from '@/components/ui/LanguageLogo';
import { LEVEL_DEPTHS, TRACK_DEFINITIONS } from '@/lib/prompts/master-prompt';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ChallengeEditModal, type EditableChallengeData } from '@/components/challenges/ChallengeEditModal';
import AppNav from '@/components/navigation/AppNav';
import { InviteModal } from '@/components/challenges/InviteModal';
import { SpacedRepetitionPanel } from '@/components/challenges/SpacedRepetitionPanel';
import { humanizeClientError, readJsonSafely, responseErrorMessage } from '@/lib/errors';
import { formatChallengeDate } from '@/lib/challenges/library';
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
  { value: 'mixed', label: 'Mixed' },
  { value: 'level_asc', label: 'Level: low to high' },
  { value: 'level_desc', label: 'Level: high to low' },
  { value: 'title_asc', label: 'Name: A to Z' },
  { value: 'title_desc', label: 'Name: Z to A' },
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
];

const VALID_SORTS = new Set(SORT_OPTIONS.map((o) => o.value));

type AuthorAttempt = {
  challenge_id: string;
  solver_id: string;
  solver_name: string;
  started_at: string;
  completed_at: string | null;
};

const textButton =
  'inline-flex min-h-11 cursor-pointer items-center font-medium underline underline-offset-[6px] decoration-1 hover:decoration-2 disabled:cursor-not-allowed disabled:opacity-50';

const filterChip =
  'inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 border border-control px-3.5 font-medium whitespace-nowrap hover:bg-surface-hover aria-pressed:border-brand-primary aria-pressed:bg-brand-primary aria-pressed:text-brand-primary-foreground';

const levelName = (level: number) => LEVEL_DEPTHS.find((depth) => level <= depth.max)?.label ?? 'Expert';

/** Built-in topics are stored as "Track 3"; show what the track is about instead. */
function topicLabel(topic: string): string {
  const track = /^Track (\d+)$/.exec(topic);
  return (track && TRACK_DEFINITIONS[Number(track[1]) as keyof typeof TRACK_DEFINITIONS]?.title) || topic;
}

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
  // A mix shows every level and language at once; people's own lists read best newest first.
  const defaultSort = activeTab === 'library' ? 'mixed' : 'newest';
  const rawSort = searchParams.get('sort') ?? defaultSort;
  const sort = VALID_SORTS.has(rawSort) ? rawSort : defaultSort;
  const seed = searchParams.get('seed') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);

  const [queryInput, setQueryInput] = useState(urlQuery);
  const [prevUrlQuery, setPrevUrlQuery] = useState(urlQuery);
  // Searches this box sent that the address has not caught up with yet.
  const [sentQueries, setSentQueries] = useState<string[]>([]);
  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery);
    const sentAt = sentQueries.lastIndexOf(urlQuery);
    if (sentAt >= 0) {
      // Our own search arriving late: keep what the person has typed since.
      setSentQueries(sentQueries.slice(sentAt + 1));
    } else {
      setSentQueries([]);
      setQueryInput(urlQuery);
    }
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
  const [opening, startTransition] = useTransition();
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
    next.set('sort', sort);
    if (sort === 'mixed' && seed) next.set('seed', seed);
    next.set('page', String(page));
    next.set('limit', '20');
    return next.toString();
  }, [activeTab, urlQuery, topic, language, level, type, visibility, sort, seed, page]);

  const currentFetchKey = `${apiQueryString}:${refreshNonce}`;
  const loading = loadedKey !== currentFetchKey;

  // The newest address asked for, until the page shows it.
  const pendingSearch = useRef<string | null>(null);
  useEffect(() => {
    if (pendingSearch.current === searchParams.toString()) pendingSearch.current = null;
  }, [searchParams]);
  useEffect(() => {
    pendingSearch.current = null;
  }, [activeTab]);

  function updateSearchParams(patch: Record<string, string | null>, resetPage = true) {
    // Build on the newest request: two quick changes must not undo each other.
    const next = new URLSearchParams(pendingSearch.current ?? searchParams.toString());
    // The search box is the truth for the text, even when the address is still catching up.
    const q = 'q' in patch ? (patch.q ?? '') : queryInput.trim();
    if (q !== urlQuery) setSentQueries((sent) => [...sent, q]);
    for (const [k, v] of Object.entries({ ...patch, q })) {
      if (!v || (k === 'visibility' && v === 'all') || (k === 'tab' && v === 'library') || (k === 'sort' && v === defaultSort)) {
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
    pendingSearch.current = qs;
    window.history.replaceState(null, '', qs ? `/challenges?${qs}` : '/challenges');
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
    () => [{ value: '', label: 'any topic' }, ...facets.topics.map((t) => ({ value: t, label: topicLabel(t) }))],
    [facets.topics]
  );
  const languageOptions = useMemo<SelectOption[]>(
    () => [{ value: '', label: 'any language' }, ...facets.languages.map((l) => ({ value: l, label: l }))],
    [facets.languages]
  );
  const levelOptions = useMemo<SelectOption[]>(
    () => [
      { value: '', label: 'any level' },
      ...Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `level ${i + 1}` })),
    ],
    []
  );
  const typeOptions = useMemo<SelectOption[]>(
    () => [{ value: '', label: 'practice anything' }, ...facets.types.map((t) => ({ value: t, label: t }))],
    [facets.types]
  );
  const visibilityOptions = useMemo<SelectOption[]>(
    () => [
      { value: 'all', label: 'Everyone' },
      { value: 'built-in', label: 'Keep Me Coding' },
      { value: 'public', label: 'Community' },
      { value: 'private', label: 'Private' },
      { value: 'temporary', label: 'Temporary' },
    ],
    []
  );

  const hasActiveFilters = Boolean(
    urlQuery || topic || language || level || type || (visibility && visibility !== 'all')
  );
  // A collection with nothing in it, so filters would only get in the way of the next action.
  const collectionEmpty = !loading && !error && !hasActiveFilters && totalCount === 0;

  function clearFilters() {
    setQueryInput('');
    updateSearchParams(
      { q: null, topic: null, language: null, level: null, type: null, visibility: null },
      true
    );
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

  const tabs = [
    { id: 'library', label: 'Library', href: '/challenges', count: tabCounts?.library },
    ...(user ? [{ id: 'shared', label: 'Shared with me', href: '/challenges?tab=shared', count: tabCounts?.shared }] : []),
    { id: 'mine', label: 'Mine', href: '/challenges?tab=mine', count: user ? tabCounts?.mine : undefined },
  ];

  return (
    <div className="kmc kmc-app flex min-h-dvh flex-col bg-canvas text-foreground">
      <AppNav user={user} />

      <section className="kmc-mint relative isolate z-20" aria-label="Challenge filters">
        <div className="mx-auto max-w-[1600px] px-4 pb-8 pt-4 max-sm:pb-44 sm:px-6 lg:px-12 lg:pb-12 lg:pt-8">
          <h1 className="sr-only">
            {activeTab === 'mine' ? 'My challenges' : activeTab === 'shared' ? 'Shared with me' : 'Challenge library'}
          </h1>
          <div className="wish kmc-display sm:w-[64%]">
            I want to{' '}
            <CustomSelect inline value={type} onChange={(val) => updateSearchParams({ type: val || null })} options={typeOptions} placeholder={type} aria-label={`Filter by challenge type: ${type || 'any'}`} />{' '}
            about{' '}
            <CustomSelect inline value={topic} onChange={(val) => updateSearchParams({ topic: val || null })} options={topicOptions} placeholder={topicLabel(topic)} aria-label={`Filter by topic: ${topicLabel(topic) || 'any'}`} />
          </div>
        </div>
        <Image
          src="/images/thinker.webp"
          alt=""
          width={736}
          height={736}
          priority
          className="pointer-events-none absolute bottom-0 right-0 -z-10 h-44 w-auto max-w-none sm:h-[min(104%,440px)] lg:right-[max(0px,calc(50vw-800px))]"
        />
      </section>

      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 pb-16 sm:px-6 lg:px-12">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3 pt-5">
          <nav className="flex gap-5 sm:gap-8 md:mr-auto" aria-label="Challenge library views">
            {tabs.map((tab) => (
              <Link
                key={tab.id}
                href={tab.href}
                prefetch={false}
                onNavigate={(event) => {
                  event.preventDefault();
                  window.history.pushState(null, '', tab.href);
                }}
                aria-current={activeTab === tab.id ? 'page' : undefined}
                className="inline-flex min-h-11 items-center whitespace-nowrap font-medium text-secondary underline-offset-[10px] hover:text-foreground aria-[current=page]:text-foreground aria-[current=page]:underline aria-[current=page]:decoration-brand-primary aria-[current=page]:decoration-[3px]"
              >
                {tab.count === undefined ? tab.label : `${tab.label} ${tab.count}`}
              </Link>
            ))}
          </nav>
          {!collectionEmpty && (
            <>
              <label className="w-full md:w-96">
                <span className="sr-only">Search challenges</span>
                <input
                  type="search"
                  className="min-h-12 w-full border border-control bg-canvas px-4 text-base text-foreground placeholder:text-secondary focus:outline-2 focus:outline-brand-primary"
                  value={queryInput}
                  onChange={(event) => setQueryInput(event.target.value)}
                  placeholder="Search by name, topic or language"
                />
              </label>
            </>
          )}
        </div>

        {!collectionEmpty && (
          <div className="mt-5 grid gap-4 border-y border-border-subtle py-5">
            <div role="group" aria-label="Filter by language" className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none]! md:flex-wrap">
              <span className="w-24 shrink-0 font-medium text-secondary max-sm:w-20">Language</span>
              {languageOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={language.toLowerCase() === option.value.toLowerCase()}
                  onClick={() => updateSearchParams({ language: option.value || null })}
                  className={filterChip}
                >
                  {option.value && LANGUAGE_LOGOS[option.value] && <LanguageLogo language={option.value} className="size-5" />}
                  {option.value || 'All'}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Filter by level" className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none]! md:flex-wrap">
              <span className="w-24 shrink-0 font-medium text-secondary max-sm:w-20">Level</span>
              {levelOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={level === option.value}
                  aria-label={option.value ? `Level ${option.value}` : 'All levels'}
                  onClick={() => updateSearchParams({ level: option.value || null })}
                  className={`${filterChip} min-w-11`}
                >
                  {option.value || 'All'}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-24 shrink-0 font-medium text-secondary max-sm:w-20">Sort by</span>
              <div className="w-56 max-sm:w-auto max-sm:min-w-0 max-sm:flex-1"><CustomSelect value={sort} onChange={(val) => updateSearchParams({ sort: val, seed: null })} options={SORT_OPTIONS} aria-label="Sort challenges" /></div>
              {sort === 'mixed' && (
                <button type="button" onClick={() => updateSearchParams({ seed: Date.now().toString(36) })} className={filterChip}>
                  <Shuffle size={18} aria-hidden="true" /> Shuffle
                </button>
              )}
              <div className="ml-auto flex items-center gap-2 max-md:ml-0 max-md:w-full">
                <span className="shrink-0 font-medium text-secondary max-md:w-24 max-sm:w-20">Made by</span>
                <div className="w-48 max-sm:w-auto max-sm:flex-1"><CustomSelect value={visibility} onChange={(val) => updateSearchParams({ visibility: val })} options={visibilityOptions} aria-label="Filter by visibility" /></div>
              </div>
            </div>
          </div>
        )}

        {/* Results count: shown only once loaded, so loading has a single status line below. */}
        <div className="flex min-h-8 flex-wrap items-center gap-x-6 text-secondary">
          {!loading && enrichedItems.length > 0 && hasActiveFilters && (
            <span role="status" aria-live="polite">
              {`${totalCount} ${totalCount === 1 ? 'challenge matches' : 'challenges match'} your filters`}
            </span>
          )}
          {!loading && hasActiveFilters && (
            <button type="button" onClick={clearFilters} className={`${textButton} text-foreground`}>Clear filters</button>
          )}
        </div>

        {statusMessage && (
          <p role="status" aria-live="polite" className="mb-6 border border-border-subtle bg-surface px-4 py-3 text-status-pass">
            {statusMessage}
          </p>
        )}

        {error && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border border-border-subtle bg-surface px-4 py-3 text-status-fail" role="alert">
            <span>
              {error}{' '}
              {!user && <Link href="/login" className="font-medium underline">Sign in</Link>}
            </span>
            <button type="button" onClick={() => setRefreshNonce((n) => n + 1)} className={`${textButton} text-foreground`}>Retry</button>
          </div>
        )}

        {/* The queue lives in browser storage, so it waits for the first response instead of the server render. */}
        {(tabCounts || error) && activeTab === 'library' && !hasActiveFilters && page === 1 && (
          <SpacedRepetitionPanel key={user?.id ?? 'guest'} userId={user?.id ?? null} />
        )}

        {loading ? (
          <p role="status" aria-live="polite" className="border-t border-border-subtle py-16 text-center text-secondary">
            Loading challenges…
          </p>
        ) : null}

        {/* Empty State: four distinct cases, each with one next action. */}
        {!loading && !error && enrichedItems.length === 0 ? (
          <div className="border-t border-border-subtle py-12">
            <h2>
              {hasActiveFilters
                ? 'No challenges match your filters'
                : activeTab === 'mine'
                ? 'You have not created any challenges yet'
                : activeTab === 'shared'
                ? 'No challenges shared with you yet'
                : 'The library has no challenges right now'}
            </h2>
            <p className="mt-3 max-w-xl text-secondary">
              {hasActiveFilters
                ? 'Clear the filters or try a shorter search.'
                : activeTab === 'mine'
                ? 'Paste a challenge you generated with an AI, check it, then practice it or share it.'
                : activeTab === 'shared'
                ? 'When someone sends you an invite link, open it while signed in and the challenge appears here.'
                : 'This usually means the list failed to load. Try again in a moment.'}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
              {activeTab === 'mine' && !hasActiveFilters && (
                <>
                  <Link href="/challenges/create" className={textButton}>Create challenge</Link>
                  <Link href="/mcp" className={textButton}>Connect with MCP</Link>
                </>
              )}
              {activeTab === 'shared' && !hasActiveFilters && (
                <Link href="/challenges" className={textButton}>Browse the library</Link>
              )}
              {activeTab === 'library' && !hasActiveFilters && (
                <button type="button" onClick={() => setRefreshNonce((n) => n + 1)} className={textButton}>Try again</button>
              )}
            </div>
          </div>
        ) : null}

        {!loading && enrichedItems.length > 0 ? (
          <>
            <ul>
                  {enrichedItems.map((item) => {
                    const href = item.id.startsWith('builtin:')
                      ? `/studio?builtin=${encodeURIComponent(item.id.slice(8))}`
                      : `/challenges/${encodeURIComponent(item.id)}`;
                    const solversData = attemptsByChallenge[item.id];
                    const totalAttempts = solversData?.total ?? 0;
                    const isOwner = Boolean(user && item.ownerId === user.id);
                    const done = item.attemptStatus === 'Completed';

                    return (
                      <li
                        key={item.id}
                        className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-4 gap-y-3 border-b border-border-subtle py-6 transition-colors hover:bg-surface sm:grid-cols-[48px_minmax(0,1fr)] sm:gap-x-6 xl:grid-cols-[48px_minmax(0,1fr)_minmax(0,260px)_170px]"
                      >
                        <LanguageLogo language={item.language} className="size-10 sm:size-12" />
                        <div className="min-w-0">
                          <h3 className={`text-[1.375rem]! ${done ? 'text-secondary' : ''}`}>{item.title}</h3>
                          {item.summary && <p className="mt-2 line-clamp-3 max-w-[64ch]">{item.summary}</p>}
                          {item.reason && (
                            <p className="mt-2 max-w-[64ch] text-sm text-secondary">
                              <span className="font-medium text-foreground">Why it matters: </span>
                              {item.reason}
                            </p>
                          )}
                          <p className="mt-2 text-sm text-secondary">
                            By {item.ownerName}
                            {item.createdAt && (
                              <>, <time dateTime={item.createdAt}>{formatChallengeDate(item.createdAt)}</time></>
                            )}
                          </p>
                          {activeTab === 'mine' && (
                            <div className="mt-1 flex flex-wrap items-center gap-x-4 text-sm">
                              <span>
                                {totalAttempts === 0
                                  ? 'Nobody has tried it yet'
                                  : `${totalAttempts} ${totalAttempts === 1 ? 'person' : 'people'} tried it`}
                              </span>
                              {totalAttempts > 0 && solversData && (
                                <SmartPopover
                                  align="left"
                                  trigger={({ isOpen, toggle, ref, ...ariaProps }) => (
                                    <button
                                      type="button"
                                      ref={ref as React.Ref<HTMLButtonElement>}
                                      onClick={toggle}
                                      {...ariaProps}
                                      className={`${textButton} gap-1`}
                                    >
                                      {isOpen ? 'Close' : 'See who'}
                                      <ChevronDown size={14} className={isOpen ? 'rotate-180' : ''} aria-hidden="true" />
                                    </button>
                                  )}
                                >
                                  {() => (
                                    <ul className="divide-y divide-border-subtle text-sm">
                                      {solversData.solvers.map((solv, idx) => (
                                        <li key={`${solv.solver_id}-${idx}`} className="flex items-center justify-between gap-3 py-2">
                                          <span className="font-medium">{solv.solver_name}</span>
                                          <span className={solv.completed_at ? 'text-status-pass' : 'text-secondary'}>
                                            {solv.completed_at ? 'Completed' : 'Started'} {new Date(solv.started_at).toLocaleDateString()}
                                          </span>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </SmartPopover>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="col-start-2 text-secondary xl:col-start-3 xl:pt-1">
                          <p className="font-medium text-foreground">{item.language}, level {item.level} ({levelName(item.level)})</p>
                          <p>{item.type}, {topicLabel(item.topic)}</p>
                          <p className="flex flex-wrap gap-x-4">
                            {item.visibility === 'private' && <span>Private</span>}
                            {item.visibility === 'public' && <span>Public</span>}
                            {item.visibility === 'temporary' && <span className="text-status-warn">Temporary</span>}
                            {done && <span className="text-status-pass">Solved</span>}
                            {item.attemptStatus === 'In progress' && <span className="text-status-warn">In progress</span>}
                          </p>
                        </div>

                        <div className="col-start-2 flex flex-wrap items-center gap-x-5 xl:col-start-4 xl:flex-col xl:items-start">
                          <button
                            type="button"
                            onMouseEnter={() => router.prefetch(href)}
                            onFocus={() => router.prefetch(href)}
                            onClick={() => {
                              setStartingId(item.id);
                              startTransition(() => router.push(href));
                            }}
                            disabled={opening}
                            className="inline-flex min-h-12 cursor-pointer items-center gap-2 whitespace-nowrap bg-brand-primary px-4 font-semibold text-brand-primary-foreground transition-colors hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {opening && startingId === item.id
                              ? 'Opening...'
                              : item.visibility === 'built-in'
                              ? 'Try challenge'
                              : 'View challenge'}
                            <ArrowRight size={16} aria-hidden="true" />
                          </button>
                          {(item.visibility === 'public' || item.visibility === 'built-in' || isOwner) &&
                            item.visibility !== 'temporary' && (
                              <button
                                type="button"
                                onClick={() => setInviteTarget({ id: item.id, title: item.title, visibility: item.visibility, isOwner })}
                                className={textButton}
                                title="Share or invite developers to practice this challenge"
                              >
                                Share
                              </button>
                            )}
                          {activeTab === 'mine' && isOwner && (
                            <div className="flex flex-wrap gap-x-4">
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
                                className={textButton}
                                title="Edit challenge"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => void toggleChallengeVisibility(item)}
                                disabled={togglingId === item.id}
                                className={textButton}
                                title={item.visibility === 'public' ? 'Make private' : 'Publish to library'}
                              >
                                {togglingId === item.id ? 'Updating...' : item.visibility === 'public' ? 'Unpublish' : 'Publish'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteError('');
                                  setDeleteTarget({ id: item.id, title: item.title });
                                }}
                                className={`${textButton} text-status-fail`}
                                title="Delete challenge"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
            </ul>

            <nav aria-label="Challenge library pagination" className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-5 text-secondary">
              <span>Showing {rangeStart} to {rangeEnd} of {totalCount}</span>
              <div className="flex items-center gap-5">
                <button type="button" disabled={page <= 1} onClick={() => updateSearchParams({ page: String(page - 1) }, false)} className={`${textButton} gap-1 text-foreground`}>
                  <ChevronLeft size={16} aria-hidden="true" /> Previous
                </button>
                <span>Page {page} of {totalPages}</span>
                <button type="button" disabled={page >= totalPages} onClick={() => updateSearchParams({ page: String(page + 1) }, false)} className={`${textButton} gap-1 text-foreground`}>
                  Next <ChevronRight size={16} aria-hidden="true" />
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
      </main>
    </div>
  );
}
