'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft, RotateCcw } from 'lucide-react';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Details go to the console for debugging; the page never shows the raw message.
    console.error('Unhandled page error:', error);
  }, [error]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-16 font-sans text-foreground">
      <div className="w-full max-w-md" role="alert">
        <h1 className="text-2xl font-semibold">This page could not load</h1>
        <p className="mt-3 text-base leading-relaxed text-secondary">
          Something went wrong on our side. Try again, or go back to the home page.
        </p>
        {error.digest ? (
          <p className="mt-3 text-sm text-secondary">
            Error reference: <span className="font-mono text-foreground">{error.digest}</span>
          </p>
        ) : null}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-brand-primary px-5 text-base font-semibold text-brand-primary-foreground transition-colors hover:bg-brand-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            <RotateCcw size={16} aria-hidden="true" />
            <span>Try again</span>
          </button>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 text-base text-foreground underline decoration-brand-primary underline-offset-4 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>KeepCoding home</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
