import {PRISON_STAGE} from './standalone-glast-heim.js';
export const ISLAND='tur_dun01',ISLAND_NAME='烏龜島';
const rows=[
 ['island_rabbit','彈簧兔','spring_rabbit',5900,134,'earth',[1722,2515]],
 ['island_tail','刺尾蜻蜓','dragon_tail',6200,145,'wind',[13104,2616]],
 ['island_eye','單眼蟲','island_eye',6900,114,'wind',[1648,2212]],
 ['permeter','果樹龜','permeter',7600,104,'neutral',[1304,2288]],
 ['solider','岩石龜','solider',9000,89,'earth',[1416,2108]],
 ['heater','火焰龜','heater',8200,116,'fire',[1166,2679]],
 ['freezer','水靈龜','freezer',4400000,120,'water',[1648,1722,13104]],
 ['assaulter','風靈龜','assaulter',5200000,152,'wind',[1304,1416,2515]],
 ['turtle_general','烏龜將軍','turtle_general',10800000,134,'earth',[1166,13104,1648,1722]]
];
export const islandMobs=rows.map(([id,name,sprite,hp,speed,element],i)=>({
 id,name,sprite,hp,speed,element,level:Math.min(90,84+i),race:i===1||i===2?'insect':'brute',
 size:i>=6?'large':'medium',radius:i>=6?34:18,damage:[51,53,56,58,60,63,148,166,196][i],
 exp:i<6?28+i:2100+(i-6)*1700,...(i>=6?{boss:i===8?'mvp':'mini',scale:i===8?1.85:1.45,lootRolls:i===8?2:1}:{})
}));
export const islandTraits=Object.fromEntries(islandMobs.map(m=>[m.id,[m.race,m.element,m.size]]));
export const islandGear=Object.fromEntries(rows.map(([id,,,,,,gear],i)=>[id,gear.map((id,j)=>({id,rate:i>=6?240-40*j:30-15*j}))]));
export const islandStage={...PRISON_STAGE,map:ISLAND,bgm:'byalan',mood:'sea',start:[140,224],mvpAt:null,
 preload:islandMobs.map(m=>m.sprite),bosses:islandMobs.slice(6).map(({id},i)=>({id,t:(i+1)*180})),
 waves:PRISON_STAGE.waves.map((wave,i)=>({...wave,pool:[[0,1,2],[0,1,2,3],[2,3,4,1],[3,4,5,2],[0,1,2,3,4,5]][i].map(j=>rows[j][0])}))};
export function islandCards(define,{flat,armor,str,int,vit,crit,extra}){
 define(4305,'turtle_general','weapon',4,[extra('sphinxPhysical',v=>'物理傷害 +'+Math.round(v*100)+'%')(.12)]);
 define(4246,'assaulter','weapon',4,[str(2),crit(.06)]);
 define(4319,'freezer','shoes',4,[flat(100)]);
 define(4331,'heater','accessory',4,[crit(.04)]);
 define(4220,'solider','armor',4,[armor(3),vit(1)]);
 define(4311,'permeter','headgear',4,[armor(2)]);
 define(4315,'island_eye','armor',4,[int(2),flat(40)]);
}
export function shellPath(boss,target){
 const start=Math.atan2(target.y-boss.y,target.x-boss.x);
 return [0,1,2].map(i=>start+i*2*Math.PI/3);
}
