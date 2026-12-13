-- RO Survivors (Ted Edition) — Phase 4A + 4B + Friend Gear Gifting Schema & RPCs
-- 100% Free-Tier Supabase (PostgREST + Postgres RPC + Realtime). Zero extra server cost.
-- Run this once in Supabase Dashboard -> SQL Editor (safe to re-run; idempotent).
--
-- After running this SQL, grant yourself GM permission by running:
--   insert into public.gm_admins (user_id, note)
--   select id, email from auth.users where lower(email) = 'tedlin1114@users.ro-ted.app'
--   on conflict (user_id) do nothing;


-- ============================================================
-- 1. Player Profiles & Leaderboards
-- ============================================================
create table if not exists public.player_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null default '',
  username_lower text generated always as (lower(username)) stored,
  main_char_name text not null default '',
  main_job text not null default '',
  main_level integer not null default 1 check (main_level >= 1),
  best_gs integer not null default 0 check (best_gs >= 0),
  best_tower integer not null default 0 check (best_tower >= 0),
  best_ng integer not null default 1 check (best_ng between 1 and 5),
  total_wins integer not null default 0 check (total_wins >= 0),
  guild_id uuid null,
  last_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_player_profiles_username_lower
  on public.player_profiles (username_lower)
  where username <> '';

alter table public.player_profiles enable row level security;
revoke all on table public.player_profiles from anon;
grant select, insert, update on table public.player_profiles to authenticated;

drop policy if exists "Profiles readable by authenticated" on public.player_profiles;
drop policy if exists "Users can insert own profile" on public.player_profiles;
drop policy if exists "Users can update own profile" on public.player_profiles;

create policy "Profiles readable by authenticated"
  on public.player_profiles for select to authenticated using (true);
create policy "Users can insert own profile"
  on public.player_profiles for insert to authenticated with check (auth.uid() = user_id);
create policy "Users can update own profile"
  on public.player_profiles for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================
-- 2. Guilds & Members (4B)
-- ============================================================
create table if not exists public.guilds (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 20),
  name_lower text generated always as (lower(name)) stored,
  tag text not null default '' check (char_length(tag) <= 6),
  notice text not null default '' check (char_length(notice) <= 200),
  leader_id uuid not null references auth.users (id) on delete cascade,
  points integer not null default 0 check (points >= 0),
  created_at timestamptz not null default now()
);

create unique index if not exists idx_guilds_name_lower on public.guilds (name_lower);

create table if not exists public.guild_members (
  guild_id uuid not null references public.guilds (id) on delete cascade,
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('leader', 'member')),
  contribution integer not null default 0 check (contribution >= 0),
  last_checkin_day text null,
  joined_at timestamptz not null default now()
);

create index if not exists idx_guild_members_guild_id on public.guild_members (guild_id);

alter table public.guilds enable row level security;
alter table public.guild_members enable row level security;
revoke all on table public.guilds from anon;
revoke all on table public.guild_members from anon;
grant select on table public.guilds to authenticated;
grant select on table public.guild_members to authenticated;

drop policy if exists "Guilds readable by authenticated" on public.guilds;
drop policy if exists "Guild members readable by authenticated" on public.guild_members;
create policy "Guilds readable by authenticated" on public.guilds for select to authenticated using (true);
create policy "Guild members readable by authenticated" on public.guild_members for select to authenticated using (true);

-- ============================================================
-- 3. Online GM Admins, Rewards & Claims (4A)
-- ============================================================
create table if not exists public.gm_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text not null default '',
  created_at timestamptz not null default now()
);

alter table public.gm_admins enable row level security;
revoke all on table public.gm_admins from anon;
grant select on table public.gm_admins to authenticated;

drop policy if exists "Users can check own gm status" on public.gm_admins;
create policy "Users can check own gm status"
  on public.gm_admins for select to authenticated using (auth.uid() = user_id);

create table if not exists public.gm_rewards (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 60),
  body text not null default '' check (char_length(body) <= 500),
  audience_type text not null check (audience_type in ('all', 'user')),
  target_user_id uuid null references auth.users (id) on delete cascade,
  kafra integer not null default 0 check (kafra between 0 and 1000000),
  dust integer not null default 0 check (dust between 0 and 1000000),
  festival_ball integer not null default 0 check (festival_ball between 0 and 100000),
  white_lady_ball integer not null default 0 check (white_lady_ball between 0 and 100000),
  snake_lord_ball integer not null default 0 check (snake_lord_ball between 0 and 100000),
  created_by uuid null references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint gm_rewards_nonzero check (
    kafra > 0 or dust > 0 or festival_ball > 0 or white_lady_ball > 0 or snake_lord_ball > 0
  )
);

create index if not exists idx_gm_rewards_created_at on public.gm_rewards (created_at desc);

create table if not exists public.gm_claims (
  reward_id uuid not null references public.gm_rewards (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  read_at timestamptz not null default now(),
  claimed_at timestamptz null,
  deleted_at timestamptz null,
  primary key (reward_id, user_id)
);

alter table public.gm_rewards enable row level security;
alter table public.gm_claims enable row level security;
revoke all on table public.gm_rewards from anon;
revoke all on table public.gm_claims from anon;
grant select on table public.gm_rewards to authenticated;
grant select on table public.gm_claims to authenticated;

drop policy if exists "Users can read eligible gm rewards" on public.gm_rewards;
drop policy if exists "Users can read own gm claims" on public.gm_claims;

create policy "Users can read eligible gm rewards"
  on public.gm_rewards for select to authenticated
  using (
    audience_type = 'all'
    or target_user_id = auth.uid()
    or exists (select 1 from public.gm_admins where user_id = auth.uid())
  );

create policy "Users can read own gm claims"
  on public.gm_claims for select to authenticated using (auth.uid() = user_id);

-- ============================================================
-- 4. Friendships (4B)
-- ============================================================
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users (id) on delete cascade,
  addressee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requester_id <> addressee_id)
);

create unique index if not exists idx_friendships_pair
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

alter table public.friendships enable row level security;
revoke all on table public.friendships from anon;
grant select on table public.friendships to authenticated;

drop policy if exists "Users can read own friendships" on public.friendships;
create policy "Users can read own friendships"
  on public.friendships for select to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

-- ============================================================
-- 5. Friend Gear Gifts (Mailbox Delivery + Anti-Duplication)
-- ============================================================
create table if not exists public.player_gifts (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users (id) on delete cascade,
  sender_name text not null default '',
  recipient_id uuid not null references auth.users (id) on delete cascade,
  recipient_name text not null default '',
  item_uid text not null check (char_length(item_uid) between 1 and 120),
  item_payload jsonb not null,
  message text not null default '' check (char_length(message) <= 200),
  created_at timestamptz not null default now(),
  claimed_at timestamptz null,
  cancelled_at timestamptz null,
  deleted_at timestamptz null,
  check (sender_id <> recipient_id),
  constraint player_gifts_payload_size check (octet_length(item_payload::text) <= 8192),
  unique (sender_id, item_uid)
);

create index if not exists idx_player_gifts_recipient on public.player_gifts (recipient_id, created_at desc);
create index if not exists idx_player_gifts_sender on public.player_gifts (sender_id, created_at desc);

alter table public.player_gifts enable row level security;
revoke all on table public.player_gifts from anon;
grant select on table public.player_gifts to authenticated;

drop policy if exists "Users can read own sent or received gifts" on public.player_gifts;
create policy "Users can read own sent or received gifts"
  on public.player_gifts for select to authenticated
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

-- ============================================================
-- 6. Cooperative World Boss (Cumulative Server Damage)
-- ============================================================
create table if not exists public.world_bosses (
  id uuid primary key default gen_random_uuid(),
  boss_key text not null,
  title text not null,
  max_hp bigint not null check (max_hp > 0),
  current_hp bigint not null check (current_hp >= 0),
  reward_festival_ball integer not null default 2 check (reward_festival_ball >= 0),
  reward_white_lady_ball integer not null default 1 check (reward_white_lady_ball >= 0),
  reward_snake_lord_ball integer not null default 0 check (reward_snake_lord_ball >= 0),
  reward_kafra integer not null default 300 check (reward_kafra >= 0),
  reward_dust integer not null default 30 check (reward_dust >= 0),
  status text not null default 'active' check (status in ('active', 'defeated')),
  defeated_at timestamptz null,
  created_at timestamptz not null default now()
);

create table if not exists public.world_boss_hits (
  id uuid primary key default gen_random_uuid(),
  boss_id uuid not null references public.world_bosses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  username text not null default '',
  damage bigint not null check (damage > 0 and damage <= 50000000),
  char_name text not null default '',
  char_job text not null default '',
  hit_day text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_world_boss_hits_boss on public.world_boss_hits (boss_id, user_id);
create index if not exists idx_world_boss_hits_day on public.world_boss_hits (boss_id, user_id, hit_day);

create table if not exists public.world_boss_claims (
  boss_id uuid not null references public.world_bosses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  claimed_at timestamptz not null default now(),
  deleted_at timestamptz null,
  primary key (boss_id, user_id)
);

alter table public.world_bosses enable row level security;
alter table public.world_boss_hits enable row level security;
alter table public.world_boss_claims enable row level security;
revoke all on table public.world_bosses from anon;
revoke all on table public.world_boss_hits from anon;
revoke all on table public.world_boss_claims from anon;
grant select on table public.world_bosses to authenticated;
grant select on table public.world_boss_hits to authenticated;
grant select on table public.world_boss_claims to authenticated;

drop policy if exists "World bosses readable by authenticated" on public.world_bosses;
drop policy if exists "World boss hits readable by authenticated" on public.world_boss_hits;
drop policy if exists "World boss claims readable by own user" on public.world_boss_claims;

create policy "World bosses readable by authenticated" on public.world_bosses for select to authenticated using (true);
create policy "World boss hits readable by authenticated" on public.world_boss_hits for select to authenticated using (true);
create policy "World boss claims readable by own user" on public.world_boss_claims for select to authenticated using (auth.uid() = user_id);

-- ============================================================
-- 7. Real-Time World & Guild Chat (4B)
-- ============================================================
create table if not exists public.chat_messages (
  id bigserial primary key,
  channel text not null check (channel in ('world', 'guild')),
  guild_id uuid null references public.guilds (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  username text not null default '',
  body text not null check (char_length(body) between 1 and 200),
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_messages_world on public.chat_messages (created_at desc) where channel = 'world';
create index if not exists idx_chat_messages_guild on public.chat_messages (guild_id, created_at desc) where channel = 'guild';

alter table public.chat_messages enable row level security;
revoke all on table public.chat_messages from anon;
grant select on table public.chat_messages to authenticated;

drop policy if exists "Chat readable by channel permission" on public.chat_messages;
create policy "Chat readable by channel permission"
  on public.chat_messages for select to authenticated
  using (
    channel = 'world'
    or (
      channel = 'guild'
      and guild_id is not null
      and exists (
        select 1 from public.guild_members gm
        where gm.guild_id = chat_messages.guild_id and gm.user_id = auth.uid()
      )
    )
  );

do $$
begin
  alter publication supabase_realtime add table public.chat_messages;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- ============================================================
-- 8. RPC Functions (SECURITY DEFINER with strict auth.uid() checks)
-- ============================================================

create or replace function public.taipei_today()
returns text
language sql
stable
as $$
  select to_char(now() at time zone 'Asia/Taipei', 'YYYY-MM-DD');
$$;

-- 8.1 Profile sync & presence
create or replace function public.upsert_player_profile(
  p_username text,
  p_main_char_name text default '',
  p_main_job text default '',
  p_main_level integer default 1,
  p_best_gs integer default 0,
  p_best_tower integer default 0,
  p_best_ng integer default 1,
  p_total_wins integer default 0
)
returns public.player_profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := trim(coalesce(p_username, ''));
  v_existing text;
  v_row public.player_profiles;
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;
  if v_name = '' then v_name := 'player_' || substr(v_uid::text, 1, 6); end if;
  v_name := left(v_name, 24);

  select username into v_existing from public.player_profiles where user_id = v_uid;
  if v_existing is not null and v_existing <> '' then
    v_name := v_existing;
  elsif exists (
    select 1 from public.player_profiles
    where username_lower = lower(v_name) and user_id <> v_uid
  ) then
    v_name := left(v_name, 18) || '_' || substr(v_uid::text, 1, 4);
  end if;

  insert into public.player_profiles (
    user_id, username, main_char_name, main_job, main_level,
    best_gs, best_tower, best_ng, total_wins, last_seen_at, updated_at
  )
  values (
    v_uid, v_name, left(coalesce(p_main_char_name, ''), 32), left(coalesce(p_main_job, ''), 32),
    greatest(1, coalesce(p_main_level, 1)),
    greatest(0, coalesce(p_best_gs, 0)),
    greatest(0, coalesce(p_best_tower, 0)),
    least(5, greatest(1, coalesce(p_best_ng, 1))),
    greatest(0, coalesce(p_total_wins, 0)),
    now(), now()
  )
  on conflict (user_id) do update set
    main_char_name = excluded.main_char_name,
    main_job = excluded.main_job,
    main_level = excluded.main_level,
    best_gs = greatest(public.player_profiles.best_gs, excluded.best_gs),
    best_tower = greatest(public.player_profiles.best_tower, excluded.best_tower),
    best_ng = greatest(public.player_profiles.best_ng, excluded.best_ng),
    total_wins = greatest(public.player_profiles.total_wins, excluded.total_wins),
    last_seen_at = now(),
    updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.heartbeat_presence()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then return; end if;
  update public.player_profiles set last_seen_at = now() where user_id = auth.uid();
end;
$$;

-- 8.2 GM Admin & Online Rewards
create or replace function public.is_gm_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.gm_admins where user_id = auth.uid()
  );
$$;

create or replace function public.issue_gm_reward(
  p_title text,
  p_audience_type text default 'all',
  p_target_username text default '',
  p_kafra integer default 0,
  p_dust integer default 0,
  p_festival_ball integer default 0,
  p_white_lady_ball integer default 0,
  p_snake_lord_ball integer default 0,
  p_body text default ''
)
returns public.gm_rewards
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_target uuid := null;
  v_row public.gm_rewards;
begin
  if not public.is_gm_admin() then
    raise exception '只有線上 GM 管理員可以發放獎勵。';
  end if;
  if p_audience_type not in ('all', 'user') then
    raise exception '發放範圍無效。';
  end if;
  if p_audience_type = 'user' then
    select user_id into v_target
    from public.player_profiles
    where username_lower = lower(trim(coalesce(p_target_username, '')));
    if v_target is null then
      raise exception '找不到目標玩家帳號：%（對方需先登入一次）', p_target_username;
    end if;
  end if;

  insert into public.gm_rewards (
    title, body, audience_type, target_user_id,
    kafra, dust, festival_ball, white_lady_ball, snake_lord_ball, created_by
  )
  values (
    trim(p_title), trim(coalesce(p_body, '')), p_audience_type, v_target,
    coalesce(p_kafra, 0), coalesce(p_dust, 0),
    coalesce(p_festival_ball, 0), coalesce(p_white_lady_ball, 0), coalesce(p_snake_lord_ball, 0),
    v_uid
  )
  returning * into v_row;

  return v_row;
end;
$$;

-- The cloud save and its inventory share one row lock with the mail mutation.
create or replace function public.phase4_lock_save(p_user uuid)
returns public.player_saves
language plpgsql set search_path = public
as $$
declare
  v_save public.player_saves;
begin
  select * into v_save from public.player_saves where user_id = p_user for update;
  if not found then raise exception '請先同步角色存檔。'; end if;
  return v_save;
end;
$$;

create or replace function public.phase4_store_account(p_user uuid, p_account jsonb)
returns void
language sql set search_path = public
as $$
  update public.player_saves
  set payload = jsonb_set(payload, array['entries','ro-survivors.account.v1'], to_jsonb(p_account::text)),
      revision = revision + 1
  where user_id = p_user;
$$;

revoke all on function public.phase4_lock_save(uuid) from public, anon, authenticated;
revoke all on function public.phase4_store_account(uuid,jsonb) from public, anon, authenticated;

create or replace function public.phase4_credit_reward(
  p_user uuid, p_kafra integer, p_dust integer, p_festival integer, p_white integer, p_snake integer
)
returns void
language plpgsql set search_path = public
as $$
declare
  v_save public.player_saves;
  v_account jsonb;
  v_festival jsonb;
begin
  v_save := public.phase4_lock_save(p_user);
  v_account := (v_save.payload #>> '{entries,ro-survivors.account.v1}')::jsonb;
  if jsonb_typeof(v_account) is distinct from 'object' then raise exception '雲端帳戶資料無效。'; end if;
  v_account := v_account || jsonb_build_object(
    'kafra', coalesce((v_account->>'kafra')::bigint, 0) + p_kafra,
    'cardDust', coalesce((v_account->>'cardDust')::bigint, 0) + p_dust
  );
  v_festival := coalesce(v_account->'festival', '{"balls":[0,0,0],"incense":0}'::jsonb);
  v_festival := jsonb_set(v_festival, '{balls}', jsonb_build_array(
    coalesce((v_festival #>> '{balls,0}')::bigint, 0) + p_festival,
    coalesce((v_festival #>> '{balls,1}')::bigint, 0) + p_white,
    coalesce((v_festival #>> '{balls,2}')::bigint, 0) + p_snake
  ));
  perform public.phase4_store_account(p_user, jsonb_set(v_account, '{festival}', v_festival));
end;
$$;
revoke all on function public.phase4_credit_reward(uuid,integer,integer,integer,integer,integer) from public, anon, authenticated;

create or replace function public.claim_gm_reward(p_reward_id uuid)
returns public.gm_rewards
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_reward public.gm_rewards;
  v_claim public.gm_claims;
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;

  select * into v_reward
  from public.gm_rewards
  where id = p_reward_id
    and (audience_type = 'all' or target_user_id = v_uid);
  if not found then
    raise exception '找不到此獎勵信件。';
  end if;

  insert into public.gm_claims (reward_id, user_id, read_at, claimed_at)
  values (p_reward_id, v_uid, now(), null)
  on conflict (reward_id, user_id) do nothing;

  select * into v_claim
  from public.gm_claims
  where reward_id = p_reward_id and user_id = v_uid
  for update;

  if v_claim.claimed_at is not null then
    raise exception '這封信件的獎勵已經領取過了。';
  end if;

  update public.gm_claims
  set claimed_at = now(), read_at = now()
  where reward_id = p_reward_id and user_id = v_uid;

  perform public.phase4_credit_reward(v_uid, v_reward.kafra, v_reward.dust, v_reward.festival_ball, v_reward.white_lady_ball, v_reward.snake_lord_ball);
  return v_reward;
end;
$$;

create or replace function public.mark_gm_rewards_read(p_reward_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null or p_reward_ids is null then return; end if;
  foreach v_id in array p_reward_ids loop
    insert into public.gm_claims (reward_id, user_id, read_at)
    values (v_id, v_uid, now())
    on conflict (reward_id, user_id) do nothing;
  end loop;
end;
$$;

create or replace function public.delete_gm_claim(p_reward_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;
  update public.gm_claims
  set deleted_at = now()
  where reward_id = p_reward_id and user_id = v_uid and claimed_at is not null;
  if not found then
    raise exception '請先領取附件再刪除信件。';
  end if;
end;
$$;

-- 8.3 Friendships
create or replace function public.send_friend_request(p_username text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_target public.player_profiles;
  v_existing public.friendships;
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;
  select * into v_target
  from public.player_profiles
  where username_lower = lower(trim(coalesce(p_username, '')));
  if not found then
    raise exception '找不到玩家「%」（對方需先登入雲端帳號一次）。', trim(coalesce(p_username, ''));
  end if;
  if v_target.user_id = v_uid then
    raise exception '無法將自己加為好友。';
  end if;

  select * into v_existing
  from public.friendships
  where least(requester_id, addressee_id) = least(v_uid, v_target.user_id)
    and greatest(requester_id, addressee_id) = greatest(v_uid, v_target.user_id)
  for update;

  if found then
    if v_existing.status = 'accepted' then
      raise exception '你們已經是好友了。';
    end if;
    if v_existing.requester_id = v_uid then
      raise exception '已送出好友邀請，請等待對方確認。';
    end if;
    update public.friendships set status = 'accepted', updated_at = now() where id = v_existing.id;
    return jsonb_build_object('status', 'accepted', 'username', v_target.username);
  end if;

  insert into public.friendships (requester_id, addressee_id, status)
  values (v_uid, v_target.user_id, 'pending');

  return jsonb_build_object('status', 'pending', 'username', v_target.username);
end;
$$;

create or replace function public.respond_friend_request(p_friendship_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.friendships;
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;
  select * into v_row from public.friendships where id = p_friendship_id for update;
  if not found or v_row.addressee_id <> v_uid or v_row.status <> 'pending' then
    raise exception '找不到待確認的好友邀請。';
  end if;
  if p_accept then
    update public.friendships set status = 'accepted', updated_at = now() where id = p_friendship_id;
  else
    delete from public.friendships where id = p_friendship_id;
  end if;
end;
$$;

create or replace function public.remove_friendship(p_friendship_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;
  delete from public.friendships
  where id = p_friendship_id and (requester_id = v_uid or addressee_id = v_uid);
end;
$$;

create or replace function public.list_friends()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_friends jsonb;
  v_incoming jsonb;
  v_outgoing jsonb;
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'friendshipId', f.id,
    'userId', p.user_id,
    'username', p.username,
    'mainCharName', p.main_char_name,
    'mainJob', p.main_job,
    'mainLevel', p.main_level,
    'bestGs', p.best_gs,
    'bestTower', p.best_tower,
    'bestNg', p.best_ng,
    'lastSeenAt', p.last_seen_at,
    'online', (p.last_seen_at >= now() - interval '3 minutes')
  ) order by (p.last_seen_at >= now() - interval '3 minutes') desc, p.username asc), '[]'::jsonb)
  into v_friends
  from public.friendships f
  join public.player_profiles p
    on p.user_id = case when f.requester_id = v_uid then f.addressee_id else f.requester_id end
  where f.status = 'accepted' and (f.requester_id = v_uid or f.addressee_id = v_uid);

  select coalesce(jsonb_agg(jsonb_build_object(
    'friendshipId', f.id,
    'userId', p.user_id,
    'username', p.username,
    'mainCharName', p.main_char_name,
    'mainJob', p.main_job,
    'mainLevel', p.main_level,
    'createdAt', f.created_at
  ) order by f.created_at desc), '[]'::jsonb)
  into v_incoming
  from public.friendships f
  join public.player_profiles p on p.user_id = f.requester_id
  where f.status = 'pending' and f.addressee_id = v_uid;

  select coalesce(jsonb_agg(jsonb_build_object(
    'friendshipId', f.id,
    'userId', p.user_id,
    'username', p.username,
    'createdAt', f.created_at
  ) order by f.created_at desc), '[]'::jsonb)
  into v_outgoing
  from public.friendships f
  join public.player_profiles p on p.user_id = f.addressee_id
  where f.status = 'pending' and f.requester_id = v_uid;

  return jsonb_build_object('friends', v_friends, 'incoming', v_incoming, 'outgoing', v_outgoing);
end;
$$;

-- 8.4 Friend Gear Gifting
alter table public.player_gifts drop constraint if exists player_gifts_sender_id_item_uid_key;
create unique index if not exists idx_player_gift_active_uid on public.player_gifts(sender_id, item_uid)
  where cancelled_at is null;

create or replace function public.phase4_guard_sent_gear()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if exists (
    select 1 from jsonb_array_elements(coalesce(
      (new.payload #>> '{entries,ro-survivors.account.v1}')::jsonb->'inventory', '[]'::jsonb
    )) i
    join public.player_gifts g on g.sender_id = new.user_id and g.item_uid = i->>'uid'
    where g.cancelled_at is null
  ) then raise exception '存檔含已送出的裝備，請重新載入雲端存檔。'; end if;
  return new;
end;
$$;
revoke all on function public.phase4_guard_sent_gear() from public, anon, authenticated;
drop trigger if exists trg_phase4_guard_sent_gear on public.player_saves;
create trigger trg_phase4_guard_sent_gear before insert or update on public.player_saves
for each row execute function public.phase4_guard_sent_gear();

create or replace function public.send_gear_gift(
  p_recipient_id uuid,
  p_item_uid text,
  p_item_payload jsonb,
  p_message text default ''
)
returns public.player_gifts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_sender_name text;
  v_recipient_name text;
  v_pending_count integer;
  v_item jsonb;
  v_row public.player_gifts;
  v_save public.player_saves;
  v_account jsonb;
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;
  if p_recipient_id is null or p_recipient_id = v_uid then
    raise exception '收件對象無效。';
  end if;
  if not exists (
    select 1 from public.friendships
    where status = 'accepted'
      and least(requester_id, addressee_id) = least(v_uid, p_recipient_id)
      and greatest(requester_id, addressee_id) = greatest(v_uid, p_recipient_id)
  ) then
    raise exception '只能贈送裝備給已互加的好友。';
  end if;
  v_save := public.phase4_lock_save(v_uid);
  v_account := (v_save.payload #>> '{entries,ro-survivors.account.v1}')::jsonb;
  select item into v_item from jsonb_array_elements(v_account->'inventory') item
  where item->>'uid' = p_item_uid;
  if not found or (v_item->>'safe') = 'true' or not (v_item ? 'itemId') then
    raise exception '找不到可贈送的裝備，請確認未上鎖。';
  end if;
  if exists (
    select 1 from jsonb_array_elements((v_save.payload #>> '{entries,ro-survivors.characters.v1}')::jsonb) c,
    lateral jsonb_each_text(coalesce(c->'equipped','{}'::jsonb)) e
    where e.value = p_item_uid
  ) then raise exception '請先卸下裝備。'; end if;

  select count(*) into v_pending_count
  from public.player_gifts
  where sender_id = v_uid and claimed_at is null and cancelled_at is null;
  if v_pending_count >= 20 then
    raise exception '待對方領取的贈禮已達上限（20 件），請等好友領取後再送。';
  end if;

  select coalesce(username, '好友') into v_sender_name from public.player_profiles where user_id = v_uid;
  select coalesce(username, '好友') into v_recipient_name from public.player_profiles where user_id = p_recipient_id;

  insert into public.player_gifts (
    sender_id, sender_name, recipient_id, recipient_name, item_uid, item_payload, message
  )
  values (
    v_uid, coalesce(v_sender_name, '好友'), p_recipient_id, coalesce(v_recipient_name, '好友'),
    p_item_uid, v_item - 'owner' - 'safe', left(trim(coalesce(p_message, '')), 200)
  )
  returning * into v_row;
  v_account := jsonb_set(v_account, '{inventory}', (
    select coalesce(jsonb_agg(item), '[]'::jsonb) from jsonb_array_elements(v_account->'inventory') item
    where item->>'uid' <> p_item_uid
  ));
  perform public.phase4_store_account(v_uid, v_account);

  return v_row;
end;
$$;

create or replace function public.claim_player_gift(p_gift_id uuid)
returns public.player_gifts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.player_gifts;
  v_save public.player_saves;
  v_account jsonb;
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;
  select * into v_row from public.player_gifts where id = p_gift_id for update;
  if not found or v_row.recipient_id <> v_uid then
    raise exception '找不到這份好友贈禮。';
  end if;
  if v_row.cancelled_at is not null then
    raise exception '對方已收回這份贈禮。';
  end if;
  if v_row.claimed_at is not null then
    raise exception '這份裝備贈禮已經領取過了。';
  end if;

  v_save := public.phase4_lock_save(v_uid);
  v_account := (v_save.payload #>> '{entries,ro-survivors.account.v1}')::jsonb;
  if jsonb_typeof(v_account->'inventory') is distinct from 'array' then
    raise exception '雲端背包資料無效。';
  end if;
  update public.player_gifts set claimed_at = now() where id = p_gift_id returning * into v_row;
  v_account := jsonb_set(v_account, '{inventory}', (v_account->'inventory') || jsonb_build_array(v_row.item_payload || jsonb_build_object('uid','gift_' || replace(v_row.id::text,'-',''))));
  perform public.phase4_store_account(v_uid, v_account);
  return v_row;
end;
$$;

create or replace function public.cancel_player_gift(p_gift_id uuid)
returns public.player_gifts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.player_gifts;
  v_save public.player_saves;
  v_account jsonb;
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;
  select * into v_row from public.player_gifts where id = p_gift_id for update;
  if not found or v_row.sender_id <> v_uid then
    raise exception '找不到這份送出的贈禮。';
  end if;
  if v_row.claimed_at is not null then
    raise exception '好友已領取，無法收回。';
  end if;
  if v_row.cancelled_at is not null then
    raise exception '這份贈禮已經收回過了。';
  end if;

  v_save := public.phase4_lock_save(v_uid);
  v_account := (v_save.payload #>> '{entries,ro-survivors.account.v1}')::jsonb;
  if jsonb_typeof(v_account->'inventory') is distinct from 'array' then
    raise exception '雲端背包資料無效。';
  end if;
  update public.player_gifts set cancelled_at = now() where id = p_gift_id returning * into v_row;
  v_account := jsonb_set(v_account, '{inventory}', (v_account->'inventory') || jsonb_build_array(v_row.item_payload));
  perform public.phase4_store_account(v_uid, v_account);
  return v_row;
end;
$$;

create or replace function public.delete_player_gift(p_gift_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;
  update public.player_gifts
  set deleted_at = now()
  where id = p_gift_id and recipient_id = v_uid and claimed_at is not null;
  if not found then
    raise exception '請先領取裝備再刪除信件。';
  end if;
end;
$$;

-- 8.5 Guilds
create or replace function public.create_guild(
  p_name text,
  p_tag text default '',
  p_notice text default ''
)
returns public.guilds
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := trim(coalesce(p_name, ''));
  v_tag text := left(trim(coalesce(p_tag, '')), 6);
  v_notice text := left(trim(coalesce(p_notice, '')), 200);
  v_guild public.guilds;
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;
  if char_length(v_name) < 2 or char_length(v_name) > 20 then
    raise exception '公會名稱需為 2～20 個字元。';
  end if;
  if exists (select 1 from public.guild_members where user_id = v_uid) then
    raise exception '你目前已在公會中，請先退出再建立新公會。';
  end if;
  if exists (select 1 from public.guilds where name_lower = lower(v_name)) then
    raise exception '此公會名稱已被使用。';
  end if;

  insert into public.guilds (name, tag, notice, leader_id, points)
  values (v_name, v_tag, v_notice, v_uid, 0)
  returning * into v_guild;

  insert into public.guild_members (guild_id, user_id, role, contribution)
  values (v_guild.id, v_uid, 'leader', 0);

  update public.player_profiles set guild_id = v_guild.id where user_id = v_uid;
  return v_guild;
end;
$$;

create or replace function public.join_guild(p_guild_id uuid)
returns public.guilds
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_guild public.guilds;
  v_count integer;
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;
  if exists (select 1 from public.guild_members where user_id = v_uid) then
    raise exception '你已經在公會中了。';
  end if;
  select * into v_guild from public.guilds where id = p_guild_id for update;
  if not found then raise exception '找不到此公會。'; end if;
  select count(*) into v_count from public.guild_members where guild_id = p_guild_id;
  if v_count >= 30 then raise exception '此公會人數已滿（上限 30 人）。'; end if;

  insert into public.guild_members (guild_id, user_id, role, contribution)
  values (p_guild_id, v_uid, 'member', 0);

  update public.player_profiles set guild_id = p_guild_id where user_id = v_uid;
  return v_guild;
end;
$$;

create or replace function public.leave_guild()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_mem public.guild_members;
  v_next uuid;
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;
  select * into v_mem from public.guild_members where user_id = v_uid for update;
  if not found then raise exception '你目前不在任何公會中。'; end if;

  delete from public.guild_members where user_id = v_uid;
  update public.player_profiles set guild_id = null where user_id = v_uid;

  if v_mem.role = 'leader' then
    select user_id into v_next
    from public.guild_members
    where guild_id = v_mem.guild_id
    order by joined_at asc
    limit 1;

    if v_next is null then
      delete from public.guilds where id = v_mem.guild_id;
    else
      update public.guild_members set role = 'leader' where user_id = v_next;
      update public.guilds set leader_id = v_next where id = v_mem.guild_id;
    end if;
  end if;
end;
$$;

create or replace function public.update_guild_notice(p_notice text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;
  update public.guilds
  set notice = left(trim(coalesce(p_notice, '')), 200)
  where leader_id = v_uid;
  if not found then raise exception '只有公會長可以修改公告。'; end if;
end;
$$;

create or replace function public.guild_checkin()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today text := public.taipei_today();
  v_mem public.guild_members;
  v_points integer;
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;
  select * into v_mem from public.guild_members where user_id = v_uid for update;
  if not found then raise exception '請先加入公會。'; end if;
  if v_mem.last_checkin_day = v_today then
    raise exception '今天已經完成公會簽到了，明天再來！';
  end if;

  update public.guild_members
  set contribution = contribution + 10, last_checkin_day = v_today
  where user_id = v_uid;

  update public.guilds
  set points = points + 10
  where id = v_mem.guild_id
  returning points into v_points;

  perform public.phase4_credit_reward(v_uid, 50, 0, 0, 0, 0);
  return jsonb_build_object('points', v_points, 'kafraBonus', 50, 'day', v_today);
end;
$$;

-- 8.6 World Boss (Cumulative Cooperative Damage)
create or replace function public.ensure_active_world_boss()
returns public.world_bosses
language plpgsql
security definer
set search_path = public
as $$
declare
  v_boss public.world_bosses;
  v_total integer;
  v_idx integer;
  v_keys text[] := array['baphomet', 'bacsojin', 'dark_snake_lord', 'dark_lord', 'mistress'];
  v_titles text[] := array['世界王・巴風特', '世界王・白素貞', '世界王・邪惡蛇王', '世界王・黑暗之王', '世界王・蜂后'];
  v_hps bigint[] := array[250000, 350000, 450000, 550000, 300000];
begin
  if auth.uid() is null then raise exception '請先登入雲端帳號。'; end if;
  perform pg_advisory_xact_lock(81402);
  select * into v_boss from public.world_bosses where status = 'active' order by created_at desc limit 1;
  if found then return v_boss; end if;

  -- Rotate to the next boss when there is no active encounter.
  select count(*) into v_total from public.world_bosses;
  v_idx := (v_total % array_length(v_keys, 1)) + 1;

  insert into public.world_bosses (
    boss_key, title, max_hp, current_hp,
    reward_festival_ball, reward_white_lady_ball, reward_snake_lord_ball, reward_kafra, reward_dust
  )
  values (
    v_keys[v_idx], v_titles[v_idx], v_hps[v_idx], v_hps[v_idx],
    2, case when v_idx = 2 then 2 else 1 end, case when v_idx = 3 then 2 else 0 end, 300, 30
  )
  returning * into v_boss;

  return v_boss;
end;
$$;

create or replace function public.get_world_boss_state()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_boss public.world_bosses;
  v_today text := public.taipei_today();
  v_attempts integer := 0;
  v_ranking jsonb;
  v_recent_defeated jsonb;
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;
  v_boss := public.ensure_active_world_boss();

  select count(*) into v_attempts
  from public.world_boss_hits
  where user_id = v_uid and hit_day = v_today;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  into v_ranking
  from (
    select
      h.user_id as "userId",
      max(h.username) as username,
      sum(h.damage)::bigint as damage,
      count(*)::int as hits
    from public.world_boss_hits h
    where h.boss_id = v_boss.id
    group by h.user_id
    order by sum(h.damage) desc
    limit 15
  ) t;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', b.id,
    'title', b.title,
    'defeatedAt', b.defeated_at,
    'festivalBall', b.reward_festival_ball,
    'whiteLadyBall', b.reward_white_lady_ball,
    'snakeLordBall', b.reward_snake_lord_ball,
    'kafra', b.reward_kafra,
    'dust', b.reward_dust,
    'claimed', exists (select 1 from public.world_boss_claims c where c.boss_id = b.id and c.user_id = v_uid)
  ) order by b.defeated_at desc), '[]'::jsonb)
  into v_recent_defeated
  from public.world_bosses b
  where b.status = 'defeated'
    and exists (select 1 from public.world_boss_hits h where h.boss_id = b.id and h.user_id = v_uid)
    and not exists (select 1 from public.world_boss_claims c where c.boss_id = b.id and c.user_id = v_uid and c.deleted_at is not null);

  return jsonb_build_object(
    'boss', row_to_json(v_boss),
    'attemptsUsed', v_attempts,
    'maxAttempts', 3,
    'ranking', v_ranking,
    'defeatedRewards', v_recent_defeated
  );
end;
$$;

create or replace function public.submit_world_boss_damage(
  p_boss_id uuid,
  p_damage bigint,
  p_char_name text default '',
  p_char_job text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today text := public.taipei_today();
  v_boss public.world_bosses;
  v_attempts integer;
  v_username text;
  v_dmg bigint := least(50000000, greatest(1, coalesce(p_damage, 0)));
  v_defeated boolean := false;
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 629));
  select * into v_boss from public.world_bosses where id = p_boss_id for update;
  if not found or v_boss.status <> 'active' then
    raise exception '這隻世界王已被討伐，請重新整理挑戰下一隻！';
  end if;

  select count(*) into v_attempts
  from public.world_boss_hits
  where user_id = v_uid and hit_day = v_today;
  if v_attempts >= 3 then
    raise exception '今天的 3 次世界王挑戰機會已用完，明天再戰！';
  end if;

  select coalesce(username, '冒險者') into v_username from public.player_profiles where user_id = v_uid;

  insert into public.world_boss_hits (boss_id, user_id, username, damage, char_name, char_job, hit_day)
  values (p_boss_id, v_uid, coalesce(v_username, '冒險者'), v_dmg, left(coalesce(p_char_name, ''), 32), left(coalesce(p_char_job, ''), 32), v_today);

  if v_boss.current_hp <= v_dmg then
    v_defeated := true;
    update public.world_bosses
    set current_hp = 0, status = 'defeated', defeated_at = now()
    where id = p_boss_id
    returning * into v_boss;
  else
    update public.world_bosses
    set current_hp = current_hp - v_dmg
    where id = p_boss_id
    returning * into v_boss;
  end if;

  return jsonb_build_object(
    'boss', row_to_json(v_boss),
    'damage', v_dmg,
    'defeated', v_defeated,
    'attemptsUsed', v_attempts + 1,
    'maxAttempts', 3
  );
end;
$$;

create or replace function public.claim_world_boss_reward(p_boss_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_boss public.world_bosses;
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;
  select * into v_boss from public.world_bosses where id = p_boss_id;
  if not found or v_boss.status <> 'defeated' then
    raise exception '此世界王尚未被擊破。';
  end if;
  if not exists (select 1 from public.world_boss_hits where boss_id = p_boss_id and user_id = v_uid) then
    raise exception '你沒有參與這隻世界王的討伐。';
  end if;
  if exists (select 1 from public.world_boss_claims where boss_id = p_boss_id and user_id = v_uid) then
    raise exception '這隻世界王的討伐獎勵已經領取過了。';
  end if;

  insert into public.world_boss_claims (boss_id, user_id, claimed_at)
  values (p_boss_id, v_uid, now());
  perform public.phase4_credit_reward(v_uid, v_boss.reward_kafra, v_boss.reward_dust,
    v_boss.reward_festival_ball, v_boss.reward_white_lady_ball, v_boss.reward_snake_lord_ball);

  return jsonb_build_object(
    'title', v_boss.title,
    'kafra', v_boss.reward_kafra,
    'dust', v_boss.reward_dust,
    'festivalBall', v_boss.reward_festival_ball,
    'whiteLadyBall', v_boss.reward_white_lady_ball,
    'snakeLordBall', v_boss.reward_snake_lord_ball
  );
end;
$$;

create or replace function public.delete_world_boss_claim(p_boss_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception '請先登入雲端帳號。'; end if;
  update public.world_boss_claims
  set deleted_at = now()
  where boss_id = p_boss_id and user_id = v_uid;
end;
$$;

-- 8.7 Chat Messages
create or replace function public.post_chat_message(p_channel text, p_body text)
returns public.chat_messages
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_body text := trim(coalesce(p_body, ''));
  v_username text;
  v_guild_id uuid := null;
  v_last timestamptz;
  v_row public.chat_messages;
begin
  if v_uid is null then raise exception '請先登入雲端帳號才能聊天。'; end if;
  if p_channel not in ('world', 'guild') then raise exception '無效的聊天頻道。'; end if;
  if char_length(v_body) < 1 or char_length(v_body) > 200 then
    raise exception '訊息長度需為 1～200 字元。';
  end if;

  select max(created_at) into v_last from public.chat_messages where user_id = v_uid;
  if v_last is not null and now() - v_last < interval '1.5 seconds' then
    raise exception '發言太快了，請稍等一下再送出。';
  end if;

  if p_channel = 'guild' then
    select guild_id into v_guild_id from public.guild_members where user_id = v_uid;
    if v_guild_id is null then raise exception '請先加入公會才能在公會頻道發言。'; end if;
  end if;

  select coalesce(username, '冒險者') into v_username from public.player_profiles where user_id = v_uid;

  insert into public.chat_messages (channel, guild_id, user_id, username, body)
  values (p_channel, v_guild_id, v_uid, coalesce(v_username, '冒險者'), v_body)
  returning * into v_row;

  return v_row;
end;
$$;

-- 8.8 Unified Online Mailbox Fetch (single RPC for GM rewards + Friend Gifts + World Boss rewards)
create or replace function public.fetch_online_mailbox()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_gm jsonb;
  v_gifts jsonb;
  v_boss jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('gmRewards', '[]'::jsonb, 'gifts', '[]'::jsonb, 'bossRewards', '[]'::jsonb);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id,
    'title', r.title,
    'body', r.body,
    'audience', r.audience_type,
    'kafra', r.kafra,
    'dust', r.dust,
    'festivalBall', r.festival_ball,
    'whiteLadyBall', r.white_lady_ball,
    'snakeLordBall', r.snake_lord_ball,
    'at', floor(extract(epoch from r.created_at) * 1000)::bigint,
    'read', (c.read_at is not null or c.claimed_at is not null),
    'claimed', (c.claimed_at is not null)
  ) order by r.created_at desc), '[]'::jsonb)
  into v_gm
  from public.gm_rewards r
  left join public.gm_claims c on c.reward_id = r.id and c.user_id = v_uid
  where (r.audience_type = 'all' or r.target_user_id = v_uid)
    and (c.deleted_at is null);

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id,
    'senderId', g.sender_id,
    'senderName', g.sender_name,
    'itemUid', g.item_uid,
    'item', g.item_payload,
    'message', g.message,
    'at', floor(extract(epoch from g.created_at) * 1000)::bigint,
    'claimed', (g.claimed_at is not null)
  ) order by g.created_at desc), '[]'::jsonb)
  into v_gifts
  from public.player_gifts g
  where g.recipient_id = v_uid
    and g.cancelled_at is null
    and g.deleted_at is null;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', b.id,
    'title', b.title,
    'kafra', b.reward_kafra,
    'dust', b.reward_dust,
    'festivalBall', b.reward_festival_ball,
    'whiteLadyBall', b.reward_white_lady_ball,
    'snakeLordBall', b.reward_snake_lord_ball,
    'at', floor(extract(epoch from coalesce(b.defeated_at, b.created_at)) * 1000)::bigint,
    'claimed', (c.claimed_at is not null)
  ) order by coalesce(b.defeated_at, b.created_at) desc), '[]'::jsonb)
  into v_boss
  from public.world_bosses b
  left join public.world_boss_claims c on c.boss_id = b.id and c.user_id = v_uid
  where b.status = 'defeated'
    and exists (select 1 from public.world_boss_hits h where h.boss_id = b.id and h.user_id = v_uid)
    and (c.deleted_at is null);

  return jsonb_build_object(
    'gmRewards', v_gm,
    'gifts', v_gifts,
    'bossRewards', v_boss
  );
end;
$$;

-- Grant execute permissions to authenticated users
grant execute on function public.taipei_today() to authenticated;
grant execute on function public.upsert_player_profile(text, text, text, integer, integer, integer, integer, integer) to authenticated;
grant execute on function public.heartbeat_presence() to authenticated;
grant execute on function public.is_gm_admin() to authenticated;
grant execute on function public.issue_gm_reward(text, text, text, integer, integer, integer, integer, integer, text) to authenticated;
grant execute on function public.claim_gm_reward(uuid) to authenticated;
grant execute on function public.mark_gm_rewards_read(uuid[]) to authenticated;
grant execute on function public.delete_gm_claim(uuid) to authenticated;
grant execute on function public.send_friend_request(text) to authenticated;
grant execute on function public.respond_friend_request(uuid, boolean) to authenticated;
grant execute on function public.remove_friendship(uuid) to authenticated;
grant execute on function public.list_friends() to authenticated;
grant execute on function public.send_gear_gift(uuid, text, jsonb, text) to authenticated;
grant execute on function public.claim_player_gift(uuid) to authenticated;
grant execute on function public.cancel_player_gift(uuid) to authenticated;
grant execute on function public.delete_player_gift(uuid) to authenticated;
grant execute on function public.create_guild(text, text, text) to authenticated;
grant execute on function public.join_guild(uuid) to authenticated;
grant execute on function public.leave_guild() to authenticated;
grant execute on function public.update_guild_notice(text) to authenticated;
grant execute on function public.guild_checkin() to authenticated;
grant execute on function public.ensure_active_world_boss() to authenticated;
grant execute on function public.get_world_boss_state() to authenticated;
grant execute on function public.submit_world_boss_damage(uuid, bigint, text, text) to authenticated;
grant execute on function public.claim_world_boss_reward(uuid) to authenticated;
grant execute on function public.delete_world_boss_claim(uuid) to authenticated;
grant execute on function public.post_chat_message(text, text) to authenticated;
grant execute on function public.fetch_online_mailbox() to authenticated;
