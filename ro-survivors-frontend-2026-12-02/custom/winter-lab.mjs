import { hats,openGift } from '../standalone-winter.js';

function el(tag,text,cls){
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(cls)node.className=cls;
  return node;
}
function button(text,fn){
  const node=el('button',text,'ro-btn small');node.type='button';node.onclick=fn;return node;
}
function select(host,title,entries){
  const label=el('label',title),node=el('select');
  for(const [value,name] of entries)node.add(new Option(name,value));
  label.append(node);host.append(label);return node;
}
function panel(modal,title){
  const ui=modal(title);ui.body.classList.add('winter-panel');return ui;
}
export function showActivities(modal,api,actions,enabled){
  const {body,dialog,actions:bar}=panel(modal,'廣場活動');
  const festival=el('section');body.append(festival);
  function draw(note=''){
    const account=api.account();
    const state=account.winter??={owned:[],gifts:0};
    festival.replaceChildren(el('h2','❄ 薑餅城雪夜祭'));
    const save=text=>{api.saveAccount(account);draw(text)};
    festival.append(el('p',enabled?'Lv.68–72 · 無入場門檻。擊敗頭目取得禮物，掛上許願襪可保證卡崙現身。卡崙寶寶寵物蛋基礎掉率 1%。':'活動未開放，仍可整理收藏。'));
    if(enabled)festival.append(button('雪夜祭出發',()=>{dialog.close();actions.winter()}));
    festival.append(el('p',`禮物 × ${state.gifts}　頭飾收藏 ${state.owned.length}/28　${state.sock?'已掛許願襪':''}`));
    const gift=button('開禮物',()=>{
      const id=openGift(state);if(id)save('獲得 '+actions.item(id));
    });gift.disabled=!state.gifts||state.owned.length>=hats.length;
    const sock=button('製作許願襪（3 份禮物）',()=>{
      if(state.gifts<3||state.sock)return;
      state.sock=true;state.gifts-=3;save('下次進場必定出現卡崙');
    });sock.disabled=state.gifts<3||state.sock;
    festival.append(gift,sock);
    if(state.owned.length){
      const picker=select(festival,'外觀',[[0,'還原裝備外觀'],...state.owned.map(id=>[id,actions.item(id)])]);
      picker.value=String(state.worn||0);
      picker.onchange=()=>{state.worn=Number(picker.value);save('已套用，下次進場顯示。')};
    }
    if(note)festival.append(el('strong',note));
  }
  draw();
  body.append(el('h2','技能測試場'),el('p','使用目前裝備與天賦。測試 5 分鐘，可提前結束，無經驗、掉寶或遠征存檔。'));
  const skill=select(body,'技能',actions.skills);
  if([...skill.options].some(o=>o.value===actions.defaultSkill))skill.value=actions.defaultSkill;
  const search=el('input');search.placeholder='搜尋技能名稱';
  skill.parentElement.before(search);
  search.oninput=()=>{
    const query=search.value.trim().toLowerCase();
    skill.replaceChildren(...actions.skills.filter(([key,name])=>(name+' '+key).toLowerCase().includes(query)).map(([key,name])=>new Option(name,key)));
    bar.lastElementChild.disabled=!skill.value;
  };
  const targets=select(body,'目標',[[1,'單體波利'],[6,'群體波利 ×6']]);
  const upgrades=select(body,'普通升級卡',Array.from({length:16},(_,i)=>[i,i+' 張']));
  const slots=[];
  for(const [key,name] of Object.entries({dish:'料理',elixir:'靈藥',potion:'藥水',blessing:'祝福',deity:'神祇'})){
    const box=el('input');box.type='checkbox';box.value=key;
    const label=el('label',name);label.prepend(box);body.append(label);slots.push(box);
  }
  bar.append(button('開始測試',()=>{dialog.close();actions.practice({skill:skill.value,count:+targets.value,cards:+upgrades.value,slots:slots.filter(b=>b.checked).map(b=>b.value)})}));
}
export function reportPractice(modal,game,skills,leave){
  const {body,actions,dialog}=panel(modal,'技能測試結果');
  const seconds=Math.max(.01,game.time);
  const rows=[...game.dmgLog].map(([key,log])=>[skills[key]?.name??key,[...log.values()].reduce((a,b)=>a+b,0)]);
  const total=rows.reduce((sum,row)=>sum+row[1],0);
  const text=[`${seconds.toFixed(1)} 秒 · ${game.practice.count} 個目標 · ${game.practice.applied} 張升級卡`,
    `總傷害 ${Math.round(total)} · DPS ${Math.round(total/seconds)}`,...rows.map(([name,n])=>name+'　'+Math.round(n))].join('\n');
  const out=el('textarea');out.readOnly=true;out.rows=6;out.value=text;body.append(out);
  actions.firstChild.textContent='返回廣場';
  actions.append(button('複製統計',async e=>{
    const btn=e.currentTarget;out.select();
    try{await navigator.clipboard.writeText(text);btn.textContent='已複製'}catch{btn.textContent=document.execCommand('copy')?'已複製':'請長按複製'}
  }));
  dialog.addEventListener('close',leave,{once:true});
}
export function showRefine(modal,api,smith,allowed){
  const {body,dialog,actions}=panel(modal,'連續精煉');
  const job=select(body,'職業',[['','全部職業'],...smith.jobs]);
  const slot=select(body,'部位',[['','全部部位'],...[...new Set(smith.list().map(i=>api.definition(i.itemId).slot))].map(k=>[k,api.slotLabel(k)])]);
  const search=el('input');search.placeholder='搜尋裝備、技能或詞條';body.append(search);
  const piece=select(body,'裝備',[]);
  const goal=select(body,'目標',Array.from({length:smith.max},(_,i)=>[i+1,'+'+(i+1)+' · '+smith.chance(i+1)+'%']));
  goal.value='4';
  const details=el('p'),status=el('strong');body.append(details,status);
  const start=button('開始精煉',run),stop=button('停止',()=>halt('已停止'));actions.append(start,stop);
  let timer;
  function halt(text){
    clearTimeout(timer);timer=null;stop.disabled=true;start.disabled=!piece.value;status.textContent=text;
  }
  const affixes=i=>api.formatAffixes(i.affixes??[],i).join(' ');
  function render(){
    const old=piece.value;piece.replaceChildren();
    for(const item of smith.list()){
      const def=api.definition(item.itemId);
      if(slot.value&&def.slot!==slot.value||job.value&&!smith.matches(item,job.value))continue;
      if(!(api.itemName(item)+' '+affixes(item)).toLowerCase().includes(search.value.trim().toLowerCase()))continue;
      piece.add(new Option(api.itemName(item),item.uid));
    }
    if([...piece.options].some(o=>o.value===old))piece.value=old;
    info();
  }
  function info(){
    const item=smith.list().find(i=>String(i.uid)===piece.value);
    halt('');
    details.textContent=item?smith.cost(item)+'　'+affixes(item):'無符合條件的裝備';
  }
  function run(){
    const uid=piece.value,target=+goal.value;
    if(timer)return;
    const read=()=>smith.list().find(i=>String(i.uid)===uid);
    const item=read();if(!item||target<=(item.refine??0))return halt('請選擇更高的目標');
    if(target>4&&!confirm(api.itemName(item)+' 將連續精煉至 +'+target+'。+5 起失敗會永久失去裝備、卡片及寶石，確定繼續？'))return;
    start.disabled=true;stop.disabled=false;
    let expected=item.refine??0;
    function step(){
      if(!dialog.open||document.hidden||!smith.active()||uid!==piece.value||!allowed())return halt('已停止，請確認視窗及雲端狀態');
      const before=read();
      if(!before||(before.refine??0)!==expected)return halt('裝備已變更，已停止');
      try{smith.attempt(before.uid)}catch(error){return halt('精煉已停止，請重新確認裝備及材料。')}
      const after=read();
      if(!after){render();return halt('精煉失敗，裝備已損毀')}
      if((after.refine??0)===expected)return halt('材料不足或裝備不可精煉');
      expected=after.refine;
      piece.selectedOptions[0].textContent=api.itemName(after);details.textContent=smith.cost(after)+'　'+affixes(after);
      if(expected>=target)return halt('完成精煉 +'+expected);
      status.textContent='已達 +'+expected;timer=setTimeout(step,700);
    }
    step();
  }
  for(const control of [slot,job,search])control.oninput=render;
  piece.onchange=goal.onchange=info;
  const abort=()=>halt('已停止');
  document.addEventListener('visibilitychange',abort);
  window.addEventListener('ro-save-replaced',abort);
  dialog.addEventListener('close',()=>{abort();document.removeEventListener('visibilitychange',abort);window.removeEventListener('ro-save-replaced',abort)},{once:true});
  render();
}
