import { PRISON_STAGE } from "./standalone-glast-heim.js";

export const SPHINX_ID = "in_sphinx5";
export const SPHINX_NAME = "人面獅身像 地下 5 樓";
export const SPHINX_MONSTERS = [
  ["zerom","傑洛米","skel_archer",76,4700,100,45,23,17,"demihuman","fire","medium"],
  ["requiem","諾可伊","injustice",77,5100,117,48,24,18,"demihuman","shadow","medium"],
  ["pasana","帕莎納","raydric",78,5900,116,52,26,19,"demihuman","fire","medium"],
  ["marduk","馬爾杜克","elder",79,4900,98,54,27,18,"demihuman","fire","large"],
  ["minorous","米洛斯","high_orc",80,3400000,117,138,1700,31,"brute","fire","large","mini"],
  ["anubis","安畢斯","abysmal_knight",82,4200000,125,154,2100,33,"demihuman","undead","large","mini"],
  ["pharaoh","法老王","osiris",84,8500000,130,184,5400,37,"demihuman","shadow","large","mvp"],
].map(([id,name,sprite,level,hp,speed,damage,exp,radius,race,element,size,boss])=>({
  id,name,sprite,level,hp,speed,damage,exp,radius,race,element,size,
  ...(boss ? {boss,scale:1.6,lootRolls:boss==="mvp"?2:1} : {}),
}));
export const SPHINX_TRAITS = Object.fromEntries(SPHINX_MONSTERS.map(m=>[m.id,[m.race,m.element,m.size]]));
export const SPHINX_STAGE = {
  ...PRISON_STAGE, map:SPHINX_ID, preload:SPHINX_MONSTERS.map(m=>m.sprite), start:[102,163], mvpAt:[102,40],
  waves: PRISON_STAGE.waves.map((wave,i)=>({...wave,pool:[
    ["zerom","requiem"],["zerom","requiem","pasana"],
    ["requiem","pasana","marduk"],["zerom","pasana","marduk","requiem"],
    ["pasana","marduk","requiem","pasana"],
  ][i]})),
  bosses:[{t:180,id:"minorous"},{t:360,id:"anubis"},{t:540,id:"pharaoh"}],
};
export const SPHINX_GEAR = Object.fromEntries(SPHINX_MONSTERS.map((m,i)=>
  [m.id,[[1416,2288],[1304,2212],[1135,5113],[2418,2679],[1166,2108,1722],[1477,1189,2114],[1964,1138,1416,2263]][i]
    .map((id,j)=>({id,rate:m.boss?250-50*j:30-15*j}))]));
export function registerSphinxCards(define,{dex,str,vit,armor,reduction,haste,extra}){
  const percent=(key,label)=>extra(key,x=>label+Math.round(100*x)+"%");
  define(4064,"zerom","accessory",4,[dex(3)]);
  define(4104,"requiem","weapon",4,[percent("sphinxPhysical","物理傷害 +")(.06)]);
  define(4099,"pasana","armor",4,[armor(1),percent("sphinxFire","受到火屬性傷害 -")(.2)]);
  define(4112,"marduk","headgear",4,[vit(1),reduction(.03)]);
  define(4126,"minorous","weapon",4,[str(1),percent("sphinxLarge","對大型魔物物理傷害 +")(.15)]);
  define(4138,"anubis","shield",4,[percent("sphinxGuard","受到物理傷害 -")(.1)]);
  define(4148,"pharaoh","headgear",4,[dex(3),haste(.06)]);
}
export function sphinxAttack(ext,physical,large){
  return physical ? 1+(ext.sphinxPhysical||0)+(large?ext.sphinxLarge||0:0) : 1;
}
export function sphinxDefense(ext,magic,fire){
  return (magic?1:Math.max(0,1-(ext.sphinxGuard||0)))*(fire?Math.max(0,1-(ext.sphinxFire||0)):1);
}
export function solarRays(angle){
  return [0,1].map(i=>Array.from({length:8},(_,j)=>angle+(2*j+i)*Math.PI/8));
}
