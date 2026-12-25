export const cards=['強攻','生命','破盾','回復','鐵壁'];
export const roles=['swordsman','mage','archer','acolyte','merchant','thief','taekwon','ninja','gunslinger'];
export function member(spec){
 if(!spec||!roles.includes(spec.job)||typeof spec.id!=='string'||!/^[a-f0-9]{12}$/.test(spec.id)||
  !Array.isArray(spec.build)||spec.build.length!==5||!spec.build.every(v=>Number.isInteger(v)&&v>=0&&v<=5)||
  spec.build.reduce((s,v)=>s+v,0)!==10||!Number.isFinite(spec.power))return null;
 const {job,id,build}=spec;
 const max=1050+build[1]*180;
 return {job,id,build,name:String(spec.name||'冒險者').slice(0,14),tank:!!spec.tank,max,hp:max,
  power:Math.round(Math.min(6800,Math.max(4200,spec.power))),threat:0,damage:0,
  lane:spec.tank?1:0,guard:0,skill:0,burst:0,rescue:0,focus:0};
}
export function createRaid(specs){
 const team=specs.map(member);
 if(!team.length||team.length>5||team.some(m=>!m)||new Set(team.map(m=>m.id)).size!==team.length)throw Error('隊伍資料有誤');
 return {team,time:0,hp:2000000,shield:0,deadline:0,stun:0,cast:null,log:'黑暗之王降臨',result:''};
}
export function leader(g){
 const alive=g.team.filter(m=>m.hp>0);
 return alive.find(m=>m.focus>g.time)||alive.sort((a,b)=>b.threat-a.threat||Number(b.tank)-Number(a.tank))[0];
}
function heal(m,hp){if(m.hp)m.hp=Math.min(m.max,m.hp+Math.round(hp))}
function hit(m,base,time){
 const damage=base*(m.tank?.85:1)*(1-m.build[4]*.06)*(m.guard>=time?.26:1);
 m.hp=Math.max(0,m.hp-Math.round(damage));
}
export function action(g,id,key){
 if(!g||g.result)return;
 const m=g.team.find(m=>m.id===id);
 if(!m?.hp)return;
 if([0,1,2].includes(key))m.lane=key;
 if(key==='guard'&&g.time>=m.guard+3||key==='guard'&&!m.guard)m.guard=g.time+3;
 if(key==='skill'&&g.time>=m.skill){
  m.skill=g.time+12;
  if(m.tank||m.job==='swordsman'){
   for(const p of g.team)p.focus=0;
   m.focus=g.time+5;m.guard=g.time+3;
   if(g.cast?.kind==='重擊')g.cast.id=id;
  }else if(m.job==='acolyte'||m.job==='merchant'){
   for(const p of g.team)if(p.lane===m.lane)heal(p,380+50*m.build[3]);
  }else m.burst=g.time+5;
 }
 if(key==='rescue'){
  const down=g.team.find(p=>!p.hp&&p.lane===m.lane);
  if(down&&!m.rescue){m.rescue=3;m.help=down.id}
 }
}
export function stepRaid(g){
 if(g.result)return;
 const t=++g.time;
 for(const m of g.team){
  if(!m.hp)continue;
  if(m.rescue){
   const down=g.team.find(p=>p.id===m.help);
   if(!down||down.hp||down.lane!==m.lane)m.rescue=0;
   else if(!--m.rescue){down.hp=Math.ceil(down.max*.4);down.rescue=0;g.log=down.name+' 已復活'}
   continue;
  }
  if(t%5===0)heal(m,8+m.build[3]*14);
  const hitPower=m.power*(1+.12*m.build[0])*(m.tank?.8:1)*(m.burst>=t?1.8:1)*(g.stun>=t?1.5:1);
  const damage=Math.min(g.shield||g.hp,Math.round(hitPower*(g.shield?1+.26*m.build[2]:1)));
  m.damage+=damage;m.threat+=damage*(m.tank?5:1);
  if(g.shield){
   g.shield-=damage;
   if(!g.shield){g.stun=t+5;g.log='破盾成功！黑暗之王暈眩 5 秒'}
  }else g.hp-=damage;
  if(!g.hp){g.result='討伐成功';return}
 }
 if(g.shield&&t>=g.deadline){
  for(const m of g.team)hit(m,520,t);
  g.shield=0;g.log='破盾失敗 ・ 暗影爆發';
 }
 if(g.cast&&g.cast.end<=t){
  const {kind,lane,id}=g.cast;
  for(const m of g.team){
   if(kind==='震波')hit(m,160,t);
   if(kind==='重擊'&&m.id===id)hit(m,440,t);
   if(kind==='暗焰'&&m.lane===lane)hit(m,200,t);
  }
  g.cast=null;g.log=kind+' 已施放';
 }
 const target=leader(g);
 if(!target)g.result='隊伍全滅';
 else if(t>=300)g.result='時間到';
 else if(t%40===30){g.shield=80000;g.deadline=t+10;g.log='集中攻擊護盾！'}
 else if(!g.shield&&g.stun<t&&[6,14,23].includes(t%40)){
  const kind={6:'暗焰',14:'重擊',23:'震波'}[t%40];
  g.cast={kind,id:target.id,lane:target.lane,end:t+3};
 }
}
