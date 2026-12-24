// Builds the Go toolchain the browser runner uses: the real Go compiler and linker as WebAssembly, plus the compiled
// standard library. Needs Go installed. Output is committed, because the deploy machine has no Go.
// Run it by hand after a Go upgrade: node scripts/build-go-runner.mjs
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const env = { ...process.env, GOOS: 'js', GOARCH: 'wasm', GOFLAGS: '-trimpath', GOTOOLCHAIN: 'local' };
const go = (...args) => execFileSync('go', args, { env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();

// Packages a challenge may import. syscall/js is left out on purpose: user code must not reach the browser.
const PACKAGES = `bufio bytes cmp container/heap container/list container/ring context crypto/hmac crypto/md5 crypto/rand
crypto/sha1 crypto/sha256 crypto/sha512 crypto/subtle database/sql embed encoding/base64 encoding/binary encoding/csv encoding/hex
encoding/json encoding/xml errors flag fmt hash hash/crc32 hash/fnv html html/template io io/fs iter log log/slog maps math
math/big math/bits math/rand math/rand/v2 mime mime/multipart net net/http net/http/httptest net/mail net/netip net/url os
os/signal path path/filepath reflect regexp runtime runtime/debug slices sort strconv strings sync sync/atomic syscall testing
text/tabwriter text/template time unicode unicode/utf16 unicode/utf8 unique`.split(/\s+/);
// Needed by every run (see src/lib/runner/go-program.ts), so they ship as one file.
const BASE = ['encoding/json', 'fmt', 'os', 'reflect', 'runtime'];

const root = process.cwd();
const version = go('env', 'GOVERSION');
const goRoot = go('env', 'GOROOT');
const runnerDir = path.join(root, 'public', 'runner');
const outDir = path.join(runnerDir, version);
const tmp = mkdtempSync(path.join(os.tmpdir(), 'go-runner-'));

for (const name of readdirSync(runnerDir)) {
  if (/^go\d/.test(name)) rmSync(path.join(runnerDir, name), { recursive: true });
}
mkdirSync(path.join(outDir, 'pkg'), { recursive: true });

let total = 0;
const writeGz = (name, data) => {
  const gz = gzipSync(data, { level: 9 });
  total += gz.length;
  writeFileSync(path.join(outDir, name), gz);
};

try {
  for (const tool of ['compile', 'link']) {
    const file = path.join(tmp, `${tool}.wasm`);
    go('build', '-ldflags=-s -w', '-o', file, `cmd/${tool}`);
    writeGz(`${tool}.wasm.gz`, readFileSync(file));
  }

  const list = go('list', '-export', '-deps', '-f', '{{.ImportPath}}|{{.Export}}|{{join .Deps " "}}', ...PACKAGES)
    .split('\n')
    .map((line) => line.trim().split('|'));
  const exportFile = new Map(list.filter(([, file]) => file).map(([name, file]) => [name, file]));
  const deps = new Map(list.map(([name, , d]) => [name, d.split(' ').filter((p) => exportFile.has(p))]));

  const base = [...new Set(BASE.flatMap((p) => [p, ...deps.get(p)]))].sort();
  const baseIndex = {};
  const chunks = [];
  let offset = 0;
  for (const name of base) {
    const data = readFileSync(exportFile.get(name));
    baseIndex[name] = [offset, data.length];
    offset += data.length;
    chunks.push(data);
  }
  writeGz('base.gz', Buffer.concat(chunks));

  const packages = {};
  for (const name of exportFile.keys()) {
    if (baseIndex[name]) continue;
    packages[name] = deps.get(name).filter((p) => !baseIndex[p]);
    writeGz(path.join('pkg', `${name.replaceAll('/', '-')}.a.gz`), readFileSync(exportFile.get(name)));
  }
  // Only these may be imported by user code; the rest are internal dependencies.
  const importable = PACKAGES.filter((p) => exportFile.has(p));
  writeFileSync(path.join(outDir, 'index.json'), JSON.stringify({ importable, base: baseIndex, packages }));
  copyFileSync(path.join(goRoot, 'lib', 'wasm', 'wasm_exec.js'), path.join(outDir, 'wasm_exec.js'));
  copyFileSync(path.join(goRoot, 'LICENSE'), path.join(outDir, 'LICENSE'));
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

console.log(`Go runner ${version}: ${(total / 1e6).toFixed(1)} MB in ${path.relative(root, outDir)}`);
