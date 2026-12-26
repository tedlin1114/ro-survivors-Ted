export function roundAt(time=Date.now()){
 const slot=Math.floor(time/1800000),world=slot%2===1;
 return {slot,world,title:world?'世界王':'副本王',hp:world?180000:18000,end:(slot+1)*1800000};
}
export function start(round,power){
 return {round,power:Math.min(160,Math.max(100,Math.floor(power))),lane:1,hp:4,ticks:0,damage:0,combo:0};
}
export function target(g){
 const wave=Math.floor(g.ticks/20);
 return [1,0,2,1,2,0,1,0,2,0,1,2,1,0,2][wave%15];
}
export function freeWalk(g){
 g.pos={x:50,y:65};g.dest={...g.pos};g.zone={...g.pos};
}
export function moveTo(g,x,y){
 if(!g.pos||!Number.isFinite(x+y))return;
 g.dest={x:Math.max(6,Math.min(94,x)),y:Math.max(10,Math.min(90,y))};
}
export function step(g){
 if(g.done)return;
 let hit=g.lane===target(g);
 if(g.pos){
  const dx=g.dest.x-g.pos.x,dy=g.dest.y-g.pos.y;
  const scale=Math.min(1,4/Math.max(.01,Math.hypot(dx,dy)));
  g.pos.x+=dx*scale;g.pos.y+=dy*scale;
  hit=Math.hypot(g.zone.x-g.pos.x,g.zone.y-g.pos.y)<=19;
 }
 if(++g.ticks%(g.round.desert?16:20)===0){
   if(g.pos)g.zone={...g.pos};
   if(hit){g.hp--;g.combo=0}
   else g.combo=Math.min(5,g.combo+1);
 }
 if(g.hp&&g.ticks%2===0)g.damage+=Math.floor(g.power*(1+g.combo*.1));
 g.done=!g.hp||g.ticks>=300||g.damage>=g.round.hp;
 g.damage=Math.min(g.damage,g.round.hp);
}
export function settle(account,g,hero){
 if(!g.done||!g.damage)return false;
 const key=g.round.world?'world':'solo',book=account.maya??={},old=book[key];
 if(old?.slot>g.round.slot)return false;
 const row=old?.slot===g.round.slot?old:{slot:g.round.slot,best:[]};
 book[key]=row;
 const entry=row.best.find(x=>x.id===hero.id);
 if(!entry)row.best.push({id:hero.id,name:hero.name,damage:g.damage});
 else entry.damage=Math.max(entry.damage,g.damage);
 row.best.sort((a,b)=>b.damage-a.damage);
 if(row.claimed||!g.hp||g.damage<(g.round.world?15000:g.round.hp))return false;
 row.claimed=true;
 account.materials[25761]=(account.materials[25761]||0)+(g.round.world?2:1);
 return true;
}
