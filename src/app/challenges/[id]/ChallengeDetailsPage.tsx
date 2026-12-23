'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Lock, Timer, Globe, Share2, Pencil, Trash2, EyeOff, Flag } from 'lucide-react';
import type { ChallengeAttempt, PublicChallengeRecord } from '@/lib/challenges/library';
import { formatChallengeDate } from '@/lib/challenges/library';
import type { Challenge } from '@/lib/types/challenge';
import AppNav from '@/components/navigation/AppNav';
import { TaskSpecificationView } from '@/components/workspace/TaskGuidePane';
import { InviteModal } from '@/components/challenges/InviteModal';
import { ChallengeEditModal, type EditableChallengeData } from '@/components/challenges/ChallengeEditModal';
import { ReportDialog } from '@/components/challenges/ReportDialog';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { humanizeClientError, readJsonSafely, responseErrorMessage } from '@/lib/errors';

type ChallengeDetailsRecord = Omit<PublicChallengeRecord, 'challenge'> & { challenge: Challenge; hidden_at?: string | null };

function ChallengeDetailsSkeleton() {
  const block = 'rounded bg-selected animate-pulse';
  return (
    <main className="flex-1" aria-busy="true">
      <p className="sr-only" role="status">Loading challenge</p>
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6" aria-hidden="true">
        <div className="flex items-center justify-between gap-4">
          <div className={`h-5 w-32 ${block}`} />
          <div className={`h-8 w-36 rounded-xl ${block}`} />
        </div>
        <div className="mt-5 border-b border-border-subtle pb-6">
          <div className="flex gap-2">
            <div className={`h-5 w-20 ${block}`} />
            <div className={`h-5 w-16 ${block}`} />
            <div className={`h-5 w-24 ${block}`} />
          </div>
          <div className={`mt-4 h-8 w-3/4 ${block}`} />
          <div className={`mt-4 h-4 w-full ${block}`} />
          <div className={`mt-2 h-4 w-2/3 ${block}`} />
          <div className={`mt-4 h-3 w-28 ${block}`} />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 py-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5">
            <div className="rounded-xl border border-border-subtle bg-surface p-5 space-y-3">
              <div className={`h-4 w-40 ${block}`} />
              <div className={`h-3 w-full ${block}`} />
              <div className={`h-3 w-5/6 ${block}`} />
              <div className={`h-3 w-4/6 ${block}`} />
            </div>
            <div className="rounded-xl border border-border-subtle bg-surface p-5 space-y-3">
              <div className={`h-4 w-36 ${block}`} />
              <div className={`h-3 w-full ${block}`} />
              <div className={`h-3 w-3/4 ${block}`} />
              <div className={`h-16 w-full rounded-lg ${block}`} />
            </div>
          </div>
          <div className="rounded-xl border border-border-subtle bg-surface p-5 space-y-3 h-fit">
            <div className={`h-4 w-32 ${block}`} />
            <div className={`h-3 w-full ${block}`} />
            <div className={`h-10 w-full rounded-lg ${block}`} />
            <div className={`h-9 w-full rounded-lg ${block}`} />
          </div>
        </div>
      </div>
    </main>
  );
}

export default function ChallengeDetailsPage({
  id,
  initialUser,
}: {
  id: string;
  initialUser?: { id: string; email?: string; name: string } | null;
}) {
  const router = useRouter();
  const [challenge, setChallenge] = useState<ChallengeDetailsRecord | null>(null);
  const [attempts, setAttempts] = useState<ChallengeAttempt[] | undefined>();
  const [isOwner, setIsOwner] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [starting, setStarting] = useState(false);
  const [togglingVisibility, setTogglingVisibility] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  // Load failures that may pass on their own (server or network) get a Retry; 4xx answers do not.
  const [loadRetryable, setLoadRetryable] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let active = true;
    fetch(`/api/challenges/${id}`)
      .then(async (response) => {
        const body = await readJsonSafely(response);
        if (!response.ok || !body) {
          if (response.status >= 500) {
            if (active) {
              setLoadRetryable(true);
              setError('This challenge could not be loaded right now. Try again in a moment.');
            }
            return;
          }
          throw new Error(responseErrorMessage(body, response.status, 'Could not load challenge.'));
        }
        if (active) {
          setError('');
          const loaded = body.challenge as ChallengeDetailsRecord;
          setChallenge(loaded);
          setAttempts(body.attempts as ChallengeAttempt[] | undefined);
          setIsOwner(Boolean(body.isOwner || (initialUser && initialUser.id === loaded.owner_id)));
        }
      })
      .catch((cause: unknown) => {
        if (!active) return;
        // A TypeError here means the request never reached the server.
        setLoadRetryable(cause instanceof TypeError);
        setError(humanizeClientError(cause, 'We could not load this challenge. Please try again.'));
      });
    return () => { active = false; };
  }, [id, initialUser, reloadNonce]);

  function retryLoad() {
    setError('');
    setLoadRetryable(false);
    setReloadNonce((n) => n + 1);
  }

  async function start() {
    if (!challenge) return;
    setStarting(true);
    setError('');
    try {
      const response = await fetch(`/api/challenges/${id}/attempts`, { method: 'POST' });
      const body = await readJsonSafely(response);
      if (!response.ok) {
        throw new Error(responseErrorMessage(body, response.status, 'Sign in to try this challenge.'));
      }
      sessionStorage.setItem('active_workspace_challenge', JSON.stringify({ ...(challenge.challenge as Challenge), reference: '' }));
      sessionStorage.setItem('active_workspace_id', id);
      sessionStorage.setItem('pending_challenge', JSON.stringify({ ...(challenge.challenge as Challenge), reference: '' }));
      sessionStorage.setItem('pending_challenge_id', id);
      router.push(`/studio?id=${id}`);
    } catch (cause) {
      setError(humanizeClientError(cause, 'We could not start this challenge. Please try again.'));
    } finally {
      setStarting(false);
    }
  }

  async function toggleVisibility() {
    if (!challenge || togglingVisibility) return;
    const nextVisibility = challenge.visibility === 'public' ? 'private' : 'public';
    setTogglingVisibility(true);
    setError('');
    setStatusMessage('');
    try {
      const response = await fetch(`/api/challenges/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visibility: nextVisibility }),
      });
      const body = await readJsonSafely(response);
      if (!response.ok || !body?.challenge) {
        throw new Error(responseErrorMessage(body, response.status, 'Could not update visibility.'));
      }
      const updated = body.challenge as Partial<ChallengeDetailsRecord>;
      setChallenge((prev) => (prev ? { ...prev, ...updated } : prev));
      setStatusMessage(
        nextVisibility === 'private'
          ? 'Challenge unpublished and moved to private.'
          : 'Challenge published to the community library.'
      );
      router.refresh();
    } catch (cause) {
      setError(humanizeClientError(cause, 'We could not update visibility. Please try again.'));
    } finally {
      setTogglingVisibility(false);
    }
  }

  async function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const response = await fetch(`/api/challenges/${id}`, { method: 'DELETE' });
      const body = await readJsonSafely(response);
      if (!response.ok) {
        throw new Error(responseErrorMessage(body, response.status, 'Could not delete this challenge.'));
      }
      setDeleteOpen(false);
      router.push('/challenges?tab=mine');
      router.refresh();
    } catch (cause) {
      setDeleteError(humanizeClientError(cause, 'We could not delete this challenge. Please try again.'));
      setDeleting(false);
    }
  }

  function handleEdited(updated: EditableChallengeData) {
    setChallenge((prev) => (prev ? { ...prev, ...updated } : prev));
    setStatusMessage('Challenge updated.');
    router.refresh();
  }

  if (error && !challenge) {
    return (
      <div className="kmc kmc-app min-h-dvh bg-canvas text-foreground flex flex-col font-sans">
        <AppNav user={initialUser} />
        <main className="flex-1 px-4 py-16">
          <div className="mx-auto max-w-3xl">
            <p className="rounded-lg border border-border-subtle p-4 text-status-fail" role="alert">{error}</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {loadRetryable && (
                <button
                  type="button"
                  onClick={retryLoad}
                  className="inline-flex min-h-11 items-center rounded-lg bg-brand-primary px-4 text-sm font-semibold text-brand-primary-foreground hover:bg-brand-primary-hover cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                >
                  Try again
                </button>
              )}
              <Link href="/challenges" className="inline-flex min-h-11 items-center text-sm text-foreground underline">Back to library</Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!challenge) {
    return (
      <div className="kmc kmc-app min-h-dvh bg-canvas text-foreground flex flex-col font-sans">
        <AppNav user={initialUser} />
        <ChallengeDetailsSkeleton />
      </div>
    );
  }

  return (
    <div className="kmc kmc-app min-h-dvh bg-canvas text-foreground flex flex-col font-sans">
      <AppNav user={initialUser} />
      <main className="flex-1">
        <div className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
          <div className="kmc-mint kmc-band pt-4!">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href="/challenges" className="inline-flex min-h-11 items-center gap-2 text-sm text-foreground hover:text-foreground">
              <ArrowLeft size={15} aria-hidden="true" /> Challenge Library
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              {isOwner && (
                <>
                  <button
                    type="button"
                    onClick={() => setEditOpen(true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-control bg-surface px-3 py-2 text-xs font-medium text-foreground hover:border-border-subtle hover:bg-selected transition-colors cursor-pointer"
                  >
                    <Pencil size={13} aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleVisibility()}
                    disabled={togglingVisibility}
                    className="inline-flex items-center gap-1 rounded-xl border border-control bg-surface px-3 py-2 text-xs font-medium text-foreground hover:border-border-subtle hover:bg-selected disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {challenge.visibility === 'public' ? (
                      <>
                        <EyeOff size={13} aria-hidden="true" />
                        <span>{togglingVisibility ? 'Updating...' : 'Unpublish'}</span>
                      </>
                    ) : (
                      <>
                        <Globe size={13} aria-hidden="true" />
                        <span>{togglingVisibility ? 'Updating...' : 'Publish'}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError('');
                      setDeleteOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-border-subtle bg-surface px-3 py-2 text-xs font-medium text-status-fail hover:bg-selected transition-colors cursor-pointer"
                  >
                    <Trash2 size={13} aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setInviteOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-control bg-surface hover:bg-selected hover:border-border-subtle px-4 py-2 text-xs font-semibold text-foreground cursor-pointer active:scale-95"
                title="Share this challenge with others"
              >
                <Share2 size={14} className="text-brand-primary" aria-hidden="true" />
                <span>Share Challenge</span>
              </button>
            </div>
          </div>
          <header className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-secondary">
                <span className="font-mono bg-selected px-2 py-0.5 rounded border border-control text-foreground font-semibold">{challenge.language}</span>
                <span className="bg-selected px-2 py-0.5 rounded border border-control">Level {challenge.level}</span>
                <span className="bg-selected px-2 py-0.5 rounded border border-control">{challenge.challenge_type}</span>
                <span>· {challenge.topic}</span>
                {challenge.visibility === 'temporary' && (
                  <span className="inline-flex items-center gap-1 text-xs text-status-warn bg-surface px-2 py-0.5 rounded border border-border-subtle">
                    <Timer size={12} aria-hidden="true" /> Temporary
                  </span>
                )}
                {challenge.visibility === 'private' && (
                  <span className="inline-flex items-center gap-1 text-xs text-secondary bg-selected px-2 py-0.5 rounded border border-control">
                    <Lock size={12} aria-hidden="true" /> Private
                  </span>
                )}
                {challenge.visibility === 'public' && (
                  <span className="inline-flex items-center gap-1 text-xs text-status-pass bg-surface px-2 py-0.5 rounded border border-border-subtle">
                    <Globe size={12} aria-hidden="true" /> Public
                  </span>
                )}
              </div>
            </div>
            <h1 className="mt-4 max-w-4xl">{challenge.title}</h1>
            <p className="mt-3 max-w-3xl text-lg leading-7 text-foreground">{challenge.summary}</p>
            <p className="mt-3 text-xs text-secondary">
              Created by {challenge.owner_name}
              {challenge.created_at && (
                <>
                  {' · '}
                  <time dateTime={challenge.created_at}>{formatChallengeDate(challenge.created_at)}</time>
                </>
              )}
            </p>
          </header>
          </div>
          {statusMessage && (
            <p
              role="status"
              aria-live="polite"
              className="mt-4 rounded-lg border border-border-subtle bg-surface px-4 py-2 text-xs text-status-pass"
            >
              {statusMessage}
            </p>
          )}

          {isOwner && challenge.hidden_at && (
            <p className="mt-4 border border-border-subtle bg-surface px-4 py-2 text-sm text-status-warn">
              The site admin hid this challenge from the public library. You and people you invited can still open it.
            </p>
          )}

          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 py-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-5">
              {challenge.reason && (
                <section className="rounded-xl border border-border-subtle bg-surface p-5">
                  <h2 className="mb-3">Why this problem matters</h2>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground">{challenge.reason}</p>
                </section>
              )}
              {challenge.learning_goal && (
                <section className="rounded-xl border border-border-subtle bg-surface p-5">
                  <h2 className="mb-3">Practice goal</h2>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground">{challenge.learning_goal}</p>
                </section>
              )}
              <section className="rounded-xl border border-border-subtle bg-surface p-5">
                <h2 className="mb-3">Task Specification</h2>
                <TaskSpecificationView task={challenge.challenge.task} challengeType={challenge.challenge_type} />
                <h3 className="mt-8">Files in this challenge</h3>
                <ul className="mt-2 space-y-2 font-mono text-xs text-foreground">
                  {challenge.challenge.files.map((file) => (
                    <li key={file.path} className="flex items-center gap-2">
                      <span>{file.isEditable ? 'Edit' : <Lock size={12} aria-label="Read only" />}</span>
                      {file.path}
                    </li>
                  ))}
                </ul>
                <h3 className="mt-8">Examples</h3>
                <ul className="mt-2 space-y-2">
                  {challenge.challenge.tests.map((test, index) => (
                    <li key={`${test.input}-${index}`} className="rounded-lg bg-canvas p-3 text-xs">
                      <p className="text-secondary">{test.description || `Test ${index + 1}`}</p>
                      <p className="mt-1 font-mono text-foreground">Input: {test.input}</p>
                      <p className="font-mono text-foreground">Expected: {test.expected}</p>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <aside className="space-y-4">
              <section className="rounded-xl border border-border-subtle bg-surface p-5">
                <h2 className="font-semibold">Ready to practice?</h2>
                <p className="mt-2 text-sm leading-6 text-secondary">Work through the task in the Keep Me Coding workspace.</p>
                <button
                  type="button"
                  onClick={() => void start()}
                  disabled={starting}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-brand-primary-foreground hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  {starting ? 'Starting...' : 'Try challenge'} <ArrowRight size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setInviteOpen(true)}
                  className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-control bg-canvas px-4 py-2 text-xs font-semibold text-foreground hover:border-border-subtle hover:bg-selected transition-colors cursor-pointer"
                >
                  <Share2 size={14} className="text-brand-primary" aria-hidden="true" />
                  <span>{challenge.visibility === 'public' ? 'Share Challenge' : 'Invite Developers'}</span>
                </button>
                {!isOwner && challenge.visibility === 'public' && (
                  <button
                    type="button"
                    onClick={() => setReportOpen(true)}
                    className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 text-sm text-secondary underline underline-offset-4 hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                  >
                    <Flag size={14} aria-hidden="true" />
                    <span>Report this challenge</span>
                  </button>
                )}
                {error && (
                  <p className="mt-3 text-xs text-status-fail" role="alert">
                    {error}{' '}
                    {error.toLowerCase().includes('sign in') && (
                      <Link href={`/login?next=${encodeURIComponent(`/challenges/${id}`)}`} className="underline">Sign in</Link>
                    )}
                  </p>
                )}
              </section>
              {attempts && (
                <section className="rounded-xl border border-border-subtle bg-surface p-5">
                  <h2 className="font-semibold">Solver activity</h2>
                  <p className="mt-1 text-xs text-secondary">Only you can see the people who tried this challenge.</p>
                  {attempts.length === 0 ? (
                    <p className="mt-3 text-sm text-secondary">No attempts yet.</p>
                  ) : (
                    <ul className="mt-3 divide-y divide-border-subtle">
                      {attempts.map((attempt) => (
                        <li key={attempt.solver_id} className="py-3">
                          <p className="text-sm text-foreground">{attempt.solver_name}</p>
                          <p className="mt-1 text-xs text-secondary">
                            {attempt.completed_at ? 'Completed' : 'Started'} · {new Date(attempt.started_at).toLocaleDateString()}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}
            </aside>
          </div>
        </div>
      </main>

      {inviteOpen && (
        <InviteModal
          challengeId={id}
          challengeTitle={challenge.title}
          visibility={challenge.visibility}
          isOwner={isOwner}
          isOpen={inviteOpen}
          onClose={() => setInviteOpen(false)}
        />
      )}

      {reportOpen && (
        <ReportDialog
          challengeId={id}
          onClose={() => setReportOpen(false)}
          onSent={() => {
            setReportOpen(false);
            setStatusMessage('Report sent. Thank you for telling us.');
          }}
        />
      )}

      {isOwner && editOpen && (
        <ChallengeEditModal
          challenge={{
            id: challenge.id,
            title: challenge.title,
            summary: challenge.summary,
            topic: challenge.topic,
            visibility: challenge.visibility,
            reason: challenge.reason,
            learning_goal: challenge.learning_goal,
          }}
          isOpen={editOpen}
          onClose={() => setEditOpen(false)}
          onSaved={handleEdited}
        />
      )}

      {isOwner && (
        <ConfirmDialog
          isOpen={deleteOpen}
          title="Delete challenge?"
          description={`Permanently delete "${challenge.title}"? This removes its reference solution, invites, and solver access records. This cannot be undone.`}
          confirmLabel="Delete challenge"
          loading={deleting}
          error={deleteError}
          onCancel={() => !deleting && setDeleteOpen(false)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}
