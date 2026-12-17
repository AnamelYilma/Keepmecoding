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
      className="mt-6 rounded-xl border border-zinc-800 bg-zinc-900 p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-center text-[#88BDA4]">
            <Clock className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Spaced Repetition Queue
            </h2>
            <p className="text-xs text-zinc-400">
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
            className="text-xs font-mono text-zinc-300 hover:text-white border border-zinc-700 bg-zinc-950 px-3 py-1.5 rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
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
                  ? 'bg-zinc-950 border-[#88BDA4]/40'
                  : 'bg-zinc-950/70 border-zinc-800'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono">
                    <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-200 font-semibold">
                      {item.language}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                      L{item.level}
                    </span>
                    <span className="text-zinc-500">Rep #{item.repetitionCount + 1}</span>
                  </div>

                  <span
                    className={`font-mono text-[10px] font-semibold px-2 py-0.5 rounded border ${
                      isDue
                        ? 'text-[#88BDA4] border-[#88BDA4]/40 bg-zinc-900'
                        : 'text-zinc-400 border-zinc-800 bg-zinc-900'
                    }`}
                  >
                    {dueLabel}
                  </span>
                </div>

                <h3 className="text-sm font-medium text-zinc-100 line-clamp-1">
                  {item.title}
                </h3>

                <div className="text-[11px] font-mono text-zinc-400">
                  Last result:{' '}
                  <span
                    className={
                      item.lastVerdict === 'PASS'
                        ? 'text-emerald-400'
                        : item.lastVerdict === 'PARTIAL'
                        ? 'text-amber-400'
                        : 'text-rose-400'
                    }
                  >
                    {item.lastVerdict === 'GAVE_UP' ? 'Studied (Give Up)' : item.lastVerdict}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
                <div className="flex items-center gap-1">
                  {[1, 3, 10].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => handleReschedule(item.key, days)}
                      title={`Ask again in ${days} day${days > 1 ? 's' : ''}`}
                      className={`px-2 py-1 rounded text-[10px] font-mono border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] ${
                        item.intervalDays === days
                          ? 'border-[#88BDA4]/50 text-[#88BDA4] bg-zinc-900'
                          : 'border-zinc-800 text-zinc-400 hover:text-zinc-200 bg-zinc-900'
                      }`}
                    >
                      {days}d
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleStopRepeating(item.key)}
                    title="Stop repeating this drill"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono border border-zinc-800 text-zinc-400 hover:text-rose-300 hover:border-rose-500/30 bg-zinc-900 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
                  >
                    <Check className="w-2.5 h-2.5" aria-hidden="true" />
                    <span>Stop</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleSolveFromScratch(item)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#88BDA4] hover:bg-[#9cd1b8] px-3 py-1.5 text-xs font-semibold text-zinc-950 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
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
