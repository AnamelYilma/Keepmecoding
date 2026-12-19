/**
 * Copy reviewed rewrites from content/legacy/<id>.txt into the built-in data files.
 * Replaces each entry's raw text, track, type and label in place, keeping array order and comments.
 *
 *   npx tsx content/tools/swap-legacy.ts            (dry run: prints what changes)
 *   npx tsx content/tools/swap-legacy.ts --write    (edits the data files)
 */
import fs from 'node:fs';
import path from 'node:path';
import { validateRawChallenge } from '../../src/lib/parser/challenge-validator';

const write = process.argv.includes('--write');
const root = path.join(__dirname, '..', '..');
const legacyDir = path.join(root, 'content', 'legacy');
const dataFiles = {
  typescript: path.join(root, 'src/lib/challenges/data/typescript.ts'),
  go: path.join(root, 'src/lib/challenges/data/golang.ts'),
};
// The old Go id held a retry backoff challenge; its rewrite ships under the new id.
const renames: Record<string, string> = { 'go-l4-retry-backoff': 'go-l4-field-validator-touched' };

const escapeTemplate = (s: string) => s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
const quote = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

/** Index of the closing backtick of a template literal whose body starts at `from`. */
function templateEnd(src: string, from: number): number {
  for (let i = from; i < src.length; i++) {
    if (src[i] === '\\') { i++; continue; }
    if (src[i] === '`') return i;
  }
  throw new Error('unterminated template literal');
}

const sources: Record<string, string> = {
  typescript: fs.readFileSync(dataFiles.typescript, 'utf8'),
  go: fs.readFileSync(dataFiles.go, 'utf8'),
};

let failed = false;
for (const file of fs.readdirSync(legacyDir).filter((f) => f.endsWith('.txt')).sort()) {
  const newId = file.replace(/\.txt$/, '');
  const oldId = renames[newId] ?? newId;
  const lang = newId.startsWith('go-') ? 'go' : 'typescript';
  const raw = fs.readFileSync(path.join(legacyDir, file), 'utf8');
  const parsed = validateRawChallenge(raw);
  if (!parsed.valid || !parsed.challenge) {
    console.error(`INVALID ${file}: ${parsed.errors.join('; ')}`);
    failed = true;
    continue;
  }
  const { track, level, type, title } = parsed.challenge.metadata;
  const langLabel = lang === 'go' ? 'Go' : 'TypeScript';

  let src = sources[lang];
  const idAt = src.indexOf(`id: '${oldId}',`);
  if (idAt < 0) {
    console.error(`MISSING ${oldId} in ${lang} data file`);
    failed = true;
    continue;
  }
  const rawKey = src.indexOf('raw: `', idAt);
  const bodyStart = rawKey + 'raw: `'.length;
  const bodyEnd = templateEnd(src, bodyStart);
  const head = src.slice(idAt, rawKey)
    .replace(`id: '${oldId}',`, `id: '${newId}',`)
    .replace(/label: '(?:[^'\\]|\\.)*',/, `label: ${quote(`Track ${track} (Level ${level}) - ${title} (${langLabel})`)},`)
    .replace(/track: \d+,/, `track: ${track},`)
    .replace(/type: '(?:[^'\\]|\\.)*',/, `type: ${quote(type)},`);
  src = src.slice(0, idAt) + head + 'raw: `' + escapeTemplate(raw.replace(/\s*$/, '\n')) + src.slice(bodyEnd);
  sources[lang] = src;
  console.log(`${write ? 'swap' : 'would swap'}  ${oldId}${oldId !== newId ? ` -> ${newId}` : ''}  T${track} L${level} ${type}  ${title}`);
}

if (failed) process.exit(1);
if (write) {
  fs.writeFileSync(dataFiles.typescript, sources.typescript);
  fs.writeFileSync(dataFiles.go, sources.go);
  console.log('Data files updated. Run npm test.');
} else {
  console.log('Dry run. Add --write to edit the data files.');
}
