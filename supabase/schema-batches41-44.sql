-- Apply after schema-phase4.sql and schema-expedition.sql. No scheduled job or save migration.
begin;
create table if not exists public.rally_hits (
  slot timestamptz not null,
  player uuid not null references auth.users on delete cascade,
  attempt smallint not null check (attempt between 1 and 3),
  guild_id uuid,
  username text not null,
  guild_name text,
  damage int not null check (damage > 0),
  primary key(slot,player,attempt)
);
create index if not exists rally_by_guild on public.rally_hits(guild_id,slot);
create index if not exists expedition_by_week on public.world_boss_hits(expedition_guild,created_at);
create table if not exists public.guild_milestones (
  guild_id uuid not null references public.guilds on delete cascade,
  week_start date not null,
  mission text not null check (mission in ('team','strikes')),
  primary key(guild_id,week_start,mission)
);
alter table public.rally_hits enable row level security;
alter table public.guild_milestones enable row level security;
revoke all on public.rally_hits,public.guild_milestones from public,anon,authenticated;

-- Weekly progress belongs to the guild at the time of each hit.
create or replace function public.guild_campaign(p_action text default 'view')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=auth.uid(); g public.guilds;
  monday date:=date_trunc('week',now() at time zone 'Asia/Taipei')::date;
  since timestamptz:=monday::timestamp at time zone 'Asia/Taipei';
  players int; strikes int; completed jsonb;
begin
  if uid is null then raise exception '請先登入'; end if;
  select gu.* into g from public.guilds gu join public.guild_members m on m.guild_id=gu.id where m.user_id=uid;
  if not found then raise exception '請先加入公會'; end if;
  select count(distinct player),count(*) into players,strikes from (
    select player from public.rally_hits where guild_id=g.id and slot>=since
    union all select user_id from public.world_boss_hits where expedition_guild=g.id and created_at>=since
  ) t;
  if p_action in ('team','strikes') then
    if (p_action='team' and players<2) or (p_action='strikes' and strikes<6) then
      raise exception '公會任務尚未完成';
    end if;
    insert into public.guild_milestones values(g.id,monday,p_action) on conflict do nothing;
    if not found then raise exception '本週公會已領取';end if;
    update public.guilds set points=points+case when p_action='team' then 30 else 60 end
      where id=g.id returning * into g;
  elsif p_action is distinct from 'view' then raise exception '未知的公會任務';end if;
  select coalesce(jsonb_agg(mission),'[]') into completed from public.guild_milestones where guild_id=g.id and week_start=monday;
  return jsonb_build_object('week',monday,'players',players,'strikes',strikes,'completed',completed,'points',g.points);
end $$;

-- The last slot stays visible for standings until the next one starts.
create or replace function public.rally_schedule(p_now timestamptz)
returns table(slot timestamptz, next_slot timestamptz)
language sql stable set search_path='' as $$
  with t as (select p_now at time zone 'Asia/Taipei' as local_time),
  s as (select date_trunc('day',local_time) as d, extract(hour from local_time) as h from t)
  select (d+case when h<12 then interval '-4 hours' when h<20 then interval '12 hours' else interval '20 hours' end) at time zone 'Asia/Taipei',
         (d+case when h<12 then interval '12 hours' when h<20 then interval '20 hours' else interval '36 hours' end) at time zone 'Asia/Taipei' from s
$$;

-- No damage supplied by the client. The expected slot and attempt make repeated submissions safe.
create or replace function public.world_rally(p_slot timestamptz default null,p_attempt int default 0)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=auth.uid(); t timestamptz:=now(); start_at timestamptz; next_at timestamptz; ends_at timestamptz;
  hp constant int:=180000;
  total int; used int; mine int; amount int:=0; hit_name text; g public.guilds;
  individuals jsonb; guild_board jsonb; title text;
begin
  if uid is null then raise exception '請先登入'; end if;
  select slot,next_slot into start_at,next_at from public.rally_schedule(t);
  ends_at:=start_at+interval '30 minutes';
  title:=case when extract(hour from start_at at time zone 'Asia/Taipei')=12 then '熾日巨獸' else '夜幕龍王' end;
  if p_attempt<>0 then
    if p_slot is distinct from start_at or t>=ends_at then raise exception '場次已變更或結束，請重新整理';end if;
    perform pg_advisory_xact_lock(414404);
    if clock_timestamp()>=ends_at then raise exception '討伐時間已結束';end if;
  end if;
  select coalesce(sum(damage),0),count(*) filter(where player=uid),coalesce(sum(damage) filter(where player=uid),0)
    into total,used,mine from public.rally_hits where slot=start_at;
  select gu.* into g from public.guilds gu join public.guild_members m on m.guild_id=gu.id where m.user_id=uid;
  if p_attempt<>0 then
    if total>=hp then raise exception '世界王已擊破';end if;
    if used>=3 or used+1<>p_attempt then raise exception '出擊次數已更新，請重新整理';end if;
    select coalesce(nullif(username,''),'冒險者') into hit_name from public.player_profiles where user_id=uid;
    -- Lv.2 increases every strike, Lv.4 adds a finisher to the third strike.
    amount:=least(hp-total,30000+case when g.points>=50 then 3000 else 0 end+
      case when g.points>=350 and p_attempt=3 then 10000 else 0 end);
    insert into public.rally_hits(slot,player,attempt,guild_id,username,guild_name,damage)
      values(start_at,uid,p_attempt,g.id,coalesce(hit_name,'冒險者'),g.name,amount);
    total:=total+amount;used:=used+1;mine:=mine+amount;
    if total=hp then
      insert into public.gm_rewards(title,body,audience_type,target_user_id,kafra,festival_ball)
        select '限時討伐 · '||title,'全服協力擊破！感謝參與限時討伐。','user',player,100,1
        from public.rally_hits where slot=start_at group by player;
    end if;
  end if;
  select coalesce(jsonb_agg(x),'[]') into individuals from (
    select max(username) as name,sum(damage) as damage from public.rally_hits where slot=start_at
      group by player order by sum(damage) desc,player limit 20) x;
  select coalesce(jsonb_agg(x),'[]') into guild_board from (
    select max(guild_name) as name,sum(damage) as damage from public.rally_hits where slot=start_at and guild_id is not null
      group by guild_id order by sum(damage) desc,guild_id limit 20) x;
  return jsonb_build_object('title',title,'now',t,'slot',start_at,'ends',ends_at,'next',next_at,
    'hp',hp,'damage',total,'mine',mine,'lastHit',amount,'used',used,'players',individuals,'guilds',guild_board);
end $$;
revoke all on function public.guild_campaign(text),public.world_rally(timestamptz,int),public.rally_schedule(timestamptz) from public,anon;
grant execute on function public.guild_campaign(text),public.world_rally(timestamptz,int) to authenticated;
notify pgrst, 'reload schema';
commit;
