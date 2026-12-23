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
  onJumpToLine: (line: number, filePath?: string) => void;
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
      <div className="p-4 rounded-xl bg-surface border border-border-subtle text-xs text-foreground space-y-2">
        <p className="font-mono text-xs text-secondary">
          Review &amp; Solutions
        </p>
        <p className="text-secondary leading-relaxed">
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
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isPass ? (
              <CheckCircle2 className="w-4 h-4 text-status-pass shrink-0" aria-hidden="true" />
            ) : isPartial ? (
              <AlertCircle className="w-4 h-4 text-status-warn shrink-0" aria-hidden="true" />
            ) : (
              <XCircle className="w-4 h-4 text-status-fail shrink-0" aria-hidden="true" />
            )}
            <span
              className={`font-mono text-xs font-semibold ${
                isPass ? 'text-status-pass' : isPartial ? 'text-status-warn' : 'text-status-fail'
              }`}
            >
              {isGiveUp
                ? 'Study Walkthrough'
                : isPass
                ? 'Pass'
                : isPartial
                ? 'Partially correct'
                : 'Needs work'}
            </span>
          </div>
          {result.mistakeType && result.mistakeType !== 'NONE' && (
            <span className="font-mono text-xs text-secondary">
              {result.mistakeType}
            </span>
          )}
        </div>
        <p role="status" className="text-base lg:text-sm text-foreground leading-relaxed">{result.summary}</p>
      </div>

      {/* Line-by-Line Highlights (Green / Rose) */}
      {result.lineFeedback && result.lineFeedback.length > 0 && (
        <div className="border-t border-border-subtle pt-4 space-y-2">
          <h3 className="font-mono text-xs font-semibold text-foreground">
            Code feedback
          </h3>
          <div className="space-y-1">
            {result.lineFeedback.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onJumpToLine(item.line, item.file)}
                className={`w-full text-left p-2 rounded-lg border flex items-start gap-2 text-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                  item.status === 'good'
                    ? 'bg-surface border-border-subtle text-status-pass hover:border-control'
                    : 'bg-surface border-border-subtle text-status-fail hover:border-control'
                }`}
              >
                <span
                  className={`font-mono font-semibold shrink-0 text-xs ${
                    item.status === 'good'
                      ? 'text-status-pass border-border-subtle'
                      : 'text-status-fail border-border-subtle'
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
        <div className="border-t border-border-subtle pt-4 space-y-2">
          <div className="flex items-center gap-2 font-mono text-xs font-semibold text-brand-primary">
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Explain Before Reference</span>
          </div>
          <p className="text-xs text-foreground leading-relaxed">
            Write 2 to 3 sentences on why your solution works and which edge cases it protects. Then unlock the reference varieties and AI comparison.
          </p>
          <textarea
            value={explanationText}
            onChange={(e) => setExplanationText(e.target.value)}
            rows={3}
            aria-label="Explain why your solution works"
            placeholder="1. First, I check... 2. For boundary inputs, my code handles... 3. This avoids..."
            className="w-full rounded-lg bg-canvas border border-control p-2 text-base lg:text-sm text-foreground placeholder:text-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-secondary">
              {explanationText.trim().length < 20
                ? 'Write at least a brief sentence (20+ chars)'
                : 'Ready to compare'}
            </span>
            <button
              type="button"
              disabled={isComparing || explanationText.trim().length < 20}
              onClick={() => onCompareExplanation(explanationText.trim())}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-brand-primary hover:bg-brand-primary-hover text-brand-primary-foreground font-semibold text-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <span>{isComparing ? 'Comparing...' : 'Unlock & Compare'}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* AI Explanation Comparison Feedback */}
      {result.explanationFeedback && (
        <div className="border-t border-border-subtle pt-4 space-y-1">
          <h3 className="font-mono text-xs font-semibold text-brand-primary">
            Explanation Comparison
          </h3>
          <p className="text-xs text-foreground leading-relaxed whitespace-pre-wrap">
            {result.explanationFeedback}
          </p>
        </div>
      )}

      {/* Step-by-Step Guide (especially on Give Up) */}
      {result.stepByStepGuide && (
        <div className="border-t border-border-subtle pt-4 space-y-2">
          <h3 className="font-mono text-xs font-semibold text-brand-primary">
            Step-by-Step Implementation Guide
          </h3>
          <div className="text-xs text-foreground whitespace-pre-wrap leading-relaxed">
            {result.stepByStepGuide}
          </div>
        </div>
      )}

      {/* Solution Varieties Carousel (< 1 / N >) */}
      {canShowVarieties && currentVariety && (
        <div className="border-t border-border-subtle pt-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 font-mono text-xs font-semibold text-status-pass">
              <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Solution Varieties</span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setVarietyIndex((i) => (i - 1 + varieties.length) % varieties.length)}
                disabled={varieties.length <= 1}
                aria-label="Previous solution approach"
                className="p-1 rounded-md bg-canvas border border-border-subtle text-foreground hover:border-control disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span className="font-mono text-xs text-foreground px-1">
                {safeIdx + 1} / {varieties.length}
              </span>
              <button
                type="button"
                onClick={() => setVarietyIndex((i) => (i + 1) % varieties.length)}
                disabled={varieties.length <= 1}
                aria-label="Next solution approach"
                className="p-1 rounded-md bg-canvas border border-border-subtle text-foreground hover:border-control disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-foreground">{currentVariety.title}</p>
              <button
                type="button"
                onClick={() => void handleCopyCode(currentVariety.code, safeIdx)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-canvas border border-border-subtle text-xs font-mono text-foreground hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                {copiedIdx === safeIdx ? (
                  <Check className="w-3 h-3 text-status-pass" aria-hidden="true" />
                ) : (
                  <Copy className="w-3 h-3" aria-hidden="true" />
                )}
                <span>{copiedIdx === safeIdx ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <p className="text-xs text-secondary leading-relaxed">{currentVariety.summary}</p>
          </div>

          <pre className="p-3 rounded-lg bg-canvas border border-border-subtle font-mono text-xs text-foreground overflow-x-auto whitespace-pre-wrap leading-relaxed">
            <code>{currentVariety.code}</code>
          </pre>
        </div>
      )}

      {/* Breakdown & Advice */}
      <div className="border-t border-border-subtle pt-4 space-y-2">
        <h3 className="font-mono text-xs font-semibold text-foreground">
          Breakdown
        </h3>
        <div className="font-mono text-xs text-foreground whitespace-pre-wrap leading-relaxed">
          {result.breakdown}
        </div>
      </div>

      {result.advice && (
        <div className="border-t border-border-subtle pt-4 space-y-1">
          <h3 className="font-mono text-xs font-semibold text-foreground">
            Coaching Advice
          </h3>
          <div className="text-xs text-foreground whitespace-pre-wrap leading-relaxed">
            {result.advice}
          </div>
        </div>
      )}

      {/* Practice againr & Finish */}
      <div className="border-t border-border-subtle pt-4 space-y-3">
        <div className="flex items-center gap-2 font-mono text-xs font-semibold text-foreground">
          <Clock className="w-3.5 h-3.5 text-brand-primary" aria-hidden="true" />
          <span>Spaced Repetition Schedule</span>
        </div>
        <p className="text-xs text-secondary leading-relaxed">
          Choose when to repeat this drill. It stays on your schedule until you stop it.
        </p>
        <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Spaced repetition interval">
          {INTERVAL_OPTIONS.map((opt) => {
            const active = selectedInterval === opt.days;
            return (
              <button
                key={opt.label}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedInterval(opt.days)}
                className={`px-2 py-1 rounded-lg text-xs font-mono border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                  active
                    ? 'bg-selected text-foreground border-control underline underline-offset-4 font-semibold'
                    : 'bg-canvas text-foreground border-border-subtle hover:border-control'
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
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-surface hover:bg-surface-hover border border-border-subtle text-xs text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Keep editing</span>
          </button>

          <button
            type="button"
            onClick={() => onFinishAndSchedule(selectedInterval)}
            className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-brand-primary hover:bg-brand-primary-hover text-brand-primary-foreground font-semibold text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <span>Save &amp; finish</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
