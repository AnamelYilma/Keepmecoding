'use client';

import { useState } from 'react';
import { navigateTabs } from './tabNavigation';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { TRACK_DEFINITIONS } from '@/lib/prompts/master-prompt';

type CategoryFilter = 'All' | 'Backend' | 'Frontend' | 'Security' | 'Systems & Architecture';

const CATEGORY_TABS: { id: CategoryFilter; label: string }[] = [
  { id: 'All', label: 'All' },
  { id: 'Backend', label: 'Backend' },
  { id: 'Frontend', label: 'Frontend' },
  { id: 'Security', label: 'Security' },
  { id: 'Systems & Architecture', label: 'Systems' },
];

const TRACK_ROWS = Object.entries(TRACK_DEFINITIONS).map(([num, def]) => ({
  id: Number(num),
  padId: num.padStart(2, '0'),
  ...def,
}));

const LANGUAGES = ['TypeScript', 'Go', 'Python', 'PHP', 'Rust'];

// Tracks without built-in challenges would open an empty studio, so they render as plain text
export default function TrackGrid({ availableTracks }: { availableTracks: number[] }) {
  const [category, setCategory] = useState(CATEGORY_TABS[0]);

  const visibleTracks =
    category.id === 'All'
      ? TRACK_ROWS
      : TRACK_ROWS.filter((track) => track.category === category.id);

  const tabClass = (selected: boolean) =>
    `min-h-[44px] rounded-full px-3 font-mono text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
      selected ? 'bg-brand-primary font-semibold text-brand-primary-foreground' : 'text-secondary hover:bg-surface-hover hover:text-foreground'
    }`;

  return (
    <section id="tracks" className="scroll-mt-20 border-b border-border-subtle bg-canvas">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <span className="font-mono text-xs uppercase tracking-[0.16em] text-brand-primary">
              06 // {TRACK_ROWS.length} Tracks &middot; Levels 1 to 12
            </span>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Production curriculum.</h2>
          </div>

          <div className="flex flex-col items-start gap-1 lg:items-end">
            <div className="flex flex-wrap gap-1" role="tablist" onKeyDown={navigateTabs} aria-label="Filter tracks by area">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`tracks-tab-${tab.label}`}
                  aria-controls="tracks-panel"
                  aria-selected={category === tab}
                  tabIndex={category === tab ? 0 : -1}
                  onClick={() => setCategory(tab)}
                  className={tabClass(category === tab)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span aria-live="polite" className="text-sm text-secondary tabular-nums">
              Showing {visibleTracks.length} of {TRACK_ROWS.length} tracks
            </span>
          </div>
        </div>

        <div id="tracks-panel" role="tabpanel" aria-labelledby={`tracks-tab-${category.label}`}>
          <ul className="mt-8 grid gap-x-10 border-t border-border-subtle lg:grid-cols-2">
            {visibleTracks.map((track) => (
              <li key={track.id} className="border-b border-border-subtle">
                {availableTracks.includes(track.id) ? (
                  <Link
                    href={`/studio?track=${track.id}`}
                    className="group flex min-h-[56px] items-center justify-between gap-3 px-2 py-3 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                  >
                    <span className="flex min-w-0 items-baseline gap-3">
                      <span className="w-6 shrink-0 font-mono text-sm text-brand-primary tabular-nums">{track.padId}</span>
                      <span className="min-w-0 text-sm font-semibold text-foreground">{track.title}</span>
                    </span>
                    <ArrowRight size={16} className="shrink-0 text-secondary group-hover:text-foreground" aria-hidden="true" />
                  </Link>
                ) : (
                  <div className="flex min-h-[56px] items-center justify-between gap-3 px-2 py-3">
                    <span className="flex min-w-0 items-baseline gap-3">
                      <span className="w-6 shrink-0 font-mono text-sm text-secondary tabular-nums">{track.padId}</span>
                      <span className="min-w-0 text-base text-secondary">{track.title}</span>
                    </span>
                    <span className="shrink-0 text-sm text-secondary">No challenges yet</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-6 font-mono text-xs uppercase tracking-wider">
          <span className="mr-auto py-3 text-secondary">{LANGUAGES.join(' \u00b7 ')}</span>
          <Link
            href="/challenges/create"
            className="inline-flex min-h-[44px] items-center text-foreground hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            Custom Creator + Invites
          </Link>
          <Link
            href="/settings/agents"
            className="inline-flex min-h-[44px] items-center text-foreground hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            MCP /api/mcp
          </Link>
        </div>
      </div>
    </section>
  );
}
