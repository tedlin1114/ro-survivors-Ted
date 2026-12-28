import {
  WISHLIST_LIMIT,normalizeWishlist,wishlistCount,toggleWishlist,
  MAX_PROFILES,captureProfile,saveProfile,deleteProfile,applyProfile,
  groupPlazaNpcs
} from './experience-core.mjs';
import {describeSkills} from './skill-kit-core.mjs';
import {mounts} from './companions-core.mjs';
import {careers} from './ascension-core.mjs';
import {celebratePet} from './companions.mjs';
import {resolveSet} from './field-tools.mjs';
import {getDashPreference,setBattleAutoChoice} from '../standalone-battle-controls.js';

function el(tag,text,cls){
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(cls)node.className=cls;
  return node;
}

// Batch 62: Drop Wishlist modal (equipment, cards, pet eggs).
export function openWishlist(api,modal,ready,message){
  ready();
  const {dialog,body,actions}=modal('掉落願望清單');
  dialog.classList.add('ted-exp-dialog');
  actions.firstChild.textContent='關閉';
  const nav=el('nav'),tools=el('div',null,'exp-tools'),chips=el('div',null,'exp-chips'),list=el('section',null,'exp-list');
  const status=el('span');status.setAttribute('role','status');actions.prepend(status);
  const query=el('input');query.type='search';query.placeholder='搜尋裝備、卡片或寵物名稱';query.setAttribute('aria-label',query.placeholder);
  const onlyWrap=el('label',null,'exp-check'),onlyBox=el('input');onlyBox.type='checkbox';
  onlyWrap.append(onlyBox,document.createTextNode('僅顯示已追蹤'));
  const counter=el('b');
  tools.append(query,onlyWrap,counter);
  body.append(nav,tools,chips,list);

  let tab='items',page=0;
  const button=(label,fn,cls='ro-btn small')=>{
    const b=el('button',label,cls);b.type='button';
    b.onclick=()=>{try{ready();status.textContent='';fn()}catch(e){status.textContent=e.message}};
    return b;
  };

  const tabs=[['items','裝備'],['cards','卡片'],['pets','寵物蛋']];
  for(const [k,label] of tabs){
    const b=button(label,()=>{tab=k;page=0;render()});
    b.dataset.tab=k;nav.append(b);
  }

  const catalogs={
    items:()=>api.equipmentCatalog?.()??[],
    cards:()=>api.cardCatalog?.()??[],
    pets:()=>api.petCatalog?.().map(p=>({id:p.id,name:p.name,sub:p.boss?'頭目寵物':'一般／活動寵物'}))??[]
  };

  function toggle(kind,id,name){
    const acc=api.account();
    const res=toggleWishlist(acc,kind,id);
    api.saveAccount(acc);
    status.textContent=res.added?`已加入願望清單：${name}`:`已移出願望清單：${name}`;
    render();
  }

  function renderChips(){
    const acc=api.account(),w=normalizeWishlist(acc.wishlist);
    const total=wishlistCount(acc);
    counter.textContent=`${total} / ${WISHLIST_LIMIT}`;
    chips.replaceChildren();
    if(!total){
      chips.append(el('small','尚未追蹤任何目標。加入願望清單的裝備、卡片與寵物蛋在掉落時將不會被品質篩選略過，並顯示金色特別提醒。','exp-muted'));
      return;
    }
    const lookup={
      items:id=>api.equipmentName?.(id)??('裝備 #'+id),
      cards:id=>api.cardName?.(id)??('卡片 #'+id),
      pets:id=>api.petName?.(id)??id
    };
    for(const [kind,prefix] of [['items','裝'],['cards','卡'],['pets','寵']]){
      for(const id of w[kind]){
        const name=lookup[kind](id);
        const chip=button(`★ [${prefix}] ${name} ✕`,()=>toggle(kind,id,name),'ro-btn small exp-chip');
        chips.append(chip);
      }
    }
  }

  function render(){
    for(const b of nav.children)b.setAttribute('aria-pressed',String(b.dataset.tab===tab));
    renderChips();
    const acc=api.account(),w=normalizeWishlist(acc.wishlist),tracked=new Set(w[tab]);
    const q=query.value.trim().toLowerCase();
    const all=catalogs[tab]();
    const filtered=all.filter(entry=>{
      if(onlyBox.checked&&!tracked.has(entry.id))return false;
      if(!q)return true;
      return `${entry.id} ${entry.name} ${entry.sub??''}`.toLowerCase().includes(q);
    });
    list.replaceChildren();list.scrollTop=0;
    if(!filtered.length){
      list.append(el('p','沒有符合條件的項目。'));
      return;
    }
    const perPage=24,slice=filtered.slice(page*perPage,(page+1)*perPage);
    for(const entry of slice){
      const on=tracked.has(entry.id);
      const row=el('div',null,'exp-row'+(on?' active':''));
      const info=el('div');
      info.append(el('b',entry.name),el('small',entry.sub??('#'+entry.id),'exp-muted'));
      const btn=button(on?'★ 已追蹤':'☆ 追蹤',()=>toggle(tab,entry.id,entry.name));
      btn.setAttribute('aria-pressed',String(on));
      row.append(info,btn);
      list.append(row);
    }
    if(filtered.length>perPage){
      const pager=el('div',null,'exp-pager');
      if(page>0)pager.append(button('上一頁',()=>{page--;render()}));
      pager.append(el('span',`第 ${page+1} / ${Math.ceil(filtered.length/perPage)} 頁`));
      if((page+1)*perPage<filtered.length)pager.append(button('下一頁',()=>{page++;render()}));
      list.append(pager);
    }
  }

  query.oninput=()=>{page=0;render()};
  onlyBox.onchange=()=>{page=0;render()};
  render();
  return dialog;
}

export function celebrateWishlistDrop(message,name,kindLabel){
  message(`★ 願望清單掉落【${kindLabel}】${name}`,true);
  celebratePet();
}

// Batch 63: Full Character Loadout Switcher modal.
export function openProfiles(api,id,modal,ready,refresh,message){
  ready();
  const {dialog,body,actions}=modal('角色配置一鍵切換');
  dialog.classList.add('ted-exp-dialog');
  actions.firstChild.textContent='關閉';
  const status=el('span');status.setAttribute('role','status');actions.prepend(status);
  const intro=el('p','一鍵保存並切換「天賦專精、裝備、同行寵物、三轉分支、戰鬥外觀、廣場坐騎與位移技能開關」，每位角色最多 4 組配置。');
  const container=el('section',null,'exp-list');
  body.append(intro,container);

  let busy=false;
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

  function draw(){
    const hero=api.character(id),account=api.account();
    if(!hero)throw Error('找不到角色。');
    const list=Array.isArray(hero.profiles)?hero.profiles:[];
    container.replaceChildren();

    for(let i=0;i<MAX_PROFILES;i++){
      const p=list[i]??null;
      const card=el('div',null,'exp-row exp-profile'+(p?'':' empty'));
      const info=el('div');
      const head=el('div',null,'exp-profile-head');
      const nameInput=el('input');nameInput.type='text';nameInput.maxLength=16;
      nameInput.value=p?.name??(['刷圖配置','打王配置','試煉配置','日常配置'][i]);
      nameInput.setAttribute('aria-label',`配置 ${i+1} 名稱`);
      head.append(el('b',`#${i+1}`),nameInput);
      info.append(head);

      if(p){
        const kit=p.skills&&describeSkills(p.skills,api.talentContext(hero));
        info.append(el('small',kit?'技能組 · '+kit.title+' · '+kit.points+' 點':'舊配置 · 保留目前天賦','exp-muted'));
        const gearCount=Object.values(p.equipped??{}).filter(Boolean).length;
        const petText=p.pet?api.petName(p.pet):'無寵物';
        const mountText=p.mount&&mounts[p.mount]?mounts[p.mount].name:'步行';
        const thirdText=p.third&&careers[p.third.from]?(p.third.path==='ward'?'三轉守護':'三轉強襲'):'未設三轉';
        const dashText=p.allowDash===false?'位移：關':'位移：開';
        info.append(el('small',`裝備 ${gearCount} 件 · 寵物：${petText} · 坐騎：${mountText}`,'exp-muted'));
        info.append(el('small',`${thirdText} · ${dashText}`,'exp-muted'));
      }else{
        info.append(el('small','尚未儲存配置，點擊右側「儲存目前」記錄目前完整狀態。','exp-muted'));
      }

      const btns=el('div',null,'exp-profile-btns');
      if(p){
        btns.append(button('套用',async()=>{
          const curHero=api.character(id),curAcc=api.account(),curPets=api.pets();
          if(JSON.stringify(curHero.profiles?.[i])!==JSON.stringify(p))throw Error('配置已變動，請重新開啟。');
          const res=applyProfile(curHero,curAcc,curPets,p,(ch,eq)=>resolveSet(ch,eq,api));
          await api.applyFullProfile(id,res);
          setBattleAutoChoice({},'allowDash',res.allowDash);
          refresh?.();
          const note=res.warnings.length?`已套用「${p.name}」（${res.warnings.join('；')}）`:`已一鍵切換至「${p.name}」！`;
          status.textContent=note;
          message?.(note,false);
          draw();
        }));
      }
      btns.append(button(p?'覆寫':'儲存目前',()=>{
        if(p&&!confirm(`確定覆寫配置「${p.name}」？`))return;
        const curHero=api.character(id),curAcc=api.account();
        const snap=captureProfile(curHero,curAcc,nameInput.value,getDashPreference());
        api.saveCharacterProfile(id,i,snap);
        status.textContent=`已儲存配置「${snap.name}」。`;
        draw();
      }));
      if(p){
        btns.append(button('刪除',()=>{
          if(!confirm(`刪除配置「${p.name}」？`))return;
          api.deleteCharacterProfile(id,i);
          status.textContent=`已刪除配置「${p.name}」。`;
          draw();
        }));
      }
      card.append(info,btns);
      container.append(card);
    }
  }
  draw();
  return dialog;
}

// Batch 64: Plaza UI Consolidation — NPC Auto-Pathing Navigator & Dock Fold.
const COMPACT_DOCK_KEY='ro-survivors-ted.plaza-compact.v1';

export function mountPlazaHub(plaza,actions){
  const menu=document.getElementById('lobby-place');
  const box=menu?.querySelector('.plaza-shortcuts');
  const lobbyActions=document.getElementById('lobby-actions');
  if(!menu||!box)return;

  // Remove any stale hub section from a previous plaza mount
  box.querySelector('.plaza-hub-extra')?.remove();
  document.getElementById('plaza-dock-toggle')?.remove();

  const extra=el('div',null,'plaza-hub-extra');
  const quickRow=el('div',null,'plaza-quick-row');
  const mkBtn=(label,fn)=>{
    const b=el('button',label,'ro-btn small');b.type='button';
    b.onclick=()=>{menu.open=false;fn()};
    return b;
  };
  if(actions.wishlist)quickRow.append(mkBtn('願望清單',actions.wishlist));
  if(actions.profiles)quickRow.append(mkBtn('角色配置',actions.profiles));
  extra.append(quickRow);

  // NPC Navigator (auto-walk to selected NPC)
  const navTitle=el('div','廣場 NPC 自動尋路','plaza-nav-title');
  const navWrap=el('div',null,'plaza-nav-groups');
  const renderNpcs=()=>{
    navWrap.replaceChildren();
    const groups=groupPlazaNpcs(plaza.npcs);
    for(const g of groups){
      const sec=el('div',null,'plaza-nav-group');
      sec.append(el('small',g.label,'plaza-nav-label'));
      const grid=el('div',null,'plaza-nav-grid');
      for(const npc of g.npcs){
        const b=el('button',npc.name,'ro-btn small plaza-npc-btn');b.type='button';
        b.onclick=()=>{
          menu.open=false;
          if(plaza.menuOpen?.()||document.querySelector('dialog[open]'))return;
          plaza.moveTo(npc.x,npc.y);
          actions.notice?.(`正在前往：${npc.name}…`);
        };
        grid.append(b);
      }
      sec.append(grid);
      navWrap.append(sec);
    }
  };
  extra.append(navTitle,navWrap);

  // Collapsible bottom action dock toggle
  let folded=false;
  try{folded=localStorage.getItem(COMPACT_DOCK_KEY)==='1'}catch{}
  const syncDock=()=>{
    lobbyActions?.classList.toggle('plaza-dock-folded',folded);
    if(dockBtn)dockBtn.textContent=folded?'展開底部功能列':'收合底部功能列';
    if(pill){
      pill.hidden=!folded;
      pill.setAttribute('aria-expanded',String(!folded));
    }
  };
  const toggleFold=()=>{
    folded=!folded;
    try{localStorage.setItem(COMPACT_DOCK_KEY,folded?'1':'0')}catch{}
    syncDock();
  };
  const dockBtn=el('button','','ro-btn small plaza-dock-btn');dockBtn.type='button';
  dockBtn.onclick=()=>{toggleFold();menu.open=false};
  extra.append(dockBtn);
  box.append(extra);

  // Floating reopen pill when bottom bar is folded
  const pill=el('button','☰ 功能選單','ro-btn small plaza-dock-pill');
  pill.id='plaza-dock-toggle';pill.type='button';
  pill.onclick=toggleFold;
  document.getElementById('lobby-ui')?.append(pill);

  // Refresh NPC list whenever the compass menu opens (captures async NPCs like 坐騎管理員 / 活動嚮導)
  const onToggle=()=>{if(menu.open)renderNpcs()};
  menu.addEventListener('toggle',onToggle);
  renderNpcs();
  syncDock();

  plaza.cleanup.push(()=>{
    menu.removeEventListener('toggle',onToggle);
    extra.remove();
    pill.remove();
    lobbyActions?.classList.remove('plaza-dock-folded');
  });
}
