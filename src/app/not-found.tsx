import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="kmc kmc-mint flex min-h-dvh items-center justify-center px-4 py-16 font-sans text-foreground">
      <div className="w-full max-w-md">
        <p className="font-mono text-sm text-secondary">404</p>
        <h1 className="mt-2 text-2xl font-semibold">We could not find that page</h1>
        <p className="mt-3 text-base leading-relaxed text-secondary">
          The link may be mistyped, or the page was moved or removed. Check the address, or use one of these links.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
          <Link
            href="/challenges"
            className="inline-flex min-h-[44px] items-center justify-center rounded-md kmc-ink px-5 text-base font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            Browse challenges
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 text-base text-foreground underline underline-offset-4 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Keep Me Coding home</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
