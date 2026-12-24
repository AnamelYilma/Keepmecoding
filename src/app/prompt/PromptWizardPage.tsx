'use client';

import { useState, useSyncExternalStore } from 'react';
import BrandMark from '@/components/ui/BrandMark';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, BookOpen, ExternalLink, History } from 'lucide-react';
import { MasterPromptCard } from '@/components/home/MasterPromptCard';
import { PasteChallengeBox } from '@/components/home/PasteChallengeBox';
import { HistoryDrawer } from '@/components/home/HistoryDrawer';
import { HowItWorksModal } from '@/components/home/HowItWorksModal';
import { EXTERNAL_AI_CHATS } from '@/components/common/PromptCopiedDialog';
import { getHistory } from '@/lib/storage/history';
import { Challenge } from '@/lib/types/challenge';

// Studio opens only with a challenge in this tab's session; without one it sends people to the library.
function readHasStudioSession(): boolean {
  try {
    return Boolean(
      sessionStorage.getItem('active_workspace_challenge') || sessionStorage.getItem('pending_challenge')
    );
  } catch {
    return false;
  }
}
const noopSubscribe = () => () => {};

export function PromptWizardPage() {
  const router = useRouter();
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(1);
  const [promptOptions, setPromptOptions] = useState({
    track: 1,
    level: 2,
    type: 'Fix Bug',
    language: 'TypeScript',
  });
  const hasStudioSession = useSyncExternalStore(noopSubscribe, readHasStudioSession, () => false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState(false);
  const [historyCount, setHistoryCount] = useState<number>(() => {
    return typeof window !== 'undefined' ? getHistory().length : 0;
  });

  const refreshHistoryCount = () => {
    setHistoryCount(getHistory().length);
  };

  const handleStartChallenge = (challenge: Challenge) => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('pending_challenge', JSON.stringify(challenge));
      // A pasted challenge has no library id; drop any stale one so the judge never uses another challenge's reference
      sessionStorage.removeItem('pending_challenge_id');
    }
    router.push('/studio');
  };

  return (
    <div className="kmc min-h-dvh bg-canvas text-foreground relative selection:bg-selected selection:text-brand-primary">

      {/* Header */}
      <header className="kmc-mint relative z-40">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/prompt"
            className="group flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded-lg"
            aria-label="Keep Me Coding Prompt Wizard home"
          >
            <BrandMark />
          </Link>

          <nav className="flex items-center gap-1 text-xs sm:gap-2" aria-label="Prompt navigation">
            <Link
              href="/"
              className="hidden sm:inline-flex rounded-lg px-4 py-2 text-secondary border border-transparent hover:border-border-subtle hover:bg-surface-elevated hover:text-foreground font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              Home
            </Link>
            <Link
              href={hasStudioSession ? '/studio' : '/challenges'}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 sm:px-4 text-foreground border border-border-subtle bg-surface hover:border-border-subtle hover:bg-surface hover:text-foreground font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary sm:min-h-9"
            >
              <span className="whitespace-nowrap">{hasStudioSession ? 'Resume Studio' : 'Choose a drill'}</span>
              <ArrowRight className="h-3 w-3 text-secondary" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => setIsHowItWorksOpen(true)}
              aria-label="Guide"
              className="inline-flex min-h-11 min-w-11 justify-center items-center gap-1 rounded-lg px-3 text-foreground border border-transparent hover:border-border-subtle hover:bg-surface-elevated hover:text-foreground font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary sm:min-h-9"
            >
              <BookOpen className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
              <span className="hidden sm:inline">Guide</span>
            </button>
            <button
              type="button"
              onClick={() => setIsHistoryOpen(true)}
              aria-label={historyCount > 0 ? `History, ${historyCount} saved` : 'History'}
              className="inline-flex min-h-11 min-w-11 justify-center items-center gap-1 rounded-lg border border-border-subtle bg-surface px-3 text-foreground hover:border-border-subtle sm:min-h-9 hover:bg-surface hover:text-foreground font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <History className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
              <span className="hidden sm:inline">History</span>
              {historyCount > 0 && (
                <span className="ml-1 rounded-lg bg-selected px-1 py-0.2 font-mono text-xs border border-control">
                  {historyCount}
                </span>
              )}
            </button>
          </nav>
        </div>
      </header>

      {/* Main Container */}
      <main className="mx-auto flex w-full max-w-4xl flex-col space-y-6 px-4 py-6 sm:space-y-8 sm:px-6 sm:py-10 relative z-10">
        {/* Intro */}
        <div className="kmc-mint kmc-band -mt-6 sm:-mt-10">
          <h1>
            Generate your challenge prompt
          </h1>
          <p className="mt-3 max-w-xl leading-relaxed text-foreground">
            Copy a prompt, send it to any AI chat, then paste the reply here to open it in the editor.
          </p>
        </div>

        {/* 3-Step Wizard Navigation Indicator */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 bg-surface border border-border-subtle p-1 rounded-2xl ">
          {/* Step 1 */}
          <button
            type="button"
            onClick={() => setActiveStep(1)}
            aria-current={activeStep === 1 ? 'step' : undefined}
            className={`flex min-h-11 items-center justify-center gap-2 px-2 py-2 rounded-xl text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
              activeStep === 1
                ? 'bg-brand-primary text-brand-primary-foreground '
                : 'text-secondary hover:text-foreground hover:bg-surface-elevated'
            }`}
          >
            <span
              className={`w-5 h-5 rounded-lg flex items-center justify-center text-xs font-semibold ${
                activeStep === 1 ? 'bg-canvas text-brand-primary' : 'bg-surface-elevated text-foreground'
              }`}
            >
              1
            </span>
            <span className="hidden sm:inline">Configure Prompt</span>
            <span className="sm:hidden">Prompt</span>
          </button>

          {/* Step 2 */}
          <button
            type="button"
            onClick={() => setActiveStep(2)}
            aria-current={activeStep === 2 ? 'step' : undefined}
            className={`flex min-h-11 items-center justify-center gap-2 px-2 py-2 rounded-xl text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
              activeStep === 2
                ? 'bg-brand-primary text-brand-primary-foreground '
                : 'text-secondary hover:text-foreground hover:bg-surface-elevated'
            }`}
          >
            <span
              className={`w-5 h-5 rounded-lg flex items-center justify-center text-xs font-semibold ${
                activeStep === 2 ? 'bg-canvas text-brand-primary' : 'bg-surface-elevated text-foreground'
              }`}
            >
              2
            </span>
            <span className="hidden sm:inline">Send to your AI</span>
            <span className="sm:hidden">Send</span>
          </button>

          {/* Step 3 */}
          <button
            type="button"
            onClick={() => setActiveStep(3)}
            aria-current={activeStep === 3 ? 'step' : undefined}
            className={`flex min-h-11 items-center justify-center gap-2 px-2 py-2 rounded-xl text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
              activeStep === 3
                ? 'bg-brand-primary text-brand-primary-foreground '
                : 'text-secondary hover:text-foreground hover:bg-surface-elevated'
            }`}
          >
            <span
              className={`w-5 h-5 rounded-lg flex items-center justify-center text-xs font-semibold ${
                activeStep === 3 ? 'bg-canvas text-brand-primary' : 'bg-surface-elevated text-foreground'
              }`}
            >
              3
            </span>
            <span className="hidden sm:inline">Paste and practice</span>
            <span className="sm:hidden">Paste</span>
          </button>
        </div>

        {/* Step Views */}
        {activeStep === 1 && (
          <div className="space-y-4">
            <MasterPromptCard
              selectedTrack={promptOptions.track}
              selectedLevel={promptOptions.level}
              selectedType={promptOptions.type}
              selectedLanguage={promptOptions.language}
              onOptionsChange={setPromptOptions}
              onCopiedContinue={() => setActiveStep(3)}
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setActiveStep(2)}
                className="inline-flex min-h-11 items-center gap-2 px-5 rounded-lg bg-surface hover:bg-surface text-foreground border border-border-subtle hover:border-border-subtle text-sm font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <span>Next: send it to your AI</span>
                <ArrowRight className="w-4 h-4 text-brand-primary" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {activeStep === 2 && (
          <div className="bg-surface border border-border-subtle rounded-2xl p-5 sm:p-8 space-y-5">
            <div className="space-y-1">
              <h2 className="text-xl font-semibold tracking-tight text-foreground">Send the prompt to your AI</h2>
              <p className="text-sm text-foreground leading-relaxed">
                Use any AI chat you already have. Keep Me Coding does not send the prompt for you.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {EXTERNAL_AI_CHATS.map((ai) => (
                <a
                  key={ai.id}
                  href={ai.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 border border-control bg-canvas px-4 text-sm font-semibold text-foreground hover:border-brand-primary hover:bg-surface-hover"
                >
                  <span>Open {ai.name}</span>
                  <ExternalLink size={14} className="text-secondary" aria-hidden="true" />
                </a>
              ))}
            </div>

            <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed text-foreground marker:text-secondary">
              <li>Open ChatGPT, Gemini, or Claude above and start a new chat.</li>
              <li>Paste the prompt you copied and tell the AI what you want to practice.</li>
              <li>
                Copy the whole reply, including the{' '}
                <code className="font-mono text-brand-primary">---METADATA---</code>,{' '}
                <code className="font-mono text-brand-primary">---TASK---</code> and file blocks.
              </li>
            </ol>

            <div className="flex flex-col-reverse gap-3 border-t border-border-subtle pt-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => setActiveStep(1)}
                className="inline-flex min-h-11 items-center justify-center gap-1 rounded-lg px-4 text-sm text-foreground hover:text-foreground hover:bg-surface-elevated transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                Back to the prompt
              </button>

              <button
                type="button"
                onClick={() => setActiveStep(3)}
                className="inline-flex min-h-11 items-center justify-center gap-2 px-6 rounded-lg bg-brand-primary hover:bg-brand-primary-hover text-brand-primary-foreground font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                <span>Next: paste the reply</span>
                <ArrowRight className="w-4 h-4 text-brand-primary-foreground" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Kept mounted so pasted text survives going back a step */}
        <div className="space-y-4" hidden={activeStep !== 3}>
          <PasteChallengeBox
            onStartChallenge={handleStartChallenge}
            onGoToPrompt={() => setActiveStep(2)}
          />
        </div>
      </main>

      {/* Modals */}
      <HowItWorksModal
        isOpen={isHowItWorksOpen}
        onClose={() => setIsHowItWorksOpen(false)}
        onStartPractice={() => {
          setIsHowItWorksOpen(false);
          setActiveStep(1);
        }}
      />

      <HistoryDrawer
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        onHistoryChange={refreshHistoryCount}
      />
    </div>
  );
}
