'use client';

import { buttonClass } from '@/components/admin/styles';

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="space-y-4 py-8">
      <h1 className="text-2xl">This page could not load</h1>
      <p className="text-secondary">The database did not answer, or the admin migration has not been run yet.</p>
      <button type="button" onClick={reset} className={buttonClass}>Try again</button>
    </div>
  );
}
