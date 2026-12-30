import {tracks,missions,completed,progress,passRewards,claim,looks,wear,enter,ticket,riftSpec,
  resolveRift,events,legends,forgeCost,forge,weaponPower} from './adventure-core.mjs';

function node(tag,text,cls){
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  if(cls)el.className=cls;
  return el;
}
function prize(r){
  return [r.kafra&&r.kafra+' 卡普拉',r.dust&&r.dust+' 卡塵',r.shards&&r.shards+' 星核碎片',
    r.title!=null&&'稱號「'+looks[r.title][1]+'」',r.cape!=null&&looks[r.cape][0]].filter(Boolean).join('、');
}
function gauge(value,max){
  const bar=node('progress');bar.max=max;bar.value=value;
  bar.setAttribute('aria-label',value+' / '+max);
  return bar;
}

// The 3D world only draws textures for upright actor layers. Reuse one small
// pixel-art texture per season across wardrobe changes and room transitions.
const capes=new Map();
function mantle(id,Sprite){
  if(capes.has(id))return new Sprite(capes.get(id));
  const [,,cloth,trim]=looks[id];
  const canvas=document.createElement('canvas');
  canvas.width=56;canvas.height=42;
  const ctx=canvas.getContext('2d');
  const color=n=>'#'+n.toString(16).padStart(6,'0');
  ctx.translate(28,0);
  const fabric=ctx.createLinearGradient(0,0,0,42);
  fabric.addColorStop(0,color(cloth));fabric.addColorStop(.48,color(cloth));fabric.addColorStop(1,'#25234c');
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    const polygon=(fill,coords,edge)=>{
      ctx.fillStyle=fill;ctx.beginPath();
      for(const [x,y] of coords)ctx.lineTo(x,y);
      ctx.closePath();ctx.fill();
      if(edge){ctx.strokeStyle=edge;ctx.lineWidth=1.5;ctx.stroke()}
    };
    polygon(fabric,[[0,1],[11,3],[16,8],[20,22],[26,32],[19,31],[15,39],[0,35]],color(trim));
    polygon('#130e3c66',[[9,8],[18,31],[15,37],[10,27]]);
    polygon('#ffffff38',[[14,7],[19,23],[24,30],[20,29]]);
    polygon(color(trim),[[2,4],[12,4],[17,11],[11,8],[3,9]]);
    polygon(color(trim),[[16,14],[17,19],[20,21],[17,22],[16,27],[15,22],[12,21],[15,19]]);
    ctx.fillStyle='white';ctx.fillRect(15,20,2,2);
    ctx.restore();
  }
  ctx.fillStyle=color(trim);
  ctx.beginPath();
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4,r=j%2===0?8:2.5;
    ctx.lineTo(Math.cos(a)*r,16+Math.sin(a)*r*1.3);
  }
  ctx.fill();
  ctx.fillStyle='#fff';ctx.fillRect(-1,14,2,4);
  const sprite=Sprite.from(canvas,true);
  capes.set(id,sprite.texture);
  return sprite;
}
export function dress(player,state,Sprite){
  if(player.seasonCape){player.seasonCape.destroy();player.seasonCape=null}
  if(!looks[state?.cape])return;
  const cape=mantle(state.cape,Sprite);
  cape.anchor.set(.5,1);cape.scale.set(1.22,1.1);cape.y=-1;
  player.view.addChildAt(cape,0);player.seasonCape=cape;
}
export function positionCape(player){
  const cape=player?.seasonCape;
  if(!cape||cape.parent!==player.view)return;
  const dir=player.sprite.dir;
  const back=dir>=3&&dir<=5;
  if(back!==cape.back){
    cape.back=back;
    player.view.setChildIndex(cape,back?player.view.children.length-1:0);
  }
  cape.x=dir===2||dir===3?6:dir===5||dir===6?-6:0;
  cape.visible=!player.dead&&(!player.sitting||!!player.ride);
}
export function openAdventure(api,id,modal,ready,initial='day'){
  ready();
  const {dialog,body,actions}=modal('冒險手冊');
  dialog.classList.add('adventure-book');
  actions.firstChild.textContent='關閉';
  const nav=node('nav'),content=node('section'),notice=node('div',null,'adventure-note');
  notice.setAttribute('role','status');
  body.append(nav,notice,content);
  let tab=initial;
  function button(label,fn,disabled=false){
    const b=node('button',label,'ro-btn small');
    b.type='button';b.disabled=disabled;
    b.onclick=()=>{
      if(!dialog.open||!b.isConnected)return;
      try{ready();notice.textContent='';fn()}
      catch(error){notice.textContent=error.message;draw()}
    };
    return b;
  }
  function change(fn){
    const account=api.account(),hero=api.character(id);
    if(!hero||api.currentCharId()!==id)throw Error('角色已變更，請重新開啟。');
    const text=fn(account,hero);
    api.saveAccount(account);
    notice.textContent=text??'';
    draw();
  }
  function row(title,detail,action,bar){
    const line=node('div',null,'adventure-row'),label=node('div');
    label.append(node('strong',title));
    if(detail)label.append(node('small',detail));
    if(bar)label.append(bar);
    line.append(label);if(action)line.append(action);
    content.append(line);
  }
  function draw(reset=false){
    const a=api.account(),s=progress(a),hero=api.character(id);
    nav.replaceChildren();content.replaceChildren();
    for(const [key,label] of Object.entries({day:'每日',week:'每週',pass:'通行證',rift:'地城',forge:'傳說'})){
      const b=button(label,()=>{tab=key;draw(true)});
      b.setAttribute('aria-pressed',String(tab===key));nav.append(b);
    }
    if(reset)content.scrollTop=0;
    const header=(title,description)=>content.append(node('h2',title),node('p',description));
    const reward=(period,index,prizeItem,earned)=>{
      const {key,claimed}=s[period];
      const got=claimed.includes(index);
      const label=period==='pass'?'Lv.'+(index+1):(index+1)*20+' 活躍';
      row(label+' · '+prize(prizeItem),null,button(got?'已領取':earned?'領取':'未達成',()=>
        change(a=>'已領取 '+prize(claim(a,period,key,index))),got||!earned));
    };
    if(tab==='day'||tab==='week'){
      const weekly=tab==='week',n=completed(s,tab),{key,stats}=s[tab];
      header('活躍度 '+n*20+' / 60', '台灣時間每'+(weekly?'週一':'日')+' 00:00 更新。每項完成自動獲得 '+(weekly?80:20)+' 通行證經驗。練習與未滿 15 秒的敗場不計。');
      for(const m of missions(tab,key)){
        const value=Math.min(m.goal,stats[m.stat]??0);
        row(m.label+' '+value+' / '+m.goal+' '+m.unit,null,node('b',value===m.goal?'達成':'進行中'),gauge(value,m.goal));
      }
      tracks[tab].forEach((r,i)=>reward(tab,i,r,n>i));
    }else if(tab==='pass'){
      const {key,xp}=s.pass;
      const end=new Date(Date.UTC(2026,0,5)+(key+1)*28*86400000).toISOString().slice(0,10);
      header('免費通行證 · Lv.'+Math.min(8,Math.floor(xp/100))+' / 8','每日與每週任務累積經驗。'+end+' 台灣時間 00:00 換季，未領獎勵重置，收藏永久保留。');
      content.append(node('strong',xp+' 經驗'),gauge(xp,800));
      for(const kind of ['title','cape'])for(const style of s[kind+'s']){
        row(looks[style][kind==='cape'?0:1],'全帳戶共用',button(s[kind]===style?'卸下':'穿戴',()=>{
          change(a=>wear(a,kind,style));api.refreshStyle(id);
        }));
      }
      passRewards(key).forEach((r,i)=>reward('pass',i,r,xp>=(i+1)*100));
    }else if(tab==='rift'){
      const r=s.rift;
      header('星隙地城 · 單人','三間隨機房，25% 機率遭遇隱藏頭目。每間重新整備，離開或陣亡可重試當前房間。');
      if(!r){
        row('星核寶箱','全通獲得 3 星核碎片，擊敗隱藏頭目加倍。',button('建立地城',()=>change(a=>{enter(a,id)})));
        return;
      }
      const token=ticket(r),spec=riftSpec(r);
      const choose=action=>change(a=>{
        const result=resolveRift(a,token,action);
        return result?'獲得 '+prize(result):'';
      });
      if(r.id!==id)row('其他角色探索中','請換回原角色，或放棄本趟地城。');
      else if(r.phase==='fight'){
        row(spec.title,spec.objective+(r.buff!==null?' · '+events[r.buff][1]:''),button('進入戰鬥',()=>{
          if(!api.canEnterRift())throw Error('請先離開隊伍或等候載入完成。');
          dialog.close();api.startRift(id,token);
        }));
      }else if(r.phase==='event'){
        const [title,bless,take]=events[spec.event];
        row(spec.title+' 通關 · '+title,'選擇一項，祝福只在下一間生效。');
        row(bless,null,button('祝福',()=>choose('bless')));
        row(take,null,button('收下',()=>choose('take')));
      }else{
        row(r.room===3?'隱藏寶箱':'星核寶箱','通關獎勵已保存',button('開啟寶箱',()=>choose('open')));
        return;
      }
      content.append(button('放棄本趟',()=>{if(confirm('確定放棄這趟地城的進度？'))choose('abandon')}));
    }else{
      const uid=hero?.equipped.weapon,base=a.inventory.find(i=>i.uid===uid);
      const active=hero&&weaponPower(hero);
      header('傳說工坊 · '+s.shards+' 星核碎片','每次消耗 '+forgeCost+' 碎片，以主手為藍本打造一件角色專屬傳說武器。保留原裝備，強化與卡片不複製。到角色背包換上主手後，單人一般戰鬥及試煉生效。');
      row(base?api.itemName(base):'請先裝備主手武器',active?'生效中 · '+active.skill:'碎片來自任務、通行證與地城寶箱。');
      for(const [kind,skill] of Object.entries(legends)){
        row(skill.name+' · '+skill.skill,skill.text,button('打造',()=>{
          if(confirm('消耗 '+forgeCost+' 星核碎片打造「'+skill.name+'」？'))change((account,character)=>{
            const item=forge(account,character,uid,kind,base=>api.makeLegend(base,character));
            return '已放入背包並上鎖 · '+api.itemName(item);
          });
        },!base||base.unid||s.shards<forgeCost));
      }
    }
  }
  draw();
}

// Reuse the plaza's walking, proximity prompt and dialogue controls.
export function installActivityGuide(plaza,dialog,actions,sheet='npc_jester'){
  const name='活動嚮導';
  const talk=()=>{
    if(plaza.menuOpen()||document.querySelector('dialog[open]'))return;
    dialog(name,'<p class="guide-greeting">歡迎來到普隆德拉！想參加哪個活動？</p><p>每日、每週任務與免費通行證，都能在冒險手冊裡查看。</p>',[
      {label:'離開'},
      {label:'每日種子',run:actions.seed},
      ...(actions.bossTrial?[{label:'限時世界王',run:actions.bossTrial}]:[]),
      {label:'節慶扭蛋',run:actions.festival},
      ...(actions.mountGacha?[{label:'坐騎扭蛋',run:actions.mountGacha}]:[]),
      {label:'星隙地城',run:actions.rift},
      {label:'冒險手冊',run:actions.book},
      {label:'廣場活動',primary:true,run:actions.activities}
    ]);
  };
  plaza.addNpc('activity-guide',sheet,name,'與活動嚮導交談',135,495,1,talk);
  makeNpcTouchable(plaza,'activity-guide');
}
export function makeNpcTouchable(plaza,id){
  const guide=plaza.npcs.find(n=>n.id===id);
  if(!guide)return;
  // Stop close enough that the next space-bar press still targets the guide.
  guide.approachDistance=42;
  const label=guide.label;
  label.classList.add('activity-guide');
  label.setAttribute('role','button');
  label.setAttribute('aria-label',guide.action);
  label.tabIndex=0;
  const approach=()=>{
    if(plaza.menuOpen()||document.querySelector('dialog[open]'))return;
    plaza.moveTo(guide.x,guide.y);
  };
  // A tap on the upper body can otherwise pick the ground behind the NPC.
  const hit=plaza.addLabel('','guide-sprite-hit');
  hit.setAttribute('aria-hidden','true');
  hit.onclick=label.onclick=approach;
  guide.positionHit=top=>{
    const feet=plaza.world3d.project(guide.x,guide.y);
    const h=Math.max(36,Math.round(feet.y-top.y));
    hit.style.transform='translate('+Math.round((top.x+feet.x)/2)+'px,'+Math.round(feet.y)+'px) translate(-50%,-100%)';
    hit.style.height=h+'px';
  };
  label.onkeydown=event=>{
    if(event.key!=='Enter'&&event.key!==' ')return;
    event.stopPropagation();event.preventDefault();
    if(!event.repeat)approach();
  };
}

export function mountPlazaShortcuts(plaza){
  const menu=document.getElementById('lobby-place');
  const trigger=menu.querySelector('summary');
  const close=()=>{
    if(plaza.channelList)plaza.closeChannels();
    menu.open=false;
  };
  const outside=e=>{if(menu.open&&!menu.contains(e.target))close()};
  const select=e=>{
    if(e.target.closest('#lobby-quick,#lobby-adventure'))close();
  };
  const keys=e=>{
    if(menu.contains(e.target)&&(e.key==='Enter'||e.key===' '))e.stopPropagation();
    if(e.key==='Escape'&&menu.open){
      e.preventDefault();e.stopPropagation();close();trigger.focus();
    }
  };
  menu.addEventListener('click',select,true);
  document.addEventListener('keydown',keys);
  document.addEventListener('pointerdown',outside,true);
  document.addEventListener('focusin',outside);
  plaza.cleanup.push(()=>{
    close();
    menu.removeEventListener('click',select,true);
    document.removeEventListener('keydown',keys);
    document.removeEventListener('pointerdown',outside,true);
    document.removeEventListener('focusin',outside);
  });
}
