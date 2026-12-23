// Keep Me Coding - Local Draft Storage
// Persists in-progress workspace code per challenge and per user so a refresh or tab close does not lose work

import { Challenge, ChallengeFile } from '../types/challenge';
import { createSupabaseBrowserClient } from '../supabase/client';

export const DRAFT_KEY_PREFIX = 'keepcoding_draft_v1:';

type DraftContents = Record<string, string>;

// Pasted and temporary challenges have no saved id, so they are keyed by a hash of their task and files
export function localChallengeKey(challenge: Challenge): string {
  const source = challenge.task + '\n' + challenge.files.map((f) => `${f.path}\n${f.startContent ?? f.content}`).join('\n');
  let hash = 5381;
  for (let i = 0; i < source.length; i++) {
    hash = ((hash << 5) + hash + source.charCodeAt(i)) | 0;
  }
  return `local:${(hash >>> 0).toString(36)}`;
}

export function draftStorageKey(challengeKey: string, userId: string | null): string {
  return `${DRAFT_KEY_PREFIX}${userId || 'guest'}:${challengeKey}`;
}

// Returns true only when the draft was written, so callers know whether changes are safe
export function saveDraft(key: string, files: ChallengeFile[]): boolean {
  try {
    const contents: DraftContents = {};
    for (const f of files) {
      if (f.isEditable) contents[f.path] = f.content;
    }
    localStorage.setItem(key, JSON.stringify(contents));
    return true;
  } catch (err) {
    console.error('Failed to save workspace draft:', err);
    return false;
  }
}

export function loadDraft(key: string): DraftContents | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as DraftContents;
  } catch {
    return null;
  }
}

export function clearDraft(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage unavailable: nothing to clear
  }
}

// Applies saved content to editable files only, keeping the original start content so the editor shows them as dirty.
// Returns null when the draft does not change anything.
export function applyDraft(files: ChallengeFile[], draft: DraftContents): ChallengeFile[] | null {
  let changed = false;
  const next = files.map((f) => {
    const startContent = f.startContent ?? f.content;
    const saved = draft[f.path];
    if (!f.isEditable || typeof saved !== 'string' || saved === startContent) return { ...f, startContent };
    changed = true;
    return { ...f, startContent, content: saved };
  });
  return changed ? next : null;
}

// Local session read only (no network): the id is used to scope a local storage key, never for access control
export async function getDraftUserId(): Promise<string | null> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user.id ?? null;
  } catch {
    return null;
  }
}
