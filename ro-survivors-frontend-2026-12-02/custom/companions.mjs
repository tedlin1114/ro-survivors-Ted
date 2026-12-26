import {mounts,eligibleMount,petSkill,sourceOf,starCosts,raiseStar} from './companions-core.mjs';

function el(tag,text,cls){
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(cls)node.className=cls;
  return node;
}
function portrait(src){
  const img=el('img');img.alt='';img.src=src;return img;
}
export function showCompanions(api,id,modal,ready,initial){
  ready();
  const {body,dialog,actions}=modal('寵物與坐騎');
  dialog.classList.add('pet-atlas');
  actions.firstChild.textContent='關閉';
  const nav=el('nav'),panel=el('section'),status=el('span');
  status.setAttribute('role','status');actions.prepend(status);
  body.append(nav,panel);
  let selected=api.petId(api.character(id)),busy=false;
  const button=(label,fn,disabled=false)=>{
    const b=el('button',label,'ro-btn small');b.type='button';b.disabled=disabled;
    b.onclick=async()=>{
      if(busy||!dialog.open)return;
      try{busy=true;ready();status.textContent='';await fn()}
      catch(e){status.textContent=e.message}
      finally{busy=false}
    };
    return b;
  };
  function page(index){
    for(const [i,b] of [...nav.children].entries())b.setAttribute('aria-pressed',String(index===i));
    panel.replaceChildren();panel.scrollTop=0;
    if(index===1)stable();else book();
  }
  function stable(){
    const account=api.account(),pets=api.pets(),s=account.stable??{owned:[],active:null};
    panel.append(el('p','收藏 '+s.owned.length+' / 3　·　全職業共用，噴泉廣場移速 +20%。離開廣場恢復職業外觀與戰鬥能力。'));
    for(const [key,m] of Object.entries(mounts)){
      const row=el('div',null,'stable-row'),desc=el('div'),active=s.active===key,owned=s.owned.includes(key);
      const available=owned||eligibleMount(account,pets,key);
      desc.append(el('b',m.name),el('small',owned?'已收藏':m.rule));
      const here=api.canRide(id);
      const act=button(!here?'回廣場使用':active?'下馬':owned?'騎乘':available?'領取並騎乘':'未解鎖',async()=>{
        status.textContent='正在整備…';
        await api.changeRide(id,active?null:key,s.active);
        status.textContent=active?'已下馬':'已騎乘 '+m.name;page(1);
      },!here||!available);
      row.append(portrait(api.portrait(m.sheet)),desc,act);
      row.classList.toggle('riding',active);panel.append(row);
    }
  }
  function book(){
    const pets=api.pets(),rows=api.petCatalog(),count=rows.filter(p=>pets[p.id]).length;
    const owned=el('select');owned.setAttribute('aria-label','收藏篩選');
    for(const label of ['全部','已擁有','未取得','進化'])owned.add(new Option(label,label));
    const query=el('input');query.type='search';query.placeholder='搜尋寵物或地圖';query.setAttribute('aria-label',query.placeholder);
    const tools=el('div',null,'atlas-search'),grid=el('div',null,'atlas-grid'),detail=el('article');
    tools.append(query,owned,el('b',count+' / '+rows.length));panel.append(tools,grid,detail);
    const show=p=>{
      selected=p.id;detail.scrollTop=0;
      for(const b of grid.children)b.setAttribute('aria-pressed',String(b.dataset.id===selected));
      const current=pets[selected],pet=api.account().companions?.[selected],stars=pet?.stars??0;
      const skill=petSkill(selected,pet?.branch,stars);
      detail.replaceChildren(el('h2',p.name+'　'+(current?'親密度 '+current.intimacy+' / 1000':'未取得')));
      detail.append(el('p',p.source),el('p','忠誠加成 · '+p.bonus));
      if(p.from&&!current)detail.append(el('p',p.progress||'可以進化了！'));
      const evolution=rows.find(other=>other.from===p.id);
      if(evolution)detail.append(el('p','可進化為 '+evolution.name+' · '+evolution.source));
      detail.append(el('p','培養 '+(pet?.rank??0)+' / 3　'+'★'.repeat(stars)+'☆'.repeat(3-stars)+'　'+(pet?.rank===3?'':'三階解鎖 · ')+skill.name+' · '+skill.text));
      const cost=starCosts[stars];
      if(current&&pet?.rank===3&&cost)detail.append(button('升星 · '+cost+' 卡塵',()=>{
        if(!confirm('消耗 '+cost+' 卡塵為'+p.name+'升星？'))return;
        const a=api.account();
        if(!api.pets()[p.id])throw Error('寵物狀態已更新。');
        raiseStar(a,p.id,stars);api.saveAccount(a);show(p);status.textContent='升星成功！';celebratePet(dialog);
      }));
      else if(current&&pet?.rank!==3)detail.append(el('small','在角色 → 寵物選擇同行，再到角色養成 → 寵物培養。'));
    };
    for(const p of rows)p.source=sourceOf(p,api.petName,p.locations,p.boss);
    const filter=()=>{
      const q=query.value.trim().toLowerCase();
      const shown=rows.filter(p=>(p.name+' '+p.source).toLowerCase().includes(q)&&
        [true,!!pets[p.id],!pets[p.id],!!p.from][owned.selectedIndex]);
      grid.replaceChildren();detail.replaceChildren();
      if(!shown.length){detail.append(el('p','沒有符合的寵物。'));return}
      for(const p of shown){
        const b=button('',()=>show(p));
        b.dataset.id=p.id;b.title=p.name;b.setAttribute('aria-label',p.name);
        b.classList.toggle('locked',!pets[p.id]);
        b.append(portrait(api.portrait(p.id+'_pet')),el('span',p.name));grid.append(b);
      }
      show(shown.find(p=>p.id===selected)??shown[0]);
      const focus=grid.querySelector('[aria-pressed=true]');
      grid.scrollTop=focus.offsetTop;
    };
    query.oninput=owned.onchange=filter;filter();
  }
  nav.append(button('寵物圖鑑',()=>page(0)),button('坐騎收藏',()=>page(1)));
  page(initial);
  return dialog;
}

export function mountActor(player,key,create){
  if(!key)return;
  const m=mounts[key],ride=create(m.sheet);
  ride.scale.set(m.scale);
  if(key==='frost')ride.tint=0x92d9ff;
  player.view.addChildAt(ride,player.view.getChildIndex(player.sprite));
  player.ride={sprite:ride,lift:m.lift,time:0};
}
export function updateRider(p,dt,x,y){
  const ride=p.ride,moving=!!(x||y);
  if(moving){p.facingX=x;p.facingY=y}
  p.sitting=true;p.update(dt,0,0);
  const sprite=ride.sprite,pose=moving?'walk':'idle';
  if(sprite.actionName!==pose)sprite.play(pose);
  sprite.dir=p.sprite.dir;sprite.update(dt*1000);
  ride.time+=dt*(moving?13:4);
  p.sprite.y=-ride.lift+Math.sin(ride.time)*(moving?2:1);
  if(p.seasonCape)p.seasonCape.y=p.sprite.y-1;
}

// Keep the one-shot animation inside the active modal's top layer.
export function celebratePet(parent=Array.from(document.querySelectorAll('dialog[open]')).at(-1)??document.body){
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const burst=el('div',null,'pet-star-burst');
  burst.setAttribute('aria-hidden','true');
  for(let i=0;i<12;i++){
    const spark=el('i',i%2?'✦':'★');
    spark.style.setProperty('--angle',i*30+'deg');
    burst.append(spark);
  }
  parent.append(burst);
  setTimeout(()=>burst.remove(),1100);
}
