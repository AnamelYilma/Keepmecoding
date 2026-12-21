'use client';

import { useState, useLayoutEffect, useRef } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowRight,
  RotateCcw,
  HelpCircle,
  Code2,
  BookOpen,
} from 'lucide-react';
import { JudgeResult } from '@/lib/types/challenge';

interface ResultModalProps {
  result: JudgeResult | null;
  isOpen: boolean;
  onTryAgain: () => void;
  onNextChallenge: () => void;
}

export function ResultModal({
  result,
  isOpen,
  onTryAgain,
  onNextChallenge,
}: ResultModalProps) {
  if (!isOpen || !result) return null;
  return <ResultContent result={result} onTryAgain={onTryAgain} onNextChallenge={onNextChallenge} />;
}

function ResultContent({ result, onTryAgain, onNextChallenge }: Omit<ResultModalProps, 'isOpen' | 'result'> & { result: JudgeResult }) {
  const [revealed, setRevealed] = useState<JudgeResult | null>(null);
  const showFix = revealed === result;
  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const isPass = result.verdict === 'PASS';
  const isPartial = result.verdict === 'PARTIAL';
  // Model tags set by api/judge/route.ts when it grades with the local word-match evaluator instead of the AI judge
  const approximateReason = result.model.startsWith('local-evaluator')
    ? 'The AI judge is not set up on this server.'
    : result.model.startsWith('deterministic-engine')
    ? 'The AI judge did not respond in time.'
    : null;

  return (
    <dialog ref={dialogRef} className="m-auto w-full max-w-2xl bg-transparent text-foreground backdrop:bg-canvas/80"
      onCancel={(event) => { event.preventDefault(); onTryAgain(); }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="result-dialog-title"
    >
      <div className="w-full max-w-2xl bg-surface border border-border-subtle rounded-2xl overflow-hidden flex flex-col max-h-[90dvh]"
      >
        {/* Header with 3-tier verdict */}
        <div className="p-6 border-b border-border-subtle bg-canvas flex items-center justify-between" aria-live="polite">
          <div className="flex items-center gap-4">
            {isPass ? (
              <div className="flex items-center text-status-pass shrink-0">
                <CheckCircle2 className="w-5 h-5 text-status-pass" aria-hidden="true" />
              </div>
            ) : isPartial ? (
              <div className="flex items-center text-status-warn shrink-0">
                <AlertCircle className="w-5 h-5 text-status-warn" aria-hidden="true" />
              </div>
            ) : (
              <div className="flex items-center text-status-fail shrink-0">
                <XCircle className="w-5 h-5 text-status-fail" aria-hidden="true" />
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <span
                  id="result-dialog-title"
                  className={`text-base font-semibold ${
                    isPass
                      ? 'text-status-pass'
                      : isPartial
                      ? 'text-status-warn'
                      : 'text-status-fail'
                  }`}
                >
                  {isPass ? 'Pass' : isPartial ? 'Partially correct' : 'Needs work'}
                </span>

              </div>
              <p className="text-xs text-foreground mt-1 font-medium leading-relaxed">
                {result.summary}
              </p>
            </div>
          </div>
        </div>

        {/* Scrollable details */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs leading-relaxed">
          {approximateReason && (
            <div role="note" className="p-4 rounded-xl border border-border-subtle bg-canvas flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-status-warn shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold text-status-warn">Approximate result</p>
                <p className="text-foreground leading-relaxed">
                  {approximateReason} This verdict comes from a simple local check that compares words in your code with the reference solution. It can miss a correct solution or accept a wrong one. Submit again later for a full review.
                </p>
              </div>
            </div>
          )}

          {result.mistakeType && result.mistakeType !== 'NONE' && (
            <p className="text-sm text-secondary">
              {result.mistakeType === 'SYNTAX'
                ? 'Check the syntax and types in your code.'
                : 'Compare your logic with the expected behavior.'}
            </p>
          )}

          {/* Breakdown */}
          <div className="space-y-2">
            <h3 className="font-semibold text-foreground text-xs font-mono">
              Evaluation details
            </h3>
            <div className="p-4 rounded-xl bg-canvas border border-border-subtle text-foreground font-mono text-xs whitespace-pre-wrap leading-relaxed">
              {result.breakdown}
            </div>
          </div>

          {/* What to Learn & Study (No Spoilers) */}
          {result.whatToLearn && (
            <div className="space-y-2">
              <div className="flex items-center gap-1 font-semibold text-foreground text-xs font-mono">
                <BookOpen className="w-3.5 h-3.5 text-brand-primary" aria-hidden="true" />
                <span>What to Learn to Solve This</span>
              </div>
              <div className="p-4 rounded-xl bg-canvas border border-border-subtle text-foreground leading-relaxed text-xs space-y-1">
                <div className="whitespace-pre-wrap">{result.whatToLearn}</div>
              </div>
            </div>
          )}

          {/* Intuition Advice */}
          {result.advice && (
            <div className="space-y-2">
              <div className="flex items-center gap-1 font-semibold text-foreground text-xs font-mono">
                <HelpCircle className="w-3.5 h-3.5 text-brand-primary" aria-hidden="true" />
                <span>Intuition Advice</span>
              </div>
              <div className="p-4 rounded-xl bg-canvas border border-border-subtle text-foreground leading-relaxed text-xs">
                {result.advice}
              </div>
            </div>
          )}

          {isPass && result.authorLearning && (
            <div className="space-y-3">
              {result.authorLearning.explanation && (
                <section className="space-y-2">
                  <h3 className="font-semibold text-foreground text-xs font-mono">Author explanation</h3>
                  <div className="rounded-xl border border-border-subtle bg-canvas p-4 text-xs leading-relaxed text-foreground whitespace-pre-wrap">{result.authorLearning.explanation}</div>
                </section>
              )}
              {result.authorLearning.referenceSolution && (
                <section className="space-y-2">
                  <h3 className="font-semibold text-foreground text-xs font-mono">Reference solution</h3>
                  <pre className="rounded-xl border border-border-subtle bg-canvas p-4 font-mono text-xs leading-relaxed text-foreground whitespace-pre-wrap overflow-x-auto">{result.authorLearning.referenceSolution}</pre>
                </section>
              )}
              {result.authorLearning.sources.length > 0 && (
                <section className="space-y-2">
                  <h3 className="font-semibold text-foreground text-xs font-mono">Sources</h3>
                  <ul className="space-y-1">{result.authorLearning.sources.map((source) => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer" className="text-brand-primary underline underline-offset-2">{source.label}</a></li>)}</ul>
                </section>
              )}
            </div>
          )}

          {/* Reference Solution Protected by Spoiler Guard */}
          {result.fix && (
            <div className="space-y-2 pt-2 border-t border-border-subtle">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 font-semibold text-secondary text-xs font-mono">
                  <Code2 className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                  <span>Reference Solution (Spoiler Guard)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setRevealed(showFix ? null : result)}
                  className="text-xs font-mono text-brand-primary hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand-primary rounded px-1 py-0.5"
                >
                  {showFix ? 'Hide Solution' : 'Reveal Solution'}
                </button>
              </div>
              {showFix ? (
                <pre className="p-4 rounded-xl bg-canvas border border-border-subtle text-foreground font-mono text-xs overflow-x-auto whitespace-pre-wrap leading-relaxed">
                  {result.fix}
                </pre>
              ) : (
                <p className="text-xs text-secondary italic">
                  Solution is hidden so you can study the hints and retry without spoilers. Click reveal if you want to inspect reference code.
                </p>
              )}
            </div>
          )}

          {/* Evaluator note */}
          <div className="pt-2 text-xs text-secondary font-mono">
            Evaluator: {result.model}
          </div>
        </div>

        {/* Actions Footer */}
        <div className="p-4 sm:p-5 border-t border-border-subtle bg-canvas flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onTryAgain}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-surface hover:bg-surface-hover text-foreground border border-border-subtle text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Review code</span>
          </button>

          <button
            type="button"
            onClick={onNextChallenge}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-brand-primary hover:bg-brand-primary-hover text-brand-primary-foreground font-semibold text-xs cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <span>{isPass ? 'Save and Continue' : 'Finish Challenge'}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </dialog>
  );
}
