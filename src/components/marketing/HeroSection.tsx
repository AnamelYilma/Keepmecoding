import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export default function HeroSection({ drillCount }: { drillCount: number }) {
  return (
    <section aria-labelledby="hero-title" className="border-b border-border-subtle bg-canvas">
      <div className="relative isolate overflow-hidden">
        <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 lg:flex lg:min-h-[clamp(34rem,75svh,48rem)] lg:items-center lg:py-12">
          <h1 id="hero-title" className="practice-hero-title mx-auto lg:mx-0">
            <span className="block">Code</span>
            <span className="block text-center text-transparent [-webkit-text-stroke:1.5px_var(--text-secondary)]">by</span>
            <span className="block text-right text-brand-primary">hand.</span>
          </h1>
        </div>
        <div className="practice-hero-scene">
          <Image
            src="/images/coder-keycap.png"
            alt="A developer working at a lamplit desk inside the Enter key."
            fill
            preload
            sizes="(min-width: 1024px) 62vw, 100vw"
            className="object-cover sm:max-lg:object-contain"
          />
        </div>
      </div>
      <div className="mx-auto flex max-w-6xl flex-col gap-4 border-t border-border-subtle px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="text-sm">
          Isolated multi-file coding drills with no AI suggestions.
          <span className="block text-secondary">You need an account to open a drill.</span>
        </p>
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
          <Link href="/signup" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand-primary px-6 text-sm font-semibold text-brand-primary-foreground hover:bg-brand-primary-hover focus-visible:outline-brand-primary focus-visible:outline-offset-4">
            Start Practicing
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
          <Link href="/challenges" className="inline-flex min-h-11 items-center justify-center rounded-full border border-control px-5 font-mono text-xs uppercase tracking-wider hover:border-brand-primary focus-visible:outline-brand-primary focus-visible:outline-offset-4">
            Browse {drillCount} Drills
          </Link>
        </div>
      </div>
    </section>
  );
}
