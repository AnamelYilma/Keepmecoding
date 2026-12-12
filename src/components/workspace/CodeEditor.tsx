'use client';

import { useMemo, useRef, useEffect } from 'react';
import CodeMirror, { ReactCodeMirrorRef, EditorView, EditorState } from '@uiw/react-codemirror';
import { indentUnit } from '@codemirror/language';
import { oneDark } from '@codemirror/theme-one-dark';
import { Lock, FileCode } from 'lucide-react';
import { ChallengeFile } from '@/lib/types/challenge';
import { getFileExtension, getLanguageExtension } from '@/lib/editor/languages';
import { createLanguageIntelligence } from '@/lib/editor/languageIntelligence';

// Indent unit per file extension, matching the starter code style. Anything else uses 2 spaces.
const INDENT_BY_EXT: Record<string, string> = { py: '    ', rs: '    ', php: '    ', go: '\t' };

interface CodeEditorProps {
  file: ChallengeFile;
  companionFiles?: ChallengeFile[];
  onChange: (newContent: string) => void;
  isDirty: boolean;
  targetLine?: number | null;
}

export function CodeEditor({ file, companionFiles = [], onChange, isDirty, targetLine }: CodeEditorProps) {
  const editorRef = useRef<ReactCodeMirrorRef>(null);

  // Jump and scroll to line when targetLine changes
  useEffect(() => {
    if (!targetLine || !editorRef.current?.view) return;

    const view = editorRef.current.view;
    const doc = view.state.doc;
    const clampedLine = Math.min(Math.max(1, targetLine), doc.lines);
    const line = doc.line(clampedLine);

    view.dispatch({
      selection: { anchor: line.from },
      scrollIntoView: true,
      effects: EditorView.scrollIntoView(line.from, { y: 'center' }),
    });
    view.focus();
  }, [targetLine]);
  const ext = getFileExtension(file.path);

  const languageExtension = useMemo(() => getLanguageExtension(file.path), [file.path]);

  const intelligenceExtensions = useMemo(
    () => createLanguageIntelligence(file.path, companionFiles),
    [file.path, companionFiles]
  );

  const extensions = useMemo(() => {
    const unit = INDENT_BY_EXT[ext] ?? '  ';
    const indent = [indentUnit.of(unit), EditorState.tabSize.of(unit === '\t' ? 4 : unit.length)];
    return languageExtension
      ? [languageExtension, ...indent, ...intelligenceExtensions]
      : [...indent, ...intelligenceExtensions];
  }, [ext, languageExtension, intelligenceExtensions]);

  return (
    <div className="flex flex-col h-full bg-[#12151e] border border-white/12 rounded-xl overflow-hidden shadow-lg">
      {/* File Header Bar */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-[#090A0F] border-b border-white/12 text-xs">
        <div className="flex items-center gap-2.5">
          <FileCode className="w-4 h-4 text-[#88BDA4]" aria-hidden="true" />
          <span className="font-mono font-medium text-zinc-100">{file.path}</span>
          {isDirty && (
            <span className="text-[10px] px-2 py-0.5 rounded bg-[#241d13] text-amber-400 border border-amber-500/40 font-mono font-medium" aria-label="Modified">
              Modified
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!file.isEditable ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 font-mono px-2 py-0.5 rounded bg-[#181d2a] border border-white/10">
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

      {/* Readonly Alert Banner if locked */}
      {!file.isEditable && (
        <div className="px-4 py-2 bg-[#090A0F] border-b border-white/8 flex items-center gap-2 text-xs text-zinc-400" role="status">
          <Lock className="w-3.5 h-3.5 text-zinc-400 shrink-0" aria-hidden="true" />
          <span>This file is read-only reference context and cannot be edited.</span>
        </div>
      )}

      {/* CodeMirror Workspace */}
      <div className="flex-1 overflow-auto font-mono text-[13px] bg-[#090A0F]">
        <CodeMirror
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
