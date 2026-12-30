import {validSkillSet} from './skill-kit-core.mjs';
import {petSkill,validPetForm,validStable,validExpedition,activePetBonds,activeMountBonds} from './companions-core.mjs';
import {validWishlist,validProfiles} from './experience-core.mjs';
// Third jobs extend existing Glast Heim professions without changing their equipment rules.
export const careers = {
  lord_knight:['盧恩騎士','龍焰斬','龍鱗壁壘','damageMult',.09],
  paladin:['皇家禁衛隊','聖盾衝擊','王城誓約','damageReduction',.045],
  high_wizard:['咒術士','星隕風暴','星辰結界','areaMult',.12],
  professor:['妖術師','元素暴流','精靈庇佑','haste',.07],
  sniper:['遊俠','流星箭雨','獵風步','critChance',.06],
  clown:['宮廷樂師','裂音和弦','頌歌','haste',.07],
  gypsy:['浪姬舞者','緋紅輪舞','月影舞步','speedMult',.09],
  high_priest:['大主教','晨光審判','聖光祝禱','maxHpPct',.11],
  champion:['修羅','震地拳','金剛護體','bossEliteMult',.12],
  assassin_cross:['十字斬首者','影刃迴旋','煙幕','critMult',.18],
  stalker:['魅影追蹤者','暗影突襲','幻身術','speedMult',.09],
  whitesmith:['機械工匠','磁力轟擊','合金裝甲','maxHpPct',.11],
  creator:['基因學者','荊棘爆裂','生命藥劑','damageMult',.09],
};
export const statNames={damageMult:'傷害',damageReduction:'減傷',areaMult:'範圍',haste:'加速',critChance:'暴擊率',speedMult:'移速',maxHpPct:'生命',bossEliteMult:'對王與菁英傷害',critMult:'暴擊傷害'};
// Maximum targets, radius, power, recovery fraction, mitigation fraction.
const profiles={
  lord_knight:[8,275,3.4,.08,.18],paladin:[6,240,3.6,.06,.24],
  high_wizard:[16,400,2.3,.08,.15],professor:[12,360,2.6,.10,.14],
  sniper:[5,620,4.2,.06,.17],clown:[14,375,2.1,.12,.13],gypsy:[11,315,2.7,.11,.14],
  high_priest:[10,370,2.3,.16,.10],champion:[3,235,6.8,.08,.20],
  assassin_cross:[6,260,4.1,.06,.19],stalker:[8,345,3.1,.10,.15],
  whitesmith:[10,285,3,.07,.21],creator:[13,350,2.4,.14,.11]
};
export function skillProfile(job){return profiles[job]}
export const runes = {
  flame:['焰紋','damageMult',.025], tide:['潮紋','maxHpPct',.035], gale:['風紋','speedMult',.02]
};
export const bonds = [
  ['初遇',[4001,4002,4003],'maxHpPct',.03],
  ['冒險足跡',[4004,4010,4006],'speedMult',.03],
  ['原野之歌',[4007,4008,4009],'damageMult',.025],
  ['地下蟲巢',[4012,4016,4026],'damageReduction',.02],
  ['夜行旅團',[4020,4025,4028],'critChance',.02],
  ['荒野夥伴',[4017,4021,4023],'haste',.02]
];
export const palette=['#ffdc87','#98eaff','#d7a3ff','#ff93a5'];
export const validRune = key => Object.hasOwn(runes,key);
export function ascended(hero){
  return hero.level>=60 && hero.third?.from===hero.advancedJob && Object.hasOwn(careers,hero.advancedJob) &&
    ['strike','ward'].includes(hero.third.path);
}
export function choosePath(hero,path,advanced){
  if(!advanced||!Object.hasOwn(careers,hero.advancedJob)||hero.level<60||!['strike','ward'].includes(path))
    throw Error('須完成古城二轉且 Base Lv.60。');
  return {from:hero.advancedJob,path};
}
export function ownedCards(account, catalog){
  const ids=new Set();
  const add=id=>{if(id && Object.hasOwn(catalog,id))ids.add(Number(id))};
  for(const [id,count] of Object.entries(account.cards??{}))if(count>0)add(id);
  for(const item of account.inventory??[])for(const id of item.cards??[])add(id);
  return ids;
}
export function enchant(account,uid,key,owner){
  const item=account.inventory.find(v=>v.uid===uid);
  if(!item||item.owner&&item.owner!==owner||item.safe||item.unid||!validRune(key))throw Error('請選擇已鑑定且未上鎖的裝備。');
  if(item.rune===key)throw Error('已有相同附魔。');
  if(!(account.cardDust>=30))throw Error('需要 30 卡塵。');
  account.cardDust-=30;item.rune=key;
}
export function train(account,pet,branch){
  if(!pet||!['hunt','heal'].includes(branch))throw Error('請先帶上寵物。');
  const current=account.companions?.[pet];
  const rank=current?.rank??0;
  if(rank>=3)throw Error('已進化至最高階。');
  const cost=(rank+1)*20;
  if(!(account.cardDust>=cost))throw Error('卡塵不足。');
  account.cardDust-=cost;
  account.companions={...account.companions,[pet]:{rank:rank+1,branch}};
}
export function buildTraits(hero,items,pet,owned,petIds,stable){
  const stats={},counts={};
  const add=(key,value)=>stats[key]=(stats[key]??0)+value;
  if(ascended(hero)){
    const [,,,key,value]=careers[hero.advancedJob];
    add(key,value);
  }
  for(const item of items){
    if(!validRune(item.rune))continue;
    const [,key,value]=runes[item.rune];
    add(key,value);counts[item.rune]=(counts[item.rune]??0)+1;
  }
  for(const [id,count] of Object.entries(counts))if(count>=3)add(runes[id][1],.04);
  add('maxHpPct',Math.min(10,Math.floor(owned.size/10))*.01);
  for(const [,ids,key,value] of bonds)if(ids.every(id=>owned.has(id)))add(key,value);
  if(pet)add(pet.branch==='hunt'?'damageMult':'maxHpPct',.015*pet.rank);
  if(petIds){
    const {stats:bondStats}=activePetBonds(petIds);
    for(const [key,value] of Object.entries(bondStats))add(key,value);
  }
  if(stable){
    const {stats:mountStats}=activeMountBonds({stable});
    for(const [key,value] of Object.entries(mountStats))add(key,value);
  }
  return stats;
}
export function seasonClock(now=Date.now()){
  // Monday 00:00 in Taiwan, four weeks per season.
  const week=Math.floor((now-Date.UTC(2026,0,4,16))/604800000);
  return {season:Math.floor(week/4),week:((week%4)+4)%4};
}
export function endlessSpec(account,now){
  const {season,week}=seasonClock(now);
  const floor=(account.skyTower?.season===season?account.skyTower.best:0)+1;
  const tier=Math.floor((floor-1)/5);
  const affix=['群潮','堅甲','隕星','狂怒'][week];
  const spec={season,week,floor,title:`無限塔 ${floor}F · ${affix}`,stage:'prontera',
    density:1.35+(week===0?.6:0)+Math.min(.8,tier*.05),hp:(1+.12*(floor-1))*(week===1?1.4:1),
    damage:(1+.045*(floor-1))*(week===3?1.25:1),hazard:week===2||floor%5===0};
  if(floor%5===0)return {...spec,boss:'mvp',objective:'擊倒首領並閃避落星'};
  if(floor%3===0)return {...spec,seconds:60,objective:'存活 60 秒'};
  const kills=30+Math.min(70,floor*2);
  return {...spec,kills,limit:120,objective:'120 秒內擊倒 '+kills+' 隻怪物'};
}
export function settleSky(account,spec,now){
  const current=endlessSpec(account,now);
  if(!(account.trialTower?.best>=5)||current.season!==spec.season||current.floor!==spec.floor)return null;
  const bonus=current.floor%5===0;
  const reward={kafra:bonus?150:40,dust:bonus?30:6};
  account.kafra+=reward.kafra;
  account.cardDust=(account.cardDust??0)+reward.dust;
  account.skyTower={season:current.season,best:current.floor,record:Math.max(account.skyTower?.record??0,current.floor)};
  return reward;
}
export function validProgress(account,chars){
  const tower=account.skyTower;
  if(tower!==undefined&&(!tower||!Number.isSafeInteger(tower.season)||!Number.isSafeInteger(tower.best)||tower.best<0||
      !Number.isSafeInteger(tower.record)||tower.record<tower.best))return false;
  if(!validStable(account.stable))return false;
  if(!validExpedition(account.expedition))return false;
  if(!validWishlist(account.wishlist))return false;
  const pets=account.companions;
  if(pets!==undefined&&(!pets||typeof pets!=='object'||Array.isArray(pets)||Object.values(pets).some(p=>!p||
    !validPetForm(p)||![1,2,3].includes(p.rank)||(p.stars!==undefined&&(p.rank!==3||![0,1,2,3].includes(p.stars)))||!['hunt','heal'].includes(p.branch))))return false;
  if(account.inventory.some(i=>i?.rune!==undefined&&!validRune(i.rune)))return false;
  return chars.every(c=>c && (c.previousSkills===undefined||validSkillSet(c.previousSkills)) && validProfiles(c.profiles) && (c.third===undefined||c.third&&Object.hasOwn(careers,c.third.from)&&['strike','ward'].includes(c.third.path))&&
    (c.aura===undefined||c.aura&&['none','wings','halo','both'].includes(c.aura.kind)&&palette.includes(c.aura.color)));
}

export function tickGrowth(game){
  const state=game.growth;
  if(!state||game.state!=='playing'||game.player.dead||game.timeStopUntil>game.time||game.story||game.glastStory||game.practice||game.coop)return;
  const now=game.time;
  const hit=(name,count,power,range)=>{
    const {x,y}=game.player;
    const targets=game.enemiesInRadius(x,y,range).filter(e=>!e.dead&&!e.removed);
    targets.sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y));
    for(const enemy of targets.slice(0,count)){
      game.damageEnemy(enemy,Math.round(power*(100+state.level*8)),{src:'ascension',part:name,fromX:x,fromY:y,knock:0});
    }
    return targets.length>0;
  };
  if(state.career&&now>=state.jobAt){
    const [targets,radius,power,heal,guard]=skillProfile(state.job);
    const [name,strike,ward]=state.career;
    if(state.path==='ward'){
      game.healPlayer(Math.round(game.stats.maxHp*heal));
      state.guard=guard;state.wardUntil=now+4;
      state.jobAt=now+16;
      game.onAscensionFx?.('ward');
      game.events.onLoot?.(name+' · '+ward);
    }else{
      const used=hit(strike,targets,power,radius);
      state.jobAt=now+(used?12:1);
      if(used){game.onAscensionFx?.('strike');game.events.onLoot?.(name+' · '+strike);}
    }
  }
  if(!game.seedChallenge&&!game.replayMoves){
    for(const move of state.assists??[]){
      if(now<move.next)continue;
      const {name,cd,count,power}=move;
      if(count){
        if(!hit(name,count,power,440)){move.next=now+1;continue}
      }else{
        if(game.hp>=game.stats.maxHp)continue;
        game.healPlayer(Math.round(game.stats.maxHp*power/100));
      }
      move.next=now+cd;
      game.onAscensionFx?.(count?'strike':'ward');
      game.events.onLoot?.('援護 · '+name);
    }
  }
  if(state.pet?.rank===3&&now>=state.petAt){
    const skill=petSkill(state.petId,state.pet.branch,state.pet.stars);
    const heal=state.pet.branch==='heal';
    state.petAt=now+skill.cd;
    if(heal)game.healPlayer(Math.round(game.stats.maxHp*skill.recovery));
    else if(!hit(skill.name,skill.count,skill.power,skill.radius)){state.petAt=now+1;return}
    if(state.pet.stars)game.onAscensionFx?.(heal?'ward':'strike');
    if(state.pet.stars===3)game.events.onLoot?.('★ '+skill.name);
  }
}
