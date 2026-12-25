import {test} from 'node:test';
import assert from 'node:assert/strict';
import { careers,choosePath,ascended,skillProfile,buildTraits,train,enchant,ownedCards,seasonClock,endlessSpec,settleSky,validProgress,tickGrowth } from '../ro-survivors-frontend-2026-12-02/custom/ascension-core.mjs';
import {saleCandidates,validateBackup} from '../ro-survivors-frontend-2026-12-02/custom/quality-of-life-core.mjs';

test('third jobs preserve the original class and require a level 60 advanced character',()=>{
  assert.equal(Object.keys(careers).length,13);
  for(const advancedJob of Object.keys(careers)){
    const hero={advancedJob,level:60};
    assert.throws(()=>choosePath(hero,'strike',false));
    assert.throws(()=>choosePath({...hero,level:59},'ward',true));
    for(const path of ['strike','ward']){
      hero.third=choosePath(hero,path,true);
      assert.ok(ascended(hero));
      assert.ok(!ascended({...hero,advancedJob:'none'}));
      assert.ok(skillProfile(advancedJob).every(n=>n>0));
    }
  }
});

test('growth skills respect pauses, cooldown, attack limits and healing branches',()=>{
  let hits=0,healed=0;
  const g={time:10,state:'paused',player:{x:0,y:0},stats:{maxHp:1000},events:{},
    growth:{job:'champion',career:careers.champion,level:70,jobAt:5,path:'strike',petAt:8,pet:{rank:3,branch:'hunt'}},
    enemiesInRadius:()=>Array.from({length:20},(_,i)=>({x:i,y:0})),
    damageEnemy:()=>hits++,healPlayer:n=>healed+=n};
  tickGrowth(g);assert.equal(hits,0);
  g.state='playing';tickGrowth(g);tickGrowth(g);assert.equal(hits,4);
  g.time=25;g.growth.pet.branch='heal';g.growth.path='ward';tickGrowth(g);
  assert.equal(healed,120);assert.equal(g.growth.wardUntil,29);assert.equal(g.growth.guard,.2);
});

test('pet upgrades and runes reject unaffordable or duplicate operations',()=>{
  const item={uid:'one',safe:true,cards:[],affixes:[{type:'atk'}]};
  const acc={inventory:[item],cardDust:150};
  assert.throws(()=>enchant(acc,'one','flame','hero'));
  item.safe=false;enchant(acc,'one','flame','hero');
  assert.throws(()=>enchant(acc,'one','flame','hero'));
  assert.equal(item.affixes.length,1);
  assert.deepEqual(saleCandidates(acc,new Set(),[0],'hero'),[]);
  for(let i=1;i<=3;i++){train(acc,'poring','heal');assert.equal(acc.companions.poring.rank,i)}
  assert.equal(acc.cardDust,0);
  assert.throws(()=>train(acc,'poring','heal'));assert.throws(()=>train(acc,'picky','hunt'));
  assert.throws(()=>enchant(acc,'one','tide','hero'));
  assert.equal(item.rune,'flame');
});

test('collection counts socketed cards once and combines with rune resonance',()=>{
  const owned=ownedCards({cards:{4001:8,4002:1,4003:0,123:4},inventory:[{cards:[4001,4003,null]}]}, {4001:{},4002:{},4003:{}});
  assert.equal(owned.size,3);
  const traits=buildTraits({},Array(3).fill({rune:'flame'}),null,owned);
  assert.equal(traits.maxHpPct,.03);
  assert.ok(Math.abs(traits.damageMult-.115)<1e-9);
});

test('Taipei weekly modifiers and season rollover keep records and reject stale awards',()=>{
  const monday=Date.UTC(2026,0,4,16),week=7*86400000;
  const account={trialTower:{best:5},kafra:0};
  assert.equal(seasonClock(monday-1).week,3);
  assert.equal(seasonClock(monday).week,0);
  assert.equal(endlessSpec(account,monday+2*week).hazard,true);
  for(let i=1;i<=11;i++){
    const spec=endlessSpec(account,monday);
    assert.equal(spec.floor,i);
    assert.equal(settleSky(account,spec,monday).dust,i%5===0?30:6);
    assert.equal(settleSky(account,spec,monday),null);
  }
  const old=endlessSpec(account,monday+3*week);
  assert.equal(old.floor,12);
  assert.equal(settleSky(account,old,monday+4*week),null);
  const first=endlessSpec(account,monday+4*week);
  assert.equal(first.floor,1);
  settleSky(account,first,monday+4*week);
  assert.equal(account.skyTower.record,11);assert.equal(account.trialTower.best,5);
});

test('cloud backup validates progression without requiring new fields in older saves',()=>{
  const a={cards:{},materials:{},inventory:[],kafra:0,unlocks:[]};
  const c={id:'abc',name:'Mage',level:60,job:'wizard',look:{},stats:{},equipped:{},record:{}};
  const backup=()=>validateBackup(JSON.stringify({format:'ro-survivors-ted-backup',version:1,entries:{
    'ro-survivors.characters.v1':JSON.stringify([c]),'ro-survivors.account.v1':JSON.stringify(a)}}));
  backup();
  c.third={from:'high_wizard',path:'ward'};c.aura={kind:'both',color:'#ffdc87'};
  a.companions={poring:{rank:3,branch:'hunt'}};a.skyTower={season:1,best:10,record:12};
  backup();
  assert.equal(validProgress({...a,inventory:[{rune:'invalid'}]},[c]),false);
  a.companions.poring.rank=6;assert.throws(backup);
});
