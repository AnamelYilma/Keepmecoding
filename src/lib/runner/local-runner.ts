// Keep Me Coding - Local Sandbox Runner & Static Contract Checker
// Runs JS/TS tests and debug logs in an isolated Web Worker with timeout protection,
// and provides syntax + contract diagnostics for all supported languages without AI calls.

import { Challenge, ChallengeFile, ChallengeTest } from '../types/challenge';
import { detectEditorLanguageKey } from '../editor/languages';
import { runGoChallenge } from './go-runner';

export interface ConsoleLogEntry {
  level: 'log' | 'info' | 'warn' | 'error';
  text: string;
}

export interface LocalTestCaseResult {
  index: number;
  description: string;
  input: string;
  expected: string;
  actual?: string;
  passed: boolean | null; // null = skipped / descriptive only
  error?: string;
  logs: ConsoleLogEntry[];
}

export interface LocalRunDiagnostic {
  file: string;
  line: number;
  message: string;
  severity: 'error' | 'warning';
}

export interface LocalRunReport {
  mode: 'executed' | 'static-check';
  language: string;
  passedCount: number;
  failedCount: number;
  skippedCount: number;
  durationMs: number;
  tests: LocalTestCaseResult[];
  logs: ConsoleLogEntry[];
  diagnostics: LocalRunDiagnostic[];
  scratchResult?: { expression: string; output?: string; error?: string };
}

/** Which engine can really execute this challenge in the browser. The UI hides Run when there is none. */
export function getRunEngine(language: string, files: ChallengeFile[]): 'js' | 'go' | null {
  const lower = language.trim().toLowerCase();
  if (lower.includes('typescript') || lower.includes('javascript') || lower === 'ts' || lower === 'js') return 'js';
  if (lower === 'go' || lower === 'golang') return 'go';
  const keys = files.filter((f) => f.isEditable && !f.isAnswerFile).map((f) => detectEditorLanguageKey(f.path));
  if (keys.some((key) => key === 'ts' || key === 'js')) return 'js';
  return keys.includes('go') ? 'go' : null;
}

function checkDelimiters(files: ChallengeFile[]): LocalRunDiagnostic[] {
  const diagnostics: LocalRunDiagnostic[] = [];
  const pairs: Record<string, string> = { '(': ')', '{': '}', '[': ']' };
  const closers: Record<string, string> = { ')': '(', '}': '{', ']': '[' };

  for (const file of files) {
    if (!file.isEditable || file.isAnswerFile) continue;
    const stack: Array<{ ch: string; line: number }> = [];
    const lines = file.content.split('\n');
    let inSingle = false;
    let inDouble = false;
    let inBacktick = false;

    for (let i = 0; i < lines.length; i++) {
      const lineText = lines[i];
      for (let c = 0; c < lineText.length; c++) {
        const ch = lineText[c];
        const prev = c > 0 ? lineText[c - 1] : '';
        if (prev === '\\') continue;
        if (!inDouble && !inBacktick && ch === "'") {
          inSingle = !inSingle;
          continue;
        }
        if (!inSingle && !inBacktick && ch === '"') {
          inDouble = !inDouble;
          continue;
        }
        if (!inSingle && !inDouble && ch === '`') {
          inBacktick = !inBacktick;
          continue;
        }
        if (inSingle || inDouble || inBacktick) continue;

        // Ignore line comments
        if ((ch === '/' && lineText[c + 1] === '/') || ch === '#') break;

        if (pairs[ch]) {
          stack.push({ ch, line: i + 1 });
        } else if (closers[ch]) {
          const top = stack[stack.length - 1];
          if (!top || top.ch !== closers[ch]) {
            diagnostics.push({
              file: file.path,
              line: i + 1,
              message: `Unmatched closing "${ch}"`,
              severity: 'error',
            });
          } else {
            stack.pop();
          }
        }
      }
      inSingle = false;
      inDouble = false;
    }

    for (const unclosed of stack) {
      diagnostics.push({
        file: file.path,
        line: unclosed.line,
        message: `Unclosed "${unclosed.ch}"`,
        severity: 'error',
      });
    }
  }
  return diagnostics;
}

function extractCalledSymbols(tests: ChallengeTest[]): string[] {
  const names = new Set<string>();
  const reserved = new Set(['new', 'const', 'let', 'var', 'return', 'if', 'for', 'while', 'true', 'false', 'null']);
  for (const t of tests) {
    for (const match of t.input.matchAll(/\b([A-Za-z_][A-Za-z0-9_]*)\s*\(/g)) {
      if (!reserved.has(match[1])) names.add(match[1]);
    }
  }
  return Array.from(names);
}

function runStaticContractCheck(challenge: Challenge, files: ChallengeFile[]): LocalRunReport {
  const started = performance.now();
  const diagnostics = checkDelimiters(files);
  const logs: ConsoleLogEntry[] = [];
  const editableCode = files.filter((f) => f.isEditable && !f.isAnswerFile);
  const combinedText = editableCode.map((f) => f.content).join('\n');
  const anyModified = editableCode.some((f) => f.content !== f.startContent);

  if (!anyModified) {
    logs.push({
      level: 'warn',
      text: 'No edits detected yet in editable files. Write your solution or add debug changes first.',
    });
  }

  for (const file of editableCode) {
    const lines = file.content.split('\n');
    lines.forEach((line, idx) => {
      if (/\bTODO\b/i.test(line)) {
        diagnostics.push({
          file: file.path,
          line: idx + 1,
          message: 'Starter TODO marker is still present.',
          severity: 'warning',
        });
      }
    });
  }

  const requiredSymbols = extractCalledSymbols(challenge.tests);
  const missingSymbols = requiredSymbols.filter((sym) => !new RegExp(`\\b${sym}\\b`).test(combinedText));
  if (missingSymbols.length > 0) {
    diagnostics.push({
      file: editableCode[0]?.path || 'solution',
      line: 1,
      message: `Expected symbol(s) referenced in tests not found: ${missingSymbols.join(', ')}`,
      severity: 'warning',
    });
  }

  const tests: LocalTestCaseResult[] = challenge.tests.map((t, index) => ({
    index,
    description: t.description || `Test ${index + 1}`,
    input: t.input,
    expected: t.expected,
    passed: null,
    logs: [],
  }));

  logs.push({
    level: 'info',
    text: `Static syntax and contract check finished for ${challenge.metadata.editableLanguage || 'code'}. Full runtime execution is built in for TypeScript and JavaScript; submit to Judge when ready for full dry-run grading.`,
  });

  return {
    mode: 'static-check',
    language: challenge.metadata.editableLanguage || 'code',
    passedCount: 0,
    failedCount: diagnostics.filter((d) => d.severity === 'error').length,
    skippedCount: tests.length,
    durationMs: Math.round(performance.now() - started),
    tests,
    logs,
    diagnostics,
  };
}

/** Transforms a multi-statement JS snippet so the final statement returns its value. */
export function buildReturnableSnippet(jsSnippet: string): string {
  const trimmed = jsSnippet.trim().replace(/;+\s*$/, '');
  if (!trimmed) return 'return undefined;';
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let quote: string | null = null;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    const prev = i > 0 ? trimmed[i - 1] : '';
    if (quote) {
      current += ch;
      if (ch === quote && prev !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === '(' || ch === '{' || ch === '[') depth++;
    else if (ch === ')' || ch === '}' || ch === ']') depth = Math.max(0, depth - 1);

    if ((ch === ';' || ch === '\n') && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());

  if (parts.length === 0) return 'return undefined;';
  const last = parts[parts.length - 1];
  const prefix = parts.slice(0, -1).join(';\n');
  const wrappedLast = /^(?:return|throw|const|let|var|if|for|while)\b/.test(last)
    ? last
    : `return (${last});`;
  return prefix ? `${prefix};\n${wrappedLast}` : wrappedLast;
}

const SANDBOX_EXECUTION_SCRIPT = `
function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) return false;
    }
    return true;
  }
  if (typeof a === 'object') {
    const keysA = Object.keys(a).filter((k) => a[k] !== undefined);
    const keysB = Object.keys(b).filter((k) => b[k] !== undefined);
    if (keysA.length !== keysB.length) return false;
    for (const k of keysA) {
      if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
      if (!deepEqual(a[k], b[k])) return false;
    }
    return true;
  }
  return false;
}

function formatVal(v) {
  if (v === undefined) return 'undefined';
  if (typeof v === 'string') return JSON.stringify(v);
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

function parseExpectedValue(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { ok: false, value: undefined };
  try {
    return { ok: true, value: JSON.parse(trimmed) };
  } catch {}
  try {
    const fn = new Function('return (' + trimmed + ');');
    return { ok: true, value: fn() };
  } catch {
    return { ok: false, value: trimmed };
  }
}

function resolveModulePath(fromPath, requestPath, modules) {
  if (modules[requestPath]) return requestPath;
  const baseDir = fromPath.includes('/') ? fromPath.slice(0, fromPath.lastIndexOf('/')) : '';
  const combined = requestPath.startsWith('./') || requestPath.startsWith('../')
    ? (baseDir ? baseDir + '/' + requestPath : requestPath)
    : requestPath;
  const parts = [];
  for (const seg of combined.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  const normalized = parts.join('/');
  const candidates = [
    normalized,
    normalized + '.ts',
    normalized + '.tsx',
    normalized + '.js',
    normalized + '.jsx',
    normalized + '/index.ts',
    normalized + '/index.js',
  ];
  for (const cand of candidates) {
    if (modules[cand]) return cand;
  }
  const fileName = normalized.split('/').pop();
  if (fileName) {
    for (const key of Object.keys(modules)) {
      if (key === fileName || key.endsWith('/' + fileName) || key.endsWith('/' + fileName + '.ts') || key.endsWith('/' + fileName + '.js')) {
        return key;
      }
    }
  }
  return null;
}

window.addEventListener('message', async (event) => {
  if (event.source !== window.parent) return;
  const data = event.data;
  if (!data || typeof data !== 'object' || !data.runId) return;
  const { runId, modules, orderedPaths, tests, compiledInputs, testCodeJs, scratchBody } = data;
  const reply = (payload) => window.parent.postMessage({ runId, result: payload }, '*');

  const globalLogs = [];
  let activeLogs = globalLogs;

  const pushLog = (level, args) => {
    const text = args.map((a) => (typeof a === 'string' ? a : formatVal(a))).join(' ');
    activeLogs.push({ level, text });
    if (activeLogs !== globalLogs) globalLogs.push({ level, text });
  };

  console.log = (...args) => pushLog('log', args);
  console.info = (...args) => pushLog('info', args);
  console.warn = (...args) => pushLog('warn', args);
  console.error = (...args) => pushLog('error', args);

  const loadedExports = {};
  const sharedScope = {};

  function loadModule(path) {
    if (loadedExports[path]) return loadedExports[path].exports;
    const code = modules[path];
    if (typeof code !== 'string') return {};
    const mod = { exports: {} };
    loadedExports[path] = mod;
    const localRequire = (req) => {
      const resolved = resolveModulePath(path, req, modules);
      if (resolved) return loadModule(resolved);
      throw new Error('Cannot resolve module "' + req + '" in browser sandbox');
    };
    const fn = new Function('require', 'module', 'exports', code);
    fn(localRequire, mod, mod.exports);
    if (mod.exports && typeof mod.exports === 'object') {
      for (const k of Object.keys(mod.exports)) {
        if (k !== '__esModule') sharedScope[k] = mod.exports[k];
      }
    }
    return mod.exports;
  }

  try {
    for (const path of orderedPaths) {
      if (modules[path]) loadModule(path);
    }
  } catch (err) {
    reply({
      fatalError: err && err.message ? err.message : String(err),
      logs: globalLogs,
      tests: [],
    });
    return;
  }

  const scopeKeys = Object.keys(sharedScope).filter((k) => /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k));
  const scopeVals = scopeKeys.map((k) => sharedScope[k]);

  if (testCodeJs) {
    try {
      const runnerFn = new Function(...scopeKeys, 'require', testCodeJs);
      await runnerFn(...scopeVals, (req) => {
        const resolved = resolveModulePath('', req, modules);
        return resolved ? loadModule(resolved) : {};
      });
    } catch (err) {
      globalLogs.push({ level: 'error', text: 'Test harness error: ' + (err && err.message ? err.message : String(err)) });
    }
  }

  const testResults = [];
  for (let i = 0; i < tests.length; i++) {
    const t = tests[i];
    const body = compiledInputs[i];
    const caseLogs = [];
    activeLogs = caseLogs;

    if (!body || !String(t.input || '').trim()) {
      testResults.push({
        index: i,
        description: t.description || ('Test ' + (i + 1)),
        input: t.input,
        expected: t.expected,
        passed: null,
        logs: caseLogs,
      });
      continue;
    }

    try {
      const testFn = new Function(...scopeKeys, body);
      const actual = await testFn(...scopeVals);
      const parsedExp = parseExpectedValue(t.expected);
      const passed = parsedExp.ok ? deepEqual(actual, parsedExp.value) : null;
      testResults.push({
        index: i,
        description: t.description || ('Test ' + (i + 1)),
        input: t.input,
        expected: t.expected,
        actual: formatVal(actual),
        passed,
        logs: caseLogs,
      });
    } catch (err) {
      testResults.push({
        index: i,
        description: t.description || ('Test ' + (i + 1)),
        input: t.input,
        expected: t.expected,
        passed: false,
        error: err && err.message ? err.message : String(err),
        logs: caseLogs,
      });
    }
  }

  activeLogs = globalLogs;
  let scratchResult = undefined;
  if (scratchBody) {
    try {
      const sFn = new Function(...scopeKeys, scratchBody);
      const out = await sFn(...scopeVals);
      scratchResult = { output: formatVal(out) };
    } catch (err) {
      scratchResult = { error: err && err.message ? err.message : String(err) };
    }
  }

  reply({
    logs: globalLogs,
    tests: testResults,
    scratchResult,
  });
});
window.parent.postMessage({ ready: true }, '*');
`;

// Isolated opaque-origin iframe: no same-origin cookies, no network access, no parent DOM access.
function buildSandboxSrcDoc(): string {
  return `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; connect-src 'none';"></head><body><script>${SANDBOX_EXECUTION_SCRIPT}<\/script></body></html>`;
}

async function runInSandbox(payload: {
  modules: Record<string, string>;
  orderedPaths: string[];
  tests: ChallengeTest[];
  compiledInputs: string[];
  testCodeJs?: string;
  scratchBody?: string;
}): Promise<{
  fatalError?: string;
  logs: ConsoleLogEntry[];
  tests: LocalTestCaseResult[];
  scratchResult?: { output?: string; error?: string };
}> {
  return new Promise((resolve) => {
    const runId = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
    let iframe: HTMLIFrameElement | null = null;
    let settled = false;
    let timer = 0;

    const cleanup = () => {
      window.clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      if (iframe && iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
      iframe = null;
    };

    const finish = (result: {
      fatalError?: string;
      logs: ConsoleLogEntry[];
      tests: LocalTestCaseResult[];
      scratchResult?: { output?: string; error?: string };
    }) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const onMessage = (event: MessageEvent) => {
      if (!iframe || event.source !== iframe.contentWindow) return;
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.ready === true) {
        iframe.contentWindow?.postMessage({ runId, ...payload }, '*');
        return;
      }
      if (msg.runId === runId && msg.result) {
        finish(msg.result);
      }
    };

    try {
      iframe = document.createElement('iframe');
      iframe.setAttribute('sandbox', 'allow-scripts');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.style.display = 'none';
      iframe.srcdoc = buildSandboxSrcDoc();

      window.addEventListener('message', onMessage);
      timer = window.setTimeout(() => {
        finish({
          fatalError: 'Execution timed out after 2.5 seconds (possible infinite loop).',
          logs: [{ level: 'error', text: 'Execution timed out after 2.5s.' }],
          tests: [],
        });
      }, 2500);

      document.body.appendChild(iframe);
    } catch (err) {
      finish({
        fatalError: err instanceof Error ? err.message : 'Could not start the code sandbox.',
        logs: [{ level: 'error', text: 'Could not start the isolated code sandbox in this browser.' }],
        tests: [],
      });
    }
  });
}

export async function runChallengeLocally(
  challenge: Challenge,
  files: ChallengeFile[],
  scratchExpression?: string
): Promise<LocalRunReport> {
  const language = challenge.metadata.editableLanguage || 'code';
  const engine = getRunEngine(language, files);
  if (!engine || typeof window === 'undefined' || typeof document === 'undefined') {
    return runStaticContractCheck(challenge, files);
  }
  if (engine === 'go') return runGoChallenge(challenge, files, scratchExpression);

  const started = performance.now();
  const codeFiles = files.filter((f) => !f.isAnswerFile && !/\.(md|markdown|txt|json|css|sql)$/i.test(f.path));
  const rawExpressions = challenge.tests.map((t) => t.input);
  if (scratchExpression?.trim()) {
    rawExpressions.push(scratchExpression.trim());
  }

  let modules: Record<string, string> = {};
  let testCodeJs: string | undefined;
  let transpiledExpressions: string[] = [];
  const diagnostics: LocalRunDiagnostic[] = [];

  try {
    const res = await fetch('/api/transpile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(12_000),
      body: JSON.stringify({
        files: codeFiles.map((f) => ({ path: f.path, content: f.content })),
        expressions: rawExpressions,
        testCode: challenge.testCode,
      }),
    });

    if (!res.ok) {
      const staticReport = runStaticContractCheck(challenge, files);
      const reason =
        res.status === 401
          ? 'Sign in to run full TypeScript/JavaScript execution.'
          : res.status === 429
            ? 'Too many test runs in a short time. Wait a moment and try again.'
            : 'The TypeScript compiler service could not run right now. Showing static checks only.';
      staticReport.diagnostics.unshift({
        file: codeFiles[0]?.path || 'solution',
        line: 1,
        message: reason,
        severity: 'warning',
      });
      return staticReport;
    }
    const data = await res.json();
    modules = data.modules || {};
    testCodeJs = data.testCodeJs;
    transpiledExpressions = Array.isArray(data.expressionsJs) ? data.expressionsJs : [];
    if (Array.isArray(data.diagnostics)) {
      for (const d of data.diagnostics) {
        diagnostics.push({
          file: String(d.file || 'solution'),
          line: Number(d.line || 1),
          message: String(d.message || 'Syntax error'),
          severity: 'error',
        });
      }
    }
  } catch {
    const staticReport = runStaticContractCheck(challenge, files);
    staticReport.diagnostics.unshift({
      file: codeFiles[0]?.path || 'solution',
      line: 1,
      message: 'Could not reach the code compiler service. Showing static checks only; check your connection and try again.',
      severity: 'warning',
    });
    return staticReport;
  }

  const compiledInputs = challenge.tests.map((_, idx) => {
    const js = transpiledExpressions[idx] ?? challenge.tests[idx].input;
    return buildReturnableSnippet(js);
  });

  const scratchBody = scratchExpression?.trim()
    ? buildReturnableSnippet(transpiledExpressions[challenge.tests.length] ?? scratchExpression)
    : undefined;

  // Load read-only files first, then editable files
  const orderedPaths = [
    ...codeFiles.filter((f) => !f.isEditable).map((f) => f.path),
    ...codeFiles.filter((f) => f.isEditable).map((f) => f.path),
  ];

  const workerResult = await runInSandbox({
    modules,
    orderedPaths,
    tests: challenge.tests,
    compiledInputs,
    testCodeJs,
    scratchBody,
  });

  if (workerResult.fatalError) {
    diagnostics.push({
      file: orderedPaths[orderedPaths.length - 1] || 'solution',
      line: 1,
      message: workerResult.fatalError,
      severity: 'error',
    });
  }

  const tests = workerResult.tests.length > 0
    ? workerResult.tests
    : challenge.tests.map((t, index) => ({
        index,
        description: t.description || `Test ${index + 1}`,
        input: t.input,
        expected: t.expected,
        passed: workerResult.fatalError ? false : null,
        error: workerResult.fatalError,
        logs: [],
      }));

  const passedCount = tests.filter((t) => t.passed === true).length;
  const failedCount = tests.filter((t) => t.passed === false).length;
  const skippedCount = tests.filter((t) => t.passed === null).length;

  return {
    mode: 'executed',
    language,
    passedCount,
    failedCount,
    skippedCount,
    durationMs: Math.round(performance.now() - started),
    tests,
    logs: workerResult.logs || [],
    diagnostics,
    ...(scratchExpression?.trim()
      ? {
          scratchResult: {
            expression: scratchExpression.trim(),
            output: workerResult.scratchResult?.output,
            error: workerResult.scratchResult?.error,
          },
        }
      : {}),
  };
}
