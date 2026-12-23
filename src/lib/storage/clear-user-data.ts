// Keep Me Coding - Sign-out Storage Cleanup
// Removes app-owned challenge, history and draft data so the next person on this browser does not see it.
// Device preferences such as the task panel width (keepcoding.taskPanelWidth) are kept on purpose.

import { AI_KEY_PREFIX } from './ai-key';
import { DRAFT_KEY_PREFIX } from './drafts';
import { PLAN_KEY_PREFIX } from './plans';
import { SRS_KEY_PREFIX } from './spaced-repetition';

export const SESSION_KEYS_CLEARED_ON_SIGN_OUT = [
  'active_workspace_challenge',
  'active_workspace_id',
  'pending_challenge',
  'pending_challenge_id',
  'pending_fresh',
];

export const LOCAL_KEYS_CLEARED_ON_SIGN_OUT = ['keepcoding_history_v1'];
export const HISTORY_MIGRATION_PREFIX = 'keepcoding_history_migrated_';

export function clearUserLocalData(): void {
  try {
    for (const key of SESSION_KEYS_CLEARED_ON_SIGN_OUT) sessionStorage.removeItem(key);
    for (const key of LOCAL_KEYS_CLEARED_ON_SIGN_OUT) localStorage.removeItem(key);
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i);
      if (key?.startsWith(AI_KEY_PREFIX)) sessionStorage.removeItem(key);
    }
    const prefixedKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key?.startsWith(AI_KEY_PREFIX) ||
        key?.startsWith(DRAFT_KEY_PREFIX) ||
        key?.startsWith(PLAN_KEY_PREFIX) ||
        key?.startsWith(SRS_KEY_PREFIX) ||
        key?.startsWith(HISTORY_MIGRATION_PREFIX)
      ) {
        prefixedKeys.push(key);
      }
    }
    for (const key of prefixedKeys) localStorage.removeItem(key);
  } catch {
    // Storage unavailable (private mode or blocked): nothing to clear
  }
}
