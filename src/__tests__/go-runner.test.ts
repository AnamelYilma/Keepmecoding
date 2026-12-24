// Runs Go challenges through the same files the browser uses: the WebAssembly compiler, linker and test program.
// No arguments: a few quick cases. With challenge files as arguments: each reference must pass and each starter must fail.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { gunzipSync } from 'node:zlib';
import { validateRawChallenge } from '../lib/parser/challenge-validator';
import { GO_VERSION, GoBuild, GoExecute, runGoChallenge } from '../lib/runner/go-runner';
import { splitGoInput } from '../lib/runner/go-program';
import type { Challenge } from '../lib/types/challenge';

const args = process.argv.slice(2);
const nodeProcess = process;
const publicDir = path.resolve(__dirname, '../../public');

// Loads the real worker file, with fetch and postMessage replaced, so its build code is what gets tested.
interface WorkerScope { onmessage: (e: { data: unknown }) => Promise<void> }
let deliver: (message: { result?: unknown; error?: string }) => void = () => {};
const runScript = (file: string) => vm.runInThisContext(fs.readFileSync(path.join(publicDir, file), 'utf8'), { filename: file });
const g = globalThis as unknown as Record<string, unknown>;
g.self = Object.assign(globalThis, {
  location: { href: `http://localhost/runner/go-build-worker.js?v=${GO_VERSION}` },
  postMessage: (m: { stage?: string }) => { if (!m.stage) deliver(m as { result?: unknown }); },
});
g.importScripts = (...files: string[]) => files.forEach(runScript);
g.fetch = async (url: string) => new Response(new Uint8Array(fs.readFileSync(path.join(publicDir, url))));
runScript('runner/go-build-worker.js');
// The worker replaces globalThis.process; put Node's back, with the few calls Go needs.
const { pid, ppid, ...goCalls } = g.process as Record<string, unknown>;
assert.ok(pid && ppid);
g.process = Object.assign(nodeProcess, goCalls);

// A program can exit while its timers are still waiting. The browser removes the sandbox then; Node keeps the timers.
nodeProcess.on('uncaughtException', (err) => {
  if (err.message !== 'Go program has already exited') throw err;
});

const build: GoBuild = (request) =>
  new Promise((resolve, reject) => {
    deliver = (m) => (m.error ? reject(new Error(m.error)) : resolve(m.result as Awaited<ReturnType<GoBuild>>));
    void (globalThis as unknown as WorkerScope).onmessage({ data: request });
  });
const execute: GoExecute = async (program) => {
  const run = g.runGoWasm as (m: WebAssembly.Module, argv: string[]) => Promise<{ output: string; exitCode: number }>;
  const result = await run(await WebAssembly.compile(program), ['main']);
  return { ...result, timedOut: false };
};

function challenge(code: string, tests: Array<[string, string]>): Challenge {
  return {
    metadata: { track: 1, level: 1, type: 'Build Logic', editableLanguage: 'go', editableFiles: ['solution.go'] },
    task: '', reference: '',
    files: [{ path: 'solution.go', content: code, startContent: code, isEditable: true }],
    tests: tests.map(([input, expected]) => ({ input, expected, description: input })),
  } as unknown as Challenge;
}
const run = (c: Challenge, scratch?: string) => runGoChallenge(c, c.files, scratch, build, execute);

async function quickCases() {
  assert.deepEqual(splitGoInput('c := New(";"); c.Get(func() int { a := 1; return a })'), {
    setup: 'c := New(";");', last: 'c.Get(func() int { a := 1; return a })',
  });

  const code = `package auth

import "fmt"

type Cart struct{ Items []string }

func (c Cart) Add(item string) { c.Items = append(c.Items, item) }

func Expired(exp, now int) bool {
	fmt.Println("checking", exp)
	return now > exp
}

func First(xs []int) int { return xs[0] }
`;
  const c = challenge(code, [
    ['Expired(100, 101)', 'true'],
    ['Expired(100, 100)', 'true'],
    ['c := Cart{}; c.Add("a"); len(c.Items)', '1'],
    ['First(nil)', '0'],
    ['fmt.Sprint("time.Now", Expired(1, 2))', '"time.Nowtrue"'],
    ['Missing(1)', '1'],
    ['the token is empty', 'an error'],
  ]);
  const report = await run(c, 'Expired(1, 2)');
  assert.deepEqual(report.tests.map((t) => t.passed), [true, false, false, false, true, false, null]);
  assert.equal(report.tests[1].actual, 'false');
  assert.equal(report.tests[2].actual, '0');
  assert.match(report.tests[3].error ?? '', /index out of range/);
  assert.match(report.tests[5].error ?? '', /undefined: Missing/);
  assert.equal(report.tests[0].logs[0].text, 'checking 100');
  assert.equal(report.scratchResult?.output, 'true');

  const broken = await run(challenge('package main\n\nfunc F() int {\n\treturn "x"\n}\n', [['F()', '1']]));
  assert.equal(broken.diagnostics[0].file, 'solution.go');
  assert.equal(broken.diagnostics[0].line, 4, 'Compiler line matches the editor line');

  const blocked = await run(challenge('package main\n\nimport "syscall/js"\n\nfunc F() js.Value { return js.Global() }\n', [['F()', '1']]));
  assert.match(blocked.diagnostics[0].message, /syscall\/js/, 'User code cannot reach the browser');
  console.log('--- Go Runner Tests: All checks passed! ---');
}

async function contentFile(file: string): Promise<boolean> {
  const parsed = validateRawChallenge(fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')).challenge;
  if (!parsed) return false;
  const files = parsed.files.filter((f) => !f.isAnswerFile);
  const editable = files.find((f) => f.isEditable);
  const solved = files.map((f) => (f === editable ? { ...f, content: `${parsed.reference.trim()}\n` } : f));
  const ref = await runGoChallenge(parsed, solved, undefined, build, execute);
  const start = await runGoChallenge(parsed, files, undefined, build, execute);
  const ok = ref.passedCount === parsed.tests.length && start.failedCount > 0;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${path.basename(file)} reference ${ref.passedCount}/${parsed.tests.length}, starter fails ${start.failedCount}, ${ref.durationMs}ms`);
  if (!ok) console.log(JSON.stringify({ diagnostics: ref.diagnostics, tests: ref.tests.filter((t) => !t.passed) }, null, 1).slice(0, 1500));
  return ok;
}

async function main() {
  assert.ok(gunzipSync(fs.readFileSync(path.join(publicDir, 'runner', GO_VERSION, 'base.gz'))).length > 0, 'Go files are built');
  if (args.length === 0) return quickCases();
  let failed = 0;
  for (const file of args) if (!(await contentFile(file))) failed++;
  if (failed > 0) throw new Error(`${failed} of ${args.length} failed`);
}

main().then(() => nodeProcess.exit(0), (err) => {
  console.error('[FAIL]', err);
  nodeProcess.exit(1);
});
