import test from 'node:test';
import assert from 'node:assert/strict';
import {readyToStart,nextCaptain,outranks,sortRooms} from '../ro-survivors-frontend-2026-12-02/custom/party.mjs';
import {rallyStatus} from '../ro-survivors-frontend-2026-12-02/custom/campaign.mjs';
import {createRaid,action,stepRaid} from '../ro-survivors-frontend-2026-12-02/custom/raid-core.mjs';

test('Public rooms skip full rooms and match the largest available party',()=>{
 const make=seats=>({difficulty:-1,code:'abc123abc123',seats});
 assert.deepEqual(sortRooms([make(5),make(2),make(4),{...make(3),code:'bad'}]).map(x=>x.seats),[4,2]);
});
test('Only captain is implicitly ready and cancelling blocks departure',()=>{
 const group=[{id:'a'},{id:'b',ready:true},{id:'c'}];
 assert.ok(!readyToStart(group));
 group[2].ready=true;
 assert.ok(readyToStart(group));
 assert.ok(!readyToStart(group,'b')); // Former captain has not confirmed.
 group[1].ready=false;
 assert.ok(!readyToStart(group));
});
test('Succession ignores offline players and rejects stale owners',()=>{
 const group=['a','b','c','d'].map(id=>({id,left:id==='b'}));
 assert.equal(nextCaptain(group,'a',id=>id!=='c'),'d');
 assert.equal(nextCaptain(group,'a',()=>false),undefined);
 assert.ok(!outranks(0,'a',1,'c'));
 assert.ok(outranks(2,'d',1,'a'));
 assert.ok(outranks(2,'a',2,'b'));
 assert.ok(!outranks(2,'b',2,'a'));
});
test('Record effective heals, damage taken, shield damage and completed rescues',()=>{
 const g=createRaid(['acolyte','mage'].map((job,i)=>({id:String(i).padStart(12,'0'),job,power:5000,build:[4,1,3,1,1]})));
 const [healer,ally]=g.team;
 ally.hp-=12;action(g,healer.id,'skill');assert.equal(healer.healing,12);
 g.shield=30;g.deadline=10;g.cast={kind:'重擊',id:ally.id,end:1};ally.hp=16;
 stepRaid(g);
 assert.equal(healer.shieldDamage,30);assert.equal(ally.taken,16);
 action(g,healer.id,'rescue');stepRaid(g);stepRaid(g);
 assert.equal(healer.rescues,0);stepRaid(g);assert.equal(healer.rescues,1);
 assert.equal(healer.healing,12);
});
test('Event clock uses server time and stops at defeat or thirty minutes',()=>{
 const s={now:'2026-12-26T04:00Z',ends:'2026-12-26T04:30Z',next:'2026-12-26T12:00Z',hp:180000,damage:0};
 assert.equal(rallyStatus(s).countdown,'00:30:00');
 assert.equal(rallyStatus(s,1799999).open,true);
 assert.equal(rallyStatus(s,1800000).open,false);
 assert.equal(rallyStatus({...s,damage:s.hp}).countdown,'08:00:00');
 assert.equal(rallyStatus(s,8*3600000).seconds,0);
});
