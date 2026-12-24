// Runs the real Go typing helper (public/runner/go-guide-worker.js) in Node, with fetch and postMessage replaced.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { CompletionContext } from '@codemirror/autocomplete';
import { EditorState } from '@codemirror/state';
import { staticSource } from '../lib/editor/go';
import { getLanguageExtension } from '../lib/editor/languages';
import { validateRawChallenge } from '../lib/parser/challenge-validator';
import { askGo, startGo, type GoOption } from '../lib/editor/go-worker';
import { GOLANG_CHALLENGES } from '../lib/challenges/data/golang';

const publicDir = path.resolve(__dirname, '../../public');
const g = globalThis as unknown as Record<string, unknown>;
let deliver: (message: { ready?: boolean; failed?: string; result?: unknown; error?: string }) => void = () => {};
const runScript = (file: string) => vm.runInThisContext(fs.readFileSync(path.join(publicDir, file), 'utf8'), { filename: file });
g.self = Object.assign(globalThis, { postMessage: (m: never) => deliver(m) });
g.importScripts = (...files: string[]) => files.forEach(runScript);
g.fetch = async (url: string) => new Response(new Uint8Array(fs.readFileSync(path.join(publicDir, url))));

type Files = Record<string, string>;
interface Answer {
  from: number;
  to: number;
  options: GoOption[];
  signature: string;
  doc: string;
  params: string[];
  active: number;
  prefix: string;
  suffix: string;
}
interface Problem { from: number; to: number; severity: string; message: string; fixes?: { from: number; insert: string; path: string }[] }

function send<T>(kind: string, file: string, pos: number, files: Files): Promise<T> {
  return new Promise((resolve, reject) => {
    deliver = (m) => (m.error ? reject(new Error(m.error)) : resolve(m.result as T));
    void (g.onmessage as (e: unknown) => void)({ data: { id: 1, request: { kind, path: file, pos, files } } });
  });
}
/** Asks at the "|" mark in the code. */
function at<T = Answer>(kind: string, marked: string, others: Files = {}): Promise<T> {
  const pos = marked.indexOf('|');
  assert.ok(pos >= 0);
  return send<T>(kind, 'solution.go', pos, { ...others, 'solution.go': marked.replace('|', '') });
}
const lint = (code: string, others: Files = {}) => send<Problem[]>('lint', 'solution.go', 0, { ...others, 'solution.go': code });
const labels = (a: Answer | null) => (a?.options ?? []).map((o) => o.label);

const USER = `package shop

import (
	"fmt"
	"sync"
)

// User buys things.
type User struct {
	Name string // Name shown on the page
	age  int
	mu   sync.Mutex
}

// Greet says hello.
func (u *User) Greet(greeting string, times int) (string, error) { return fmt.Sprint(greeting, times), nil }
`;

async function main() {
  await new Promise<void>((resolve, reject) => {
    deliver = (m) => (m.ready ? resolve() : reject(new Error(m.failed)));
    runScript('runner/go-guide-worker.js');
  });

  const own = await at('complete', `${USER}\nfunc F(user User) {\n\tuser.|\n}\n`);
  assert.deepEqual(labels(own).sort(), ['Greet', 'Name', 'age', 'mu'], 'Fields and methods of the user\'s own type');
  assert.equal(own.options.find((o) => o.label === 'Greet')?.doc, 'Greet says hello.');
  assert.deepEqual(labels(await at('complete', `${USER}\nfunc F(user User) {\n\tuser.|\n\tx := 1\n\t_ = x\n}\n`)).length, 4, 'Works with code on the next line');
  assert.ok(labels(await at('complete', `${USER}\nfunc F(user User) {\n\tif user.mu.Lo|\n}\n`)).includes('Lock'), 'Standard library methods');
  assert.ok(labels(await at('complete', 'package a\n\nfunc F() { x.| }\n', { 'types.go': 'package a\n\ntype T struct{ Total int }\n\nvar x T\n' })).includes('Total'), 'Types from another file');

  const fields = await at('complete', `${USER}\nvar u = User{Name: "a", |}\n`);
  assert.equal(fields.options.find((o) => o.label === 'age')?.apply, 'age: ');
  assert.ok(!fields.options.some((o) => o.label === 'Name' && o.type === 'property'), 'A field that is already set is left out');

  const words = await at('complete', `${USER}\nfunc F(price int) {\n\ttotal := price\n\t|\n\tlater := 1\n}\n`);
  assert.ok(labels(words).includes('total') && labels(words).includes('price') && labels(words).includes('User'));
  assert.ok(!labels(words).includes('later'), 'A name declared below is not offered');

  const unimported = 'package a\n\nfunc F() {\n\tstrings.Spl|\n}\n';
  const split = (await at('complete', unimported)).options.find((o) => o.label === 'Split');
  assert.ok(split?.doc, 'Standard library docs');
  assert.equal(split.import?.insert, '\n\nimport "strings"');
  assert.equal(split.import?.from, 'package a'.length);

  const emoji = await at('complete', `package a\n\nimport "fmt"\n\n// 😀 é\nvar s = "😀"; var y = fmt.Pri|\n`);
  assert.equal(emoji.from, `package a\n\nimport "fmt"\n\n// 😀 é\nvar s = "😀"; var y = fmt.`.length, 'Offsets count like JavaScript strings');

  const call = await at('signature', `${USER}\nfunc F(user User) {\n\tuser.Greet("hi", |)\n}\n`);
  assert.deepEqual([call.prefix, call.params, call.active], ['Greet(', ['greeting string', 'times int'], 1]);
  assert.match(call.suffix, /string, error/);
  assert.equal(await at('signature', 'package a\n\nfunc F() { G(func() { | }) }\nfunc G(f func()) {}\n'), null, 'No hint inside a function body');

  const hover = await at('hover', `${USER}\nfunc F(user User) {\n\tuser.Gr|eet("hi", 1)\n}\n`);
  assert.match(hover.signature, /Greet\(greeting string, times int\)/);
  assert.equal(hover.doc, 'Greet says hello.');

  assert.deepEqual(await lint(USER), [], 'Good code has no errors');
  const wrong = 'package a\n\nfunc F() int {\n\treturn "x"\n}\n';
  const [typeError] = await lint(wrong);
  assert.equal(wrong.slice(typeError.from, typeError.to), '"x"');
  assert.equal(typeError.severity, 'error');
  const [missing] = await lint('package a\n\nfunc F() string { return strings.ToUpper("a") }\n');
  assert.equal(missing.fixes?.[0].path, 'strings');
  assert.equal((await lint('package a\n\nfunc F() {\n\tx := 1\n}\n'))[0].severity, 'warning');
  assert.match((await lint('package a\n\nimport "github.com/x/y"\n\nvar _ = y.Z\n'))[0].message, /cannot be used here/);
  assert.match((await lint('package a\n\nfunc F( {\n'))[0].message, /expected/);

  // Half-typed code must never break the helper: cut a real file at many places.
  for (let end = 0; end < USER.length; end += 7) {
    for (const kind of ['complete', 'signature', 'hover', 'lint']) await send(kind, 'solution.go', end, { 'solution.go': USER.slice(0, end) });
  }
  for (const code of ['', '\n', 'x', 'package', 'package a.', 'type T struct { T }\nvar t T', 'type A = A', 'func F[T any](t T) { t. }']) {
    for (const kind of ['complete', 'signature', 'hover', 'lint']) await send(kind, 'solution.go', code.length, { 'solution.go': code });
  }

  // Built-in challenges: a correct solution must not show errors.
  const slow: number[] = [];
  const bad: string[] = [];
  let count = 0;
  for (const { id, raw } of GOLANG_CHALLENGES) {
    const c = validateRawChallenge(raw).challenge;
    assert.ok(c, id);
    const goFiles = c.files.filter((f) => f.path.endsWith('.go') && !f.path.endsWith('_test.go') && !f.isAnswerFile);
    const editable = goFiles.find((f) => f.isEditable);
    if (!editable) continue;
    const files = Object.fromEntries(goFiles.map((f) => [f.path, f === editable ? c.reference : f.content]));
    const start = performance.now();
    const found = await send<Problem[]>('lint', editable.path, 0, files);
    slow.push(performance.now() - start);
    count++;
    if (found.some((d) => d.severity === 'error')) bad.push(`${id}: ${found.map((d) => d.message).join(" / ")}`);
  }
  if (process.argv.includes('--verbose')) console.log({ count, slowestMs: Math.max(...slow), bad });
  assert.ok(count > 0, 'Challenges were checked');
  assert.deepEqual(bad, [], 'Correct solutions show no errors');

  // Built-in list used while the helper loads.
  const text = 'package a\n\nfunc F() { strings.Sp';
  const state = EditorState.create({ doc: text, extensions: [getLanguageExtension('a.go')!] });
  const fallback = staticSource(new CompletionContext(state, text.length, false));
  assert.ok(fallback?.options.some((o) => o.label === 'Split'), 'strings.Sp suggests Split without the helper');
  // A helper that never answers is stopped, and after two times it stays off. The editor then uses its built-in list.
  let made = 0;
  let stopped = 0;
  g.Worker = class {
    onmessage?: (e: { data: unknown }) => void;
    constructor() {
      made++;
      queueMicrotask(() => this.onmessage?.({ data: { ready: true } }));
    }
    postMessage() {}
    terminate() { stopped++; }
  };
  const realTimeout = globalThis.setTimeout;
  g.setTimeout = (fn: () => void, ms: number) => realTimeout(fn, ms / 100);
  const ask = () => askGo('lint', { path: 'a.go', pos: 0, files: { 'a.go': '' } });
  await assert.rejects(ask, /stopped answering/);
  await assert.rejects(ask, /stopped answering/);
  await assert.rejects(startGo, /stopped answering/);
  assert.deepEqual([made, stopped], [2, 2]);
  g.setTimeout = realTimeout;
  console.log('--- Go Guide Tests: All checks passed! ---');
}

main().then(() => process.exit(0), (err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
