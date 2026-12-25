import {roundAt,start,target,step,settle} from './maya-core.mjs';
import {CLOUD_CONFIG} from './cloud-config.mjs';
import {loadCloudSession,resolveCloudConfig} from './cloud-sync-core.mjs';

async function board(slot,hero,damage,signal){
 const cfg=resolveCloudConfig(CLOUD_CONFIG),session=loadCloudSession();
 if(hero.dev||!cfg.configured||!session?.accessToken)return null;
 const res=await fetch(cfg.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/maya_board',{
  method:'POST',signal,headers:{apikey:cfg.supabaseAnonKey,Authorization:'Bearer '+session.accessToken,'Content-Type':'application/json'},
  body:JSON.stringify({p_slot:slot,p_name:hero.name,p_damage:damage})});
 return res.ok?res.json():null;
}
export function openMaya(hero,gear,read,save){
 const root=document.createElement('dialog');
 root.id='maya';
 document.body.append(root);
 const q=s=>root.querySelector(s);
 let timer,request,game;
 function stop(){clearInterval(timer);request?.abort()}
 root.onclose=()=>{stop();root.remove()};
 root.onkeydown=e=>{
   e.stopPropagation();
   if(game&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();game.lane=Math.max(0,Math.min(2,game.lane+(e.key==='ArrowLeft'?-1:1)));paint();
   }
 };
 function menu(message='',score=0){
  stop();game=null;
  const round=roundAt(),row=read().maya?.[round.world?'world':'solo'];
  root.innerHTML=`<header>螞蟻地獄 ・ ${round.title}<button>離開</button></header>
  <section><b>蟻后 Maya　${round.hp.toLocaleString()} HP</b>
  <p>整點副本王 ｜ 半點世界王（非同步累計）</p>
  點選三條通道或用方向鍵走位，自動攻擊。紅圈落下前閃避，連續成功最多增傷 50%。每場 30 秒，切到背景時間照算。
  <p>${round.world?'存活並造成 15,000 傷害，獲得節慶扭蛋 ×2':'擊敗蟻后獲得節慶扭蛋 ×1'}，每時段限一次。</p>
  <strong></strong><button id="raid"></button><h3></h3><ol></ol></section>`;
  q('header button').onclick=()=>root.close();
  q('strong').textContent=message;
  function rank(data){
   const local=row?.slot===round.slot?row.best:[];
   q('h3').textContent=(data?'全服前十 ・ 每帳號最高傷害':'本機角色傷害榜 ・ 未連線')+(round.world&&data?' ｜ 剩餘 HP '+Math.max(0,round.hp-data.total):'');
   q('ol').replaceChildren();
   for(const x of data?.best??local){const li=document.createElement('li');li.textContent=x.name+'　'+x.damage.toLocaleString();q('ol').append(li)}
  }
  rank(null);
  request=new AbortController();
  const signal=request.signal;
  board(round.slot,hero,score,signal).then(data=>{if(!signal.aborted&&data)rank(data)}).catch(()=>{});
  function refresh(){
   const left=Math.ceil((round.end-Date.now())/1000);
   if(left<=0)return menu('新時段已開始');
   q('#raid').disabled=left<=31;
   q('#raid').textContent=(left<=31?'等待下場':'開始挑戰')+' ・ '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')+(row?.slot===round.slot&&row.claimed?' 已領獎':'');
  }
  q('#raid').onclick=()=>{if(round.end-Date.now()>31000)fight(round)};
  timer=setInterval(refresh,1000);refresh();
 }
 function paint(){
  const g=game;
  q('output').textContent='♥ '+g.hp+'　傷害 '+g.damage+'　連閃 '+g.combo+'　'+Math.ceil((300-g.ticks)/10)+'s';
  q('meter').value=g.round.hp-g.damage;
  q('nav img').style.left=(g.lane+.5)*100/3+'%';
  q('i').style.left=(target(g)+.5)*100/3+'%';
  q('i').style.transform='translateX(-50%) scale('+(.32+g.ticks%20*.035)+')';
 }
 function fight(round){
  stop();game=start(round,100+hero.level*.4+gear*.025);
  root.innerHTML=`<header><output></output><button>撤退</button></header><meter min="0" max="${round.hp}"></meter>
  <main><svg viewBox="0 0 200 105" aria-label="蟻后"><g stroke="#421f24" stroke-width="6" fill="none" stroke-linecap="round">
  <path d="M80 50L45 23 16 52M80 58L39 49 9 79M80 66L47 73 33 97M120 50L155 23 184 52M120 58L161 49 191 79M120 66L153 73 167 97"/>
  <ellipse cx="100" cy="40" rx="37" ry="32" fill="#b04439"/><path fill="#f9b944" d="M68 31L61 6 86 20 100 3 114 20 139 6 132 31Z"/>
  <path fill="#632634" d="M67 49Q100 25 133 49L125 82 100 97 75 82Z"/><path stroke="#fff3ae" d="M78 58L90 64M122 58L110 64"/><path stroke="#f9cf83" d="M78 78L90 99M122 78L110 99"/></g></svg>
  <nav><button>左</button><button>中</button><button>右</button><i></i><img alt="角色"></nav></main>`;
  q('img').src='assets/camp/'+hero.job+'.png';
  q('header button').onclick=()=>menu('已撤退');
  root.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{game.lane=i;paint()});
  const t=Date.now();paint();
  timer=setInterval(()=>{
   const g=game;
   while(!g.done&&g.ticks<Math.floor((Date.now()-t)/100))step(g);
   paint();
   if(!g.done)return;
   stop();
   if(roundAt().slot!==round.slot)return menu('時段已結束，未計分');
   const account=read(),won=settle(account,g,hero);
   if(!save(account))return menu('存檔失敗，請重新進入');
   menu((!g.hp?'倒下':g.damage>=round.hp?'擊破':'時間到')+' ・ 傷害 '+g.damage+(won?' ・ 節慶扭蛋 +'+(round.world?2:1):''),g.damage);
  },50);
 }
 menu();root.showModal();
}
