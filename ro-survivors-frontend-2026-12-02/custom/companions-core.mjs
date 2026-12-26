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
export const mounts={
  cloud:{name:'雲朵波利',sheet:'poring_pet',scale:2.1,lift:48,rule:'初次拜訪即可領取'},
  moon:{name:'月光兔',sheet:'lunatic_pet',scale:2.65,lift:35,rule:'收集 3 種寵物'},
  frost:{name:'霜原巨狼',sheet:'wolf',scale:1.55,lift:56,rule:'任一寵物升至 3 星'}
};
export function eligibleMount(account,pets,key){
  if(key==='cloud')return true;
  const ids=Object.keys(pets);
  return key==='moon'?ids.length>=3:key==='frost'&&ids.some(id=>account.companions?.[id]?.stars===3);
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
export function validStable(s){
  return s===undefined||!!s&&Array.isArray(s.owned)&&s.owned.length<=Object.keys(mounts).length&&
    new Set(s.owned).size===s.owned.length&&s.owned.every(id=>typeof id==='string'&&Object.hasOwn(mounts,id))&&
    (s.active===null||s.owned.includes(s.active));
}
