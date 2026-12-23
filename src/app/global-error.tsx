'use client';

import { useEffect } from 'react';
import Link from 'next/link';
// This page replaces the root layout, so it loads the shared styles itself (see the Next.js error.md docs).
import './globals.css';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Details go to the console for debugging; the page never shows the raw message.
    console.error('Unhandled global error:', error);
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-16 font-sans text-foreground antialiased">
        <main role="alert" className="w-full max-w-md">
          <h1 className="text-2xl font-semibold">Keep Me Coding could not open</h1>
          <p className="mt-3 text-base leading-relaxed text-secondary">
            Something went wrong on our side. Try again, or reload the home page.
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
              className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-brand-primary px-5 text-base font-semibold text-brand-primary-foreground transition-colors hover:bg-brand-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              Try again
            </button>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center justify-center text-base text-foreground underline decoration-brand-primary underline-offset-4 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              Keep Me Coding home
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
