// Keep Me Coding - The user's own Gemini key, kept per account in this browser and removed on sign-out.
// It lasts until the tab closes, unless the user chose to remember it on this device.

export const AI_KEY_PREFIX = 'keepcoding_ai_key_v1:';

const storageKey = (userId: string | null) => `${AI_KEY_PREFIX}${userId || 'guest'}`;

export function loadAiKey(userId: string | null): string {
  try {
    return sessionStorage.getItem(storageKey(userId)) ?? localStorage.getItem(storageKey(userId)) ?? '';
  } catch {
    return '';
  }
}

export function isAiKeyRemembered(userId: string | null): boolean {
  try {
    return localStorage.getItem(storageKey(userId)) !== null;
  } catch {
    return false;
  }
}

// Returns true only when the key was written. The key is never left in both places.
export function saveAiKey(userId: string | null, key: string, remember: boolean): boolean {
  try {
    (remember ? localStorage : sessionStorage).setItem(storageKey(userId), key);
    (remember ? sessionStorage : localStorage).removeItem(storageKey(userId));
    return true;
  } catch {
    return false;
  }
}

export function removeAiKey(userId: string | null): void {
  try {
    sessionStorage.removeItem(storageKey(userId));
    localStorage.removeItem(storageKey(userId));
  } catch {
    // Storage unavailable: there is no saved key
  }
}
