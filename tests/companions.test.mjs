import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  rarePets,hatchBoss,petSkill,raiseStar,sourceOf,selectMount,validStable,mounts,eligibleMount,
  mountGrowth,upgradeMount,nurtureMount,pullMountGacha,exchangeMountShard,
  mountBonds,activeMountBonds,mountAuras,mountTrails,eligibleMountCosmetic,mountStyle,setMountStyle,
  RACE_CHECKPOINTS,raceRank,settleMountRace,
  startExpedition,claimExpedition,cancelExpedition,expeditionBonus,validExpedition,
  petBonds,activePetBonds
} from '../ro-survivors-frontend-2026-12-02/custom/companions-core.mjs';
import {tickGrowth,train,validProgress,buildTraits} from '../ro-survivors-frontend-2026-12-02/custom/ascension-core.mjs';
import {roundAt,start,step,freeWalk,moveTo} from '../ro-survivors-frontend-2026-12-02/custom/maya-core.mjs';
import {mountActor,updateRider,repackHdMountSheet,playMountEntrance} from '../ro-survivors-frontend-2026-12-02/custom/companions.mjs';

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

test('plaza rider renders behind the avatar, aligns to saddle per direction and resets cleanly on dismount',()=>{
  for(const [id,m] of Object.entries(mounts)){
    assert.ok(m.lift>0&&m.seatBack>0&&m.bob>0,'mount geometry complete for '+id);
    const p={sprite:{dir:6,x:0,y:0},view:{getChildIndex:()=>2,addChildAt:(s,i)=>assert.equal(i,2)},update:()=>{}};
    mountActor(p,id,sheet=>({sheet,scale:{set:n=>assert.equal(n,m.scale)},update:()=>{},play(a){this.actionName=a}}));
    updateRider(p,.1,1,0);
    assert.equal(p.ride.sprite.sheet,m.sheet);assert.equal(p.ride.sprite.dir,6);
    assert.equal(p.ride.sprite.actionName,'walk');assert.ok(p.sprite.y<0);
    assert.ok(p.sprite.x<0,'facing East shifts rider slightly back onto saddle');
    assert.ok(p.ride.sprite.y<=0,'mount hops upward in sync with stride');
    updateRider(p,.1,0,0);assert.equal(p.ride.sprite.actionName,'idle');
    mountActor(p,null);
    assert.equal(p.ride,null);assert.equal(p.sitting,false);
    assert.equal(p.sprite.x,0);assert.equal(p.sprite.y,0);
  }
  const fakeSheet={id:'wolf'};
  assert.equal(repackHdMountSheet(fakeSheet,1),fakeSheet);
  // Tier 2 Poring must preserve its natural untinted color (no muddy tint).
  const p2={sprite:{dir:0,x:0,y:0},view:{getChildIndex:()=>1,addChildAt:()=>{}},update:()=>{}};
  mountActor(p2,'cloud',sheet=>({sheet,scale:{set(){}},update:()=>{},play(a){this.actionName=a}}),{tier:2,speed:1.43});
  assert.equal(p2.ride.sprite.tint,undefined);
  updateRider(p2,.2,1,0);
  assert.equal(p2.ride.sprite.tint,undefined);
});

test('wizard skill FX preload and STR lazy-load guards are present in build chunks',()=>{
  const mainJs=readFileSync(new URL('../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js',import.meta.url),'utf8');
  const slJs=readFileSync(new URL('../ro-survivors-frontend-2026-12-02/build/soul_linker-JI7_ZzFw.js',import.meta.url),'utf8');
  assert.match(mainJs,/"fx_firepillar","fx_blast"/);
  assert.match(slJs,/if\(!this\.data\.ready\)\{this\.waitMs=/);
  assert.match(slJs,/"str_meteor1","str_meteor2","str_meteor3","str_meteor4","str_firehit"/);
  assert.match(slJs,/"str_freeze"/);
  assert.match(slJs,/u==="tex_ice"\?"\?v=ice2":""/);
  assert.match(slJs,/function C1\(t,e,a,o=\{\}\)\{const sh=Ma\.sheets\.get\(t\);if\(!sh\|\|!sh\.loaded\)/);
  const icePng=readFileSync(new URL('../ro-survivors-frontend-2026-12-02/assets/fxtex/tex_ice.png',import.meta.url));
  assert.equal(icePng.readUInt32BE(0),0x89504e47);
  assert.equal(icePng.readUInt32BE(16),128);
  assert.equal(icePng.readUInt32BE(20),128);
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
  for(const [id,m] of Object.entries(mounts)){
    const meta=bundle[m.sheet];
    assert.ok(meta,'missing mount sprite '+id);
    for(const action of ['walk','idle'])assert.equal(meta.actions[action].dirs.length,8);
  }
});

test('mount growth upgrades level, intimacy, visual tiers, speed and validates saves',()=>{
  const a={inventory:[],kafra:5000,cardDust:1000,stable:{owned:['cloud'],active:'cloud'}};
  assert.equal(mountGrowth(a,'cloud').speed,1.2);
  assert.equal(mountGrowth(a,'cloud').tier,0);
  assert.throws(()=>upgradeMount(a,'moon',1));
  assert.throws(()=>upgradeMount(a,'cloud',2));
  let tierUps=0;
  for(let lv=1;lv<10;lv++){
    const res=upgradeMount(a,'cloud',lv);
    if(res.tierUp)tierUps++;
  }
  assert.equal(mountGrowth(a,'cloud').level,10);
  assert.equal(mountGrowth(a,'cloud').bond,540);
  assert.equal(mountGrowth(a,'cloud').tier,1);
  assert.throws(()=>upgradeMount(a,'cloud',10));
  while(mountGrowth(a,'cloud').bond<1000){
    const res=nurtureMount(a,'cloud');
    if(res.tierUp)tierUps++;
  }
  assert.equal(tierUps,2);
  const max=mountGrowth(a,'cloud');
  assert.equal(max.tier,2);
  assert.equal(max.speed,1.43);
  assert.throws(()=>nurtureMount(a,'cloud'));
  assert.ok(validProgress(a,[]));
  assert.equal(validStable({...a.stable,growth:{cloud:{level:11,bond:0}}}),false);
  assert.equal(validStable({...a.stable,growth:{cloud:{level:1,bond:1001}}}),false);

  const p={sprite:{dir:2},view:{getChildIndex:()=>1,addChildAt:()=>{}},update:()=>{}};
  mountActor(p,'cloud',sheet=>({sheet,scale:{set(n){this.v=n}},update:()=>{},play(a){this.actionName=a}}),max);
  assert.equal(p.ride.tier,2);
  assert.equal(p.ride.speed,1.43);
  updateRider(p,.2,1,0);
  assert.ok(p.ride.sprite.scale.v>mounts.cloud.scale);
});

test('mount gacha enforces pity, converts duplicates to shards and exchanges cleanly',()=>{
  const a={inventory:[],kafra:5000,cardDust:0};
  // 9 pulls forcing rare (0.0 -> desert_wolf)
  for(let i=0;i<9;i++){
    const r=pullMountGacha(a,1,()=>0);
    assert.equal(r.results[0].id,'desert_wolf');
    assert.equal(r.results[0].duplicate,i>0);
  }
  assert.equal(a.stable.gacha.pity,9);
  assert.equal(a.stable.gacha.shards,80);
  // 10th pull must hit pity (epic+ unowned) and reset pity to 0
  const pityRes=pullMountGacha(a,1,()=>0);
  assert.equal(pityRes.results[0].guaranteed,true);
  assert.equal(pityRes.results[0].id,'nine_tail');
  assert.equal(pityRes.pity,0);
  assert.ok(a.stable.owned.includes('nine_tail'));
  // Exchange shards for dust & mount
  const dRes=exchangeMountShard(a,'dust');
  assert.equal(dRes.gain,30);
  assert.equal(a.cardDust,30);
  a.stable.gacha.shards=120;
  const mRes=exchangeMountShard(a,'sky_drake');
  assert.equal(mRes.id,'sky_drake');
  assert.ok(a.stable.owned.includes('sky_drake'));
  assert.throws(()=>exchangeMountShard(a,'sky_drake'));
  assert.ok(validProgress(a,[]));
  assert.equal(validStable({...a.stable,gacha:{pity:10,shards:0,pulls:10}}),false);
});

test('pet expedition dispatches offline, scales with training/stars, claims rewards and validates',()=>{
  const a={inventory:[],kafra:100,cardDust:10,companions:{poring:{rank:3,branch:'hunt',stars:3}}};
  const col={pets:{poring:{intimacy:900},maya:{intimacy:250},garm:{intimacy:250}}};
  assert.equal(expeditionBonus(a,'poring'),1.6);
  const t0=1_700_000_000_000;
  startExpedition(a,col.pets,'abyss','poring',t0);
  assert.throws(()=>startExpedition(a,col.pets,'field','poring',t0));
  startExpedition(a,col.pets,'field','maya',t0);
  assert.throws(()=>startExpedition(a,col.pets,'ruins','garm',t0));
  assert.throws(()=>claimExpedition(a,col,0,t0+60000));
  const reward=claimExpedition(a,col,0,t0+180*60000);
  assert.equal(reward.kafra,Math.round(420*1.6));
  assert.equal(reward.dust,Math.round(90*1.6));
  assert.equal(reward.shards,1);
  assert.equal(reward.mountShards,12);
  assert.equal(a.adventure.shards,1);
  assert.equal(a.stable.gacha.shards,12);
  assert.equal(col.pets.poring.intimacy,1000);
  cancelExpedition(a,0);
  assert.equal(a.expedition.slots.length,0);
  assert.ok(validProgress(a,[]));
  assert.equal(validExpedition({slots:[{route:'field',pet:'poring',startedAt:10,endsAt:5}]}),false);
});

test('pet bonds unlock collection stats and integrate into buildTraits',()=>{
  const none=activePetBonds({poring:{},drops:{}});
  assert.equal(none.unlocked.length,0);
  const pets={poring:{},drops:{},poporing:{},mastering:{},maya:{},phreeoni:{},garm:{}};
  const active=activePetBonds(pets);
  assert.deepEqual(active.unlocked,['波利家族','霸主威儀']);
  assert.equal(active.stats.maxHpPct,0.04);
  assert.equal(active.stats.bossEliteMult,0.08);
  const traitsWithout=buildTraits({},[],null,new Set());
  const traitsWith=buildTraits({},[],null,new Set(),pets);
  assert.equal(traitsWithout.bossEliteMult,undefined);
  assert.equal(traitsWith.bossEliteMult,0.08);
  assert.equal(traitsWith.maxHpPct,0.04);
  assert.equal(petBonds.length,6);
});

test('Batch 65–67: 13 mounts unlock rules, cosmetics, mount bonds and save validation',()=>{
  assert.equal(Object.keys(mounts).length,13);
  const a={inventory:[],kafra:5000,cardDust:100,adventure:{pass:{xp:200}},skyTower:{season:1,best:10,record:10}};
  const tenPets=Object.fromEntries(Array.from({length:10},(_,i)=>['p'+i,{}]));
  assert.equal(eligibleMount(a,tenPets,'angeling'),true);
  assert.equal(eligibleMount(a,tenPets,'deviling'),true);
  assert.equal(eligibleMount(a,tenPets,'golden_bug'),true);
  assert.equal(eligibleMount({adventure:{pass:{xp:50}}},tenPets,'angeling'),false);

  // Mount bonds apply to combat traits, plaza speed and expedition yield
  a.stable={owned:['cloud','angeling','deviling','frost','desert_wolf','matyr','nine_tail','sky_drake','jade_dragon','golden_bug','nightmare','eddga'],active:'nightmare'};
  const mb=activeMountBonds(a);
  assert.equal(mb.unlocked.length,mountBonds.length);
  assert.equal(mb.plazaSpeed,0.05);
  assert.equal(mb.expeditionMult,0.15);
  assert.equal(mountGrowth(a,'nightmare').speed,1.25);
  assert.equal(expeditionBonus(a,'poring'),1.15);
  const traits=buildTraits({},[],null,new Set(),null,a.stable);
  assert.equal(traits.maxHpPct,0.02);
  assert.equal(traits.pickupRadius,18);
  assert.equal(traits.speedMult,0.03);
  assert.equal(traits.discovery,0.05);
  assert.equal(traits.bossEliteMult,0.04);
  assert.equal(traits.expMult,0.05);

  // Cosmetics (auras, trails, entrance toggle)
  assert.equal(eligibleMountCosmetic(a,'aura','shadow'),true);
  assert.equal(eligibleMountCosmetic({stable:{owned:['cloud']}},'aura','frost'),false);
  const st=setMountStyle(a,{aura:'sakura',trail:'petals',entrance:false});
  assert.deepEqual(st,{aura:'sakura',trail:'petals',entrance:false});
  assert.deepEqual(mountStyle(a),{aura:'sakura',trail:'petals',entrance:false});
  assert.ok(Object.keys(mountAuras).length>=6);
  assert.ok(Object.keys(mountTrails).length>=6);
  assert.ok(validProgress(a,[]));
  assert.equal(validStable({...a.stable,style:{aura:'bad_aura'}}),false);
});

test('Batch 68: plaza mount race awards daily reward once, tracks best time and entrance plays cleanly',()=>{
  assert.equal(RACE_CHECKPOINTS.length,8);
  assert.equal(raceRank(20000),'gold');
  assert.equal(raceRank(30000),'silver');
  assert.equal(raceRank(45000),'bronze');
  const a={inventory:[],kafra:100,stable:{owned:['cloud'],active:'cloud'}};
  const t0=Date.UTC(2026,11,27,4,0,0);
  const r1=settleMountRace(a,21500,t0);
  assert.equal(r1.rank,'gold');
  assert.equal(r1.firstToday,true);
  assert.equal(r1.isNewRecord,true);
  assert.equal(a.kafra,280);
  assert.equal(a.stable.gacha.shards,20);
  assert.equal(a.stable.growth.cloud.bond,100);
  // Same day faster run updates record without duplicating daily reward
  const r2=settleMountRace(a,19200,t0+60000);
  assert.equal(r2.firstToday,false);
  assert.equal(r2.isNewRecord,true);
  assert.equal(r2.reward,null);
  assert.equal(a.kafra,280);
  assert.equal(a.stable.race.bestMs,19200);
  assert.ok(validProgress(a,[]));

  // Battle entrance showcase respects toggle and cleans up after 1.2s
  const fxList=[],notices=[];
  let destroyed=false;
  const game={
    player:{dead:false,sprite:{dir:2,y:0},view:{getChildIndex:()=>1,addChildAt:(s)=>{s.parent=true}}},
    addFx:fx=>fxList.push(fx)
  };
  assert.equal(playMountEntrance(game,'nightmare',()=>({scale:{set(){}},destroy(){destroyed=true}}),{tier:0},{entrance:false}),false);
  assert.equal(playMountEntrance(game,'nightmare',()=>({scale:{set(){}},play(){},update(){},destroy(){destroyed=true}}),{tier:1},{entrance:true},m=>notices.push(m)),true);
  assert.equal(notices.length,1);
  assert.equal(fxList[0].update(600),false);
  assert.ok(game.player.sprite.y<0);
  assert.equal(fxList[0].update(700),true);
  assert.equal(game.player.sprite.y,0);
  assert.equal(destroyed,true);
});
