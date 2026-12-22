import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export default function DeliberatePracticeCTA() {
  return (
    <section className="bg-brand-primary text-brand-primary-foreground">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-14 sm:px-6 sm:py-20 lg:flex-row lg:items-center">
        <div className="space-y-2">
          <span className="block font-mono text-xs font-bold uppercase tracking-[0.16em] text-brand-primary-foreground">
            07 // START
          </span>
          <h2 className="text-3xl font-extrabold tracking-tight text-brand-primary-foreground sm:text-5xl">
            One rep today.
          </h2>
        </div>

        <div className="flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center">
          <Link
            href="/signup"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-brand-primary-foreground px-6 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-brand-primary"
          >
            <span>Start Practicing</span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
          <Link
            href="/prompt"
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border-2 border-brand-primary-foreground/45 px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-brand-primary-foreground transition-colors hover:border-brand-primary-foreground hover:bg-brand-primary-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary-foreground"
          >
            Prompt Wizard
          </Link>
        </div>
      </div>
    </section>
  );
}
