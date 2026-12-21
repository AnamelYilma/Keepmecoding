'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Globe, Lock, User, ArrowLeft, Loader2 } from 'lucide-react';
import AppNav from '@/components/navigation/AppNav';
import { humanizeClientError, readJsonSafely, responseErrorMessage } from '@/lib/errors';

interface JoinPageProps {
  token: string;
}

interface InviteData {
  valid: boolean;
  invite: {
    id: string;
    token: string;
    expires_at: string | null;
    uses_count: number;
    max_uses: number | null;
  };
  challenge: {
    id: string;
    owner_id: string;
    owner_name: string;
    title: string;
    summary: string;
    topic: string;
    language: string;
    track: number;
    level: number;
    challenge_type: string;
    visibility: 'private' | 'public' | 'temporary';
    reason?: string;
    learning_goal?: string;
    created_at: string;
  };
  user: {
    id: string;
    isOwner: boolean;
    isMember: boolean;
  } | null;
}

type LoadFailure = { title: string; message: string; canRetry: boolean };

// Turns the invite API status into a specific, honest message. Server wording is kept for known invite states.
function describeLoadFailure(status: number | null, serverMessage: string): LoadFailure {
  if (status === 404) {
    return { title: 'Invitation not found', message: `${serverMessage || 'This link is wrong or the challenge was deleted.'} Check the link or ask the author for a new one.`, canRetry: false };
  }
  if (status === 410) {
    return { title: 'Invitation no longer works', message: `${serverMessage || 'This invitation has ended.'} Ask the author for a new link.`, canRetry: false };
  }
  return {
    title: 'Could not check this invitation',
    message: 'Invitations are not available right now. Check your connection and try again.',
    canRetry: true,
  };
}

export default function JoinPage({ token }: JoinPageProps) {
  const router = useRouter();
  const [data, setData] = useState<InviteData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loadFailure, setLoadFailure] = useState<LoadFailure | null>(null);
  const [joining, setJoining] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let active = true;
    fetch(`/api/invites/${token}`)
      .then(async (res) => {
        const body = await readJsonSafely(res);
        if (!res.ok || !body) {
          const serverMessage = res.status === 404 || res.status === 410 ? responseErrorMessage(body, res.status, '') : '';
          if (active) setLoadFailure(describeLoadFailure(res.status, serverMessage));
          return;
        }
        if (active) {
          setLoadFailure(null);
          setData(body as unknown as InviteData);
        }
      })
      .catch(() => {
        if (active) setLoadFailure(describeLoadFailure(null, ''));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, reloadNonce]);

  function retryLoad() {
    setLoading(true);
    setLoadFailure(null);
    setReloadNonce((n) => n + 1);
  }

  const handleAcceptInvite = async () => {
    if (!data?.challenge) return;
    setJoining(true);
    setError('');

    try {
      const res = await fetch(`/api/invites/${token}`, { method: 'POST' });
      const body = await readJsonSafely(res);
      if (!res.ok) throw new Error(responseErrorMessage(body, res.status, 'Could not accept invitation.'));

      // Fetch full challenge workspace to preload session storage so no state is lost
      const challengeRes = await fetch(`/api/challenges/${data.challenge.id}?invite=${token}`);
      const challengeData = await readJsonSafely(challengeRes);

      const challengeRecord = challengeData?.challenge as { challenge?: Record<string, unknown> } | undefined;
      if (challengeRecord?.challenge) {
        const fullChallenge = challengeRecord.challenge;
        sessionStorage.setItem('active_workspace_challenge', JSON.stringify({ ...fullChallenge, reference: '' }));
        sessionStorage.setItem('active_workspace_id', data.challenge.id);
        sessionStorage.setItem('pending_challenge', JSON.stringify({ ...fullChallenge, reference: '' }));
        sessionStorage.setItem('pending_challenge_id', data.challenge.id);
      }

      // Record start of attempt
      try {
        await fetch(`/api/challenges/${data.challenge.id}/attempts`, { method: 'POST' });
      } catch {
        // Non-blocking
      }

      // Forward directly to practice workspace
      router.push(`/studio?id=${data.challenge.id}&invite=${token}`);
    } catch (err) {
      setError(humanizeClientError(err, 'We could not join this challenge right now. Please try again.'));
      setJoining(false);
    }
  };

  const handleGuestPractice = async () => {
    if (!data?.challenge) return;
    setJoining(true);
    try {
      // Fetch full challenge with invite token
      const res = await fetch(`/api/challenges/${data.challenge.id}?invite=${token}`);
      const body = await readJsonSafely(res);
      const challengeRecord = body?.challenge as { challenge?: unknown } | undefined;
      if (!res.ok || !challengeRecord?.challenge) {
        throw new Error(responseErrorMessage(body, res.status, 'Could not load challenge workspace.'));
      }
      sessionStorage.setItem('active_workspace_challenge', JSON.stringify(challengeRecord.challenge));
      sessionStorage.setItem('active_workspace_id', data.challenge.id);
      router.push(`/studio?id=${data.challenge.id}&invite=${token}`);
    } catch (err) {
      setError(humanizeClientError(err, 'We could not open guest practice right now. Please try again.'));
      setJoining(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh bg-canvas text-foreground flex flex-col font-sans">
        <AppNav />
        <main className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div role="status" className="flex items-center gap-3 text-foreground text-sm">
            <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none text-brand-primary" aria-hidden="true" />
            <span>Checking the invitation…</span>
          </div>
        </main>
      </div>
    );
  }

  if (loadFailure || !data) {
    const failure = loadFailure ?? describeLoadFailure(null, '');
    return (
      <div className="min-h-dvh bg-canvas text-foreground flex flex-col font-sans">
        <AppNav />
        <main className="flex-1 px-4 py-16 flex items-center justify-center">
          <div className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface p-6 text-center space-y-4">
            <h1 className="text-lg font-semibold text-foreground">{failure.title}</h1>
            <p className="text-sm text-foreground leading-relaxed" role="alert">
              {failure.message}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {failure.canRetry && (
                <button
                  type="button"
                  onClick={retryLoad}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-primary hover:bg-brand-primary-hover px-4 text-sm font-semibold text-brand-primary-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                >
                  Try again
                </button>
              )}
              <Link
                href="/challenges"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-control bg-selected hover:bg-surface-elevated px-4 text-sm font-semibold text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <ArrowLeft size={14} aria-hidden="true" /> Browse the library
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const { challenge, user } = data;

  return (
    <div className="min-h-dvh bg-canvas text-foreground flex flex-col font-sans">
      <AppNav />

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-xl rounded-2xl border border-border-subtle bg-surface p-6 sm:p-8 space-y-6">
          {/* Top Pill / Inviter Note */}
          <div className="flex items-center gap-2 text-xs text-secondary pb-4 border-b border-border-subtle">
            <div className="w-7 h-7 rounded-lg bg-selected border border-brand-primary flex items-center justify-center text-brand-primary">
              <User size={14} aria-hidden="true" />
            </div>
            <span>
              Invited by <strong className="text-foreground font-semibold">{challenge.owner_name}</strong>
            </span>
            <span className="text-secondary" aria-hidden="true">·</span>
            <span className="font-mono text-secondary text-xs">{challenge.topic}</span>
          </div>

          {/* Challenge Headline */}
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="font-mono bg-selected px-2 py-0.5 rounded border border-control text-foreground text-xs font-semibold">
                {challenge.language}
              </span>
              <span className="bg-selected px-2 py-0.5 rounded border border-control text-xs text-foreground">
                Level {challenge.level}
              </span>
              <span className="bg-selected px-2 py-0.5 rounded border border-control text-xs text-foreground">
                {challenge.challenge_type}
              </span>
              {challenge.visibility === 'private' ? (
                <span className="inline-flex items-center gap-1 text-xs text-status-warn bg-surface px-2 py-0.5 rounded border border-border-subtle">
                  <Lock size={12} aria-hidden="true" /> Private Challenge
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs text-status-pass bg-surface px-2 py-0.5 rounded border border-border-subtle">
                  <Globe size={12} aria-hidden="true" /> Public Challenge
                </span>
              )}
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {challenge.title}
            </h1>
            <p className="mt-3 text-sm leading-6 text-foreground">
              {challenge.summary}
            </p>
          </div>

          {challenge.reason && (
            <div className="rounded-xl border border-border-subtle bg-canvas p-4 text-xs text-foreground">
              <strong className="text-brand-primary font-semibold block mb-1">Why this challenge matters:</strong>
              <p className="leading-relaxed">{challenge.reason}</p>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-border-subtle bg-surface p-3 text-sm text-status-fail">
              {error}
            </p>
          )}

          {/* Action Callouts */}
          <div className="pt-2 border-t border-border-subtle space-y-3">
            {user ? (
              // Authenticated user
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleAcceptInvite}
                  disabled={joining}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-primary hover:bg-brand-primary-hover px-5 py-3 text-sm font-semibold text-brand-primary-foreground disabled:opacity-50 cursor-pointer active:scale-[0.99]"
                >
                  {joining ? (
                    <>
                      <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                      <span>Joining…</span>
                    </>
                  ) : (
                    <>
                      <span>{user.isMember || user.isOwner ? 'Open the challenge' : 'Accept and start practicing'}</span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </>
                  )}
                </button>
                <p className="text-center text-xs text-foreground">
                  This challenge will be added to your <span className="text-foreground">Shared with Me</span> tab.{' '}
                  <Link href={`/challenges/${challenge.id}?invite=${token}`} className="inline-flex min-h-11 items-center underline text-foreground hover:text-foreground ml-1">
                    Or view overview page
                  </Link>
                </p>
              </div>
            ) : (
              // Unauthenticated visitor
              <div className="space-y-3">
                <Link
                  href={`/login?next=${encodeURIComponent(`/join/${token}`)}`}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-primary hover:bg-brand-primary-hover px-5 py-3 text-sm font-semibold text-brand-primary-foreground cursor-pointer"
                >
                  <span>Sign in to accept the invitation</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>

                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-selected" />
                  <span className="text-xs text-secondary">or</span>
                  <div className="h-px flex-1 bg-selected" />
                </div>

                <button
                  type="button"
                  onClick={handleGuestPractice}
                  disabled={joining}
                  className="w-full inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-control bg-surface hover:bg-selected hover:border-border-subtle px-4 text-sm font-semibold text-foreground transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  {joining ? (
                    <>
                      <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                      <span>Opening workspace...</span>
                    </>
                  ) : (
                    <span>Preview in the editor without joining</span>
                  )}
                </button>
                <p className="text-center text-xs text-foreground">
                  You will be asked to sign in before the editor opens. Your progress is saved only if you accept.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
