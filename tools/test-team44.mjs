// Optional PGlite integration test. Inject time only into the in-memory database.
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
const read=name=>fs.readFileSync(new URL('../supabase/schema-'+name+'.sql',import.meta.url),'utf8');
await db.exec(`create schema auth;create role anon;create role authenticated;create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as 'select current_setting(''test.player'')::uuid';
create function public.taipei_today() returns text language sql as 'select current_date::text';`);
const phase=read('phase4');
for(const name of ['guilds','guild_members','player_profiles','gm_rewards','world_bosses','world_boss_hits']){
 const start=phase.indexOf('create table if not exists public.'+name+' (');
 await db.exec(phase.slice(start,phase.indexOf(');',start)+2));
}
await db.exec(read('expedition'));
const sql=read('batches41-44');
await db.exec(sql);await db.exec(sql);
const value=async expr=>(await db.query('select '+expr+' as v')).rows[0].v;
const stamp='2026-12-23 ';
for(const [time,expected,next] of [['11:59','22 20','23 12'],['12:00','23 12','23 20'],['19:59','23 12','23 20'],['20:00','23 20','24 12']]){
 const row=(await db.query(`select to_char(slot at time zone 'Asia/Taipei','DD HH24') s,
 to_char(next_slot at time zone 'Asia/Taipei','DD HH24') n from public.rally_schedule('${stamp+time}+08')`)).rows[0];
 assert.deepEqual(row,{s:expected,n:next});
}
const [a,b,c,g,h]=[1,2,3,4,5].map(n=>"'00000000-0000-0000-0000-00000000000"+n+"'");
const login=id=>db.exec('reset role;set test.player='+id+';set role authenticated');
const clock=time=>db.exec("reset role;set test.instant='"+time+"+08';set role authenticated");
await db.exec(`insert into auth.users values (${a}),(${b}),(${c});
insert into public.guilds(id,name,leader_id,points) values(${g},'Alpha',${a},350),(${h},'Beta',${b},50);
insert into public.guild_members(guild_id,user_id,role) values(${g},${a},'leader'),(${h},${b},'leader');
insert into public.player_profiles(user_id,username) values(${a},'A'),(${b},'B');`);
await login(a);
assert.equal((await value('public.world_rally()')).used,0);
await db.exec('reset role');
await db.exec(sql.replace(/clock_timestamp\(\)|now\(\)/g,"current_setting('test.instant')::timestamptz"));
const slot="'2026-12-23 12:00+08'";
const hit=n=>value('public.world_rally('+slot+','+n+')');
await clock(stamp+'11:59');await assert.rejects(hit(1),/場次/);
await clock(stamp+'12:00');
await assert.rejects(value("public.guild_campaign('team')"),/尚未完成/);
assert.equal((await hit(1)).lastHit,33000);
await assert.rejects(hit(1),/次數/);
await hit(2);assert.equal((await hit(3)).lastHit,43000);
await assert.rejects(hit(4),/次數/);
await login(b);await hit(1);await hit(2);const win=await hit(3);
assert.equal(win.lastHit,5000);assert.equal(win.damage,180000);
assert.deepEqual(win.guilds.map(x=>x.name),['Alpha','Beta']);
assert.deepEqual(win.players.map(x=>x.damage),[109000,71000]);
await assert.rejects(hit(3),/擊破/);
await login(c);await assert.rejects(value("public.guild_campaign()"),/加入公會/);
await assert.rejects(value("1 from public.rally_hits"),/permission denied/);
await db.exec('reset role');
assert.equal(await value('(select count(distinct target_user_id)::int from public.gm_rewards)'),2);
assert.equal(await value('(select count(*)::int from public.gm_rewards)'),2);
await db.exec(`update public.guild_members set guild_id=${g} where user_id=${b};
insert into public.world_bosses(id,boss_key,title,max_hp,current_hp) values(${g},'one','test',500000,500000);
insert into public.world_boss_hits(boss_id,user_id,damage,hit_day,created_at)
select ${g},${b},1000,'2026-12-23',${slot} from generate_series(1,3);`);
await login(a);
assert.equal((await value("public.guild_campaign('team')")).points,380);
await login(b);await assert.rejects(value("public.guild_campaign('team')"),/已領取/);
assert.equal((await value("public.guild_campaign('strikes')")).points,440);
assert.equal((await value("public.guild_campaign()")).strikes,6);
await clock(stamp+'12:30');await assert.rejects(hit(1),/場次/);
await clock(stamp+'20:00');assert.equal((await value('public.world_rally()')).damage,0);
await clock('2026-12-28 00:00');assert.equal((await value("public.guild_campaign()")).strikes,0);
await db.exec('reset role;set role anon');
await assert.rejects(value("public.world_rally()"),/permission denied/);
await db.close();
console.log('PASS Taipei schedules, attempts, guild skills, kill cap, rankings, mailbox, weekly claims, permissions');
