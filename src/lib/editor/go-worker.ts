// Talks to the Go helper worker (public/runner/go-guide-worker.js). One worker per page, started on first use.
import type { SignatureInfo } from './signature';

const START_TIMEOUT_MS = 120_000;
const ANSWER_TIMEOUT_MS = 5_000;
/** After this many stuck workers the helper stays off, and the editor uses its built-in list. */
const MAX_STUCK = 2;

interface GoEdit {
  from: number;
  insert: string;
  path: string;
}
export interface GoOption {
  label: string;
  type: string;
  detail?: string;
  signature?: string;
  doc?: string;
  apply?: string;
  boost?: number;
  import?: GoEdit;
}
interface GoAnswers {
  complete: { from: number; options: GoOption[] | null };
  hover: { from: number; to: number; signature: string; doc?: string };
  signature: SignatureInfo;
  lint: { from: number; to: number; severity: 'error' | 'warning'; message: string; fixes?: GoEdit[] }[];
}
export interface GoRequest {
  path: string;
  /** Cursor offset in the file at `path`. */
  pos: number;
  files: Record<string, string>;
}

let starting: Promise<Worker> | null = null;
let stuck = 0;
let nextId = 0;
const waiting = new Map<number, { resolve: (value: unknown) => void; reject: (err: Error) => void }>();

function stop(worker: Worker, reason: string) {
  worker.terminate();
  starting = null;
  waiting.forEach(({ reject }) => reject(new Error(reason)));
  waiting.clear();
}

/** Loads the helper. A failed download can be tried again by the next call. */
export function startGo(): Promise<Worker> {
  if (stuck >= MAX_STUCK) return Promise.reject(new Error('The Go helper stopped answering.'));
  return (starting ??= new Promise<Worker>((resolve, reject) => {
    const worker = new Worker('/runner/go-guide-worker.js');
    const fail = (reason: string) => {
      clearTimeout(timer);
      stop(worker, reason);
      reject(new Error(reason));
    };
    const timer = setTimeout(() => fail('The Go helper took too long to load.'), START_TIMEOUT_MS);
    worker.onerror = () => fail('The Go helper could not start.');
    worker.onmessage = ({ data }) => {
      if (data.failed) return fail(data.failed);
      if (data.ready) {
        clearTimeout(timer);
        return resolve(worker);
      }
      const request = waiting.get(data.id);
      waiting.delete(data.id);
      if (data.error) request?.reject(new Error(data.error));
      else request?.resolve(data.result);
    };
  }));
}

export async function askGo<K extends keyof GoAnswers>(kind: K, request: GoRequest): Promise<GoAnswers[K] | null> {
  const worker = await startGo();
  return new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => {
      if (!waiting.has(id)) return;
      stuck++;
      stop(worker, 'The Go helper stopped answering.');
    }, ANSWER_TIMEOUT_MS);
    waiting.set(id, {
      resolve: (value) => {
        clearTimeout(timer);
        resolve(value as GoAnswers[K] | null);
      },
      reject: (err) => {
        clearTimeout(timer);
        reject(err);
      },
    });
    worker.postMessage({ id, request: { kind, ...request } });
  });
}
