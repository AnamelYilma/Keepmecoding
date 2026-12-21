'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, History, Trash2, X } from 'lucide-react';
import {
  clearAllHistory,
  fetchAccountHistory,
  getHistory,
  type HistoryRecord,
} from '@/lib/storage/history';

interface HistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onHistoryChange?: () => void;
}

export function HistoryDrawer({ isOpen, onClose, onHistoryChange }: HistoryDrawerProps) {
  const [history, setHistory] = useState<HistoryRecord[]>(() => {
    return typeof window !== 'undefined' ? getHistory() : [];
  });
  const [source, setSource] = useState<'account' | 'local'>('local');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetchAccountHistory({ limit: 50 }).then((res) => {
      if (!active) return;
      setHistory(res.records);
      setSource(res.source);
    });
    return () => {
      active = false;
    };
  }, [isOpen]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleClear = async () => {
    if (confirm('Clear all practice history? This action cannot be undone.')) {
      await clearAllHistory();
      setHistory([]);
      onHistoryChange?.();
    }
  };

  const passedCount = history.filter((h) => h.verdict === 'PASS').length;
  const passRate = history.length > 0 ? Math.round((passedCount / history.length) * 100) : 0;
  const uniqueTracks = Array.from(new Set(history.map((h) => h.track))).sort((a, b) => a - b);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-canvas/80 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Practice history panel"
        className="relative w-full max-w-md bg-canvas border-l border-border-subtle p-6 flex flex-col z-10 overflow-hidden"
      >
        {/* Panel Header */}
        <div className="flex items-center justify-between pb-4 border-b border-border-subtle">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-surface border border-border-subtle flex items-center justify-center text-brand-primary ">
              <History className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">Practice History</h2>
              <p className="text-xs text-secondary font-mono">
                {history.length} {history.length === 1 ? 'session' : 'sessions'} ({source})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => void handleClear()}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs text-secondary hover:text-status-fail hover:bg-surface-hover border border-transparent hover:border-control transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                title="Clear all records"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-secondary hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              title="Close panel"
              aria-label="Close panel"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Summary Stats Card */}
        {history.length > 0 && (
          <div className="my-4 p-4 rounded-xl bg-surface border border-border-subtle grid grid-cols-3 gap-2 text-center">
            <div className="space-y-0.5">
              <span className="text-xs text-secondary block font-mono">Total</span>
              <span className="text-sm font-semibold font-mono text-foreground">{history.length}</span>
            </div>
            <div className="space-y-0.5 border-x border-border-subtle">
              <span className="text-xs text-secondary block font-mono">Pass Rate</span>
              <span className="text-sm font-semibold font-mono text-brand-primary">{passRate}%</span>
            </div>
            <div className="space-y-0.5">
              <span className="text-xs text-secondary block font-mono">Tracks</span>
              <span className="text-sm font-semibold font-mono text-foreground">{uniqueTracks.length} / 10</span>
            </div>
          </div>
        )}

        {/* History Records List */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {history.length === 0 ? (
            <div className="py-16 text-center text-xs text-secondary space-y-1">
              <p>No practice history recorded yet.</p>
              <p className="text-xs text-secondary">Submit a challenge solution to begin logging progress.</p>
            </div>
          ) : (
            history.map((record) => {
              const isPass = record.verdict === 'PASS';
              const isPartial = record.verdict === 'PARTIAL';
              const dateStr = new Date(record.timestamp).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
              });

              return (
                <div
                  key={record.id}
                  className="p-4 rounded-xl bg-surface border border-border-subtle hover:border-control text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-mono px-2 py-0.5 rounded-lg font-semibold border ${
                          isPass
                            ? 'bg-canvas border-border-subtle text-status-pass'
                            : isPartial
                            ? 'bg-canvas border-border-subtle text-status-warn'
                            : 'bg-canvas border-border-subtle text-status-fail'
                        }`}
                      >
                        {record.verdict}
                      </span>
                      <span className="text-xs font-mono text-secondary">
                        Track {record.track} (Lvl {record.level})
                      </span>
                    </div>
                    <span className="text-xs text-secondary font-mono">{dateStr}</span>
                  </div>

                  <p className="text-foreground font-medium truncate">{record.taskTitle}</p>

                  <div className="flex items-center gap-2 text-xs text-secondary font-mono">
                    <span>{record.type}</span>
                    <span>|</span>
                    <span>{record.language}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="pt-3 mt-3 border-t border-border-subtle">
          <Link
            href="/history"
            onClick={onClose}
            className="w-full inline-flex items-center justify-center gap-1 rounded-xl border border-control bg-surface px-4 py-2 text-xs font-semibold text-foreground hover:bg-surface-hover"
          >
            <span>View full history</span>
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
