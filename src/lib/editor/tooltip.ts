// Shared DOM and styling for completion info, hover and signature tooltips.
import { acceptCompletion, closeCompletion, completionStatus, selectedCompletion } from '@codemirror/autocomplete';
import { Prec, type Extension } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';

/** Signature line in mono plus an optional one-line doc. */
export function tooltipBody(signature: string, doc?: string): HTMLElement {
  const dom = document.createElement('div');
  dom.className = 'cm-guide-info';
  const sig = dom.appendChild(document.createElement('div'));
  sig.className = 'cm-guide-signature';
  sig.textContent = signature;
  if (doc) {
    const d = dom.appendChild(document.createElement('div'));
    d.className = 'cm-guide-doc';
    d.textContent = doc;
  }
  return dom;
}

const MINT = '#88BDA4';

// Short text labels replace CodeMirror's glyph icons so the item kind reads at a glance.
const KIND_LABELS: Record<string, string> = {
  function: 'fn',
  method: 'fn',
  variable: 'var',
  constant: 'const',
  keyword: 'kw',
  snippet: 'snip',
  class: 'cls',
  interface: 'ifc',
  type: 'type',
  property: 'prop',
  namespace: 'pkg',
  module: 'pkg',
  enum: 'enum',
  text: 'txt',
};

const guideTheme = EditorView.theme(
  {
    '.cm-tooltip': {
      backgroundColor: '#18181b',
      border: '1px solid #3f3f46',
      borderRadius: '6px',
      color: '#e4e4e7',
      boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
    },
    '.cm-tooltip.cm-tooltip-autocomplete > ul': {
      fontFamily: 'var(--font-geist-mono, ui-monospace, monospace)',
      fontSize: '12.5px',
      maxHeight: '15em',
      minWidth: '240px',
      overscrollBehavior: 'contain',
    },
    '.cm-tooltip.cm-tooltip-autocomplete > ul > li': {
      padding: '3px 8px 3px 4px',
      lineHeight: '1.45',
      color: '#d4d4d8',
    },
    // The selected row must stand out clearly: this was the cause of "arrows do nothing".
    '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
      backgroundColor: '#27272a',
      color: '#fafafa',
      boxShadow: `inset 2px 0 0 ${MINT}`,
    },
    '.cm-completionMatchedText': { textDecoration: 'none', color: MINT, fontWeight: '600' },
    '.cm-completionDetail': { color: '#a1a1aa', fontStyle: 'normal', marginLeft: '1em' },
    '.cm-completionIcon': {
      width: '3.2em',
      paddingRight: '6px',
      opacity: '1',
      textAlign: 'right',
      fontSize: '10.5px',
      color: '#a1a1aa',
    },
    ...Object.fromEntries(
      Object.entries(KIND_LABELS).map(([kind, label]) => [`.cm-completionIcon-${kind}:after`, { content: `'${label}'` }])
    ),
    '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected] .cm-completionIcon': { color: MINT },
    '.cm-tooltip.cm-completionInfo': { padding: '8px 10px', maxWidth: '420px' },
    '.cm-guide-signature': {
      fontFamily: 'var(--font-geist-mono, ui-monospace, monospace)',
      fontSize: '12px',
      color: '#f4f4f5',
      whiteSpace: 'pre-wrap',
      wordBreak: 'break-word',
    },
    '.cm-guide-doc': { marginTop: '6px', fontSize: '12px', color: '#a1a1aa', lineHeight: '1.5', whiteSpace: 'pre-wrap' },
    '.cm-tooltip-hover': { padding: '8px 10px', maxWidth: '480px' },
    '.cm-signature-help': { padding: '6px 10px', maxWidth: '520px' },
    '.cm-signature-active': { color: MINT, fontWeight: '600', textDecoration: 'underline' },
    '.cm-tooltip-lint': { padding: '0' },
    '.cm-diagnostic': { padding: '6px 10px', fontSize: '12px' },
    '.cm-diagnostic-error': { borderLeft: '3px solid #fb7185' },
    '.cm-diagnostic-warning': { borderLeft: '3px solid #fbbf24' },
  },
  { dark: true }
);

/** When the word is already typed in full, Enter should start a new line instead of accepting the same word. */
function closeIfTyped(event: KeyboardEvent, view: EditorView): boolean {
  if (event.key !== 'Enter') return false;
  const picked = selectedCompletion(view.state);
  if (picked && (picked.apply ?? picked.label) === picked.label) {
    const { head } = view.state.selection.main;
    const word = view.state.sliceDoc(view.state.doc.lineAt(head).from, head).match(/[\w$]+$/)?.[0];
    if (word === picked.label) closeCompletion(view);
  }
  return false;
}

/** Theme plus keyboard and scroll behaviour shared by every language. */
export function guideBase(): Extension {
  return [
    // Highest precedence so these rules mount after oneDark and win at equal specificity.
    Prec.highest(guideTheme),
    // Tab accepts like Enter; when no list is open it falls through to indent.
    Prec.highest(keymap.of([{ key: 'Tab', run: acceptCompletion }])),
    // A DOM handler, because CodeMirror's own Enter binding would run before a key binding added here.
    Prec.highest(EditorView.domEventHandlers({ keydown: closeIfTyped })),
    // A list scrolled out of view stays open and silently eats Enter, so close it on user scroll.
    EditorView.domEventHandlers({
      wheel(event, view) {
        if (completionStatus(view.state) && !(event.target as Element).closest?.('.cm-tooltip')) {
          closeCompletion(view);
        }
        return false;
      },
    }),
  ];
}
