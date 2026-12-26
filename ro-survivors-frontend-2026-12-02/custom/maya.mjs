import {roundAt,start,target,step,settle,moveTo,freeWalk} from './maya-core.mjs';
import {CLOUD_CONFIG} from './cloud-config.mjs';
import {loadCloudSession,resolveCloudConfig} from './cloud-sync-core.mjs';

async function board(slot,hero,damage,signal){
 const cfg=resolveCloudConfig(CLOUD_CONFIG),session=loadCloudSession(localStorage);
 if(hero.dev||!cfg.configured||!session?.accessToken)return null;
 const res=await fetch(cfg.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/maya_board',{
  method:'POST',signal,headers:{apikey:cfg.supabaseAnonKey,Authorization:'Bearer '+session.accessToken,'Content-Type':'application/json'},
  body:JSON.stringify({p_slot:slot,p_name:hero.name,p_damage:damage})});
 return res.ok?res.json():null;
}
export function openMaya(hero,gear,read,save,hatch=()=>""){
 const root=document.createElement('dialog');
 root.id='maya';
 document.body.append(root);
 const q=s=>root.querySelector(s);
 let timer,request,game,free=true;
 function stop(){clearInterval(timer);request?.abort()}
 root.onclose=()=>{stop();root.remove()};
 root.onkeydown=e=>{
   e.stopPropagation();
   if(game?.pos&&e.key.startsWith('Arrow')){
   e.preventDefault();
   const [dx,dy]={ArrowLeft:[-32,0],ArrowRight:[32,0],ArrowUp:[0,-32],ArrowDown:[0,32]}[e.key]??[0,0];
   moveTo(game,game.dest.x+dx,game.dest.y+dy);return;
  }
  if(game&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();game.lane=Math.max(0,Math.min(2,game.lane+(e.key==='ArrowLeft'?-1:1)));paint();
   }
 };
 function menu(message='',score=0){
  stop();game=null;
  const round=roundAt(),row=read().maya?.[round.world?'world':'solo'];
  root.innerHTML=`<header>螞蟻地獄 ・ ${round.title}<button>離開</button></header>
  <section><b>蟻后 Maya　${round.hp.toLocaleString()} HP</b>
  <p>首次達成下方戰鬥目標可孵化蟻后寵物蛋。另可前往沙漠，30 秒內擊敗皮里恩取得寵物蛋。</p>
  <button id="desert">沙漠討伐 · 皮里恩</button>
  <p>整點副本王 ｜ 半點世界王（非同步累計）</p>
  點擊或拖曳移動，也可用方向鍵。角色自動攻擊。紅圈落下前閃避，連續成功最多增傷 50%。每場 30 秒，切到背景時間照算。
  <p>${round.world?'存活並造成 15,000 傷害，獲得節慶扭蛋 ×2':'擊敗蟻后獲得節慶扭蛋 ×1'}，每時段限一次。</p>
  ${round.world?'<p id="world-rule" hidden>全服累計每帳號最高傷害。擊倒後鎖榜，參戰者另收信箱獎勵，首名 3 顆、第 2–3 名 2 顆、其餘 1 顆。</p>':''}
  <label><input type="checkbox" id="walk"> 自由走位（取消改用三路）</label>
  <strong></strong><button id="raid"></button><h3></h3><ol></ol></section>`;
  q('header button').onclick=()=>root.close();
  q('#walk').checked=free;q('#walk').onchange=e=>free=e.target.checked;
  q('strong').textContent=message;
  let cleared=false,busy=false;
  function rank(data){
   cleared=!!data?.defeated;
   if(round.world)q('#world-rule').hidden=!data;
   if(cleared){
    q('strong').textContent=message+' 世界王已擊倒，排名已結算。'+(data.mine?'請至信箱查收。':'');
    q('#raid').disabled=true;
   }
   const local=row?.slot===round.slot?row.best:[];
   q('h3').textContent=(data?'全服前十 ・ 每帳號最高傷害':'本機角色傷害榜 ・ 未連線')+(round.world&&data?' ｜ 剩餘 HP '+Math.max(0,round.hp-data.total):'');
   q('ol').replaceChildren();
   for(const x of data?.best??local){const li=document.createElement('li');li.textContent=(x.place?'第 '+x.place+' 名 ・ ':'')+x.name+'　'+x.damage.toLocaleString();q('ol').append(li)}
  }
  rank(null);
  request=new AbortController();
  const signal=request.signal;
  async function sync(damage){
   if(busy||cleared||signal.aborted)return;
   busy=true;
   try{
    const data=await board(round.slot,hero,damage,damage?AbortSignal.timeout?.(10000):signal);
    if(!signal.aborted)rank(data);
   }catch{if(!signal.aborted)rank(null)}finally{busy=false}
  }
  void sync(score);
  let polls=0;
  function refresh(){
   const left=Math.ceil((round.end-Date.now())/1000);
   if(left<=0)return menu('新時段已開始');
   if(++polls%20===0&&round.world&&!document.hidden)void sync(0);
   q('#raid').disabled=left<=31||cleared;
   q('#raid').textContent=(cleared?'已討伐':left<=31?'等待下場':'開始挑戰')+' ・ '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')+(row?.slot===round.slot&&row.claimed?' 已領獎':'');
  }
  q('#desert').onclick=()=>fight({desert:true,hp:17000});
  q('#raid').onclick=()=>{if(!cleared&&round.end-Date.now()>31000)fight(round)};
  timer=setInterval(refresh,1000);refresh();
 }
 function paint(){
  const g=game;
  q('output').textContent='♥ '+g.hp+'　傷害 '+g.damage+'　連閃 '+g.combo+'　'+Math.ceil((300-g.ticks)/10)+'s';
  q('meter').value=g.round.hp-g.damage;
  if(g.pos){
   const pic=q('nav img'),area=q('i');
   pic.style.left=g.pos.x+'%';pic.style.top=g.pos.y+'%';
   area.style.left=g.zone.x+'%';area.style.top=g.zone.y+'%';
   const interval=g.round.desert?16:20;area.style.setProperty('--charge',g.ticks%interval/interval);
   return;
  }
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
  if(round.desert){
    const image=document.createElement('div');
    image.setAttribute('role','img');image.setAttribute('aria-label','皮里恩');
    image.className='desert-boss';q('svg').replaceWith(image);
    q('main').classList.add('desert');
  }
  if(free||round.desert){
   freeWalk(game);
   const field=q('nav');field.className='maya-field';
   field.querySelectorAll('button').forEach(b=>b.remove());
   const aim=e=>{
    const r=field.getBoundingClientRect();
    moveTo(game,100*(e.clientX-r.left)/r.width,100*(e.clientY-r.top)/r.height);
   };
   field.onpointerdown=e=>{field.setPointerCapture(e.pointerId);aim(e)};
   field.onpointermove=e=>{if(field.hasPointerCapture(e.pointerId))aim(e)};
  }
  const avatar=['swordsman','mage','thief','archer','acolyte','merchant','gunslinger','ninja','taekwon'].includes(hero.job)?hero.job:'swordsman';
  q('img').src='assets/camp/'+avatar+'.png';
  q('header button').onclick=()=>menu('已撤退');
  root.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{game.lane=i;paint()});
  const t=Date.now();paint();
  timer=setInterval(()=>{
   const g=game;
   while(!g.done&&g.ticks<Math.floor((Date.now()-t)/100))step(g);
   paint();
   if(!g.done)return;
   stop();
   if(round.desert){
     if(!g.hp||g.damage<round.hp)return menu('討伐未完成，可再次挑戰。');
     try{return menu('皮里恩討伐成功'+(hatch('phreeoni',g)||' ・ 已收藏皮里恩'))}
     catch{return menu('未能儲存寵物，請確認裝置空間後再試。')}
   }
   if(roundAt().slot!==round.slot)return menu('時段已結束，未計分');
   const account=read(),won=settle(account,g,hero);
   if(!save(account))return menu('存檔失敗，請重新進入');
   let note='';
   try{note=hatch('maya',g)}catch{note=' ・ 未能儲存寵物，請確認裝置空間後再試。'}
   menu((!g.hp?'倒下':g.damage>=round.hp?'擊破':'時間到')+' ・ 傷害 '+g.damage+(won?' ・ 節慶扭蛋 +'+(round.world?2:1):'')+note,g.damage);
  },50);
 }
 menu();root.showModal();
}
