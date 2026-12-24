'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, Loader2, RotateCcw } from 'lucide-react';
import AppNav from '@/components/navigation/AppNav';
import { WorkspaceLayout } from '@/components/workspace/WorkspaceLayout';
import { RightPaneTab } from '@/components/workspace/TaskGuidePane';
import { ResultModal } from '@/components/result/ResultModal';
import { InviteModal } from '@/components/challenges/InviteModal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useWorkspaceFiles } from '@/hooks/useWorkspaceFiles';
import { recordPracticeAttempt } from '@/lib/storage/history';
import { applyDraft, clearDraft, draftStorageKey, getDraftUserId, loadDraft, localChallengeKey } from '@/lib/storage/drafts';
import { formatPlanAsComments, loadPlanNotes, planStorageKey, savePlanNotes } from '@/lib/storage/plans';
import { scheduleSrsItem } from '@/lib/storage/spaced-repetition';
import { runChallengeLocally, LocalRunReport } from '@/lib/runner/local-runner';
import { SAMPLE_CHALLENGES } from '@/lib/sample-challenges';
import { validateRawChallenge } from '@/lib/parser/challenge-validator';
import { USER_AI_KEY_HEADER } from '@/lib/ai-key';
import { loadAiKey } from '@/lib/storage/ai-key';
import { humanizeClientError, readJsonSafely, responseErrorMessage } from '@/lib/errors';
import { Challenge, ChallengeFile, JudgeResult } from '@/lib/types/challenge';

interface ActiveWorkspaceViewProps {
  challenge: Challenge;
  initialFiles: ChallengeFile[];
  draftKey: string | null;
  planKey: string | null;
  onBack: () => void;
  isJudging: boolean;
  isComparingExplanation: boolean;
  judgeResult: JudgeResult | null;
  rightTab: RightPaneTab;
  onRightTabChange: (tab: RightPaneTab) => void;
  onSubmit: (userFiles: ChallengeFile[]) => void;
  onGiveUp: (userFiles: ChallengeFile[]) => void;
  onCompareExplanation: (userFiles: ChallengeFile[], explanation: string) => void;
  onFinishAndSchedule: (intervalDays: number | null) => void;
  onCancelJudge: () => void;
  backLabel: string;
  onShare?: () => void;
}

function ActiveWorkspaceView({
  challenge,
  initialFiles,
  draftKey,
  planKey,
  onBack,
  isJudging,
  isComparingExplanation,
  judgeResult,
  rightTab,
  onRightTabChange,
  onSubmit,
  onGiveUp,
  onCompareExplanation,
  onFinishAndSchedule,
  onCancelJudge,
  backLabel,
  onShare,
}: ActiveWorkspaceViewProps) {
  const workspace = useWorkspaceFiles(initialFiles, draftKey);
  const activeFile = workspace.activeFile || workspace.files[0] || challenge.files[0];

  const [planNotes, setPlanNotes] = useState('');
  const [prevPlanKey, setPrevPlanKey] = useState<string | null>(null);
  if (planKey !== prevPlanKey) {
    setPrevPlanKey(planKey);
    setPlanNotes(planKey ? loadPlanNotes(planKey) : '');
  }

  useEffect(() => {
    if (!planKey) return;
    const timer = window.setTimeout(() => {
      savePlanNotes(planKey, planNotes);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [planKey, planNotes]);

  const [localReport, setLocalReport] = useState<LocalRunReport | null>(null);
  const [isRunningLocal, setIsRunningLocal] = useState(false);
  const [isConsoleOpen, setIsConsoleOpen] = useState(false);
  const [giveUpDialogOpen, setGiveUpDialogOpen] = useState(false);

  const handleBack = () => {
    if (workspace.isDirty) {
      if (!confirm('Leave workspace? Unsaved changes will be lost.')) {
        return;
      }
    }
    onBack();
  };

  const handleResetAll = () => {
    const changed = workspace.files.filter((f) => workspace.isFileDirty(f.path)).map((f) => f.path);
    if (changed.length === 0) return;
    if (!confirm(`Reset all files to the starter code? Your changes to ${changed.join(', ')} will be lost. This cannot be undone.`)) {
      return;
    }
    workspace.resetAllFiles();
  };

  const handleInsertPlanAsComments = () => {
    if (!activeFile || !activeFile.isEditable) return;
    const commentBlock = formatPlanAsComments(planNotes, activeFile.path);
    if (!commentBlock) return;
    const updated = `${commentBlock}\n${activeFile.content}`;
    workspace.updateFileContent(activeFile.path, updated);
  };

  const handleRunTests = async (scratchExpr?: string) => {
    setIsRunningLocal(true);
    setIsConsoleOpen(true);
    try {
      const currentFiles = workspace.files.length > 0 ? workspace.files : challenge.files;
      const report = await runChallengeLocally(challenge, currentFiles, scratchExpr);
      setLocalReport(report);
    } catch (err) {
      console.error('Local test run failed:', err);
      setLocalReport({
        mode: 'static-check',
        language: challenge.metadata.editableLanguage || 'code',
        passedCount: 0,
        failedCount: 1,
        skippedCount: challenge.tests.length,
        durationMs: 0,
        tests: [],
        logs: [{ level: 'error', text: 'Could not run local checks right now. Try again in a moment.' }],
        diagnostics: [
          {
            file: activeFile?.path || 'solution',
            line: 1,
            message: 'The local test runner could not start. Refresh the page and try again.',
            severity: 'error',
          },
        ],
      });
    }
    setIsRunningLocal(false);
  };

  if (!activeFile) {
    return (
      <div className="flex h-dvh items-center justify-center bg-canvas text-secondary text-sm">
        No files found in challenge.
      </div>
    );
  }

  const currentFiles = workspace.files.length > 0 ? workspace.files : challenge.files;

  return (
    <>
      <WorkspaceLayout
        challenge={challenge}
        files={currentFiles}
        activeFile={activeFile}
        activeFilePath={workspace.activeFilePath || activeFile.path}
        onSelectFile={workspace.setActiveFilePath}
        onUpdateFileContent={workspace.updateFileContent}
        isFileDirty={workspace.isFileDirty}
        isDirty={workspace.isDirty}
        draftSaveFailed={workspace.draftSaveFailed}
        onResetFile={workspace.resetFile}
        onResetAll={handleResetAll}
        planNotes={planNotes}
        onChangePlanNotes={setPlanNotes}
        onInsertPlanAsComments={handleInsertPlanAsComments}
        localReport={localReport}
        isRunningLocal={isRunningLocal}
        isConsoleOpen={isConsoleOpen}
        onToggleConsole={() => setIsConsoleOpen((open) => !open)}
        onRunTests={(expr) => void handleRunTests(expr)}
        isJudging={isJudging}
        isComparingExplanation={isComparingExplanation}
        judgeResult={judgeResult}
        rightTab={rightTab}
        onRightTabChange={onRightTabChange}
        onSubmit={() => onSubmit(currentFiles)}
        onGiveUp={() => setGiveUpDialogOpen(true)}
        onCompareExplanation={(text) => onCompareExplanation(currentFiles, text)}
        onFinishAndSchedule={onFinishAndSchedule}
        onCancelJudge={onCancelJudge}
        backLabel={backLabel}
        onBack={handleBack}
        onShare={onShare}
      />

      <ConfirmDialog
        isOpen={giveUpDialogOpen}
        title="Give up and view study walkthrough?"
        description="This marks the current attempt as needing review, highlights your code, unlocks a step-by-step guide with multiple solution approaches, and schedules a spaced-repetition retry from scratch."
        confirmLabel="Unlock Study Guide"
        cancelLabel="Keep Trying"
        onConfirm={() => {
          setGiveUpDialogOpen(false);
          onGiveUp(currentFiles);
        }}
        onCancel={() => setGiveUpDialogOpen(false)}
      />
    </>
  );
}

export default function Home() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeChallenge, setActiveChallenge] = useState<Challenge | null>(null);
  const [activeChallengeId, setActiveChallengeId] = useState<string | null>(null);
  const [isChallengeOwner, setIsChallengeOwner] = useState(false);
  const [judgeResult, setJudgeResult] = useState<JudgeResult | null>(null);
  const [isJudging, setIsJudging] = useState<boolean>(false);
  const [isComparingExplanation, setIsComparingExplanation] = useState<boolean>(false);
  const [rightTab, setRightTab] = useState<RightPaneTab>('task');
  const judgeAbortRef = useRef<AbortController | null>(null);
  // Transport or server errors are not verdicts: shown separately and never saved to history
  const [judgeError, setJudgeError] = useState<{
    message: string;
    files: ChallengeFile[];
    mode: 'evaluate' | 'giveup' | 'compare_explanation';
    userExplanation?: string;
  } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showResultModal, setShowResultModal] = useState<boolean>(false);
  const [inviteOpen, setInviteOpen] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<{
    challenge: Challenge;
    key: string;
    planKey: string;
    userId: string | null;
    files: ChallengeFile[] | null;
  } | null>(null);
  // Ignore a draft resolved for a previously opened challenge
  const currentDraft = draft && draft.challenge === activeChallenge ? draft : null;

  const challengeIdParam = searchParams.get('id');
  const builtinParam = searchParams.get('builtin');
  const trackParam = searchParams.get('track');
  const inviteParam = searchParams.get('invite');
  const freshParam = searchParams.get('fresh') === '1';

  useEffect(() => {
    let active = true;
    // Consume the pending session only once, even when React replays this effect.
    queueMicrotask(() => {
      if (!active) return;

      // 1. Try reading from active session storage only when it matches the requested URL target
      // Precedence: URL params (?id, ?builtin, ?track) always win; a stored challenge is reused only when its own id matches the URL or the URL names nothing, and a just-started (pending) challenge beats the last opened one.
      const pending = sessionStorage.getItem('pending_challenge');
      const stored = pending ?? sessionStorage.getItem('active_workspace_challenge');
      const storedId = pending !== null
        ? sessionStorage.getItem('pending_challenge_id')
        : sessionStorage.getItem('active_workspace_id');
      // A pending challenge is consumed once read so it cannot override a later URL target
      sessionStorage.removeItem('pending_challenge');
      sessionStorage.removeItem('pending_challenge_id');
      const requestedId = challengeIdParam || (builtinParam ? `builtin:${builtinParam}` : null);
      const shouldUseStored = !builtinParam && Boolean(stored) && (requestedId ? storedId === requestedId : !trackParam);

      if (shouldUseStored && stored) {
        try {
          const parsed = JSON.parse(stored) as Challenge;
          if (parsed && parsed.files && parsed.files.length > 0) {
            sessionStorage.setItem('active_workspace_challenge', stored);
            if (storedId) sessionStorage.setItem('active_workspace_id', storedId);
            else sessionStorage.removeItem('active_workspace_id');
            setActiveChallenge(parsed);
            setActiveChallengeId(storedId || null);
            setLoading(false);
            return;
          }
        } catch (e) {
          console.error('Failed to parse cached workspace challenge', e);
        }
      }

      // 2. Try loading by challenge ID from API
      if (challengeIdParam) {
        const fetchUrl = inviteParam
          ? `/api/challenges/${challengeIdParam}?invite=${encodeURIComponent(inviteParam)}`
          : `/api/challenges/${challengeIdParam}`;
        fetch(fetchUrl)
          .then(async (res) => {
            const body = await readJsonSafely(res);
            if (!res.ok || !body?.challenge || !(body.challenge as { challenge?: Challenge }).challenge) {
              throw new Error(
                responseErrorMessage(
                  body,
                  res.status,
                  res.status === 403
                    ? 'You do not have access to this private challenge.'
                    : res.status === 404
                      ? 'This challenge was not found or was deleted.'
                      : 'We could not load this challenge right now. Please try again.'
                )
              );
            }
            if (active) {
              const parsed = (body.challenge as { challenge: Challenge }).challenge;
              setLoadError(null);
              setActiveChallenge(parsed);
              setActiveChallengeId(challengeIdParam);
              setIsChallengeOwner(Boolean(body.isOwner));
              sessionStorage.setItem('active_workspace_challenge', JSON.stringify(parsed));
              sessionStorage.setItem('active_workspace_id', challengeIdParam);
              setLoading(false);
            }
          })
          .catch((err) => {
            if (active) {
              setLoadError(humanizeClientError(err, 'We could not load this challenge right now. Please try again.'));
              setLoading(false);
            }
          });
        return;
      }

      // 3. Try loading built-in sample challenge by ID or track
      if (builtinParam || trackParam) {
        const match = builtinParam
          ? SAMPLE_CHALLENGES.find((s) => s.id === builtinParam)
          : SAMPLE_CHALLENGES.find((s) => s.track === Number(trackParam));

        if (match) {
          const parsed = validateRawChallenge(match.raw).challenge;
          if (parsed) {
            setActiveChallenge(parsed);
            setActiveChallengeId(`builtin:${match.id}`);
            sessionStorage.setItem('active_workspace_challenge', JSON.stringify(parsed));
            sessionStorage.setItem('active_workspace_id', `builtin:${match.id}`);
            setLoading(false);
            return;
          }
        }
      }

      // 4. No challenge data found anywhere: cleanly redirect to challenge library
      router.replace('/challenges');
    });
    return () => {
      active = false;
      // Next.js keeps this page in memory after leaving it, so the next challenge would open with this one's
      // verdict, feedback tab and test results. Every visit starts clean; saved drafts are not touched.
      setActiveChallenge(null);
      setActiveChallengeId(null);
      setIsChallengeOwner(false);
      setJudgeResult(null);
      setRightTab('task');
      setJudgeError(null);
      setLoadError(null);
      setShowResultModal(false);
      setInviteOpen(false);
      setDraft(null);
      setLoading(true);
    };
  }, [challengeIdParam, builtinParam, trackParam, inviteParam, router]);

  // Site statistics: count this challenge as opened. A failure changes nothing for the user.
  useEffect(() => {
    if (!activeChallenge) return;
    const target = activeChallengeId?.startsWith('builtin:')
      ? { builtinId: activeChallengeId.slice('builtin:'.length) }
      : activeChallengeId ? { challengeId: activeChallengeId } : {};
    void fetch('/api/practice/open', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...target, language: activeChallenge.metadata.editableLanguage?.slice(0, 60) }),
    }).catch(() => {});
  }, [activeChallenge, activeChallengeId]);

  // Resolve local draft & plan keys; skip draft prompt when fresh=1 (solving from scratch via spaced repetition)
  useEffect(() => {
    if (!activeChallenge) return;
    let active = true;
    getDraftUserId().then((userId) => {
      if (!active) return;
      const baseKey = activeChallengeId || localChallengeKey(activeChallenge);
      const key = draftStorageKey(baseKey, userId);
      const planKey = planStorageKey(baseKey, userId);
      const isFresh = freshParam || sessionStorage.getItem('pending_fresh') === '1';
      sessionStorage.removeItem('pending_fresh');

      const saved = isFresh ? null : loadDraft(key);
      const restored = saved ? applyDraft(activeChallenge.files, saved) : null;
      let files: ChallengeFile[] | null = null;
      if (isFresh) {
        clearDraft(key);
      } else if (restored && window.confirm('Restore your draft?')) {
        files = restored;
      } else if (saved) {
        clearDraft(key);
      }
      setDraft({ challenge: activeChallenge, key, planKey, userId, files });
    }).catch((err) => {
      console.warn('Could not resolve local draft user:', err);
      if (!active) return;
      const baseKey = activeChallengeId || localChallengeKey(activeChallenge);
      setDraft({
        challenge: activeChallenge,
        key: draftStorageKey(baseKey, null),
        planKey: planStorageKey(baseKey, null),
        userId: null,
        files: null,
      });
    });
    return () => {
      active = false;
    };
  }, [activeChallenge, activeChallengeId, freshParam]);

  // Library challenges exit to their details page; built-in and pasted ones exit to the library
  const isLibraryChallenge = Boolean(activeChallengeId && !activeChallengeId.startsWith('builtin:'));

  const handleExitWorkspace = () => {
    sessionStorage.removeItem('active_workspace_challenge');
    sessionStorage.removeItem('active_workspace_id');
    sessionStorage.removeItem('pending_challenge');
    sessionStorage.removeItem('pending_challenge_id');
    sessionStorage.removeItem('pending_fresh');

    if (isLibraryChallenge) {
      router.push(`/challenges/${activeChallengeId}`);
    } else {
      router.push('/challenges');
    }
  };

  // Stop waiting on the judge if the user leaves the studio mid-check
  useEffect(() => () => judgeAbortRef.current?.abort(), []);

  const handleCancelJudge = () => judgeAbortRef.current?.abort();

  const callJudgeRoute = async (
    userFiles: ChallengeFile[],
    mode: 'evaluate' | 'giveup' | 'compare_explanation',
    userExplanation?: string
  ) => {
    if (!activeChallenge || isJudging || isComparingExplanation) return;

    judgeAbortRef.current?.abort();
    const controller = new AbortController();
    judgeAbortRef.current = controller;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 35_000);
    if (mode === 'compare_explanation') setIsComparingExplanation(true);
    else setIsJudging(true);
    setJudgeError(null);

    try {
      const ownAiKey = loadAiKey(await getDraftUserId());
      const response = await fetch('/api/judge', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', ...(ownAiKey ? { [USER_AI_KEY_HEADER]: ownAiKey } : {}) },
        body: JSON.stringify({
          challenge: activeChallenge,
          ...(activeChallengeId && !activeChallengeId.startsWith('builtin:')
            ? { challengeId: activeChallengeId }
            : {}),
          ...(activeChallengeId?.startsWith('builtin:') ? { builtinId: activeChallengeId.slice('builtin:'.length) } : {}),
          userFiles,
          mode,
          ...(userExplanation ? { userExplanation } : {}),
        }),
      });

      if (!response.ok) {
        const errorData = await readJsonSafely(response);
        throw new Error(
          responseErrorMessage(errorData, response.status, 'We could not check your solution right now. Please try again.')
        );
      }

      const result = (await readJsonSafely(response)) as JudgeResult | null;
      if (!result || typeof result.verdict !== 'string') {
        throw new Error('We could not read the evaluation response. Please try again.');
      }

      setJudgeResult((prev) =>
        mode === 'compare_explanation' && prev
          ? {
              ...prev,
              ...result,
              lineFeedback: result.lineFeedback ?? prev.lineFeedback,
              solutions: result.solutions ?? prev.solutions,
            }
          : result
      );
      setRightTab('feedback');
    } catch (err: unknown) {
      if (controller.signal.aborted && !timedOut) return; // user cancelled: no error card
      const msg = timedOut
        ? 'The AI judge took too long to reply. Please try again in a moment.'
        : humanizeClientError(err, 'We ran into a problem checking your code. Please try again in a moment.');
      console.error('Judge submission error:', err);
      setJudgeError({ message: msg, files: userFiles, mode, userExplanation });
    } finally {
      window.clearTimeout(timeoutId);
      setIsJudging(false);
      setIsComparingExplanation(false);
    }
  };

  const handleSubmitToJudge = async (userFiles: ChallengeFile[]) => {
    await callJudgeRoute(userFiles, 'evaluate');
  };

  const handleGiveUp = async (userFiles: ChallengeFile[]) => {
    await callJudgeRoute(userFiles, 'giveup');
  };

  const handleCompareExplanation = async (userFiles: ChallengeFile[], explanation: string) => {
    await callJudgeRoute(userFiles, 'compare_explanation', explanation);
  };

  const handleTryAgain = () => {
    setShowResultModal(false);
  };

  const handleFinishAndSchedule = (intervalDays?: number | null) => {
    if (activeChallenge && judgeResult) {
      if (judgeResult.verdict === 'PASS' && currentDraft) clearDraft(currentDraft.key);
      const challengeId =
        activeChallengeId && !activeChallengeId.startsWith('builtin:') ? activeChallengeId : undefined;
      const builtinId =
        activeChallengeId && activeChallengeId.startsWith('builtin:')
          ? activeChallengeId.replace(/^builtin:/, '')
          : undefined;
      const taskTitle =
        activeChallenge.metadata.title ||
        activeChallenge.task.slice(0, 80).replace(/[\r\n]+/g, ' ');

      void recordPracticeAttempt({
        challengeId,
        builtinId,
        track: activeChallenge.metadata.track,
        level: activeChallenge.metadata.level,
        type: activeChallenge.metadata.type,
        taskTitle,
        verdict: judgeResult.verdict,
        language: activeChallenge.metadata.editableLanguage || 'code',
      });

      const srsKey = activeChallengeId || localChallengeKey(activeChallenge);
      scheduleSrsItem({
        userId: currentDraft?.userId ?? null,
        key: srsKey,
        challengeId,
        builtinId,
        challenge: activeChallenge,
        title: taskTitle,
        language: activeChallenge.metadata.editableLanguage || 'code',
        track: activeChallenge.metadata.track,
        level: activeChallenge.metadata.level,
        type: activeChallenge.metadata.type,
        verdict: judgeResult.gaveUp ? 'GAVE_UP' : judgeResult.verdict,
        intervalDays,
      });
    }

    sessionStorage.removeItem('active_workspace_challenge');
    sessionStorage.removeItem('active_workspace_id');
    sessionStorage.removeItem('pending_challenge');
    sessionStorage.removeItem('pending_challenge_id');
    sessionStorage.removeItem('pending_fresh');

    setShowResultModal(false);
    if (activeChallengeId && !activeChallengeId.startsWith('builtin:')) {
      router.push(`/challenges/${activeChallengeId}`);
    } else {
      router.push('/challenges');
    }
  };

  // If a challenge is active, render the full isolated workspace
  if (activeChallenge) {
    return (
      <>
        <ActiveWorkspaceView
          key={activeChallengeId || localChallengeKey(activeChallenge)}
          challenge={activeChallenge}
          initialFiles={currentDraft?.files ?? activeChallenge.files}
          draftKey={currentDraft?.key ?? null}
          planKey={currentDraft?.planKey ?? null}
          onBack={handleExitWorkspace}
          isJudging={isJudging}
          isComparingExplanation={isComparingExplanation}
          judgeResult={judgeResult}
          rightTab={rightTab}
          onRightTabChange={setRightTab}
          onSubmit={handleSubmitToJudge}
          onGiveUp={handleGiveUp}
          onCompareExplanation={handleCompareExplanation}
          onFinishAndSchedule={handleFinishAndSchedule}
          onCancelJudge={handleCancelJudge}
          backLabel={isLibraryChallenge ? 'Back to challenge' : 'Back to Library'}
          // Pasted and temporary challenges are not saved anywhere, so there is no link to share
          onShare={activeChallengeId ? () => setInviteOpen(true) : undefined}
        />

        {judgeError && (
          <div
            role="alert"
            className="fixed bottom-4 right-4 z-40 w-[calc(100%-2rem)] max-w-sm rounded-xl border border-border-subtle bg-surface p-4 text-xs "
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-fail" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <p className="font-semibold text-foreground">Your code was not checked</p>
                <p className="leading-relaxed text-secondary">{judgeError.message}</p>
              </div>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setJudgeError(null)}
                className="min-h-11 rounded-lg border border-border-subtle px-4 py-2 text-foreground hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-primary"
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={() => callJudgeRoute(judgeError.files, judgeError.mode, judgeError.userExplanation)}
                disabled={isJudging || isComparingExplanation}
                className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-control bg-selected px-4 py-2 font-medium text-foreground hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          </div>
        )}

        <ResultModal
          result={judgeResult}
          isOpen={showResultModal}
          onTryAgain={handleTryAgain}
          onNextChallenge={() => handleFinishAndSchedule()}
        />

        {inviteOpen && activeChallengeId && (
          <InviteModal
            challengeId={activeChallengeId}
            challengeTitle={activeChallenge.metadata.title || `Track ${activeChallenge.metadata.track} Level ${activeChallenge.metadata.level} ${activeChallenge.metadata.type}`}
            visibility={activeChallenge.metadata.visibility || 'public'}
            isOwner={isChallengeOwner}
            isOpen={inviteOpen}
            onClose={() => setInviteOpen(false)}
          />
        )}
      </>
    );
  }

  // Redirecting / Loading state with semantic main landmark
  return (
    <div className="kmc kmc-app min-h-dvh bg-canvas text-foreground flex flex-col font-sans">
      <AppNav />
      <main className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        {loadError ? (
          <div role="alert" className="max-w-md space-y-4 rounded-xl border border-border-subtle bg-surface p-6">
            <AlertCircle className="mx-auto h-6 w-6 text-status-fail" aria-hidden="true" />
            <h1 className="text-lg font-semibold text-foreground">Could not open challenge</h1>
            <p className="text-sm leading-relaxed text-secondary">{loadError}</p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-control bg-canvas px-4 text-sm font-medium text-foreground hover:bg-selected cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Try again</span>
              </button>
              <button
                type="button"
                onClick={() => router.replace('/challenges')}
                className="inline-flex min-h-11 items-center rounded-lg bg-brand-primary px-4 text-sm font-semibold text-brand-primary-foreground hover:bg-brand-primary-hover cursor-pointer"
              >
                Back to library
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 text-secondary text-sm font-mono px-4 py-2 rounded-lg bg-surface border border-border-subtle">
            <Loader2 className="w-4 h-4 animate-spin text-brand-primary" aria-hidden="true" />
            <span>{loading ? 'Opening challenge workspace...' : 'Redirecting to challenges...'}</span>
          </div>
        )}
      </main>
    </div>
  );
}
