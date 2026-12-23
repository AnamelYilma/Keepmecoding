/**
 * Copy reviewed rewrites from content/legacy/<id>.txt into the built-in data files.
 * Replaces each entry's raw text, track, type and label in place, keeping array order and comments.
 * Python, Rust and PHP entries get new raw text only.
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
const dataFiles: Record<string, string> = {
  typescript: path.join(root, 'src/lib/challenges/data/typescript.ts'),
  go: path.join(root, 'src/lib/challenges/data/golang.ts'),
  python: path.join(root, 'src/lib/challenges/data/python.ts'),
  rust: path.join(root, 'src/lib/challenges/data/rust.ts'),
  php: path.join(root, 'src/lib/challenges/data/php.ts'),
};
const langByPrefix: Record<string, string> = { ts: 'typescript', go: 'go', py: 'python', rust: 'rust', php: 'php' };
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

const sources: Record<string, string> = Object.fromEntries(
  Object.entries(dataFiles).map(([lang, file]) => [lang, fs.readFileSync(file, 'utf8')]),
);

let failed = false;
for (const file of fs.readdirSync(legacyDir).filter((f) => f.endsWith('.txt')).sort()) {
  const newId = file.replace(/\.txt$/, '');
  const lang = langByPrefix[newId.split('-')[0]];
  const raw = fs.readFileSync(path.join(legacyDir, file), 'utf8').replace(/\r\n/g, '\n');
  const parsed = validateRawChallenge(raw);
  if (!parsed.valid || !parsed.challenge) {
    console.error(`INVALID ${file}: ${parsed.errors.join('; ')}`);
    failed = true;
    continue;
  }
  const { track, level, type, title } = parsed.challenge.metadata;
  const langLabel = lang === 'go' ? 'Go' : 'TypeScript';

  let src = sources[lang] ?? '';
  // After the first swap the entry already has its new id.
  const oldId = src.includes(`id: '${newId}',`) ? newId : renames[newId] ?? newId;
  const idAt = src.indexOf(`id: '${oldId}',`);
  if (idAt < 0) {
    console.error(`MISSING ${oldId} in ${lang} data file`);
    failed = true;
    continue;
  }
  const rawKey = src.indexOf('raw: `', idAt);
  const bodyStart = rawKey + 'raw: `'.length;
  const bodyEnd = templateEnd(src, bodyStart);
  const entry = src.slice(idAt, rawKey);
  const head = lang !== 'go' && lang !== 'typescript' ? entry : entry
    .replace(`id: '${oldId}',`, `id: '${newId}',`)
    .replace(/label: '(?:[^'\\]|\\.)*',/, `label: ${quote(`Track ${track} (Level ${level}) - ${title} (${langLabel})`)},`)
    .replace(/track: \d+,/, `track: ${track},`)
    .replace(/type: '(?:[^'\\]|\\.)*',/, `type: ${quote(type)},`);
  const body = escapeTemplate(raw.replace(/\s*$/, '\n'));
  if (head === entry && body === src.slice(bodyStart, bodyEnd).replace(/\r\n/g, '\n')) continue;
  src = src.slice(0, idAt) + head + 'raw: `' + (src.includes('\r\n') ? body.replace(/\n/g, '\r\n') : body) + src.slice(bodyEnd);
  sources[lang] = src;
  console.log(`${write ? 'swap' : 'would swap'}  ${oldId}${oldId !== newId ? ` -> ${newId}` : ''}  T${track} L${level} ${type}  ${title}`);
}

if (failed) process.exit(1);
if (write) {
  for (const [lang, file] of Object.entries(dataFiles)) fs.writeFileSync(file, sources[lang]);
  console.log('Data files updated. Run npm test.');
} else {
  console.log('Dry run. Add --write to edit the data files.');
}
