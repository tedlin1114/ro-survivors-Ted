import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rarePets,hatchBoss,petSkill,raiseStar,sourceOf,selectMount,validStable,mounts} from '../ro-survivors-frontend-2026-12-02/custom/companions-core.mjs';
import {tickGrowth,train,validProgress} from '../ro-survivors-frontend-2026-12-02/custom/ascension-core.mjs';
import {roundAt,start,step,freeWalk,moveTo} from '../ro-survivors-frontend-2026-12-02/custom/maya-core.mjs';
import {mountActor,updateRider} from '../ro-survivors-frontend-2026-12-02/custom/companions.mjs';

test('Maya and Phreeoni require the matching completed fight, survival and damage',()=>{
  for(const round of [roundAt(0),roundAt(1800000),{desert:true,hp:17000}]){
    const c={pets:{}},id=round.desert?'phreeoni':'maya',g=start(round,100);
    freeWalk(g);
    assert.equal(hatchBoss(c,id,g),false);
    while(!g.done){
      moveTo(g,g.zone.x>50?15:85,60);
      step(g);
    }
    assert.ok(g.hp>0);
    assert.equal(hatchBoss(c,round.desert?'maya':'phreeoni',g),false);
    assert.equal(hatchBoss(c,'garm',g),false);
    assert.equal(hatchBoss(c,id,{...g,hp:0}),false);
    const damage=round.world?15000:round.hp;
    assert.equal(hatchBoss(c,id,{...g,damage:damage-1}),false);
    assert.equal(hatchBoss(c,id,{...g,damage},123),true);
    assert.deepEqual(c.pets[id],{intimacy:250,at:123});
    c.pets[id].intimacy=970;
    assert.equal(hatchBoss(c,id,g),false);
    assert.equal(c.pets[id].intimacy,970);
  }
});

test('catalog distinguishes guaranteed, fixed, normal, boss and evolution sources',()=>{
  const source=(id,boss=false,extra={})=>sourceOf({id,...extra},x=>x,['地圖'],boss);
  assert.match(source('maya'),/15,000/);
  assert.match(source('phreeoni'),/首次通關/);
  assert.match(source('garm'),/1%/);
  assert.match(source('alice'),/固定 1%/);
  assert.match(source('poring'),/地圖.*0\.1%/);
  assert.match(source('moonlight',true),/ 1%/);
  assert.match(source('mastering',true,{from:'poring'}),/poring.*910.*5 次/);
  assert.doesNotMatch(source('aliza',false,{from:'alice',loyaltyOnly:true}),/5 次/);
});

test('training, stars, stale actions and backups preserve existing progress',()=>{
  const a={inventory:[],cardDust:360};
  assert.ok(validProgress(a,[]));
  train(a,'maya','hunt');
  assert.throws(()=>raiseStar(a,'maya',0));
  train(a,'maya','hunt');train(a,'maya','hunt');
  assert.equal(a.cardDust,240);
  for(const [index,left] of [200,120,0].entries()){
    raiseStar(a,'maya',index);
    assert.throws(()=>raiseStar(a,'maya',index));
    assert.equal(a.cardDust,left);
    assert.ok(validProgress(a,[]));
  }
  a.companions.maya.branch='heal';
  assert.equal(a.companions.maya.stars,3);
  assert.throws(()=>raiseStar(a,'maya',3));
  a.companions.maya.stars=2;
  assert.throws(()=>raiseStar(a,'maya',2),/卡塵/);
  a.companions.maya.rank=2;assert.equal(validProgress(a,[]),false);
  a.companions.maya={rank:3,branch:'heal',stars:4};assert.equal(validProgress(a,[]),false);
});

test('combat skills respect timing, valid targets, combat mode, branch and stars',()=>{
  for(const [id,count] of [['maya',5],['garm',3],['phreeoni',1]]){
    const hits=[],fx=[],heals=[];
    const g={state:'playing',time:10,player:{x:0,y:0},stats:{maxHp:1000},events:{},
      growth:{level:40,petId:id,pet:{rank:3,branch:'hunt',stars:3},petAt:10},
      enemiesInRadius:()=>[{x:0,y:0,dead:true},{x:0,y:0,removed:true},...Array.from({length:9},(_,i)=>({x:9-i,y:0}))],
      damageEnemy:e=>hits.push(e.x),healPlayer:n=>heals.push(n),onAscensionFx:k=>fx.push(k)};
    for(const mode of [{state:'paused'},{story:{}},{glastStory:{}},{practice:{}},{coop:{}},{timeStopUntil:12},{player:{dead:true}}])
      tickGrowth({...g,...mode});
    assert.equal(hits.length,0);
    tickGrowth(g);tickGrowth(g);
    assert.deepEqual(hits,Array.from({length:count},(_,i)=>i+1));
    assert.ok(petSkill(id,'hunt',3).power>petSkill(id,'hunt').power);
    assert.equal(g.growth.petAt,18.5);
    g.time=18.5;g.growth.pet.branch='heal';tickGrowth(g);
    assert.deepEqual(heals,[55]);assert.deepEqual(fx,['strike','ward']);
    g.time=27;g.growth.pet.branch='hunt';g.enemiesInRadius=()=>[];tickGrowth(g);
    assert.equal(g.growth.petAt,28);
  }
});

test('account stable checks eligibility once, rejects stale updates and persists dismounts',()=>{
  const a={inventory:[]},pets={poring:{},maya:{}};
  assert.throws(()=>selectMount(a,pets,'moon',null));
  assert.equal(a.stable,undefined);
  selectMount(a,pets,'cloud',null);
  assert.throws(()=>selectMount(a,pets,'frost','cloud'));
  pets.garm={};
  selectMount(a,pets,'moon','cloud');
  a.companions={garm:{rank:3,branch:'heal',stars:3}};
  selectMount(a,pets,'frost','moon');
  assert.throws(()=>selectMount(a,pets,null,'moon'));
  selectMount(a,pets,null,'frost');
  assert.deepEqual(a.stable,{owned:['cloud','moon','frost'],active:null});
  selectMount(a,{},'moon',null);assert.ok(validProgress(a,[]));
  for(const stable of [null,{owned:['moon'],active:'cloud'},{owned:['moon','moon'],active:null},{owned:['toString'],active:null}]){
    assert.equal(validStable(stable),false);
    assert.equal(validProgress({...a,stable},[]),false);
  }
});

test('plaza rider renders behind the avatar and alternates walk and idle',()=>{
  for(const [id,m] of Object.entries(mounts)){
    const p={sprite:{dir:6},view:{getChildIndex:()=>2,addChildAt:(s,i)=>assert.equal(i,2)},update:()=>{}};
    mountActor(p,id,sheet=>({sheet,scale:{set:n=>assert.equal(n,m.scale)},update:()=>{},play(a){this.actionName=a}}));
    updateRider(p,.1,1,0);
    assert.equal(p.ride.sprite.sheet,m.sheet);assert.equal(p.ride.sprite.dir,6);
    assert.equal(p.ride.sprite.actionName,'walk');assert.ok(p.sprite.y<0);
    updateRider(p,.1,0,0);assert.equal(p.ride.sprite.actionName,'idle');
  }
});

test('shipped companion metadata, eight directions and egg images are complete',()=>{
  const read=file=>readFileSync(new URL('../ro-survivors-frontend-2026-12-02/assets/'+file,import.meta.url));
  const manifest=JSON.parse(read('manifest.json')),bundle=JSON.parse(read('bundles/sprites-meta.json'));
  for(const [id,{egg,name}] of Object.entries(rarePets)){
    const key=id+'_pet',meta=JSON.parse(read(manifest.sprites[key]));
    assert.deepEqual(bundle[key],meta);
    assert.equal(manifest.items[egg].name,name+'寵物蛋');
    for(const file of [manifest.items[egg].icon,'sprites/'+meta.image])assert.equal(read(file).readUInt32BE(0),0x89504e47);
    for(const action of ['walk','idle']){
      const dirs=meta.actions[action].dirs;
      assert.equal(dirs.length,8);
      assert.ok(dirs.every(d=>d.length===4&&d.every(i=>meta.frames[i])));
    }
  }
});
