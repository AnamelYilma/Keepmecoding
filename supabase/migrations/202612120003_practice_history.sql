-- Migration: Account-Synced Practice History
-- Description: Stores completed practice attempts per user across built-in, pasted, temporary, and library challenges.

create table if not exists public.practice_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_record_id text,
  challenge_id uuid references public.challenges(id) on delete set null,
  builtin_id text,
  track smallint not null check (track between 1 and 10),
  track_name text,
  level smallint not null check (level between 1 and 12),
  challenge_type text not null check (char_length(challenge_type) between 1 and 60),
  task_title text not null check (char_length(task_title) between 1 and 200),
  verdict text not null check (verdict in ('PASS', 'PARTIAL', 'FAIL')),
  language text not null check (char_length(language) between 1 and 40),
  completed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint practice_history_user_client_unique unique (user_id, client_record_id)
);

create index if not exists idx_practice_history_user_completed
  on public.practice_history (user_id, completed_at desc);

alter table public.practice_history enable row level security;

create policy "Users can view their own practice history"
  on public.practice_history for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can insert their own practice history"
  on public.practice_history for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users can delete their own practice history"
  on public.practice_history for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.practice_history from anon;
grant select, insert, delete on public.practice_history to authenticated;
grant all on public.practice_history to service_role;
