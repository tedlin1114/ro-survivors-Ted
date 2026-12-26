import {test} from 'node:test';
import assert from 'node:assert/strict';
import {progress,recordBattle,completed,claim,wear,titled,route,enter,ticket,resolveRift,riftSpec,
  forge,legends,weaponPower,tickLegend,validAdventure,missions} from '../ro-survivors-frontend-2026-12-02/custom/adventure-core.mjs';
import {validateBackup,saleCandidates} from '../ro-survivors-frontend-2026-12-02/custom/quality-of-life-core.mjs';
import {prepareGearGift,giftableInventory} from '../ro-survivors-frontend-2026-12-02/custom/online-core.mjs';

const monday=Date.parse('2026-01-05T00:00:00+08:00'),day=86400000;
const newAccount=()=>({cards:{},materials:{},inventory:[],kafra:0,unlocks:[]});
const battle={time:150,kills:100,bossKills:1,trialFloor:{attempt:{rift:'room'}}};
function earn(a,now=monday){
  for(let i=0;i<9;i++)recordBattle(a,battle,true,now);
  return a.adventure;
}
test('Taiwan rotations persist across logins and grant XP once for each distinct objective',()=>{
  const a=newAccount(),s=earn(a);
  assert.equal(s.pass.xp,300);
  for(const period of ['day','week']){
    assert.equal(completed(s,period),3);
    const tasks=missions(period,s[period].key);
    assert.equal(new Set(tasks.map(m=>m.stat)).size,3);
    assert.deepEqual(missions(period,progress(structuredClone(a),monday+day-1)[period].key),tasks);
    claim(a,period,s[period].key,0,monday);
    assert.throws(()=>claim(a,period,s[period].key,0,monday));
  }
  assert.equal(a.kafra,220);
  const key=s.day.key;
  assert.throws(()=>claim(a,'day',key,1,monday+day));
  assert.equal(completed(s,'day'),0);assert.equal(completed(s,'week'),3);
  assert.throws(()=>claim(a,'day',s.day.key,0,monday+day));
  earn(a,monday+day);assert.equal(s.pass.xp,360);
  progress(a,monday+7*day);
  assert.equal(completed(s,'week'),0);assert.equal(s.pass.xp,360);
});
test('practice, replays and very short losses excluded, normal battles count',()=>{
  const a=newAccount();
  for(const g of [{practice:true},{replayMoves:[]},{time:14}])assert.equal(recordBattle(a,{...battle,...g},false,monday),false);
  assert.equal(a.adventure,undefined);
  recordBattle(a,{time:20,kills:21},false,monday);
  recordBattle(a,{time:90,kills:60},true,monday);
  assert.deepEqual(a.adventure.week.stats,{runs:2,wins:1,seconds:110,kills:81,rooms:0,bosses:0});
});
test('free pass can be completed by play, unclaimed tiers expire and owned cosmetics persist',()=>{
  const a=newAccount();
  for(let i=0;i<14;i++)earn(a,monday+i*day);
  const s=a.adventure,time=monday+13*day;
  assert.ok(s.pass.xp>=800);
  for(const i of [3,7]){
    claim(a,'pass',0,i,time);
    assert.throws(()=>claim(a,'pass',0,i,time));
  }
  assert.throws(()=>wear(a,'cape',3));
  wear(a,'title',0);wear(a,'cape',0);
  progress(a,monday+28*day);
  assert.equal(s.pass.xp,0);
  assert.equal(s.cape,0);assert.equal(titled('Test',s),'〔觀星者〕Test');
  assert.throws(()=>claim(a,'pass',0,0,monday+28*day));
  wear(a,'title',0);wear(a,'cape',0);
  assert.equal(titled('Test',s),'Test');assert.equal(s.cape,undefined);
});
test('both dungeon routes resume the same encounter, apply one event per room and lock chest reuse',()=>{
  for(const seed of [1,4]){
    let a=newAccount();
    a.trialTower={best:4,checkpoint:{floor:2}};
    const path=route(seed);
    assert.equal(new Set(path.slice(0,3).map(x=>x.stage)).size,3);
    assert.equal(path.length,seed===1?3:4);
    if(path.length===4)assert.equal(path[3].boss,'mvp');
    enter(a,'abc',monday,seed);
    assert.throws(()=>enter(a,'other',monday,1));
    for(let i=0;i<path.length;i++){
      const spec=riftSpec(a.adventure.rift);
      a=JSON.parse(JSON.stringify(a));
      const r=a.adventure.rift,token=ticket(r);
      assert.deepEqual(riftSpec(r),spec);
      assert.throws(()=>resolveRift(a,token,'open'));
      resolveRift(a,token,'win');
      assert.throws(()=>resolveRift(a,token,'win'));
      const follow=ticket(r);
      if(i+1===path.length){
        const reward=resolveRift(a,follow,'open');
        assert.equal(reward.shards,seed===1?3:6);
        assert.throws(()=>resolveRift(a,follow,'open'));
      }else{
        const action=i===0?'bless':'take';
        resolveRift(a,follow,action);
        assert.equal(r.buff,i===0?path[i].event:null);
        assert.throws(()=>resolveRift(a,follow,action));
      }
      assert.equal(validAdventure(a),true);
    }
    assert.equal(a.adventure.rift,null);assert.equal(a.trialTower.checkpoint.floor,2);
  }
});
test('forging consumes shards only after success and does not copy enhancements or allow gifts',()=>{
  const a=newAccount(),s=progress(a,monday);
  const hero={id:'abc',equipped:{weapon:'base'},inventory:a.inventory};
  const original={itemId:10,uid:'base',refine:8,cards:[4020]};
  a.inventory.push(original);
  const make=()=>({itemId:10,uid:'new',cards:[null]});
  assert.throws(()=>forge(a,hero,'base','nova',make));
  s.shards=6;
  assert.throws(()=>forge(a,hero,'base','other',make));
  assert.throws(()=>forge(a,hero,'base','nova',()=>original));
  const item=forge(a,hero,'base','nova',make);
  assert.equal(item.owner,'abc');assert.equal(item.quality,4);assert.equal(s.shards,0);
  assert.equal(item.refine,undefined);assert.deepEqual(item.cards,[null]);
  assert.deepEqual(saleCandidates(a,new Set(),[4],'abc'),[]);
  assert.equal(weaponPower(hero),undefined);
  hero.equipped.weapon=item.uid;
  assert.equal(weaponPower(hero),legends.nova);
  item.safe=false;
  assert.deepEqual(giftableInventory(a,[]),[original]);
  assert.throws(()=>prepareGearGift(a,[],item.uid));
  assert.equal(validAdventure(a),true);
});
test('legend skills observe target limits, cooldowns, mode restrictions and healing',()=>{
  for(const legend of Object.values(legends)){
    let damage=0,heal=0,fx=0;
    const g={legend,legendAt:1,time:10,state:'playing',player:{x:0,y:0},stats:{maxHp:1000},hp:400,growth:{level:50},
      enemiesInRadius:()=>Array.from({length:20},(_,i)=>({x:i,y:0})),events:{},
      damageEnemy:()=>damage++,healPlayer:n=>heal+=n,onLegendFx:e=>{assert.equal(e,legend.element);fx++}};
    for(const mode of [{state:'paused'},{story:true},{timeStopUntil:11},{practice:true},{coop:true},{seedChallenge:{}}])tickLegend({...g,...mode});
    assert.equal(fx,0);tickLegend(g);tickLegend(g);
    assert.equal(fx,1);assert.equal(damage,legend.hits??0);assert.equal(heal,legend.hits?0:80);
    assert.equal(g.legendAt,g.time+legend.cd);
  }
});
test('backups preserve old saves and reject invalid reward, dungeon and weapon data',()=>{
  const a=newAccount();
  const c={id:'abc',name:'Mage',level:60,job:'wizard',look:{},stats:{},equipped:{},record:{}};
  const check=account=>validateBackup(JSON.stringify({format:'ro-survivors-ted-backup',version:1,entries:{
    'ro-survivors.characters.v1':JSON.stringify([c]),'ro-survivors.account.v1':JSON.stringify(account)}}));
  check(a);const s=earn(a);enter(a,c.id,monday,1);
  claim(a,'day',s.day.key,1,monday);check(a);
  for(const mutate of [s=>s.day.claimed.push(1),s=>s.shards=-1,s=>s.pass.xp=null,s=>s.rift.phase='chest',s=>s.cape=2]){
    const copy=structuredClone(a);mutate(copy.adventure);assert.throws(()=>check(copy));
  }
  a.inventory.push({uid:'bad',itemId:1,cards:[],quality:4,legend:'fake',owner:c.id});assert.throws(()=>check(a));
});

test('plaza guide walks to the NPC before opening the selected activity',async t=>{
  const {installActivityGuide}=await import('../ro-survivors-frontend-2026-12-02/custom/adventure.mjs');
  const label=()=>({classList:{add(){}},setAttribute(){},style:{}});
  const calls=[];
  let choices,hit,blocked=false;
  const plaza={
    npcs:[],menuOpen:()=>blocked,moveTo:(x,y)=>calls.push([x,y]),
    addNpc(id,sheet,name,action,x,y,dir,onTalk){this.npcs.push({id,x,y,onTalk,label:label()})},
    addLabel:()=>hit=label()
  };
  const actions=Object.fromEntries(['seed','festival','rift','book','activities'].map(k=>[k,()=>calls.push(k)]));
  const original=globalThis.document;
  t.after(()=>{if(original===undefined)delete globalThis.document;else globalThis.document=original});
  globalThis.document={querySelector:()=>null};
  installActivityGuide(plaza,(_name,_text,buttons)=>{choices=buttons},actions);
  const npc=plaza.npcs[0];
  npc.label.onclick();hit.onclick();
  assert.deepEqual(calls,[[npc.x,npc.y],[npc.x,npc.y]]);
  assert.equal(choices,undefined);
  blocked=true;npc.onTalk();assert.equal(choices,undefined);
  blocked=false;npc.onTalk();
  for(const [label,key] of Object.entries({'廣場活動':'activities','每日種子':'seed','節慶扭蛋':'festival','星隙地城':'rift','冒險手冊':'book'})){
    choices.find(c=>c.label===label).run();
    assert.equal(calls.at(-1),key);
  }
});
