// Content quality gate. No AI. Run: npx tsx content/tools/gate.ts content/challenges/<id>.txt [...more]
// Checks: parse + validate + prepare, writing lint, TS run (strict typecheck, reference passes, starter fails),
// Go build + vet + gofmt + run (same pass/fail rule). Python, Rust and PHP get the text checks only. Exit code 1 if any file has an error.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import ts from 'typescript';
import { validateRawChallenge } from '../../src/lib/parser/challenge-validator';
import { prepareChallenge } from '../../src/lib/challenges/prepare';
import { buildReturnableSnippet } from '../../src/lib/runner/local-runner';
import { CHALLENGE_TYPES, OPENING_WORD_LIMIT, countOpeningWords } from '../../src/lib/prompts/master-prompt';
import type { Challenge, ChallengeFile } from '../../src/lib/types/challenge';

type Issue = { level: 'error' | 'warn'; msg: string };

const TEXT_ONLY_LANGUAGES = new Set(['python', 'rust', 'php']);

const BUZZWORDS = [
  'supercharge', 'next-gen', 'seamless', 'revolutionary', 'unleash', 'elevate', 'game-changer', 'game changer',
  'cutting-edge', 'cutting edge', 'robust', 'leverage', 'delve', 'empower', 'harness', 'blazing', 'world-class',
  'best-in-class', 'synergy', 'paradigm', 'effortless', 'unlock the power', 'in today\'s',
];

const TASK_HEADERS = ['GOAL:', 'THE PROBLEM:', 'EXAMPLE:', 'RULES:', 'NEW IDEA:', 'WORDS:', 'HINTS:'];
const OPTIONAL_HEADERS = new Set(['NEW IDEA:', 'WORDS:']);

// Old long layout. Challenges written before the short layout still use it until they are rewritten.
const GUIDED_HEADERS = [
  'ACTION:', 'REAL-LIFE STORY:', 'GOAL:', 'CURRENT VS EXPECTED BEHAVIOR:', 'LEARN FIRST:', 'BUSINESS LOGIC:',
  'WHERE TO WORK:', 'HOW TO APPROACH THIS:', 'EDGE CASES TO WATCH:', 'FINISH CHECKLIST:', 'HINTS:',
];
const ADVANCED_HEADERS = [
  'ACTION:', 'REAL-LIFE STORY:', 'OBJECTIVE & ARCHITECTURAL CONTEXT:', 'CURRENT VS EXPECTED BEHAVIOR:', 'LEARN FIRST:',
  'BUSINESS LOGIC:', 'TARGET BOUNDARY:', 'FAILURE MODES & SYSTEM INVARIANTS:', 'HOW TO APPROACH THIS:',
  'EDGE CASES & CONSTRAINTS:', 'FINISH CHECKLIST:', 'HINTS:',
];
const BANNED_HEADERS = ['IF STUCK', 'PRACTICAL TIPS', '(Search:'];

function testBand(level: number): [number, number] {
  if (level <= 2) return [2, 3];
  if (level <= 5) return [3, 5];
  if (level <= 8) return [5, 7];
  return [7, 12];
}

function lintText(raw: string, c: Challenge): Issue[] {
  const issues: Issue[] = [];
  if (/[—–]/.test(raw)) issues.push({ level: 'error', msg: 'Em or en dash found. Use "-", ":" or a new sentence.' });
  if (/[‘’“”…]/.test(raw)) issues.push({ level: 'error', msg: 'Smart quotes or ellipsis character found. Use plain ASCII.' });
  const lower = raw.toLowerCase();
  for (const word of BUZZWORDS) {
    if (lower.includes(word)) issues.push({ level: 'error', msg: `Buzzword "${word}" found.` });
  }
  for (const banned of BANNED_HEADERS) {
    if (raw.includes(banned)) issues.push({ level: 'error', msg: `Old layout marker "${banned}" found.` });
  }

  const m = c.metadata;
  // Python, Rust and PHP rewrites change only the text, so problems in their old type or tests are warnings.
  const frozen = TEXT_ONLY_LANGUAGES.has((m.editableLanguage || '').toLowerCase()) ? 'warn' : 'error';
  if (!m.title || m.title.length < 8) issues.push({ level: 'error', msg: 'METADATA needs a clear title (8+ chars).' });
  if (!m.topic) issues.push({ level: 'error', msg: 'METADATA needs topic.' });
  if (!m.summary || m.summary.length < 40) issues.push({ level: 'error', msg: 'METADATA needs summary (40+ chars, one plain sentence).' });
  if (!(CHALLENGE_TYPES as readonly string[]).includes(m.type)) {
    issues.push({ level: frozen, msg: `type "${m.type}" is not one of: ${CHALLENGE_TYPES.join(', ')}` });
  }

  const isOldLayout = /^REAL-LIFE STORY:/m.test(c.task);
  const headers = !isOldLayout ? TASK_HEADERS : m.level <= 5 ? GUIDED_HEADERS : ADVANCED_HEADERS;
  if (isOldLayout) {
    issues.push({ level: 'warn', msg: 'Old long layout. New and rewritten challenges must use the short layout in RULES.md section 4.' });
  } else {
    const words = countOpeningWords(c.task);
    if (words > OPENING_WORD_LIMIT) {
      issues.push({ level: 'error', msg: `GOAL + THE PROBLEM + EXAMPLE have ${words} words. The limit is ${OPENING_WORD_LIMIT}.` });
    }
    const example = c.task.split(/^EXAMPLE:/m)[1]?.split(/^RULES:/m)[0] ?? '';
    for (const label of ['Input', ...(m.type === 'Fix Bug' ? ['Now'] : []), 'Expected', 'Why']) {
      if (!example.includes(`\n- ${label}:`)) issues.push({ level: 'error', msg: `EXAMPLE needs a "- ${label}:" line.` });
    }
  }
  let cursor = -1;
  for (const h of headers) {
    const idx = c.task.indexOf(`\n${h}`) >= 0 ? c.task.indexOf(`\n${h}`) : c.task.startsWith(h) ? 0 : -1;
    if (idx < 0 && OPTIONAL_HEADERS.has(h)) continue;
    if (idx < 0) issues.push({ level: 'error', msg: `TASK missing header "${h}"` });
    else if (idx < cursor) issues.push({ level: 'error', msg: `TASK header "${h}" is out of order.` });
    else cursor = idx;
  }

  const headerSet = new Set(headers);
  const taskLines = c.task.split('\n');
  taskLines.forEach((line, i) => {
    const t = line.trimEnd();
    if (!t.trim()) return;
    if (headerSet.has(t.trim())) return;
    if (/^(BUILD|FIX BUG|REFACTOR|FIND BUG|EDGE CASES|CODE REVIEW)$/.test(t.trim())) return;
    if (/^ {4}/.test(t)) return; // example code
    if (/^- /.test(t) || /^\d+\. /.test(t)) return;
    issues.push({ level: 'error', msg: `TASK line ${i + 1} must start with "- ", "1. " or 4-space code indent: "${t.slice(0, 60)}"` });
  });

  // Long sentences hurt non-native readers.
  for (const line of taskLines) {
    if (/^ {4}/.test(line)) continue;
    for (const sentence of line.split(/(?<=[.!?])\s+/)) {
      const words = sentence.trim().split(/\s+/).filter(Boolean).length;
      if (words > 32) issues.push({ level: 'warn', msg: `Long sentence (${words} words): "${sentence.trim().slice(0, 70)}..."` });
    }
  }

  const hints = c.task.split('\nHINTS:')[1] ?? '';
  const hintLines = hints.split('\n').filter((l) => /^- /.test(l));
  if (hintLines.length < 3) issues.push({ level: 'error', msg: `HINTS needs 3 "- " lines (found ${hintLines.length}).` });

  const [lo, hi] = testBand(m.level);
  if (c.tests.length < lo || c.tests.length > hi) {
    issues.push({ level: frozen, msg: `Level ${m.level} needs ${lo} to ${hi} tests (found ${c.tests.length}).` });
  }
  c.tests.forEach((t, i) => {
    if (!t.input.trim() || !t.expected.trim()) issues.push({ level: 'error', msg: `Test ${i + 1} needs Input and Expected.` });
    if (!t.description || t.description.length < 12) issues.push({ level: frozen, msg: `Test ${i + 1} needs a clear Description.` });
  });

  const editable = c.files.filter((f) => f.isEditable && !f.isAnswerFile);
  if (editable.length !== 1) issues.push({ level: 'error', msg: `Exactly 1 editable code file required (found ${editable.length}).` });
  return issues;
}

// ---------- TypeScript ----------

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    const bb = b as unknown[];
    return a.length === bb.length && a.every((v, i) => deepEqual(v, bb[i]));
  }
  if (typeof a === 'object') {
    const ao = a as Record<string, unknown>;
    const bo = b as Record<string, unknown>;
    const ka = Object.keys(ao).filter((k) => ao[k] !== undefined);
    const kb = Object.keys(bo).filter((k) => bo[k] !== undefined);
    return ka.length === kb.length && ka.every((k) => Object.prototype.hasOwnProperty.call(bo, k) && deepEqual(ao[k], bo[k]));
  }
  return false;
}

function parseExpected(raw: string): { ok: boolean; value: unknown } {
  const t = raw.trim();
  try {
    return { ok: true, value: JSON.parse(t) };
  } catch {}
  try {
    return { ok: true, value: vm.runInNewContext(`(${t})`, {}, { timeout: 500 }) };
  } catch {
    return { ok: false, value: t };
  }
}

function typecheck(files: ChallengeFile[], label: string): Issue[] {
  const sources = new Map(files.map((f) => [path.posix.join('/virtual', f.path), f.content]));
  const options: ts.CompilerOptions = {
    strict: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, noEmit: true,
    lib: ['lib.es2022.d.ts'], types: [], skipLibCheck: true, esModuleInterop: true, noImplicitReturns: true,
  };
  const host = ts.createCompilerHost(options);
  const origGet = host.getSourceFile;
  host.getSourceFile = (name, lang, ...rest) => {
    const n = name.replace(/\\/g, '/');
    if (sources.has(n)) return ts.createSourceFile(n, sources.get(n)!, lang);
    return origGet(name, lang, ...rest);
  };
  host.fileExists = (name) => sources.has(name.replace(/\\/g, '/')) || ts.sys.fileExists(name);
  host.readFile = (name) => sources.get(name.replace(/\\/g, '/')) ?? ts.sys.readFile(name);
  host.resolveModuleNames = (names, containing) =>
    names.map((n) => {
      const base = path.posix.normalize(path.posix.join(path.posix.dirname(containing.replace(/\\/g, '/')), n));
      const hit = [base, `${base}.ts`, `${base}/index.ts`].find((cand) => sources.has(cand));
      return hit ? { resolvedFileName: hit, extension: ts.Extension.Ts } : undefined;
    });
  const program = ts.createProgram([...sources.keys()], options, host);
  return ts.getPreEmitDiagnostics(program).slice(0, 8).map((d) => {
    const pos = d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start).line + 1 : 0;
    return { level: 'error' as const, msg: `${label} type error ${d.file?.fileName.replace('/virtual/', '') ?? ''}:${pos} ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}` };
  });
}

async function runTs(files: ChallengeFile[], c: Challenge): Promise<{ passed: boolean[]; fatal?: string; details: string[] }> {
  const opts: ts.CompilerOptions = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true };
  const modules: Record<string, string> = {};
  for (const f of files) modules[f.path] = ts.transpileModule(f.content, { fileName: f.path, compilerOptions: opts }).outputText;
  const ordered = [...files.filter((f) => !f.isEditable), ...files.filter((f) => f.isEditable)].map((f) => f.path);
  const loaded: Record<string, { exports: Record<string, unknown> }> = {};
  const scope: Record<string, unknown> = {};
  const ctx = vm.createContext({ console: { log() {}, info() {}, warn() {}, error() {} }, setTimeout, clearTimeout, Promise, Date, Math, JSON, Map, Set, Array, Object, Number, String, Error, Symbol, Uint8Array, TextEncoder, TextDecoder, btoa, atob });
  const resolve = (from: string, req: string): string | null => {
    const base = from.includes('/') ? from.slice(0, from.lastIndexOf('/')) : '';
    const joined = path.posix.normalize(req.startsWith('.') ? path.posix.join(base, req) : req);
    for (const cand of [joined, `${joined}.ts`, `${joined}.js`, `${joined}/index.ts`]) if (modules[cand]) return cand;
    return null;
  };
  const load = (p: string): Record<string, unknown> => {
    if (loaded[p]) return loaded[p].exports;
    const mod = { exports: {} as Record<string, unknown> };
    loaded[p] = mod;
    const fn = vm.runInContext(`(function(require, module, exports){${modules[p]}\n})`, ctx, { timeout: 2500 });
    fn((r: string) => {
      const res = resolve(p, r);
      if (!res) throw new Error(`Cannot resolve module "${r}"`);
      return load(res);
    }, mod, mod.exports);
    for (const k of Object.keys(mod.exports)) if (k !== '__esModule') scope[k] = mod.exports[k];
    return mod.exports;
  };
  try {
    for (const p of ordered) load(p);
  } catch (e) {
    return { passed: [], fatal: String(e), details: [] };
  }
  const keys = Object.keys(scope);
  const passed: boolean[] = [];
  const details: string[] = [];
  for (const t of c.tests) {
    const js = ts.transpileModule(t.input, { fileName: 'expr.ts', compilerOptions: { ...opts, module: ts.ModuleKind.None } }).outputText;
    const body = buildReturnableSnippet(js);
    try {
      const fn = vm.runInContext(`(async function(${keys.join(',')}){${body}\n})`, ctx, { timeout: 2500 });
      const actual = await Promise.race([
        fn(...keys.map((k) => scope[k])),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout 2500ms')), 2500)),
      ]);
      const exp = parseExpected(t.expected);
      const ok = exp.ok && deepEqual(JSON.parse(JSON.stringify(actual ?? null)), exp.value) || (exp.ok && deepEqual(actual, exp.value));
      passed.push(ok);
      details.push(`${ok ? 'PASS' : 'FAIL'} ${t.input.slice(0, 70)} => ${safeJson(actual)}${ok ? '' : ` (want ${t.expected.slice(0, 120)})`}`);
    } catch (e) {
      passed.push(false);
      details.push(`THROW ${t.input.slice(0, 70)} => ${String(e).slice(0, 160)}`);
    }
  }
  return { passed, details };
}

function safeJson(v: unknown): string {
  try {
    return (JSON.stringify(v) ?? 'undefined').slice(0, 160);
  } catch {
    return String(v);
  }
}

// ---------- Go ----------

function goHarness(c: Challenge): string {
  const cases = c.tests.map((t, i) => {
    if (t.expected.includes('`')) throw new Error(`Test ${i + 1} Expected contains a backtick`);
    return `\tgateRun(${i + 1}, func() any { return ${t.input} }, \`${t.expected.trim()}\`)`;
  });
  return `package main

import (
\t"encoding/json"
\t"fmt"
\t"reflect"
)

func gateRun(n int, f func() any, want string) {
\tdefer func() {
\t\tif r := recover(); r != nil {
\t\t\tfmt.Printf("GATE %d PANIC %v\\n", n, r)
\t\t}
\t}()
\tgot := f()
\tb, err := json.Marshal(got)
\tif err != nil {
\t\tfmt.Printf("GATE %d FAIL marshal %v\\n", n, err)
\t\treturn
\t}
\tvar g, w any
\t_ = json.Unmarshal(b, &g)
\tif err := json.Unmarshal([]byte(want), &w); err != nil {
\t\tfmt.Printf("GATE %d FAIL bad Expected JSON %v\\n", n, err)
\t\treturn
\t}
\tif reflect.DeepEqual(g, w) {
\t\tfmt.Printf("GATE %d PASS %s\\n", n, b)
\t} else {
\t\tfmt.Printf("GATE %d FAIL got %s\\n", n, b)
\t}
}

func main() {
${cases.join('\n')}
}
`;
}

function runGo(files: ChallengeFile[], c: Challenge, label: string): { passed: boolean[]; issues: Issue[]; details: string[] } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kcgate-'));
  const issues: Issue[] = [];
  try {
    fs.writeFileSync(path.join(dir, 'go.mod'), 'module gate\n\ngo 1.27\n');
    for (const f of files) {
      if (!f.path.endsWith('.go')) continue;
      // The parser trims the trailing newline; add it back so gofmt judges the code, not the trim.
      fs.writeFileSync(path.join(dir, path.basename(f.path)), f.content.replace(/\s*$/, '\n'));
      if (/^func main\(\)/m.test(f.content)) issues.push({ level: 'error', msg: `${label} ${f.path} must not define func main (package main library only).` });
      if (!/^package main\b/m.test(f.content)) issues.push({ level: 'error', msg: `${label} ${f.path} must be "package main".` });
    }
    const fmtOut = execFileSync('gofmt', ['-l', '.'], { cwd: dir, encoding: 'utf8' }).trim();
    if (fmtOut) issues.push({ level: 'error', msg: `${label} not gofmt clean: ${fmtOut.replace(/\n/g, ', ')}` });
    fs.writeFileSync(path.join(dir, 'zz_gate_main.go'), goHarness(c));
    const run = (args: string[]) => {
      try {
        return { ok: true, out: execFileSync('go', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120_000 }) };
      } catch (e) {
        const err = e as { stdout?: string; stderr?: string };
        return { ok: false, out: `${err.stdout ?? ''}${err.stderr ?? ''}` };
      }
    };
    const vet = run(['vet', '.']);
    if (!vet.ok) {
      issues.push({ level: 'error', msg: `${label} go vet/build failed:\n${vet.out.trim().split('\n').slice(0, 12).join('\n')}` });
      return { passed: [], issues, details: [] };
    }
    const exec = run(['run', '.']);
    const passed: boolean[] = c.tests.map(() => false);
    const details: string[] = [];
    for (const line of exec.out.split('\n')) {
      const mm = line.match(/^GATE (\d+) (PASS|FAIL|PANIC)(.*)$/);
      if (!mm) continue;
      const n = Number(mm[1]);
      passed[n - 1] = mm[2] === 'PASS';
      details.push(`${mm[2]} ${c.tests[n - 1].input.slice(0, 70)} =>${mm[3].slice(0, 160)}${mm[2] === 'PASS' ? '' : ` (want ${c.tests[n - 1].expected.slice(0, 120)})`}`);
    }
    if (!exec.ok && details.length === 0) issues.push({ level: 'error', msg: `${label} go run failed:\n${exec.out.trim().slice(0, 800)}` });
    return { passed, issues, details };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// ---------- main ----------

async function gateFile(file: string): Promise<boolean> {
  const raw = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const issues: Issue[] = [];
  const v = validateRawChallenge(raw);
  if (!v.valid || !v.challenge) {
    v.errors.forEach((e) => issues.push({ level: 'error', msg: e }));
  }
  const prep = prepareChallenge({ rawText: raw, visibility: 'public', sources: [] });
  if (!prep.ok) issues.push({ level: 'error', msg: `prepareChallenge: ${prep.error} ${(prep.validationErrors ?? []).join('; ')}` });

  const c = v.challenge;
  const report: string[] = [];
  if (c) {
    issues.push(...lintText(raw, c));
    const lang = (c.metadata.editableLanguage || '').toLowerCase();
    const codeFiles = c.files.filter((f) => !f.isAnswerFile);
    const editable = codeFiles.find((f) => f.isEditable);
    if (editable) {
      const refFiles = codeFiles.map((f) => (f === editable ? { ...f, content: c.reference.trim() + '\n' } : f));
      const isTs = lang === 'typescript';
      const isGo = lang === 'go';
      if (TEXT_ONLY_LANGUAGES.has(lang)) issues.push({ level: 'warn', msg: `${lang} code is not run here. Check the EXAMPLE and the tests by hand.` });
      else if (!isTs && !isGo) issues.push({ level: 'error', msg: `editableLanguage must be typescript or go (found "${lang}").` });
      let refPassed: boolean[] = [];
      let starterPassed: boolean[] = [];
      if (isTs) {
        issues.push(...typecheck(refFiles, 'REFERENCE'), ...typecheck(codeFiles, 'STARTER'));
        const ref = await runTs(refFiles, c);
        const st = await runTs(codeFiles, c);
        if (ref.fatal) issues.push({ level: 'error', msg: `REFERENCE failed to load: ${ref.fatal}` });
        if (st.fatal) issues.push({ level: 'error', msg: `STARTER failed to load: ${st.fatal}` });
        refPassed = ref.passed;
        starterPassed = st.passed;
        report.push('  reference:', ...ref.details.map((d) => `    ${d}`), '  starter:', ...st.details.map((d) => `    ${d}`));
      } else if (isGo) {
        const ref = runGo(refFiles, c, 'REFERENCE');
        const st = runGo(codeFiles, c, 'STARTER');
        issues.push(...ref.issues, ...st.issues);
        refPassed = ref.passed;
        starterPassed = st.passed;
        report.push('  reference:', ...ref.details.map((d) => `    ${d}`), '  starter:', ...st.details.map((d) => `    ${d}`));
      }
      if (isTs || isGo) {
        const refFails = refPassed.filter((p) => !p).length;
        if (refPassed.length === 0 || refFails > 0) issues.push({ level: 'error', msg: `REFERENCE must pass every test (${refFails} failing).` });
        const stFails = starterPassed.length ? starterPassed.filter((p) => !p).length : c.tests.length;
        if (stFails === 0) issues.push({ level: 'error', msg: 'STARTER passes every test. It must fail the tests the task is about.' });
        else if (stFails < Math.ceil(c.tests.length / 2)) issues.push({ level: 'warn', msg: `STARTER fails only ${stFails}/${c.tests.length} tests.` });
      }
    }
  }

  const errors = issues.filter((i) => i.level === 'error');
  console.log(`\n${errors.length ? 'FAIL' : 'OK  '} ${path.basename(file)}`);
  for (const i of issues) console.log(`  [${i.level}] ${i.msg}`);
  if (errors.length || process.argv.includes('--verbose')) report.forEach((r) => console.log(r));
  return errors.length === 0;
}

async function main() {
  const files = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (files.length === 0) {
    console.error('Usage: npx tsx content/tools/gate.ts <challenge.txt> [...] [--verbose]');
    process.exit(2);
  }
  let ok = true;
  for (const f of files) ok = (await gateFile(f)) && ok;
  process.exit(ok ? 0 : 1);
}

main();
