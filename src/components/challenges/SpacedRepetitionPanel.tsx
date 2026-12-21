'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, RotateCcw, ArrowRight, Check } from 'lucide-react';
import {
  SpacedRepetitionItem,
  formatDueLabel,
  getActiveSrsItems,
  rescheduleSrsItem,
  stopRepeatingSrsItem,
} from '@/lib/storage/spaced-repetition';
import { SAMPLE_CHALLENGES } from '@/lib/sample-challenges';
import { validateRawChallenge } from '@/lib/parser/challenge-validator';

interface SpacedRepetitionPanelProps {
  userId: string | null;
}

export function SpacedRepetitionPanel({ userId }: SpacedRepetitionPanelProps) {
  const router = useRouter();
  const [items, setItems] = useState<SpacedRepetitionItem[]>(() => getActiveSrsItems(userId));
  const [showUpcoming, setShowUpcoming] = useState(false);
  const [now] = useState(() => Date.now());

  if (items.length === 0) return null;

  const dueItems = items.filter((item) => item.nextReviewAt <= now);
  const visibleItems = showUpcoming || dueItems.length === 0 ? items : dueItems;

  const handleSolveFromScratch = (item: SpacedRepetitionItem) => {
    sessionStorage.setItem('pending_fresh', '1');

    if (item.builtinId) {
      const sample = SAMPLE_CHALLENGES.find((s) => s.id === item.builtinId);
      const parsed = sample ? validateRawChallenge(sample.raw).challenge : null;
      if (parsed) {
        sessionStorage.setItem('active_workspace_challenge', JSON.stringify(parsed));
        sessionStorage.setItem('active_workspace_id', `builtin:${item.builtinId}`);
        sessionStorage.setItem('pending_challenge', JSON.stringify(parsed));
        sessionStorage.setItem('pending_challenge_id', `builtin:${item.builtinId}`);
      }
      router.push(`/studio?builtin=${encodeURIComponent(item.builtinId)}&fresh=1`);
      return;
    }

    if (item.challengeId) {
      sessionStorage.removeItem('pending_challenge');
      sessionStorage.removeItem('pending_challenge_id');
      router.push(`/studio?id=${encodeURIComponent(item.challengeId)}&fresh=1`);
      return;
    }

    if (item.challengeSnapshot) {
      const serialized = JSON.stringify(item.challengeSnapshot);
      sessionStorage.setItem('active_workspace_challenge', serialized);
      sessionStorage.removeItem('active_workspace_id');
      sessionStorage.setItem('pending_challenge', serialized);
      sessionStorage.removeItem('pending_challenge_id');
      router.push('/studio?fresh=1');
    }
  };

  const handleReschedule = (key: string, days: number) => {
    setItems(rescheduleSrsItem(userId, key, days).filter((i) => i.active));
  };

  const handleStopRepeating = (key: string) => {
    setItems(stopRepeatingSrsItem(userId, key).filter((i) => i.active));
  };

  return (
    <section
      aria-label="Spaced repetition review queue"
      className="mt-6 rounded-xl border border-border-subtle bg-surface p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-canvas border border-border-subtle flex items-center justify-center text-brand-primary">
            <Clock className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Spaced Repetition Queue
            </h2>
            <p className="text-xs text-secondary">
              {dueItems.length > 0
                ? `${dueItems.length} ${dueItems.length === 1 ? 'drill is' : 'drills are'} due to solve again from scratch.`
                : `${items.length} scheduled ${items.length === 1 ? 'drill' : 'drills'} waiting for review.`}
            </p>
          </div>
        </div>

        {dueItems.length > 0 && items.length > dueItems.length && (
          <button
            type="button"
            onClick={() => setShowUpcoming((prev) => !prev)}
            className="text-xs font-mono text-foreground hover:text-foreground border border-control bg-canvas px-3 py-2 rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            {showUpcoming ? `Show Due Only (${dueItems.length})` : `Show All Scheduled (${items.length})`}
          </button>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {visibleItems.slice(0, 6).map((item) => {
          const isDue = item.nextReviewAt <= now;
          const dueLabel = formatDueLabel(item.nextReviewAt, now);

          return (
            <div
              key={item.key}
              className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                isDue
                  ? 'bg-canvas border-brand-primary'
                  : 'bg-canvas border-border-subtle'
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 text-xs font-mono">
                    <span className="px-2 py-0.5 rounded bg-surface border border-border-subtle text-foreground font-semibold">
                      {item.language}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-surface border border-border-subtle text-secondary">
                      L{item.level}
                    </span>
                    <span className="text-secondary">Rep #{item.repetitionCount + 1}</span>
                  </div>

                  <span
                    className={`font-mono text-xs font-semibold px-2 py-0.5 rounded border ${
                      isDue
                        ? 'text-brand-primary border-brand-primary bg-surface'
                        : 'text-secondary border-border-subtle bg-surface'
                    }`}
                  >
                    {dueLabel}
                  </span>
                </div>

                <h3 className="text-sm font-medium text-foreground line-clamp-1">
                  {item.title}
                </h3>

                <div className="text-xs font-mono text-secondary">
                  Last result:{' '}
                  <span
                    className={
                      item.lastVerdict === 'PASS'
                        ? 'text-status-pass'
                        : item.lastVerdict === 'PARTIAL'
                        ? 'text-status-warn'
                        : 'text-status-fail'
                    }
                  >
                    {item.lastVerdict === 'GAVE_UP' ? 'Studied (Give Up)' : item.lastVerdict}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border-subtle">
                <div className="flex items-center gap-1">
                  {[1, 3, 10].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => handleReschedule(item.key, days)}
                      title={`Ask again in ${days} day${days > 1 ? 's' : ''}`}
                      className={`px-2 py-1 rounded text-xs font-mono border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                        item.intervalDays === days
                          ? 'border-brand-primary text-brand-primary bg-surface'
                          : 'border-border-subtle text-secondary hover:text-foreground bg-surface'
                      }`}
                    >
                      {days}d
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleStopRepeating(item.key)}
                    title="Stop repeating this drill"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-mono border border-border-subtle text-secondary hover:text-status-fail hover:border-control bg-surface cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                  >
                    <Check className="w-2.5 h-2.5" aria-hidden="true" />
                    <span>Stop</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleSolveFromScratch(item)}
                  className="inline-flex items-center gap-1 rounded-lg bg-brand-primary hover:bg-brand-primary-hover px-3 py-2 text-xs font-semibold text-brand-primary-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Solve from Scratch</span>
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
