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
  report: LocalRunReport | null;
  isRunning: boolean;
  isOpen: boolean;
  onToggleOpen: () => void;
  onRunTests: (scratchExpr?: string) => void;
  onJumpToLine?: (line: number) => void;
}

export function ConsolePanel({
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
      className="mt-2 rounded-xl bg-[#0e1118] border border-white/12 overflow-hidden shrink-0 shadow-lg"
    >
      {/* Bar Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#090A0F] border-b border-white/10 text-xs">
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={isOpen}
          className="inline-flex items-center gap-2 text-zinc-200 hover:text-white font-mono text-[11px] font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] rounded px-1 py-0.5"
        >
          <Terminal className="w-3.5 h-3.5 text-[#88BDA4]" aria-hidden="true" />
          <span>Local Check &amp; Console</span>
          {isOpen ? (
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
          )}
        </button>

        <div className="flex items-center gap-2">
          {report && (
            <div className="flex items-center gap-2 font-mono text-[11px]">
              {report.mode === 'executed' ? (
                <span
                  className={`px-2 py-0.5 rounded-full border ${
                    failed > 0
                      ? 'text-rose-400 border-rose-500/30 bg-[#181016]'
                      : totalRunnable > 0 && passed === totalRunnable
                      ? 'text-emerald-400 border-emerald-500/30 bg-[#0d1814]'
                      : 'text-zinc-300 border-white/15 bg-[#11131A]'
                  }`}
                >
                  {passed}/{totalRunnable || report.tests.length} passed
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full border border-amber-500/30 text-amber-400 bg-[#18140d]">
                  Static Check
                </span>
              )}
              <span className="text-zinc-400 hidden sm:inline">{report.durationMs}ms</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => onRunTests()}
            disabled={isRunning}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#171b26] hover:bg-[#1f2534] border border-white/15 text-[11px] font-medium text-zinc-100 transition-colors cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
          >
            <Play className="w-3 h-3 text-[#88BDA4]" aria-hidden="true" />
            <span>{isRunning ? 'Running...' : 'Run'}</span>
          </button>

          {isOpen && (
            <button
              type="button"
              onClick={onToggleOpen}
              aria-label="Close console"
              className="p-1 rounded text-zinc-400 hover:text-zinc-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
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
            <div className="inline-flex items-center gap-1 p-0.5 rounded-full bg-[#090A0F] border border-white/10" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'tests'}
                onClick={() => setActiveTab('tests')}
                className={`px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] ${
                  activeTab === 'tests'
                    ? 'bg-[#88BDA4] text-[#090A0F] font-semibold'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Test Results ({report?.tests.length ?? 0})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'logs'}
                onClick={() => setActiveTab('logs')}
                className={`px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] ${
                  activeTab === 'logs'
                    ? 'bg-[#88BDA4] text-[#090A0F] font-semibold'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Logs &amp; Diagnostics ({(report?.logs.length ?? 0) + (report?.diagnostics.length ?? 0)})
              </button>
            </div>
          </div>

          {!report ? (
            <p className="text-zinc-400 font-mono text-[11px] py-2">
              Click Run to check your code locally and view test outputs or debug logs without calling the AI judge.
            </p>
          ) : activeTab === 'tests' ? (
            <div className="space-y-2">
              {report.diagnostics.filter((d) => d.severity === 'error').length > 0 && (
                <div className="p-2.5 rounded-lg bg-[#181016] border border-rose-500/30 space-y-1">
                  {report.diagnostics
                    .filter((d) => d.severity === 'error')
                    .map((diag, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onJumpToLine?.(diag.line)}
                        className="w-full text-left flex items-start gap-2 text-[11px] font-mono text-rose-300 hover:text-rose-200 cursor-pointer"
                      >
                        <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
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
                  className={`p-2.5 rounded-lg border space-y-1.5 ${
                    test.passed === true
                      ? 'bg-[#0b1310] border-emerald-500/30'
                      : test.passed === false
                      ? 'bg-[#160d11] border-rose-500/30'
                      : 'bg-[#090A0F] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {test.passed === true ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                      ) : test.passed === false ? (
                        <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 text-zinc-400 shrink-0" aria-hidden="true" />
                      )}
                      <span className="font-sans text-xs font-medium text-zinc-100 truncate">
                        {test.description}
                      </span>
                    </div>
                    <span
                      className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                        test.passed === true
                          ? 'text-emerald-400 border-emerald-500/30'
                          : test.passed === false
                          ? 'text-rose-400 border-rose-500/30'
                          : 'text-zinc-400 border-zinc-700'
                      }`}
                    >
                      {test.passed === true ? 'PASS' : test.passed === false ? 'FAIL' : 'CHECK'}
                    </span>
                  </div>

                  {test.input && (
                    <div className="font-mono text-[11px] text-zinc-300">
                      <span className="text-zinc-400">Input: </span>
                      <span>{test.input}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px]">
                    {test.expected && (
                      <div className="text-[#88BDA4]">
                        <span className="text-zinc-400">Expected: </span>
                        <span>{test.expected}</span>
                      </div>
                    )}
                    {test.actual !== undefined && (
                      <div className={test.passed ? 'text-emerald-400' : 'text-rose-400'}>
                        <span className="text-zinc-400">Actual: </span>
                        <span>{test.actual}</span>
                      </div>
                    )}
                  </div>

                  {test.error && (
                    <div className="font-mono text-[11px] text-rose-400">
                      Error: {test.error}
                    </div>
                  )}

                  {test.logs.length > 0 && (
                    <div className="pt-1 border-t border-white/5 space-y-0.5 font-mono text-[11px] text-zinc-300">
                      {test.logs.map((entry, lIdx) => (
                        <div key={lIdx}>[log] {entry.text}</div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2 font-mono text-[11px]">
              {report.diagnostics.map((diag, idx) => (
                <button
                  key={`diag-${idx}`}
                  type="button"
                  onClick={() => onJumpToLine?.(diag.line)}
                  className={`w-full text-left p-2 rounded-lg border flex items-start gap-2 cursor-pointer ${
                    diag.severity === 'error'
                      ? 'bg-[#160d11] border-rose-500/30 text-rose-300'
                      : 'bg-[#16130b] border-amber-500/30 text-amber-300'
                  }`}
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {diag.file}:{diag.line} - {diag.message}
                  </span>
                </button>
              ))}

              {report.logs.length === 0 && report.diagnostics.length === 0 ? (
                <p className="text-zinc-400 py-2">
                  No console.log output or warnings. Add console.log(...) in your code or run a quick expression below.
                </p>
              ) : (
                <div className="p-2.5 rounded-lg bg-[#090A0F] border border-white/10 space-y-1">
                  {report.logs.map((entry, idx) => (
                    <div
                      key={idx}
                      className={
                        entry.level === 'error'
                          ? 'text-rose-400'
                          : entry.level === 'warn'
                          ? 'text-amber-400'
                          : 'text-zinc-200'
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
              className="pt-2 border-t border-white/8 space-y-1.5"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={scratchExpr}
                  onChange={(e) => setScratchExpr(e.target.value)}
                  aria-label="Quick debug expression"
                  placeholder="Debug expression, e.g. console.log('test'); isTokenExpired(0, 100)"
                  className="flex-1 rounded-lg bg-[#090A0F] border border-white/12 px-2.5 py-1.5 text-[11px] font-mono text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
                />
                <button
                  type="submit"
                  disabled={isRunning || !scratchExpr.trim()}
                  className="px-3 py-1.5 rounded-lg bg-[#181d2a] hover:bg-[#22293a] border border-white/12 text-[11px] font-mono text-zinc-200 cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
                >
                  Eval
                </button>
              </div>
              {report?.scratchResult && (
                <div className="px-2.5 py-1.5 rounded-lg bg-[#090A0F] border border-white/8 font-mono text-[11px]">
                  <span className="text-zinc-400">&gt; {report.scratchResult.expression} =&gt; </span>
                  {report.scratchResult.error ? (
                    <span className="text-rose-400">{report.scratchResult.error}</span>
                  ) : (
                    <span className="text-emerald-400">{report.scratchResult.output}</span>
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
