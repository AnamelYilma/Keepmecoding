'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { REPORT_REASONS } from '@/lib/challenges/schemas';
import { humanizeClientError, readJsonSafely, responseErrorMessage } from '@/lib/errors';

const REASON_LABELS: Record<(typeof REPORT_REASONS)[number], string> = {
  spam: 'Spam or advertising',
  offensive: 'Offensive or harmful',
  incorrect: 'Broken or incorrect challenge',
  other: 'Something else',
};

export function ReportDialog({ challengeId, onClose, onSent }: { challengeId: string; onClose: () => void; onSent: () => void }) {
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setSending(true);
    setError('');
    try {
      const response = await fetch(`/api/challenges/${challengeId}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, details }),
      });
      if (!response.ok) {
        throw new Error(responseErrorMessage(await readJsonSafely(response), response.status, 'Could not send this report.'));
      }
      onSent();
    } catch (cause) {
      setError(humanizeClientError(cause, 'Could not send this report. Please try again.'));
      setSending(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="report-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md border border-border-subtle bg-surface p-6 text-foreground backdrop:bg-canvas/80"
      onCancel={(event) => {
        event.preventDefault();
        if (!sending) onClose();
      }}
    >
      <form onSubmit={(event) => void send(event)} className="space-y-4">
        <h2 id="report-title" className="text-lg font-semibold">Report this challenge</h2>
        <p className="text-sm text-secondary">The site admin will review it. The author is not told who reported it.</p>
        <fieldset>
          <legend className="text-sm font-semibold">Reason</legend>
          {REPORT_REASONS.map((value) => (
            <label key={value} className="flex min-h-11 items-center gap-3 text-sm cursor-pointer">
              <input type="radio" name="reason" value={value} required checked={reason === value} onChange={() => setReason(value)} />
              {REASON_LABELS[value]}
            </label>
          ))}
        </fieldset>
        <label className="block text-sm font-semibold">
          Details (optional)
          <textarea
            value={details}
            maxLength={500}
            onChange={(event) => setDetails(event.target.value)}
            className="mt-2 min-h-24 w-full rounded-lg border border-control bg-canvas p-3 text-base font-normal"
          />
        </label>
        {error && <p role="alert" className="text-sm text-status-fail">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} disabled={sending} className="min-h-11 rounded-lg border border-control px-4 text-sm font-medium hover:bg-selected disabled:opacity-50 cursor-pointer">
            Cancel
          </button>
          <button type="submit" disabled={sending} className="min-h-11 rounded-lg bg-brand-primary px-4 text-sm font-semibold text-brand-primary-foreground hover:bg-brand-primary-hover disabled:opacity-50 cursor-pointer">
            {sending ? 'Sending...' : 'Send report'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
