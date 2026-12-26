import {abyssModes,FLOORS,DRAGONS} from '../standalone-abyss.js';
export function enterDragonFloor(g,index,wave=true){
 const mode=abyssModes[g.mode],size=1+(g.team.length-1)*.63;
 g.floor=index;g.wave=wave;g.began=g.time;g.limit=g.time+(wave?180:300);
 g.title=(index+1)+'F ・ '+(wave?FLOORS[index].title:DRAGONS.find(d=>d.id===FLOORS[index].boss).name);
 g.maxHp=g.hp=Math.round((wave?300000:760000)*size*(1+.22*index)*(wave?mode.mob:mode.boss));
 g.log=wave?'清除龍群後迎戰頭目':'龍王現身，注意護盾';
 g.shield=0;g.cast=null;g.stun=0;
 for(const m of g.team){
  if(wave&&!m.left){m.hp=m.max;m.rescue=0}
  m.threat=0;
 }
}
export const cards=['強攻','生命','破盾','回復','鐵壁'];
export const roles=['swordsman','mage','archer','acolyte','merchant','thief','taekwon','ninja','gunslinger'];
export function member(spec){
 if(!spec||!roles.includes(spec.job)||typeof spec.id!=='string'||!/^[a-f0-9]{12}$/.test(spec.id)||
  !Array.isArray(spec.build)||spec.build.length!==5||!spec.build.every(v=>Number.isInteger(v)&&v>=0&&v<=5)||
  spec.build.reduce((s,v)=>s+v,0)!==10||!Number.isFinite(spec.power))return null;
 const {job,id,build}=spec;
 const max=1050+build[1]*180;
 return {job,id,build,name:String(spec.name||'冒險者').slice(0,14),tank:!!spec.tank,max,hp:max,
  power:Math.round(Math.min(6800,Math.max(4200,spec.power))),threat:0,damage:0,healing:0,taken:0,rescues:0,shieldDamage:0,
  lane:spec.tank?1:0,guard:0,skill:0,burst:0,rescue:0,focus:0};
}
export function createRaid(specs,mode=null){
 const team=specs.map(member);
 if(!team.length||team.length>5||team.some(m=>!m)||new Set(team.map(m=>m.id)).size!==team.length)throw Error('隊伍資料有誤');
 const g={team,time:0,hp:2000000,shield:0,deadline:0,stun:0,cast:null,log:'黑暗之王降臨',result:''};
 if(Number.isInteger(mode)&&abyssModes[mode]){g.mode=mode;enterDragonFloor(g,0)}
 return g;
}
export function leader(g){
 const alive=g.team.filter(m=>m.hp>0);
 return alive.find(m=>m.focus>g.time)||alive.sort((a,b)=>b.threat-a.threat||Number(b.tank)-Number(a.tank))[0];
}
function heal(m,hp,source){
 if(!m.hp)return;
 const effective=Math.min(m.max-m.hp,Math.round(hp));
 m.hp+=effective;
 if(source)source.healing+=effective;
}
function hit(m,base,time){
 const damage=base*(m.tank?.85:1)*(1-m.build[4]*.06)*(m.guard>=time?.26:1);
 const lost=Math.min(m.hp,Math.round(damage));
 m.taken+=lost;m.hp-=lost;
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
   for(const p of g.team)if(p.lane===m.lane)heal(p,380+50*m.build[3],m);
  }else m.burst=g.time+5;
 }
 if(key==='rescue'){
  const down=g.team.find(p=>!p.hp&&!p.left&&p.lane===m.lane);
  if(down&&!m.rescue){m.rescue=3;m.help=down.id}
 }
}
export function stepRaid(g){
 if(g.result)return;
 const t=++g.time,phase=t-(g.began??0),mode=abyssModes[g.mode];
 const strike=(m,n)=>hit(m,n*(mode?.attack??1),t);
 for(const m of g.team){
  if(!m.hp)continue;
  if(m.rescue){
   const down=g.team.find(p=>p.id===m.help);
   if(!down||down.left||down.hp||down.lane!==m.lane)m.rescue=0;
   else if(!--m.rescue){m.rescues++;down.hp=Math.ceil(down.max*.4);down.rescue=0;g.log=down.name+' 已復活'}
   continue;
  }
  if(t%5===0)heal(m,8+m.build[3]*14);
  const hitPower=m.power*(1+.12*m.build[0])*(m.tank?.8:1)*(m.burst>=t?1.8:1)*(g.stun>=t?1.5:1);
  const damage=Math.min(g.shield||g.hp,Math.round(hitPower*(g.shield?1+.26*m.build[2]:1)));
  m.damage+=damage;m.threat+=damage*(m.tank?5:1);
  if(g.shield){
   m.shieldDamage+=damage;g.shield-=damage;
   if(!g.shield){g.stun=t+5;g.log='破盾成功！黑暗之王暈眩 5 秒'}
  }else g.hp-=damage;
  if(!g.hp){
   if(mode&&(g.wave||g.floor<2))enterDragonFloor(g,g.wave?g.floor:g.floor+1,!g.wave);
   else g.result='討伐成功';
   return;
  }
 }
 if(g.shield&&t>=g.deadline){
  for(const m of g.team)strike(m,520);
  g.shield=0;g.log='破盾失敗 ・ 暗影爆發';
 }
 if(g.cast&&g.cast.end<=t){
  const {kind,lane,id}=g.cast;
  for(const m of g.team){
   if(kind==='震波')strike(m,160);
   if(kind==='重擊'&&m.id===id)strike(m,440);
   if(kind==='瞬移追擊'&&m.lane===lane)strike(m,340);
   if(kind==='暗焰'&&m.lane===lane)strike(m,200);
  }
  g.cast=null;g.log=kind+' 已施放';
 }
 const target=leader(g);
 if(!target)g.result='隊伍全滅';
 else if(t>=(g.limit??300))g.result='時間到';
 else if(g.wave){
  if(phase%8===3)g.cast={kind:'暗焰',lane:target.lane,end:t+3};
 }else if(phase%40===30){g.shield=mode?Math.round(g.maxHp*.04):80000;g.deadline=t+10;g.log='集中攻擊護盾！'}
 else if(g.mode===3&&phase%10===0&&!g.cast&&g.stun<t){
  g.cast={kind:'瞬移追擊',lane:target.lane,end:t+2};
 }else if(!g.cast&&!g.shield&&g.stun<t&&[6,14,23].includes(phase%40)){
  const kind={6:'暗焰',14:'重擊',23:'震波'}[phase%40];
  g.cast={kind,id:target.id,lane:target.lane,end:t+3};
 }
}
