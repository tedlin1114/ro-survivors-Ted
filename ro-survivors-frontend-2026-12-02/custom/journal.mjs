// Account-wide kill records come from achievements. Reports stay on this device.
const fmt=n=>Math.round(n||0).toLocaleString('zh-TW');
const n0=n=>Number.isFinite(n)&&n>0?n:0;
const elements={water:'水',fire:'火',earth:'地',wind:'風',shadow:'暗',holy:'聖',neutral:'無',ghost:'念',undead:'不死',poison:'毒'};
const sizes={small:'小型',medium:'中型',large:'大型'};
const ranks={mvp:'MVP',mini:'小王',regular:'一般'};
const pageSize=10;

export function catalog({monsters,traits,stages,scripts,floors,gear,cards,kills,translate,cardName,itemName}){
  const zones=new Map();
  const add=(id,place)=>{
    if(!monsters[id]||!place)return;
    if(!zones.has(id))zones.set(id,new Set());
    zones.get(id).add(place);
  };
  for(const stage of stages){
    const script=scripts[stage.id];
    for(const id of stage.monsters??[])add(id,stage.name);
    for(const wave of script?.waves??[])for(const id of wave.pool??[])add(id,stage.name);
    for(const boss of [...(stage.minis??[]),stage.mvp,...(script?.bosses??[])])add(boss?.id,stage.name);
  }
  for(const f of floors)for(const id of [...f.pool,f.boss])add(id,'深淵湖 · '+f.title);
  const result=[];
  for(const [id,mob] of Object.entries(monsters)){
    if(mob.t3||(!zones.has(id)&&!gear[id]&&!cards[id]&&!kills[id]))continue;
    const drops=[...new Set((gear[id]??[]).filter(x=>x.rate>0).map(x=>x.id))];
    const card=cards[id], name=translate(mob.name??id);
    const row={id,name,level:mob.level,rank:ranks[mob.boss]?mob.boss:'regular',
      element:elements[traits[id]?.element],size:sizes[traits[id]?.size],kills:n0(kills[id]),
      locations:[...(zones.get(id)??[])],card,cardName:card?cardName(card):'',
      drops:drops.map(item=>({id:item,name:itemName(item)}))};
    row.search=[name,id,...row.locations,row.cardName,card,...row.drops.flatMap(x=>[x.name,x.id])].join(' ').toLowerCase();
    result.push(row);
  }
  return result.sort((a,b)=>a.level-b.level||a.id.localeCompare(b.id));
}

export function filterCatalog(rows,query,filter){
  const words=query.toLowerCase().trim().split(/\s+/);
  return rows.filter(row=>(filter==='all'||filter===row.rank||filter==='unseen'&&!row.kills||filter==='cards'&&row.card)
    &&words.every(word=>row.search.includes(word)));
}

export function summarizeRun(game,win,skillName,stage,now=Date.now()){
  const damage=[];
  for(const [id,parts] of game.dmgLog??[]){
    let amount=0;
    for(const n of parts.values())amount+=n0(n);
    if(amount>0)damage.push({name:skillName(id),amount});
  }
  damage.sort((a,b)=>b.amount-a.amount);
  const total=damage.reduce((sum,d)=>sum+d.amount,0);
  if(damage.length>12){
    const rest=damage.splice(11);
    damage.push({name:'其他技能',amount:rest.reduce((sum,d)=>sum+d.amount,0)});
  }
  const fatal=!win&&game.hp<=0?game.lastFatal:null;
  const mode=game.trialFloor?.attempt?.rift?'地城':game.trialFloor?'試煉':game.seedChallenge?'種子挑戰':game.coop||game.standaloneParty?'組隊':'單人';
  const cycle=game.ngCycle??1;
  return {at:now,stage,mode,cycle,win:!!win,time:n0(game.time),kills:n0(game.kills),total,
    dps:total/Math.max(1,n0(game.time)),taken:n0(game.taken),damage,
    fatal:fatal?{name:fatal.name,amount:n0(fatal.amount)}:null,
    sources:Object.entries(game.incoming??{}).sort((a,b)=>b[1]-a[1]).slice(0,4)};
}
export function reports(storage,key){
  try{
    const rows=JSON.parse(storage.getItem(key));
    return Array.isArray(rows)?rows.filter(r=>Number.isFinite(r?.at)&&Array.isArray(r.damage)&&Array.isArray(r.sources)).slice(0,20):[];
  }catch{return []}
}
export function recordRun(game,win,skillName,stage,storage=globalThis.localStorage){
  if(!game.journalKey||game.practice||game.reportRow)return;
  const row=summarizeRun(game,win,skillName,stage);
  game.reportRow=row;
  try{
    const rows=[row,...reports(storage,game.journalKey)].slice(0,20);
    storage.setItem(game.journalKey,JSON.stringify(rows));
  }catch{game.reportUnsaved=true}
}

function node(tag,text,cls){
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  if(cls)el.className=cls;
  return el;
}
function button(label,run,active){
  const el=node('button',label,'ro-btn small');
  el.type='button';el.onclick=run;
  if(active!=null)el.setAttribute('aria-pressed',String(active));
  return el;
}
function optionList(values,label){
  const sel=node('select');sel.setAttribute('aria-label',label);
  for(const [key,text] of values)sel.add(new Option(text,key));
  return sel;
}
function drawCatalog(body,api){
  const rows=catalog(api.bestiary());
  const inputs=node('div',null,'journal-filters'), search=node('input');
  search.type='search';search.placeholder='搜尋魔物、地圖、裝備或卡片';search.setAttribute('aria-label',search.placeholder);
  const filter=optionList([['all','全部魔物'],['unseen','尚未擊殺'],['cards','可掉卡片'],['mvp','MVP'],['mini','小王'],['regular','一般']],'魔物類型');
  inputs.append(search,filter);
  const count=node('small'),grid=node('div',null,'journal-grid'),list=node('div',null,'journal-list'),detail=node('section',null,'journal-info');
  grid.append(list,detail);body.append(inputs,count,grid);
  let page=0;
  function inspect(row){
    detail.replaceChildren();
    const head=node('div',null,'journal-mob');
    const url=api.portrait(row.id);
    if(url){const image=node('img');image.src=url;image.alt='';head.append(image)}
    const title=node('div');
    title.append(node('strong',row.name),node('div',[ranks[row.rank],row.level?'Lv.'+row.level:null,row.element?row.element+'屬性':null,row.size].filter(Boolean).join(' · ')));
    head.append(title);detail.append(head,node('p','累計擊殺 '+fmt(row.kills)+' 隻'));
    detail.append(node('b','出沒地點'),node('p',row.locations.join('、')||'特殊出現，未列入固定關卡'));
    detail.append(node('b','卡片'),node('p',row.card?row.cardName+' #'+row.card:'未列出專屬卡片'));
    detail.append(node('b','可能掉落的裝備'),node('p',row.drops.map(d=>d.name).join('、')||'沒有固定裝備掉落'));
    detail.scrollTop=0;
  }
  function draw(){
    const matches=filterCatalog(rows,search.value,filter.value);
    count.textContent='帳號已擊殺 '+rows.filter(r=>r.kills).length+' / '+rows.length+' 種　符合 '+matches.length+' 種';
    const current=matches.slice(page*pageSize,(page+1)*pageSize);
    list.replaceChildren();detail.replaceChildren();
    if(!current.length){detail.textContent='找不到符合的魔物，請更換關鍵字。';return}
    const nav=node('div',null,'journal-pager');
    const prev=button('‹',()=>{page--;draw()}),next=button('›',()=>{page++;draw()});
    prev.disabled=!page;next.disabled=(page+1)*pageSize>=matches.length;
    prev.setAttribute('aria-label','上一頁');next.setAttribute('aria-label','下一頁');
    nav.append(prev,node('span',(page+1)+' / '+Math.ceil(matches.length/pageSize)),next);list.append(nav);
    for(const row of current){
      const b=button(row.name,()=>{
        for(const el of list.querySelectorAll('[aria-pressed]'))el.setAttribute('aria-pressed',String(el===b));
        inspect(row);
      },row===current[0]);
      list.append(b);
    }
    inspect(current[0]);list.scrollTop=0;
  }
  search.oninput=filter.onchange=()=>{page=0;draw()};draw();
}

export function drawDamage(body,row){
  for(const {name,amount} of row.damage){
    const line=node('div',null,'journal-skill');
    const share=100*amount/Math.max(1,row.total);
    const bar=node('progress');bar.value=amount;bar.max=row.total;bar.setAttribute('aria-label',name);
    line.append(node('span',name),node('b',fmt(amount)+' · '+share.toFixed(1)+'%'),bar);
    body.append(line);
  }
  if(!row.damage.length)body.append(node('p','本場沒有造成傷害。'));
}
export function previousRun(rows,index){
  const r=rows[index];
  return rows.slice(index+1).find(old=>old.stage===r.stage&&old.mode===r.mode&&old.cycle===r.cycle);
}
function drawHistory(body,key){
  const rows=reports(localStorage,key);
  body.append(node('small','此裝置保留角色最近 20 場戰報，不含技能練習。'));
  if(!rows.length){body.append(node('p','完成第一場戰鬥後，即可在此比較表現。'));return}
  const select=optionList(rows.map((r,i)=>[i,new Date(r.at).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})+' · '+r.stage+' · '+(r.win?'通關':'未通關')]),'選擇戰報');
  const panel=node('section',null,'journal-info');
  function render(){
    const i=Number(select.value),row=rows[i],prev=previousRun(rows,i);
    const delta=(n,p)=>(n>p?'+':'')+fmt(n-p);
    panel.replaceChildren(node('strong',row.stage+' · '+row.mode+' · 第 '+row.cycle+' 周目'));
    panel.append(node('p',fmt(row.time)+' 秒　擊殺 '+fmt(row.kills)+'　承傷 '+fmt(row.taken)));
    panel.append(node('b','總輸出 '+fmt(row.total)+'　DPS '+fmt(row.dps)));
    if(prev)panel.append(node('p','與上次同關卡、模式及周目相比　DPS '+delta(row.dps,prev.dps)+'　承傷 '+delta(row.taken,prev.taken),'journal-delta'));
    if(row.fatal)panel.append(node('p','致命一擊　'+row.fatal.name+' −'+fmt(row.fatal.amount),'journal-fatal'));
    if(row.sources.length)panel.append(node('p','主要承傷來源　'+row.sources.map(([name,n])=>name+' '+fmt(n)).join('、')));
    drawDamage(panel,row);
  }
  select.onchange=render;body.append(select,panel);render();
}
export function openJournal(api,id,modal,start='monsters'){
  const {dialog,body,actions}=modal('冒險手冊');
  dialog.classList.add('ted-journal');
  actions.firstChild.textContent='關閉';
  const nav=node('nav'),page=node('div',null,'journal-page');
  function draw(tab){
    nav.replaceChildren(button('魔物圖鑑',()=>draw('monsters'),tab==='monsters'),button('歷史戰報',()=>draw('reports'),tab==='reports'));
    page.replaceChildren();
    if(tab==='reports')drawHistory(page,api.journalKey(id));else drawCatalog(page,api);
  }
  body.append(nav,page);draw(start);
}
