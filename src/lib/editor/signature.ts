// Parameter hints shown above a call while its arguments are typed. Shared by the TypeScript and Go guidance.
import { StateEffect, StateField, type EditorState, type Extension } from '@codemirror/state';
import { EditorView, ViewPlugin, showTooltip, type Tooltip, type ViewUpdate } from '@codemirror/view';

export interface SignatureInfo {
  prefix: string;
  params: string[];
  separator: string;
  suffix: string;
  /** Index of the parameter being typed. */
  active: number;
  doc: string;
  start: number;
}

const setSignature = StateEffect.define<Tooltip | null>();
const signatureField = StateField.define<Tooltip | null>({
  create: () => null,
  update(value, tr) {
    for (const e of tr.effects) if (e.is(setSignature)) return e.value;
    return tr.docChanged || tr.selection ? (value && { ...value, pos: tr.changes.mapPos(value.pos) }) : value;
  },
  provide: (f) => showTooltip.from(f),
});

/** Parameter hints while typing call arguments. */
export function signatureHelp(ask: (pos: number, state: EditorState) => Promise<SignatureInfo | null>): Extension {
  const plugin = ViewPlugin.fromClass(
    class {
      timer: ReturnType<typeof setTimeout> | undefined;
      destroyed = false;
      constructor(readonly view: EditorView) {}
      update(u: ViewUpdate) {
        if (!u.docChanged && !u.selectionSet) return;
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.query(), 120);
      }
      async query() {
        if (this.destroyed) return;
        const { state } = this.view;
        const pos = state.selection.main.head;
        let help: SignatureInfo | null = null;
        try {
          help = await ask(pos, state);
        } catch {
          // Worker busy or file not synced yet; skip this round.
        }
        if (this.destroyed || this.view.state.doc !== state.doc || this.view.state.selection.main.head !== pos) return;
        let tooltip: Tooltip | null = null;
        if (help) {
          tooltip = {
            pos: help.start,
            above: true,
            create: () => {
              const dom = document.createElement('div');
              dom.className = 'cm-signature-help';
              const sig = dom.appendChild(document.createElement('div'));
              sig.className = 'cm-guide-signature';
              sig.append(help.prefix);
              help.params.forEach((p, i) => {
                if (i) sig.append(help.separator);
                const span = sig.appendChild(document.createElement('span'));
                span.textContent = p;
                if (i === help.active) span.className = 'cm-signature-active';
              });
              sig.append(help.suffix);
              if (help.doc) {
                const doc = dom.appendChild(document.createElement('div'));
                doc.className = 'cm-guide-doc';
                doc.textContent = help.doc;
              }
              return { dom };
            },
          };
        }
        this.view.dispatch({ effects: setSignature.of(tooltip) });
      }
      destroy() {
        this.destroyed = true;
        clearTimeout(this.timer);
      }
    }
  );
  return [signatureField, plugin];
}
