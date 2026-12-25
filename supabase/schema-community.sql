-- Run once after schema-phase4.sql. Reapplying preserves progress.
begin;
alter table public.guilds add column if not exists emblem smallint not null default 0 check(emblem between 0 and 19),
 add column if not exists battle smallint not null default 0 check(battle between 0 and 2),
 add column if not exists supplies smallint not null default 0 check(supplies between 0 and 2),
 add column if not exists renamed_at timestamptz;
alter table public.guild_members add column if not exists recruiter boolean not null default false;

create table if not exists public.community_mail(
 id uuid primary key default gen_random_uuid(),
 sender uuid not null references auth.users on delete cascade,
 recipient uuid references auth.users on delete cascade,
 kind text not null check(kind in ('support','reply','guild','dark','abyss')),
 message text not null check(length(message) between 1 and 500),
 guild_id uuid references public.guilds on delete cascade,
 sent timestamptz not null default now(), seen boolean not null default false,
 expires timestamptz
);
create index if not exists mail_recipient on public.community_mail(recipient,sent desc);
create index if not exists mail_sender on public.community_mail(sender,sent desc);
alter table public.community_mail enable row level security;
revoke all on public.community_mail from public,anon,authenticated;

create or replace function public.community_guild(p_action text,p_value text)
returns void language plpgsql security definer set search_path='' as $$
declare g public.guilds; u uuid:=auth.uid(); budget int;
begin
 select * into g from public.guilds where leader_id=u for update;
 if not found then raise exception '限會長操作'; end if;
 if p_action='rename' then
  if g.renamed_at>now()-interval '5 days' then raise exception '改名間隔為五天'; end if;
  update public.guilds set name=trim(p_value),renamed_at=now() where id=g.id;
 elsif p_action='emblem' then
  update public.guilds set emblem=p_value::smallint where id=g.id;
 elsif p_action='recruiter' then
  update public.guild_members set recruiter=not recruiter where guild_id=g.id and user_id=p_value::uuid and role='member';
  if not found then raise exception '找不到會員';end if;
 elsif p_action in ('battle','supplies') then
  budget:=(g.points>=150)::int+(g.points>=350)::int+(g.points>=700)::int+(g.points>=1550)::int;
  if g.battle+g.supplies>=budget then raise exception '研發點數不足';end if;
  update public.guilds set battle=battle+(p_action='battle')::int,supplies=supplies+(p_action='supplies')::int where id=g.id;
 else raise exception '不支援的操作'; end if;
end $$;

create or replace function public.community_send(p_kind text,p_target uuid,p_message text)
returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); gid uuid; expiry timestamptz;
begin
 if u is null then raise exception '請登入';end if;
 perform pg_advisory_xact_lock(hashtext(u::text));
 if (select count(*) from public.community_mail where sender=u and sent>now()-interval '1 minute')>=10 then raise exception '寄信過於頻繁';end if;
 if p_kind='support' then p_target:=null;
 elsif p_kind='reply' then
  if not public.is_gm_admin() or p_target is null then raise exception '限管理員回信';end if;
 elsif p_kind in ('guild','dark','abyss') then
  if not exists(select 1 from public.friendships where status='accepted' and
    ((requester_id=u and addressee_id=p_target) or (requester_id=p_target and addressee_id=u))) then raise exception '僅可邀請好友';end if;
  if p_kind='guild' then
   select guild_id into gid from public.guild_members where user_id=u and (role='leader' or recruiter);
   if gid is null then raise exception '請由會長或招募員邀請';end if;
   if exists(select 1 from public.guild_members where user_id=p_target) then raise exception '好友已有公會';end if;
   select name into p_message from public.guilds where id=gid;
   expiry:=now()+interval '3 days';
  else
   if p_message !~ '^[a-f0-9]{12}$' then raise exception '房號錯誤';end if;
   expiry:=now()+interval '60 seconds';
  end if;
 else raise exception '無效信件';end if;
 delete from public.community_mail where sender=u and expires<now();
 insert into public.community_mail(sender,recipient,kind,message,guild_id,expires) values(u,p_target,p_kind,trim(p_message),gid,expiry);
end $$;

create or replace function public.community_inbox()
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(t order by sent desc),'[]'::jsonb) from (
 select m.*,p.username, m.sender=auth.uid() as mine
 from public.community_mail m left join public.player_profiles p on p.user_id=m.sender
 where (m.recipient=auth.uid() or (m.kind='support' and (m.sender=auth.uid() or public.is_gm_admin()))
 or (m.kind='reply' and m.sender=auth.uid())) and (m.expires is null or m.expires>now())
 order by m.sent desc limit 60) t
$$;

create or replace function public.community_read(p_id uuid)
returns void language sql security definer set search_path='' as $$
 update public.community_mail set seen=true where id=p_id and (recipient=auth.uid() or (kind='support' and public.is_gm_admin()))
$$;
revoke all on function public.community_send(text,uuid,text),public.community_guild(text,text),public.community_inbox(),public.community_read(uuid) from public,anon;
grant execute on function public.community_send(text,uuid,text),public.community_guild(text,text),public.community_inbox(),public.community_read(uuid) to authenticated;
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
  v_bonus integer;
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
  returning points,50+supplies*10 into v_points,v_bonus;

  perform public.phase4_credit_reward(v_uid, v_bonus, 0, 0, 0, 0);
  return jsonb_build_object('points', v_points, 'kafraBonus', v_bonus, 'day', v_today);
end;
$$;
commit;
