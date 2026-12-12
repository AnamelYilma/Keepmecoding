'use client';

import { useEffect, useRef, useState } from 'react';
import { FileCode, BookOpen, Layers, Loader2 } from 'lucide-react';
import { Challenge, ChallengeFile } from '@/lib/types/challenge';
import { WorkspaceHeader } from './WorkspaceHeader';
import { FileList } from './FileList';
import { SymbolOutline } from './SymbolOutline';
import { CodeEditor } from './CodeEditor';
import { TaskGuidePane } from './TaskGuidePane';
import { TASK_PANEL_MIN, TASK_PANEL_STORAGE_KEY, clampTaskPanelWidth, maxTaskPanelWidth } from './taskPanelWidth';

const KEY_STEP = 24;

// The judge tries up to 3 models with a 25s timeout each, so the stage follows elapsed time.
function judgeStage(seconds: number) {
  if (seconds < 25) return 'Sending your code to the AI judge.';
  if (seconds < 50) return 'Taking longer than usual. Trying a backup model.';
  return 'Last attempt. This can take up to about 75 seconds.';
}

function JudgingStatus({ onCancel }: { onCancel?: () => void }) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="flex items-center gap-3 px-3 sm:px-4 py-0.5 sm:py-1.5 bg-[#090A0F] border-b border-white/8 text-xs shrink-0">
      <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-400 shrink-0" aria-hidden="true" />
      <p role="status" className="flex-1 min-w-0 text-zinc-300 leading-snug">
        {judgeStage(seconds)}
      </p>
      <span className="font-mono tabular-nums text-zinc-400 shrink-0">{seconds}s</span>
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center justify-center min-h-11 sm:min-h-8 px-3.5 rounded-full text-xs font-medium text-zinc-200 hover:text-white bg-[#11131A] hover:bg-[#171a24] border border-white/10 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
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
  onResetFile: (path: string) => void;
  onResetAll: () => void;
  isJudging: boolean;
  onSubmit: () => void;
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
  onResetFile,
  onResetAll,
  isJudging,
  onSubmit,
  onCancelJudge,
  backLabel,
  onBack,
  onShare,
}: WorkspaceLayoutProps) {
  const [mobileTab, setMobileTab] = useState<'editor' | 'task' | 'files'>('editor');
  const [targetLine, setTargetLine] = useState<number | null>(null);
  // null keeps the default grid proportions until the user resizes.
  const [taskWidth, setTaskWidth] = useState<number | null>(null);
  const [maxWidth, setMaxWidth] = useState(TASK_PANEL_MIN);
  const [defaultWidth, setDefaultWidth] = useState(TASK_PANEL_MIN);
  const [isResizing, setIsResizing] = useState(false);
  const [viewport, setViewport] = useState<{ height: number; top: number } | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const taskRef = useRef<HTMLElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);

  const handleWidth = () => handleRef.current?.offsetWidth ?? 0;
  const clampWidth = (w: number) => clampTaskPanelWidth(w, rowRef.current?.clientWidth ?? 0, handleWidth());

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

  // Read the saved width after mount so server and client markup match.
  useEffect(() => {
    let stored: number | null = null;
    try {
      const raw = localStorage.getItem(TASK_PANEL_STORAGE_KEY);
      if (raw !== null && Number.isFinite(Number(raw))) stored = Number(raw);
    } catch {
      stored = null;
    }
    const sync = () => {
      const row = rowRef.current;
      if (!row) return;
      const handle = handleRef.current?.offsetWidth ?? 0;
      setMaxWidth(maxTaskPanelWidth(row.clientWidth, handle));
      // Default 3-of-12 share, used for aria-valuenow before any resize.
      setDefaultWidth(Math.round(row.clientWidth * (window.innerWidth >= 1024 ? 0.3 : 1 / 3)));
      setTaskWidth((w) => (w === null ? w : clampTaskPanelWidth(w, row.clientWidth, handle)));
    };
    if (stored !== null && rowRef.current) {
      setTaskWidth(clampTaskPanelWidth(stored, rowRef.current.clientWidth, handleRef.current?.offsetWidth ?? 0));
    }
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  // Follow the visual viewport so the workspace ends above the on-screen keyboard; dvh alone does not shrink for it.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const sync = () => {
      if (vv.scale > 1.01) return; // pinch zoom: keep the last size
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
    // The handle sits left of the panel, so moving it left widens the panel.
    const steps: Record<string, number> = { ArrowLeft: KEY_STEP, ArrowRight: -KEY_STEP };
    if (e.key in steps) applyWidth(currentTaskWidth() + steps[e.key]);
    else if (e.key === 'Home') applyWidth(TASK_PANEL_MIN);
    else if (e.key === 'End') applyWidth(Number.MAX_SAFE_INTEGER);
    else return;
    e.preventDefault();
  };

  const handleSelectSymbol = (lineNumber: number) => {
    // Switch to editor tab on mobile if currently in files tab
    setMobileTab('editor');
    // Ensure state updates even if clicking the exact same line twice
    setTargetLine(null);
    requestAnimationFrame(() => {
      setTargetLine(lineNumber);
    });
  };

  return (
    <div
      className="fixed inset-x-0 top-0 flex flex-col h-dvh bg-[#090A0F] text-zinc-100 overflow-hidden"
      style={viewport ? { height: viewport.height, top: viewport.top } : undefined}
    >
      {/* Top Header */}
      <WorkspaceHeader
        metadata={challenge.metadata}
        isDirty={isDirty}
        isJudging={isJudging}
        backLabel={backLabel}
        onBack={onBack}
        onResetAll={onResetAll}
        onSubmit={onSubmit}
        onShare={onShare}
      />

      {isJudging && <JudgingStatus onCancel={onCancelJudge} />}

      {/* Mobile Tab Switcher (< md) */}
      <div className="md:hidden flex items-center justify-center px-2 py-1 bg-[#090A0F] border-b border-white/8 shrink-0">
        <div className="inline-flex items-center gap-1 p-0.5 rounded-full bg-[#11131A] border border-white/10" role="tablist" aria-label="Mobile workspace view">
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'editor'}
            onClick={() => setMobileTab('editor')}
            className={`inline-flex items-center gap-1.5 px-3.5 min-h-11 rounded-full text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] ${
              mobileTab === 'editor'
                ? 'bg-[#88BDA4] text-[#090A0F] shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/5'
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
            className={`inline-flex items-center gap-1.5 px-3.5 min-h-11 rounded-full text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] ${
              mobileTab === 'task'
                ? 'bg-[#88BDA4] text-[#090A0F] shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/5'
            }`}
          >
            <BookOpen size={13} aria-hidden="true" />
            <span>Task &amp; Tests</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'files'}
            onClick={() => setMobileTab('files')}
            className={`inline-flex items-center gap-1.5 px-3.5 min-h-11 rounded-full text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4] ${
              mobileTab === 'files'
                ? 'bg-[#88BDA4] text-[#090A0F] shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/5'
            }`}
          >
            <Layers size={13} aria-hidden="true" />
            <span>Files ({files.length})</span>
          </button>
        </div>
      </div>

      {/* 3-Column Body Landmark */}
      <main aria-label="Hands-on coding workspace" className="flex-1 flex flex-col md:grid md:grid-cols-12 gap-2 sm:gap-3 p-2 sm:p-3 overflow-hidden min-h-0">
        {/* Left Column: Explorer & Outline (2.5 of 12 columns) */}
        <aside
          aria-label="Files and symbols"
          className={`${
            mobileTab === 'files' ? 'flex flex-1' : 'hidden'
          } md:flex md:col-span-3 lg:col-span-2 flex-col h-full bg-[#12151e] border border-white/12 rounded-xl p-3 overflow-hidden shadow-lg min-h-0`}
        >
          <div className="shrink-0">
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
            onSelectSymbol={handleSelectSymbol}
          />
        </aside>

        {/* Center Column: Editor (6.5 of 12 columns) */}
        {/* Editor + task panel share one flex row on md+ so the handle can trade width between them */}
        <div ref={rowRef} className="contents md:flex md:col-span-9 lg:col-span-10 min-w-0 min-h-0 h-full">
        <div
          className={`${
            mobileTab === 'editor' ? 'flex flex-1' : 'hidden'
          } md:flex md:flex-1 md:min-w-0 flex-col h-full min-h-0 ${isResizing ? 'pointer-events-none' : ''}`}
        >
          <CodeEditor
            file={activeFile}
            companionFiles={files}
            onChange={(val) => onUpdateFileContent(activeFile.path, val)}
            isDirty={isFileDirty(activeFile.path)}
            targetLine={targetLine}
          />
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
          className="hidden md:flex w-2 sm:w-3 shrink-0 cursor-col-resize touch-none items-center justify-center group rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#88BDA4]"
        >
          <span
            aria-hidden="true"
            className={`h-10 w-0.5 rounded-full transition-colors ${
              isResizing ? 'bg-[#88BDA4]' : 'bg-white/15 group-hover:bg-white/35'
            }`}
          />
        </div>

        {/* Right Column: Task, Tests, Cheat Sheet (default 3 of 12 columns) */}
        <aside
          ref={taskRef}
          aria-label="Task specifications and acceptance tests"
          style={taskWidth === null ? undefined : ({ '--task-w': `${taskWidth}px` } as React.CSSProperties)}
          className={`${
            mobileTab === 'task' ? 'flex flex-1' : 'hidden'
          } md:flex md:flex-none ${
            taskWidth === null ? 'md:basis-1/3 lg:basis-[30%]' : 'md:basis-(--task-w)'
          } min-w-0 flex-col h-full min-h-0`}
        >
          <TaskGuidePane
            task={challenge.task}
            tests={challenge.tests}
            language={challenge.metadata.editableLanguage || 'code'}
          />
        </aside>
        </div>
      </main>
    </div>
  );
}
