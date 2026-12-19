'use client';

import { useMemo, useRef, useEffect } from 'react';
import CodeMirror, { ReactCodeMirrorRef, EditorView, EditorState } from '@uiw/react-codemirror';
import { Decoration } from '@codemirror/view';
import { RangeSetBuilder } from '@codemirror/state';
import { indentUnit } from '@codemirror/language';
import { oneDark } from '@codemirror/theme-one-dark';
import { Lock, FileCode, FileText } from 'lucide-react';
import { ChallengeFile, LineFeedbackItem } from '@/lib/types/challenge';
import { getFileExtension, getLanguageExtension } from '@/lib/editor/languages';
import { createLanguageIntelligence } from '@/lib/editor/languageIntelligence';

// Indent unit per file extension, matching the starter code style. Anything else uses 2 spaces.
const INDENT_BY_EXT: Record<string, string> = { py: '    ', rs: '    ', php: '    ', go: '\t' };

const goodLineDecoration = Decoration.line({
  attributes: {
    style: 'background-color: rgba(16, 185, 129, 0.14); border-left: 2px solid #34d399;',
  },
});

const issueLineDecoration = Decoration.line({
  attributes: {
    style: 'background-color: rgba(244, 63, 94, 0.14); border-left: 2px solid #fb7185;',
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
    return languageExtension
      ? [languageExtension, ...indent, ...intelligenceExtensions, ...highlightExtension]
      : [...indent, ...intelligenceExtensions, ...highlightExtension];
  }, [ext, languageExtension, intelligenceExtensions, highlightExtension]);

  const goodCount = activeFileFeedback.filter((f) => f.status === 'good').length;
  const issueCount = activeFileFeedback.filter((f) => f.status === 'issue').length;
  const HeaderIcon = file.isAnswerFile ? FileText : FileCode;

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-[#12151e] border border-white/12 rounded-xl overflow-hidden shadow-lg">
      {/* File Header Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#090A0F] border-b border-white/12 text-xs shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <HeaderIcon className="w-4 h-4 text-[#88BDA4] shrink-0" aria-hidden="true" />
          <span className="font-mono font-medium text-zinc-100 truncate">{file.path}</span>
          {isDirty && (
            <span className="text-[10px] px-2 py-0.5 rounded bg-[#241d13] text-amber-400 border border-amber-500/40 font-mono font-medium shrink-0" aria-label="Modified">
              Modified
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeFileFeedback.length > 0 && (
            <div className="hidden sm:flex items-center gap-1.5 font-mono text-[10px]">
              {goodCount > 0 && (
                <span className="px-2 py-0.5 rounded border border-emerald-500/35 text-emerald-400 bg-[#0b1511]">
                  {goodCount} good
                </span>
              )}
              {issueCount > 0 && (
                <span className="px-2 py-0.5 rounded border border-rose-500/35 text-rose-400 bg-[#160d11]">
                  {issueCount} issue
                </span>
              )}
            </div>
          )}

          {!file.isEditable ? (
            <span
              title="Read-only reference file. You can view and copy this code."
              aria-label="Read-only reference file"
              className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300 font-mono px-2 py-0.5 rounded bg-[#181d2a] border border-white/10"
            >
              <Lock className="w-3 h-3 text-zinc-400" aria-hidden="true" />
              <span>Read-only</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-200 font-mono px-2 py-0.5 rounded bg-[#181d2a] border border-white/10">
              <span className="w-1.5 h-1.5 rounded-full bg-[#88BDA4]" />
              <span>Editable</span>
            </span>
          )}
        </div>
      </div>

      {/* CodeMirror Workspace */}
      <div className="flex-1 overflow-auto font-mono text-[13px] bg-[#090A0F]">
        <CodeMirror
          key={file.path}
          ref={editorRef}
          value={file.content}
          height="100%"
          theme={oneDark}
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
    </div>
  );
}
