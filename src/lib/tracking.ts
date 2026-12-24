import { createHmac } from 'node:crypto';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export type PracticeEvent = 'open' | 'pass' | 'fail' | 'giveup';

export interface PracticeEventInput {
  userId: string;
  challengeId?: string | null;
  builtinId?: string | null;
  language?: string;
  event: PracticeEvent;
}

/** Statistics only: a failure is logged and never reaches the user. */
async function record(fn: string, args: Record<string, unknown>) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  try {
    const { error } = await createSupabaseAdminClient().rpc(fn, args).abortSignal(AbortSignal.timeout(2_000));
    if (error) console.warn(`[tracking] ${fn} failed:`, error.code ?? 'unknown');
  } catch {
    console.warn(`[tracking] ${fn} could not run.`);
  }
}

export function recordPracticeEvent({ userId, challengeId, builtinId, language, event }: PracticeEventInput) {
  return record('record_practice_event', {
    p_user_id: userId,
    p_challenge_id: challengeId ?? null,
    p_builtin_id: builtinId ?? null,
    p_language: language ?? '',
    p_event: event,
  });
}

export function recordVisit(userId: string | null, guestKey: string, landing: boolean) {
  return record('record_visit', { p_user_id: userId, p_guest_key: userId ? null : guestKey, p_landing: landing });
}

/**
 * A code for one guest on one day. The address and browser name cannot be read back from it,
 * and the next day gives a new code, so guests are not followed over time.
 */
export function guestKey(ip: string, userAgent: string, secret: string, now = new Date()): string {
  return createHmac('sha256', secret).update(`${now.toISOString().slice(0, 10)}|${ip}|${userAgent}`).digest('hex').slice(0, 32);
}

export function isBot(userAgent: string): boolean {
  return !userAgent || /bot|crawl|spider|slurp|headless|lighthouse|preview/i.test(userAgent);
}
