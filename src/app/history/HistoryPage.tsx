'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  History as HistoryIcon,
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
  const [source, setSource] = useState<'account' | 'local'>('account');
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
  }, [page, verdict, language, initialUser?.id]);

  const languageOptions = useMemo<SelectOption[]>(
    () => [{ value: '', label: 'All languages' }, ...languages.map((l) => ({ value: l, label: l }))],
    [languages]
  );

  async function handleDeleteOne(id: string) {
    if (deletingId) return;
    setDeletingId(id);
    setStatusMessage('');
    if (source === 'account') {
      await deleteAccountHistoryEntry(id);
    }
    await loadHistory();
    setDeletingId(null);
    setStatusMessage('Removed history entry.');
  }

  async function handleClearAll() {
    if (clearing) return;
    setClearing(true);
    setStatusMessage('');
    await clearAllHistory();
    setClearOpen(false);
    setClearing(false);
    setPage(1);
    await loadHistory();
    setStatusMessage('Practice history cleared.');
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans">
      <AppNav user={initialUser} />

      <main className="flex-1">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-[#88BDA4]">
                <HistoryIcon size={18} aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">Practice History</h1>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {source === 'account'
                    ? 'Synced to your KeepCoding account.'
                    : 'Showing local browser history (sign in to sync across devices).'}
                </p>
              </div>
            </div>

            {stats.total > 0 && (
              <button
                type="button"
                onClick={() => setClearOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-zinc-900 px-3 py-2 text-xs font-medium text-rose-400 hover:bg-zinc-800 cursor-pointer"
              >
                <Trash2 size={13} aria-hidden="true" />
                <span>Clear history</span>
              </button>
            )}
          </header>

          {/* Summary Stats */}
          <section className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Practice summary">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
              <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Total sessions</span>
              <p className="mt-1 text-2xl font-semibold font-mono text-zinc-100">{stats.total}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
              <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Pass rate</span>
              <p className="mt-1 text-2xl font-semibold font-mono text-emerald-400">{stats.passRate}%</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
              <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Tracks practiced</span>
              <p className="mt-1 text-2xl font-semibold font-mono text-zinc-100">
                {stats.uniqueTracks.length} / 10
              </p>
            </div>
          </section>

          {/* Filters */}
          <section className="mt-5 grid gap-3 sm:grid-cols-2 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
            <CustomSelect
              value={verdict}
              onChange={(val) => {
                setPage(1);
                setVerdict(val);
              }}
              options={VERDICT_OPTIONS}
              aria-label="Filter by verdict"
            />
            <CustomSelect
              value={language}
              onChange={(val) => {
                setPage(1);
                setLanguage(val);
              }}
              options={languageOptions}
              aria-label="Filter by language"
            />
          </section>

          {statusMessage && (
            <p
              role="status"
              aria-live="polite"
              className="mt-4 rounded-lg border border-emerald-500/30 bg-zinc-900 px-4 py-2.5 text-xs text-emerald-400"
            >
              {statusMessage}
            </p>
          )}

          {/* Records */}
          {loading ? (
            <p className="py-12 text-center text-sm text-zinc-400">Loading history...</p>
          ) : records.length === 0 ? (
            <div className="mt-6 rounded-xl border border-zinc-800 bg-zinc-900 p-8 text-center">
              <HistoryIcon className="mx-auto text-zinc-500" size={24} aria-hidden="true" />
              <h2 className="mt-3 font-medium text-zinc-200">No practice history yet</h2>
              <p className="mt-1 text-sm text-zinc-400">
                Complete a challenge in the Studio workspace to record your progress.
              </p>
              <Link
                href="/challenges"
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#88BDA4] px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-[#9cd1b8]"
              >
                <span>Browse challenges</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <>
              <ul className="mt-5 space-y-2.5">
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
                      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-zinc-800 bg-zinc-900 p-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded border font-semibold ${
                              isPass
                                ? 'bg-zinc-950 border-emerald-500/30 text-emerald-400'
                                : isPartial
                                ? 'bg-zinc-950 border-amber-500/30 text-amber-400'
                                : 'bg-zinc-950 border-rose-500/30 text-rose-400'
                            }`}
                          >
                            {record.verdict}
                          </span>
                          <span className="font-mono text-zinc-400">
                            Track {record.track} · Level {record.level}
                          </span>
                          <span className="font-mono text-zinc-500">{record.language}</span>
                          <span className="font-mono text-zinc-500">{record.type}</span>
                        </div>
                        <p className="text-sm font-medium text-zinc-100 truncate">{record.taskTitle}</p>
                        <p className="text-[11px] font-mono text-zinc-500">
                          {new Date(record.timestamp).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {challengeHref && (
                          <Link
                            href={challengeHref}
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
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
                            className="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-400 hover:border-rose-500/30 hover:text-rose-400 disabled:opacity-50 cursor-pointer"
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
                  className="mt-5 flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-xs text-zinc-400"
                >
                  <span className="font-mono">{totalCount} total sessions</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-zinc-200 hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft size={14} aria-hidden="true" />
                      <span>Previous</span>
                    </button>
                    <span className="font-mono text-zinc-300">
                      Page {page} of {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-zinc-200 hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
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
