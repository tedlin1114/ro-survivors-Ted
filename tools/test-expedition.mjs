// Optional local integration test with @electric-sql/pglite. No live database connection.
import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
await db.exec("create schema auth;create role anon;create role authenticated;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as 'select current_setting(''test.player'')::uuid';");
const base=fs.readFileSync(new URL('../supabase/schema-phase4.sql',import.meta.url),'utf8');
for(const table of ['guilds','guild_members','player_profiles','friendships','gm_admins','gm_rewards','world_bosses','world_boss_hits']){
 const start=base.indexOf('create table if not exists public.'+table+' (');
 await db.exec(base.slice(start,base.indexOf(');',start)+2));
}
await db.exec("create function public.taipei_today() returns text language sql as 'select current_date::text';");
const sql=fs.readFileSync(new URL('../supabase/schema-expedition.sql',import.meta.url),'utf8');
await db.exec(sql);await db.exec(sql);
const [a,b,c,g]=[1,2,3,4].map(n=>"'00000000-0000-0000-0000-00000000000"+n+"'");
await db.exec(`insert into auth.users values (${a}),(${b}),(${c});insert into public.guilds(id,name,leader_id,points) values(${g},'test',${a},150);insert into public.guild_members(guild_id,user_id,role) values(${g},${a},'leader'),(${g},${b},'member');insert into public.world_bosses(id,boss_key,title,max_hp,current_hp) values(${g},'one','test',500000,500000);`);
const login=id=>db.exec('reset role;set test.player='+id+';set role authenticated');
const query=async s=>(await db.query('select public.'+s+' as result')).rows[0].result;
const run=(n,finish)=>query("expedition_run('00000000000"+n+"','dark',"+finish+")");
await login(a);
await query("expedition_room('open','abc123abc123',1,1)");
await login(b);
assert.equal((await query("expedition_room('list','',1,0)")).length,1);
assert.equal((await query("expedition_room('list','',2,0)")).length,0);
for(const n of [1,2,3,4]){
 for(const id of [a,b]){await login(id);await run(n,false)}
 await assert.rejects(run(n,true),/結算/);
 await db.exec("reset role;update public.expedition_runs set started=now()-interval '30 seconds'");
 await login(a);assert.match(await run(n,true),/等待/);
 await login(b);await run(n,true);await run(n,true);
}
await db.exec('reset role');
assert.equal((await db.query('select * from public.gm_rewards where festival_ball=1')).rows.length,2);
assert.equal((await db.query('select * from public.gm_rewards')).rows.length,6);
await db.exec(`insert into public.world_boss_hits(boss_id,user_id,damage,hit_day) values(${g},${a},125000,public.taipei_today()),(${g},${b},40000,public.taipei_today())`);
await login(a);
const view=await query("expedition_board()");
assert.equal(view.personal,125000);assert.equal(view.guild,165000);assert.equal(view.members.length,2);
assert.equal((await query("expedition_board('quest')")).coins,4);
await assert.rejects(query("expedition_board('quest')"),/已領取/);
assert.equal((await query("expedition_board('ball')")).coins,1);
await assert.rejects(query("expedition_board('dust')"),/代幣/);
await login(c);await assert.rejects(query("expedition_board('quest')"),/公會/);
await assert.rejects(db.query('select * from public.expedition_runs'),/permission denied/);
await db.exec('reset role');assert.equal((await db.query('select * from public.gm_rewards')).rows.length,11);
console.log('PASS rooms, co-op first clears, duplicate prevention, guild credit, daily milestones, shop, access isolation');await db.close();
