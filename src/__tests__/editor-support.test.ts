import assert from 'node:assert/strict';
import { EditorState } from '@uiw/react-codemirror';
import { SAMPLE_CHALLENGES } from '../lib/sample-challenges';
import { validateRawChallenge } from '../lib/parser/challenge-validator';
import { detectEditorLanguageKey, getLanguageExtension } from '../lib/editor/languages';
import { extractCrossFileSymbols } from '../lib/editor/crossFileSymbols';
import { collectSyntaxDiagnostics } from '../lib/editor/syntaxLinter';
import {
  lookupHoverEntry,
  resolveCompletionsForContext,
} from '../lib/editor/languageIntelligence';
import type { ChallengeFile } from '../lib/types/challenge';

function run() {
  console.log('--- Starting Editor Support Tests (M2 + M1) ---');

  // M2: Language extensions
  const expectedMap: Array<[string, string]> = [
    ['src/solution.ts', 'ts'],
    ['src/App.tsx', 'ts'],
    ['src/index.js', 'js'],
    ['src/app.py', 'python'],
    ['src/main.go', 'go'],
    ['src/main.rs', 'rust'],
    ['src/solution.php', 'php'],
    ['migrations/001.sql', 'sql'],
    ['index.html', 'html'],
    ['styles.css', 'css'],
  ];

  for (const [filePath, expectedKey] of expectedMap) {
    assert.equal(detectEditorLanguageKey(filePath), expectedKey, `Detects language key for ${filePath}`);
    const ext = getLanguageExtension(filePath);
    assert.ok(ext, `Returns CodeMirror LanguageSupport for ${filePath}`);
    assert.ok(ext.language, `LanguageSupport exposes Lezer language for ${filePath}`);
  }

  assert.equal(detectEditorLanguageKey('README.md'), null, 'Returns null for unsupported extension');
  assert.equal(getLanguageExtension('README.md'), undefined, 'Returns undefined for unsupported extension');

  let builtInFileCount = 0;
  for (const sample of SAMPLE_CHALLENGES) {
    const parsed = validateRawChallenge(sample.raw).challenge;
    assert.ok(parsed, `Built-in challenge ${sample.id} parses`);
    for (const file of parsed.files) {
      if (file.isAnswerFile) continue;
      builtInFileCount++;
      const langExt = getLanguageExtension(file.path);
      assert.ok(langExt, `Built-in file ${sample.id}:${file.path} has syntax highlighting`);
    }
  }
  assert.ok(builtInFileCount >= 60, `Verified ${builtInFileCount} built-in challenge files have highlighting`);

  // M1: Stdlib member completions & hover docs across TS/JS, Python, Go, Rust, PHP
  const goStrings = resolveCompletionsForContext('go', '  parts := strings.Sp', []);
  assert.ok(goStrings && goStrings.entries.some((e) => e.label === 'Split'), 'Go strings.Sp suggests Split');
  assert.equal(goStrings?.fromOffset, '  parts := strings.'.length);

  const goHover = lookupHoverEntry('go', '  parts := strings.Split(s, ",")', 20, []);
  assert.ok(goHover && goHover.entry.signature.includes('strings.Split'), 'Go hover returns signature + doc');

  const pyJson = resolveCompletionsForContext('python', 'data = json.lo', []);
  assert.ok(pyJson && pyJson.entries.some((e) => e.label === 'loads'), 'Python json.lo suggests loads');

  const pyHover = lookupHoverEntry('python', 'data = json.loads(raw)', 14, []);
  assert.ok(pyHover && pyHover.entry.doc.length > 5, 'Python hover returns doc');

  const tsPromise = resolveCompletionsForContext('ts', 'await Promise.allS', []);
  assert.ok(tsPromise && tsPromise.entries.some((e) => e.label === 'allSettled'), 'TS Promise.allS suggests allSettled');

  const tsInstance = resolveCompletionsForContext('ts', 'items.flat', []);
  assert.ok(tsInstance && tsInstance.entries.some((e) => e.label === 'flatMap'), 'TS instance completion includes flatMap');

  const rustVec = resolveCompletionsForContext('rust', 'let mut v = Vec::ne', []);
  assert.ok(rustVec && rustVec.entries.some((e) => e.label === 'new'), 'Rust Vec::ne suggests new');

  const phpGlobal = resolveCompletionsForContext('php', '$ok = hash_eq', []);
  assert.ok(phpGlobal && phpGlobal.entries.some((e) => e.label === 'hash_equals'), 'PHP global completion suggests hash_equals');

  // M1: Cross-file symbol extraction from read-only companion files
  const files: ChallengeFile[] = [
    {
      path: 'src/solution.ts',
      content: 'export function solve() {}',
      startContent: 'export function solve() {}',
      isEditable: true,
    },
    {
      path: 'src/types.ts',
      content: [
        'export interface RoutePolicy {',
        '  requireAuth: boolean;',
        '}',
        'export type AccessReason = "ALLOW" | "DENY";',
        'export function evaluateDefault(policy: RoutePolicy): boolean { return true; }',
      ].join('\n'),
      startContent: '',
      isEditable: false,
    },
  ];

  const crossSymbols = extractCrossFileSymbols(files, 'src/solution.ts');
  assert.ok(crossSymbols.some((s) => s.label === 'RoutePolicy' && s.owner === 'types.ts'), 'Extracts interface from read-only file');
  assert.ok(crossSymbols.some((s) => s.label === 'AccessReason'), 'Extracts type alias from read-only file');
  assert.ok(crossSymbols.some((s) => s.label === 'evaluateDefault'), 'Extracts function from read-only file');
  assert.ok(!crossSymbols.some((s) => s.label === 'solve'), 'Excludes symbols from active file');

  const crossHover = lookupHoverEntry('ts', 'function check(p: RoutePolicy) {}', 20, crossSymbols);
  assert.ok(crossHover && crossHover.entry.label === 'RoutePolicy', 'Hover shows cross-file symbol signature');

  // M1: Lezer syntax error detection via @codemirror/lint
  const invalidSnippets: Array<[string, string]> = [
    ['src/bad.ts', 'export function broken( { return ;'],
    ['src/bad.py', 'def broken(:\n  pass'],
    ['src/bad.go', 'package main\nfunc broken( {'],
    ['src/bad.rs', 'fn broken( -> {'],
    ['src/bad.php', '<?php\nfunction broken( {'],
  ];

  for (const [filePath, code] of invalidSnippets) {
    const langExt = getLanguageExtension(filePath);
    assert.ok(langExt, `Language extension exists for ${filePath}`);
    const state = EditorState.create({ doc: code, extensions: [langExt] });
    const diags = collectSyntaxDiagnostics(state);
    assert.ok(diags.length > 0, `Lezer detects syntax error in ${filePath}`);
    assert.equal(diags[0].severity, 'error');
  }

  const validState = EditorState.create({
    doc: 'export function ok(x: number): number { return x + 1; }',
    extensions: [getLanguageExtension('src/ok.ts')!],
  });
  assert.equal(collectSyntaxDiagnostics(validState).length, 0, 'Valid TS code produces zero syntax errors');

  console.log('--- Editor Support Tests (M2 + M1): All checks passed! ---');
}

run();
