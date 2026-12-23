// Keep Me Coding - Practice History Storage & Account Sync
// Manages localStorage fallback/guest records and syncs finished attempts to /api/history when signed in.

import { Verdict } from '../types/challenge';
import { createSupabaseBrowserClient } from '../supabase/client';
import { readJsonSafely } from '../errors';
import { HISTORY_MIGRATION_PREFIX } from './clear-user-data';

export interface HistoryRecord {
  id: string;
  clientRecordId?: string;
  challengeId?: string;
  builtinId?: string;
  timestamp: number;
  track: number;
  trackName?: string;
  level: number;
  type: string;
  taskTitle: string;
  verdict: Verdict;
  language: string;
}

export interface HistoryStats {
  total: number;
  passCount: number;
  passRate: number;
  uniqueTracks: number[];
}

export interface AccountHistoryResponse {
  records: HistoryRecord[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  stats: HistoryStats;
  facets: { languages: string[] };
  source: 'account' | 'local';
}

const STORAGE_KEY = 'keepcoding_history_v1';

export function getHistory(): HistoryRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Failed to load history from localStorage:', err);
    return [];
  }
}

export function saveHistoryRecord(
  record: Omit<HistoryRecord, 'id' | 'timestamp'> & { id?: string; timestamp?: number }
): HistoryRecord {
  const existing = getHistory();
  const id = record.id || `hist_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const fullRecord: HistoryRecord = {
    id,
    clientRecordId: record.clientRecordId ?? id,
    challengeId: record.challengeId,
    builtinId: record.builtinId,
    timestamp: record.timestamp || Date.now(),
    track: record.track,
    trackName: record.trackName,
    level: record.level,
    type: record.type,
    taskTitle: record.taskTitle,
    verdict: record.verdict,
    language: record.language,
  };

  // Deduplicate if the same id is saved twice
  const deduped = existing.filter((item) => item.id !== fullRecord.id);
  const updated = [fullRecord, ...deduped];
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (err) {
      console.error('Failed to save history to localStorage:', err);
    }
  }

  return fullRecord;
}

export function clearHistory(): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      console.error('Failed to clear history:', err);
    }
  }
}

function computeLocalStats(records: HistoryRecord[]): HistoryStats {
  const total = records.length;
  const passCount = records.filter((h) => h.verdict === 'PASS').length;
  const passRate = total > 0 ? Math.round((passCount / total) * 100) : 0;
  const uniqueTracks = Array.from(new Set(records.map((h) => h.track))).sort((a, b) => a - b);
  return { total, passCount, passRate, uniqueTracks };
}

function toApiPayload(record: HistoryRecord) {
  return {
    clientRecordId: record.clientRecordId || record.id,
    challengeId: record.challengeId ?? null,
    builtinId: record.builtinId ?? null,
    track: record.track,
    trackName: record.trackName ?? null,
    level: record.level,
    type: record.type,
    taskTitle: record.taskTitle.slice(0, 200) || 'Coding challenge',
    verdict: record.verdict,
    language: record.language || 'code',
    timestamp: record.timestamp,
  };
}

/** Migrates existing localStorage history once per signed-in user (idempotent via clientRecordId). */
export async function syncLocalHistoryToAccount(explicitUserId?: string): Promise<void> {
  if (typeof window === 'undefined') return;

  let userId = explicitUserId;
  if (!userId) {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      userId = user?.id;
    } catch {
      return;
    }
  }
  if (!userId) return;

  const migrationKey = `${HISTORY_MIGRATION_PREFIX}${userId}`;
  try {
    if (localStorage.getItem(migrationKey) === '1') return;
  } catch {
    return;
  }

  const localRecords = getHistory();
  if (localRecords.length === 0) {
    try {
      localStorage.setItem(migrationKey, '1');
    } catch {
      // ignore storage write error
    }
    return;
  }

  try {
    const batch = localRecords.slice(0, 100).map(toApiPayload);
    const res = await fetch('/api/history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ records: batch }),
    });
    if (res.ok) {
      try {
        localStorage.setItem(migrationKey, '1');
      } catch {
        // ignore storage write error
      }
    }
  } catch {
    // Offline or transient error: leave unflagged so migration retries next time
  }
}

/** Saves an attempt locally immediately and syncs to /api/history if signed in. */
export async function recordPracticeAttempt(
  record: Omit<HistoryRecord, 'id' | 'timestamp'> & { id?: string; timestamp?: number }
): Promise<HistoryRecord> {
  const saved = saveHistoryRecord(record);
  if (typeof window === 'undefined') return saved;

  try {
    await fetch('/api/history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(toApiPayload(saved)),
    });
  } catch {
    // Offline or guest: local copy stays available for prompt context and later migration
  }
  return saved;
}

/** Fetches account history (migrating local history first), falling back to localStorage offline/guest. */
export async function fetchAccountHistory(options?: {
  page?: number;
  limit?: number;
  verdict?: string;
  language?: string;
  userId?: string;
}): Promise<AccountHistoryResponse> {
  const page = Math.max(1, options?.page ?? 1);
  const limit = Math.min(50, Math.max(1, options?.limit ?? 20));
  const verdict = options?.verdict ?? '';
  const language = options?.language ?? '';

  await syncLocalHistoryToAccount(options?.userId);

  try {
    const qs = new URLSearchParams();
    qs.set('page', String(page));
    qs.set('limit', String(limit));
    if (verdict) qs.set('verdict', verdict);
    if (language) qs.set('language', language);

    const res = await fetch(`/api/history?${qs.toString()}`, { cache: 'no-store' });
    const body = await readJsonSafely(res);
    if (res.ok && body && Array.isArray(body.records)) {
      return {
        records: body.records as HistoryRecord[],
        totalCount: Number(body.totalCount ?? 0),
        page: Number(body.page ?? page),
        pageSize: Number(body.pageSize ?? limit),
        totalPages: Math.max(1, Number(body.totalPages ?? 1)),
        stats: (body.stats as HistoryStats) ?? computeLocalStats(body.records as HistoryRecord[]),
        facets: (body.facets as { languages: string[] }) ?? { languages: [] },
        source: 'account',
      };
    }
  } catch {
    // Fall through to localStorage fallback
  }

  const allLocal = getHistory().sort((a, b) => b.timestamp - a.timestamp);
  const filteredLocal = allLocal.filter((item) => {
    if (verdict && item.verdict !== verdict) return false;
    if (language && item.language.toLowerCase() !== language.toLowerCase()) return false;
    return true;
  });
  const totalCount = filteredLocal.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const safePage = Math.min(page, totalPages);
  const offset = (safePage - 1) * limit;

  return {
    records: filteredLocal.slice(offset, offset + limit),
    totalCount,
    page: safePage,
    pageSize: limit,
    totalPages,
    stats: computeLocalStats(allLocal),
    facets: {
      languages: Array.from(new Set(allLocal.map((r) => r.language))).sort(),
    },
    source: 'local',
  };
}

export async function deleteAccountHistoryEntry(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/history?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) return true;
  } catch {
    // ignore network error
  }
  return false;
}

export async function clearAllHistory(): Promise<{ localCleared: boolean; remoteCleared: boolean }> {
  clearHistory();
  try {
    const res = await fetch('/api/history', { method: 'DELETE' });
    return { localCleared: true, remoteCleared: res.ok };
  } catch {
    return { localCleared: true, remoteCleared: false };
  }
}

/**
 * Formats history for inclusion in the master prompt.
 * Keeps the most recent 20 challenges as detailed one-liners and summarizes older ones.
 */
export function formatHistoryForPrompt(records: HistoryRecord[]): string {
  if (!records || records.length === 0) {
    return 'No previous challenge history recorded.';
  }

  // Sort descending by timestamp (newest first)
  const sorted = [...records].sort((a, b) => b.timestamp - a.timestamp);
  const recent = sorted.slice(0, 20);
  const older = sorted.slice(20);

  const lines: string[] = [];

  if (older.length > 0) {
    const trackCounts: Record<number, number> = {};
    for (const r of older) {
      trackCounts[r.track] = (trackCounts[r.track] || 0) + 1;
    }
    const trackBreakdown = Object.entries(trackCounts)
      .map(([trk, cnt]) => `Track ${trk}: ${cnt}`)
      .join(', ');
    lines.push(`(${older.length} earlier challenges completed: ${trackBreakdown})`);
  }

  for (const item of recent) {
    const safeTitle = item.taskTitle.replace(/[\r\n]+/g, ' ').slice(0, 60);
    lines.push(
      `- Track ${item.track}, Level ${item.level}, ${item.type} (${item.language}): "${safeTitle}" [${item.verdict}]`
    );
  }

  return lines.join('\n');
}
