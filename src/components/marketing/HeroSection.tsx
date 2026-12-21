import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

interface HeroSectionProps {
  nav?: React.ReactNode;
}

// The promise, what the learner does and one start action sit together.
// The working editor preview follows directly in StudioFeatureSection.
export default function HeroSection({ nav }: HeroSectionProps) {
  return (
    <>
      {nav}

      <section className="border-b border-border-subtle bg-canvas">
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-12 sm:px-6 sm:pb-16 sm:pt-20">
          <h1 className="max-w-3xl text-balance text-[2.5rem] font-semibold leading-[1.05] text-foreground sm:text-6xl lg:text-7xl">
            Code by <span className="text-brand-primary">hand.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-secondary">
            Short coding drills in TypeScript, Go, Rust, PHP and Python. You write the solution, and tests
            tell you what still fails.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
            <Link
              href="/signup"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-brand-primary px-6 text-base font-semibold text-brand-primary-foreground transition-colors hover:bg-brand-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              <span>Start practicing</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link
              href="/challenges"
              className="inline-flex min-h-[44px] items-center justify-center text-base text-foreground underline decoration-brand-primary underline-offset-4 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              Browse the 60 built-in drills
            </Link>
          </div>
          <p className="mt-4 text-sm text-secondary">You need an account to open a drill.</p>
        </div>
      </section>
    </>
  );
}
