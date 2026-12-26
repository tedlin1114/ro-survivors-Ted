import {seasonClock} from './ascension-core.mjs';

const dayMs=86400000;
const count=n=>Number.isSafeInteger(n)&&n>=0;
const requireState=(ok,message='進度已更新，請重新開啟。')=>{if(!ok)throw Error(message)};
const objectives=[
  ['kills','擊倒魔物',60,450,'隻'],['wins','取得勝利',1,5,'場'],
  ['seconds','累計作戰',90,600,'秒'],['runs','完成戰鬥',2,8,'場'],
  ['rooms','通過隨機地城',1,6,'間'],['bosses','擊倒頭目',1,4,'隻']
];
export const tracks={
  day:[{kafra:40},{dust:12},{shards:1}],
  week:[{kafra:180},{dust:60},{shards:4}]
};
export const looks=[
  ['星夜披風','觀星者',0x4054ad,0xffdd87],['赤霞披風','逐日者',0xa63549,0xffbf69],
  ['碧海披風','聽潮者',0x147684,0x97fff3],['紫霧披風','織夢者',0x75429b,0xf5bdff]
];
export function passRewards(season){
  const style=((season%looks.length)+looks.length)%looks.length;
  return [{kafra:100},{shards:2},{dust:45},{title:style},{kafra:250},{shards:4},{dust:90},{cape:style}];
}
function random(seed){
  let x=seed|0;
  return n=>{
    x=(x+0x6D2B79F5)|0;
    let t=Math.imul(x^x>>>15,1|x);
    t^=t+Math.imul(t^t>>>7,61|t);
    return Math.floor(((t^t>>>14)>>>0)/4294967296*n);
  };
}
function shuffle(pool,pick){
  const list=[...pool];
  for(let i=list.length-1;i>0;i--){const j=pick(i+1);[list[i],list[j]]=[list[j],list[i]]}
  return list;
}
export function missions(period,key){
  const weekly=period==='week';
  return shuffle(objectives,random(key*17+Number(weekly))).slice(0,3)
    .map(([stat,label,d,w,unit])=>({stat,label,goal:weekly?w:d,unit}));
}
export function progress(account,now=Date.now()){
  const {season,week}=seasonClock(now);
  const state=account.adventure??={shards:0,capes:[],titles:[],rift:null};
  const keys={day:Math.floor((now+8*3600000)/dayMs),week:season*4+week,pass:season};
  for(const [period,key] of Object.entries(keys)){
    if(state[period]?.key===key)continue;
    state[period]=period==='pass'?{key,xp:0,claimed:[]}:{key,stats:{},claimed:[]};
  }
  return state;
}
export function completed(state,period){
  const {key,stats}=state[period];
  return missions(period,key).filter(m=>stats[m.stat]>=m.goal).length;
}
export function recordBattle(account,game,win,now){
  if(game.practice||game.replayMoves||(!win&&!(game.time>=15)))return false;
  const state=progress(account,now);
  const trial=game.trialFloor?.attempt;
  const values={runs:1,wins:Number(!!win),seconds:Math.floor(game.time),kills:game.kills,
    bosses:Math.max(game.bossKills||0,win&&trial?.spec?.boss?1:0),rooms:win&&trial?.rift?1:0};
  for(const period of ['day','week']){
    const before=completed(state,period),stats=state[period].stats;
    for(const [stat,n] of Object.entries(values))if(count(n))stats[stat]=(stats[stat]??0)+n;
    state.pass.xp+=(completed(state,period)-before)*(period==='day'?20:80);
  }
  return true;
}
function grant(account,state,reward){
  account.kafra=(account.kafra??0)+(reward.kafra??0);
  account.cardDust=(account.cardDust??0)+(reward.dust??0);
  state.shards+=reward.shards??0;
  for(const kind of ['title','cape']){
    const id=reward[kind],list=state[kind+'s'];
    if(id!==undefined&&!list.includes(id))list.push(id);
  }
  return reward;
}
export function claim(account,period,key,index,now){
  const state=progress(account,now);
  requireState(['day','week','pass'].includes(period)&&state[period].key===key);
  const track=state[period],pass=period==='pass';
  const reward=(pass?passRewards(key):tracks[period])[index];
  requireState(count(index)&&reward&&!track.claimed.includes(index),'此獎勵已領取或不存在。');
  requireState((pass?Math.floor(track.xp/100):completed(state,period))>index,'尚未達成目標。');
  track.claimed.push(index);
  return grant(account,state,reward);
}
export function wear(account,kind,id){
  const state=account.adventure;
  requireState(['title','cape'].includes(kind)&&state?.[kind+'s'].includes(id));
  if(state[kind]===id)delete state[kind];else state[kind]=id;
}
export function titled(name,state){
  return looks[state?.title]?'〔'+looks[state.title][1]+'〕'+name:name;
}

// Regenerate the same route on retry. Each choice only affects the next room.
const stages=[['prontera','南門'],['sewer','下水道'],['sunken','沉船']];
const rooms=[
  {kills:28,limit:100,objective:'擊倒 28 隻魔物'},
  {seconds:42,hazard:true,objective:'閃避落星並存活'},
  {seconds:45,defend:true,objective:'守護結界'}
];
export const events=[
  ['迷途商人','接受護符，敵人傷害降低 25%','換取 30 卡普拉',{kafra:30}],
  ['星火祭壇','點燃祭火，敵人生命降低 25%','採集 10 卡塵',{dust:10}],
  ['礦脈裂縫','封住裂縫，怪群密度降低 25%','挖取 1 個星核碎片',{shards:1}]
];
export function route(seed){
  const pick=random(seed);
  const maps=shuffle(stages,pick),tasks=shuffle(rooms,pick),offers=shuffle([0,1,2],pick);
  const list=maps.map(([stage,name],i)=>({...tasks[i],stage,title:'裂隙 '+(i+1)+' · '+name,event:offers[i]}));
  if(pick(4)===0)list.push({stage:'byalan',title:'隱藏房 · 深海領主',boss:'mvp',hazard:true,objective:'擊倒魔鬼大烏賊'});
  return list;
}
export function enter(account,id,now,seed=crypto.getRandomValues(new Uint32Array(1))[0]){
  const state=progress(account,now);
  requireState(!state.rift&&id&&count(seed)&&seed<=0xffffffff);
  state.rift={id,seed,room:0,phase:'fight',buff:null};
  return state.rift;
}
export const ticket=r=>[r.id,r.seed,r.room,r.phase].join('/');
export function riftSpec(r){
  const spec=route(r.seed)[r.room];
  const mult=k=>r.buff===k ? .75 : 1;
  return {...spec,density:2*mult(2),hp:(.75+.1*r.room)*mult(1),damage:(.75+.08*r.room)*mult(0)};
}
export function resolveRift(account,token,action){
  const state=account.adventure,r=state?.rift;
  requireState(r&&ticket(r)===token);
  if(action==='abandon'){state.rift=null;return}
  const list=route(r.seed);
  if(r.phase==='fight'&&action==='win'){
    r.phase=r.room+1===list.length?'chest':'event';
    return;
  }
  if(r.phase==='event'&&['bless','take'].includes(action)){
    const event=list[r.room].event;
    r.buff=action==='bless'?event:null;
    r.room++;r.phase='fight';
    if(action==='take')return grant(account,state,events[event][3]);
    return;
  }
  requireState(r.phase==='chest'&&action==='open');
  state.rift=null;
  return grant(account,state,list.length===4?{shards:6,kafra:160,dust:35}:{shards:3,kafra:80,dust:15});
}

export const legends={
  nova:{name:'焚星',skill:'星火迸裂',text:'每 9 秒灼擊周圍至多 8 個目標',cd:9,range:320,hits:8,power:1.4,element:'fire'},
  frost:{name:'霜弦',skill:'寒月追擊',text:'每 7 秒重擊最近的目標',cd:7,range:550,hits:1,power:4,element:'water'},
  dawn:{name:'晨曦',skill:'曙光祈願',text:'每 12 秒回復 8% 生命',cd:12,element:'holy'}
};
export const forgeCost=6;
export function forge(account,hero,uid,kind,makeItem){
  const base=account.inventory.find(item=>item.uid===uid);
  requireState(Object.hasOwn(legends,kind)&&base&&!base.unid&&hero.equipped.weapon===uid&&(!base.owner||base.owner===hero.id));
  requireState(account.adventure?.shards>=forgeCost,'星核碎片不足。');
  const weapon=makeItem(base);
  requireState(weapon?.uid&&weapon.itemId===base.itemId&&!account.inventory.some(i=>i.uid===weapon.uid));
  Object.assign(weapon,{legend:kind,quality:4,owner:hero.id,safe:true});
  account.inventory.push(weapon);
  account.adventure.shards-=forgeCost;
  return weapon;
}
export function weaponPower(hero){
  const weapon=hero.inventory.find(i=>i.uid===hero.equipped.weapon);
  if(weapon?.owner===hero.id&&weapon.quality===4&&!weapon.unid&&Object.hasOwn(legends,weapon.legend))return legends[weapon.legend];
}
export function tickLegend(game){
  const skill=game.legend;
  if(!skill||game.state!=='playing'||game.player.dead||game.timeStopUntil>game.time||game.story||
    game.practice||game.coop||game.seedChallenge||game.time<game.legendAt)return;
  game.legendAt=game.time+skill.cd;
  if(skill.hits){
    const {x,y}=game.player,dist=e=>(e.x-x)**2+(e.y-y)**2;
    const targets=game.enemiesInRadius(x,y,skill.range).filter(e=>!e.dead&&!e.removed).sort((a,b)=>dist(a)-dist(b));
    if(!targets.length){game.legendAt=game.time+1;return}
    for(const enemy of targets.slice(0,skill.hits)){
      game.damageEnemy(enemy,Math.round((100+game.growth.level*8)*skill.power),{src:'legend',part:skill.skill,fromX:x,fromY:y,knock:0});
    }
  }else{
    if(game.hp>=game.stats.maxHp){game.legendAt=game.time+1;return}
    game.healPlayer(Math.round(game.stats.maxHp*.08));
  }
  game.onLegendFx?.(skill.element);
  game.events.onLoot?.(skill.name+' · '+skill.skill);
}

export function validAdventure(account){
  if(account.inventory.some(i=>i?.legend!==undefined&&(!Object.hasOwn(legends,i.legend)||
    i.quality!==4||typeof i.owner!=='string'||!i.owner)))return false;
  const s=account.adventure;
  if(s===undefined)return true;
  const list=(a,max)=>Array.isArray(a)&&a.length<=max&&new Set(a).size===a.length&&a.every(id=>count(id)&&id<max);
  if(!s||!count(s.shards)||!Number.isSafeInteger(s.pass?.key)||!count(s.pass.xp)||
    !list(s.pass.claimed,Math.min(8,Math.floor(s.pass.xp/100))))return false;
  for(const k of ['cape','title']){
    if(!list(s[k+'s'],looks.length)||(s[k]!==undefined&&!s[k+'s'].includes(s[k])))return false;
  }
  for(const k of ['day','week']){
    const t=s[k];
    if(!Number.isSafeInteger(t?.key)||!t.stats||typeof t.stats!=='object'||Array.isArray(t.stats)||
      Object.entries(t.stats).some(([key,n])=>!objectives.some(([stat])=>stat===key)||!count(n))||
      !list(t.claimed,3)||t.claimed.some(i=>i>=completed(s,k)))return false;
  }
  const r=s.rift;
  if(r===null)return true;
  if(!r||typeof r.id!=='string'||!r.id||!count(r.seed)||r.seed>0xffffffff||!count(r.room))return false;
  const rooms=route(r.seed);
  return r.room<rooms.length&&(r.buff===null||r.room>0&&r.buff===rooms[r.room-1].event)&&
    (r.phase==='fight'||r.phase===(r.room===rooms.length-1?'chest':'event'));
}
