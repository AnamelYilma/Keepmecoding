import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Terminal } from 'lucide-react';

export default function HeroSection() {
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden border-b border-border-subtle bg-canvas">
      <div className="mx-auto max-w-6xl px-5 pt-10 sm:px-6 md:flex md:min-h-[38rem] md:items-center md:py-16 lg:min-h-[44rem]">
        <div className="md:w-1/2">
          <p className="flex items-center gap-2 font-mono text-sm text-brand-primary">
            <Terminal size={18} aria-hidden="true" />
            Daily coding practice
          </p>
          <h1 id="hero-title" className="practice-hero-title">
            Code by{' '}
            <span className="relative inline-block text-brand-primary">
              hand.
              <svg
                aria-hidden="true"
                viewBox="0 0 280 24"
                fill="currentColor"
                className="absolute -bottom-[0.16em] left-0 w-full"
              >
                <path d="M3 17C61 3 181 -3 256 5Q272 7 277 11C204 6 84 12 9 23Q2 23 3 17Z" />
                <path d="M128 14Q202 6 267 13Q221 10 128 16Z" />
              </svg>
            </span>
          </h1>
          <p className="mt-8 max-w-[26rem] text-base leading-relaxed text-secondary lg:text-lg">
            Pick a short coding drill. Write the solution yourself, run the tests and see exactly what broke.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 lg:gap-x-7">
            <Link
              href="/signup"
              className="group inline-flex focus-visible:outline-brand-primary focus-visible:outline-offset-4 min-h-12 items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 text-sm font-semibold text-brand-primary-foreground transition-colors hover:bg-brand-primary-hover lg:px-6 lg:text-base"
            >
              Start practicing
              <ArrowRight size={17} aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1" />
            </Link>
            <Link
              href="/challenges"
              className="inline-flex focus-visible:outline-brand-primary focus-visible:outline-offset-4 min-h-11 items-center text-sm font-medium text-foreground underline decoration-control underline-offset-4 hover:decoration-brand-primary lg:text-base"
            >
              Browse 60 drills
            </Link>
          </div>
          <p className="mt-3 text-sm text-secondary">You need an account to open a drill.</p>
        </div>
      </div>
      <div className="practice-hero-scene">
        <Image
          src="/images/coder-keycap.png"
          alt="A developer working at a lamplit desk inside the Enter key."
          fill
          preload
          sizes="(min-width: 768px) 62vw, 100vw"
          className="object-cover"
        />
      </div>
    </section>
  );
}
