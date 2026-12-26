import {dungeons,nextCaptain,readyToStart,outranks} from './party.mjs';
import {cards,roles,member,createRaid,stepRaid,action,leader} from './raid-core.mjs';
import {CLOUD_CONFIG} from './cloud-config.mjs';
import {loadCloudSession,saveCloudSession,resolveCloudConfig} from './cloud-sync-core.mjs';

const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>b.toString(16).padStart(2,'0')).join('');
const laneName=['左','中','右'];
const skillName=m=>m.tank||m.job==='swordsman'?'挑釁':m.job==='acolyte'||m.job==='merchant'?'同路治療':'爆發';
export function openDarkRaid(hero,gear,portrait,mode=null,invitation='',autoJoin=false){
 const abyss=mode!==null;
 const title=abyss?'深淵湖 ・ '+['簡單','標準','困難','噩夢'][mode]:'黑暗之王';
 const el=document.createElement('dialog');
 el.id='dark-raid';
 document.body.append(el);
 const q=s=>el.querySelector(s);
 const me={id:token(),name:hero.name,job:roles.includes(hero.job)?hero.job:'swordsman',power:4200+hero.level*16+gear*1.7,build:[4,1,3,1,1],tank:false};
 let host=true,channel,client,game,timer,heartbeat,room='',roster=[me],lastContact=Date.now(),closed=false;
 const seen=new Map();
 const account=loadCloudSession(localStorage)?.userId;
 let difficulty=abyss?mode:-1;
 let captain='',term=0,probe,probing=false;
 const resumeKey='raid-v2:'+JSON.stringify([account,hero.id??hero.name,hero.job,abyss]);
 function checkpoint(){
  if(!room)return;
  try{
   if(game?.result||closed){
    if(JSON.parse(sessionStorage.getItem(resumeKey))?.room===room)sessionStorage.removeItem(resumeKey);
   }
   else sessionStorage.setItem(resumeKey,JSON.stringify({room,id:me.id,at:Date.now()}));
  }catch{}
 }
 let listed=false,advertInterval,retryTimer,retries=0,ticket,settling=false,receipt='',publishing;
 async function rpc(name,params){
  const {createOnlineClient}=await import('./online-core.mjs');
  if(!account||loadCloudSession(localStorage)?.userId!==account)throw Error('請先登入原本的雲端帳號。');
  return createOnlineClient(resolveCloudConfig(CLOUD_CONFIG),{
   getSession:()=>loadCloudSession(localStorage),setSession:s=>saveCloudSession(localStorage,s)
  }).rpc('expedition_'+name,params);
 }
 const rooms=(p_action,code=room)=>rpc('room',{p_action,p_code:code,p_mode:difficulty,p_size:roster.length});
 const explain=err=>/expedition_|PGRST202|Phase 4/.test(err.message)?'遠征服務尚未開通，可使用私人房號練習。':err.message;
 async function unlist(){
  clearInterval(advertInterval);
  if(!listed)return;
  listed=false;
  const code=room;
  await publishing?.catch(()=>{});
  await rooms('close',code).catch(()=>{});
 }
 function advertise(button){
  async function publish(){
   if(!listed||closed||game||!button.isConnected)return;
   try{
    publishing=rooms('open');
    await publishing;
    if(listed)button.textContent='停止公開';
   }catch(err){listed=false;clearInterval(advertInterval);button.textContent='公開招募';note(explain(err))}
  }
  button.onclick=async()=>{
   button.disabled=true;
   if(listed){await unlist();button.textContent='公開招募'}
   else{
    listed=true;
    await publish();
    if(listed)advertInterval=setInterval(publish,12000);
   }
   button.disabled=false;
  };
 }
 function findRooms(){
  const box=document.createElement('section');
  box.className='raid-find';
  const results=document.createElement('div');
  const list=document.createElement('button'),quick=document.createElement('button');
  list.textContent='公開房間';quick.textContent='快速配對';
  box.append(list,quick,results);q('main').append(box);
  function join(code){
   if(q('.raid-start button:not([data-resume])')?.disabled)return note('請先完成 10 張配卡。');
   connect(false,code);
  }
  async function search(auto){
   list.disabled=quick.disabled=true;
   results.textContent='尋找相同難度的隊伍…';
   try{
    const entries=await rooms('list','');
    if(!box.isConnected)return;
    if(auto&&entries.length)return join(entries[0].code);
    results.textContent=entries.length?'選擇隊伍加入':'目前沒有相同難度的隊伍，可建立房間後公開招募。';
    for(const entry of entries){
     const b=document.createElement('button');
     b.textContent=entry.captain+' · '+entry.seats+'/5 · 加入';
     b.onclick=()=>join(entry.code);
     results.append(b);
    }
   }catch(err){results.textContent=explain(err)}
   finally{list.disabled=quick.disabled=false}
  }
  list.onclick=()=>search(false);quick.onclick=()=>search(true);
 }
 function register(){
  if(!room||!account||ticket)return;
  const params={p_code:room,p_dungeon:abyss?'abyss':'dark'};
  ticket=rpc('run',{...params,p_finish:false}).then(()=>({params}),error=>({error}));
 }
 async function settle(){
  if(settling||receipt)return;
  settling=true;
  const result=q('.raid-receipt')||document.createElement('section');
  result.className='raid-receipt';q('main').append(result);
  result.textContent='正在確認每日首通…';
  try{
   const {params,error}=await ticket;
   if(error){result.textContent=explain(error);receipt=result.textContent;return}
   receipt=await rpc('run',{...params,p_finish:true});
   result.textContent=receipt;
   import('./festival-mail.mjs').then(m=>m.notifyPlazaRewardChange());
  }catch(err){
   result.textContent=explain(err);
  }finally{
   settling=false;
   if(receipt.includes('等待')&&!result.dataset.checked){
    result.dataset.checked='yes';
    setTimeout(()=>{if(result.isConnected&&receipt.includes('等待')){receipt='';settle()}},2500);
   }
   if(!receipt||receipt.includes('等待')){
    const retry=document.createElement('button');
    retry.textContent='重新確認';retry.onclick=()=>{receipt='';settle()};
    result.append(retry);
   }
  }
 }
 function reconnect(){
  if(closed||game?.result||retryTimer)return;
  disconnect();
  if(++retries>3)return fail('連線中斷，可於 60 秒內返回編隊續戰。');
  note('連線中斷，正在重連 '+retries+'/3…');
  retryTimer=setTimeout(()=>{retryTimer=null;connect(host,room,true)},retries*1200);
 }

 function send(type,data){
  if(channel?.state==='joined')void channel.send({type:'broadcast',event:'raid',payload:{type,data,from:me.id,owner:captain,epoch:term,level:difficulty}});
 }
 function disconnect(){
  clearInterval(timer);clearInterval(heartbeat);clearTimeout(probe);probing=false;
  const old=client;
  channel=client=null;
  if(old)void old.removeAllChannels().finally(()=>old.realtime.disconnect());
 }
 el.onclose=()=>{
  closed=true;clearTimeout(retryTimer);void unlist();checkpoint();
  if(!game?.result){
   if(host&&successor())handoff(successor(),true);
   else send(host?'close':'leave',me.id);
  }
  disconnect();el.remove();
 };
 el.onkeydown=e=>e.stopPropagation();
 el.innerHTML='<header><b>黑暗之王　大型遠征</b><button>離開</button></header><main></main><footer role="status"></footer>';
 q('header b').textContent=title+'　大型遠征';
 q('header button').onclick=()=>el.close();
 const note=text=>q('footer').textContent=text;
 function setup(){
  q('main').innerHTML=`<section class="raid-intro"><b>${abyss?"三層龍群與頭目":"5 分鐘"}　·　固定 1 倍　·　1–5 人</b>
   <div>自動攻擊，點選路線閃避暗焰。重擊與震波請防禦，護盾出現後 10 秒內擊破。每個副本每日首通：150 卡普拉、10 卡塵、節慶扭蛋 ×1，第 2、3 次各 50 卡普拉和 5 卡塵。獎勵寄到郵差信箱。需至少兩名登入隊員共同通關。單人與訪客可練習。</div></section>
   <fieldset><legend>配置 10 張升級卡</legend><div class="raid-cards"></div>
   <label><input type="checkbox"> 坦克姿態　傷害 −20%　承傷 −15%　仇恨 ×5</label></fieldset>
   <div class="raid-start"><button>單人出發</button><button>建立房間</button><input aria-label="房號" placeholder="12 碼房號" maxlength="12" autocapitalize="off"><button>加入</button></div>`;
  if(account)findRooms();
  try{
   const saved=JSON.parse(sessionStorage.getItem(resumeKey));
   if(saved&&Date.now()-saved.at<60000&&/^[a-f0-9]{12}$/.test(saved.id)){
    const b=document.createElement('button');
    b.dataset.resume='yes';b.textContent='返回上次隊伍續戰';
    b.onclick=()=>{if(q('.raid-start button:not([data-resume])').disabled)return note('請先完成 10 張配卡。');me.id=saved.id;connect(false,saved.room)};
    q('.raid-start').prepend(b);
   }
  }catch{}
  const buttons=q('.raid-start').querySelectorAll('button:not([data-resume])');
  function update(){
   const n=me.build.reduce((a,b)=>a+b,0);
   q('legend').textContent='升級卡 '+n+' / 10 ・ 每張強攻 +12%、生命 +180、破盾 +26%、回復 +14 / 5秒、鐵壁減傷 6%';
   buttons.forEach(b=>b.disabled=n!==10);
  }
  cards.forEach((label,i)=>{
   const cell=document.createElement('label'),select=document.createElement('select');
   cell.textContent=label;
   for(let n=0;n<=5;n++)select.add(new Option(n+' 張',n));
   select.value=me.build[i];select.onchange=()=>{me.build[i]=Number(select.value);update()};
   cell.append(select);q('.raid-cards').append(cell);
  });
  update();
  q('fieldset input').onchange=e=>{me.tank=e.target.checked;note('主動技能 ・ '+skillName(me))};
  q('.raid-start input').value=invitation;
  if(invitation && abyss)q('header b').textContent='深淵湖 ・ 難度依隊長設定';
  buttons[0].onclick=begin;
  buttons[1].onclick=()=>connect(true,token());
  buttons[2].onclick=()=>connect(false,q('.raid-start input').value.trim().toLowerCase());
  note('主動技能 ・ '+skillName(me)+'　連線僅分享角色暱稱、職業、戰力及本戰操作。');
 }
 function lobby(){
  q('main').innerHTML='<section><b>房號 </b><input readonly aria-label="分享房號"><ol></ol><button>全隊出發</button></section>';
  q('input').value=room;q('input').onclick=e=>e.target.select();
  q('section > button').onclick=()=>{
   if(host)begin();
   else if(captain)send('ready',!roster.find(p=>p.id===me.id)?.ready);
  };
  if(host && loadCloudSession(localStorage)){
   const publicButton=document.createElement('button');
   publicButton.textContent='公開招募';
   q('section').append(publicButton);advertise(publicButton);
   const invite=document.createElement('button'), choices=document.createElement('div');
   invite.textContent='邀請好友';
   q('section').append(invite,choices);
   invite.onclick=async()=>{
    invite.disabled=true;
    try{
     const {createOnlineClient}=await import('./online-core.mjs');
     const social=createOnlineClient(resolveCloudConfig(CLOUD_CONFIG),{
      getSession:()=>loadCloudSession(localStorage),setSession:s=>saveCloudSession(localStorage,s)
     });
     const {friends=[]}=await social.listFriends();
     choices.textContent=friends.length?'邀請有效 60 秒，請好友開啟「通信與邀請」':'目前沒有好友';
     for(const friend of friends){
      const button=document.createElement('button');
      button.textContent=(friend.online?'🟢 ':'')+friend.username;
      button.onclick=async()=>{
       button.disabled=true;
       try{
        await social.sendMail(abyss?'abyss':'dark',friend.userId,room);
        button.textContent=friend.username+' 已邀請';
       }catch(error){button.disabled=false;choices.prepend(document.createTextNode(error.message))}
      };
      choices.append(button);
     }
    }catch(error){choices.textContent=error.message}
    finally{invite.disabled=false}
   };
  }
  refresh();
 }
 function refresh(){
  q('ol').replaceChildren();
  for(const p of roster){
   const li=document.createElement('li'),label=document.createElement('span');
   label.textContent=p.name+' ・ '+skillName(p)+(p.id===me.id?' （你）':'')+' ・ '+
    (p.id===captain?'隊長':!active(p.id)?'連線中':p.ready?'✓ 已準備':'待準備');
   li.append(label);
   if(host&&p.id!==me.id&&active(p.id)){
    const b=document.createElement('button');
    b.textContent='移交隊長';b.onclick=()=>handoff(p.id);li.append(b);
   }
   q('ol').append(li);
  }
  const start=q('section > button');
  start.textContent=host?'全隊出發':roster.find(p=>p.id===me.id)?.ready?'取消準備':'準備';
  start.disabled=host?!readyToStart(roster,captain||me.id):!captain;
  note(host?'所有隊員按下準備後即可出發。':'請確認準備，等候隊長出發。');
 }
 function fail(message){
  void unlist();clearTimeout(retryTimer);retryTimer=null;disconnect();
  q('main').innerHTML='<section><button>返回編隊</button></section>';
  q('section > button').onclick=()=>{game=null;host=true;room='';captain='';term=0;seen.clear();me.id=token();roster=[me];me.tank=false;ticket=null;receipt='';settling=false;retries=0;setup()};
  note(message);
 }
 function sync(){
  if(!host)return;
  if(game)send('state',game);
  else{refresh();send('roster',roster)}
 }
 const active=id=>id===me.id||Date.now()-(seen.get(id)||0)<8500;
 const team=()=>game?.team||roster;
 function successor(){return nextCaptain(team(),captain,active)}
 function handoff(id,leaving=false){
  if(!host||!id||!active(id)||id===me.id||game?.result)return;
  void unlist();
  const next=team().find(p=>p.id===id&&!p.left);
  if(!next)return;
  if(leaving){
   if(game){const p=game.team.find(p=>p.id===me.id);p.hp=0;p.left=true}
   else roster=roster.filter(p=>p.id!==me.id);
  }
  if(!game)for(const p of roster)p.ready=p.id===id||p.id===me.id||!!p.ready;
  send('handoff',{id,game,roster});
  clearInterval(timer);host=false;captain=id;term++;lastContact=Date.now();
  if(!leaving){if(game)paint();else lobby()}
 }
 function promote(){
  host=true;captain=me.id;term++;retries=0;
  clearTimeout(probe);probing=false;
  if(game){paint();if(!game.result)startTimer()}
  else lobby();
  sync();
 }
 function receive({type,data,from,epoch,owner,level}){
  if(!/^[a-f0-9]{12}$/.test(from)||from===me.id||!Number.isSafeInteger(epoch))return;
  const known=team().some(p=>p.id===from&&!p.left);
  if(type==='join'&&member(data)&&from===data.id){
   if(!host||probing)return;
   if(game&&!known||!game&&roster.length>=5&&!known){send('reject',from);return}
   seen.set(from,Date.now());
   if(!known)roster.push(member(data));
   sync();return;
  }
  if(type==='reject'&&data===me.id&&(!captain||from===captain))return fail('房間已滿、已開戰或續戰時間已過。');
  if(type==='ping'){
   if(known)seen.set(from,Date.now());
   if(host&&!probing&&owner!==captain)sync();
   return;
  }
  if(type==='close'&&from===captain&&epoch===term&&!game?.result)return fail('隊伍已解散。');
  if(type==='handoff'&&from===captain&&term===epoch&&known&&!game?.result){
   const list=data?.game?.team||data?.roster;
   if(!validTeam(list)||!list.some(p=>p.id===data.id&&!p.left))return;
   if(game&&!data.game)return;
   if(data.game)acceptGame(data.game);
   else roster=list;
   host=false;
   if(data.id===me.id)return promote();
   captain=data.id;term++;lastContact=Date.now();
   if(game)paint();else refresh();
   return;
  }
  if(type==='state'||type==='roster'){
   const list=type==='state'?data?.team:data;
   if(!validTeam(list)||!list.some(p=>p.id===from&&!p.left)||owner!==from||
      !outranks(epoch,from,term,captain)||game?.result||game&&type==='roster')return;
   if(captain&&epoch===term&&from===captain&&game&&game.time>data.time)return;
   if(captain&&!known)return;
   if(type==='state'&&list.some(p=>p.id===me.id&&p.left))return fail('續戰時間已過。');
   const wasHost=host;
   clearInterval(timer);clearTimeout(probe);probing=false;
   if(host)void unlist();
   host=false;term=epoch;captain=from;lastContact=Date.now();retries=0;
   if(abyss&&Number.isInteger(level)&&level>=0&&level<4){
    mode=difficulty=level;q('header b').textContent=dungeons[level+1]+'　大型遠征';
   }
   for(const p of list)if(!seen.has(p.id))seen.set(p.id,Date.now());
   seen.set(from,Date.now());
   if(type==='state'){acceptGame(data);paint()}
   else{roster=list;if(wasHost)lobby();else refresh()}
   return;
  }
  if(!host||probing||!known||epoch!==term||owner!==me.id)return;
  seen.set(from,Date.now());
  if(type==='ready'&&!game){
   roster.find(p=>p.id===from).ready=data===true;sync();
  }
  if(type==='leave'){
   if(game){const m=game.team.find(m=>m.id===from);m.hp=0;m.left=true}
   else roster=roster.filter(p=>p.id!==from);
   sync();
  }
  if(type==='act'&&data?.id===from)action(game,from,data.key);
 }
 function validTeam(list){
  return Array.isArray(list)&&list.length<=5&&list.every(member)&&new Set(list.map(p=>p.id)).size===list.length&&list.some(p=>p.id===me.id);
 }
 function acceptGame(snapshot){
  if(!game){register();arena()}
  game=snapshot;
  if(game.result)clearInterval(heartbeat);
 }
 function beat(){
  if(game?.result||probing)return;
  if(!host){
   send('ping',me.id);
   if(!captain){
    if(Date.now()-lastContact>12000)return reconnect();
    send('join',me);return;
   }
   if(Date.now()-lastContact>9500){
    if(successor()===me.id)return promote();
    if(Date.now()-lastContact>16000)return reconnect();
    note('正在等待新隊長接手…');
   }
   return;
  }
  if(!game){
   roster=roster.filter(p=>p.id===me.id||Date.now()-seen.get(p.id)<60000);
   for(const p of roster)if(!active(p.id))p.ready=false;
   sync();
  }else{
   for(const p of game.team)if(p.id!==me.id&&Date.now()-seen.get(p.id)>60000){p.hp=0;p.left=true}
  }
 }
 async function connect(owner,code,resuming=false){
  if(!/^[a-f0-9]{12}$/.test(code))return note('請輸入完整的 12 碼房號。');
  const cfg=resolveCloudConfig(CLOUD_CONFIG);
  if(!cfg.configured)return note('本環境尚未設定連線，可先單人挑戰。');
  host=owner;room=code;
  if(!resuming)captain=host?me.id:'';
  if(!resuming){q('main').innerHTML='<section>連線中…</section>';note('')}
  try{
   const {createClient}=await import('../vendor/supabase-client.js');
   if(closed)return;
   client=createClient(cfg.supabaseUrl,cfg.supabaseAnonKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
   const link=channel=client.channel((abyss?'dragon-raid-':'dark-raid-')+code,{config:{broadcast:{self:false}}});
   link.on('broadcast',{event:'raid'},({payload})=>{if(link===channel&&payload)receive(payload)});
   link.subscribe(status=>{
    if(closed||channel!==link)return;
    if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'||status==='CLOSED')return reconnect();
    if(status!=='SUBSCRIBED')return;
    clearInterval(heartbeat);
    if(!resuming||!q('ol')&&!game)lobby();
    lastContact=Date.now();
    if(host&&resuming&&team().length>1){
     // Let a successor respond before restarting the simulation.
     probing=true;send('join',me);
     probe=setTimeout(()=>{
      probing=false;
      if(!host||link!==channel)return;
      retries=0;
      for(const id of seen.keys())seen.set(id,Date.now());
      sync();if(game&&!game.result)startTimer();
     },2300);
    }else if(host){
     sync();if(game&&!game.result)startTimer();
    }else{send('join',me);note('尋找房間…')}
    heartbeat=setInterval(beat,3000);
   });
  }catch{if(resuming)reconnect();else fail('無法連線，請改用單人出發。')}
 }
 function begin(){
  if(game||!host||probing||!readyToStart(roster,captain||me.id)||roster.some(p=>!active(p.id)))return note('請等待隊員準備。');
  if(room&&channel?.state!=='joined')return note('請等待房間恢復連線。');
  void unlist();
  if(roster.length>1)register();
  game=createRaid(roster,mode);arena();paint();send('state',game);
  startTimer();
 }
 function startTimer(){
  clearInterval(timer);
  timer=setInterval(()=>{
   if(!host||probing||!room&&document.hidden)return;
   stepRaid(game);paint();send('state',game);
   if(game.result){clearInterval(timer);clearInterval(heartbeat)}
  },1000);
 }
 function issue(key){
  if(game.result||probing)return;
  if(host){action(game,me.id,key);paint()}
  else send('act',{id:me.id,key});
 }
 function arena(){
  q('main').innerHTML=`<div class="raid-battle"><section class="raid-field"><div class="raid-boss"><img alt=""><div><b></b><progress max="2000000"></progress></div></div>
   <strong></strong><nav><button>左</button><button>中</button><button>右</button></nav></section><aside></aside></div>
   <div class="raid-controls"><button>防禦</button><button>主動技</button><button>同路救援</button></div>`;
  if(!abyss&&portrait)q('img').src=portrait;
  q('nav').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>issue(i));
  q('.raid-controls').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>issue(['guard','skill','rescue'][i]));
 }
 function paint(){
  checkpoint();
  const g=game,m=g.team.find(p=>p.id===me.id),c=g.cast,aggro=leader(g);
  if(abyss){
   q('header b').textContent='深淵湖 ・ '+['簡單','標準','困難','噩夢'][g.mode];
   q('progress').max=g.maxHp;
   if(portrait[g.floor])q('img').src=portrait[g.floor];
  }
  q('.raid-boss b').textContent=(g.title||'黑暗之王')+'　'+g.hp.toLocaleString()+'　'+((g.limit??300)-g.time)+' 秒';
  q('progress').value=g.hp;
  const target=g.team.find(p=>p.id===c?.id);
  q('strong').textContent=g.result||(g.shield?'護盾 '+g.shield+' ・ 剩 '+(g.deadline-g.time)+' 秒':c?
   c.kind+' '+(c.kind==='重擊'?target?.name:c.kind==='震波'?'全隊':laneName[c.lane]+'路')+' ・ '+(c.end-g.time)+' 秒':g.log);
  q('aside').replaceChildren();
  q('nav').querySelectorAll('button').forEach((b,i)=>{
   b.classList.toggle('aim',['暗焰','瞬移追擊'].includes(c?.kind)&&c.lane===i);
   b.classList.toggle('here',m.lane===i);
   b.textContent=laneName[i]+'路';
   for(const p of g.team.filter(p=>p.lane===i)){
    const img=new Image();img.src='assets/camp/'+p.job+'.png';img.alt=p.name;
    if(!p.hp)img.style.opacity='.35';b.append(img);
   }
  });
  for(const p of g.team){
   const div=document.createElement('div');
   div.textContent=(aggro===p?'◆ ':'')+(p===m?'你':p.name)+' '+laneName[p.lane]+' '+(p.left?'離線':p.hp?p.hp+' HP':'倒地');
   if(room&&p.id===captain)div.prepend('♛ ');
   div.style.backgroundSize=(100*p.hp/p.max)+'% 100%';q('aside').append(div);
  }
  const [guard,skill,rescue]=q('.raid-controls').querySelectorAll('button');
  guard.disabled=!m.hp||!!m.guard&&m.guard+3>g.time;
  guard.textContent=m.guard>g.time?'防禦中':guard.disabled&&m.hp?'冷卻 '+(m.guard+3-g.time):'防禦';
  skill.disabled=!m.hp||m.skill>g.time;skill.textContent=skillName(m)+(m.skill>g.time?' '+(m.skill-g.time):'');
  rescue.disabled=!m.hp||!g.team.some(p=>!p.hp&&!p.left&&p.lane===m.lane);rescue.textContent=m.rescue?'救援 '+m.rescue:'同路救援';
  note('◆ 仇恨目標　個人傷害 '+m.damage.toLocaleString()+'　'+(m.hp?'':'等待救援'));
  if(g.result){
   q('.raid-controls').hidden=true;
   q('.raid-transfer')?.remove();
   if(!q('.raid-stats')){
    const stats=document.createElement('section');
    stats.className='raid-stats';stats.textContent='全隊戰功 ・ 傷害含破盾';
    for(const [i,p] of [...g.team].sort((a,b)=>b.damage-a.damage).entries()){
     const row=document.createElement('div');
     row.textContent=(i+1)+'. '+p.name+'　傷害 '+p.damage.toLocaleString()+'（破盾 '+p.shieldDamage.toLocaleString()+'） ・ 有效治療 '+p.healing+' ・ 承傷 '+p.taken+' ・ 救援 '+p.rescues;
     stats.append(row);
    }
    q('main').append(stats);
   }
   const eligible=g.result==='討伐成功'&&g.team.length>1&&!m.left&&m.damage>0&&ticket;
   note(g.result+' ・ 個人傷害 '+m.damage.toLocaleString()+(eligible?'':' ・ 未取得首通寶箱'));
   if(eligible&&!q('.raid-receipt'))void settle();
  }else if(room&&host&&g.team.length>1){
   let bar=q('.raid-transfer');
   const others=g.team.filter(p=>p.id!==me.id&&!p.left&&active(p.id));
   const ids=others.map(p=>p.id).join(',');
   if(!bar||bar.dataset.ids!==ids){
    bar?.remove();bar=document.createElement('section');bar.className='raid-transfer';bar.dataset.ids=ids;
    for(const p of others){
     const b=document.createElement('button');
     b.textContent='交棒給 '+p.name;b.onclick=()=>handoff(p.id);bar.append(b);
    }
    q('main').append(bar);
   }
  }else q('.raid-transfer')?.remove();
 }
 setup();el.showModal();
 if(autoJoin&&invitation)void connect(false,invitation);
}
