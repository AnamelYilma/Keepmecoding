import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

const LEVEL_CURVE = [
  { band: 'Starter', range: 'L1-2', scope: '1 function · 5-15 lines' },
  { band: 'Core', range: 'L3-5', scope: '2-3 functions · edge checks' },
  { band: 'Advanced', range: 'L6-8', scope: '4-5 parts · multi-file' },
  { band: 'Expert', range: 'L9-12', scope: '6-8 tasks · production rigor' },
];

export default function PromptCreatorSection() {
  return (
    <section
      id="prompt-wizard"
      className="scroll-mt-20 border-b border-border-subtle bg-surface"
    >
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-12 sm:px-6 sm:py-16">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-xl space-y-2">
            <span className="block font-mono text-xs uppercase tracking-[0.16em] text-brand-primary">
              03 // PROMPT WIZARD &amp; CREATOR
            </span>
            <h2 className="text-balance text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Let any AI design the test. Never the answer.
            </h2>
          </div>

          <p className="max-w-md text-sm leading-relaxed text-secondary">
            Pick a preset track or custom Other topic. Every level scales scope across behavior, quality, validation, security, and debugging together.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {LEVEL_CURVE.map((tier) => (
            <div key={tier.band} className="space-y-3 border-t border-brand-primary py-4 font-mono text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-brand-primary">{tier.range}</span>
                <span className="text-secondary">{tier.band}</span>
              </div>
              <p>{tier.scope}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 pt-1">
          <Link
            href="/prompt"
            className="inline-flex min-h-11 items-center gap-1.5 rounded font-mono text-xs font-semibold text-brand-primary transition-colors hover:text-brand-primary-hover focus-visible:outline-brand-primary focus-visible:outline-offset-4"
          >
            <span>Open Prompt Wizard</span>
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
          <Link
            href="/challenges/create"
            className="inline-flex min-h-11 items-center gap-1.5 rounded font-mono text-xs text-secondary transition-colors hover:text-foreground focus-visible:outline-brand-primary focus-visible:outline-offset-4"
          >
            <span>Challenge Creator</span>
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
