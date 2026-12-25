import { PRISON_STAGE } from "./standalone-glast-heim.js";

export const ABYSS_ID = "abyss_03";
export const ABYSS_NAME = "深淵湖地下洞穴";
export const FLOORS = [
  {map:"abyss_lake",title:"湖岸淺灘",boss:"acidus",pool:["green_ferus","yellow_novus","dragon_egg"]},
  {map:"abyss_lake_2",title:"赤晶洞窟",boss:"hydrolancer",pool:["red_ferus","novus","green_ferus","dragon_egg"]},
  {map:"abyss_lake_3",title:"龍王巢穴",boss:"detardeurus",pool:["gray_acidus","red_ferus","novus","dragon_egg"]},
];
const rows = [
  ["acidus","俄希托斯","dancing_dragon","holy",77,3400000,115,134,1800],
  ["gray_acidus","灰俄希托斯","dragon_tail","wind",78,4900,128,46,23],
  ["red_ferus","紅貝勒斯","side_winder","fire",77,5100,120,48,22],
  ["green_ferus","綠貝勒斯","petite","earth",76,4700,113,45,21],
  ["yellow_novus","黃諾博斯","dragon_fly","neutral",76,2900,148,39,19],
  ["novus","諾博斯","petite_sky","neutral",77,3500,136,41,21],
  ["hydrolancer","三頭龍","hydra","shadow",79,4700000,105,151,2500],
  ["dragon_egg","龍蛋","peco_egg","neutral",76,7800,0,0,28],
  ["detardeurus","迪塔勒泰晤勒斯","dark_snake_lord","shadow",80,8700000,123,172,5300],
];
export const DRAGONS = rows.map(([id,name,sprite,element,level,hp,speed,damage,exp])=>{
  const floor=FLOORS.findIndex(f=>f.boss===id);
  return {id,name,sprite,level,hp,speed,damage,exp,radius:floor<0?17:36,
    ...(floor<0?{}:{boss:floor===2?"mvp":"mini",scale:2,lootRolls:floor===2?4:2})};
});
export const DRAGON_TRAITS = Object.fromEntries(rows.map(([id,,,element],i)=>[id,["dragon",element,[4,5,7].includes(i)?"small":"large"]]));
const equipment=[[1477,2114],[2507,2614],[1166,2108],[2418,2679],[2515,2678],[2353,2614],[1189,1722],[2286,5089],[1477,1189,2114,2615]];
export const ABYSS_GEAR=Object.fromEntries(DRAGONS.map((m,i)=>[m.id,equipment[i].map((id,j)=>({id,rate:m.boss?250-50*j:20-10*j}))]));
export const ABYSS_STAGE={
  ...PRISON_STAGE,map:FLOORS[0].map,start:[140,140],mvpAt:null,bgm:"geffen_dungeon",
  preload:DRAGONS.map(m=>m.sprite),runLength:1456,mvpTime:300,
  waves:FLOORS.map(({pool},i)=>({pool,from:i*180,to:(i+1)*180,perSecond:3.25+i*1.5,maxAlive:130+i*45})),
  bosses:FLOORS.map(({boss},i)=>({id:boss,t:180*(i+1)})),
};
export function newAbyssRun(){
  return {...ABYSS_STAGE,bosses:ABYSS_STAGE.bosses.map(b=>({...b})),floor:0,started:0};
}
export function beginFloor(game,index){
  const s=game.script, floor=FLOORS[index];
  s.floor=index;s.started=game.time;s.map=floor.map;
  s.bosses[index].t=game.time+180;
  game.mixPool=floor.pool;
  game.bossArena=false;game.mvpUntil=-1;game.abyssExit=null;
  game.events.onAnnounce("深淵湖 "+(index+1)+"F · "+floor.title+" · 3 分鐘後迎戰頭目");
}
export function updateAbyss(game,changeMap){
  const s=game.script,i=s.floor;
  if(game.abyssLoading||game.closeAt>=0)return false;
  if(game.nextBoss===i)return true;
  if(!game.bossArena){game.clearMobs();game.mvpUntil=game.time+300;}
  const boss=game.bosses.find(b=>!b.dead&&!b.removed);
  if(boss){updateDragonShield(game,boss);return false;}
  if(game.abyssExit==null){
    game.vacuum();game.abyssExit=game.time+8;
    game.mvpUntil=-1;
    if(i<2)game.events.onAnnounce("頭目已擊敗 · 8 秒後前往地下 "+(i+2)+" 樓");
  }
  if(i<2 && game.time>=game.abyssExit){
    game.abyssLoading=true;
    changeMap(game,i+1);
  }
  return false;
}
export function registerDragonCards(define,{hp,flat,vit,regen,haste,extra}){
  const pct=(key,label,n)=>extra(key,v=>label+Math.round(v*100)+"%")(n);
  const effects=[
    ["shoes",hp(.08)],["headgear",haste(.03)],["weapon",pct("dragonFire","火柱攻擊、隕石術傷害 +",.08)],
    ["shoes",vit(1),hp(.05)],["armor",flat(60),regen(1)],["armor",pct("dragonBlind","受物理攻擊時致盲 3 秒機率 ",.05)],
    ["accessory",pct("dragonNull","魔法抵銷率 ",.08)],["accessory",pct("dragonExp","龍族經驗 +",.1)],
    ["armor",pct("dragonWard","魔法減傷 ",.1),pct("dragonImmune","魔法免疫 2 秒機率 ",.05)],
  ];
  effects.forEach(([slot,...bonuses],i)=>define(4378+i,DRAGONS[i].id,slot,4,bonuses));
}
export function dragonBlock(game,magic,rng){
  if(!magic)return false;
  const ext=game.stats.ext;
  if(game.dragonUntil>game.time)return true;
  if(ext.dragonImmune&&rng()<ext.dragonImmune){game.dragonUntil=game.time+2;return true;}
  return !!ext.dragonNull&&rng()<ext.dragonNull;
}

export function updateDragonShield(game,boss){
  if(!boss||boss.dead)return;
  boss.shieldAt??=game.time+25;
  if(game.time>=boss.shieldAt){
    boss.shieldAt=game.time+45;
    boss.abyssShield=Math.ceil(boss.maxHp*.04);
    boss.shieldEnd=game.time+10;
    game.events.onAnnounce("龍鱗護盾 · 10 秒內擊破可暈眩頭目 5 秒");
  }else if(boss.abyssShield>0&&game.time>=boss.shieldEnd){
    boss.abyssShield=0;
    game.events.onAnnounce("護盾未破 · 龍之重擊");
    game.hurtPlayer(boss.damage*2,boss);
  }
}
export function absorbDragonHit(game,boss,amount){
  const absorbed=Math.min(amount,boss.abyssShield);
  boss.abyssShield-=absorbed;
  if(boss.abyssShield===0){
    boss.stunUntil=Math.max(boss.stunUntil||0,game.time+5);
    boss.busyUntil=Math.max(boss.busyUntil||0,game.time+5);
    game.events.onAnnounce("破盾成功 · 頭目暈眩 5 秒");
  }
  return amount-absorbed;
}

// Ratios relative to the current solo balance. Standard is the old baseline.
export const abyssModes=[
 {name:'簡單',mob:5/8.2,boss:8/13.4,attack:.8,drop:1},
 {name:'標準',mob:1,boss:1,attack:1,drop:2},
 {name:'困難',mob:11.6/8.2,boss:18.8/13.4,attack:1.28,drop:3},
 {name:'噩夢',mob:16.5/8.2,boss:26.7/13.4,attack:1.68,drop:5}
];
export function abyssProfile(index){
 const mode=abyssModes[index]??abyssModes[1];
 return {...mode,nightmare:mode===abyssModes[3],
  bossHp:Object.fromEntries(DRAGONS.filter(m=>m.boss).map(m=>[m.id,m.hp*mode.boss/mode.mob]))};
}
