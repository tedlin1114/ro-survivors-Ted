// Catalog and combat use the same skill definitions. Stars enhance the existing
// rank-three branch without changing older saves or the native intimacy system.
export const rarePets={
  maya:{egg:9149,name:'蟻后',source:'特殊副本 → 螞蟻地獄。副本王擊破或世界王存活並造成 15,000 傷害，首次達標必得。'},
  phreeoni:{egg:9150,name:'皮里恩',source:'特殊副本 → 螞蟻地獄 → 沙漠討伐。擊敗皮里恩，首次通關必得。'},
  garm:{egg:9151,name:'卡崙寶寶',source:'雪夜祭 → 卡崙。擊敗時基礎掉率 1%，掛許願襪可保證卡崙登場。'}
};
export function hatchBoss(collection,id,game,now=Date.now()){
  if(!game.done||!game.hp||!['maya','phreeoni'].includes(id)||collection.pets[id])return false;
  if((id==='phreeoni')!==!!game.round.desert)return false;
  if(game.damage<(game.round.world?15000:game.round.hp))return false;
  collection.pets[id]={intimacy:250,at:now};
  return true;
}
const families=[
  ['星彈',1,2.6,510,['poring','drops','picky','mastering','willow','angeling','petite','goblin_leader']],
  ['迴旋',3,1.35,310,['lunatic','rocker','spore','poison_spore','poporing','munak','bon_gun','hyegun']],
  ['追獵',2,1.8,400,['savage_babe','baby_desert_wolf','familiar','smokie','dokebi','nine_tail','cat_o_nine_tail']],
  ['幽焰',4,1.1,360,['whisper','sohee','moonlight','dark_snake_lord','alice','aliza','zealotus']],
  ['蟻群突襲',5,1,320,['maya']],['沙暴吞噬',1,3.4,370,['phreeoni']],['冰牙連襲',3,1.65,420,['garm']]
];
export const starCosts=[40,80,120];
export function petSkill(id,branch,stars=0){
  const [name,count,power,radius]=families.find(f=>f[4].includes(id))??families[0];
  const heal=branch==='heal',cd=10-stars*.5;
  const recovery=(4+stars*.5)/100;
  const strength=+(power*(1+.12*stars)).toFixed(2);
  return {name:heal?name+'・守護':name,cd,count,radius,power:strength,recovery,
    text:heal?'每 '+cd+' 秒回復 '+(4+stars*.5)+'% 生命':'每 '+cd+' 秒攻擊 '+radius+' 範圍內最多 '+count+' 個目標，威力 ×'+strength};
}
export function raiseStar(account,id,expected){
  const p=account.companions?.[id],cost=starCosts[expected];
  if(p?.rank!==3||!cost||(p.stars??0)!==expected)throw Error('請確認寵物培養階段及星級。');
  if(!(account.cardDust>=cost))throw Error('卡塵不足。');
  account.cardDust-=cost;p.stars=expected+1;
}
export function sourceOf(pet,name,locations,boss){
  if(rarePets[pet.id])return rarePets[pet.id].source;
  if(pet.from)return name(pet.from)+' 親密度達 910'+(pet.loyaltyOnly?'':'，擊敗'+name(pet.id)+' 5 次')+'，找寵物管理員進化。保留原寵物。';
  if(pet.id==='alice')return '古城騎士團 1 樓 · 4 分 30 秒有 20% 機會現身，擊敗後固定 1% 掉蛋。';
  const rate=boss||pet.id==='dark_snake_lord'?1:.1;
  const place=pet.id==='dark_snake_lord'?'龍之城燈籠祭':locations.join('、');
  return (place?place+' · ':'')+'擊敗'+name(pet.id)+'，基礎掉率 '+rate+'%。';
}

// Batch 56–58 & 65–68: Plaza mounts (13 total), growth, gacha, cosmetics, bonds & race.
export const mounts={
  cloud:{name:'雲朵波利',rarity:'common',sheet:'poring_pet',scale:1.95,lift:30,seatBack:2,bob:2.0,rule:'初次拜訪即可領取'},
  moon:{name:'月光兔',rarity:'rare',sheet:'lunatic_pet',scale:2.35,lift:24,seatBack:3,bob:2.4,rule:'收集 3 種寵物'},
  frost:{name:'霜原巨狼',rarity:'rare',sheet:'wolf',scale:1.48,lift:34,seatBack:7,bob:1.7,tint:0xdcf3ff,rule:'任一寵物升至 3 星'},
  desert_wolf:{name:'沙漠巨狼',rarity:'rare',sheet:'vagabond_wolf',scale:1.45,lift:33,seatBack:7,bob:1.7,gacha:true,weight:30,shards:10,exchange:30,rule:'坐騎扭蛋或 30 坐騎碎片兌換'},
  matyr:{name:'冥界黑犬',rarity:'rare',sheet:'matyr',scale:1.45,lift:27,seatBack:6,bob:1.8,gacha:true,weight:25,shards:10,exchange:30,rule:'坐騎扭蛋或 30 坐騎碎片兌換'},
  nine_tail:{name:'九尾狐',rarity:'epic',sheet:'nine_tail',scale:1.52,lift:31,seatBack:6,bob:1.7,gacha:true,weight:14,shards:25,exchange:60,rule:'坐騎扭蛋或 60 坐騎碎片兌換'},
  angeling:{name:'天使波利',rarity:'epic',sheet:'angeling',scale:1.55,lift:32,seatBack:2,bob:2.3,gacha:true,weight:8,shards:25,exchange:60,rule:'賽季通行證達 2 階、坐騎扭蛋或 60 碎片兌換'},
  deviling:{name:'惡魔波利',rarity:'epic',sheet:'deviling',scale:1.55,lift:27,seatBack:2,bob:2.3,gacha:true,weight:8,shards:25,exchange:60,rule:'收集 10 種寵物、坐騎扭蛋或 60 碎片兌換'},
  sky_drake:{name:'蒼穹飛龍',rarity:'legendary',sheet:'petite_sky',scale:1.58,lift:43,seatBack:5,bob:2.2,gacha:true,weight:6,shards:50,exchange:120,rule:'坐騎扭蛋或 120 坐騎碎片兌換'},
  golden_bug:{name:'黃金盜蟲',rarity:'legendary',sheet:'golden_thief_bug',scale:1.38,lift:28,seatBack:5,bob:1.6,shards:50,exchange:120,rule:'無限塔最高紀錄達 10F 或 120 坐騎碎片兌換'},
  nightmare:{name:'幽冥夢魘',rarity:'legendary',sheet:'nightmare',scale:1.05,lift:52,seatBack:8,bob:2.0,gacha:true,weight:6,shards:50,exchange:120,rule:'坐騎扭蛋或 120 坐騎碎片兌換'},
  jade_dragon:{name:'祥瑞神龍',rarity:'mythic',sheet:'dancing_dragon',scale:1.55,lift:34,seatBack:6,bob:1.9,gacha:true,weight:1.5,shards:100,exchange:200,rule:'坐騎扭蛋或 200 坐騎碎片兌換'},
  eddga:{name:'烈焰虎王',rarity:'mythic',sheet:'eddga',scale:1.08,lift:44,seatBack:7,bob:1.9,gacha:true,weight:1.5,shards:100,exchange:200,rule:'坐騎扭蛋或 200 坐騎碎片兌換'}
};
export const rarityLabels={common:'普通',rare:'稀有',epic:'史詩',legendary:'傳說',mythic:'神話'};
export const MOUNT_MAX_LEVEL=10;
export const MOUNT_MAX_BOND=1000;
export const MOUNT_FEED_COST=15;
export const GACHA_COSTS={1:120,5:550};
export const GACHA_PITY=10;
export const SHARD_DUST_COST=20;
export const SHARD_DUST_GAIN=30;

// Batch 67: Mount collection bonds (gentle utility & exploration perks).
export const mountBonds=[
  {id:'poring_heaven',name:'波利天堂',ids:['cloud','angeling','deviling'],stats:{maxHpPct:.02,pickupRadius:18},desc:'生命 +2% · 拾取範圍 +18'},
  {id:'wild_pack',name:'荒野奔狼',ids:['frost','desert_wolf','matyr'],stats:{speedMult:.03},plazaSpeed:.05,desc:'戰鬥移速 +3% · 廣場移速 +5%'},
  {id:'myth_beasts',name:'幻獸傳說',ids:['nine_tail','sky_drake','jade_dragon'],stats:{discovery:.05},expeditionMult:.15,desc:'尋寶掉率 +5% · 寵物遠征收益 +15%'},
  {id:'royal_steeds',name:'王者座駕',ids:['golden_bug','nightmare','eddga'],stats:{bossEliteMult:.04,expMult:.05},desc:'對王與菁英傷害 +4% · 經驗 +5%'}
];
export function activeMountBonds(account){
  const owned=new Set(account?.stable?.owned??[]);
  const stats={},unlocked=[];
  let plazaSpeed=0,expeditionMult=0;
  for(const b of mountBonds){
    if(b.ids.every(id=>owned.has(id))){
      unlocked.push(b.id);
      for(const [k,v] of Object.entries(b.stats))stats[k]=(stats[k]??0)+v;
      plazaSpeed+=b.plazaSpeed??0;
      expeditionMult+=b.expeditionMult??0;
    }
  }
  return {unlocked,stats,plazaSpeed:+plazaSpeed.toFixed(2),expeditionMult:+expeditionMult.toFixed(2)};
}

// Batch 66: Mount aura rings & plaza movement trails (never tints mount sprites).
export const mountAuras={
  auto:{name:'預設階段光環',rule:'依坐騎靈輝／覺醒階段自動呈現'},
  star:{name:'晨金星環',rule:'收藏 2 隻坐騎解鎖',colors:['rgba(255,224,116,0.45)','rgba(255,248,200,0.82)']},
  frost:{name:'冰晶雪陣',rule:'收藏 4 隻坐騎解鎖',colors:['rgba(130,214,255,0.42)','rgba(218,247,255,0.82)']},
  flame:{name:'赤焰紋章',rule:'任一坐騎達 Lv.5 解鎖',colors:['rgba(255,130,72,0.44)','rgba(255,220,145,0.85)']},
  sakura:{name:'櫻花花環',rule:'收藏 6 隻坐騎解鎖',colors:['rgba(255,168,205,0.44)','rgba(255,228,242,0.85)']},
  shadow:{name:'幽冥紫陣',rule:'任一坐騎達覺醒或收藏 8 隻解鎖',colors:['rgba(176,120,255,0.45)','rgba(228,200,255,0.86)']}
};
export const mountTrails={
  none:{name:'關閉拖尾',rule:'不顯示奔跑粒子'},
  stardust:{name:'星塵微光',rule:'收藏 2 隻坐騎解鎖',color:'#ffe999'},
  snow:{name:'細雪紛飛',rule:'收藏 4 隻坐騎解鎖',color:'#d6f3ff'},
  embers:{name:'赤焰火星',rule:'任一坐騎達 Lv.5 解鎖',color:'#ff9f58'},
  petals:{name:'落櫻繽紛',rule:'收藏 6 隻坐騎解鎖',color:'#ffb7d5'},
  wisp:{name:'幽藍鬼火',rule:'收藏 8 隻坐騎解鎖',color:'#c99dff'}
};
function hasMountLevel(account,lv){
  return Object.values(account?.stable?.growth??{}).some(g=>(g?.level??1)>=lv);
}
function hasMountAwakened(account){
  return Object.values(account?.stable?.growth??{}).some(g=>mountTier(g?.level??1,g?.bond??0)===2);
}
export function eligibleMountCosmetic(account,kind,key){
  const n=account?.stable?.owned?.length??0;
  if(kind==='aura'){
    if(key==='auto')return true;
    if(key==='star')return n>=2;
    if(key==='frost')return n>=4;
    if(key==='flame')return hasMountLevel(account,5);
    if(key==='sakura')return n>=6;
    if(key==='shadow')return n>=8||hasMountAwakened(account);
    return false;
  }
  if(kind==='trail'){
    if(key==='none')return true;
    if(key==='stardust')return n>=2;
    if(key==='snow')return n>=4;
    if(key==='embers')return hasMountLevel(account,5);
    if(key==='petals')return n>=6;
    if(key==='wisp')return n>=8;
    return false;
  }
  return false;
}
export function mountStyle(account){
  const s=account?.stable?.style;
  return {
    aura:s?.aura&&Object.hasOwn(mountAuras,s.aura)?s.aura:'auto',
    trail:s?.trail&&Object.hasOwn(mountTrails,s.trail)?s.trail:'none',
    entrance:s?.entrance!==false
  };
}
export function setMountStyle(account,patch){
  const stable=account.stable??={owned:[],active:null};
  const cur=mountStyle(account);
  const next={...cur};
  if(patch.aura!==undefined){
    if(!Object.hasOwn(mountAuras,patch.aura)||!eligibleMountCosmetic(account,'aura',patch.aura))
      throw Error('尚未解鎖此坐騎光環。');
    next.aura=patch.aura;
  }
  if(patch.trail!==undefined){
    if(!Object.hasOwn(mountTrails,patch.trail)||!eligibleMountCosmetic(account,'trail',patch.trail))
      throw Error('尚未解鎖此奔跑拖尾。');
    next.trail=patch.trail;
  }
  if(patch.entrance!==undefined){
    next.entrance=Boolean(patch.entrance);
  }
  stable.style=next;
  return next;
}

// Batch 68: Prontera Plaza Mount Race (daily challenge + personal best).
export const RACE_CHECKPOINTS=[
  [0,480],[420,480],[560,180],[320,-240],[-320,-240],[-560,180],[-420,480],[0,720]
];
export const RACE_REWARDS={
  gold:{label:'金牌',maxMs:24000,mountShards:20,kafra:180,bond:100},
  silver:{label:'銀牌',maxMs:34000,mountShards:12,kafra:120,bond:80},
  bronze:{label:'銅牌',maxMs:Infinity,mountShards:8,kafra:80,bond:60}
};
export function raceDayKey(now=Date.now()){
  return Math.floor((now+8*3600000)/86400000);
}
export function raceRank(elapsedMs){
  if(elapsedMs<=RACE_REWARDS.gold.maxMs)return 'gold';
  if(elapsedMs<=RACE_REWARDS.silver.maxMs)return 'silver';
  return 'bronze';
}
export function settleMountRace(account,elapsedMs,now=Date.now()){
  const ms=Math.max(1000,Math.round(elapsedMs));
  const stable=account.stable??={owned:[],active:null};
  const prev=stable.race??{bestMs:0,lastDay:0,wins:0};
  const day=raceDayKey(now);
  const rank=raceRank(ms);
  const spec=RACE_REWARDS[rank];
  const isNewRecord=!prev.bestMs||ms<prev.bestMs;
  const firstToday=prev.lastDay!==day;
  stable.race={
    bestMs:isNewRecord?ms:prev.bestMs,
    lastDay:day,
    wins:(prev.wins??0)+1
  };
  let reward=null;
  if(firstToday){
    account.kafra=(account.kafra??0)+spec.kafra;
    const gacha=stable.gacha??={pity:0,shards:0,pulls:0};
    gacha.shards+=spec.mountShards;
    if(stable.active&&stable.owned.includes(stable.active)){
      const g=mountGrowth(account,stable.active);
      const nextBond=Math.min(MOUNT_MAX_BOND,g.bond+spec.bond);
      stable.growth={...stable.growth,[stable.active]:{level:g.level,bond:nextBond}};
    }
    reward={kafra:spec.kafra,mountShards:spec.mountShards,bond:spec.bond};
  }
  return {rank,label:spec.label,ms,bestMs:stable.race.bestMs,isNewRecord,firstToday,reward};
}

export function mountTier(level,bond){
  if(level>=10&&bond>=900)return 2;
  if(level>=5||bond>=500)return 1;
  return 0;
}
export const mountTierNames=['初階','靈輝','覺醒'];
export function mountGrowth(account,key){
  const g=account?.stable?.growth?.[key];
  const level=Math.min(MOUNT_MAX_LEVEL,Math.max(1,g?.level??1));
  const bond=Math.min(MOUNT_MAX_BOND,Math.max(0,g?.bond??0));
  const tier=mountTier(level,bond);
  const bondBonus=bond>=900?.05:bond>=500?.02:0;
  const packBonus=activeMountBonds(account).plazaSpeed;
  const speed=+(1.2+(level-1)*.02+bondBonus+packBonus).toFixed(2);
  const nextCost=level<MOUNT_MAX_LEVEL?{kafra:level*30,dust:level*6}:null;
  return {level,bond,tier,tierName:mountTierNames[tier],speed,nextCost,feedCost:MOUNT_FEED_COST};
}
export function upgradeMount(account,key,expectedLevel){
  const stable=account.stable;
  if(!stable?.owned?.includes(key))throw Error('尚未收藏此坐騎。');
  const cur=mountGrowth(account,key);
  if(cur.level!==expectedLevel)throw Error('坐騎狀態已變動，請重試。');
  if(!cur.nextCost)throw Error('此坐騎已達最高等級。');
  if(!((account.kafra??0)>=cur.nextCost.kafra))throw Error('卡普拉點數不足。');
  if(!((account.cardDust??0)>=cur.nextCost.dust))throw Error('卡塵不足。');
  account.kafra-=cur.nextCost.kafra;
  account.cardDust-=cur.nextCost.dust;
  const nextLevel=cur.level+1;
  const nextBond=Math.min(MOUNT_MAX_BOND,cur.bond+60);
  stable.growth={...stable.growth,[key]:{level:nextLevel,bond:nextBond}};
  const nextTier=mountTier(nextLevel,nextBond);
  return {level:nextLevel,bond:nextBond,tier:nextTier,tierUp:nextTier>cur.tier};
}
export function nurtureMount(account,key){
  const stable=account.stable;
  if(!stable?.owned?.includes(key))throw Error('尚未收藏此坐騎。');
  const cur=mountGrowth(account,key);
  if(cur.bond>=MOUNT_MAX_BOND)throw Error('親密度已達上限。');
  if(!((account.kafra??0)>=MOUNT_FEED_COST))throw Error('卡普拉點數不足。');
  account.kafra-=MOUNT_FEED_COST;
  const nextBond=Math.min(MOUNT_MAX_BOND,cur.bond+120);
  stable.growth={...stable.growth,[key]:{level:cur.level,bond:nextBond}};
  const nextTier=mountTier(cur.level,nextBond);
  return {level:cur.level,bond:nextBond,tier:nextTier,tierUp:nextTier>cur.tier};
}

export function eligibleMount(account,pets,key){
  if(key==='cloud')return true;
  const ids=Object.keys(pets??{});
  if(key==='moon')return ids.length>=3;
  if(key==='frost')return ids.some(id=>account.companions?.[id]?.stars===3);
  if(key==='angeling')return (account.adventure?.pass?.xp??0)>=200;
  if(key==='deviling')return ids.length>=10;
  if(key==='golden_bug')return (account.skyTower?.record??0)>=10;
  return false;
}
export function selectMount(account,pets,key,previous){
  const stable=account.stable??{owned:[],active:null};
  if(stable.active!==previous)throw Error('坐騎已變動，請重開選單。');
  if(key!==null){
    if(!Object.hasOwn(mounts,key))throw Error('無效坐騎。');
    if(!stable.owned.includes(key)){
      if(!eligibleMount(account,pets,key))throw Error('尚未達成收藏條件。');
      stable.owned.push(key);
    }
  }
  stable.active=key;account.stable=stable;
}

const gachaPool=Object.entries(mounts).filter(([,m])=>m.gacha);
const epicPool=gachaPool.filter(([,m])=>['epic','legendary','mythic'].includes(m.rarity));
function pickWeighted(pool,rng){
  const total=pool.reduce((s,[,m])=>s+m.weight,0);
  let r=Math.min(0.999999999,Math.max(0,rng()))*total;
  for(const [id,m] of pool){r-=m.weight;if(r<0)return id}
  return pool.at(-1)[0];
}
export function pullMountGacha(account,count=1,rng=Math.random){
  const cost=GACHA_COSTS[count];
  if(!cost)throw Error('不支援的抽獎次數。');
  if(!((account.kafra??0)>=cost))throw Error('卡普拉點數不足。');
  account.kafra-=cost;
  const stable=account.stable??={owned:[],active:null};
  const gacha=stable.gacha??={pity:0,shards:0,pulls:0};
  const results=[];
  for(let i=0;i<count;i++){
    const guaranteed=gacha.pity>=GACHA_PITY-1;
    let pool=guaranteed?epicPool:gachaPool;
    if(guaranteed){
      const unowned=epicPool.filter(([id])=>!stable.owned.includes(id));
      if(unowned.length)pool=unowned;
    }
    const id=pickWeighted(pool,rng);
    const m=mounts[id];
    const isEpicPlus=['epic','legendary','mythic'].includes(m.rarity);
    gacha.pulls+=1;
    gacha.pity=isEpicPlus?0:gacha.pity+1;
    const duplicate=stable.owned.includes(id);
    if(duplicate)gacha.shards+=m.shards;
    else stable.owned.push(id);
    results.push({id,name:m.name,rarity:m.rarity,duplicate,shards:duplicate?m.shards:0,guaranteed});
  }
  return {results,pity:gacha.pity,shards:gacha.shards,pulls:gacha.pulls};
}
export function exchangeMountShard(account,target){
  const stable=account.stable??={owned:[],active:null};
  const gacha=stable.gacha??={pity:0,shards:0,pulls:0};
  if(target==='dust'){
    if(gacha.shards<SHARD_DUST_COST)throw Error('坐騎碎片不足。');
    gacha.shards-=SHARD_DUST_COST;
    account.cardDust=(account.cardDust??0)+SHARD_DUST_GAIN;
    return {kind:'dust',gain:SHARD_DUST_GAIN,shards:gacha.shards};
  }
  const m=Object.hasOwn(mounts,target)?mounts[target]:null;
  if(!m||!m.exchange)throw Error('無效兌換項目。');
  if(stable.owned.includes(target))throw Error('已收藏此坐騎。');
  if(gacha.shards<m.exchange)throw Error('坐騎碎片不足。');
  gacha.shards-=m.exchange;
  stable.owned.push(target);
  return {kind:'mount',id:target,name:m.name,shards:gacha.shards};
}

export function validStable(s){
  if(s===undefined)return true;
  if(!s||typeof s!=='object'||Array.isArray(s))return false;
  if(!Array.isArray(s.owned)||s.owned.length>Object.keys(mounts).length||
    new Set(s.owned).size!==s.owned.length||!s.owned.every(id=>typeof id==='string'&&Object.hasOwn(mounts,id))||
    !(s.active===null||s.owned.includes(s.active)))return false;
  if(s.claimedGoals!==undefined){
    const goals=s.claimedGoals;
    if(!Array.isArray(goals)||new Set(goals).size!==goals.length||
      !goals.every(n=>n<=s.owned.length&&stableGoals.some(g=>g.count===n)))return false;
  }
  if(s.growth!==undefined){
    if(!s.growth||typeof s.growth!=='object'||Array.isArray(s.growth))return false;
    for(const [id,g] of Object.entries(s.growth)){
      if(!Object.hasOwn(mounts,id)||!g||typeof g!=='object'||Array.isArray(g))return false;
      if(!Number.isSafeInteger(g.level)||g.level<1||g.level>MOUNT_MAX_LEVEL)return false;
      if(!Number.isSafeInteger(g.bond)||g.bond<0||g.bond>MOUNT_MAX_BOND)return false;
    }
  }
  if(s.gacha!==undefined){
    const g=s.gacha;
    if(!g||typeof g!=='object'||Array.isArray(g))return false;
    if(!Number.isSafeInteger(g.pity)||g.pity<0||g.pity>=GACHA_PITY)return false;
    if(!Number.isSafeInteger(g.shards)||g.shards<0)return false;
    if(!Number.isSafeInteger(g.pulls)||g.pulls<0)return false;
  }
  if(s.style!==undefined){
    const st=s.style;
    if(!st||typeof st!=='object'||Array.isArray(st))return false;
    if(st.aura!==undefined&&!Object.hasOwn(mountAuras,st.aura))return false;
    if(st.trail!==undefined&&!Object.hasOwn(mountTrails,st.trail))return false;
    if(st.entrance!==undefined&&typeof st.entrance!=='boolean')return false;
  }
  if(s.race!==undefined){
    const r=s.race;
    if(!r||typeof r!=='object'||Array.isArray(r))return false;
    if(!Number.isSafeInteger(r.bestMs)||r.bestMs<0)return false;
    if(!Number.isSafeInteger(r.lastDay)||r.lastDay<0)return false;
    if(!Number.isSafeInteger(r.wins)||r.wins<0)return false;
  }
  return true;
}

// Batch 59: Pet Expedition (offline real-time dispatch).
export const MAX_EXPEDITIONS=2;
export const expeditionRoutes={
  field:{name:'普隆德拉巡邏',minutes:15,kafra:60,dust:12,shards:0,mountShards:0,intimacy:25,desc:'南門原野短程巡查，穩定帶回卡普拉與卡塵。'},
  ruins:{name:'古城遺跡探索',minutes:60,kafra:180,dust:35,shards:0,mountShards:5,intimacy:60,desc:'深入克雷斯特漢姆外圍，額外帶回坐騎碎片。'},
  abyss:{name:'深淵裂隙採集',minutes:180,kafra:420,dust:90,shards:1,mountShards:12,intimacy:120,desc:'探索星隙礦脈，可取得星核碎片與大量卡塵。'},
  glacier:{name:'極光冰原遠征',minutes:360,kafra:800,dust:160,shards:2,mountShards:25,intimacy:200,desc:'長途遠征冰原秘境，帶回豐厚養成與打造素材。'}
};
export function expeditionBonus(account,petId){
  const p=account?.companions?.[petId];
  const rank=p?.rank??0,stars=p?.stars??0;
  const bondBonus=activeMountBonds(account).expeditionMult;
  return +(1+(rank+stars)*.1+bondBonus).toFixed(2);
}
export function startExpedition(account,pets,routeId,petId,now=Date.now()){
  const route=Object.hasOwn(expeditionRoutes,routeId)?expeditionRoutes[routeId]:null;
  if(!route)throw Error('無效的遠征路線。');
  if(!petId||!pets?.[petId])throw Error('請選擇已擁有的寵物。');
  const state=account.expedition??={slots:[]};
  if(state.slots.length>=MAX_EXPEDITIONS)throw Error('遠征佇列已滿（最多 '+MAX_EXPEDITIONS+' 組）。');
  if(state.slots.some(s=>s.pet===petId))throw Error('此寵物正在遠征中。');
  const entry={route:routeId,pet:petId,startedAt:now,endsAt:now+route.minutes*60000};
  state.slots.push(entry);
  return entry;
}
export function claimExpedition(account,collection,index,now=Date.now()){
  const slots=account.expedition?.slots;
  const entry=slots?.[index];
  if(!entry)throw Error('找不到該遠征紀錄。');
  if(now<entry.endsAt)throw Error('遠征尚未完成。');
  const route=expeditionRoutes[entry.route];
  if(!route)throw Error('無效的遠征路線。');
  const mult=expeditionBonus(account,entry.pet);
  const reward={
    kafra:Math.round(route.kafra*mult),
    dust:Math.round(route.dust*mult),
    shards:route.shards,
    mountShards:route.mountShards,
    intimacy:route.intimacy,
    pet:entry.pet,
    mult
  };
  account.kafra=(account.kafra??0)+reward.kafra;
  account.cardDust=(account.cardDust??0)+reward.dust;
  if(reward.shards>0){
    const adv=account.adventure??={shards:0,capes:[],titles:[],rift:null};
    adv.shards=(adv.shards??0)+reward.shards;
  }
  if(reward.mountShards>0){
    const stable=account.stable??={owned:[],active:null};
    const gacha=stable.gacha??={pity:0,shards:0,pulls:0};
    gacha.shards+=reward.mountShards;
  }
  if(collection?.pets?.[entry.pet]){
    collection.pets[entry.pet].intimacy=Math.min(1000,(collection.pets[entry.pet].intimacy??0)+reward.intimacy);
  }
  slots.splice(index,1);
  return reward;
}
export function cancelExpedition(account,index){
  const slots=account.expedition?.slots;
  if(!slots?.[index])throw Error('找不到該遠征紀錄。');
  slots.splice(index,1);
}
export function validExpedition(exp){
  if(exp===undefined)return true;
  if(!exp||typeof exp!=='object'||Array.isArray(exp)||!Array.isArray(exp.slots)||exp.slots.length>MAX_EXPEDITIONS)return false;
  const seen=new Set();
  for(const s of exp.slots){
    if(!s||typeof s!=='object'||Array.isArray(s))return false;
    if(typeof s.route!=='string'||!Object.hasOwn(expeditionRoutes,s.route))return false;
    if(typeof s.pet!=='string'||!s.pet||seen.has(s.pet))return false;
    seen.add(s.pet);
    if(!Number.isSafeInteger(s.startedAt)||!Number.isSafeInteger(s.endsAt)||s.endsAt<=s.startedAt)return false;
  }
  return true;
}

// Batch 60: Pet Collection Bonds.
export const petBonds=[
  ['波利家族',['poring','drops','poporing','mastering'],'maxHpPct',.04],
  ['草原萌友',['lunatic','picky','savage_babe','rocker'],'speedMult',.04],
  ['森林精靈',['willow','spore','poison_spore','smokie'],'haste',.03],
  ['東方異聞',['munak','bon_gun','sohee','nine_tail'],'critChance',.03],
  ['幽冥宮廷',['whisper','alice','aliza','zealotus'],'damageReduction',.03],
  ['霸主威儀',['maya','phreeoni','garm'],'bossEliteMult',.08]
];
export function activePetBonds(pets){
  const owned=new Set(Array.isArray(pets)?pets:Object.keys(pets??{}));
  const stats={},unlocked=[];
  for(const [name,ids,stat,value] of petBonds){
    const active=ids.every(id=>owned.has(id));
    if(active){
      stats[stat]=(stats[stat]??0)+value;
      unlocked.push(name);
    }
  }
  return {unlocked,stats};
}

// Companion assists use their own cooldowns, independent of career and rank-three skills.
const mountMoves={
  cloud:['甘露',18,0,2.5],moon:['月華',14,0,2],frost:['霜牙',16,2,1.7],
  desert_wolf:['沙刃',15,3,1.2],matyr:['冥火',14,1,2.8],nine_tail:['狐火',18,5,1.15],
  angeling:['天使祝禱',20,0,3.5],deviling:['闇星',17,4,1.35],sky_drake:['蒼雷',18,3,1.85],
  golden_bug:['金甲回春',16,0,2.75],nightmare:['魘襲',18,1,4],jade_dragon:['龍息',20,6,1.25],
  eddga:['虎嘯',19,2,2.5]
};
export function mountAssist(account,id=account?.stable?.active){
  if(!Object.hasOwn(mountMoves,id)||!account?.stable?.owned?.includes(id))return null;
  const [name,cd,count,base]=mountMoves[id];
  const {tier}=mountGrowth(account,id);
  return assist(name,cd,count,base,1+tier*.1);
}
function assist(name,cd,count,base,mult){
  const power=+(base*mult).toFixed(2);
  return {name,cd,count,power,text:'每 '+cd+' 秒'+(count?'攻擊最多 '+count+' 個目標，威力 ×'+power:'回復 '+power+'% 生命')};
}
export function petAssist(id,pet){
  if(!id||pet?.rank!==3||!(pet.stars>=1))return null;
  const skill=petSkill(id,pet.branch);
  const heal=pet.branch==='heal';
  return assist(skill.name+'・星援',20,heal?0:skill.count,heal?2:skill.power,pet.evolved?1.25:1);
}
export const petForms={normal:'原貌',halo:'曙光星冠',wings:'極光羽翼'};
export function evolvePet(account,pets,id){
  const p=account.companions?.[id];
  if(!pets?.[id]||!(pets[id].intimacy>=500)||p?.rank!==3||!(p.stars>=1))
    throw Error('需培養三階、至少一星，親密度達 500。');
  if(p.evolved)throw Error('這隻寵物已經星輝進化。');
  p.evolved=true;p.form='halo';
}
export function setPetForm(account,id,form){
  const p=account.companions?.[id];
  if(!p?.evolved||!Object.hasOwn(petForms,form))throw Error('尚未解鎖此造型。');
  p.form=form;
}
export function validPetForm(p){
  return p.evolved===undefined?p.form===undefined:
    p.evolved===true&&p.rank===3&&p.stars>=1&&typeof p.form==='string'&&Object.hasOwn(petForms,p.form);
}
export const stableGoals=[
  {count:1,name:'初次同行',shards:5,dust:10},
  {count:3,name:'馴獸新星',shards:10,dust:25},
  {count:6,name:'巡遊四方',shards:20,dust:45},
  {count:10,name:'幻獸使者',shards:40,dust:80},
  {count:13,name:'萬騎之主',shards:60,dust:150}
];
export function claimStableGoal(account,count){
  const s=account.stable,goal=stableGoals.find(g=>g.count===count);
  if(!goal||!s||!validStable(s)||s.owned.length<count)throw Error('尚未達成收藏條件。');
  if(s.claimedGoals?.includes(count))throw Error('這個收藏獎勵已領過。');
  const gacha=s.gacha??={pity:0,shards:0,pulls:0};
  gacha.shards+=goal.shards;
  account.cardDust=(account.cardDust??0)+goal.dust;
  (s.claimedGoals??=[]).push(count);
  return goal;
}
