import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function safeDestination(value: string | null): string {
  if (!value || typeof value !== 'string') return '/challenges';
  const trimmed = value.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return '/challenges';
  }
  return trimmed;
}

/**
 * Validates an optional internal return path and blocks redirects back into the excluded prefix.
 * Returns null when missing or unsafe so callers can keep their default behavior.
 */
export function safeReturnPath(value: string | null | undefined, excludedPrefix?: string): string | null {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return null;
  }
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return null;
  if (excludedPrefix && (trimmed === excludedPrefix || trimmed.startsWith(`${excludedPrefix}?`) || trimmed.startsWith(`${excludedPrefix}/`) || trimmed.startsWith(`${excludedPrefix}#`))) {
    return null;
  }
  return trimmed;
}

/** Adds or updates a query param on an internal path while preserving existing params and hash. */
export function withQueryParam(path: string, key: string, value: string): string {
  const url = new URL(path, 'https://keepmecoding.local');
  url.searchParams.set(key, value);
  return `${url.pathname}${url.search}${url.hash}`;
}
