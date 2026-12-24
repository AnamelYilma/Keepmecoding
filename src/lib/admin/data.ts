import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import { connection } from 'next/server';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';

export const ADMIN_PAGE_SIZE = 25;

export type RunStatus = 'finished' | 'gave_up' | 'left' | 'in_progress';

export interface AdminOverview {
  users: { total: number; new: number; banned: number };
  visits: { total: number; landing: number; guests: number; members: number; people: number };
  practice: { tried: number; finished: number; gave_up: number; left: number };
  challenges: { total: number; public: number; hidden: number; private: number; new: number };
  languages: { language: string; total: number; private: number }[];
  series: { at: string; guests: number; members: number }[];
  newest: Pick<AdminChallengeRow, 'id' | 'title' | 'owner_id' | 'owner_name' | 'language' | 'is_private' | 'hidden_at' | 'created_at'>[];
}

export interface AdminChallengeRow {
  id: string;
  /** Null when the challenge is private. The database never sends that title. */
  title: string | null;
  owner_id: string;
  owner_name: string;
  language: string;
  level: number;
  is_private: boolean;
  hidden_at: string | null;
  created_at: string;
  tried: number;
  finished: number;
  gave_up: number;
}

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  created_at: string;
  is_banned: boolean;
  is_admin: boolean;
  visits: number;
  last_visit_at: string | null;
  tried: number;
  finished: number;
  gave_up: number;
  public_challenges: number;
  private_challenges: number;
}

export interface AdminActivityRow {
  user_id: string;
  user_name: string;
  source: 'library' | 'builtin' | 'pasted';
  challenge_id: string | null;
  builtin_id: string | null;
  title: string | null;
  is_private: boolean;
  language: string;
  checks: number;
  status: RunStatus;
  first_at: string;
  last_at: string;
}

export interface AdminPage<T> {
  total: number;
  items: T[];
}

const signedInClient = cache(async () => {
  await connection();
  if (!isSupabaseConfigured()) notFound();
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/admin');
  return supabase;
});

/** Reads admin data for a page. Everyone who is not an admin gets the normal "not found" page. */
export async function adminRead<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const supabase = await signedInClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error?.code === '42501') notFound();
  if (error) {
    console.error(`[admin] ${fn} failed:`, error.code ?? 'unknown');
    throw new Error('Could not load admin data.');
  }
  return data as T;
}

export const requireAdminPage = cache(async () => {
  if ((await adminRead<boolean>('is_site_admin')) !== true) notFound();
});

export type RawSearch = Record<string, string | string[] | undefined>;

export function searchText(params: RawSearch, key: string): string {
  const value = params[key];
  return typeof value === 'string' ? value.trim().slice(0, 100) : '';
}

export function searchPage(params: RawSearch): number {
  const page = Number(searchText(params, 'page'));
  return Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1;
}

/** Keeps a filter value only when it is one of the offered choices. */
export function searchChoice<T extends string>(params: RawSearch, key: string, choices: readonly T[], fallback: T): T {
  const value = searchText(params, key) as T;
  return choices.includes(value) ? value : fallback;
}

/** Builds a link from the filters that are set. */
export function adminHref(path: string, params: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, String(value));
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}

const dayFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const timeFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' });

export const formatDay = (iso: string) => dayFormat.format(new Date(iso));
export const formatTime = (iso: string) => timeFormat.format(new Date(iso));
