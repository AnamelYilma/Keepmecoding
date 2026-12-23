'use client';

import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  HelpCircle,
  FileCode,
  ShieldCheck,
  Terminal,
  Compass,
} from 'lucide-react';
import { ChallengeTest, JudgeResult } from '@/lib/types/challenge';
import { FeedbackDrawer } from './FeedbackDrawer';

export type RightPaneTab = 'task' | 'cheatsheet' | 'feedback';

export interface TaskGuidePaneProps {
  task: string;
  tests: ChallengeTest[];
  language: string;
  challengeType?: string;
  activeTab?: RightPaneTab;
  onTabChange?: (tab: RightPaneTab) => void;
  judgeResult?: JudgeResult | null;
  isComparingExplanation?: boolean;
  onCompareExplanation?: (explanation: string) => void;
  onJumpToLine?: (line: number, filePath?: string) => void;
  onFinishAndSchedule?: (intervalDays: number | null) => void;
  onKeepEditing?: () => void;
}

export interface TaskSection {
  title: string;
  content: string;
}

export function parseTaskSections(rawTask: string): TaskSection[] {
  const normalized = rawTask.replace(/\r\n/g, '\n').trim();

  // Exclude known sub-item labels from becoming top-level sections
  const SUB_LABELS = new Set([
    'search', 'functions', 'function', 'edit', 'reference', 'input', 'expected',
    'description', 'current', 'expected', 'concept', 'syntax', 'framework',
    'tip 1', 'tip 2', 'tip 3', 'tip 4', 'test 1', 'test 2', 'test 3', 'test 4', 'test 5', 'test 6', 'test 7',
    'note', 'warning', 'important',
    'now', 'why', 'old way', 'its problem', 'the idea', 'how it works'
  ]);

  // Top-level sections regex:
  // 1) Markdown header: ## Title
  // 2) Standalone header on its own line followed by a blank line: TITLE\n\n
  // 3) Colon header on own line: Title:\n or Title: \n
  const headerRegex = /(?:^|\n)(?:#{1,4}\s*([^\n]+)|([A-Z][A-Z0-9 &/_()',:-]{2,65})(?=\n\n)|(?!\d+\.\s)([A-Za-z][A-Za-z0-9 &/_()',-]{2,55}):(?:\s*\n|\s+))/g;

  const matches: Array<{ title: string; index: number; length: number }> = [];
  let match: RegExpExecArray | null;

  while ((match = headerRegex.exec(normalized)) !== null) {
    const rawTitle = (match[1] || match[2] || match[3] || '').trim();
    if (SUB_LABELS.has(rawTitle.toLowerCase())) {
      continue;
    }
    matches.push({
      title: rawTitle,
      index: match.index,
      length: match[0].length,
    });
  }

  if (matches.length === 0) {
    return [];
  }

  const sections: TaskSection[] = [];
  for (let i = 0; i < matches.length; i++) {
    const current = matches[i];
    const start = current.index + current.length;
    const end = i + 1 < matches.length ? matches[i + 1].index : normalized.length;
    sections.push({
      title: current.title,
      content: normalized.slice(start, end).trim(),
    });
  }

  return sections;
}

export type TaskLine = { kind: 'text'; text: string } | { kind: 'code'; code: string };

// Lines indented 4+ spaces are example code (prompt layout rule); keep them together with indentation.
export function groupTaskLines(content: string): TaskLine[] {
  const out: TaskLine[] = [];
  for (const line of content.replace(/\r\n/g, '\n').split('\n')) {
    const prev = out[out.length - 1];
    if (!line.trim()) {
      // Keep blank lines inside example code (e.g. between a Python def and its calls).
      if (prev?.kind === 'code') prev.code += '\n';
      continue;
    }
    if (line.startsWith('    ')) {
      if (prev?.kind === 'code') prev.code += '\n' + line.slice(4);
      else out.push({ kind: 'code', code: line.slice(4) });
    } else {
      out.push({ kind: 'text', text: line });
    }
  }
  for (const item of out) if (item.kind === 'code') item.code = item.code.replace(/\n+$/, '');
  return out;
}

export function TaskCodeBlock({ code }: { code: string }) {
  return (
    <pre className="p-2 rounded-lg bg-canvas border border-border-subtle overflow-x-auto text-[12px] leading-relaxed font-mono text-foreground">
      <code>{code}</code>
    </pre>
  );
}

export interface SubBlock {
  label: string;
  text: string;
  search: string | null;
}

export function parseSubBlocks(content: string): SubBlock[] {
  const lines = content.replace(/\r\n/g, '\n').trim().split('\n');
  const blocks: SubBlock[] = [];
  let currentBlock: { label: string; lines: string[]; search: string | null } = {
    label: '',
    lines: [],
    search: null,
  };

  const LABEL_REGEX = /^(Concept|Syntax|Framework|Current|Expected|Edit|Reference|Tip\s*\d*|Test\s*\d*|Invariant|Note|Tip):\s*(.*)$/i;
  const BARE_LABEL_REGEX = /^(Concept|Syntax|Framework|Current|Expected|Edit|Reference|Tip\s*\d*|Test\s*\d*|Invariant|Note|Tip)$/i;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // Check for Search: "..."
    const searchMatch = trimmed.match(/\(?Search:\s*["']([^"']+)["']\)?/i);
    if (searchMatch) {
      if (currentBlock.lines.length > 0 || currentBlock.label) {
        currentBlock.search = searchMatch[1];
        blocks.push({
          label: currentBlock.label,
          text: currentBlock.lines.join(' '),
          search: currentBlock.search,
        });
        currentBlock = { label: '', lines: [], search: null };
      }
      continue;
    }

    const stripped = trimmed.replace(/^[-*•]\s*/, '');

    // Check for Label: text
    const labelMatch = stripped.match(LABEL_REGEX);
    if (labelMatch) {
      if (currentBlock.lines.length > 0 || currentBlock.label) {
        blocks.push({
          label: currentBlock.label,
          text: currentBlock.lines.join(' '),
          search: currentBlock.search,
        });
      }
      currentBlock = {
        label: labelMatch[1],
        lines: labelMatch[2] ? [labelMatch[2]] : [],
        search: null,
      };
      continue;
    }

    // Check for bare label on its own line
    const bareMatch = stripped.match(BARE_LABEL_REGEX);
    if (bareMatch) {
      if (currentBlock.lines.length > 0 || currentBlock.label) {
        blocks.push({
          label: currentBlock.label,
          text: currentBlock.lines.join(' '),
          search: currentBlock.search,
        });
      }
      currentBlock = {
        label: bareMatch[1],
        lines: [],
        search: null,
      };
      continue;
    }

    currentBlock.lines.push(stripped);
  }

  if (currentBlock.lines.length > 0 || currentBlock.label) {
    blocks.push({
      label: currentBlock.label,
      text: currentBlock.lines.join(' '),
      search: currentBlock.search,
    });
  }

  return blocks;
}

export function getSectionIcon(title: string) {
  const upper = title.toUpperCase();
  if (upper.includes('GOAL') || upper.includes('OBJECTIVE')) {
    return <Terminal className="w-3.5 h-3.5 text-brand-primary" aria-hidden="true" />;
  }
  if (upper.includes('STUCK') || upper.includes('LEARN') || upper.includes('KNOW') || upper.includes('PREREQUISITE')) {
    return <Compass className="w-3.5 h-3.5 text-status-warn" aria-hidden="true" />;
  }
  if (upper.includes('TIP') || upper.includes('WATCHOUT') || upper.includes('HINT')) {
    return <HelpCircle className="w-3.5 h-3.5 text-foreground" aria-hidden="true" />;
  }
  if (upper.includes('CURRENT') || upper.includes('EXPECTED') || upper.includes('BEHAVIOR')) {
    return <CheckCircle2 className="w-3.5 h-3.5 text-status-pass" aria-hidden="true" />;
  }
  if (upper.includes('WHERE') || upper.includes('TARGET') || upper.includes('FILE')) {
    return <FileCode className="w-3.5 h-3.5 text-brand-primary" aria-hidden="true" />;
  }
  if (
    upper.includes('EDGE') ||
    upper.includes('INVARIANT') ||
    upper.includes('SECURITY') ||
    upper.includes('FAILURE') ||
    upper.includes('CONSTRAINT')
  ) {
    return <ShieldCheck className="w-3.5 h-3.5 text-brand-primary" aria-hidden="true" />;
  }
  if (upper.includes('APPROACH') || upper.includes('STEP') || upper.includes('ACCEPTANCE')) {
    return <CheckCircle2 className="w-3.5 h-3.5 text-brand-primary" aria-hidden="true" />;
  }
  return <BookOpen className="w-3.5 h-3.5 text-brand-primary" aria-hidden="true" />;
}

export function formatInlineCode(text: string) {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={i} className="px-1 py-0.5 rounded bg-surface-elevated text-status-pass font-mono text-[12px] border border-border-subtle mx-0.5">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

/**
 * Highlights prefixes (Current, Expected, Edit, Reference, Concept, Syntax, Framework, Tip)
 * and turns (Search: "...") into an interactive, clickable 1-click Google search pill.
 */
export function formatBulletText(text: string) {
  // Extract (Search: "query") or Search: "query"
  const searchMatch = text.match(/\(?Search:\s*["']([^"']+)["']\)?/i);
  let contentText = text;
  let searchQuery: string | null = null;

  if (searchMatch) {
    searchQuery = searchMatch[1];
    contentText = (
      text.slice(0, searchMatch.index) +
      text.slice((searchMatch.index ?? 0) + searchMatch[0].length)
    ).trim();
  }

  const cleanText = contentText.replace(/^[-*•]\s*/, '');
  const prefixMatch = cleanText.match(/^(Current|Input|Now|Expected|Why|Old way|Its problem|The idea|How it works|Edit|Reference|Invariant|Note|Tip\s*\d*|Concept|Syntax|Framework):\s*(.*)$/i);

  if (prefixMatch) {
    const prefix = prefixMatch[1];
    const rest = prefixMatch[2];

    return (
      <div className="flex flex-col gap-1 w-full min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-2 min-w-0">
          <span className="text-sm font-medium text-secondary">
            {prefix}
          </span>
          <div className="text-foreground leading-relaxed flex-1 min-w-0 break-words">
            {formatInlineCode(rest)}
          </div>
        </div>
        {searchQuery && (
          <div className="pt-0.5 w-full min-w-0">
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`}
              target="_blank"
              rel="noopener noreferrer"
              title={`Search Google for "${searchQuery}"`}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-elevated hover:bg-surface-hover text-xs font-mono text-brand-primary border border-brand-primary hover:border-control transition-colors max-w-full overflow-hidden cursor-pointer"
            >
              <Compass className="w-3 h-3 text-brand-primary shrink-0" aria-hidden="true" />
              <span className="truncate">Search: &ldquo;{searchQuery}&rdquo;</span>
            </a>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1 w-full min-w-0">
      <div className="text-foreground leading-relaxed break-words min-w-0">
        {formatInlineCode(cleanText)}
      </div>
      {searchQuery && (
        <div className="pt-0.5 w-full min-w-0">
          <a
            href={`https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`}
            target="_blank"
            rel="noopener noreferrer"
            title={`Search Google for "${searchQuery}"`}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-elevated hover:bg-surface-hover text-xs font-mono text-brand-primary border border-brand-primary hover:border-control transition-colors max-w-full overflow-hidden cursor-pointer"
          >
            <Compass className="w-3 h-3 text-brand-primary shrink-0" aria-hidden="true" />
            <span className="truncate">Search: &ldquo;{searchQuery}&rdquo;</span>
          </a>
        </div>
      )}
    </div>
  );
}

/** Lessons and hints stay closed so the learner sees the task first. */
export function isHelpSection(title: string): boolean {
  return /^(LEARN FIRST|NEW IDEA|WORDS|HINTS?( \d+)?|IF STUCK.*|HOW TO APPROACH.*)$/i.test(title);
}

/** One entry per hint, so opening the first hint does not show the next one. */
export function splitHelpSection(section: TaskSection): TaskSection[] {
  if (!/^HINTS?$/i.test(section.title)) return [section];
  const hints = section.content.split(/\n(?=[-*•]\s)/).filter((hint) => hint.trim());
  return hints.map((hint, idx) => ({
    title: `Hint ${idx + 1}`,
    content: hint.replace(/^[-*•]\s*Hint\s*\d+\s*[:,.]?\s*/i, '- '),
  }));
}

function sentenceCase(title: string): string {
  return title === title.toUpperCase() ? title.charAt(0) + title.slice(1).toLowerCase() : title;
}

function TaskSectionBody({ content }: { content: string }) {
  const isNumberedList = /^\d+\.\s+/m.test(content);
  const isBulletList = /^[-*•]\s+/m.test(content);
  const subBlocks = parseSubBlocks(content);
  const hasStructuredSubBlocks = subBlocks.length > 1 || (subBlocks.length === 1 && (Boolean(subBlocks[0].label) || Boolean(subBlocks[0].search)));

  return isNumberedList ? (
    <div className="space-y-2 pl-0.5 min-w-0">
      {groupTaskLines(content).map((item, lIdx) => {
        if (item.kind === 'code') return <TaskCodeBlock key={lIdx} code={item.code} />;
        const line = item.text;
        const matchNum = line.match(/^(\d+)\.\s*(.*)$/);
        if (matchNum) {
          return (
            <div key={lIdx} className="flex items-start gap-2 text-foreground text-base lg:text-sm leading-relaxed min-w-0">
              <span className="font-mono text-brand-primary font-semibold text-xs select-none shrink-0 mt-0.5">
                {matchNum[1]}.
              </span>
              <div className="flex-1 min-w-0 break-words">{formatBulletText(matchNum[2])}</div>
            </div>
          );
        }
        return (
          <div key={lIdx} className="text-foreground text-base lg:text-sm pl-4 leading-relaxed min-w-0 break-words">
            {formatBulletText(line)}
          </div>
        );
      })}
    </div>
  ) : isBulletList ? (
    <div className="space-y-2 pl-0.5 min-w-0">
      {groupTaskLines(content).map((item, lIdx) => {
        if (item.kind === 'code') return <TaskCodeBlock key={lIdx} code={item.code} />;
        const line = item.text;
        const matchBullet = line.match(/^[-*•]\s*(.*)$/);
        if (matchBullet) {
          return (
            <div key={lIdx} className="flex items-start gap-2 text-foreground text-base lg:text-sm leading-relaxed min-w-0">
              <span className="text-brand-primary font-mono select-none shrink-0 mt-0.5">•</span>
              <div className="flex-1 min-w-0 break-words">{formatBulletText(matchBullet[1])}</div>
            </div>
          );
        }
        return (
          <div key={lIdx} className="text-foreground text-base lg:text-sm pl-3 leading-relaxed min-w-0 break-words">
            {formatBulletText(line)}
          </div>
        );
      })}
    </div>
  ) : hasStructuredSubBlocks ? (
    <div className="space-y-2 pt-0.5 min-w-0">
      {subBlocks.map((block, bIdx) => {

        return (
          <div key={bIdx} className="py-2 space-y-1 min-w-0">
            {block.label && (
              <div className="flex items-center">
                <span className="text-sm font-medium text-secondary">
                  {block.label}
                </span>
              </div>
            )}
            <div className="text-foreground text-base lg:text-sm leading-relaxed min-w-0 break-words">
              {formatInlineCode(block.text)}
            </div>
            {block.search && (
              <div className="pt-0.5 w-full min-w-0">
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(block.search)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`Search Google for "${block.search}"`}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-elevated hover:bg-surface-hover text-xs font-mono text-brand-primary border border-brand-primary hover:border-control transition-colors max-w-full overflow-hidden cursor-pointer"
                >
                  <Compass className="w-3 h-3 text-brand-primary shrink-0" aria-hidden="true" />
                  <span className="truncate">Search: &ldquo;{block.search}&rdquo;</span>
                </a>
              </div>
            )}
          </div>
        );
      })}
    </div>
  ) : (
    <div className="text-foreground text-base lg:text-sm leading-relaxed min-w-0 break-words">
      {formatBulletText(content)}
    </div>
  );
}

/**
 * Reusable Specification View that renders structured cards with Action Badge,
 * Goal, Current vs Expected, If Stuck guidance with search pills, and Tips.
 */
export function TaskSpecificationView({ task, challengeType }: { task: string; challengeType?: string }) {
  const rawSections = parseTaskSections(task);

  // Extract explicit ACTION section if present, or fall back to challengeType or "BUILD"
  const actionSection = rawSections.find((s) => s.title.toUpperCase() === 'ACTION');
  const actionWord = (
    actionSection?.content ||
    challengeType ||
    (task.toLowerCase().includes('fix') ? 'FIX BUG' : 'BUILD')
  ).trim().toUpperCase();

  // Filter out ACTION section from cards list since we feature it prominently at the top
  const structuredSections = rawSections.filter((s) => s.title.toUpperCase() !== 'ACTION');
  const openSections = structuredSections.filter((s) => !isHelpSection(s.title));
  const helpSections = structuredSections.filter((s) => isHelpSection(s.title)).flatMap(splitHelpSection);

  return (
    <div className="space-y-4 overflow-x-hidden min-w-0">
      <p className="text-sm text-secondary">Task type <strong className="text-foreground font-semibold">{actionWord.charAt(0) + actionWord.slice(1).toLowerCase()}</strong></p>

      {/* Task Description Sections */}
      <div className="space-y-3 min-w-0">
        {structuredSections.length > 0 ? (
          <div className="space-y-3 min-w-0">
            {openSections.map((sec, idx) => {
              return (
                <div
                  key={idx}
                  className="border-t border-border-subtle pt-4 space-y-2 text-foreground font-sans text-base lg:text-sm leading-relaxed overflow-hidden min-w-0 break-words"
                >
                  <h3 className="flex items-center gap-2 text-foreground font-semibold text-base">
                    {getSectionIcon(sec.title)}
                    <span>{sentenceCase(sec.title)}</span>
                  </h3>

                  <TaskSectionBody content={sec.content} />
                </div>
              );
            })}
            {helpSections.length > 0 && (
              // Keyed by task so an opened hint does not stay open on the next challenge.
              <div key={task} className="border-t border-border-subtle divide-y divide-border-subtle min-w-0">
                {helpSections.map((sec, idx) => (
                  <details key={idx} className="group min-w-0">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg text-base font-semibold text-foreground hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-primary [&::-webkit-details-marker]:hidden">
                      <ChevronRight className="w-4 h-4 shrink-0 text-secondary group-open:rotate-90" aria-hidden="true" />
                      <span>{sentenceCase(sec.title)}</span>
                    </summary>
                    <div className="pb-4 text-base lg:text-sm leading-relaxed min-w-0 break-words">
                      <TaskSectionBody content={sec.content} />
                    </div>
                  </details>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-surface border border-border-subtle text-foreground whitespace-pre-wrap font-sans text-base lg:text-sm leading-relaxed min-w-0 break-words">
            {task}
          </div>
        )}
      </div>
    </div>
  );
}

export function TaskGuidePane({
  task,
  tests,
  language,
  challengeType,
  activeTab: controlledTab,
  onTabChange,
  judgeResult = null,
  isComparingExplanation = false,
  onCompareExplanation,
  onJumpToLine,
  onFinishAndSchedule,
  onKeepEditing,
}: TaskGuidePaneProps) {
  const [internalTab, setInternalTab] = useState<RightPaneTab>('task');
  const [hintsOpen, setHintsOpen] = useState<boolean>(false);
  const activeTab = controlledTab ?? internalTab;
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    contentRef.current?.scrollTo(0, 0);
  }, [activeTab, judgeResult]);
  const setActiveTab = (tab: RightPaneTab) => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };

  return (
    <div className="flex flex-col h-full bg-surface border border-border-subtle rounded-xl overflow-hidden text-xs min-w-0">
      {/* Task navigation */}
      <div className="border-b border-border-subtle bg-canvas px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex w-full flex-wrap items-center gap-1" role="tablist" aria-label="Task guide view">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'task'}
            onClick={() => setActiveTab('task')}
            className={`inline-flex items-center gap-1 px-2 py-2 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
              activeTab === 'task'
                ? 'bg-selected text-foreground underline underline-offset-4'
                : 'text-secondary hover:text-foreground hover:bg-surface-hover'
            }`}
          >
            <span>Task</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cheatsheet'}
            onClick={() => setActiveTab('cheatsheet')}
            className={`inline-flex items-center gap-1 px-2 py-2 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
              activeTab === 'cheatsheet'
                ? 'bg-selected text-foreground underline underline-offset-4'
                : 'text-secondary hover:text-foreground hover:bg-surface-hover'
            }`}
          >
            <span>Cheat Sheet</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'feedback'}
            onClick={() => setActiveTab('feedback')}
            className={`inline-flex items-center gap-1 px-2 py-2 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
              activeTab === 'feedback'
                ? 'bg-selected text-foreground underline underline-offset-4'
                : 'text-secondary hover:text-foreground hover:bg-surface-hover'
            }`}
          >
            {judgeResult && (
              <span
                className={`w-2 h-2 rounded-lg ${
                  judgeResult.verdict === 'PASS'
                    ? 'bg-status-pass'
                    : judgeResult.verdict === 'PARTIAL'
                    ? 'bg-status-warn'
                    : 'bg-status-fail'
                }`}
                aria-hidden="true"
              />
            )}
            <span>Feedback</span>
          </button>
        </div>
      </div>

      {/* Pane Content */}
      <div ref={contentRef} className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-4 leading-relaxed min-w-0">
        {activeTab === 'feedback' ? (
          <FeedbackDrawer
            result={judgeResult}
            isComparing={isComparingExplanation}
            onCompareExplanation={(text) => onCompareExplanation?.(text)}
            onJumpToLine={(line) => onJumpToLine?.(line)}
            onFinishAndSchedule={(days) => onFinishAndSchedule?.(days)}
            onKeepEditing={() => onKeepEditing?.()}
          />
        ) : activeTab === 'task' ? (
          <>
            {/* Structured Task Specification View */}
            <TaskSpecificationView task={task} challengeType={challengeType} />

            {/* Test Specifications */}
            <div className="space-y-2 pt-1">
              <h2 className="flex items-center gap-1 text-foreground font-semibold text-xs font-mono">
                <CheckCircle2 className="w-3.5 h-3.5 text-brand-primary" aria-hidden="true" />
                <span>Acceptance Tests ({tests.length})</span>
              </h2>
              <div className="space-y-2">
                {tests.map((t, idx) => (
                  <div
                    key={idx}
                    className="py-3 border-t border-border-subtle space-y-2 min-w-0"
                  >
                    {t.description && (
                      <div className="font-sans text-base lg:text-sm font-medium text-foreground leading-snug break-words">
                        {t.description}
                      </div>
                    )}
                    {(t.input || t.expected) && (
                      <div className="space-y-1 min-w-0">
                        {t.input && (
                          <div className="space-y-1 min-w-0">
                            <div className="text-secondary font-sans text-xs font-medium ">
                              Input
                            </div>
                            <code className="block w-full min-w-0 font-mono text-xs text-foreground bg-canvas px-2 py-2 rounded-lg border border-border-subtle break-words whitespace-pre-wrap">
                              {t.input}
                            </code>
                          </div>
                        )}
                        {t.expected && (
                          <div className="space-y-1 min-w-0">
                            <div className="text-secondary font-sans text-xs font-medium ">
                              Expected
                            </div>
                            <code className="block w-full min-w-0 font-mono text-xs text-brand-primary bg-canvas px-2 py-2 rounded-lg border border-border-subtle break-words whitespace-pre-wrap">
                              {t.expected}
                            </code>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <div className="p-4 space-y-2">
              <h3 className="font-semibold text-foreground text-xs font-mono">
                Intuitive Engineering Principles
              </h3>
              <p className="text-secondary text-xs">
                Solve this challenge without AI autopilot. Read companion contracts and implement the missing logic using deliberate mental simulation.
              </p>
            </div>

            <div className="p-4 space-y-2 font-mono text-xs text-foreground">
              <div className="text-secondary text-xs ">Language Target</div>
              <div className="text-status-pass font-semibold">{language}</div>
              <div className="pt-2 text-secondary text-xs ">Test Suite</div>
              <div>{tests.length} assertions configured</div>
            </div>

            {/* Expandable Hints */}
            <div className="border-t border-border-subtle overflow-hidden">
              <button
                type="button"
                onClick={() => setHintsOpen(!hintsOpen)}
                className="w-full p-4 flex items-center justify-between text-left hover:bg-surface-hover transition-colors cursor-pointer"
                aria-expanded={hintsOpen}
              >
                <span className="font-mono text-xs font-semibold text-foreground ">
                  Need a hint?
                </span>
                {hintsOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                )}
              </button>
              {hintsOpen && (
                <div className="p-4 pt-0 text-xs text-secondary space-y-2 border-t border-border-subtle">
                  <p>1. Check the inputs of the failing tests.</p>
                  <p>2. Trace boundary values like zero, empty strings, or expired timestamps.</p>
                  <p>3. Look for inverted operators (e.g. &lt; instead of &gt;=).</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
