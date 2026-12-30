import test from 'node:test';
import assert from 'node:assert/strict';
import {mounts,mountAssist,petAssist,evolvePet,setPetForm,stableGoals,claimStableGoal,validStable,raceDayKey}
  from '../ro-survivors-frontend-2026-12-02/custom/companions-core.mjs';
import {validProgress,tickGrowth} from '../ro-survivors-frontend-2026-12-02/custom/ascension-core.mjs';
import {startTrial,warning,advanceTrial,practiceBoard} from '../ro-survivors-frontend-2026-12-02/custom/boss-trial.mjs';
import {validateBackup,SAVE_KEYS} from '../ro-survivors-frontend-2026-12-02/custom/quality-of-life-core.mjs';

const load=()=>({inventory:[],cards:{},materials:{},kafra:0,unlocks:[],companions:{poring:{rank:3,stars:1,branch:'hunt'}},
  stable:{owned:['cloud','frost','moon'],active:'frost'}});
const pets={poring:{intimacy:500}};
test('77 every ride has a named assist and stronger tiers, no unowned or dismounted effects',()=>{
  const a=load(),names=new Set();
  assert.equal(mountAssist(a,'matyr'),null);
  a.stable.active=null;assert.equal(mountAssist(a),null);
  a.stable.owned=Object.keys(mounts);
  for(const key of a.stable.owned){
    const m=mountAssist(a,key);names.add(m.name);
    a.stable.growth={[key]:{bond:950,level:10}};
    assert.ok(mountAssist(a,key).power>m.power);
    assert.ok(m.cd>0&&m.power>0);
  }
  assert.equal(names.size,13);
});
test('77 assists wait for targets and missing HP, use separate timers and stay out of special modes',()=>{
  const a=load(),hits=[],heals=[];
  const moves=['cloud','frost'].map(key=>({...mountAssist(a,key),next:10}));
  const game={growth:{level:30,assists:moves},time:10,state:'playing',player:{x:0,y:0},hp:1000,stats:{maxHp:1000},
    enemiesInRadius:()=>[],events:{},damageEnemy:(e,n,source)=>hits.push(source.part),healPlayer:n=>heals.push(n)};
  tickGrowth(game);assert.equal(moves[0].next,10);assert.equal(moves[1].next,11);
  game.hp=500;game.time=11;
  game.enemiesInRadius=()=>[{x:1,y:1},{x:3,y:1},{x:2,y:1}];
  for(const flag of ['seedChallenge','coop','story','glastStory','practice','replayMoves'])tickGrowth({...game,[flag]:{}});
  tickGrowth({...game,state:'paused'});
  assert.deepEqual([hits,heals],[[],[]]);
  tickGrowth(game);tickGrowth(game);
  assert.deepEqual(hits,['霜牙','霜牙']);assert.deepEqual(heals,[25]);
  assert.deepEqual(moves.map(x=>x.next),[29,27]);
});
test('78 evolution requires intimacy plus training, applies to both branches and keeps old pets',()=>{
  const a=load(),pet=a.companions.poring;
  assert.ok(validProgress(a,[]));
  assert.throws(()=>evolvePet(a,{poring:{intimacy:499}},'poring'));
  assert.throws(()=>setPetForm(a,'poring','wings'));
  pet.stars=0;assert.equal(petAssist('poring',pet),null);
  assert.throws(()=>evolvePet(a,pets,'poring'));
  pet.stars=1;
  const old=petAssist('poring',pet);
  evolvePet(a,pets,'poring');
  assert.equal(pet.form,'halo');assert.equal(petAssist('poring',pet).power,old.power*1.25);
  assert.equal(petAssist('poring',{...pet,branch:'heal'}).count,0);
  assert.throws(()=>evolvePet(a,pets,'poring'));
  assert.throws(()=>setPetForm(a,'poring','constructor'));
  setPetForm(a,'poring','normal');assert.ok(validProgress(a,[]));
  assert.equal(pets.poring.intimacy,500);
  pet.form='bad';assert.ok(!validProgress(a,[]));
});
test('79 milestones count earlier collections and pay once without resetting pity or balances',()=>{
  const a=load();
  a.stable.gacha={pity:4,pulls:16,shards:7};
  assert.throws(()=>claimStableGoal(a,6));assert.throws(()=>claimStableGoal(a,2));
  a.stable.owned=Object.keys(mounts);
  for(const g of stableGoals){
    const before=a.stable.gacha.shards;
    claimStableGoal(a,g.count);
    assert.throws(()=>claimStableGoal(a,g.count));
    assert.equal(a.stable.gacha.shards,before+g.shards);
  }
  assert.equal(a.stable.gacha.pity,4);assert.equal(a.cardDust,310);
  assert.ok(validStable(a.stable));
  assert.ok(!validStable({...a.stable,claimedGoals:[1,1]}));
  assert.ok(!validStable({...a.stable,claimedGoals:[8]}));
  assert.ok(!validStable({...load().stable,claimedGoals:[13]}));
});
test('78–79 evolved appearances and claimed goals survive backup and reject invalid state',()=>{
  const a=load();evolvePet(a,pets,'poring');setPetForm(a,'poring','wings');claimStableGoal(a,3);
  const backup=()=>JSON.stringify({format:'ro-survivors-ted-backup',version:1,entries:{
    [SAVE_KEYS[0]]:'[]',[SAVE_KEYS[1]]:JSON.stringify(a)}});
  const restored=JSON.parse(validateBackup(backup()).entries[SAVE_KEYS[1]]);
  assert.equal(restored.companions.poring.form,'wings');assert.throws(()=>claimStableGoal(restored,3));
  a.companions.poring.stars=0;assert.throws(()=>validateBackup(backup()));
});
test('80 fifteen timed warnings have safe weak points, time catchup cannot score twice',()=>{
  const game=startTrial(20000);
  for(let i=0;i<15;i++){
    const w=warning(i);
    assert.notEqual(w.gold,w.red);game.lane=w.gold;
    advanceTrial(game,2000*(i+1)-1);assert.equal(game.wave,i);
    advanceTrial(game,2000*(i+1));assert.equal(game.wave,i+1);
  }
  assert.ok(game.done&&game.hp===5&&game.perfect===15&&game.damage>20000);
  const old=game.damage;advanceTrial(game,90000);assert.equal(game.damage,old);
  const idle=startTrial(20000);advanceTrial(idle,30000);
  assert.equal(idle.hp,0);assert.ok(idle.damage<old);
});
test('80 damage respects the shared boss cap and a fifth hit closes the trial',()=>{
  const game=startTrial(50000000),hurt=startTrial(10000);
  for(let i=0;i<15;i++){
    game.lane=warning(i).gold;hurt.lane=warning(i).red;
    advanceTrial(game,2000*(i+1));advanceTrial(hurt,2000*(i+1));
  }
  assert.equal(game.damage,50000000);
  assert.ok(hurt.done&&hurt.hp===0&&hurt.wave===5);
});
test('80 daily practice keeps best per hero and rotates at Taipei midnight',()=>{
  let raw='not json';
  const storage={getItem:()=>raw,setItem:(_,s)=>{raw=s}};
  const hero={id:'1',name:'a'};
  const time=Date.parse('2026-12-31T00:00:00+08:00'),day=raceDayKey(time-1);
  practiceBoard(storage,hero,200,day);practiceBoard(storage,hero,100,day);
  const rows=practiceBoard(storage,{id:'2',name:'b'},300,day);
  assert.deepEqual(rows.map(r=>r.damage),[300,200]);
  assert.deepEqual(practiceBoard(storage,hero,0,raceDayKey(time)),[]);
});
