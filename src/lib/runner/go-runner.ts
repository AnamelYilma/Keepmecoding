// Keep Me Coding - Go runner (browser)
// Builds the program in a worker with the real Go compiler, then runs it in a sandboxed iframe with no network access.

import type { Challenge, ChallengeFile } from '../types/challenge';
import { buildGoProgram, GoRunOutcome, parseGoErrors, readGoResults, SkippedTests } from './go-program';
import type { LocalRunDiagnostic, LocalRunReport } from './local-runner';

/** Folder under public/runner, made by scripts/build-go-runner.mjs. */
export const GO_VERSION = 'go1.27.4';

const DOWNLOAD_TIMEOUT_MS = 180_000;
const BUILD_TIMEOUT_MS = 60_000;
const RUN_TIMEOUT_MS = 8_000;

export interface GoBuildResult {
  missing?: string[];
  compileOutput?: string;
  program?: ArrayBuffer;
  runtime?: string;
}
export type GoBuild = (request: { files: Record<string, string>; imports: string[] }) => Promise<GoBuildResult>;
export type GoExecute = (program: ArrayBuffer, runtime: string) => Promise<GoRunOutcome>;

let buildWorker: Worker | null = null;

const buildInWorker: GoBuild = (request) =>
  new Promise((resolve, reject) => {
    const worker = (buildWorker ??= new Worker(`/runner/go-build-worker.js?v=${GO_VERSION}`));
    let timer = 0;
    const stop = (message: string) => {
      window.clearTimeout(timer);
      worker.terminate();
      buildWorker = null;
      reject(new Error(message));
    };
    const limit = (ms: number, message: string) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => stop(message), ms);
    };
    limit(DOWNLOAD_TIMEOUT_MS, 'The Go tools took too long to download. Check your connection and try again.');
    worker.onmessage = (event) => {
      if (event.data.stage) return limit(BUILD_TIMEOUT_MS, 'Building your Go code took too long. Try again.');
      window.clearTimeout(timer);
      if (event.data.error) reject(new Error('The Go tools could not load. Check your connection and try again.'));
      else resolve(event.data.result);
    };
    worker.onerror = () => stop('The Go tools could not start in this browser. Try a recent version of Chrome, Edge, Firefox or Safari.');
    worker.postMessage(request);
  });

// The program runs in a worker inside the iframe, so an endless loop cannot freeze the page.
const FRAME_SCRIPT = `
addEventListener('message', (event) => {
  if (event.source !== parent) return;
  const { program, runtime } = event.data;
  const source = runtime + ';onmessage = async (e) => {' +
    'onGoOutput = (text) => postMessage({ text });' +
    'try { const r = await runGoWasm(await WebAssembly.compile(e.data), ["main"]); postMessage({ exitCode: r.exitCode }); }' +
    'catch (err) { postMessage({ text: String(err), exitCode: 1 }); } }';
  const worker = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));
  worker.onmessage = (e) => parent.postMessage(e.data, '*');
  worker.onerror = (e) => parent.postMessage({ text: e.message || 'The sandbox could not start.', exitCode: 1 }, '*');
  worker.postMessage(program, [program]);
});
parent.postMessage({ ready: true }, '*');`;
const FRAME_CSP = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; connect-src 'none';";

const executeInSandbox: GoExecute = (program, runtime) =>
  new Promise((resolve) => {
    const iframe = document.createElement('iframe');
    let output = '';
    let timer = 0;
    const finish = (exitCode: number, timedOut: boolean) => {
      window.clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      iframe.remove();
      resolve({ output, exitCode, timedOut });
    };
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframe.contentWindow || !event.data || typeof event.data !== 'object') return;
      if (event.data.ready) iframe.contentWindow?.postMessage({ program, runtime }, '*', [program]);
      if (typeof event.data.text === 'string') output += event.data.text;
      if (typeof event.data.exitCode === 'number') finish(event.data.exitCode, false);
    };
    window.addEventListener('message', onMessage);
    timer = window.setTimeout(() => finish(1, true), RUN_TIMEOUT_MS);
    iframe.setAttribute('sandbox', 'allow-scripts');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.display = 'none';
    iframe.srcdoc = `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="${FRAME_CSP}"></head><body><script>${FRAME_SCRIPT}</script></body></html>`;
    document.body.appendChild(iframe);
  });

export async function runGoChallenge(
  challenge: Challenge,
  files: ChallengeFile[],
  scratchExpression?: string,
  build: GoBuild = buildInWorker,
  execute: GoExecute = executeInSandbox
): Promise<LocalRunReport> {
  const started = performance.now();
  const scratch = scratchExpression?.trim() || undefined;
  const editable = files.find((f) => f.isEditable && !f.isAnswerFile)?.path ?? 'solution.go';
  const skipped: SkippedTests = new Map();

  const report = (part: Partial<LocalRunReport>, reason?: string): LocalRunReport => {
    const tests = part.tests ?? challenge.tests.map((t, index) => ({
      index, description: t.description || `Test ${index + 1}`, input: t.input, expected: t.expected, passed: false, error: reason, logs: [],
    }));
    return {
      mode: 'executed',
      language: challenge.metadata.editableLanguage || 'go',
      passedCount: tests.filter((t) => t.passed === true).length,
      failedCount: tests.filter((t) => t.passed === false).length,
      skippedCount: tests.filter((t) => t.passed === null).length,
      durationMs: Math.round(performance.now() - started),
      logs: [],
      diagnostics: [],
      ...part,
      tests,
    };
  };
  const problem = (message: string): LocalRunDiagnostic => ({ file: editable, line: 1, message, severity: 'error' });

  // Syntax errors hide type errors, so bad test cases can show up in two rounds. The third build is the clean one.
  for (let attempt = 0; attempt < 3; attempt++) {
    let built: GoBuildResult;
    try {
      built = await build(buildGoProgram(files, challenge.tests, scratch, skipped));
    } catch (err) {
      // Nothing was tested, so no test is marked as failed.
      const tests = challenge.tests.map((t, index) => ({
        index, description: t.description || `Test ${index + 1}`, input: t.input, expected: t.expected, passed: null, logs: [],
      }));
      return report({ tests, diagnostics: [problem(err instanceof Error ? err.message : 'The Go tools could not load.')] });
    }

    if (built.missing) {
      return report({ diagnostics: built.missing.map((name) => problem(`Package "${name}" cannot be used here. Run supports the Go standard library only.`)) }, 'The code did not build.');
    }
    if (built.compileOutput !== undefined) {
      const errors = parseGoErrors(built.compileOutput);
      if (errors.diagnostics.length > 0) return report({ diagnostics: errors.diagnostics }, 'The code did not build. Fix the errors above first.');
      if (errors.tests.size === 0) return report({ diagnostics: [problem(built.compileOutput.trim().slice(0, 500) || 'The code did not build.')] }, 'The code did not build.');
      errors.tests.forEach((value, index) => skipped.set(index, value));
      continue;
    }

    const outcome = await execute(built.program!, built.runtime!);
    const results = readGoResults(outcome, challenge.tests, skipped);
    return report({
      tests: results.tests,
      logs: results.logs,
      diagnostics: results.crash ? [problem(results.crash)] : [],
      ...(scratch ? { scratchResult: { expression: scratch, ...results.scratch } } : {}),
    });
  }
  return report({ diagnostics: [problem('The test cases of this challenge do not compile with your code.')] }, 'This test does not compile with your code.');
}
