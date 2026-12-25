import {cards,roles,member,createRaid,stepRaid,action,leader} from './raid-core.mjs';
import {CLOUD_CONFIG} from './cloud-config.mjs';
import {loadCloudSession,saveCloudSession,resolveCloudConfig} from './cloud-sync-core.mjs';

const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>b.toString(16).padStart(2,'0')).join('');
const laneName=['左','中','右'];
const skillName=m=>m.tank||m.job==='swordsman'?'挑釁':m.job==='acolyte'||m.job==='merchant'?'同路治療':'爆發';
export function openDarkRaid(hero,gear,portrait,mode=null,invitation=''){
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
 const difficulty=abyss?mode:-1;
 let listed=false,advertInterval,retryTimer,retries=0,ticket,settling=false,receipt='',publishing;
 async function rpc(name,params){
  const {createOnlineClient}=await import('./online-core.mjs');
  if(!account||loadCloudSession(localStorage)?.userId!==account)throw Error('請先登入原本的雲端帳號。');
  return createOnlineClient(resolveCloudConfig(CLOUD_CONFIG),{
   getSession:()=>loadCloudSession(localStorage),setSession:s=>saveCloudSession(localStorage,s)
  }).rpc('expedition_'+name,params);
 }
 const rooms=(p_action,code=room)=>rpc('room',{p_action,p_code:code,p_mode:difficulty,p_size:roster.length});
 const explain=err=>/expedition_|PGRST202/.test(err.message)?'遠征服務尚未開通，可使用私人房號練習。':err.message;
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
   if(q('.raid-start button')?.disabled)return note('請先完成 10 張配卡。');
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
  if(++retries>3)return fail('連線中斷，請重新編隊。');
  note('連線中斷，正在重連 '+retries+'/3…');
  retryTimer=setTimeout(()=>{retryTimer=null;connect(host,room,true)},retries*1200);
 }

 function send(type,data){
  if(channel?.state==='joined')void channel.send({type:'broadcast',event:'raid',payload:{type,data}});
 }
 function disconnect(){
  clearInterval(timer);clearInterval(heartbeat);
  const old=client;
  channel=client=null;
  if(old)void old.removeAllChannels().finally(()=>old.realtime.disconnect());
 }
 el.onclose=()=>{closed=true;clearTimeout(retryTimer);void unlist();send(host?'close':'leave',me.id);disconnect();el.remove()};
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
  const buttons=q('.raid-start').querySelectorAll('button');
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
  q('section button').hidden=!host;q('section button').onclick=begin;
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
   const li=document.createElement('li');li.textContent=p.name+' ・ '+skillName(p)+(p.id===me.id?' （你）':'');q('ol').append(li);
  }
  note(host?'將房號交給好友，隊員加入即為準備完成。':'等候隊長出發，難度依隊長設定，請保持此頁開啟。');
 }
 function fail(message){
  void unlist();clearTimeout(retryTimer);retryTimer=null;disconnect();
  q('main').innerHTML='<section><button>返回編隊</button></section>';
  q('section button').onclick=()=>{game=null;host=true;room='';roster=[me];me.tank=false;ticket=null;receipt='';settling=false;retries=0;setup()};
  note(message);
 }
 function receive({type,data}){
  if(host){
   if(type==='join'&&member(data)){
    if(game&&game.team.some(m=>m.id===data.id&&!m.left)){
     seen.set(data.id,Date.now());send('state',game);return;
    }
    if(game||roster.length>=5&&!roster.some(x=>x.id===data.id)){send('reject',data.id);return}
    seen.set(data.id,Date.now());
    if(!roster.some(x=>x.id===data.id))roster.push(member(data));
    refresh();send('roster',roster);
   }
   if(type==='leave'&&data!==me.id){
    if(game){const m=game.team.find(m=>m.id===data);if(m){m.hp=0;m.left=true}}
    else{roster=roster.filter(m=>m.id!==data||m.id===me.id);refresh();send('roster',roster)}
   }
   if(type==='ping'&&seen.has(data))seen.set(data,Date.now());
   if(type==='act'&&data&&data.id!==me.id)action(game,data.id,data.key);
   return;
  }
  if(type==='reject'&&data===me.id)return fail('房間已滿或已開戰。');
  if(type==='close'&&!game?.result)return fail('隊長已離開房間。');
  if(type==='roster'&&!game&&Array.isArray(data)&&data.length<=5&&data.every(member)&&data.some(p=>p.id===me.id)){
   roster=data;lastContact=Date.now();retries=0;refresh();
  }
  if(type==='state'&&Array.isArray(data?.team)&&data.team.length<=5&&data.team.every(member)&&data.team.some(m=>m.id===me.id)){
   if(game&&game.time>data.time)return;
   lastContact=Date.now();
   retries=0;
   if(!game){register();arena()}
   game=data;paint();
   if(game.result)clearInterval(heartbeat);
  }
 }
 async function connect(owner,code,resuming=false){
  if(!/^[a-f0-9]{12}$/.test(code))return note('請輸入完整的 12 碼房號。');
  const cfg=resolveCloudConfig(CLOUD_CONFIG);
  if(!cfg.configured)return note('本環境尚未設定連線，可先單人挑戰。');
  host=owner;room=code;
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
    if(host){
     retries=0;
     for(const id of seen.keys())seen.set(id,Date.now());
     if(game){send('state',game);startTimer()}
     else send('roster',roster);
    }
    if(!host){send('join',me);note('尋找房間…')}
    heartbeat=setInterval(()=>{
     if(!host){
      if(Date.now()-lastContact>10000)return reconnect();
      send('ping',me.id);
     }else if(!game){
      roster=roster.filter(m=>m.id===me.id||Date.now()-seen.get(m.id)<35000);
      refresh();send('roster',roster);
     }else{
      for(const m of game.team)if(m.id!==me.id&&Date.now()-seen.get(m.id)>35000){m.hp=0;m.left=true}
     }
    },5000);
   });
  }catch{if(resuming)reconnect();else fail('無法連線，請改用單人出發。')}
 }
 function begin(){
  if(room&&channel?.state!=='joined')return note('請等待房間恢復連線。');
  void unlist();
  if(roster.length>1)register();
  game=createRaid(roster,mode);arena();paint();send('state',game);
  startTimer();
 }
 function startTimer(){
  clearInterval(timer);
  timer=setInterval(()=>{
   if(!room&&document.hidden)return;
   stepRaid(game);paint();send('state',game);
   if(game.result){clearInterval(timer);clearInterval(heartbeat)}
  },1000);
 }
 function issue(key){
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
   const eligible=g.result==='討伐成功'&&g.team.length>1&&!m.left&&m.damage>0&&ticket;
   note(g.result+' ・ 個人傷害 '+m.damage.toLocaleString()+(eligible?'':' ・ 未取得首通寶箱'));
   if(eligible&&!q('.raid-receipt'))void settle();
  }
 }
 setup();el.showModal();
}
