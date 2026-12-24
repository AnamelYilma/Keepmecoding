'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { humanizeClientError, readJsonSafely, responseErrorMessage } from '@/lib/errors';

/** Sends one admin request, keeps its loading and error state, and reloads the page data after it. */
export function useAdminAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(url: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown, goTo?: string): Promise<boolean> {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(url, {
        method,
        ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
      });
      if (!response.ok) {
        const reply = await readJsonSafely(response);
        const details = Array.isArray(reply?.validationErrors) ? ` ${reply.validationErrors.join(' ')}` : '';
        throw new Error(responseErrorMessage(reply, response.status, 'This change could not be saved.') + details);
      }
      if (goTo) router.push(goTo);
      router.refresh();
      return true;
    } catch (cause) {
      setError(humanizeClientError(cause, 'This change could not be saved.'));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, setError, run };
}
