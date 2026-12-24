// Type-aware TS/JS guidance backed by the TypeScript worker. Imported lazily, only when a script file is open.
import * as Comlink from 'comlink';
import { autocompletion, type Completion, type CompletionContext } from '@codemirror/autocomplete';
import type { Extension } from '@codemirror/state';
import { tsFacetWorker, tsSyncWorker, tsLinterWorker, tsHoverWorker, type HoverInfo } from '@valtown/codemirror-ts';
import type { WorkerShape } from '@valtown/codemirror-ts/worker';
import type { TsWorkerApi } from './ts-worker';
import { signatureHelp } from './signature';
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

export function typescriptGuidance(worker: TsWorker, filePath: string, editable: boolean): Extension {
  const path = vfsPath(filePath);
  return [
    // codemirror-ts types the facet with its own worker shape; ours is a superset.
    tsFacetWorker.of({ worker: worker as unknown as WorkerShape, path }),
    tsSyncWorker(),
    tsLinterWorker(),
    tsHoverWorker({ renderTooltip: renderHover }),
    editable ? [autocompletion({ override: [completionSource(worker, path)] }), signatureHelp((pos) => worker.getSignatureHelp({ path, pos }))] : [],
  ];
}
