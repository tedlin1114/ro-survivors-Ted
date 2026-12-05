import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { equipmentPlan, saleCandidates, shouldFilterGear, makeBackup, validateBackup, restoreBackup, isLocalDeveloper } from '../ro-survivors-frontend-2026-12-02/custom/quality-of-life-core.mjs';
import { chooseDestination } from '../ro-survivors-frontend-2026-12-02/custom/dev-autoplay.mjs';
const item = (uid, extra={}) => ({uid,itemId:1,cards:[],quality:0,...extra});
test('batch selling protects every character, locked items and enhancements',()=>{
 const inventory=[item('plain'),item('worn'),item('other'),item('locked',{safe:true}),item('card',{cards:[4001]}),item('refine',{refine:1}),item('jewel',{jewels:['r']}),item('legend',{quality:4}),item('owned',{owner:'someone'})];
 assert.deepEqual(saleCandidates({inventory},new Set(['worn','other']),[0,1,2],'me').map(i=>i.uid),['plain']);
 assert.deepEqual(saleCandidates({inventory},new Set(['worn','other']),[0],'me',false).map(i=>i.uid),['plain','card','refine','jewel']);
});
test('equipment recommendation preserves weapon class, handedness and unique slots',()=>{
 const defs={1:{slot:'weapon',wtype:'sword'},2:{slot:'weapon',wtype:'bow'},3:{slot:'weapon',wtype:'sword',two:true},4:{slot:'acc'}};
 const char={id:'me',job:'swordsman',equipped:{weapon:'old'},inventory:[item('old',{score:2}),item('good',{score:5}),item('bow',{itemId:2,score:99}),item('two',{itemId:3,score:100}),item('foreign',{score:90,owner:'someone'}),item('used',{score:80}),item('ring',{itemId:4,score:4})]};
 const api={slots:['weapon','acc1','acc2'],definition:id=>defs[id],canEquip:()=>true,wornElsewhere:(_,uid)=>uid==='used',itemSlots:d=>d.slot==='acc'?['acc1','acc2']:[d.slot],twoHanded:d=>!!d.two,equip:(c,uid,slot)=>{c.equipped[slot]=uid},scoreCharacter:c=>Object.values(c.equipped).reduce((n,id)=>n+c.inventory.find(i=>i.uid===id).score,0)};
 const plan=equipmentPlan(char,api);
 assert.deepEqual(plan.equipped,{weapon:'good',acc1:'ring'});assert.equal(plan.after,9);assert.deepEqual(char.equipped,{weapon:'old'});
});
test('loot filter never filters cards, eggs, story rewards, unknown grades or multiplayer',()=>{
 const solo={};assert.equal(shouldFilterGear(solo,'loot',1,3),true);
 for(const kind of ['card','egg','meat'])assert.equal(shouldFilterGear(solo,kind,0,4),false);
 for(const mode of [{coop:{}},{serverDrops:true},{isStory:true}])assert.equal(shouldFilterGear(mode,'loot',0,4),false);
 assert.equal(shouldFilterGear(solo,'loot',0,4,true),false);assert.equal(shouldFilterGear(solo,'loot',-1,4),false);
});
class Storage {
 constructor(entries){this.data=new Map(Object.entries(entries));this.fail=false;}
 get length(){return this.data.size}key(i){return [...this.data.keys()][i]}getItem(k){return this.data.get(k)??null}removeItem(k){this.data.delete(k)}setItem(k,v){if(this.fail){this.fail=false;throw Error('quota')}this.data.set(k,v)}
}
const entries=()=>({'ro-survivors.characters.v1':JSON.stringify([{id:'a',name:'Test',job:'swordsman',look:{},stats:{},record:{},level:1,equipped:{weapon:'w'}}]),'ro-survivors.account.v1':JSON.stringify({inventory:[item('w')],cards:{},materials:{},unlocks:[],kafra:10})});
test('backup excludes credentials, supports roundtrip and rejects unsupported formats',()=>{
 const storage=new Storage({...entries(),'ro-survivors-session':'secret','unrelated':'private'});
 const data=makeBackup(storage);assert.equal(Object.keys(data.entries).length,2);validateBackup(JSON.stringify(data));
 assert.throws(()=>validateBackup(JSON.stringify({...data,version:2})));
 assert.throws(()=>validateBackup(JSON.stringify({...data,entries:{...data.entries,'ro-survivors-session':'secret'}})));
 assert.throws(()=>validateBackup('{"format":"ro-survivors-ted-backup","version":1,"entries":{},"__proto__":{}}'));
 storage.setItem('ro-survivors.run.v1.old','{}');restoreBackup(storage,data);
 assert.equal(storage.getItem('ro-survivors.run.v1.old'),null);assert.equal(storage.getItem('ro-survivors-session'),'secret');
});
test('failed restore rolls back every game key',()=>{
 const storage=new Storage(entries()), before=makeBackup(storage);storage.fail=true;
 assert.throws(()=>restoreBackup(storage,before),/已還原/);assert.deepEqual(makeBackup(storage).entries,before.entries);
});
test('autoplay dodges close monsters, orbits at weapon range to trigger skills, and follows safe loot',()=>{
 const game={player:{x:0,y:0},enemies:[{x:45,y:0,radius:20}],pickups:[],bounds:{x0:-500,x1:500,y0:-500,y1:500}};
 const dodge=chooseDestination(game);assert.ok(dodge.x<0);assert.ok(Math.hypot(dodge.x,dodge.y)<=126);
 // Melee character with waiting weapon closes into attack range when monster is far, then orbits around it.
 const melee={player:{x:0,y:0},weapons:[{id:'atk_sword',tags:['melee'],waiting:true,reach:()=>120}],enemies:[{x:260,y:0,radius:20}],pickups:[],bounds:{x0:-500,x1:500,y0:-500,y1:500}};
 const approach=chooseDestination(melee);assert.ok(approach.x>30);
 melee.enemies=[{x:100,y:0,radius:20}];
 const orbit=chooseDestination(melee);assert.ok(Math.abs(orbit.y)>25);assert.ok(Math.hypot(orbit.x-100,orbit.y)>55);
 game.enemies=[];game.pickups=[{kind:'gem_blue',x:120,y:0}];assert.ok(chooseDestination(game).x>0);
 game.walk={nearestWalkable:(x,y)=>[x,y],pathTo:()=>[]};assert.equal(chooseDestination(game),null);
});
test('developer mode is local/private network only and its module is excluded from deployment',()=>{
 for(const host of ['127.0.0.1','localhost','[::1]','192.168.68.52','100.122.154.25'])assert.equal(isLocalDeveloper(host),true);
 for(const host of ['tedlin1114.github.io','localhost.evil.test','192.168.1.2.evil.test','127.0.0.1.evil.test','8.8.8.8','192.168.999.1'])assert.equal(isLocalDeveloper(host),false);
 assert.match(readFileSync('.github/workflows/pages.yml','utf8'),/--exclude='\/custom\/dev-autoplay.mjs'/);
});
