'use client';

import { ArrowLeft, RotateCcw, Send, Loader2, Share2, Play, Flag } from 'lucide-react';
import { ChallengeMetadata } from '@/lib/types/challenge';

interface WorkspaceHeaderProps {
  metadata: ChallengeMetadata;
  isDirty: boolean;
  isJudging: boolean;
  isRunningLocal?: boolean;
  backLabel: string;
  onBack: () => void;
  onResetAll: () => void;
  onRunTests?: () => void;
  onGiveUp?: () => void;
  onSubmit: () => void;
  onShare?: () => void;
}

export function WorkspaceHeader({
  metadata,
  isDirty,
  isJudging,
  isRunningLocal = false,
  backLabel,
  onBack,
  onResetAll,
  onRunTests,
  onGiveUp,
  onSubmit,
  onShare,
}: WorkspaceHeaderProps) {
  return (
    <header className="border-b border-border-subtle bg-canvas sticky top-0 z-40 px-3 lg:px-4 min-h-14 shrink-0 py-1 flex items-center justify-between gap-2">
      <h1 className="sr-only">
        Keep Me Coding Workspace - Track {metadata.track}: Level {metadata.level} {metadata.type}
      </h1>

      {/* Challenge context */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onBack}
          aria-label={backLabel}
          className="inline-flex items-center justify-center gap-1 min-h-11 min-w-11 lg:min-h-9 lg:min-w-9 lg:px-4 sm:py-2 rounded-lg bg-surface hover:bg-surface-hover text-foreground hover:underline border border-border-subtle text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
          <span className="hidden lg:inline">{backLabel}</span>
        </button>

        <div className="hidden sm:inline-flex flex-col min-w-0">
          <p className="text-sm font-medium text-foreground [overflow-wrap:anywhere]">
            {metadata.title || metadata.type}
          </p>
          <p className="text-xs text-secondary">
            Track {metadata.track} · Level {metadata.level} <span className="hidden md:inline-flex">· {metadata.editableLanguage}</span>
          </p>
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {onShare && (
          <button
            type="button"
            onClick={onShare}
            aria-label="Share this challenge"
            className="inline-flex items-center justify-center gap-1 min-h-11 min-w-11 lg:min-h-9 lg:min-w-9 lg:px-3 sm:py-2 rounded-lg text-xs font-semibold text-foreground hover:underline bg-surface hover:bg-surface-hover border border-border-subtle hover:border-control cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            title="Share this challenge"
          >
            <Share2 className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
            <span className="hidden lg:inline">Share</span>
          </button>
        )}

        {isDirty && (
          <button
            type="button"
            onClick={onResetAll}
            disabled={isJudging}
            aria-label="Reset all files"
            title="Reset all files to the starter code"
            className="inline-flex items-center justify-center gap-1 min-h-11 min-w-11 lg:min-h-9 lg:min-w-9 lg:px-3 sm:py-2 rounded-lg text-xs font-medium text-secondary hover:text-foreground bg-surface hover:bg-surface-hover border border-border-subtle cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Reset</span>
          </button>
        )}

        {onRunTests && (
          <button
            type="button"
            onClick={onRunTests}
            disabled={isRunningLocal || isJudging}
            aria-label="Run local tests"
            title="Run tests and see console logs locally without AI"
            className="inline-flex items-center justify-center gap-1 min-h-11 min-w-11 lg:min-h-9 lg:min-w-9 lg:px-4 sm:py-2 rounded-lg text-xs font-semibold text-foreground bg-surface hover:bg-surface-hover border border-border-subtle hover:border-control cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <Play className="w-3.5 h-3.5 text-brand-primary" aria-hidden="true" />
            <span className="hidden lg:inline">{isRunningLocal ? 'Running...' : 'Run Tests'}</span>
          </button>
        )}

        {onGiveUp && (
          <button
            type="button"
            onClick={onGiveUp}
            disabled={isJudging}
            aria-label="Give up and learn solution"
            title="Stuck? Unlock step-by-step guide, solution varieties, and schedule a retry"
            className="inline-flex items-center justify-center gap-1 min-h-11 min-w-11 lg:min-h-9 lg:min-w-9 lg:px-3 sm:py-2 rounded-lg text-xs font-medium text-foreground hover:text-status-fail bg-surface hover:bg-surface-hover border border-border-subtle hover:border-control cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <Flag className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Give Up</span>
          </button>
        )}

        <button
          type="button"
          onClick={onSubmit}
          disabled={isJudging}
          className="inline-flex items-center gap-1 px-2 min-h-11 lg:min-h-9 lg:px-4 sm:py-2 rounded-lg bg-brand-primary hover:bg-brand-primary-hover text-brand-primary-foreground font-semibold text-xs disabled:opacity-40 disabled:pointer-events-none active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          title="Submit solution for feedback"
        >
          {isJudging ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-primary-foreground" aria-hidden="true" />
              <span className="hidden sm:inline">Evaluating...</span><span className="sm:hidden">Checking</span>
            </>
          ) : (
            <>
              <Send className="w-3.5 h-3.5 text-brand-primary-foreground" aria-hidden="true" />
              <span className="lg:hidden">Submit</span>
              <span className="hidden lg:inline">Submit to Judge</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
