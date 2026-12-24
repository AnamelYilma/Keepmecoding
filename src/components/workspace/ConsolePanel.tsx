'use client';

import { useState } from 'react';
import {
  Terminal,
  Play,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import { LocalRunReport } from '@/lib/runner/local-runner';

interface ConsolePanelProps {
  engine: 'js' | 'go';
  report: LocalRunReport | null;
  isRunning: boolean;
  isOpen: boolean;
  onToggleOpen: () => void;
  onRunTests: (scratchExpr?: string) => void;
  onJumpToLine?: (line: number, filePath?: string) => void;
}

export function ConsolePanel({
  engine,
  report,
  isRunning,
  isOpen,
  onToggleOpen,
  onRunTests,
  onJumpToLine,
}: ConsolePanelProps) {
  const [activeTab, setActiveTab] = useState<'tests' | 'logs'>('tests');
  const [scratchExpr, setScratchExpr] = useState('');

  const passed = report?.passedCount ?? 0;
  const failed = report?.failedCount ?? 0;
  const totalRunnable = (report?.passedCount ?? 0) + (report?.failedCount ?? 0);

  return (
    <section
      aria-label="Test runner and debug console"
      className="mt-2 rounded-xl bg-surface border border-border-subtle overflow-hidden shrink-0 "
    >
      {/* Bar Header */}
      <div className="flex flex-wrap items-center justify-between gap-1 px-2 py-1 bg-canvas border-b border-border-subtle text-xs">
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={isOpen}
          className="inline-flex items-center gap-2 text-foreground hover:underline font-mono text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded px-1 py-0.5"
        >
          <Terminal className="w-3.5 h-3.5 text-brand-primary" aria-hidden="true" />
          <span>Console</span>
          {isOpen ? (
            <ChevronDown className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
          )}
        </button>

        <div className="flex items-center gap-2">
          {report && !isRunning && (
            <div className="flex items-center gap-2 font-mono text-xs">
              {report.mode === 'executed' ? (
                <span
                  className={`tabular-nums ${
                    failed > 0
                      ? 'text-status-fail'
                      : totalRunnable > 0 && passed === totalRunnable
                      ? 'text-status-pass'
                      : 'text-foreground'
                  }`}
                >
                  {passed}/{totalRunnable || report.tests.length} passed
                </span>
              ) : (
                <span className="text-status-warn">
                  Static Check
                </span>
              )}
              <span className="text-secondary hidden sm:inline">{report.durationMs}ms</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => onRunTests()}
            disabled={isRunning}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-surface hover:bg-surface-hover border border-border-subtle text-xs font-medium text-foreground transition-colors cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <Play className="w-3 h-3 text-brand-primary" aria-hidden="true" />
            <span>{isRunning ? 'Running...' : 'Run'}</span>
          </button>

          {isOpen && (
            <button
              type="button"
              onClick={onToggleOpen}
              aria-label="Close console"
              className="p-1 rounded text-secondary hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Expandable Body */}
      {isOpen && (
        <div className="p-3 space-y-3 max-h-64 overflow-y-auto text-xs">
          {/* Sub-tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap items-center gap-1 p-0.5 rounded-md bg-canvas border border-border-subtle" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'tests'}
                onClick={() => setActiveTab('tests')}
                className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                  activeTab === 'tests'
                    ? 'bg-selected text-foreground underline underline-offset-4'
                    : 'text-secondary hover:text-foreground'
                }`}
              >
                Test Results ({report?.tests.length ?? 0})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'logs'}
                onClick={() => setActiveTab('logs')}
                className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                  activeTab === 'logs'
                    ? 'bg-selected text-foreground underline underline-offset-4'
                    : 'text-secondary hover:text-foreground'
                }`}
              >
                Logs &amp; Diagnostics ({(report?.logs.length ?? 0) + (report?.diagnostics.length ?? 0)})
              </button>
            </div>
          </div>

          {isRunning ? (
            <p role="status" className="text-secondary">
              Running tests…
              {engine === 'go' && ' The first Go run downloads the Go compiler (about 20 MB), so it can take a minute. Later runs are fast.'}
            </p>
          ) : !report ? (
            <p className="text-secondary font-mono text-xs py-2">
              Click Run to check your code locally and view test outputs or debug logs without calling the AI judge.
            </p>
          ) : activeTab === 'tests' ? (
            <div className="space-y-2">
              {report.diagnostics.filter((d) => d.severity === 'error').length > 0 && (
                <div className="p-2 rounded-lg bg-surface border border-border-subtle space-y-1">
                  {report.diagnostics
                    .filter((d) => d.severity === 'error')
                    .map((diag, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onJumpToLine?.(diag.line, diag.file)}
                        className="w-full text-left flex items-start gap-2 text-xs font-mono text-status-fail hover:text-status-fail cursor-pointer"
                      >
                        <AlertCircle className="w-3.5 h-3.5 text-status-fail shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          {diag.file}:{diag.line} - {diag.message}
                        </span>
                      </button>
                    ))}
                </div>
              )}

              {report.tests.map((test) => (
                <div
                  key={test.index}
                  className="py-2 border-t border-border-subtle space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {test.passed === true ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-status-pass shrink-0" aria-hidden="true" />
                      ) : test.passed === false ? (
                        <XCircle className="w-3.5 h-3.5 text-status-fail shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 text-secondary shrink-0" aria-hidden="true" />
                      )}
                      <span className="font-sans text-xs font-medium text-foreground [overflow-wrap:anywhere]">
                        {test.description}
                      </span>
                    </div>
                    <span
                      className={`font-mono text-xs font-semibold shrink-0 ${
                        test.passed === true
                          ? 'text-status-pass'
                          : test.passed === false
                          ? 'text-status-fail'
                          : 'text-secondary'
                      }`}
                    >
                      {test.passed === true ? 'Pass' : test.passed === false ? 'Fail' : 'Check'}
                    </span>
                  </div>

                  {test.input && (
                    <div className="font-mono text-xs text-foreground">
                      <span className="text-secondary">Input: </span>
                      <span>{test.input}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs">
                    {test.expected && (
                      <div className="text-brand-primary">
                        <span className="text-secondary">Expected: </span>
                        <span>{test.expected}</span>
                      </div>
                    )}
                    {test.actual !== undefined && (
                      <div className={test.passed ? 'text-status-pass' : 'text-status-fail'}>
                        <span className="text-secondary">Actual: </span>
                        <span>{test.actual}</span>
                      </div>
                    )}
                  </div>

                  {test.error && (
                    <div className="font-mono text-xs text-status-fail">
                      Error: {test.error}
                    </div>
                  )}

                  {test.logs.length > 0 && (
                    <div className="pt-1 border-t border-border-subtle space-y-0.5 font-mono text-xs text-foreground">
                      {test.logs.map((entry, lIdx) => (
                        <div key={lIdx}>[log] {entry.text}</div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2 font-mono text-xs">
              {report.diagnostics.map((diag, idx) => (
                <button
                  key={`diag-${idx}`}
                  type="button"
                  onClick={() => onJumpToLine?.(diag.line, diag.file)}
                  className={`w-full text-left p-2 rounded-lg border flex items-start gap-2 cursor-pointer ${
                    diag.severity === 'error'
                      ? 'bg-surface border-border-subtle text-status-fail'
                      : 'bg-surface border-border-subtle text-status-warn'
                  }`}
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {diag.file}:{diag.line} - {diag.message}
                  </span>
                </button>
              ))}

              {report.logs.length === 0 && report.diagnostics.length === 0 ? (
                <p className="text-secondary py-2">
                  No printed output or warnings. Add {engine === 'go' ? 'fmt.Println(...)' : 'console.log(...)'} in your code or run a quick expression below.
                </p>
              ) : (
                <div className="p-2 rounded-lg bg-canvas border border-border-subtle space-y-1">
                  {report.logs.map((entry, idx) => (
                    <div
                      key={idx}
                      className={
                        entry.level === 'error'
                          ? 'text-status-fail'
                          : entry.level === 'warn'
                          ? 'text-status-warn'
                          : 'text-foreground'
                      }
                    >
                      [{entry.level}] {entry.text}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Scratch Debug Expression Bar for JS/TS */}
          {(!report || report.mode === 'executed') && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (scratchExpr.trim()) onRunTests(scratchExpr.trim());
              }}
              className="pt-2 border-t border-border-subtle space-y-1"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={scratchExpr}
                  onChange={(e) => setScratchExpr(e.target.value)}
                  aria-label="Quick debug expression"
                  placeholder={engine === 'go' ? 'Debug expression, e.g. IsTokenExpired(0, 100)' : "Debug expression, e.g. console.log('test'); isTokenExpired(0, 100)"}
                  className="flex-1 rounded-lg bg-canvas border border-control px-2 py-2 text-xs font-mono text-foreground placeholder:text-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                />
                <button
                  type="submit"
                  disabled={isRunning || !scratchExpr.trim()}
                  className="px-3 py-2 rounded-lg bg-surface-elevated hover:bg-surface-hover border border-border-subtle text-xs font-mono text-foreground cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  Eval
                </button>
              </div>
              {report?.scratchResult && (
                <div className="px-2 py-2 rounded-lg bg-canvas border border-border-subtle font-mono text-xs">
                  <span className="text-secondary">&gt; {report.scratchResult.expression} =&gt; </span>
                  {report.scratchResult.error ? (
                    <span className="text-status-fail">{report.scratchResult.error}</span>
                  ) : (
                    <span className="text-status-pass">{report.scratchResult.output}</span>
                  )}
                </div>
              )}
            </form>
          )}
        </div>
      )}
    </section>
  );
}
