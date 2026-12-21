import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export default function DeliberatePracticeCTA() {
  return (
    <section className="border-b border-border-subtle bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-12 sm:px-6 sm:py-16 lg:flex-row lg:items-center">
        <div>
          <h2 className="text-3xl font-semibold text-foreground sm:text-4xl">One rep today.</h2>
          <p className="mt-2 text-base text-secondary">Pick one drill and write the code yourself.</p>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center sm:gap-6">
          <Link
            href="/signup"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-brand-primary px-6 text-base font-semibold text-brand-primary-foreground transition-colors hover:bg-brand-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <span>Start practicing</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link
            href="/prompt"
            className="inline-flex min-h-[44px] items-center justify-center text-base text-foreground underline decoration-brand-primary underline-offset-4 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            Or make a drill with your AI
          </Link>
        </div>
      </div>
    </section>
  );
}
