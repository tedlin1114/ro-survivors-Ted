import test from 'node:test';
import assert from 'node:assert/strict';
import {abyssProfile,DRAGONS} from '../ro-survivors-frontend-2026-12-02/standalone-abyss.js';
import {action,createRaid,stepRaid} from '../ro-survivors-frontend-2026-12-02/custom/raid-core.mjs';
import {roundAt,start,freeWalk,moveTo,step} from '../ro-survivors-frontend-2026-12-02/custom/maya-core.mjs';
const team=Array.from({length:5},(_,i)=>({id:String(i).padStart(12,'0'),job:'mage',power:6400,build:[4,1,3,1,1]}));
test('Solo dragon difficulty controls only dragon health and loot',()=>{
 const modes=[0,1,2,3].map(abyssProfile);
 assert.deepEqual(modes.map(m=>m.drop),[1,2,3,5]);
 for(const b of DRAGONS.filter(m=>m.boss)){
  assert.equal(modes[1].bossHp[b.id],b.hp);
  for(let i=1;i<4;i++)assert.ok(modes[i].bossHp[b.id]*modes[i].mob>modes[i-1].bossHp[b.id]*modes[i-1].mob);
 }
});
test('Dragon team progresses through all six encounters, including nightmare blink',()=>{
 for(const mode of [0,1,2,3]){
  const g=createRaid(team,mode),seen=new Set();let blink=false;
  while(!g.result&&g.time<1500){
   seen.add(g.title);
   if(g.cast?.kind==='瞬移追擊')blink=true;
   for(const p of g.team){
    if(g.cast?.lane===p.lane)action(g,p.id,(p.lane+1)%3);
    if(g.cast)action(g,p.id,'guard');
    action(g,p.id,'skill');
   }
   stepRaid(g);
  }
  assert.equal(g.result,'討伐成功');assert.equal(seen.size,6);assert.equal(blink,mode===3);
 }
});
test('Free walk follows destination and dodges a snapshot of the player position',()=>{
 const g=start(roundAt(1800000),150);freeWalk(g);moveTo(g,-10,125);
 assert.deepEqual(g.dest,{x:6,y:90});
 for(let i=0;i<20;i++)step(g);
 assert.equal(g.hp,4);assert.equal(g.combo,1);assert.deepEqual(g.zone,g.pos);
 for(let i=0;i<20;i++)step(g);
 assert.equal(g.hp,3);
});
