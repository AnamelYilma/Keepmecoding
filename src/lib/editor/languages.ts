import type { LanguageSupport } from '@codemirror/language';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { go } from '@codemirror/lang-go';
import { rust } from '@codemirror/lang-rust';
import { php } from '@codemirror/lang-php';
import { sql } from '@codemirror/lang-sql';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';

export type EditorLanguageKey =
  | 'ts'
  | 'js'
  | 'python'
  | 'go'
  | 'rust'
  | 'php'
  | 'sql'
  | 'html'
  | 'css';

/** Normalizes a file path into its lowercase extension without a leading dot. */
export function getFileExtension(filePath: string): string {
  const base = filePath.split('/').pop() ?? filePath;
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx <= 0) return '';
  return base.slice(dotIdx + 1).toLowerCase();
}

/** Maps a file path to a normalized editor language key, or null when unsupported. */
export function detectEditorLanguageKey(filePath: string): EditorLanguageKey | null {
  const ext = getFileExtension(filePath);
  switch (ext) {
    case 'ts':
    case 'tsx':
      return 'ts';
    case 'js':
    case 'mjs':
    case 'cjs':
    case 'jsx':
      return 'js';
    case 'py':
      return 'python';
    case 'go':
      return 'go';
    case 'rs':
      return 'rust';
    case 'php':
    case 'phtml':
      return 'php';
    case 'sql':
      return 'sql';
    case 'html':
    case 'htm':
      return 'html';
    case 'css':
    case 'scss':
      return 'css';
    default:
      return null;
  }
}

/** Returns the CodeMirror 6 LanguageSupport extension for a challenge file path. */
export function getLanguageExtension(filePath: string): LanguageSupport | undefined {
  const ext = getFileExtension(filePath);
  switch (ext) {
    case 'ts':
      return javascript({ typescript: true });
    case 'tsx':
      return javascript({ typescript: true, jsx: true });
    case 'js':
    case 'mjs':
    case 'cjs':
      return javascript();
    case 'jsx':
      return javascript({ jsx: true });
    case 'py':
      return python();
    case 'go':
      return go();
    case 'rs':
      return rust();
    case 'php':
    case 'phtml':
      return php();
    case 'sql':
      return sql();
    case 'html':
    case 'htm':
      return html();
    case 'css':
    case 'scss':
      return css();
    default:
      return undefined;
  }
}

// Maps a file path to the editor language id used by the guidance layer.
export type EditorLanguage =
  | 'ts'
  | 'tsx'
  | 'js'
  | 'jsx'
  | 'python'
  | 'go'
  | 'rust'
  | 'php'
  | 'html'
  | 'css';

const BY_EXTENSION: Record<string, EditorLanguage> = {
  ts: 'ts',
  mts: 'ts',
  cts: 'ts',
  tsx: 'tsx',
  js: 'js',
  mjs: 'js',
  cjs: 'js',
  jsx: 'jsx',
  py: 'python',
  go: 'go',
  rs: 'rust',
  php: 'php',
  html: 'html',
  htm: 'html',
  css: 'css',
  scss: 'css',
};

export function languageForPath(path: string): EditorLanguage | null {
  const ext = path.split('.').pop()?.toLowerCase() ?? '';
  return BY_EXTENSION[ext] ?? null;
}

/** TS/JS files get the type-aware worker. */
export function isScriptLanguage(lang: EditorLanguage | null): lang is 'ts' | 'tsx' | 'js' | 'jsx' {
  return lang === 'ts' || lang === 'tsx' || lang === 'js' || lang === 'jsx';
}
