import { EditorState, hoverTooltip, type Extension } from '@uiw/react-codemirror';
import type { Completion, CompletionContext, CompletionResult } from '@codemirror/autocomplete';
import type { ChallengeFile } from '@/lib/types/challenge';
import { detectEditorLanguageKey, type EditorLanguageKey } from './languages';
import type { StdlibEntry } from './completions/types';
import { JS_TS_STDLIB } from './completions/javascript';
import { PYTHON_STDLIB } from './completions/python';
import { GO_STDLIB } from './completions/golang';
import { RUST_STDLIB } from './completions/rust';
import { PHP_STDLIB } from './completions/php';
import { extractCrossFileSymbols } from './crossFileSymbols';
import { createLezerLinterExtension } from './syntaxLinter';

/** Returns the curated standard-library entries for a normalized editor language key. */
export function getStdlibForLanguage(langKey: EditorLanguageKey | null): StdlibEntry[] {
  switch (langKey) {
    case 'ts':
    case 'js':
      return JS_TS_STDLIB;
    case 'python':
      return PYTHON_STDLIB;
    case 'go':
      return GO_STDLIB;
    case 'rust':
      return RUST_STDLIB;
    case 'php':
      return PHP_STDLIB;
    default:
      return [];
  }
}

export interface ResolvedCompletion {
  fromOffset: number;
  entries: StdlibEntry[];
}

/**
 * Resolves stdlib member completions and cross-file symbols from text immediately before the cursor.
 * Returns null if the cursor is not in a member-access or identifier position.
 */
export function resolveCompletionsForContext(
  langKey: EditorLanguageKey | null,
  beforeCursor: string,
  companionSymbols: StdlibEntry[],
  explicit = false
): ResolvedCompletion | null {
  const stdlib = getStdlibForLanguage(langKey);
  if (stdlib.length === 0 && companionSymbols.length === 0) return null;

  // 1. Member access: e.g. strings.Sp, Array.fr, Vec::ne, $dt->ge, items.ma
  const memberMatch = beforeCursor.match(/([A-Za-z_$][A-Za-z0-9_$]*)(?:\.|::|->)([A-Za-z0-9_]*)$/);
  if (memberMatch) {
    const owner = memberMatch[1];
    const memberPrefix = memberMatch[2];
    const fromOffset = beforeCursor.length - memberPrefix.length;

    const ownerMatches = stdlib.filter((item) => item.owner === owner);
    if (ownerMatches.length > 0) {
      return { fromOffset, entries: ownerMatches };
    }

    const instanceMatches = stdlib.filter((item) => item.owner === 'instance');
    if (instanceMatches.length > 0) {
      return { fromOffset, entries: instanceMatches };
    }
    return null;
  }

  // 2. Standalone identifier: global stdlib symbols + companion file symbols
  const wordMatch = beforeCursor.match(/([A-Za-z_$][A-Za-z0-9_$]*)$/);
  if (!wordMatch && !explicit) return null;

  const prefix = wordMatch ? wordMatch[1] : '';
  const fromOffset = beforeCursor.length - prefix.length;
  const globalEntries = stdlib.filter((item) => item.owner === 'global');
  const combined = [...companionSymbols, ...globalEntries];
  if (combined.length === 0) return null;

  return { fromOffset, entries: combined };
}

export interface HoverLookupResult {
  entry: StdlibEntry;
  fromOffset: number;
  toOffset: number;
}

/** Looks up signature and one-line docs for a stdlib member or cross-file symbol at a line offset. */
export function lookupHoverEntry(
  langKey: EditorLanguageKey | null,
  lineText: string,
  offsetInLine: number,
  companionSymbols: StdlibEntry[]
): HoverLookupResult | null {
  if (offsetInLine < 0 || offsetInLine > lineText.length) return null;

  const isIdentChar = (ch: string) => /[A-Za-z0-9_$]/.test(ch);
  let start = offsetInLine;
  while (start > 0 && isIdentChar(lineText[start - 1])) start--;
  let end = offsetInLine;
  while (end < lineText.length && isIdentChar(lineText[end])) end++;
  if (start === end) return null;

  const word = lineText.slice(start, end);
  const stdlib = getStdlibForLanguage(langKey);
  const prefixBeforeWord = lineText.slice(0, start);
  const ownerMatch = prefixBeforeWord.match(/([A-Za-z_$][A-Za-z0-9_$]*)(?:\.|::|->)$/);

  if (ownerMatch) {
    const owner = ownerMatch[1];
    const exact = stdlib.find((item) => item.owner === owner && item.label === word);
    if (exact) {
      return { entry: exact, fromOffset: start, toOffset: end };
    }
    const instanceEntry = stdlib.find((item) => item.owner === 'instance' && item.label === word);
    if (instanceEntry) {
      return { entry: instanceEntry, fromOffset: start, toOffset: end };
    }
  }

  const companion = companionSymbols.find((item) => item.label === word);
  if (companion) {
    return { entry: companion, fromOffset: start, toOffset: end };
  }

  const globalEntry = stdlib.find((item) => item.owner === 'global' && item.label === word);
  if (globalEntry) {
    return { entry: globalEntry, fromOffset: start, toOffset: end };
  }

  return null;
}

function toCodeMirrorCompletion(entry: StdlibEntry, isCompanion: boolean): Completion {
  return {
    label: entry.label,
    type: entry.kind,
    detail: isCompanion ? entry.owner : entry.signature,
    info: `${entry.signature}\n${entry.doc}`,
    boost: isCompanion ? 2 : entry.owner === 'global' ? 0 : 1,
  };
}

function createTooltipElement(entry: StdlibEntry): HTMLElement {
  const container = document.createElement('div');
  container.className =
    'max-w-sm rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs shadow-xl';

  const sigEl = document.createElement('div');
  sigEl.className = 'font-mono text-[11px] font-semibold text-emerald-400 break-words';
  sigEl.textContent = entry.signature;

  const docEl = document.createElement('div');
  docEl.className = 'mt-1 text-[11px] leading-snug text-zinc-300';
  docEl.textContent = entry.doc;

  container.appendChild(sigEl);
  container.appendChild(docEl);
  return container;
}

/**
 * Builds CodeMirror 6 extensions for stdlib + cross-file completions, hover docs,
 * and live Lezer parse-tree syntax error underlines.
 */
export function createLanguageIntelligence(
  filePath: string,
  companionFiles: ChallengeFile[]
): Extension[] {
  const langKey = detectEditorLanguageKey(filePath);
  const companionSymbols = extractCrossFileSymbols(companionFiles, filePath);
  const companionSet = new Set(companionSymbols);

  const completionSource = (context: CompletionContext): CompletionResult | null => {
    const line = context.state.doc.lineAt(context.pos);
    const beforeCursor = line.text.slice(0, context.pos - line.from);
    const resolved = resolveCompletionsForContext(
      langKey,
      beforeCursor,
      companionSymbols,
      context.explicit
    );
    if (!resolved) return null;

    const from = line.from + resolved.fromOffset;
    const options = resolved.entries.map((entry) =>
      toCodeMirrorCompletion(entry, companionSet.has(entry))
    );

    return {
      from,
      options,
      validFor: /^[A-Za-z0-9_$]*$/,
    };
  };

  const docHover = hoverTooltip(
    (view, pos) => {
      const line = view.state.doc.lineAt(pos);
      const offsetInLine = pos - line.from;
      const hit = lookupHoverEntry(langKey, line.text, offsetInLine, companionSymbols);
      if (!hit) return null;

      return {
        pos: line.from + hit.fromOffset,
        end: line.from + hit.toOffset,
        above: true,
        create: () => ({ dom: createTooltipElement(hit.entry) }),
      };
    },
    { hoverTime: 300 }
  );

  return [
    EditorState.languageData.of(() => [{ autocomplete: completionSource }]),
    docHover,
    ...createLezerLinterExtension(),
  ];
}
