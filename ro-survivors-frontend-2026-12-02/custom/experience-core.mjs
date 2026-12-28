import {skillSet,validSkillSet} from './skill-kit-core.mjs';
import {mounts} from './companions-core.mjs';
import {careers,palette} from './ascension-core.mjs';

// Batch 61: Movement / displacement skills that can be toggled off to prevent
// auto-dashing into enemy crowds or boss hazards.
export const MOVEMENT_SKILLS=new Set([
  'retreat','shadowstep','cart_rush','charge_attack','shield_charge','back_stab'
]);
export function isMovementSkill(id){
  return typeof id==='string'&&MOVEMENT_SKILLS.has(id);
}
export function shouldBlockMovementSkill(game,skillId){
  return game?.allowDash===false&&isMovementSkill(skillId);
}

// Batch 62: Drop wishlist (equipment, cards, pet eggs).
export const WISHLIST_LIMIT=30;
export function normalizeWishlist(w){
  const items=Array.isArray(w?.items)?[...new Set(w.items.map(Number).filter(Number.isSafeInteger))]:[];
  const cards=Array.isArray(w?.cards)?[...new Set(w.cards.map(Number).filter(Number.isSafeInteger))]:[];
  const pets=Array.isArray(w?.pets)?[...new Set(w.pets.filter(p=>typeof p==='string'&&p.length>0))]:[];
  return {items,cards,pets};
}
export function wishlistCount(account){
  const w=normalizeWishlist(account?.wishlist);
  return w.items.length+w.cards.length+w.pets.length;
}
export function toggleWishlist(account,kind,id){
  if(!['items','cards','pets'].includes(kind))throw Error('無效的願望清單分類。');
  const w=normalizeWishlist(account.wishlist);
  const val=kind==='pets'?String(id):Number(id);
  if(kind==='pets'?!val:!Number.isSafeInteger(val)||val<=0)throw Error('無效的目標編號。');
  const list=w[kind],idx=list.indexOf(val);
  let added=false;
  if(idx>=0){
    list.splice(idx,1);
  }else{
    if(w.items.length+w.cards.length+w.pets.length>=WISHLIST_LIMIT)
      throw Error('願望清單已達上限（最多 '+WISHLIST_LIMIT+' 項）。');
    list.push(val);
    added=true;
  }
  account.wishlist=w;
  return {added,count:w.items.length+w.cards.length+w.pets.length};
}
export function matchesWishlist(account,drop,eggToPet){
  const w=account?.wishlist;
  if(!w||!drop)return false;
  const kind=drop.kind;
  const ref=drop.itemId??drop.cardId??drop.petId??drop.ref;
  if(ref==null)return false;
  if(kind==='gear'||kind==='loot'){
    return Array.isArray(w.items)&&w.items.includes(Number(ref));
  }
  if(kind==='card'){
    return Array.isArray(w.cards)&&w.cards.includes(Number(ref));
  }
  if(kind==='egg'||kind==='pet'){
    if(!Array.isArray(w.pets))return false;
    if(typeof ref==='string'&&w.pets.includes(ref))return true;
    const petId=typeof eggToPet==='function'?eggToPet(Number(ref)):eggToPet?.[Number(ref)];
    return !!petId&&w.pets.includes(petId);
  }
  return false;
}
export function validWishlist(w){
  if(w===undefined)return true;
  if(!w||typeof w!=='object'||Array.isArray(w))return false;
  if(!Array.isArray(w.items)||!Array.isArray(w.cards)||!Array.isArray(w.pets))return false;
  if(w.items.length+w.cards.length+w.pets.length>WISHLIST_LIMIT)return false;
  if(new Set(w.items).size!==w.items.length||!w.items.every(n=>Number.isSafeInteger(n)&&n>0))return false;
  if(new Set(w.cards).size!==w.cards.length||!w.cards.every(n=>Number.isSafeInteger(n)&&n>0))return false;
  if(new Set(w.pets).size!==w.pets.length||!w.pets.every(s=>typeof s==='string'&&s.length>0&&s.length<=64))return false;
  return true;
}

// Batch 63: Full character loadout profiles (gear + pet + mount + 3rd job path + aura + dash pref).
export const MAX_PROFILES=4;
export function captureProfile(hero,account,name,allowDash=true){
  if(!hero)throw Error('找不到角色。');
  const label=String(name||'').trim().slice(0,16)||'配置';
  const equipped={};
  for(const [slot,uid] of Object.entries(hero.equipped??{})){
    if(uid)equipped[slot]=uid;
  }
  return {
    name:label,
    ...(hero.job?{skills:skillSet(hero)}:{}),
    equipped,
    pet:hero.pet||null,
    mount:account?.stable?.active??null,
    third:hero.third?{from:hero.third.from,path:hero.third.path}:null,
    aura:hero.aura?{kind:hero.aura.kind,color:hero.aura.color}:null,
    allowDash:allowDash!==false
  };
}
export function saveProfile(hero,index,profile){
  if(!Number.isSafeInteger(index)||index<0||index>=MAX_PROFILES)throw Error('無效的配置欄位。');
  const list=Array.isArray(hero.profiles)?[...hero.profiles]:[];
  while(list.length<=index)list.push(null);
  list[index]=profile;
  hero.profiles=list;
  return list;
}
export function deleteProfile(hero,index){
  if(!Array.isArray(hero.profiles)||!hero.profiles[index])throw Error('此欄位尚未儲存配置。');
  const list=[...hero.profiles];
  list[index]=null;
  while(list.length&&list.at(-1)===null)list.pop();
  if(list.length)hero.profiles=list;else delete hero.profiles;
}
export function applyProfile(hero,account,pets,profile,resolveEquipped){
  if(!hero||!profile)throw Error('配置資料不完整。');
  const warnings=[];
  const equipped=resolveEquipped?resolveEquipped(hero,profile.equipped??{}):{...(profile.equipped??{})};
  let nextPet=hero.pet||null;
  if(profile.pet){
    if(pets?.[profile.pet])nextPet=profile.pet;
    else warnings.push('未持有配置的寵物，已保留原本同行寵物');
  }else{
    nextPet=null;
  }
  let nextMount=account?.stable?.active??null,mountChanged=false;
  if(profile.mount===null){
    if(nextMount!==null){nextMount=null;mountChanged=true}
  }else if(profile.mount&&Object.hasOwn(mounts,profile.mount)){
    if(account?.stable?.owned?.includes(profile.mount)){
      if(nextMount!==profile.mount){nextMount=profile.mount;mountChanged=true}
    }else{
      warnings.push('尚未收藏坐騎「'+mounts[profile.mount].name+'」');
    }
  }
  let nextThird=hero.third;
  if(profile.third){
    if(hero.level>=60&&profile.third.from===hero.advancedJob&&Object.hasOwn(careers,profile.third.from)&&['strike','ward'].includes(profile.third.path)){
      nextThird={from:profile.third.from,path:profile.third.path};
    }else{
      warnings.push('三轉路線與目前職業條件不符，未變更');
    }
  }
  let nextAura=hero.aura;
  if(profile.aura&&['none','wings','halo','both'].includes(profile.aura.kind)&&palette.includes(profile.aura.color)){
    nextAura={kind:profile.aura.kind,color:profile.aura.color};
  }
  return {
    equipped,
    pet:nextPet,
    mount:nextMount,
    mountChanged,
    third:nextThird,
    aura:nextAura,
    skills:profile.skills,
    allowDash:profile.allowDash!==false,
    warnings
  };
}
export function validProfiles(profiles){
  if(profiles===undefined)return true;
  if(!Array.isArray(profiles)||profiles.length>MAX_PROFILES)return false;
  for(const p of profiles){
    if(p===null)continue;
    if(!p||typeof p!=='object'||Array.isArray(p))return false;
    if(typeof p.name!=='string'||!p.name||p.name.length>24)return false;
    if(!p.equipped||typeof p.equipped!=='object'||Array.isArray(p.equipped))return false;
    if(Object.values(p.equipped).some(v=>v!=null&&typeof v!=='string'))return false;
    if(p.pet!==null&&p.pet!==undefined&&typeof p.pet!=='string')return false;
    if(p.mount!==null&&p.mount!==undefined&&!Object.hasOwn(mounts,p.mount))return false;
    if(p.third!==null&&p.third!==undefined&&(!Object.hasOwn(careers,p.third.from)||!['strike','ward'].includes(p.third.path)))return false;
    if(p.aura!==null&&p.aura!==undefined&&(!['none','wings','halo','both'].includes(p.aura.kind)||!palette.includes(p.aura.color)))return false;
    if(p.skills!==undefined&&!validSkillSet(p.skills))return false;
    if(p.allowDash!==undefined&&typeof p.allowDash!=='boolean')return false;
  }
  return true;
}

// Batch 64: Plaza NPC navigation categories.
export const PLAZA_NPC_GROUPS=[
  {label:'冒險與活動',ids:['captain','activity-guide','event','tower','festival']},
  {label:'裝備與養成',ids:['smith','jeweler','armory','vendor','presets']},
  {label:'寵物與生活',ids:['petkeeper','stable','chronicle','stylist','postman','librarian']}
];
export function groupPlazaNpcs(npcs){
  const byId=new Map((npcs??[]).map(n=>[n.id,n]));
  const used=new Set();
  const groups=[];
  for(const g of PLAZA_NPC_GROUPS){
    const items=[];
    for(const id of g.ids){
      const npc=byId.get(id);
      if(npc){items.push(npc);used.add(id)}
    }
    if(items.length)groups.push({label:g.label,npcs:items});
  }
  const rest=(npcs??[]).filter(n=>!used.has(n.id));
  if(rest.length)groups.push({label:'其他 NPC',npcs:rest});
  return groups;
}
