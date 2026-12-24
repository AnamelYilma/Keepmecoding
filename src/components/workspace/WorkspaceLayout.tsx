'use client';

import { useEffect, useRef, useState } from 'react';
import { FileCode, BookOpen, Layers, Loader2 } from 'lucide-react';
import { Challenge, ChallengeFile, JudgeResult } from '@/lib/types/challenge';
import { getRunEngine, LocalRunReport } from '@/lib/runner/local-runner';
import { WorkspaceHeader } from './WorkspaceHeader';
import { FileList } from './FileList';
import { SymbolOutline } from './SymbolOutline';
import { PlanNotesPane } from './PlanNotesPane';
import { CodeEditor, EditorLineJump } from './CodeEditor';
import { ConsolePanel } from './ConsolePanel';
import { TaskGuidePane, RightPaneTab } from './TaskGuidePane';
import { TASK_PANEL_MIN, TASK_PANEL_STORAGE_KEY, clampTaskPanelWidth, maxTaskPanelWidth } from './taskPanelWidth';
import {
  PLAN_PANEL_DEFAULT,
  PLAN_PANEL_MIN,
  PLAN_PANEL_STORAGE_KEY,
  clampPlanPanelHeight,
  maxPlanPanelHeight,
} from './planPanelHeight';

const KEY_STEP = 24;
const OUTLINE_OPEN_STORAGE_KEY = 'keepcoding.outlineOpen';

// The judge tries up to 2 models with a 15s timeout each, so the stage follows elapsed time.
function judgeStage(seconds: number) {
  if (seconds < 15) return 'Sending your code to the AI judge.';
  return 'Taking longer than usual. Trying a backup model (up to about 30 seconds).';
}

function JudgingStatus({ onCancel }: { onCancel?: () => void }) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="flex items-center gap-3 px-3 sm:px-4 py-0.5 sm:py-2 bg-canvas border-b border-border-subtle text-xs shrink-0">
      <Loader2 className="w-3.5 h-3.5 animate-spin text-secondary shrink-0" aria-hidden="true" />
      <p role="status" className="flex-1 min-w-0 text-foreground leading-snug">
        {judgeStage(seconds)}
      </p>
      <span className="font-mono tabular-nums text-secondary shrink-0">{seconds}s</span>
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center justify-center min-h-11 sm:min-h-8 px-4 rounded-lg text-xs font-medium text-foreground hover:underline bg-surface hover:bg-surface-hover border border-border-subtle transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
        >
          Cancel
        </button>
      )}
    </div>
  );
}

interface WorkspaceLayoutProps {
  challenge: Challenge;
  files: ChallengeFile[];
  activeFile: ChallengeFile;
  activeFilePath: string;
  onSelectFile: (path: string) => void;
  onUpdateFileContent: (path: string, newContent: string) => void;
  isFileDirty: (path: string) => boolean;
  isDirty: boolean;
  draftSaveFailed?: boolean;
  onResetFile: (path: string) => void;
  onResetAll: () => void;
  planNotes: string;
  onChangePlanNotes: (notes: string) => void;
  onInsertPlanAsComments: () => void;
  localReport: LocalRunReport | null;
  isRunningLocal: boolean;
  isConsoleOpen: boolean;
  onToggleConsole: () => void;
  onRunTests: (scratchExpr?: string) => void;
  isJudging: boolean;
  isComparingExplanation: boolean;
  judgeResult: JudgeResult | null;
  rightTab: RightPaneTab;
  onRightTabChange: (tab: RightPaneTab) => void;
  onSubmit: () => void;
  onGiveUp: () => void;
  onCompareExplanation: (explanation: string) => void;
  onFinishAndSchedule: (intervalDays: number | null) => void;
  onCancelJudge?: () => void;
  backLabel: string;
  onBack: () => void;
  onShare?: () => void;
}

export function WorkspaceLayout({
  challenge,
  files,
  activeFile,
  activeFilePath,
  onSelectFile,
  onUpdateFileContent,
  isFileDirty,
  isDirty,
  draftSaveFailed = false,
  onResetFile,
  onResetAll,
  planNotes,
  onChangePlanNotes,
  onInsertPlanAsComments,
  localReport,
  isRunningLocal,
  isConsoleOpen,
  onToggleConsole,
  onRunTests,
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
  onBack,
  onShare,
}: WorkspaceLayoutProps) {
  const [mobileTab, setMobileTab] = useState<'editor' | 'task' | 'files'>('editor');
  const [lastResult, setLastResult] = useState(judgeResult);
  // A hidden task pane would leave phone users in the editor after submission.
  if (lastResult !== judgeResult) {
    setLastResult(judgeResult);
    if (judgeResult && rightTab === 'feedback') setMobileTab('task');
  }

  const [targetJump, setTargetJump] = useState<EditorLineJump | null>(null);
  const jumpSeqRef = useRef(0);
  // null keeps the default grid proportions until the user resizes.
  const [taskWidth, setTaskWidth] = useState<number | null>(null);
  const [maxWidth, setMaxWidth] = useState(TASK_PANEL_MIN);
  const [defaultWidth, setDefaultWidth] = useState(TASK_PANEL_MIN);
  const [isResizing, setIsResizing] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(true);
  const [planHeight, setPlanHeight] = useState<number | null>(null);
  const [maxPlanHeight, setMaxPlanHeight] = useState(PLAN_PANEL_MIN);
  const [isPlanResizing, setIsPlanResizing] = useState(false);
  const [viewport, setViewport] = useState<{ height: number; top: number } | null>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const planWrapperRef = useRef<HTMLDivElement>(null);
  const planHandleRef = useRef<HTMLDivElement>(null);
  const planDragRef = useRef<{ startY: number; startHeight: number } | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const taskRef = useRef<HTMLElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);

  const runEngine = getRunEngine(challenge.metadata.editableLanguage || 'code', files);
  const primaryEditablePath = files.find((f) => f.isEditable && !f.isAnswerFile)?.path ?? files[0]?.path;

  const handleWidth = () => handleRef.current?.offsetWidth ?? 0;
  const clampWidth = (w: number) => clampTaskPanelWidth(w, rowRef.current?.clientWidth ?? 0, handleWidth());
  const planHandleHeight = () => planHandleRef.current?.offsetHeight ?? 0;
  const clampPlanHeight = (h: number) => {
    const asideHeight = sidebarRef.current?.clientHeight ?? 0;
    if (asideHeight <= 0) return Math.max(PLAN_PANEL_MIN, Math.round(h));
    return clampPlanPanelHeight(h, asideHeight, planHandleHeight());
  };

  const applyWidth = (w: number | null) => {
    const next = w === null ? null : clampWidth(w);
    setTaskWidth(next);
    try {
      if (next === null) localStorage.removeItem(TASK_PANEL_STORAGE_KEY);
      else localStorage.setItem(TASK_PANEL_STORAGE_KEY, String(next));
    } catch {
      // storage unavailable (private mode); width still applies for this session
    }
  };

  const applyPlanHeight = (h: number | null) => {
    const next = h === null ? null : clampPlanHeight(h);
    setPlanHeight(next);
    try {
      if (next === null) localStorage.removeItem(PLAN_PANEL_STORAGE_KEY);
      else localStorage.setItem(PLAN_PANEL_STORAGE_KEY, String(next));
    } catch {
      // storage unavailable (private mode); height still applies for this session
    }
  };

  const toggleOutline = () => {
    setOutlineOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(OUTLINE_OPEN_STORAGE_KEY, String(next));
      } catch {
        // storage unavailable
      }
      return next;
    });
  };

  // Read saved panel preferences after mount so server and client markup match.
  useEffect(() => {
    let cancelled = false;
    let stored: number | null = null;
    let storedPlan: number | null = null;
    let storedOutline: boolean | null = null;
    try {
      const raw = localStorage.getItem(TASK_PANEL_STORAGE_KEY);
      if (raw !== null && Number.isFinite(Number(raw))) stored = Number(raw);
      const rawPlan = localStorage.getItem(PLAN_PANEL_STORAGE_KEY);
      if (rawPlan !== null && Number.isFinite(Number(rawPlan))) storedPlan = Number(rawPlan);
      const rawOutline = localStorage.getItem(OUTLINE_OPEN_STORAGE_KEY);
      if (rawOutline === 'false') storedOutline = false;
    } catch {
      stored = null;
      storedPlan = null;
    }
    const sync = () => {
      const row = rowRef.current;
      if (row && row.clientWidth > 0) {
        const handle = handleRef.current?.offsetWidth ?? 0;
        setMaxWidth(maxTaskPanelWidth(row.clientWidth, handle));
        setDefaultWidth(clampTaskPanelWidth(row.clientWidth * 0.32, row.clientWidth, handle));
        setTaskWidth((w) => (w === null ? w : clampTaskPanelWidth(w, row.clientWidth, handle)));
      }
      const aside = sidebarRef.current;
      if (aside && aside.clientHeight > 0) {
        const pHandle = planHandleRef.current?.offsetHeight ?? 0;
        setMaxPlanHeight(maxPlanPanelHeight(aside.clientHeight, pHandle));
        setPlanHeight((h) => (h === null ? h : clampPlanPanelHeight(h, aside.clientHeight, pHandle)));
      }
    };
    queueMicrotask(() => {
      if (cancelled) return;
      if (storedOutline === false) setOutlineOpen(false);
      if (stored !== null) setTaskWidth(stored);
      if (storedPlan !== null) setPlanHeight(Math.max(PLAN_PANEL_MIN, Math.round(storedPlan)));
      sync();
    });
    window.addEventListener('resize', sync);
    return () => {
      cancelled = true;
      window.removeEventListener('resize', sync);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, []);

  // Re-sync plan height bounds when the mobile Files & Plan tab becomes visible.
  useEffect(() => {
    if (mobileTab !== 'files') return;
    const aside = sidebarRef.current;
    if (!aside || aside.clientHeight <= 0) return;
    const pHandle = planHandleRef.current?.offsetHeight ?? 0;
    setMaxPlanHeight(maxPlanPanelHeight(aside.clientHeight, pHandle));
    setPlanHeight((h) => (h === null ? h : clampPlanPanelHeight(h, aside.clientHeight, pHandle)));
  }, [mobileTab]);

  // Follow the visual viewport so the workspace ends above the on-screen keyboard; dvh alone does not shrink for it.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const sync = () => {
      if (vv.scale > 1.01) return;
      setViewport({ height: vv.height, top: vv.offsetTop });
    };
    sync();
    vv.addEventListener('resize', sync);
    vv.addEventListener('scroll', sync);
    return () => {
      vv.removeEventListener('resize', sync);
      vv.removeEventListener('scroll', sync);
    };
  }, []);

  const currentTaskWidth = () => taskWidth ?? taskRef.current?.getBoundingClientRect().width ?? TASK_PANEL_MIN;

  const onHandlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startWidth: currentTaskWidth() };
    setIsResizing(true);
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';
  };

  const onHandlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    setTaskWidth(clampWidth(drag.startWidth - (e.clientX - drag.startX)));
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    setIsResizing(false);
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
    applyWidth(currentTaskWidth());
  };

  const onHandleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, number> = { ArrowLeft: KEY_STEP, ArrowRight: -KEY_STEP };
    if (e.key in steps) applyWidth(currentTaskWidth() + steps[e.key]);
    else if (e.key === 'Home') applyWidth(TASK_PANEL_MIN);
    else if (e.key === 'End') applyWidth(Number.MAX_SAFE_INTEGER);
    else return;
    e.preventDefault();
  };

  const currentPlanHeight = () =>
    planHeight ?? planWrapperRef.current?.getBoundingClientRect().height ?? PLAN_PANEL_DEFAULT;

  const onPlanHandlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    planDragRef.current = { startY: e.clientY, startHeight: currentPlanHeight() };
    setIsPlanResizing(true);
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'row-resize';
  };

  const onPlanHandlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = planDragRef.current;
    if (!drag) return;
    setPlanHeight(clampPlanHeight(drag.startHeight - (e.clientY - drag.startY)));
  };

  const endPlanDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!planDragRef.current) return;
    planDragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    setIsPlanResizing(false);
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
    applyPlanHeight(currentPlanHeight());
  };

  const onPlanHandleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, number> = { ArrowUp: KEY_STEP, ArrowDown: -KEY_STEP };
    if (e.key in steps) applyPlanHeight(currentPlanHeight() + steps[e.key]);
    else if (e.key === 'Home') applyPlanHeight(PLAN_PANEL_MIN);
    else if (e.key === 'End') applyPlanHeight(Number.MAX_SAFE_INTEGER);
    else return;
    e.preventDefault();
  };

  const handleJumpToLine = (lineNumber: number, filePath?: string) => {
    if (filePath && filePath !== activeFilePath) {
      onSelectFile(filePath);
    }
    setMobileTab('editor');
    jumpSeqRef.current += 1;
    setTargetJump({
      line: lineNumber,
      filePath: filePath ?? activeFile.path,
      seq: jumpSeqRef.current,
    });
  };

  return (
    <div
      className="workspace fixed inset-x-0 top-0 flex flex-col h-dvh bg-canvas text-foreground overflow-hidden"
      style={viewport ? { height: viewport.height, top: viewport.top } : undefined}
    >
      {/* Top Header */}
      <WorkspaceHeader
        metadata={challenge.metadata}
        isDirty={isDirty}
        isJudging={isJudging}
        isRunningLocal={isRunningLocal}
        backLabel={backLabel}
        onBack={onBack}
        onResetAll={onResetAll}
        onRunTests={
          runEngine
            ? () => {
                setMobileTab('editor');
                onRunTests();
              }
            : undefined
        }
        onGiveUp={onGiveUp}
        onSubmit={onSubmit}
        onShare={onShare}
      />

      {isJudging && <JudgingStatus onCancel={onCancelJudge} />}
      {draftSaveFailed && (
        <p role="alert" className="px-3 sm:px-4 py-1.5 bg-canvas border-b border-border-subtle text-xs text-status-warn shrink-0">
          Browser storage is full or blocked. Your latest edits are not autosaved; copy or submit before closing this tab.
        </p>
      )}

      <p className="sm:hidden px-3 pt-1 text-center text-sm font-medium text-foreground [overflow-wrap:anywhere]">
        {challenge.metadata.title || challenge.metadata.type}
      </p>
      {/* Mobile Tab Switcher (below desktop) */}
      <div className="lg:hidden flex items-center justify-center px-2 py-1 bg-canvas border-b border-border-subtle shrink-0">
        <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-surface border border-border-subtle" role="tablist" aria-label="Mobile workspace view">
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'editor'}
            onClick={() => setMobileTab('editor')}
            className={`inline-flex items-center gap-1 px-2 min-h-11 rounded-lg text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
              mobileTab === 'editor'
                ? 'bg-selected text-foreground underline underline-offset-4'
                : 'text-secondary hover:text-foreground hover:bg-surface-hover'
            }`}
          >
            <FileCode size={13} aria-hidden="true" />
            <span>Code</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'task'}
            onClick={() => setMobileTab('task')}
            className={`inline-flex items-center gap-1 px-2 min-h-11 rounded-lg text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
              mobileTab === 'task'
                ? 'bg-selected text-foreground underline underline-offset-4'
                : 'text-secondary hover:text-foreground hover:bg-surface-hover'
            }`}
          >
            <BookOpen size={13} aria-hidden="true" />
            <span>{rightTab === 'feedback' ? 'Feedback' : 'Task & Tests'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'files'}
            onClick={() => setMobileTab('files')}
            className={`inline-flex items-center gap-1 px-2 min-h-11 rounded-lg text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
              mobileTab === 'files'
                ? 'bg-selected text-foreground underline underline-offset-4'
                : 'text-secondary hover:text-foreground hover:bg-surface-hover'
            }`}
          >
            <Layers size={13} aria-hidden="true" />
            <span>Files &amp; Plan</span>
          </button>
        </div>
      </div>

      {/* 3-Column Body Landmark */}
      <main aria-label="Hands-on coding workspace" className="flex-1 flex flex-col lg:grid lg:grid-cols-12 gap-2 sm:gap-3 p-2 sm:p-3 overflow-hidden min-h-0">
        {/* Left Column: 3 distinct cards (Files, Outline, Plan & Notes) */}
        <aside
          ref={sidebarRef}
          aria-label="Files, symbols, and plan pad"
          className={`${
            mobileTab === 'files' ? 'flex flex-1' : 'hidden'
          } lg:flex lg:col-span-3 xl:col-span-2 flex-col h-full overflow-hidden min-h-0`}
        >
          <div
            className={`${
              outlineOpen ? 'shrink max-h-[38%]' : 'flex-1'
            } flex flex-col min-h-0 bg-surface border border-border-subtle rounded-xl overflow-hidden mb-2`}
          >
            <FileList
              files={files}
              activeFilePath={activeFilePath}
              onSelectFile={(path) => {
                onSelectFile(path);
                setMobileTab('editor');
              }}
              isFileDirty={isFileDirty}
              onResetFile={onResetFile}
            />
          </div>
          <SymbolOutline
            content={activeFile.content}
            filePath={activeFile.path}
            isAnswerFile={activeFile.isAnswerFile}
            isOpen={outlineOpen}
            onToggleOpen={toggleOutline}
            onSelectSymbol={handleJumpToLine}
          />
          <div
            ref={planHandleRef}
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize plan and notes panel"
            aria-valuenow={planHeight ?? PLAN_PANEL_DEFAULT}
            aria-valuemin={PLAN_PANEL_MIN}
            aria-valuemax={maxPlanHeight}
            tabIndex={0}
            onPointerDown={onPlanHandlePointerDown}
            onPointerMove={onPlanHandlePointerMove}
            onPointerUp={endPlanDrag}
            onPointerCancel={endPlanDrag}
            onKeyDown={onPlanHandleKeyDown}
            onDoubleClick={() => applyPlanHeight(null)}
            title="Drag to resize plan panel. Double-click to reset."
            className="shrink-0 h-2.5 sm:h-3 cursor-row-resize touch-none flex items-center justify-center group rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <span
              aria-hidden="true"
              className={`w-10 h-0.5 rounded-lg transition-colors ${
                isPlanResizing ? 'bg-brand-primary' : 'bg-control group-hover:bg-secondary'
              }`}
            />
          </div>
          <div
            ref={planWrapperRef}
            style={planHeight === null ? undefined : { height: planHeight }}
            className={`${
              planHeight === null ? 'h-44 sm:h-48' : ''
            } flex flex-col shrink-0 min-h-0 ${isPlanResizing ? 'pointer-events-none' : ''}`}
          >
            <PlanNotesPane
              value={planNotes}
              onChange={onChangePlanNotes}
              onInsertAsComments={onInsertPlanAsComments}
              canInsertComments={activeFile.isEditable}
            />
          </div>
        </aside>

        {/* Center + Right Columns */}
        <div ref={rowRef} className="contents lg:flex lg:col-span-9 xl:col-span-10 min-w-0 min-h-0 h-full">
          <div
            className={`${
              mobileTab === 'editor' ? 'flex flex-1' : 'hidden'
            } lg:flex lg:flex-1 lg:min-w-0 flex-col h-full min-h-0 ${isResizing ? 'pointer-events-none' : ''}`}
          >
            <CodeEditor
              file={activeFile}
              companionFiles={files}
              onChange={(val) => onUpdateFileContent(activeFile.path, val)}
              isDirty={isFileDirty(activeFile.path)}
              targetJump={targetJump}
              lineFeedback={judgeResult?.lineFeedback}
              isPrimaryEditable={activeFile.path === primaryEditablePath}
            />
            {runEngine && (
              <ConsolePanel
                engine={runEngine}
                report={localReport}
                isRunning={isRunningLocal}
                isOpen={isConsoleOpen}
                onToggleOpen={onToggleConsole}
                onRunTests={onRunTests}
                onJumpToLine={handleJumpToLine}
              />
            )}
          </div>

          <div
            ref={handleRef}
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize task panel"
            aria-valuenow={taskWidth ?? defaultWidth}
            aria-valuemin={TASK_PANEL_MIN}
            aria-valuemax={maxWidth}
            tabIndex={0}
            onPointerDown={onHandlePointerDown}
            onPointerMove={onHandlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={onHandleKeyDown}
            onDoubleClick={() => applyWidth(null)}
            title="Drag to resize. Double-click to reset."
            className="hidden lg:flex w-2 sm:w-3 shrink-0 cursor-col-resize touch-none items-center justify-center group rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <span
              aria-hidden="true"
              className={`h-10 w-0.5 rounded-lg transition-colors ${
                isResizing ? 'bg-brand-primary' : 'bg-control group-hover:bg-secondary'
              }`}
            />
          </div>

          {/* Right Column: Task, Cheat Sheet, Feedback & Solutions */}
          <aside
            ref={taskRef}
            aria-label="Task specifications, acceptance tests, and feedback"
            style={taskWidth === null ? undefined : ({ '--task-w': `${taskWidth}px` } as React.CSSProperties)}
            className={`${
              mobileTab === 'task' ? 'flex flex-1' : 'hidden'
            } lg:flex lg:flex-none ${
              taskWidth === null ? 'lg:basis-[max(260px,32%)]' : 'lg:basis-(--task-w)'
            } min-w-0 flex-col h-full min-h-0`}
          >
            <TaskGuidePane
              task={challenge.task}
              tests={challenge.tests}
              language={challenge.metadata.editableLanguage || 'code'}
              challengeType={challenge.metadata.type}
              activeTab={rightTab}
              onTabChange={onRightTabChange}
              judgeResult={judgeResult}
              isComparingExplanation={isComparingExplanation}
              onCompareExplanation={onCompareExplanation}
              onJumpToLine={handleJumpToLine}
              onFinishAndSchedule={onFinishAndSchedule}
              onKeepEditing={() => setMobileTab('editor')}
            />
          </aside>
        </div>
      </main>
    </div>
  );
}
