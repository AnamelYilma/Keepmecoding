'use client';

import { useMemo, useRef, useEffect, useState, useSyncExternalStore } from 'react';
import CodeMirror, { ReactCodeMirrorRef, EditorView, EditorState } from '@uiw/react-codemirror';
import { Decoration } from '@codemirror/view';
import { RangeSetBuilder } from '@codemirror/state';
import { indentUnit, HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { color, oneDarkHighlightStyle, oneDarkTheme } from '@codemirror/theme-one-dark';
import { Lock, FileCode, FileText, WrapText } from 'lucide-react';
import { ChallengeFile, LineFeedbackItem } from '@/lib/types/challenge';
import { getFileExtension, getLanguageExtension } from '@/lib/editor/languages';
import { createLanguageIntelligence } from '@/lib/editor/languageIntelligence';

// Preserve One Dark's syntax rules and lift only the low-contrast foregrounds.
const syntaxColors = new Map([
  [color.stone, 'var(--text-secondary)'],
  [color.coral, 'var(--editor-name)'],
  [color.violet, 'var(--editor-keyword)'],
]);
const editorTheme = [
  oneDarkTheme,
  EditorView.theme({
    '&': { backgroundColor: 'var(--editor-background)' },
    '.cm-scroller': { fontFamily: 'var(--font-geist-mono), monospace !important' },
    '.cm-gutters, .cm-gutters .cm-gutterElement': { color: 'var(--text-secondary)' },
  }),
  syntaxHighlighting(HighlightStyle.define(oneDarkHighlightStyle.specs.map((spec) => {
    const replacement = 'color' in spec && syntaxColors.get(spec.color);
    return replacement ? { ...spec, color: replacement } : spec;
  }))),
];

const WRAP_STORAGE_KEY = 'editor-line-wrap';
const noopSubscribe = () => () => {};
const readSavedLineWrap = () => {
  try {
    return localStorage.getItem(WRAP_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

// Indent unit per file extension, matching the starter code style. Anything else uses 2 spaces.
const INDENT_BY_EXT: Record<string, string> = { py: '    ', rs: '    ', php: '    ', go: '\t' };

const goodLineDecoration = Decoration.line({
  attributes: {
    style: 'text-decoration: underline var(--status-pass);',
  },
});

const issueLineDecoration = Decoration.line({
  attributes: {
    style: 'text-decoration: underline wavy var(--status-fail);',
  },
});

export interface EditorLineJump {
  line: number;
  filePath?: string;
  seq: number;
}

interface CodeEditorProps {
  file: ChallengeFile;
  companionFiles?: ChallengeFile[];
  onChange: (newContent: string) => void;
  isDirty: boolean;
  targetLine?: number | null;
  targetJump?: EditorLineJump | null;
  lineFeedback?: LineFeedbackItem[];
  isPrimaryEditable?: boolean;
}

export function CodeEditor({
  file,
  companionFiles = [],
  onChange,
  isDirty,
  targetLine,
  targetJump,
  lineFeedback = [],
  isPrimaryEditable = false,
}: CodeEditorProps) {
  const editorRef = useRef<ReactCodeMirrorRef>(null);
  // Saved choice is read on the client only; the server renders wrap off.
  const savedLineWrap = useSyncExternalStore(noopSubscribe, readSavedLineWrap, () => false);
  const [lineWrapOverride, setLineWrapOverride] = useState<boolean | null>(null);
  const lineWrap = lineWrapOverride ?? savedLineWrap;

  const toggleLineWrap = () => {
    const next = !lineWrap;
    setLineWrapOverride(next);
    try {
      localStorage.setItem(WRAP_STORAGE_KEY, next ? '1' : '0');
    } catch {}
  };

  // Jump and scroll to line when targetJump or targetLine changes for the active file
  useEffect(() => {
    const requestedLine = targetJump?.line ?? targetLine;
    if (!requestedLine || !editorRef.current?.view) return;
    if (targetJump?.filePath && targetJump.filePath !== file.path) return;

    const view = editorRef.current.view;
    const doc = view.state.doc;
    const clampedLine = Math.min(Math.max(1, requestedLine), doc.lines);
    const line = doc.line(clampedLine);

    view.dispatch({
      selection: { anchor: line.from },
      scrollIntoView: true,
      effects: EditorView.scrollIntoView(line.from, { y: 'center' }),
    });
    if (file.isEditable) {
      view.focus();
    }
  }, [targetJump, targetLine, file.path, file.isEditable]);

  const ext = getFileExtension(file.path);

  const languageExtension = useMemo(() => getLanguageExtension(file.path), [file.path]);

  const intelligenceExtensions = useMemo(
    () => createLanguageIntelligence(file.path, companionFiles),
    [file.path, companionFiles]
  );

  const activeFileFeedback = useMemo(() => {
    return lineFeedback.filter((item) => {
      if (!item.file) return isPrimaryEditable;
      return item.file === file.path || file.path.endsWith(item.file) || item.file.endsWith(file.path);
    });
  }, [lineFeedback, file.path, isPrimaryEditable]);

  const highlightExtension = useMemo(() => {
    if (activeFileFeedback.length === 0) return [];
    const byLine = new Map<number, LineFeedbackItem>();
    for (const item of activeFileFeedback) {
      if (!byLine.has(item.line) || item.status === 'issue') {
        byLine.set(item.line, item);
      }
    }

    return [
      EditorView.decorations.compute(['doc'], (state) => {
        const builder = new RangeSetBuilder<Decoration>();
        const sortedLines = Array.from(byLine.keys()).sort((a, b) => a - b);
        for (const lineNum of sortedLines) {
          if (lineNum < 1 || lineNum > state.doc.lines) continue;
          const item = byLine.get(lineNum);
          if (!item) continue;
          const lineInfo = state.doc.line(lineNum);
          builder.add(
            lineInfo.from,
            lineInfo.from,
            item.status === 'good' ? goodLineDecoration : issueLineDecoration
          );
        }
        return builder.finish();
      }),
    ];
  }, [activeFileFeedback]);

  const extensions = useMemo(() => {
    const unit = INDENT_BY_EXT[ext] ?? '  ';
    const indent = [indentUnit.of(unit), EditorState.tabSize.of(unit === '\t' ? 4 : unit.length)];
    if (lineWrap) indent.push(EditorView.lineWrapping);
    return languageExtension
      ? [languageExtension, ...indent, ...intelligenceExtensions, ...highlightExtension]
      : [...indent, ...intelligenceExtensions, ...highlightExtension];
  }, [ext, languageExtension, intelligenceExtensions, highlightExtension, lineWrap]);

  const goodCount = activeFileFeedback.filter((f) => f.status === 'good').length;
  const issueCount = activeFileFeedback.filter((f) => f.status === 'issue').length;
  const HeaderIcon = file.isAnswerFile ? FileText : FileCode;

  return (
    <div className="group/editor flex flex-col flex-1 min-h-0 bg-surface border border-border-subtle rounded-xl overflow-hidden ">
      {/* File Header Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-canvas border-b border-border-subtle text-xs shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <HeaderIcon className="w-4 h-4 text-brand-primary shrink-0" aria-hidden="true" />
          <span className="font-mono font-medium text-foreground truncate">{file.path}</span>
          {isDirty && (
            <span className="text-xs text-status-warn shrink-0" aria-label="Modified">
              Modified
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeFileFeedback.length > 0 && (
            <div className="hidden sm:flex items-center gap-1 font-mono text-xs">
              {goodCount > 0 && (
                <span className="text-status-pass">
                  {goodCount} good
                </span>
              )}
              {issueCount > 0 && (
                <span className="text-status-fail">
                  {issueCount} issue
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={toggleLineWrap}
            aria-pressed={lineWrap}
            title={lineWrap ? 'Turn off line wrap' : 'Wrap long lines'}
            className={`inline-flex items-center gap-1 min-h-8 px-2 rounded-md font-mono text-xs border transition-colors ${
              lineWrap
                ? 'border-brand-primary text-brand-primary'
                : 'border-border-subtle text-secondary hover:text-foreground'
            }`}
          >
            <WrapText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Wrap</span>
          </button>

          {!file.isEditable ? (
            <span
              title="Read-only reference file. You can view and copy this code."
              aria-label="Read-only reference file"
              className="inline-flex items-center gap-1 text-xs text-foreground font-mono"
            >
              <Lock className="w-3 h-3 text-secondary" aria-hidden="true" />
              <span>Read-only</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-foreground font-mono">
              <span className="w-1.5 h-1.5 rounded-lg bg-brand-primary" />
              <span>Editable</span>
            </span>
          )}
        </div>
      </div>

      {/* CodeMirror Workspace */}
      <div className="flex-1 min-h-0 overflow-auto font-mono text-sm bg-canvas">
        <CodeMirror
          key={file.path}
          ref={editorRef}
          value={file.content}
          height="100%"
          theme={editorTheme}
          extensions={extensions}
          readOnly={!file.isEditable}
          editable={file.isEditable}
          onChange={(val) => {
            if (file.isEditable) {
              onChange(val);
            }
          }}
          basicSetup={{
            lineNumbers: true,
            highlightActiveLineGutter: true,
            highlightSpecialChars: true,
            history: true,
            foldGutter: true,
            drawSelection: true,
            dropCursor: true,
            allowMultipleSelections: true,
            indentOnInput: true,
            syntaxHighlighting: true,
            bracketMatching: true,
            closeBrackets: true,
            autocompletion: true,
            rectangularSelection: true,
            crosshairCursor: true,
            highlightActiveLine: true,
            highlightSelectionMatches: true,
            closeBracketsKeymap: true,
            defaultKeymap: true,
            searchKeymap: true,
            historyKeymap: true,
            foldKeymap: true,
            completionKeymap: true,
            lintKeymap: true,
          }}
          className="h-full"
        />
      </div>
      <p className="hidden group-focus-within/editor:block px-3 py-1 text-xs text-secondary">Press Esc then Tab to leave the editor</p>
    </div>
  );
}
