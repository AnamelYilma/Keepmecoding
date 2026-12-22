// Copies the TypeScript lib .d.ts files the editor worker needs into public/ts-lib/<version>/.
// Runs before dev and build so the browser loads them same-origin instead of from a CDN.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const tsPkg = require.resolve('typescript/package.json');
const { version } = JSON.parse(readFileSync(tsPkg, 'utf8'));
const libDir = path.join(path.dirname(tsPkg), 'lib');
const outDir = path.join(process.cwd(), 'public', 'ts-lib', version);

// Entry libs must match the worker's compilerOptions.lib.
const ENTRY = ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'];

const seen = new Set();
const queue = [...ENTRY];
while (queue.length) {
  const name = queue.shift();
  if (seen.has(name)) continue;
  seen.add(name);
  const text = readFileSync(path.join(libDir, name), 'utf8');
  for (const m of text.matchAll(/\/\/\/\s*<reference\s+lib="([^"]+)"/g)) {
    queue.push(`lib.${m[1].toLowerCase()}.d.ts`);
  }
}

const files = [...seen].sort();
if (existsSync(path.join(outDir, 'manifest.json'))) {
  console.log(`ts-lib ${version} already present (${files.length} files)`);
} else {
  mkdirSync(outDir, { recursive: true });
  for (const name of files) {
    writeFileSync(path.join(outDir, name), readFileSync(path.join(libDir, name)));
  }
  writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(files));
  console.log(`ts-lib ${version}: copied ${files.length} files to public/ts-lib/${version}`);
}
