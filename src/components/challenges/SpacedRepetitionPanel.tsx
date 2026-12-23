'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { LanguageLogo } from '@/components/ui/LanguageLogo';
import {
  SpacedRepetitionItem,
  formatDueLabel,
  getActiveSrsItems,
  rescheduleSrsItem,
  stopRepeatingSrsItem,
} from '@/lib/storage/spaced-repetition';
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

  const smallButton =
    'min-h-11 cursor-pointer font-medium focus-visible:outline-2 underline-offset-[6px] hover:underline aria-pressed:text-brand-primary aria-pressed:underline';

  return (
    <section
      aria-label="Spaced repetition review queue"
      className="mb-8 border-t border-border-subtle pt-6"
    >
      <h2>Solve again</h2>
      <div className="min-w-0">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 text-secondary">
          <p>
            {dueItems.length > 0
              ? `${dueItems.length} ${dueItems.length === 1 ? 'challenge is' : 'challenges are'} due to solve again from scratch.`
              : `${items.length} scheduled ${items.length === 1 ? 'challenge' : 'challenges'} waiting for review.`}
          </p>
          {dueItems.length > 0 && items.length > dueItems.length && (
            <button type="button" onClick={() => setShowUpcoming((prev) => !prev)} className={`${smallButton} text-foreground underline`}>
              {showUpcoming ? `Show due only (${dueItems.length})` : `Show all scheduled (${items.length})`}
            </button>
          )}
        </div>
        <ul>
          {visibleItems.slice(0, 6).map((item) => (
            <li
              key={item.key}
              className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-4 gap-y-2 border-b border-border-subtle py-6 sm:grid-cols-[48px_minmax(0,1fr)] sm:gap-x-6 xl:grid-cols-[48px_minmax(0,1fr)_170px]"
            >
              <LanguageLogo language={item.language} className="size-10 sm:size-12" />
              <div className="min-w-0">
                <h3 className="text-[1.375rem]!">{item.title}</h3>
                <p className="mt-2 flex flex-wrap gap-x-4 text-secondary">
                  <span className={item.nextReviewAt <= now ? 'text-brand-primary' : undefined}>{formatDueLabel(item.nextReviewAt, now)}</span>
                  <span>{item.language}, level {item.level}, try {item.repetitionCount + 1}</span>
                  <span>
                    Last result:{' '}
                    {item.lastVerdict === 'GAVE_UP' ? 'gave up' : item.lastVerdict.toLowerCase()}
                  </span>
                </p>
                <div className="flex flex-wrap items-center gap-x-4 text-secondary">
                  <span>Ask me again in</span>
                  {[1, 3, 10].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => handleReschedule(item.key, days)}
                      aria-pressed={item.intervalDays === days}
                      className={smallButton}
                    >
                      {days} {days === 1 ? 'day' : 'days'}
                    </button>
                  ))}
                  <button type="button" onClick={() => handleStopRepeating(item.key)} title="Stop repeating this challenge" className={smallButton}>
                    never
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleSolveFromScratch(item)}
                className="col-start-2 inline-flex min-h-12 cursor-pointer items-center gap-2 self-start justify-self-start whitespace-nowrap bg-brand-primary px-4 font-semibold text-brand-primary-foreground transition-colors hover:bg-brand-primary-hover xl:col-start-3"
              >
                Solve from scratch <ArrowRight size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
