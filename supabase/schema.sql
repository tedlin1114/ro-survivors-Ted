-- RO Survivors (Ted Edition) — Supabase Cloud Saves Schema & Strict RLS
-- Paste and run this once in your Supabase Dashboard -> SQL Editor.
-- Also in Authentication -> Providers -> Email:
--   1. Ensure Email provider is Enabled.
--   2. Turn OFF "Confirm email" if you want friends to register with username + password instantly without email verification.

create table if not exists public.player_saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null default '',
  revision integer not null default 1 check (revision >= 1),
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  constraint player_saves_payload_size check (octet_length(payload::text) <= 5242880)
);

alter table public.player_saves enable row level security;

grant usage on schema public to authenticated;
revoke all on table public.player_saves from anon;
grant select, insert, update, delete on table public.player_saves to authenticated;

-- Drop old policies if re-running this script.
drop policy if exists "Users can read own save" on public.player_saves;
drop policy if exists "Users can insert own save" on public.player_saves;
drop policy if exists "Users can update own save" on public.player_saves;
drop policy if exists "Users can delete own save" on public.player_saves;

create policy "Users can read own save"
  on public.player_saves
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert own save"
  on public.player_saves
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update own save"
  on public.player_saves
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own save"
  on public.player_saves
  for delete
  to authenticated
  using (auth.uid() = user_id);

create or replace function public.touch_player_saves_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_player_saves_updated_at on public.player_saves;
create trigger trg_player_saves_updated_at
  before insert or update on public.player_saves
  for each row
  execute function public.touch_player_saves_updated_at();
