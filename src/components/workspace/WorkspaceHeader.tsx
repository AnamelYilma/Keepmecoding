'use client';

import { ArrowLeft, RotateCcw, ShieldCheck, Loader2, Share2, Play, Flag } from 'lucide-react';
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
    <header className="border-b border-white/8 bg-[#090A0F]/90 backdrop-blur-md sticky top-0 z-40 px-3 sm:px-4 h-14 flex items-center justify-between gap-2">
      <h1 className="sr-only">
        KeepCoding Workspace - Track {metadata.track}: Level {metadata.level} {metadata.type}
      </h1>

      {/* Left: Setup Back Button and Breadcrumb Chips */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onBack}
          aria-label={backLabel}
          className="inline-flex items-center justify-center gap-1.5 min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 sm:px-3.5 sm:py-1.5 rounded-full bg-[#11131A] hover:bg-[#171a24] text-zinc-300 hover:text-white border border-white/10 text-xs font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
          <span className="hidden sm:inline">{backLabel}</span>
        </button>

        <div className="h-4 w-[1px] bg-white/10 shrink-0" />

        <div className="flex items-center gap-1.5 text-xs font-mono text-zinc-400 overflow-hidden whitespace-nowrap">
          <span className="text-zinc-200 font-semibold">Track {metadata.track}</span>
          <span className="text-zinc-600">/</span>
          <span className="text-[#88BDA4] font-semibold">Level {metadata.level}</span>
          <span className="text-zinc-600 hidden sm:inline-flex">/</span>
          <span className="text-zinc-300 hidden sm:inline-flex">{metadata.type}</span>
          {metadata.editableLanguage && (
            <>
              <span className="text-zinc-600 hidden md:inline-flex">/</span>
              <span className="text-zinc-400 hidden md:inline-flex">{metadata.editableLanguage}</span>
            </>
          )}
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {onShare && (
          <button
            type="button"
            onClick={onShare}
            aria-label="Share this challenge"
            className="inline-flex items-center justify-center gap-1.5 min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 sm:px-3 sm:py-1.5 rounded-full text-xs font-semibold text-zinc-300 hover:text-white bg-[#11131A] hover:bg-[#171a24] border border-white/10 hover:border-zinc-500 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
            title="Share this challenge"
          >
            <Share2 className="w-3.5 h-3.5 text-[#88BDA4]" aria-hidden="true" />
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
            className="inline-flex items-center justify-center gap-1.5 min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 sm:px-3 sm:py-1.5 rounded-full text-xs font-medium text-zinc-400 hover:text-zinc-100 bg-[#11131A] hover:bg-[#171a24] border border-white/10 transition-all cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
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
            className="inline-flex items-center justify-center gap-1.5 min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 sm:px-3.5 sm:py-1.5 rounded-full text-xs font-semibold text-zinc-100 bg-[#11131A] hover:bg-[#181d2a] border border-white/15 hover:border-[#88BDA4]/50 transition-all cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
          >
            <Play className="w-3.5 h-3.5 text-[#88BDA4]" aria-hidden="true" />
            <span className="hidden sm:inline">{isRunningLocal ? 'Running...' : 'Run Tests'}</span>
          </button>
        )}

        {onGiveUp && (
          <button
            type="button"
            onClick={onGiveUp}
            disabled={isJudging}
            aria-label="Give up and learn solution"
            title="Stuck? Unlock step-by-step guide, solution varieties, and schedule a retry"
            className="inline-flex items-center justify-center gap-1.5 min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 sm:px-3 sm:py-1.5 rounded-full text-xs font-medium text-zinc-300 hover:text-rose-300 bg-[#11131A] hover:bg-[#1a1317] border border-white/10 hover:border-rose-500/40 transition-all cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
          >
            <Flag className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Give Up</span>
          </button>
        )}

        <button
          type="button"
          onClick={onSubmit}
          disabled={isJudging}
          className="inline-flex items-center gap-2 px-3.5 min-h-11 sm:min-h-0 sm:px-4 sm:py-2 rounded-full bg-[#88BDA4] hover:bg-[#9cd1b8] text-[#090A0F] font-semibold text-xs tracking-wide shadow-md shadow-[#88BDA4]/20 disabled:opacity-40 disabled:pointer-events-none active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
          title="Submit solution for AI judge dry-run evaluation"
        >
          {isJudging ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#090A0F]" aria-hidden="true" />
              <span>Evaluating...</span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-3.5 h-3.5 text-[#090A0F]" aria-hidden="true" />
              <span className="sm:hidden">Submit</span>
              <span className="hidden sm:inline">Submit to Judge</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
