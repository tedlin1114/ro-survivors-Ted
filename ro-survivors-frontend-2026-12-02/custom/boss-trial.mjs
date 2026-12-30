import {simulateWorldBossAssault,guildLevelInfo} from './online-core.mjs';
import {raceDayKey} from './companions-core.mjs';

const waves=15,interval=2000;
const localKey='ro-survivors-ted.boss-practice.v1';
const fallback={title:'世界王・巴風特',boss_key:'baphomet'};
export function startTrial(power){
  return {power,wave:0,lane:1,hp:5,combo:0,perfect:0,damage:0,done:false};
}
export function warning(wave){
  const gold=[0,2,1,2,0,1,0,2,0,1,2,1,0,1,2][wave];
  const red=(gold+1+wave%2)%3;
  return {gold,red,double:wave>=10||wave%3===2};
}
// Resolve every elapsed wave before accepting a move, even in a background tab.
export function advanceTrial(game,elapsed){
  while(!game.done&&elapsed>=(game.wave+1)*interval){
    const {gold,red,double}=warning(game.wave);
    const perfect=game.lane===gold,hit=!perfect&&(double||game.lane===red);
    if(hit){game.hp--;game.combo=0}
    else game.combo=Math.min(5,game.combo+1);
    if(perfect)game.perfect++;
    const factor=(hit ? .35 : perfect ? 1.12 : .85)*(1+.04*game.combo);
    const gain=Math.min(50000000-game.damage,Math.round(game.power*factor/waves));
    game.damage+=gain;
    game.last={gain,hit,perfect};
    game.wave++;
    game.done=game.hp===0||game.wave===waves;
  }
}
export function practiceBoard(storage,hero,damage=0,day=raceDayKey()){
  let data;
  try{data=JSON.parse(storage.getItem(localKey))}catch{}
  const rows=data?.day===day&&Array.isArray(data.rows)?data.rows.filter(r=>
    typeof r?.name==='string'&&typeof r.id==='string'&&Number.isSafeInteger(r.damage)&&r.damage>0&&r.damage<=50000000):[];
  if(damage>0){
    const row=rows.find(r=>r.id===hero.id);
    if(row){row.damage=Math.max(row.damage,damage);row.name=hero.name}
    else rows.push({id:hero.id,name:hero.name,damage});
    rows.sort((a,b)=>b.damage-a.damage);rows.splice(15);
    storage.setItem(localKey,JSON.stringify({day,rows}));
  }
  return rows;
}

function el(tag,text,cls){
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  if(cls)n.className=cls;
  return n;
}
function button(text,fn,primary=false){
  const b=el('button',text,'ro-btn small'+(primary?' primary':''));
  b.type='button';b.onclick=fn;return b;
}
const fmt=n=>Number(n).toLocaleString('zh-TW');

export function openBossTrial({api,modal,hero,client,userId,sessionId,notify}){
  const {dialog,body,actions}=modal('世界王 · 限時討伐');
  dialog.classList.add('boss-trial');
  const close=actions.firstChild;
  let serial=0,timer,move;
  const stop=()=>{clearInterval(timer);move=null;serial++};
  dialog.addEventListener('close',stop,{once:true});
  dialog.addEventListener('keydown',e=>{
    if(!move)return;
    const key={ArrowLeft:-1,ArrowRight:1}[e.key];
    if(key){e.preventDefault();move(null,key)}
    if(['1','2','3'].includes(e.key))move(Number(e.key)-1);
  });
  function arena(boss){
    const scene=el('div',null,'boss-scene'),pic=el('img');
    pic.alt=boss.title;pic.src=api.portrait(boss.boss_key)||api.portrait('baphomet');
    scene.append(pic,el('b',boss.title));return scene;
  }
  function table(label,rows){
    const box=el('section',null,'boss-ranking');
    box.append(el('b',label));
    if(!rows.length)box.append(el('p','還沒有成績，來挑戰第一名！'));
    let place=0;
    rows.forEach((r,i)=>{
      if(!i||rows[i-1].damage!==r.damage)place=i+1;
      const line=el('div');
      line.append(el('span','#'+place+'　'+(r.username||r.name||'冒險者')),el('b',fmt(r.damage)));
      box.append(line);
    });
    return box;
  }
  function available(){
    return dialog.open&&api.currentCharId()===hero.id&&api.character(hero.id)&&!api.game();
  }
  async function menu(message=''){
    stop();
    const revision=serial;
    close.textContent='離開';close.onclick=()=>dialog.close();
    const note=el('div',message,'boss-note');note.setAttribute('role','status');
    const view=el('div'),board=el('div'),status=el('p',client?'讀取全服戰況中…':'登入雲端帳號可挑戰全服世界王。');
    let boss=fallback;
    view.append(arena(boss));
    body.replaceChildren(note,view,el('p','本機練習固定挑戰巴風特，不耗次數。30 秒共 15 波。點選左、中、右區域移動，或用方向鍵。躲開紅區，站在金色弱點可追擊。被擊中 5 次即結算。'),status,board);
    const practice=button('本機練習',()=>fight(fallback,false,null));
    actions.replaceChildren(close,practice);
    try{body.append(table('今日練習榜 · 本機角色最高傷害',practiceBoard(localStorage,hero)))}catch{}
    body.scrollTop=0;
    if(!client){if(userId)status.textContent='目前僅提供本機練習。';return}
    try{
      const [state,guild]=await Promise.all([client.getWorldBossState(),client.getMyGuildMembership().catch(()=>null)]);
      if(revision!==serial||!dialog.open||sessionId()!==userId)return;
      if(!state?.boss?.id)throw Error();
      boss=state.boss;
      const left=Math.max(0,(state.maxAttempts??3)-(state.attemptsUsed??0));
      view.replaceChildren(arena(boss));
      status.textContent='全服 HP '+fmt(boss.current_hp)+' / '+fmt(boss.max_hp)+' · 與一般出擊共用次數，今日剩 '+left+' 次。結算送出傷害後計次，擊破獎勵至信箱領取。';
      const online=button(left?'全服挑戰 · 1 次':'今日已用完',()=>fight(boss,true,guild?.guild),true);
      online.disabled=!left;
      actions.append(online);
      board.append(table('本期全服傷害榜 · 累計前 15 名',state.ranking??[]));
    }catch{
      if(revision===serial)status.textContent='全服戰況暫時無法取得，可先本機練習。';
    }
  }
  function fight(boss,online,guild){
    if(!available()||online&&userId!==sessionId())return dialog.close();
    stop();
    const revision=serial;
    const current=api.character(hero.id);
    const base=simulateWorldBossAssault(current,api.scoreCharacter,{
      ngCycle:api.account().ngUnlocked??1,guildLevel:guild?guildLevelInfo(guild.points).level:0,
      battle:guild?.battle??0,rng:()=>.5
    });
    const game=startTrial(base.damage);
    const scene=arena(boss),hud=el('output'),bar=el('progress'),lanes=el('div',null,'boss-lanes');
    bar.max=interval;bar.setAttribute('aria-label','本波倒數');
    const feedback=el('span',null,'boss-impact');
    scene.append(feedback);
    const avatar=el('img');avatar.alt='你';
    const job=api.baseJob(current.job);
    const classes=['swordsman','mage','thief','archer','acolyte','merchant','gunslinger','ninja','taekwon'];
    avatar.src='assets/camp/'+(classes.includes(job)?job:'swordsman')+'.png';
    const buttons=['左','中','右'].map((label,i)=>{
      const b=button('',()=>move?.(i));
      b.append(el('b',label),el('span'));b.className='boss-lane';lanes.append(b);return b;
    });
    body.replaceChildren(scene,hud,bar,lanes,el('small','紅區受傷　·　金色追擊　·　倒數結束時判定'));
    actions.replaceChildren(close);
    close.textContent='撤退';close.onclick=()=>menu('已撤退，未提交成績。');
    const started=performance.now();
    let painted=-1;
    function draw(){
      if(painted===game.wave)return;
      painted=game.wave;
      if(game.last){
        const {gain,hit,perfect}=game.last;
        feedback.textContent=(hit?'受傷 −1 ♥':perfect?'弱點追擊':'閃避成功')+'　+'+fmt(gain);
        feedback.dataset.hit=String(hit);
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
          feedback.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:180});
      }
      const {gold,red,double}=warning(game.wave);
      buttons.forEach((b,i)=>{
        const danger=i!==gold&&(double||i===red);
        b.dataset.zone=i===gold?'gold':danger?'red':'safe';
        b.children[1].textContent=i===gold?'◆ 弱點':danger?'✕ 危險':'安全';
      });
    }
    function tick(lane,delta){
      if(revision!==serial||!dialog.open)return;
      const elapsed=performance.now()-started;
      advanceTrial(game,elapsed);
      if(game.done){
        clearInterval(timer);move=null;
        void finish();return;
      }
      if(lane!=null||delta)game.lane=lane??Math.min(2,Math.max(0,game.lane+delta));
      draw();
      if(avatar.parentNode!==buttons[game.lane]){
        buttons[game.lane].append(avatar);
        buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===game.lane)));
      }
      bar.value=interval-elapsed%interval;
      hud.textContent='♥ '+game.hp+'　'+Math.ceil((waves*interval-elapsed)/1000)+' 秒　傷害 '+fmt(game.damage)+'　連閃 '+game.combo;
    }
    async function finish(){
      const result=(game.hp?'限時結束':'倒下')+' · 傷害 '+fmt(game.damage)+' · 弱點 '+game.perfect+' 次';
      if(!online){
        try{practiceBoard(localStorage,current,game.damage)}
        catch{return menu(result+' · 無法保存練習成績')}
        return menu(result+' · 本機練習');
      }
      if(!available()||userId!==sessionId())return dialog.close();
      body.replaceChildren(el('p',result+' · 提交中…'));
      close.textContent='離開';close.onclick=()=>dialog.close();
      let message;
      try{
        const res=await client.submitWorldBossDamage({bossId:boss.id,damage:game.damage,charName:current.name,charJob:current.job});
        message=result+(res.defeated?' · 擊破成功，請至信箱領獎！':' · 已計入全服榜');
        notify();
      }catch{message=result+' · 未確認提交結果，請核對剩餘次數和排名。'}
      if(dialog.open&&revision===serial)void menu(message);
    }
    move=tick;tick();timer=setInterval(tick,50);
  }
  void menu();
}
