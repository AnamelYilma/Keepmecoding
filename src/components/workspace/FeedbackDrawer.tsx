'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Clock,
  BookOpen,
  Code2,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import { JudgeResult, SolutionVariety } from '@/lib/types/challenge';
import { copyText } from '@/lib/clipboard';
import { defaultIntervalDays } from '@/lib/storage/spaced-repetition';

interface FeedbackDrawerProps {
  result: JudgeResult | null;
  isComparing: boolean;
  onCompareExplanation: (explanation: string) => void;
  onJumpToLine: (line: number) => void;
  onFinishAndSchedule: (intervalDays: number | null) => void;
  onKeepEditing: () => void;
}

const INTERVAL_OPTIONS: Array<{ label: string; days: number | null }> = [
  { label: '1 day', days: 1 },
  { label: '3 days', days: 3 },
  { label: '7 days', days: 7 },
  { label: '10 days', days: 10 },
  { label: 'Stop repeating', days: null },
];

export function FeedbackDrawer({
  result,
  isComparing,
  onCompareExplanation,
  onJumpToLine,
  onFinishAndSchedule,
  onKeepEditing,
}: FeedbackDrawerProps) {
  const [prevResult, setPrevResult] = useState<JudgeResult | null>(result);
  const [explanationText, setExplanationText] = useState('');
  const [explanationSubmitted, setExplanationSubmitted] = useState(Boolean(result?.explanationFeedback));
  const [varietyIndex, setVarietyIndex] = useState(0);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [selectedInterval, setSelectedInterval] = useState<number | null>(() =>
    result ? defaultIntervalDays(result.gaveUp ? 'GAVE_UP' : result.verdict, 0) : 3
  );

  if (result !== prevResult) {
    setPrevResult(result);
    if (result) {
      setVarietyIndex(0);
      if (result.explanationFeedback) {
        setExplanationSubmitted(true);
      } else {
        setExplanationSubmitted(false);
        setExplanationText('');
      }
      const status = result.gaveUp ? 'GAVE_UP' : result.verdict;
      setSelectedInterval(defaultIntervalDays(status, 0));
    }
  }

  if (!result) {
    return (
      <div className="p-4 rounded-xl bg-[#141824] border border-white/10 text-xs text-zinc-300 space-y-2">
        <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
          Review &amp; Solutions
        </p>
        <p className="text-zinc-400 leading-relaxed">
          Run local tests first to debug with console logs, then click Submit to Judge for full evaluation and line highlights, or Give Up if you get stuck.
        </p>
      </div>
    );
  }

  const isPass = result.verdict === 'PASS';
  const isPartial = result.verdict === 'PARTIAL';
  const isGiveUp = Boolean(result.gaveUp);

  // Build available solution varieties (prefer multi-approach solutions, fall back to authorLearning or fix)
  const varieties: SolutionVariety[] = (() => {
    if (result.solutions && result.solutions.length > 0) return result.solutions;
    const list: SolutionVariety[] = [];
    if (result.authorLearning?.referenceSolution) {
      list.push({
        title: 'Approach 1 - Author Reference',
        summary: 'Saved reference solution for this challenge.',
        code: result.authorLearning.referenceSolution,
      });
    } else if (result.fix) {
      list.push({
        title: 'Approach 1 - Reference Solution',
        summary: 'Suggested reference implementation.',
        code: result.fix,
      });
    }
    return list;
  })();

  const safeIdx = varieties.length > 0 ? Math.min(varietyIndex, varieties.length - 1) : 0;
  const currentVariety = varieties[safeIdx];

  // For PASS, require the 2-3 sentence explanation before unlocking reference varieties
  const canShowVarieties = isGiveUp || (isPass && explanationSubmitted);

  const handleCopyCode = async (code: string, idx: number) => {
    if (await copyText(code)) {
      setCopiedIdx(idx);
      window.setTimeout(() => setCopiedIdx(null), 1500);
    }
  };

  return (
    <div className="space-y-4">
      {/* Verdict Card */}
      <div
        className={`p-3.5 rounded-xl border space-y-2 ${
          isPass
            ? 'bg-[#0b1511] border-emerald-500/35'
            : isPartial
            ? 'bg-[#16130b] border-amber-500/35'
            : 'bg-[#160d11] border-rose-500/35'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isPass ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            ) : isPartial ? (
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            ) : (
              <XCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
            )}
            <span
              className={`font-mono text-xs font-bold uppercase tracking-wider ${
                isPass ? 'text-emerald-400' : isPartial ? 'text-amber-400' : 'text-rose-400'
              }`}
            >
              {isGiveUp
                ? 'Study Walkthrough'
                : isPass
                ? 'Pass'
                : isPartial
                ? 'Partially Correct'
                : 'Needs Work'}
            </span>
          </div>
          {result.mistakeType && result.mistakeType !== 'NONE' && (
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-full border border-white/15 text-zinc-300 bg-[#090A0F]">
              {result.mistakeType}
            </span>
          )}
        </div>
        <p className="text-xs text-zinc-200 leading-relaxed">{result.summary}</p>
      </div>

      {/* Line-by-Line Highlights (Green / Rose) */}
      {result.lineFeedback && result.lineFeedback.length > 0 && (
        <div className="p-3.5 rounded-xl bg-[#141824] border border-white/10 space-y-2">
          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
            Code Line Highlights (Highlighted in Editor)
          </h3>
          <div className="space-y-1.5">
            {result.lineFeedback.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onJumpToLine(item.line)}
                className={`w-full text-left p-2 rounded-lg border flex items-start gap-2 text-[11px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] ${
                  item.status === 'good'
                    ? 'bg-[#0b1511] border-emerald-500/30 text-emerald-200 hover:border-emerald-400/50'
                    : 'bg-[#160d11] border-rose-500/30 text-rose-200 hover:border-rose-400/50'
                }`}
              >
                <span
                  className={`font-mono font-bold shrink-0 px-1.5 py-0.5 rounded border text-[10px] ${
                    item.status === 'good'
                      ? 'text-emerald-400 border-emerald-500/40'
                      : 'text-rose-400 border-rose-500/40'
                  }`}
                >
                  L{item.line}
                </span>
                <span className="leading-snug">{item.message}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Explain Before Reference Gate (after PASS) */}
      {isPass && !explanationSubmitted && (
        <div className="p-3.5 rounded-xl bg-[#141824] border border-[#88BDA4]/40 space-y-2.5">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#88BDA4]">
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Explain Before Reference</span>
          </div>
          <p className="text-xs text-zinc-300 leading-relaxed">
            Write 2 to 3 sentences on why your solution works and which edge cases it protects. Then unlock the reference varieties and AI comparison.
          </p>
          <textarea
            value={explanationText}
            onChange={(e) => setExplanationText(e.target.value)}
            rows={3}
            aria-label="Explain why your solution works"
            placeholder="1. First, I check... 2. For boundary inputs, my code handles... 3. This avoids..."
            className="w-full rounded-lg bg-[#090A0F] border border-white/12 p-2.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] text-zinc-400">
              {explanationText.trim().length < 20
                ? 'Write at least a brief sentence (20+ chars)'
                : 'Ready to compare'}
            </span>
            <button
              type="button"
              disabled={isComparing || explanationText.trim().length < 20}
              onClick={() => onCompareExplanation(explanationText.trim())}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#88BDA4] hover:bg-[#9cd1b8] text-[#090A0F] font-semibold text-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
            >
              <span>{isComparing ? 'Comparing...' : 'Unlock & Compare'}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* AI Explanation Comparison Feedback */}
      {result.explanationFeedback && (
        <div className="p-3.5 rounded-xl bg-[#141824] border border-[#88BDA4]/35 space-y-1.5">
          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#88BDA4]">
            Explanation Comparison
          </h3>
          <p className="text-xs text-zinc-200 leading-relaxed whitespace-pre-wrap">
            {result.explanationFeedback}
          </p>
        </div>
      )}

      {/* Step-by-Step Guide (especially on Give Up) */}
      {result.stepByStepGuide && (
        <div className="p-3.5 rounded-xl bg-[#141824] border border-white/10 space-y-2">
          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#88BDA4]">
            Step-by-Step Implementation Guide
          </h3>
          <div className="text-xs text-zinc-200 whitespace-pre-wrap leading-relaxed">
            {result.stepByStepGuide}
          </div>
        </div>
      )}

      {/* Solution Varieties Carousel (< 1 / N >) */}
      {canShowVarieties && currentVariety && (
        <div className="p-3.5 rounded-xl bg-[#141824] border border-emerald-500/30 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Solution Varieties</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setVarietyIndex((i) => (i - 1 + varieties.length) % varieties.length)}
                disabled={varieties.length <= 1}
                aria-label="Previous solution approach"
                className="p-1 rounded-md bg-[#090A0F] border border-white/15 text-zinc-200 hover:border-[#88BDA4] disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span className="font-mono text-[11px] text-zinc-300 px-1">
                {safeIdx + 1} / {varieties.length}
              </span>
              <button
                type="button"
                onClick={() => setVarietyIndex((i) => (i + 1) % varieties.length)}
                disabled={varieties.length <= 1}
                aria-label="Next solution approach"
                className="p-1 rounded-md bg-[#090A0F] border border-white/15 text-zinc-200 hover:border-[#88BDA4] disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
              >
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-zinc-100">{currentVariety.title}</p>
              <button
                type="button"
                onClick={() => void handleCopyCode(currentVariety.code, safeIdx)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#090A0F] border border-white/12 text-[10px] font-mono text-zinc-300 hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
              >
                {copiedIdx === safeIdx ? (
                  <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="w-3 h-3" aria-hidden="true" />
                )}
                <span>{copiedIdx === safeIdx ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">{currentVariety.summary}</p>
          </div>

          <pre className="p-3 rounded-lg bg-[#090A0F] border border-emerald-500/25 font-mono text-[11px] text-emerald-200 overflow-x-auto whitespace-pre-wrap leading-relaxed">
            <code>{currentVariety.code}</code>
          </pre>
        </div>
      )}

      {/* Breakdown & Advice */}
      <div className="p-3.5 rounded-xl bg-[#141824] border border-white/10 space-y-2">
        <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
          Breakdown
        </h3>
        <div className="font-mono text-[11px] text-zinc-300 whitespace-pre-wrap leading-relaxed">
          {result.breakdown}
        </div>
      </div>

      {result.advice && (
        <div className="p-3.5 rounded-xl bg-[#141824] border border-white/10 space-y-1.5">
          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
            Coaching Advice
          </h3>
          <div className="text-xs text-zinc-300 whitespace-pre-wrap leading-relaxed">
            {result.advice}
          </div>
        </div>
      )}

      {/* Spaced Repetition Scheduler & Finish */}
      <div className="p-3.5 rounded-xl bg-[#0e121b] border border-white/12 space-y-3">
        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-200">
          <Clock className="w-3.5 h-3.5 text-[#88BDA4]" aria-hidden="true" />
          <span>Spaced Repetition Schedule</span>
        </div>
        <p className="text-[11px] text-zinc-400 leading-relaxed">
          Choose when to bring this drill back on your Home screen to solve from scratch. It keeps repeating until you stop it.
        </p>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Spaced repetition interval">
          {INTERVAL_OPTIONS.map((opt) => {
            const active = selectedInterval === opt.days;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => setSelectedInterval(opt.days)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-mono border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] ${
                  active
                    ? 'bg-[#88BDA4] text-[#090A0F] border-[#88BDA4] font-semibold'
                    : 'bg-[#090A0F] text-zinc-300 border-white/12 hover:border-zinc-500'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={onKeepEditing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#171a24] hover:bg-[#1f2330] border border-white/10 text-xs text-zinc-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Keep Editing</span>
          </button>

          <button
            type="button"
            onClick={() => onFinishAndSchedule(selectedInterval)}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#88BDA4] hover:bg-[#9cd1b8] text-[#090A0F] font-semibold text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
          >
            <span>Save &amp; Finish</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
