'use client';

import { useCallback, useMemo, useRef, useEffect, useState, useSyncExternalStore } from 'react';
import CodeMirror, { ReactCodeMirrorRef, EditorView, EditorState, type BasicSetupOptions } from '@uiw/react-codemirror';
import { Decoration } from '@codemirror/view';
import { RangeSetBuilder, type Extension } from '@codemirror/state';
import { indentUnit, HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { color, oneDarkHighlightStyle, oneDarkTheme } from '@codemirror/theme-one-dark';
import { Lock, FileCode, FileText, WrapText } from 'lucide-react';
import { ChallengeFile, LineFeedbackItem } from '@/lib/types/challenge';
import { getFileExtension, getLanguageExtension, isScriptLanguage, languageForPath } from '@/lib/editor/languages';
import { goGuidance } from '@/lib/editor/go';
import { startGo } from '@/lib/editor/go-worker';
import { createLanguageIntelligence } from '@/lib/editor/languageIntelligence';
import { guideBase } from '@/lib/editor/tooltip';
import { EditorErrorBoundary } from '@/components/workspace/EditorErrorBoundary';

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

// Module-level so @uiw/react-codemirror does not reconfigure the editor on every render.
const SETUP_BASE: BasicSetupOptions = {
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
};
const SETUP_EDITABLE: BasicSetupOptions = { ...SETUP_BASE, autocompletion: true };
// Read-only files keep highlighting and hover but get no completion.
const SETUP_READONLY: BasicSetupOptions = { ...SETUP_BASE, autocompletion: false };

const NO_EXTENSIONS: Extension = [];

/** The other files that Run builds together with this one. Answer files stay out, so hints never reveal the solution. */
function createGoFiles() {
  let sources: Record<string, string> = {};
  return {
    get: () => sources,
    set(files: ChallengeFile[], path: string) {
      sources = Object.fromEntries(
        files
          .filter((f) => f.path !== path && f.path.endsWith('.go') && !f.path.endsWith('_test.go') && !f.isAnswerFile)
          .map((f) => [f.path, f.content])
      );
    },
  };
}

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
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  // Saved choice is read on the client only; the server renders wrap off.
  const savedLineWrap = useSyncExternalStore(noopSubscribe, readSavedLineWrap, () => false);
  const [lineWrapOverride, setLineWrapOverride] = useState<boolean | null>(null);
  const lineWrap = lineWrapOverride ?? savedLineWrap;

  const toggleLineWrap = () => {
    const next = !lineWrap;
    setLineWrapOverride(next);
    try {
      localStorage.setItem(WRAP_STORAGE_KEY, next ? '1' : '0');
    } catch {
      // Storage unavailable (private mode); wrap toggle still works for this session.
    }
  };

  const lang = languageForPath(file.path);
  const isScript = isScriptLanguage(lang);

  // TypeScript worker extensions load lazily, only once a TS/JS file is open.
  const [tsGuide, setTsGuide] = useState<{ path: string; ext: Extension } | null>(null);
  const [tsGuideFailed, setTsGuideFailed] = useState(false);
  useEffect(() => {
    if (!isScript) return;
    let active = true;
    import('@/lib/editor/typescript').then(async ({ getTsWorker, typescriptGuidance }) => {
      const worker = await getTsWorker();
      if (active) {
        setTsGuideFailed(false);
        setTsGuide({ path: file.path, ext: typescriptGuidance(worker, file.path, file.isEditable) });
      }
    }).catch((err) => {
      console.warn('TypeScript guidance unavailable', err);
      if (active) setTsGuideFailed(true);
    });
    return () => {
      active = false;
    };
  }, [isScript, file.path, file.isEditable]);

  // Mirror the other script files into the worker so imports between challenge files resolve.
  const syncedRef = useRef(new Map<string, string>());
  useEffect(() => {
    if (!tsGuide || !companionFiles) return;
    import('@/lib/editor/typescript').then(async ({ getTsWorker, vfsPath }) => {
      const worker = await getTsWorker();
      for (const f of companionFiles) {
        if (f.path === file.path || !isScriptLanguage(languageForPath(f.path))) continue;
        if (syncedRef.current.get(f.path) === f.content) continue;
        syncedRef.current.set(f.path, f.content);
        worker.updateFile({ path: vfsPath(f.path), code: f.content });
      }
    }).catch((err) => {
      console.warn('Could not sync companion files to TypeScript worker', err);
    });
  }, [tsGuide, companionFiles, file.path]);

  // The Go helper downloads in the background once a Go file is open. Typing works with a simpler list until then.
  const isGo = lang === 'go';
  const [goState, setGoState] = useState<'loading' | 'ready' | 'failed'>('loading');
  useEffect(() => {
    if (!isGo) return;
    let active = true;
    startGo().then(
      () => active && setGoState('ready'),
      (err) => {
        console.warn('Go guidance unavailable', err);
        if (active) setGoState('failed');
      }
    );
    return () => {
      active = false;
    };
  }, [isGo]);

  // Kept outside React state: files change on every key press, and new extensions would close the suggestion list.
  const [goFiles] = useState(createGoFiles);
  useEffect(() => {
    if (isGo) goFiles.set(companionFiles, file.path);
  }, [isGo, goFiles, companionFiles, file.path]);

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

  const goExtension = useMemo(
    () => (isGo ? goGuidance(file.path, file.isEditable, goState === 'ready', goFiles.get) : null),
    [isGo, goFiles, file.path, file.isEditable, goState]
  );
  const otherExtensions = useMemo(
    () => (isGo ? null : createLanguageIntelligence(file.path, companionFiles)),
    [isGo, file.path, companionFiles]
  );
  const intelligenceExtensions = goExtension ?? otherExtensions ?? NO_EXTENSIONS;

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
    const ts = tsGuide && tsGuide.path === file.path ? tsGuide.ext : [];
    return [
      guideBase(),
      ...(languageExtension ? [languageExtension] : []),
      ...indent,
      intelligenceExtensions,
      ...highlightExtension,
      ts,
    ];
  }, [ext, languageExtension, intelligenceExtensions, highlightExtension, lineWrap, tsGuide, file.path]);

  // Stable identity: a new onChange makes @uiw/react-codemirror reconfigure the whole editor.
  const editable = file.isEditable;
  const handleChange = useCallback(
    (val: string) => {
      if (editable) onChangeRef.current(val);
    },
    [editable]
  );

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

          {((isScript && tsGuideFailed) || (isGo && goState === 'failed')) && (
            <span
              title={`Live ${isGo ? 'Go' : 'TypeScript'} checks could not load. You can still edit, run tests, and submit your code.`}
              aria-live="polite"
              className="hidden sm:inline-flex items-center text-xs text-status-warn font-mono"
            >
              {isGo ? 'Go' : 'TS'} checks off
            </span>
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
        <EditorErrorBoundary resetKey={file.path}>
          <CodeMirror
            key={file.path}
            ref={editorRef}
            value={file.content}
            height="100%"
            theme={editorTheme}
            extensions={extensions}
            readOnly={!file.isEditable}
            editable={file.isEditable}
            onChange={handleChange}
            basicSetup={file.isEditable ? SETUP_EDITABLE : SETUP_READONLY}
            className="h-full"
          />
        </EditorErrorBoundary>
      </div>
      <p className="hidden group-focus-within/editor:block px-3 py-1 text-xs text-secondary">Press Esc then Tab to leave the editor</p>
    </div>
  );
}
