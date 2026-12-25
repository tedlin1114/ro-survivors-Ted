import { KNIGHTS_STAGE } from "./standalone-glast-heim.js";
export const WINTER="ted_winter";
export const WINTER_NAME="薑餅城雪夜祭";
const cast=[
 ["雪糖波利","poring"],["棉花糖兔","lunatic"],["霜狼","wolf"],["薑餅守衛","goblin"],
 ["雪兔王","eclipse"],["糖霜樂師","vocal"],["冬夜幽靈","ghostring"],["雪球隊長","orc_hero"],
 ["星夜魔使","deviling"],["冰暴騎士","doppelganger"],["卡崙","vagabond_wolf"],
];
export const SNOW_MOBS=cast.map(([name,sprite],i)=>({
 id:"snow_"+i,name,sprite,level:68+Math.floor(i*.4),radius:i<4?16:32,
 hp:i<4?2800+i*420:[740000,950000,1200000,1500000,1900000,4500000,5200000][i-4],
 speed:i===2?149:100+i*3,damage:i<4?34+i*2:80+i*7,exp:i<4?18+i:850+i*130,
 ...(i<4?{}:{boss:i<9?"mini":"mvp",scale:1.65,lootRolls:2}),
}));
export const SNOW_TRAITS=Object.fromEntries(SNOW_MOBS.map((m,i)=>[m.id,[i===0?"plant":i===3?"demihuman":"brute","water",i<4?"small":"large"]]));
export const SNOW_GEAR=Object.fromEntries(SNOW_MOBS.map((m,i)=>[m.id,[{id:[2507,2418,2614,2515,1166,2108,1722,1477,1189,2114,2615][i],rate:m.boss?250:20}]]));
export const WINTER_STAGE={...KNIGHTS_STAGE,map:"ted_snow",bgm:"field",start:[136,164],mvpAt:null,rareMob:null,
 preload:SNOW_MOBS.map(m=>m.sprite),waves:KNIGHTS_STAGE.waves.map((w,i)=>({...w,pool:SNOW_MOBS.slice(0,Math.min(i+2,4)).map(m=>m.id)})),
 bosses:SNOW_MOBS.slice(4).map((m,i)=>({id:m.id,t:[90,180,270,360,450,540,570][i]}))};
export function winterRun(rare){
 return {...WINTER_STAGE,bosses:WINTER_STAGE.bosses.slice(0,rare?7:6)};
}
export function registerSnowCards(define,{hp,vit,agi,armor,dex,regen,haste,crit,int,str,damage}){
 const effects=[["armor",hp(.04)],["shoes",agi(3)],["weapon",crit(.04)],["shield",armor(2)],["accessory",dex(3)],
 ["garment",regen(2)],["headgear",int(3)],["armor",str(3)],["shoes",vit(3)],["headgear",haste(.05)],["weapon",damage(.06)]];
 effects.forEach(([slot,bonus],i)=>define(98101+i,"snow_"+i,slot,4,[bonus]));
}
export const hats=[2206,2207,2209,2211,2213,2214,2220,2226,2234,2235,2244,2245,2246,2247,2248,2250,2251,2252,2254,2255,2256,2257,2264,2274,2275,2277,2282,2285];
export function giftCount(kills){
 return SNOW_MOBS.slice(4).reduce((sum,m)=>sum+(kills.get(m.id)>0?1:0),0);
}
export function openGift(state,random=Math.random){
 if(!(state.gifts>=1))return;
 const pool=hats.filter(id=>!state.owned.includes(id));
 if(!pool.length)return;
 const id=pool[Math.floor(random()*pool.length)];
 state.owned.push(id);state.gifts--;return id;
}
