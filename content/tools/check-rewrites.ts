// Fast check for one rewrite pack. Usage: npx tsx content/tools/check-rewrites.ts <pack 1-6 | file...>
// Reports each file as OK, OLD (not rewritten yet) or FIX, with the reason.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';

const BASE = 'content/short-explanations';
const args = process.argv.slice(2);
const files = /^\d$/.test(args[0] ?? '')
  ? readFileSync(`content/packs/pack-${args[0]}.txt`, 'utf8').split(/\r?\n/).filter(Boolean)
  : args;
if (files.length === 0) throw new Error('Give a pack number or file paths.');

const clean = (text: string) => text.replace(/\r\n/g, '\n');
// Everything except the task text and the summary line must stay the same.
const locked = (text: string) =>
  clean(text).replace(/---TASK---\n[\s\S]*?\n(?=---[A-Z])/, '---TASK---\n').replace(/^summary:.*\n/m, '').trimEnd();
const tokens = (line: string) => line.replace(/\/\/ prints:.*/, '').match(/\w+|[^\s\w]/g) ?? [];

function likeness(a: string[], b: string[]): number {
  let row = new Array<number>(b.length + 1).fill(0);
  for (const x of a) {
    const next = [0];
    b.forEach((y, j) => next.push(x === y ? row[j] + 1 : Math.max(row[j + 1], next[j])));
    row = next;
  }
  return row[b.length] / Math.max(a.length, b.length);
}

const done: string[] = [];
const problems = new Map<string, string[]>();
let old = 0;
for (const file of files) {
  const text = existsSync(file) ? clean(readFileSync(file, 'utf8')) : '';
  const task = text.split('---TASK---\n')[1]?.split(/\n---[A-Z]/)[0] ?? '';
  if (text && !task.includes('THE PROBLEM:')) {
    old++;
    console.log(`OLD  ${file}`);
    continue;
  }
  done.push(file);
  const found: string[] = [];
  const before = execFileSync('git', ['show', `${BASE}:${file}`], { encoding: 'utf8', maxBuffer: 1e7 });
  if (locked(before) !== locked(text)) found.push('something outside the task text and summary changed');

  const reference = text.split(/---REFERENCE[^\n]*---\n/)[1] ?? '';
  const starter = new Set((text.split('---REFERENCE')[0].split(/\n---FILE/).slice(1).join('\n')).split('\n').map((l) => l.trim()));
  const answer = reference.split('\n').map((l) => l.trim()).filter((l) => !starter.has(l)).map(tokens);
  const idea = task.split('NEW IDEA:')[1]?.split(/\n(?:WORDS|HINTS):/)[0] ?? '';
  for (const line of idea.split('\n').filter((l) => l.startsWith('    '))) {
    const t = tokens(line);
    if (t.length >= 12 && answer.some((a) => likeness(t, a) >= 0.8)) found.push(`NEW IDEA line is almost the solution: ${line.trim()}`);
  }
  problems.set(file, found);
}

if (done.length > 0) {
  const run = spawnSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'content/tools/gate.ts', ...done], { encoding: 'utf8', maxBuffer: 1e8 });
  const output = run.stdout + run.stderr;
  for (const file of done) {
    const at = output.indexOf(`OK   ${basename(file)}`);
    if (at < 0) problems.get(file)?.push('gate failed: run gate.ts on this file with --verbose');
    else if (output.slice(at).split(/\n(?=OK |FAIL)/)[0].includes('Old long layout')) problems.get(file)?.push('old layout');
  }
}
let bad = 0;
for (const [file, found] of problems) {
  if (found.length > 0) bad++;
  console.log(`${found.length > 0 ? 'FIX ' : 'OK  '} ${file}${found.map((f) => `\n     - ${f}`).join('')}`);
}
console.log(`\n${done.length - bad} of ${files.length} good, ${bad} to fix, ${old} not started`);
process.exit(bad + old > 0 ? 1 : 0);
