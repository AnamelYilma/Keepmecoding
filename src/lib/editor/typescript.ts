// Type-aware TS/JS guidance backed by the TypeScript worker. Imported lazily, only when a script file is open.
import * as Comlink from 'comlink';
import { autocompletion, type Completion, type CompletionContext } from '@codemirror/autocomplete';
import { StateEffect, StateField, type Extension } from '@codemirror/state';
import { EditorView, ViewPlugin, showTooltip, type Tooltip, type ViewUpdate } from '@codemirror/view';
import { tsFacetWorker, tsSyncWorker, tsLinterWorker, tsHoverWorker, type HoverInfo } from '@valtown/codemirror-ts';
import type { WorkerShape } from '@valtown/codemirror-ts/worker';
import type { TsWorkerApi } from './ts-worker';
import { tooltipBody } from './tooltip';

type TsWorker = Comlink.Remote<TsWorkerApi>;

let workerPromise: Promise<TsWorker> | null = null;

/** One worker per page, started on first use. Resets on failure so a transient error can retry. */
export function getTsWorker(): Promise<TsWorker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const worker = Comlink.wrap<TsWorkerApi>(
        new Worker(new URL('./ts-worker.ts', import.meta.url), { type: 'module' })
      );
      await worker.initialize();
      return worker;
    })().catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

/** VFS path for a challenge file. */
export const vfsPath = (path: string) => '/' + path.replace(/^\/+/, '');

function completionSource(worker: TsWorker, path: string) {
  return async (context: CompletionContext) => {
    const result = await worker.getAutocompletion({
      path,
      context: { pos: context.pos, explicit: context.explicit },
    });
    if (!result) return null;
    const pos = context.pos;
    return {
      ...result,
      options: result.options.map(
        (o): Completion => ({
          ...o,
          info: async () => {
            const d = await worker.getCompletionDetail({ path, pos, name: o.label });
            return d ? tooltipBody(d.signature, d.doc) : null;
          },
        })
      ),
    };
  };
}

function renderHover(info: HoverInfo) {
  const ts = info.quickInfo;
  const text = (parts?: { text: string }[]) => (parts ?? []).map((p) => p.text).join('');
  return { dom: tooltipBody(text(ts?.displayParts), text(ts?.documentation)) };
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
function signatureHelp(worker: TsWorker, path: string): Extension {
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
        const pos = this.view.state.selection.main.head;
        let help: Awaited<ReturnType<TsWorkerApi['getSignatureHelp']>> = null;
        try {
          help = await worker.getSignatureHelp({ path, pos });
        } catch {
          // Worker busy or file not synced yet; skip this round.
        }
        if (this.destroyed || this.view.state.selection.main.head !== pos) return;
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

export function typescriptGuidance(worker: TsWorker, filePath: string, editable: boolean): Extension {
  const path = vfsPath(filePath);
  return [
    // codemirror-ts types the facet with its own worker shape; ours is a superset.
    tsFacetWorker.of({ worker: worker as unknown as WorkerShape, path }),
    tsSyncWorker(),
    tsLinterWorker(),
    tsHoverWorker({ renderTooltip: renderHover }),
    editable ? [autocompletion({ override: [completionSource(worker, path)] }), signatureHelp(worker, path)] : [],
  ];
}
