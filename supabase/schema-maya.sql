-- One best score per account per half hour. No direct table access.
create table if not exists public.maya_scores (
 slot bigint not null, player uuid references auth.users on delete cascade,
 nickname text not null, damage integer not null check (damage between 1 and 34800),
 primary key(slot,player)
);
alter table public.maya_scores enable row level security;
revoke all on public.maya_scores from public, anon, authenticated;
create or replace function public.maya_board(p_slot bigint,p_name text default '',p_damage integer default 0)
returns jsonb language plpgsql security definer set search_path='' as $$
declare current_slot bigint := floor(extract(epoch from now())/1800);
begin
 if auth.uid() is null or p_slot<>current_slot then raise exception 'invalid round'; end if;
 if p_damage>0 then
  if p_damage>(case when p_slot%2=0 then 18000 else 34800 end) then raise exception 'invalid damage'; end if;
  insert into public.maya_scores as m values(p_slot,auth.uid(),left(p_name,20),p_damage)
  on conflict(slot,player) do update set damage=excluded.damage,nickname=excluded.nickname where excluded.damage>m.damage;
  delete from public.maya_scores where slot<current_slot-336;
 end if;
 return jsonb_build_object('total',(select coalesce(sum(damage),0) from public.maya_scores where slot=p_slot),
 'best',(select coalesce(jsonb_agg(r),'[]'::jsonb) from
 (select nickname as name,damage from public.maya_scores where slot=p_slot order by damage desc,player limit 10) r));
end $$;
revoke all on function public.maya_board(bigint,text,integer) from public,anon;
grant execute on function public.maya_board(bigint,text,integer) to authenticated;
