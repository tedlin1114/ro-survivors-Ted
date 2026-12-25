import { CLOCK_TOWER_STAGE } from "./standalone-clock-tower.js";

export const LAB_ID = "biolab_b1";
export const LAB_NAME = "生體研究所 B1";
const subjects = [
  ["ygnizem","劍士","raydric",64,4370,110,42,21,"fire"],
  ["whikebain","盜賊","injustice",64,2480,154,35,17,"poison"],
  ["kavac","弓箭手","skel_archer",65,2690,117,35,19,"wind"],
  ["armaia","商人","high_orc",66,3940,107,41,20,"earth"],
  ["erend","服事","alice",66,3480,116,37,20,"holy"],
  ["rawrel","魔法師","elder",67,2810,103,39,21,"ghost"],
  ["lab_assassin","刺客","wanderer",66,2500000,155,119,1400,"poison"],
  ["lab_wizard","巫師","dark_illusion",66,1800000,103,103,1200,"ghost"],
  ["lab_knight","騎士","doppelganger",67,2850000,112,133,1700,"fire"],
  ["lab_priest","祭司","marionette",67,2200000,105,124,1500,"holy"],
  ["lab_blacksmith","鐵匠","orc_hero",66,4200000,106,119,1400,"earth"],
  ["lab_hunter","獵人","raydric_archer",68,3320000,128,156,4200,"wind"],
];
export const LAB_TRAITS = Object.fromEntries(subjects.map(([id,,,,,,,,element])=>[id,["demihuman",element,"medium"]]));
export const LAB_MOBS = subjects.map(([id,label,sprite,level,hp,speed,damage,exp],i)=>({
  id,name:"闇●"+label,sprite,level,hp,speed,damage,exp,radius:i<6?17:26,
  ...(i>=6?{boss:"mvp",scale:1.45,lootRolls:2,gearRollChance:.4}:{}),
  ...(["kavac","lab_hunter"].includes(id)?{ranged:{range:350,cd:3.8,warn:0,windup:.35,radius:0,fx:"fx_arrow",arrow:550}}:{}),
  ...(id==="rawrel"?{ranged:{range:315,cd:4,warn:1.4,windup:.35,radius:48,fx:"fx_firepillar"}}:{}),
}));
export const LAB_STAGE = {
  ...CLOCK_TOWER_STAGE,map:"lhz_dun01",mobExp:2.85,
  preload:LAB_MOBS.map(m=>m.sprite),
  mobCurve:{...CLOCK_TOWER_STAGE.mobCurve,mult:CLOCK_TOWER_STAGE.mobCurve.mult*1.12},
  waves:CLOCK_TOWER_STAGE.waves.map((wave,i)=>({...wave,pool:[
    ["ygnizem","whikebain","kavac"],["armaia","erend","ygnizem","kavac"],
    ["rawrel","whikebain","armaia","erend"],["kavac","ygnizem","rawrel","whikebain","erend"],
    ["armaia","kavac","rawrel","erend"],
  ][i]})),
  bosses:LAB_MOBS.slice(6).map(({id},i)=>({id,t:180*(1+Math.floor(i/2)),partner:i%2===1})),
};
const gear = [[1166,2108],[1304,2212],[1722,2515],[1416,2288],[2418,2679],[1648,2616]];
export const LAB_GEAR = Object.fromEntries(LAB_MOBS.map((mob,i)=>[mob.id,
  gear[i%6].map((id,j)=>({id,rate:(mob.boss?200:20)/(j+1)}))]));
export function registerLabCards(define,{str,dex,vit,agi,int,luk,crit,haste,armor,regen,damage,reach}){
  const effects = [
    ["armor",str(3)],["garment",agi(3)],["accessory",dex(3)],["shoes",luk(3)],
    ["shield",vit(3)],["headgear",int(3)],["weapon",agi(2),crit(.04)],
    ["headgear",int(2),haste(.05)],["shield",vit(2),armor(2)],
    ["armor",vit(2),regen(2)],["weapon",str(2),damage(.05)],["accessory",dex(2),reach(.08)],
  ];
  effects.forEach(([slot,...bonuses],i)=>define(98001+i,LAB_MOBS[i].id,slot,4,bonuses));
}
