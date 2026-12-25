// Coordinates are in a 900 x 360 playfield. The two paths share a camp.
export const lanes=[105,255], columns=[135,255,375,495,615,735];
export const roles={
 swordsman:['劍士','盾衛',12,3,90,22,1,550],
 mage:['法師','範圍',18,0,245,32,1.55,160],
 archer:['弓箭手','遠射',14,0,310,19,.75,180],
 acolyte:['服事','治療',12,0,208,36,1,220],
 thief:['盜賊','速攻',10,1,95,16,.45,290],
 merchant:['商人','補給',11,2,90,20,1,380],
 taekwon:['跆拳','震擊',13,2,100,24,.85,360],
 ninja:['忍者','緩速',14,0,205,19,.8,190],
 gunslinger:['神槍手','連射',16,0,238,14,.42,160]
};
export function defender(c,gs=0){
 const job=roles[c.job]?c.job:'swordsman';
 const [title,role,cost,block,range,power,interval,hp]=roles[job];
 const sum=o=>Object.values(o||{}).reduce((v,x)=>v+Math.max(0,Number(x)||0),0);
 const gear=(c.inventory||[]).filter(i=>Object.values(c.equipped||{}).includes(i.uid));
 const bonus=Math.min(.85,(c.level||1)*.002+sum(c.stats)*.0006+sum(c.talents)*.002+
   gs*.00032+gear.reduce((s,i)=>s+(i.refine||0)*.002+(i.cards||[]).filter(Boolean).length*.01,0));
 const scale=c.hire?1:1+bonus;
 return {id:c.id,name:c.name,job,title,role,cost,block,range,interval,hp:Math.round(hp*scale),power:Math.round(power*scale),hire:!!c.hire};
}
export function roster(chars){
 const jobs=new Set(chars.map(c=>c.job));
 return [...chars,...Object.keys(roles).filter(job=>!jobs.has(job)).map(job=>defender({id:'hire:'+job,name:roles[job][0]+'傭兵',job,hire:true}))];
}
export function dayKey(now=Date.now()){return new Date(now+28800000).toISOString().slice(0,10)}
export function award(account,day=dayKey()){
 if(account.campDay>=day)return false;
 account.campDay=day;
 account.materials[25761]=(account.materials[25761]||0)+1;
 return true;
}
export function createCamp(team){
 return {team:team.slice(0,8),time:0,hp:15,energy:46,kills:0,units:[],enemies:[],shots:[],next:2,serial:0,chief:0,skill:0,ended:false,stars:0,cooldown:{}};
}
export function deploy(g,id,lane,col){
 const c=g.team.find(t=>t.id===id);
 if(g.ended||!c||g.energy<c.cost||g.units.some(u=>u.id===id||u.lane===lane&&u.col===col)||g.cooldown[id]>g.time||lanes[lane]==null||columns[col]==null)return false;
 g.energy-=c.cost;g.units.push({...c,lane,col,x:columns[col],y:lanes[lane],level:1,max:c.hp,cd:0});return true;
}
export function promote(g,u){
 if(g.ended||!g.units.includes(u)||u.level>=3||g.energy<10*u.level)return false;
 g.energy-=10*u.level;u.level++;u.power=Math.round(u.power*1.48);u.max=Math.round(u.max*1.35);u.hp=u.max;return true;
}
export function retreat(g,u){
 if(!g.units.includes(u)||g.ended)return;
 g.energy+=Math.floor(u.cost/2);g.units=g.units.filter(a=>a!==u);g.cooldown[u.id]=g.time+4;
}
export function volley(g){
 if(g.ended||g.skill>g.time||!g.enemies.length)return;
 g.skill=g.time+40;
 for(const e of g.enemies){e.hp-=80+g.time*.42;e.slow=g.time+3;shot(g,{x:e.x-40,y:0},e,'#ffdc6a')}
}
function shot(g,a,b,color){g.shots.push({x:a.x,y:a.y-24,x2:b.x,y2:b.y-17,color,end:g.time+.16})}
function spawn(g,lane,kind){
 const boss=kind>=3;
 const hp=Math.round((64+g.time*.65)*[1,.7,1.8,5,11][kind]);
 g.enemies.push({lane,kind,x:0,y:lanes[lane],hp,max:hp,speed:[31,53,21,25,22][kind],power:boss?48:12+g.time*.065,cd:0,slow:0});
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function step(g,dt){
 if(g.ended)return;
 g.time+=dt;g.energy=Math.min(99,g.energy+dt*(.61+(g.units.some(u=>u.job==='merchant')?.23:0)));
 g.shots=g.shots.filter(s=>s.end>g.time);
 if(g.time>=g.next&&g.time<286){
   const i=g.serial++;spawn(g,i%2,i%7===6?2:i%4===1?1:0);
   g.next+=Math.max(1.15,3.6-g.time*.009);
 }
 if(g.chief<5&&g.time>=[48,108,168,228,268][g.chief]){
   spawn(g,g.chief%2,g.chief===4?4:3);g.chief++;
 }
 for(const u of g.units){u.busy=0;u.cd-=dt}
 g.enemies.sort((a,b)=>b.x-a.x);
 for(const e of g.enemies){
   if(e.hp<=0)continue;
   const tank=g.units.find(u=>u.hp>0&&u.lane===e.lane&&u.busy<u.block&&Math.abs(e.x-u.x+35)<9);
   if(tank){
     tank.busy++;e.cd-=dt;
     if(e.cd<=0){tank.hp-=e.power;e.cd=1;shot(g,e,tank,'#fa6248')}
   }else e.x+=e.speed*dt*(e.slow>g.time?.45:1);
   if(e.x>=842){g.hp=Math.max(0,g.hp-(e.kind===4?6:e.kind===3?3:1));e.escaped=true}
 }
 for(const u of g.units){
   if(u.hp<=0){g.cooldown[u.id]=g.time+12;continue}
   if(u.cd>0)continue;
   const heal=u.job==='acolyte';
   const target=heal?g.units.filter(a=>a.hp>0&&a.hp<a.max&&dist(a,u)<=u.range).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0]:
     g.enemies.find(e=>e.hp>0&&!e.escaped&&dist(e,u)<=u.range);
   if(!target)continue;
   u.cd=u.interval;
   if(heal)target.hp=Math.min(target.max,target.hp+u.power);
   else{
     target.hp-=u.power;
     if(u.job==='ninja'||u.job==='taekwon')target.slow=g.time+1.4;
     if(u.job==='mage')for(const e of g.enemies)if(e!==target&&dist(e,target)<90)e.hp-=u.power*.75;
   }
   shot(g,u,target,heal?'#60ffbe':u.job==='mage'?'#c09aff':'#ffed98');
 }
 g.units=g.units.filter(u=>u.hp>0);
 for(const e of g.enemies)if(e.hp<=0&&!e.escaped){g.kills++;g.energy=Math.min(99,g.energy+1)}
 g.enemies=g.enemies.filter(e=>e.hp>0&&!e.escaped);
 if(g.hp===0||(g.time>=300&&!g.enemies.length)){
   g.ended=true;g.stars=g.hp===15?3:g.hp>=10?2:g.hp>0?1:0;
 }
}
