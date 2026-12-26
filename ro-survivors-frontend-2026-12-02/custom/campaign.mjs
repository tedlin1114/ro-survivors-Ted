const number=n=>Number(n).toLocaleString('zh-TW');
const taipei=iso=>new Date(iso).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function rallyStatus(s,elapsed=0){
 const now=Date.parse(s.now)+elapsed;
 const expired=now>=Date.parse(s.ends),won=s.damage>=s.hp;
 const open=!expired&&!won;
 const seconds=Math.max(0,Math.ceil((Date.parse(open?s.ends:s.next)-now)/1000));
 const countdown=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
 return {open,won,seconds,countdown};
}
function node(tag,text,cls){
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text!=null)el.textContent=text;
 return el;
}
function button(text,click){
 const b=node('button',text,'ro-btn small');b.type='button';b.onclick=click;return b;
}
function progress(label,value,max){
 const bar=node('progress');bar.max=max;bar.value=value;bar.setAttribute('aria-label',label);
 return bar;
}
function unavailable(box,error,retry){
 const message=/Phase 4|PGRST202|schema-|找不到函式/.test(error.message)?'此活動尚未在伺服器開放。':error.message;
 box.replaceChildren(node('p',message),button('重新整理',retry));
}
export async function guildCampaign(box,client,refresh){
 async function update(action='view'){
  box.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{
   const stats=await client.rpc('guild_campaign',{p_action:action});
   if(!box.isConnected)return;
   if(action!=='view')return refresh();
   box.replaceChildren(node('b','公會週任務 ・ '+stats.week+' 起'),
    node('p','一般與限時世界王出擊都會累計。每週一台灣時間 00:00 重置，全會每項限領一次。','ted-row-meta'));
   for(const [key,title,value,max,points] of [['team','共同出擊人數',stats.players,2,30],['strikes','累計出擊次數',stats.strikes,6,60]]){
    const done=stats.completed.includes(key);
    const row=node('div',null,'ted-social-row');
    const claim=button(done?'全會已領取':'領取 '+points+' 公會點數',()=>update(key));
    claim.disabled=done||value<max;
    row.append(node('span',title+' '+value+' / '+max,'ted-social-main'),claim);
    box.append(row,progress(title,value,max));
   }
   box.append(node('p','公會技能 ・ 達標後全員自動生效','ted-box-title'),
    node('p',(stats.points>=50?'✓ ':'🔒 ')+'Lv.2 齊心 ・ 限時世界王每擊 +3,000'),
    node('p',(stats.points>=350?'✓ ':'🔒 ')+'Lv.4 決勝 ・ 每場第三擊再 +10,000'),
    button('更新進度',()=>update()));
  }catch(e){unavailable(box,e,()=>update())}
 }
 await update();
}
export function worldRally(box,client,notify){
 let state,received=0,loading=false,stopped=false,lastRead=0,clock,fight;
 function tick(){
  if(stopped||loading||!state||!box.isConnected||document.hidden)return;
  const elapsed=Date.now()-received;
  const status=rallyStatus(state,elapsed);
  clock.textContent=(status.open?'距結束 ':status.won?'已擊破 ・ 距下場 ':'已結束 ・ 距下場 ')+status.countdown;
  fight.disabled=!status.open||state.used>=3;
  if((status.open&&Date.now()-lastRead>=20000)||!status.seconds||
     (rallyStatus(state).open&&!status.open))void update();
 }
 async function update(attack=false){
  if(loading||stopped)return;
  loading=true;
  box.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{
   const args=attack?{p_slot:state.slot,p_attempt:state.used+1}:{};
   const result=await client.rpc('world_rally',args);
   if(stopped||!box.isConnected)return;
   state=result;received=lastRead=Date.now();
   const s=state;
   clock=node('strong');
   fight=button('出擊 ・ 剩 '+(3-s.used)+' 次',()=>update(true));
   box.replaceChildren(node('b','限時世界王 ・ '+s.title),node('p','台灣時間每日 12:00、20:00 開戰 30 分鐘，每場另有 3 次出擊。','ted-row-meta'),
    node('p',taipei(s.slot)+' 場 ・ 下場 '+taipei(s.next)),clock,
    node('p','全服傷害 '+number(s.damage)+' / '+number(s.hp)+' ・ 個人 '+number(s.mine)),
    progress('全服累積傷害',s.damage,s.hp),node('p','每擊 30,000，另計公會技能。擊破後參與者可至信箱領取 100 卡普拉與節慶扭蛋 ×1。','ted-row-meta'));
   const buttons=node('div',null,'ted-prog-tabs');
   buttons.append(fight,button('重新整理',()=>update()));box.append(buttons);
   if(s.lastHit)box.append(node('p','本次造成 '+number(s.lastHit)+' 傷害。'));
   if(s.damage>=s.hp&&s.mine>0)notify();
   for(const [label,rows] of [['個人',s.players],['公會',s.guilds]]){
    const group=node('details');group.open=rows.length>0&&rows.length<=5;
    group.append(node('summary',label+'傷害榜 ・ 本場前 20 名'));
    if(!rows.length)group.append(node('p','暫無出擊紀錄','ted-row-meta'));
    rows.forEach((r,i)=>{
     const line=node('div',null,'ted-social-row');
     line.append(node('span',(i+1)+'. '+r.name,'ted-social-main'),node('span',number(r.damage)));
     group.append(line);
    });
    box.append(group);
   }
  }catch(e){
   state=null;
   if(!stopped)unavailable(box,e,()=>update());
  }finally{loading=false;tick()}
 }
 void update();
 const timer=setInterval(tick,1000);
 return ()=>{stopped=true;clearInterval(timer)};
}
