import type { ChallengeFile } from '@/lib/types/challenge';
import type { StdlibEntry } from './completions/types';

const SYMBOL_PATTERNS: Array<{ regex: RegExp; kind: StdlibEntry['kind'] }> = [
  // TS / JS functions, classes, interfaces, types, enums, exported consts
  { regex: /^(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/, kind: 'function' },
  { regex: /^(?:export\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][A-Za-z0-9_$]*)/, kind: 'class' },
  { regex: /^(?:export\s+)?(?:interface|type)\s+([A-Za-z_$][A-Za-z0-9_$]*)/, kind: 'class' },
  { regex: /^(?:export\s+)?enum\s+([A-Za-z_$][A-Za-z0-9_$]*)/, kind: 'class' },
  { regex: /^export\s+(?:const|let)\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/, kind: 'constant' },

  // Python functions, classes, constants
  { regex: /^(?:async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/, kind: 'function' },

  // Go functions, types, constants
  { regex: /^func\s+(?:\([^)]+\)\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*(?:\(|\[)/, kind: 'function' },
  { regex: /^type\s+([A-Za-z_][A-Za-z0-9_]*)\b/, kind: 'class' },

  // Rust functions, structs, enums, traits, type aliases, consts
  { regex: /^(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*(?:\(|<)/, kind: 'function' },
  { regex: /^(?:pub(?:\([^)]*\))?\s+)?(?:struct|enum|trait|type)\s+([A-Za-z_][A-Za-z0-9_]*)/, kind: 'class' },
  { regex: /^(?:pub(?:\([^)]*\))?\s+)?const\s+([A-Z_][A-Z0-9_]*)\b/, kind: 'constant' },

  // PHP functions, classes, interfaces, traits, enums, consts
  { regex: /^(?:final\s+|abstract\s+|readonly\s+)*(?:class|interface|trait|enum)\s+([A-Za-z_][A-Za-z0-9_]*)/, kind: 'class' },
  { regex: /^(?:public\s+|protected\s+)?(?:static\s+)?function\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/, kind: 'function' },
  { regex: /^(?:public\s+)?const\s+([A-Z_][A-Z0-9_]*)\s*=/, kind: 'constant' },
];

/** Extracts top-level and exported symbol names from companion challenge files. */
export function extractCrossFileSymbols(files: ChallengeFile[], activePath: string): StdlibEntry[] {
  const seen = new Set<string>();
  const results: StdlibEntry[] = [];

  for (const file of files) {
    if (file.path === activePath || file.isAnswerFile) continue;
    const shortName = file.path.split('/').pop() || file.path;
    const lines = file.content.split('\n');

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('/*')) {
        continue;
      }

      for (const { regex, kind } of SYMBOL_PATTERNS) {
        const match = trimmed.match(regex);
        if (!match) continue;

        const name = match[1];
        if (!name || name.startsWith('_')) break;
        const dedupeKey = `${file.path}:${name}`;
        if (seen.has(dedupeKey)) break;
        seen.add(dedupeKey);

        const signature = trimmed.replace(/\{[\s]*$/, '').trim().slice(0, 96);
        results.push({
          owner: shortName,
          label: name,
          signature,
          doc: file.isEditable
            ? `Symbol from ${file.path}`
            : `Symbol from ${file.path} (read-only)`,
          kind,
        });
        break;
      }
    }
  }

  return results;
}
