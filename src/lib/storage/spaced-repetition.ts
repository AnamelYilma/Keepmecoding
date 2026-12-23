// Keep Me Coding - Spaced Repetition Storage & Scheduler
// Schedules completed or attempted challenges for future review from scratch until the user stops repeating.

import { Challenge, Verdict } from '../types/challenge';

export const SRS_KEY_PREFIX = 'keepcoding_srs_v1:';
const DAY_MS = 24 * 60 * 60 * 1000;

export type SrsStatus = Verdict | 'GAVE_UP';

export interface SpacedRepetitionItem {
  key: string;
  challengeId?: string;
  builtinId?: string;
  challengeSnapshot?: Challenge;
  title: string;
  language: string;
  track: number;
  level: number;
  type: string;
  lastVerdict: SrsStatus;
  repetitionCount: number;
  intervalDays: number;
  nextReviewAt: number;
  lastReviewedAt: number;
  active: boolean;
}

export function srsStorageKey(userId: string | null): string {
  return `${SRS_KEY_PREFIX}${userId || 'guest'}`;
}

export function loadSrsItems(userId: string | null): SpacedRepetitionItem[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(srsStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SpacedRepetitionItem[]) : [];
  } catch {
    return [];
  }
}

function writeSrsItems(userId: string | null, items: SpacedRepetitionItem[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(srsStorageKey(userId), JSON.stringify(items));
  } catch (err) {
    console.error('Failed to save spaced repetition schedule:', err);
  }
}

/** Suggests default days until next review based on verdict and repetition streak. */
export function defaultIntervalDays(verdict: SrsStatus, previousRepetitions: number): number {
  if (verdict === 'PASS') {
    if (previousRepetitions <= 0) return 3;
    if (previousRepetitions === 1) return 10;
    return Math.min(30, Math.round(10 * Math.pow(1.8, previousRepetitions - 1)));
  }
  if (verdict === 'PARTIAL') return 2;
  return 1;
}

export interface ScheduleSrsInput {
  userId: string | null;
  key: string;
  challengeId?: string;
  builtinId?: string;
  challenge?: Challenge;
  title: string;
  language: string;
  track: number;
  level: number;
  type: string;
  verdict: SrsStatus;
  intervalDays?: number | null; // null means stop repeating
  now?: number;
}

export function scheduleSrsItem(input: ScheduleSrsInput): SpacedRepetitionItem[] {
  const now = input.now ?? Date.now();
  const existing = loadSrsItems(input.userId);
  const prev = existing.find((item) => item.key === input.key);

  if (input.intervalDays === null) {
    const updated = existing.map((item) =>
      item.key === input.key ? { ...item, active: false, lastReviewedAt: now, lastVerdict: input.verdict } : item
    );
    writeSrsItems(input.userId, updated);
    return updated;
  }

  const prevReps = prev?.repetitionCount ?? 0;
  const nextReps = input.verdict === 'PASS' ? prevReps + 1 : Math.max(0, prevReps);
  const intervalDays =
    typeof input.intervalDays === 'number' && input.intervalDays > 0
      ? input.intervalDays
      : defaultIntervalDays(input.verdict, prevReps);

  // Store snapshot for pasted/custom challenges so they can be reopened from scratch on the Home screen.
  // Strip reference for library challenges because the server supplies it on submit.
  const snapshot: Challenge | undefined =
    input.challengeId || input.builtinId
      ? undefined
      : input.challenge
      ? {
          ...input.challenge,
          files: input.challenge.files.map((f) => ({ ...f, content: f.startContent ?? f.content })),
        }
      : prev?.challengeSnapshot;

  const nextItem: SpacedRepetitionItem = {
    key: input.key,
    challengeId: input.challengeId ?? prev?.challengeId,
    builtinId: input.builtinId ?? prev?.builtinId,
    challengeSnapshot: snapshot,
    title: input.title,
    language: input.language,
    track: input.track,
    level: input.level,
    type: input.type,
    lastVerdict: input.verdict,
    repetitionCount: nextReps,
    intervalDays,
    nextReviewAt: now + intervalDays * DAY_MS,
    lastReviewedAt: now,
    active: true,
  };

  const filtered = existing.filter((item) => item.key !== input.key);
  const updated = [nextItem, ...filtered];
  writeSrsItems(input.userId, updated);
  return updated;
}

export function rescheduleSrsItem(
  userId: string | null,
  key: string,
  intervalDays: number,
  now: number = Date.now()
): SpacedRepetitionItem[] {
  const existing = loadSrsItems(userId);
  const updated = existing.map((item) =>
    item.key === key
      ? {
          ...item,
          active: true,
          intervalDays,
          nextReviewAt: now + intervalDays * DAY_MS,
          lastReviewedAt: now,
        }
      : item
  );
  writeSrsItems(userId, updated);
  return updated;
}

export function stopRepeatingSrsItem(userId: string | null, key: string): SpacedRepetitionItem[] {
  const existing = loadSrsItems(userId);
  const updated = existing.filter((item) => item.key !== key);
  writeSrsItems(userId, updated);
  return updated;
}

export function getActiveSrsItems(userId: string | null): SpacedRepetitionItem[] {
  return loadSrsItems(userId)
    .filter((item) => item.active)
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt);
}

export function getDueSrsItems(userId: string | null, now: number = Date.now()): SpacedRepetitionItem[] {
  return getActiveSrsItems(userId).filter((item) => item.nextReviewAt <= now);
}

export function formatDueLabel(nextReviewAt: number, now: number = Date.now()): string {
  const diffMs = nextReviewAt - now;
  if (diffMs <= 0) {
    const overdueDays = Math.floor(Math.abs(diffMs) / DAY_MS);
    if (overdueDays === 0) return 'Due now';
    return `Overdue ${overdueDays}d`;
  }
  const days = Math.ceil(diffMs / DAY_MS);
  if (days === 1) return 'Due tomorrow';
  return `Due in ${days}d`;
}
