import { languageForPath } from '../languages';
import { GO_BUILTINS, GO_PACKAGES_BY_NAME, GO_STDLIB } from '../go-stdlib';
import { missingImports } from '../go';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`[FAIL] ${message}`);
    throw new Error(message);
  }
  console.log(`[PASS] ${message}`);
}

console.log('--- Verifying extension to language mapping ---');
const cases: [string, string | null][] = [
  ['src/a.ts', 'ts'],
  ['App.TSX', 'tsx'],
  ['index.js', 'js'],
  ['lib.mjs', 'js'],
  ['view.jsx', 'jsx'],
  ['main.py', 'python'],
  ['solution.go', 'go'],
  ['src/lib.rs', 'rust'],
  ['src/Auth.php', 'php'],
  ['page.htm', 'html'],
  ['site.scss', 'css'],
  ['README.md', null],
  ['Makefile', null],
];
for (const [path, lang] of cases) {
  assert(languageForPath(path) === lang, `${path} -> ${lang}`);
}

console.log('--- Verifying Go stdlib data shape ---');
const required = ['fmt', 'strings', 'strconv', 'errors', 'sort', 'slices', 'maps', 'math', 'time', 'sync', 'context', 'net/http', 'encoding/json', 'io', 'os', 'bytes', 'unicode'];
for (const path of required) {
  assert(GO_STDLIB.some((p) => p.path === path), `package ${path} present`);
}
for (const pkg of GO_STDLIB) {
  const names = new Set<string>();
  for (const m of [...pkg.members]) {
    const where = `${pkg.path}.${m.name}`;
    if (!m.name || !m.signature || !m.doc) assert(false, `${where} has name, signature and doc`);
    if (names.has(m.name)) assert(false, `${where} is not duplicated`);
    names.add(m.name);
    if (m.kind === 'func' && !m.signature.startsWith(`func ${m.name}`)) assert(false, `${where} signature starts with "func ${m.name}"`);
  }
}
assert(true, 'every Go stdlib member has name, signature and doc, no duplicates');
for (const b of ['len', 'cap', 'append', 'make', 'new', 'delete', 'copy', 'panic', 'recover', 'min', 'max', 'clear']) {
  assert(GO_BUILTINS.some((m) => m.name === b && m.signature && m.doc), `builtin ${b} present`);
}
assert(GO_PACKAGES_BY_NAME.get('http')?.path === 'net/http', 'http resolves to net/http');

console.log('--- Verifying Go missing-import check ---');
const code = (text: string) => missingImports(text, () => true).map((d) => text.slice(d.from, d.to));
assert(code('package main\nfunc f() { strings.ToLower("A") }').join() === 'strings', 'flags strings.X without import');
assert(code('package main\nimport "strings"\nfunc f() { strings.ToLower("A") }').length === 0, 'no flag when imported');
assert(code('package main\nimport (\n\t"net/http"\n)\nfunc f() { http.Error(nil, "", 1) }').length === 0, 'grouped import of net/http counts');
assert(code('package main\nfunc f(time Clock) { time.Now() }').length === 0, 'parameter named like a package is not flagged');
assert(code('package main\nfunc f() { json := Codec{}; json.Encode() }').length === 0, 'local named like a package is not flagged');
assert(code('package main\nfunc f() { foo.Bar() }').length === 0, 'unknown package is not flagged');
assert(code('package main\nfunc f() { fmt.Println(); fmt.Printf("") }').length === 1, 'reports each package once');

console.log('--- All editor guidance checks passed ---');
