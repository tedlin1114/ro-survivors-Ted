import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MOVEMENT_SKILLS,isMovementSkill,shouldBlockMovementSkill,
  WISHLIST_LIMIT,toggleWishlist,matchesWishlist,validWishlist,wishlistCount,
  MAX_PROFILES,captureProfile,saveProfile,deleteProfile,applyProfile,validProfiles,
  groupPlazaNpcs
} from '../ro-survivors-frontend-2026-12-02/custom/experience-core.mjs';
import {validProgress} from '../ro-survivors-frontend-2026-12-02/custom/ascension-core.mjs';
import {
  restoreBattleAutoChoices,setBattleAutoChoice,getDashPreference,battleControlKeys
} from '../ro-survivors-frontend-2026-12-02/standalone-battle-controls.js';

test('Batch 61: movement skill toggle blocks displacement skills when disabled and persists cleanly',()=>{
  for(const id of ['retreat','shadowstep','cart_rush','charge_attack','shield_charge','back_stab']){
    assert.equal(isMovementSkill(id),true);
    assert.equal(shouldBlockMovementSkill({allowDash:false},id),true);
    assert.equal(shouldBlockMovementSkill({allowDash:true},id),false);
    assert.equal(shouldBlockMovementSkill({},id),false);
  }
  assert.equal(MOVEMENT_SKILLS.size,6);
  assert.equal(shouldBlockMovementSkill({allowDash:false},'meteor_storm'),false);

  const values=new Map();
  const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  assert.equal(getDashPreference(storage),true);
  const run={};
  setBattleAutoChoice(run,'allowDash',false,storage);
  assert.equal(run.allowDash,false);
  assert.equal(getDashPreference(storage),false);
  const nextRun={};
  restoreBattleAutoChoices(nextRun,storage);
  assert.equal(nextRun.allowDash,false);
  assert.ok(battleControlKeys({}).includes('allowDash'));
  assert.ok(battleControlKeys({standaloneParty:true}).includes('allowDash'));
});

test('Batch 62: drop wishlist toggles, matches gear/cards/eggs, enforces cap and validates saves',()=>{
  const account={inventory:[]};
  assert.equal(wishlistCount(account),0);
  assert.equal(toggleWishlist(account,'items',1201).added,true);
  assert.equal(toggleWishlist(account,'cards',4001).added,true);
  assert.equal(toggleWishlist(account,'pets','maya').added,true);
  assert.equal(wishlistCount(account),3);
  assert.equal(matchesWishlist(account,{kind:'gear',itemId:1201}),true);
  assert.equal(matchesWishlist(account,{kind:'loot',ref:1201}),true);
  assert.equal(matchesWishlist(account,{kind:'loot',ref:1202}),false);
  assert.equal(matchesWishlist(account,{kind:'card',cardId:4001}),true);
  assert.equal(matchesWishlist(account,{kind:'egg',ref:9149},id=>id===9149?'maya':null),true);
  assert.equal(matchesWishlist(account,{kind:'pet',petId:'maya'}),true);
  assert.equal(toggleWishlist(account,'items',1201).added,false);
  assert.equal(wishlistCount(account),2);
  assert.ok(validWishlist(account.wishlist));
  assert.ok(validProgress(account,[]));

  for(let i=1;i<=WISHLIST_LIMIT-2;i++)toggleWishlist(account,'items',1000+i);
  assert.equal(wishlistCount(account),WISHLIST_LIMIT);
  assert.throws(()=>toggleWishlist(account,'items',9999),/上限/);
  assert.equal(validWishlist({items:[1,1],cards:[],pets:[]}),false);
  assert.equal(validWishlist({items:[-5],cards:[],pets:[]}),false);
});

test('Batch 63: character profiles capture, apply, warn on missing items/mounts and validate saves',()=>{
  const hero={
    id:'c1',level:65,advancedJob:'high_wizard',
    equipped:{weapon:'w1',armor:'a1'},
    pet:'poring',
    third:{from:'high_wizard',path:'strike'},
    aura:{kind:'wings',color:'#ffdc87'}
  };
  const account={inventory:[],stable:{owned:['cloud','nine_tail'],active:'nine_tail'}};
  const pets={poring:{intimacy:500},maya:{intimacy:250}};

  const snap=captureProfile(hero,account,'打王配置',false);
  assert.equal(snap.name,'打王配置');
  assert.equal(snap.mount,'nine_tail');
  assert.equal(snap.allowDash,false);
  saveProfile(hero,0,snap);
  assert.ok(validProfiles(hero.profiles));
  assert.ok(validProgress(account,[hero]));

  // Change current state, then apply saved profile
  hero.equipped={weapon:'w2'};
  hero.pet='maya';
  hero.third={from:'high_wizard',path:'ward'};
  account.stable.active='cloud';
  const applied=applyProfile(hero,account,pets,hero.profiles[0],(h,eq)=>eq);
  assert.deepEqual(applied.equipped,{weapon:'w1',armor:'a1'});
  assert.equal(applied.pet,'poring');
  assert.equal(applied.mount,'nine_tail');
  assert.equal(applied.mountChanged,true);
  assert.equal(applied.third.path,'strike');
  assert.equal(applied.allowDash,false);
  assert.equal(applied.warnings.length,0);

  // Missing pet & unowned mount emit warnings cleanly
  const badRes=applyProfile(hero,{stable:{owned:['cloud'],active:'cloud'}},{},snap,(h,eq)=>eq);
  assert.equal(badRes.warnings.length,2);
  assert.equal(badRes.mountChanged,false);

  deleteProfile(hero,0);
  assert.equal(hero.profiles,undefined);
  assert.throws(()=>saveProfile(hero,MAX_PROFILES,snap));
  assert.equal(validProfiles([{name:'ok',equipped:{},mount:'invalid_mount'}]),false);
});

test('Batch 64: plaza NPC navigator groups NPCs by category and preserves extra NPCs',()=>{
  const npcs=[
    {id:'smith',name:'鐵匠忽克連',x:652,y:408},
    {id:'captain',name:'遠征隊長',x:141,y:378},
    {id:'stable',name:'坐騎管理員',x:-135,y:495},
    {id:'custom_npc',name:'神秘商人',x:0,y:0}
  ];
  const groups=groupPlazaNpcs(npcs);
  assert.equal(groups.length,4);
  assert.equal(groups[0].label,'冒險與活動');
  assert.equal(groups[0].npcs[0].id,'captain');
  assert.equal(groups[1].label,'裝備與養成');
  assert.equal(groups[1].npcs[0].id,'smith');
  assert.equal(groups[2].label,'寵物與生活');
  assert.equal(groups[2].npcs[0].id,'stable');
  assert.equal(groups[3].label,'其他 NPC');
  assert.equal(groups[3].npcs[0].id,'custom_npc');
});
