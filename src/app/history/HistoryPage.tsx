'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Trash2,
} from 'lucide-react';
import AppNav from '@/components/navigation/AppNav';
import { CustomSelect, type SelectOption } from '@/components/ui/CustomSelect';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  clearAllHistory,
  deleteAccountHistoryEntry,
  fetchAccountHistory,
  type HistoryRecord,
  type HistoryStats,
} from '@/lib/storage/history';

const VERDICT_OPTIONS: SelectOption[] = [
  { value: '', label: 'All verdicts' },
  { value: 'PASS', label: 'PASS' },
  { value: 'PARTIAL', label: 'PARTIAL' },
  { value: 'FAIL', label: 'FAIL' },
];

export default function HistoryPage({
  initialUser = null,
}: {
  initialUser?: { id: string; email?: string; name: string } | null;
}) {
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [stats, setStats] = useState<HistoryStats>({
    total: 0,
    passCount: 0,
    passRate: 0,
    uniqueTracks: [],
  });
  const [languages, setLanguages] = useState<string[]>([]);
  // null until the first load finishes, so the page never claims a source it has not confirmed.
  const [source, setSource] = useState<'account' | 'local' | null>(null);
  const [verdict, setVerdict] = useState('');
  const [language, setLanguage] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);
  const hasFilters = Boolean(verdict || language);
  // A signed-in user only gets browser-saved records when the account request failed.
  const syncFailed = source === 'local' && Boolean(initialUser);

  const loadHistory = useCallback(async () => {
    const res = await fetchAccountHistory({
      page,
      limit: 20,
      verdict,
      language,
      userId: initialUser?.id,
    });
    setRecords(res.records);
    setStats(res.stats);
    setLanguages(res.facets.languages);
    setSource(res.source);
    setTotalCount(res.totalCount);
    setTotalPages(res.totalPages);
    setLoading(false);
  }, [page, verdict, language, initialUser?.id]);

  useEffect(() => {
    let active = true;
    fetchAccountHistory({
      page,
      limit: 20,
      verdict,
      language,
      userId: initialUser?.id,
    }).then((res) => {
      if (!active) return;
      setRecords(res.records);
      setStats(res.stats);
      setLanguages(res.facets.languages);
      setSource(res.source);
      setTotalCount(res.totalCount);
      setTotalPages(res.totalPages);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [page, verdict, language, initialUser?.id, reloadNonce]);

  function changeFilter(update: () => void) {
    setLoading(true);
    setPage(1);
    update();
  }

  function clearFilters() {
    changeFilter(() => {
      setVerdict('');
      setLanguage('');
    });
  }

  function retrySync() {
    setLoading(true);
    setStatusMessage('');
    setReloadNonce((n) => n + 1);
  }

  const languageOptions = useMemo<SelectOption[]>(
    () => [{ value: '', label: 'All languages' }, ...languages.map((l) => ({ value: l, label: l }))],
    [languages]
  );

  async function handleDeleteOne(id: string) {
    if (deletingId) return;
    setDeletingId(id);
    setStatusMessage('');
    let deleted = true;
    if (source === 'account') {
      deleted = await deleteAccountHistoryEntry(id);
    }
    if (!deleted) {
      setDeletingId(null);
      setStatusMessage('Could not remove that history entry. Check your connection and try again.');
      return;
    }
    await loadHistory();
    setDeletingId(null);
    setStatusMessage('Removed history entry.');
  }

  async function handleClearAll() {
    if (clearing) return;
    setClearing(true);
    setStatusMessage('');
    const result = await clearAllHistory();
    setClearOpen(false);
    setClearing(false);
    setPage(1);
    await loadHistory();
    if (source === 'account' && !result.remoteCleared) {
      setStatusMessage('Cleared browser history, but could not clear your account history. Please try again.');
      return;
    }
    setStatusMessage('Practice history cleared.');
  }

  return (
    <div className="kmc kmc-app min-h-dvh bg-canvas text-foreground flex flex-col font-sans">
      <AppNav user={initialUser} />

      <main className="flex-1">
        <div className="mx-auto max-w-5xl px-4 pb-12 sm:px-6">
          <header className="kmc-mint kmc-band flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1>Practice history</h1>
              {source && !syncFailed && (
                <p className="mt-1 text-sm text-foreground">
                  {source === 'account'
                    ? 'Saved to your account.'
                    : 'Saved in this browser only. Sign in to keep it across devices.'}
                </p>
              )}
            </div>

            {stats.total > 0 && (
              <button
                type="button"
                onClick={() => setClearOpen(true)}
                className="inline-flex min-h-11 md:min-h-9 items-center gap-1 rounded-lg border border-border-subtle bg-surface px-3 text-sm font-medium text-status-fail hover:bg-surface-hover cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <Trash2 size={13} aria-hidden="true" />
                <span>Clear history</span>
              </button>
            )}
          </header>

          {syncFailed && !loading && (
            <div role="alert" className="mt-6 flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-foreground">
                Could not load your account history. Showing only what this browser saved.
              </p>
              <button
                type="button"
                onClick={retrySync}
                className="inline-flex min-h-11 md:min-h-9 shrink-0 items-center justify-center rounded-lg border border-control bg-canvas px-3 text-sm font-medium text-foreground hover:bg-selected cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                Try again
              </button>
            </div>
          )}

          {stats.total > 0 && (
            <>
              <p className="mt-6 text-sm text-foreground" aria-label="Practice summary">
                <span className="font-mono text-foreground">{stats.total}</span> {stats.total === 1 ? 'session' : 'sessions'}
                <span className="mx-2 text-secondary" aria-hidden="true">·</span>
                <span className="font-mono text-foreground">{stats.passRate}%</span> passed
                <span className="mx-2 text-secondary" aria-hidden="true">·</span>
                <span className="font-mono text-foreground">{stats.uniqueTracks.length}</span> of 10 tracks practiced
              </p>

              <section className="mt-4 grid gap-3 sm:grid-cols-2" aria-label="Filter history">
                <CustomSelect
                  value={verdict}
                  onChange={(val) => changeFilter(() => setVerdict(val))}
                  options={VERDICT_OPTIONS}
                  aria-label="Filter by verdict"
                />
                <CustomSelect
                  value={language}
                  onChange={(val) => changeFilter(() => setLanguage(val))}
                  options={languageOptions}
                  aria-label="Filter by language"
                />
              </section>
            </>
          )}

          {statusMessage && (
            <p
              role="status"
              aria-live="polite"
              className="mt-4 rounded-lg border border-border-subtle bg-surface px-4 py-2 text-xs text-status-pass"
            >
              {statusMessage}
            </p>
          )}

          {/* Records */}
          {loading ? (
            <p role="status" className="py-12 text-center text-sm text-foreground">Loading history…</p>
          ) : records.length === 0 && hasFilters ? (
            <div className="mt-6 rounded-xl border border-border-subtle bg-surface p-8 text-center">
              <h2 className="font-medium text-foreground">No sessions match these filters</h2>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 inline-flex min-h-11 md:min-h-9 items-center rounded-lg border border-control bg-canvas px-4 text-sm font-medium text-foreground hover:bg-selected cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                Clear filters
              </button>
            </div>
          ) : records.length === 0 ? (
            <div className="mt-6 rounded-xl border border-border-subtle bg-surface p-8 text-center">
              <h2 className="font-medium text-foreground">No practice history yet</h2>
              <p className="mt-1 text-sm text-foreground">
                Submit a solution in the editor and the result is listed here.
              </p>
              <Link
                href="/challenges"
                className="mt-4 inline-flex min-h-11 md:min-h-9 items-center gap-1 rounded-lg bg-brand-primary px-4 text-sm font-semibold text-brand-primary-foreground hover:bg-brand-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                <span>Browse challenges</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <>
              <ul className="mt-5 space-y-2">
                {records.map((record) => {
                  const isPass = record.verdict === 'PASS';
                  const isPartial = record.verdict === 'PARTIAL';
                  const challengeHref = record.challengeId
                    ? `/challenges/${record.challengeId}`
                    : record.builtinId
                    ? `/studio?builtin=${record.builtinId}`
                    : null;

                  return (
                    <li
                      key={record.id}
                      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-border-subtle bg-surface p-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={`text-xs font-mono px-2 py-0.5 rounded border font-semibold ${
                              isPass
                                ? 'bg-canvas border-border-subtle text-status-pass'
                                : isPartial
                                ? 'bg-canvas border-border-subtle text-status-warn'
                                : 'bg-canvas border-border-subtle text-status-fail'
                            }`}
                          >
                            {record.verdict}
                          </span>
                          <span className="font-mono text-secondary">
                            Track {record.track} · Level {record.level}
                          </span>
                          <span className="font-mono text-secondary">{record.language}</span>
                          <span className="font-mono text-secondary">{record.type}</span>
                        </div>
                        <p className="text-sm font-medium text-foreground truncate">{record.taskTitle}</p>
                        <p className="text-xs font-mono text-secondary">
                          {new Date(record.timestamp).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {challengeHref && (
                          <Link
                            href={challengeHref}
                            className="inline-flex min-h-11 md:min-h-8 items-center gap-1 rounded-lg border border-control bg-canvas px-3 text-xs font-medium text-foreground hover:bg-selected focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                          >
                            <span>Open</span>
                            <ArrowRight size={12} aria-hidden="true" />
                          </Link>
                        )}
                        {source === 'account' && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteOne(record.id)}
                            disabled={deletingId === record.id}
                            className="inline-flex min-h-11 min-w-11 md:min-h-8 md:min-w-8 items-center justify-center rounded-lg border border-border-subtle bg-canvas text-foreground hover:border-border-subtle hover:text-status-fail disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                            title="Delete history entry"
                            aria-label="Delete history entry"
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>

              {totalPages > 1 && (
                <nav
                  aria-label="History pagination"
                  className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface px-4 py-3 text-xs text-foreground"
                >
                  <span className="font-mono">{totalCount} total sessions</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => { setLoading(true); setPage((p) => Math.max(1, p - 1)); }}
                      className="inline-flex min-h-11 md:min-h-8 items-center gap-1 rounded-lg border border-control bg-canvas px-3 text-foreground hover:bg-selected disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                    >
                      <ChevronLeft size={14} aria-hidden="true" />
                      <span>Previous</span>
                    </button>
                    <span className="font-mono text-foreground">
                      Page {page} of {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => { setLoading(true); setPage((p) => Math.min(totalPages, p + 1)); }}
                      className="inline-flex min-h-11 md:min-h-8 items-center gap-1 rounded-lg border border-control bg-canvas px-3 text-foreground hover:bg-selected disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                    >
                      <span>Next</span>
                      <ChevronRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                </nav>
              )}
            </>
          )}
        </div>
      </main>

      <ConfirmDialog
        isOpen={clearOpen}
        title="Clear practice history?"
        description="This removes all recorded practice sessions from your account and this browser. This cannot be undone."
        confirmLabel="Clear history"
        loading={clearing}
        onCancel={() => !clearing && setClearOpen(false)}
        onConfirm={handleClearAll}
      />
    </div>
  );
}
