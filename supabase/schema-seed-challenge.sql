-- Daily Seed Challenge Leaderboard (Zero extra cost on existing Supabase Free tier).
-- Run this idempotent SQL once in Supabase Dashboard -> SQL Editor to enable online Daily Seed Rankings.

create table if not exists public.daily_seed_scores (
  date_key text not null check (date_key ~ '^\d{4}-\d{2}-\d{2}$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  username text not null default '',
  char_name text not null default '',
  job text not null default 'swordsman',
  char_level integer not null default 1 check (char_level between 1 and 200),
  stage_id text not null default '',
  challenge_code text not null default '',
  score integer not null default 0 check (score >= 0 and score <= 5000000),
  cleared boolean not null default false,
  clear_sec integer not null default 0 check (clear_sec >= 0 and clear_sec <= 7200),
  kills integer not null default 0 check (kills >= 0 and kills <= 200000),
  score_mult numeric(4,2) not null default 1.00,
  updated_at timestamptz not null default now(),
  primary key (date_key, user_id)
);

create index if not exists idx_daily_seed_scores_rank
  on public.daily_seed_scores (date_key, score desc, cleared desc, clear_sec asc);

alter table public.daily_seed_scores enable row level security;
revoke all on table public.daily_seed_scores from anon;
grant select, insert, update on table public.daily_seed_scores to authenticated;

drop policy if exists "Daily seed scores readable by authenticated" on public.daily_seed_scores;
create policy "Daily seed scores readable by authenticated"
  on public.daily_seed_scores
  for select
  to authenticated
  using (true);

drop policy if exists "Daily seed scores writable by owner" on public.daily_seed_scores;
create policy "Daily seed scores writable by owner"
  on public.daily_seed_scores
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Daily seed scores updatable by owner" on public.daily_seed_scores;
create policy "Daily seed scores updatable by owner"
  on public.daily_seed_scores
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function public.submit_daily_seed_score(
  p_date_key text,
  p_username text,
  p_char_name text,
  p_job text,
  p_char_level integer,
  p_stage_id text,
  p_challenge_code text,
  p_score integer,
  p_cleared boolean,
  p_clear_sec integer,
  p_kills integer,
  p_score_mult numeric
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_prev public.daily_seed_scores%rowtype;
  v_improved boolean := false;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;
  if p_date_key !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'Invalid date_key';
  end if;

  select * into v_prev
  from public.daily_seed_scores
  where date_key = p_date_key and user_id = v_uid;

  if not found or p_score > v_prev.score or (p_score = v_prev.score and p_cleared and not v_prev.cleared) or (p_score = v_prev.score and p_cleared = v_prev.cleared and p_clear_sec < v_prev.clear_sec) then
    insert into public.daily_seed_scores (
      date_key, user_id, username, char_name, job, char_level,
      stage_id, challenge_code, score, cleared, clear_sec, kills, score_mult, updated_at
    ) values (
      p_date_key, v_uid, coalesce(left(p_username, 32), ''), coalesce(left(p_char_name, 24), ''),
      coalesce(left(p_job, 32), 'swordsman'), greatest(1, least(200, coalesce(p_char_level, 1))),
      coalesce(left(p_stage_id, 32), ''), coalesce(left(p_challenge_code, 40), ''),
      greatest(0, least(5000000, coalesce(p_score, 0))), coalesce(p_cleared, false),
      greatest(0, least(7200, coalesce(p_clear_sec, 0))), greatest(0, least(200000, coalesce(p_kills, 0))),
      greatest(1.00, least(5.00, coalesce(p_score_mult, 1.00))), now()
    )
    on conflict (date_key, user_id) do update set
      username = excluded.username,
      char_name = excluded.char_name,
      job = excluded.job,
      char_level = excluded.char_level,
      stage_id = excluded.stage_id,
      challenge_code = excluded.challenge_code,
      score = excluded.score,
      cleared = excluded.cleared,
      clear_sec = excluded.clear_sec,
      kills = excluded.kills,
      score_mult = excluded.score_mult,
      updated_at = now();
    v_improved := true;
  end if;

  return jsonb_build_object('ok', true, 'improved', v_improved);
end;
$$;

revoke all on function public.submit_daily_seed_score(text, text, text, text, integer, text, text, integer, boolean, integer, integer, numeric) from public;
grant execute on function public.submit_daily_seed_score(text, text, text, text, integer, text, text, integer, boolean, integer, integer, numeric) to authenticated;
