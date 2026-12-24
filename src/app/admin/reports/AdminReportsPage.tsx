'use client';

import { useEffect, useState } from 'react';
import { buttonClass } from '@/components/admin/styles';
import { formatChallengeDate } from '@/lib/challenges/library';
import { humanizeClientError, readJsonSafely, responseErrorMessage } from '@/lib/errors';

interface ReportedChallenge {
  challenge_id: string;
  /** Null when the challenge was made private after the report. */
  title: string | null;
  owner_name: string;
  hidden_at: string | null;
  report_count: number;
  last_reported_at: string | null;
  reports: { reason: string; details: string }[];
}

async function fetchReports(): Promise<ReportedChallenge[]> {
  const response = await fetch('/api/admin/reports');
  const body = await readJsonSafely(response);
  if (!response.ok) throw new Error(responseErrorMessage(body, response.status, 'Could not load reports.'));
  return (body?.items ?? []) as ReportedChallenge[];
}

export default function AdminReportsPage() {
  const [items, setItems] = useState<ReportedChallenge[] | null>(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  useEffect(() => {
    let active = true;
    fetchReports()
      .then((loaded) => active && setItems(loaded))
      .catch((cause) => active && setError(humanizeClientError(cause, 'Could not load reports.')));
    return () => { active = false; };
  }, []);

  async function resolve(challengeId: string, action: 'hide' | 'unhide' | 'dismiss') {
    setBusyId(challengeId);
    setError('');
    try {
      const response = await fetch('/api/admin/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeId, action }),
      });
      if (!response.ok) {
        throw new Error(responseErrorMessage(await readJsonSafely(response), response.status, 'Could not update this challenge.'));
      }
      setItems(await fetchReports());
    } catch (cause) {
      setError(humanizeClientError(cause, 'Could not update this challenge.'));
    } finally {
      setBusyId('');
    }
  }

  return (
    <>
      {error && <p role="alert" className="mt-6 text-sm text-status-fail">{error}</p>}
      {!items && !error && <p role="status" className="mt-6 text-sm text-secondary">Loading reports...</p>}
      {items?.length === 0 && <p className="mt-6 text-sm text-secondary">No reports to review.</p>}
      <ul className="mt-6 space-y-4">
        {items?.map((item) => (
          <li key={item.challenge_id} className="border border-border-subtle bg-surface p-5">
            <h2 className="text-lg font-semibold break-words">{item.title ?? 'Private challenge'}</h2>
            <p className="mt-1 text-sm text-secondary">
              By {item.owner_name}
              {item.last_reported_at && ` · ${item.report_count} report(s), last on ${formatChallengeDate(item.last_reported_at)}`}
              {item.hidden_at && ` · Hidden on ${formatChallengeDate(item.hidden_at)}`}
            </p>
            <ul className="mt-3 space-y-1 text-sm">
              {item.reports.map((report, index) => (
                <li key={index} className="break-words">
                  <span className="font-semibold">{report.reason}</span>
                  {report.details && `: ${report.details}`}
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap gap-3">
              {/* Hidden challenges leave the public list, so only visible ones have a page to open. */}
              {!item.hidden_at && item.title !== null && (
                <a href={`/challenges/${item.challenge_id}`} target="_blank" rel="noreferrer" className={buttonClass}>Open challenge</a>
              )}
              {item.title !== null && (
                <button type="button" disabled={busyId !== ''} className={buttonClass} onClick={() => void resolve(item.challenge_id, item.hidden_at ? 'unhide' : 'hide')}>
                  {item.hidden_at ? 'Show again' : 'Hide challenge'}
                </button>
              )}
              {item.reports.length > 0 && (
                <button type="button" disabled={busyId !== ''} className={buttonClass} onClick={() => void resolve(item.challenge_id, 'dismiss')}>
                  Dismiss reports
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
