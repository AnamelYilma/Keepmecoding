// Keep Me Coding - Workspace Plan & Notes Storage
// Persists the developer's plain-word plan and companion file notes per challenge and per user.

import { detectEditorLanguageKey } from '../editor/languages';

export const PLAN_KEY_PREFIX = 'keepcoding_plan_v1:';

export function planStorageKey(challengeKey: string, userId: string | null): string {
  return `${PLAN_KEY_PREFIX}${userId || 'guest'}:${challengeKey}`;
}

export function loadPlanNotes(key: string): string {
  if (typeof localStorage === 'undefined') return '';
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

export function savePlanNotes(key: string, notes: string): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    if (!notes.trim()) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, notes);
    }
    return true;
  } catch {
    return false;
  }
}

export function clearPlanNotes(key: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage unavailable
  }
}

/** Converts plain-word plan lines into language-appropriate comment lines for insertion at the top of a file. */
export function formatPlanAsComments(planText: string, filePath: string): string {
  const lines = planText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => line.trim().length > 0);

  if (lines.length === 0) return '';

  const langKey = detectEditorLanguageKey(filePath);
  const ext = filePath.split('.').pop()?.toLowerCase() ?? '';
  const prefix = langKey === 'python' ? '# ' : ext === 'sql' ? '-- ' : '// ';

  const header = `${prefix}Plan:`;
  const body = lines.map((line) => `${prefix}${line}`).join('\n');
  return `${header}\n${body}\n`;
}
