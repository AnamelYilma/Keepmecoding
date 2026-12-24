// Builds the Go typing helper for the editor: Go's own type checker as WebAssembly, plus the types and docs of the
// standard library. Needs Go installed. Output is committed, because the deploy machine has no Go.
// Run it by hand after a change in scripts/go-guide or a Go upgrade (after build-go-runner.mjs):
// node scripts/build-go-guide.mjs
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const wasmEnv = { ...process.env, GOOS: 'js', GOARCH: 'wasm', GOFLAGS: '-trimpath', GOTOOLCHAIN: 'local' };
const go = (args, env = wasmEnv) => execFileSync('go', args, { env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();

const root = process.cwd();
const runnerDir = path.join(root, 'public', 'runner');
const outDir = path.join(runnerDir, 'go-guide');
const version = go(['env', 'GOVERSION']);
const goRoot = go(['env', 'GOROOT']);
if (!readdirSync(runnerDir).includes(version)) throw new Error(`Run scripts/build-go-runner.mjs first: no runner for ${version}`);
// The same packages Run accepts, so a suggestion always works.
const { importable } = JSON.parse(readFileSync(path.join(runnerDir, version, 'index.json'), 'utf8'));

/** Keeps only the type information of a compiled package. The machine code after it is not needed. */
function typesOnly(file) {
  const data = readFileSync(file);
  const header = 8 + 60;
  if (data.toString('latin1', 8, 17) !== '__.PKGDEF') throw new Error(`Unexpected package file: ${file}`);
  return data.subarray(0, header + Number(data.toString('latin1', 8 + 48, 8 + 58)));
}

const tmp = mkdtempSync(path.join(os.tmpdir(), 'go-guide-'));
let total = 0;
const writeGz = (name, data) => {
  const gz = gzipSync(data, { level: 9 });
  total += gz.length;
  writeFileSync(path.join(outDir, name), gz);
};

try {
  mkdirSync(outDir, { recursive: true });
  const wasm = path.join(tmp, 'guide.wasm');
  go(['build', '-ldflags=-s -w', '-o', wasm, 'scripts/go-guide/main.go']);
  writeGz('guide.wasm.gz', readFileSync(wasm));

  const packages = {};
  const chunks = [];
  let offset = 0;
  for (const line of go(['list', '-export', '-f', '{{.ImportPath}}|{{.Export}}', ...importable]).split('\n')) {
    const [name, file] = line.trim().split('|');
    const data = typesOnly(file);
    packages[name] = [offset, data.length];
    offset += data.length;
    chunks.push(data);
  }
  writeGz('packages.gz', Buffer.concat(chunks));
  const docs = JSON.parse(go(['run', 'scripts/go-guide/docs/main.go', ...importable], { ...process.env, GOTOOLCHAIN: 'local' }));
  writeGz('meta.json.gz', JSON.stringify({ packages, docs }));
  copyFileSync(path.join(goRoot, 'lib', 'wasm', 'wasm_exec.js'), path.join(outDir, 'wasm_exec.js'));
  copyFileSync(path.join(goRoot, 'LICENSE'), path.join(outDir, 'LICENSE'));
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

console.log(`Go guide ${version}: ${(total / 1e6).toFixed(1)} MB in ${path.relative(root, outDir)}`);
