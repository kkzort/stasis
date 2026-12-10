-- STASIS Global Leaderboard Schema for Supabase
-- Run this once in your Supabase SQL Editor, then set window.STASIS_SUPABASE_URL
-- and window.STASIS_SUPABASE_ANON_KEY (or edit src/leaderboard.js).

create table if not exists public.leaderboard (
  id bigint generated always as identity primary key,
  callsign text not null check (char_length(callsign) between 1 and 12),
  score integer not null check (score > 0 and score < 10000000),
  ship text not null default 'valkyrie',
  created_at timestamptz not null default now()
);

create index if not exists idx_leaderboard_score on public.leaderboard (score desc);

alter table public.leaderboard enable row level security;

create policy "Public read leaderboard"
  on public.leaderboard for select
  using (true);

create policy "Public insert leaderboard"
  on public.leaderboard for insert
  with check (score > 0 and score < 10000000);
