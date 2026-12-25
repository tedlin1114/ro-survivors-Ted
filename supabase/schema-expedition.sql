-- Batches 23–26. Apply after schema-phase4.sql. No change to player_saves.
begin;
create table if not exists public.expedition_rooms(
 code text primary key check(code ~ '^[a-f0-9]{12}$'),
 owner_id uuid not null references auth.users on delete cascade,
 difficulty int not null check(difficulty between -1 and 3),
 seats int not null check(seats between 1 and 5),
 touched timestamptz not null default now(), unique(owner_id)
);
create table if not exists public.expedition_runs(
 code text not null check(code ~ '^[a-f0-9]{12}$'),
 player uuid not null references auth.users on delete cascade,
 dungeon text not null check(dungeon in ('dark','abyss')),
 started timestamptz not null default now(), won boolean not null default false,
 paid_day text, reward_no int check(reward_no between 1 and 3), primary key(code,player)
);
create unique index if not exists expedition_daily on public.expedition_runs(player,dungeon,paid_day,reward_no) where paid_day is not null;
create index if not exists expedition_player on public.expedition_runs(player,started);
create table if not exists public.expedition_wallet(
 player uuid primary key references auth.users on delete cascade,
 coins integer not null default 0 check(coins>=0),
 quest_day text, bought_day text
);
alter table public.world_boss_hits add column if not exists expedition_guild uuid;
create index if not exists expedition_hit_day on public.world_boss_hits(hit_day,expedition_guild,user_id);
alter table public.expedition_rooms enable row level security;
alter table public.expedition_runs enable row level security;
alter table public.expedition_wallet enable row level security;
revoke all on public.expedition_rooms,public.expedition_runs,public.expedition_wallet from public,anon,authenticated;

create or replace function public.expedition_room(p_action text,p_code text,p_mode int,p_size int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null then raise exception '請登入';end if;
 if p_action='list' then
  return (select coalesce(jsonb_agg(x),'[]') from (
   select code,seats,difficulty,coalesce(p.username,'隊長') as captain
   from public.expedition_rooms r left join public.player_profiles p on p.user_id=r.owner_id
   where touched>now()-interval '35 seconds' and seats<5 and owner_id<>u and difficulty=p_mode
   order by seats desc,touched desc limit 20) x);
 elsif p_action='open' then
  delete from public.expedition_rooms where touched<now()-interval '1 day';
  insert into public.expedition_rooms(code,owner_id,difficulty,seats) values(p_code,u,p_mode,p_size)
  on conflict(owner_id) do update set touched=now(),seats=p_size,code=p_code,difficulty=p_mode;
 elsif p_action='close' then
  delete from public.expedition_rooms where owner_id=u and code=p_code;
 else raise exception '未知操作';end if;
 return '[]';
end $$;

-- Two different signed-in players must report the same clear. The game simulation remains peer-hosted.
create or replace function public.expedition_run(p_code text,p_dungeon text,p_finish boolean)
returns text language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); d text:=public.taipei_today(); participant uuid; n int; slot int;
begin
 if u is null then raise exception '請登入';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_code,451));
 if not p_finish then
  perform pg_advisory_xact_lock(hashtextextended(u::text,452));
  delete from public.expedition_runs where player=u and started<now()-interval '2 days';
  if exists(select from public.expedition_runs where code=p_code and player=u) then return '已登記';end if;
  if (select count(*) from public.expedition_runs where player=u and started>now()-interval '1 minute')>=6
   or (select count(*) from public.expedition_runs where code=p_code)>=5 then raise exception '登記次數過多或隊伍已滿';end if;
  insert into public.expedition_runs(code,player,dungeon) values(p_code,u,p_dungeon);
  return '已登記';
 end if;
 update public.expedition_runs set won=true where code=p_code and player=u and dungeon=p_dungeon
  and started between now()-interval '45 minutes' and now()-interval '5 seconds';
 if not found then raise exception '未登記或超出結算時間';end if;
 select count(*) into n from public.expedition_runs where code=p_code and dungeon=p_dungeon and won and started>now()-interval '45 minutes';
 if n<2 then return '等待另一位登入隊員確認通關，確認後自動寄信。';end if;
 for participant in select player from public.expedition_runs where code=p_code and dungeon=p_dungeon and won
   and paid_day is null and started>now()-interval '45 minutes' order by player loop
  perform pg_advisory_xact_lock(hashtextextended(participant::text,452));
  select count(*)+1 into slot from public.expedition_runs where player=participant and dungeon=p_dungeon and paid_day=d;
  if slot>3 then
   update public.expedition_runs set paid_day=d where code=p_code and player=participant;
  else
   update public.expedition_runs set paid_day=d,reward_no=slot where code=p_code and player=participant;
   insert into public.gm_rewards(title,body,audience_type,target_user_id,kafra,festival_ball,dust)
   values((case when p_dungeon='dark' then '黑暗之王' else '深淵湖' end)||
     (case when slot=1 then ' · 每日首通寶箱' else ' · 協力通關 '||slot end),
     '協力討伐成功！開啟信件領取獎勵。','user',participant,
     case when slot=1 then 150 else 50 end,(slot=1)::int,case when slot=1 then 10 else 5 end);
  end if;
 end loop;
 select reward_no into slot from public.expedition_runs where code=p_code and player=u;
 return case when slot=1 then '首通寶箱已寄至郵差信箱。' when slot is not null then '協力通關獎勵已寄至郵差信箱。'
  else '今日此副本的三次獎勵已發放。' end;
end $$;

-- Attribute hits at attack time so changing guilds cannot transfer contributions.
create or replace function public.expedition_hit() returns trigger language plpgsql security definer set search_path='' as $$
declare total bigint; threshold int;
begin
 select guild_id into new.expedition_guild from public.guild_members where user_id=new.user_id;
 if new.expedition_guild is not null then
  insert into public.expedition_wallet(player,coins) values(new.user_id,1)
  on conflict(player) do update set coins=public.expedition_wallet.coins+1;
 end if;
 select coalesce(sum(damage),0) into total from public.world_boss_hits where hit_day=new.hit_day and user_id=new.user_id;
 foreach threshold in array array[20000,60000,120000] loop
  if total<threshold and total+new.damage>=threshold then
   insert into public.gm_rewards(title,body,audience_type,target_user_id,kafra)
    values('世界王 · 累積傷害 '||threshold,'今日全服世界王累積傷害獎勵','user',new.user_id,threshold/400);
  end if;
 end loop;
 return new;
end $$;
drop trigger if exists expedition_contribution on public.world_boss_hits;
create trigger expedition_contribution before insert on public.world_boss_hits for each row execute function public.expedition_hit();
revoke all on function public.expedition_hit() from public,anon,authenticated;

create or replace function public.expedition_board(p_action text default 'view')
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); d text:=public.taipei_today(); gid uuid; personal bigint; collective bigint; mine bigint;
 w public.expedition_wallet; leaderboard jsonb; members jsonb;
begin
 if u is null then raise exception '請登入';end if;
 select guild_id into gid from public.guild_members where user_id=u;
 select coalesce(sum(damage) filter(where user_id=u),0),coalesce(sum(damage) filter(where expedition_guild=gid),0),
  coalesce(sum(damage) filter(where expedition_guild=gid and user_id=u),0) into personal,collective,mine
 from public.world_boss_hits where hit_day=d;
 if p_action<>'view' then
  if gid is null then raise exception '請先加入公會';end if;
  select * into w from public.expedition_wallet where player=u for update;
  if not found then raise exception '請先參與公會討伐';end if;
  if p_action='quest' then
   if mine=0 or collective<150000 or w.quest_day=d then raise exception '尚未完成或今日已領取';end if;
   update public.expedition_wallet set coins=coins+3,quest_day=d where player=u;
  elsif p_action in ('ball','dust') then
   if w.bought_day=d or w.coins<3 then raise exception '代幣不足或今天已兌換';end if;
   update public.expedition_wallet set coins=coins-3,bought_day=d where player=u;
   insert into public.gm_rewards(title,body,audience_type,target_user_id,festival_ball,dust)
    values('公會商店','討伐代幣兌換','user',u,(p_action='ball')::int,30*(p_action='dust')::int);
  else raise exception '不支援的操作';end if;
 end if;
 select * into w from public.expedition_wallet where player=u;
 select jsonb_agg(x) into leaderboard from (
  select max(username) as name,sum(damage) as total from public.world_boss_hits where hit_day=d group by user_id order by sum(damage) desc,user_id limit 20) x;
 select jsonb_agg(x) into members from (
  select max(username) as name,sum(damage) as total from public.world_boss_hits where hit_day=d and expedition_guild=gid group by user_id order by sum(damage) desc,user_id limit 30) x;
 return jsonb_build_object('personal',personal,'guild',collective,'mine',mine,'coins',coalesce(w.coins,0),
  'quest',w.quest_day=d,'bought',w.bought_day=d,'ranking',leaderboard,'members',members);
end $$;
revoke all on function public.expedition_board(text),public.expedition_room(text,text,int,int),public.expedition_run(text,text,boolean) from public,anon;
grant execute on function public.expedition_board(text),public.expedition_room(text,text,int,int),public.expedition_run(text,text,boolean) to authenticated;
commit;
