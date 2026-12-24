// Keep Me Coding - Go test program
// Turns a Go challenge into one runnable program and reads its results back. Challenges are only parts of a project, so
// this adds the missing part: one generated file per test case, and an init function that calls them and prints results.

import type { ChallengeFile, ChallengeTest } from '../types/challenge';
import type { ConsoleLogEntry, LocalRunDiagnostic, LocalTestCaseResult } from './local-runner';

export interface GoProgram {
  /** Source files by path. Every file is in package main. */
  files: Record<string, string>;
  imports: string[];
}

/** Tests to leave out of the program because their own code does not compile, with the compiler's message. */
export type SkippedTests = Map<number, { message: string; syntax: boolean }>;

const MARK = '\u0001KMC';
const TEST_FILE = /^kmc_test_(\d+)\.go$/;

/** Splits "a := New(); a.Get()" into its setup statements and the last expression, ignoring ; inside strings and brackets. */
export function splitGoInput(input: string): { setup: string; last: string } {
  const text = input.trim().replace(/;+\s*$/, '');
  let depth = 0;
  let quote = '';
  let cut = -1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === '\\' && quote !== '`') i++;
      else if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'" || ch === '`') quote = ch;
    else if ('([{'.includes(ch)) depth++;
    else if (')]}'.includes(ch)) depth--;
    else if ((ch === ';' || ch === '\n') && depth === 0) cut = i;
  }
  return { setup: text.slice(0, cut + 1), last: text.slice(cut + 1).trim() };
}

function parseImports(source: string): string[] {
  const names: string[] = [];
  for (const m of source.matchAll(/^import\s+(?:[\w.]+\s+)?"([^"]+)"/gm)) names.push(m[1]);
  for (const block of source.matchAll(/^import\s*\(([\s\S]*?)^\s*\)/gm)) {
    const code = block[1].replace(/\/\/.*$/gm, '');
    for (const m of code.matchAll(/"([^"]+)"/g)) names.push(m[1]);
  }
  return names;
}

// Packages a test case may use even when the solution does not import them.
const TEST_IMPORTS = ['bytes', 'context', 'encoding/json', 'errors', 'fmt', 'io', 'net/http', 'reflect', 'strings', 'time'];

/** Import lines a test case needs, such as fmt for fmt.Errorf(...). Unused imports do not compile in Go. */
function testCaseImports(code: string, available: string[]): string {
  const bare = code.replace(/"(?:\\.|[^"\\])*"|`[^`]*`/g, '""');
  const seen = new Set<string>();
  return available
    .filter((path) => {
      const name = path.split('/').pop()!;
      if (seen.has(name) || !new RegExp(`(?<![\\w.)\\]])${name}\\.[A-Z]`).test(bare)) return false;
      seen.add(name);
      return true;
    })
    .map((path) => `import "${path}"\n`)
    .join('');
}

const isJson = (text: string) => {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
};

export function buildGoProgram(
  files: ChallengeFile[],
  tests: ChallengeTest[],
  scratch?: string,
  skipped: SkippedTests = new Map()
): GoProgram {
  const sources: Record<string, string> = {};
  let hasMain = false;
  for (const file of files) {
    if (file.isAnswerFile || !file.path.endsWith('.go') || file.path.endsWith('_test.go')) continue;
    // One program needs one package. The line count stays the same, so compiler line numbers still match the editor.
    sources[file.path] = file.content.replace(/^package\s+\w+/m, 'package main') + '\n';
    if (/^func main\(\)/m.test(file.content)) hasMain = true;
  }

  const available = [...new Set([...Object.values(sources).flatMap(parseImports), ...TEST_IMPORTS])];
  const calls: string[] = [];
  const addCase = (index: number, input: string, expected?: string) => {
    if (skipped.has(index)) return;
    const { setup, last } = splitGoInput(input);
    sources[`kmc_test_${index}.go`] = `package main\n\n${testCaseImports(input, available)}\nfunc kmcTest${index}() any {\n${setup}\nreturn kmcValue(${last})\n}\n`;
    calls.push(`\tkmcRun(${index}, kmcTest${index}, ${JSON.stringify(expected ?? '')})`);
  };
  tests.forEach((t, index) => addCase(index, t.input, isJson(t.expected.trim()) ? t.expected.trim() : undefined));
  if (scratch) addCase(tests.length, scratch);

  // Runs from init, after the user's own init functions, so a challenge that already has func main also works.
  sources['zz_kmc_run.go'] = `package main

import (
	kmcjson "encoding/json"
	kmcfmt "fmt"
	kmcos "os"
	kmcreflect "reflect"
)

func kmcValue(v ...any) any {
	if len(v) == 1 {
		return v[0]
	}
	return v
}

func kmcPrint(n int, status string, value string) {
	b, _ := kmcjson.Marshal(map[string]string{"status": status, "value": value})
	kmcfmt.Printf("${'\\x01'}KMC %d %s\\n", n, b)
}

func kmcRun(n int, f func() any, want string) {
	defer func() {
		if r := recover(); r != nil {
			kmcPrint(n, "panic", kmcfmt.Sprint(r))
		}
	}()
	got := f()
	b, err := kmcjson.Marshal(got)
	text := string(b)
	if e, ok := got.(error); ok && e != nil {
		text = e.Error()
	} else if err != nil {
		text = kmcfmt.Sprintf("%+v", got)
	}
	if want == "" || err != nil {
		kmcPrint(n, "value", text)
		return
	}
	var g, w any
	_ = kmcjson.Unmarshal(b, &g)
	_ = kmcjson.Unmarshal([]byte(want), &w)
	if kmcreflect.DeepEqual(g, w) {
		kmcPrint(n, "pass", text)
	} else {
		kmcPrint(n, "fail", text)
	}
}

func init() {
${calls.join('\n')}
${calls.length > 0 || !hasMain ? '\tkmcos.Exit(0)' : '\t_ = kmcos.Exit'}
}
${hasMain ? '' : '\nfunc main() {}\n'}`;

  return { files: sources, imports: [...new Set(Object.values(sources).flatMap(parseImports))] };
}

/** Sorts compiler output into problems in the user's files and problems in the test cases themselves. */
export function parseGoErrors(output: string): { diagnostics: LocalRunDiagnostic[]; tests: SkippedTests } {
  const diagnostics: LocalRunDiagnostic[] = [];
  const tests: SkippedTests = new Map();
  for (const line of output.split('\n')) {
    const m = line.match(/^\/work\/(.+?\.go):(\d+)(?::\d+)?: (.+)$/);
    if (!m) continue;
    const test = m[1].match(TEST_FILE);
    if (!test) diagnostics.push({ file: m[1], line: Number(m[2]), message: m[3], severity: 'error' });
    else if (!tests.has(Number(test[1]))) tests.set(Number(test[1]), { message: m[3], syntax: m[3].startsWith('syntax error') });
  }
  return { diagnostics, tests };
}

export interface GoRunOutcome {
  output: string;
  exitCode: number;
  timedOut: boolean;
}

export function readGoResults(
  outcome: GoRunOutcome,
  tests: ChallengeTest[],
  skipped: SkippedTests
): { tests: LocalTestCaseResult[]; logs: ConsoleLogEntry[]; scratch?: { output?: string; error?: string }; crash?: string } {
  const found = new Map<number, { status: string; value: string; logs: ConsoleLogEntry[] }>();
  const allLogs: ConsoleLogEntry[] = [];
  let pending: ConsoleLogEntry[] = [];
  for (const line of outcome.output.split('\n')) {
    // The marker can follow text the user printed without a newline.
    const at = line.indexOf(MARK);
    const text = at === -1 ? line : line.slice(0, at);
    if (text.trim()) {
      const entry: ConsoleLogEntry = { level: 'log', text };
      pending.push(entry);
      allLogs.push(entry);
    }
    const m = at === -1 ? null : line.slice(at + MARK.length).match(/^ (\d+) (\{.*\})$/);
    if (!m) continue;
    const { status, value } = JSON.parse(m[2]) as { status: string; value: string };
    found.set(Number(m[1]), { status, value, logs: pending });
    pending = [];
  }

  const crash = outcome.timedOut
    ? 'Stopped: your code took too long. Look for a loop that never ends, or a goroutine that waits forever.'
    : outcome.exitCode !== 0
      ? pending.find((l) => /^(panic|fatal error):/.test(l.text))?.text ?? `The program stopped early (exit code ${outcome.exitCode}).`
      : undefined;

  const results = tests.map((t, index): LocalTestCaseResult => {
    const common = { index, description: t.description || `Test ${index + 1}`, input: t.input, expected: t.expected, logs: [] };
    const skip = skipped.get(index);
    // A test written as plain words is not code, so it can only be read, not run.
    if (skip) return skip.syntax ? { ...common, passed: null } : { ...common, passed: false, error: skip.message };
    const r = found.get(index);
    if (!r) return { ...common, passed: false, error: crash ?? 'This test did not finish.' };
    if (r.status === 'panic') return { ...common, logs: r.logs, passed: false, error: `panic: ${r.value}` };
    return { ...common, logs: r.logs, actual: r.value, passed: r.status === 'value' ? null : r.status === 'pass' };
  });

  const s = found.get(tests.length);
  const badScratch = skipped.get(tests.length);
  const scratch = badScratch
    ? { error: badScratch.message }
    : s
      ? s.status === 'panic' ? { error: `panic: ${s.value}` } : { output: s.value }
      : { error: crash ?? 'This expression did not finish.' };
  return { tests: results, logs: allLogs, scratch, crash };
}
