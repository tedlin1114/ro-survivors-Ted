import {
  mounts,rarityLabels,eligibleMount,mountGrowth,upgradeMount,nurtureMount,
  mountBonds,activeMountBonds,mountAuras,mountTrails,eligibleMountCosmetic,mountStyle,setMountStyle,
  RACE_CHECKPOINTS,RACE_REWARDS,raceDayKey,settleMountRace,
  GACHA_COSTS,GACHA_PITY,SHARD_DUST_COST,SHARD_DUST_GAIN,pullMountGacha,exchangeMountShard,
  MAX_EXPEDITIONS,expeditionRoutes,expeditionBonus,startExpedition,claimExpedition,cancelExpedition,
  petBonds,activePetBonds,petSkill,sourceOf,starCosts,raiseStar,
  mountAssist,petAssist,petForms,evolvePet,setPetForm,stableGoals,claimStableGoal
} from './companions-core.mjs';
import {statNames} from './ascension-core.mjs';
import {getHdSpriteScale,upscaleSpriteSheetData} from './hd-graphics.mjs';

function el(tag,text,cls){
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(cls)node.className=cls;
  return node;
}
function portrait(src){
  const img=el('img');img.alt='';img.src=src;return img;
}
function formatRemain(ms){
  const sec=Math.max(0,Math.ceil(ms/1000));
  const h=Math.floor(sec/3600),m=Math.floor((sec%3600)/60),s=sec%60;
  return h?`${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`:`${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}
function formatStat(stat,value){
  if(stat==='pickupRadius')return `拾取範圍 +${value}`;
  if(stat==='discovery')return `尋寶掉率 +${Math.round(value*100)}%`;
  if(stat==='expMult')return `經驗 +${Math.round(value*100)}%`;
  return `${statNames[stat]??stat} +${Math.round(value*1000)/10}%`;
}

export function showCompanions(api,id,modal,ready,initial=0){
  ready();
  const {body,dialog,actions}=modal('寵物與坐騎');
  dialog.classList.add('pet-atlas');
  actions.firstChild.textContent='關閉';
  const nav=el('nav'),panel=el('section'),status=el('span');
  status.setAttribute('role','status');actions.prepend(status);
  body.append(nav,panel);
  let selected=api.petId(api.character(id)),busy=false,lastPulls=[],timer=0;
  const clearTimer=()=>{if(timer){clearInterval(timer);timer=0}};
  dialog.addEventListener('close',clearTimer,{once:true});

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
    clearTimer();
    for(const [i,b] of [...nav.children].entries())b.setAttribute('aria-pressed',String(index===i));
    panel.replaceChildren();panel.scrollTop=0;
    if(index===1)stable();
    else if(index===2)gacha();
    else if(index===3)cosmetics();
    else if(index===4)expedition();
    else if(index===5)bonds();
    else book();
  }

  function stable(){
    const account=api.account(),pets=api.pets(),s=account.stable??{owned:[],active:null};
    const total=Object.keys(mounts).length;
    const race=s.race??{bestMs:0,lastDay:0,wins:0};
    const doneToday=race.lastDay===raceDayKey();
    const raceBanner=el('div',null,'gacha-banner');
    const bestText=race.bestMs?`最佳紀錄 ${(race.bestMs/1000).toFixed(1)} 秒`:'尚未挑戰';
    raceBanner.append(
      el('p',`收藏 ${s.owned.length} / ${total}　·　卡普拉 ${account.kafra??0}　·　卡塵 ${account.cardDust??0}`),
      el('small',`🏁 普隆德拉坐騎競速：${bestText}（${doneToday?'今日獎勵已領，可續刷紀錄':'今日首通可獲 8–20 坐騎碎片與卡普拉'}）`)
    );
    const raceBtn=button(api.canRide(id)?(s.active?'開始廣場坐騎競速（8 檢查點）':'請先騎乘任一坐騎後競速'):'回廣場開始競速',()=>{
      if(!s.active)throw Error('請先騎乘任一坐騎再開始競速。');
      dialog.close();
      api.startMountRace?.(id);
    },!api.canRide(id)||!s.active);
    const pending=stableGoals.filter(g=>s.owned.length>=g.count&&!s.claimedGoals?.includes(g.count)).length;
    raceBanner.append(raceBtn,button('收藏成就'+(pending?' · '+pending+' 可領':''),()=>page(5)));
    raceBanner.append(el('small','騎乘後自動援護單人戰鬥，靈輝與覺醒各提升 10% 效果。滿血時保留治療。'));
    panel.append(raceBanner);

    for(const [key,m] of Object.entries(mounts)){
      const row=el('div',null,'stable-row'),desc=el('div'),ctrls=el('div',null,'stable-actions');
      const active=s.active===key,owned=s.owned.includes(key);
      const available=owned||eligibleMount(account,pets,key);
      const g=mountGrowth(account,key);
      const title=el('div',null,'mount-head');
      title.append(el('b',m.name),el('span',rarityLabels[m.rarity]??m.rarity,`rarity-tag r-${m.rarity}`));
      if(owned)title.append(el('span',`${g.tierName}${g.tier===2?' ✦':g.tier===1?' ★':''}`,`tier-tag t-${g.tier}`));
      desc.append(title);
      if(owned){
        const move=mountAssist(account,key);
        desc.append(el('small',move.name+' · '+move.text,'assist-label'));
        const spd=Math.round((g.speed-1)*100);
        desc.append(el('small',`Lv.${g.level} / 10　·　親密度 ${g.bond} / 1000　·　廣場移速 +${spd}%`));
        const hint=g.tier===0?'Lv.5 或親密 500 解鎖「靈輝」階段':g.tier===1?'Lv.10 且親密 900 解鎖「覺醒」階段':'已達最高「覺醒」階段！';
        desc.append(el('small',hint,'muted-note'));
      }else{
        desc.append(el('small',m.rule));
      }
      const here=api.canRide(id);
      const act=button(!here?'回廣場使用':active?'下馬':owned?'騎乘':available?'領取並騎乘':'未解鎖',async()=>{
        status.textContent='正在整備…';
        await api.changeRide(id,active?null:key,s.active);
        status.textContent=active?'已下馬':'已騎乘 '+m.name;page(1);
      },!here||!available);
      ctrls.append(act);
      if(owned){
        const upLabel=g.nextCost?`升級 (${g.nextCost.kafra}K/${g.nextCost.dust}塵)`:'已滿級';
        ctrls.append(button(upLabel,async()=>{
          const acc=api.account();
          const res=upgradeMount(acc,key,g.level);
          api.saveAccount(acc);
          if(active)await api.refreshRide?.(id);
          if(res.tierUp)celebratePet(dialog);
          status.textContent=res.tierUp?`${m.name} 升至 Lv.${res.level}，進階新階段！`:`${m.name} 升至 Lv.${res.level}（親密 +60）`;
          page(1);
        },!g.nextCost));
        ctrls.append(button(g.bond>=1000?'親密滿':`撫摸 (${g.feedCost}K)`,async()=>{
          const acc=api.account();
          const res=nurtureMount(acc,key);
          api.saveAccount(acc);
          if(active)await api.refreshRide?.(id);
          if(res.tierUp)celebratePet(dialog);
          status.textContent=res.tierUp?`${m.name} 親密度 ${res.bond}，進階新階段！`:`${m.name} 親密度提升至 ${res.bond}`;
          page(1);
        },g.bond>=1000));
      }
      row.append(portrait(api.portrait(m.sheet)),desc,ctrls);
      row.classList.toggle('riding',active);panel.append(row);
    }
  }

  function gacha(){
    const account=api.account(),s=account.stable??{owned:[],active:null},g=s.gacha??{pity:0,shards:0,pulls:0};
    const head=el('div',null,'gacha-banner');
    head.append(
      el('p',`卡普拉 ${account.kafra??0}　·　坐騎碎片 ${g.shards}　·　累計 ${g.pulls} 抽　·　保底 ${g.pity} / ${GACHA_PITY}`),
      el('small','每第 10 抽必得史詩以上坐騎（優先未收藏）。重複坐騎自動轉為坐騎碎片，可直接兌換任意指定坐騎或卡塵。')
    );
    const bar=el('div',null,'gacha-btns');
    const doPull=n=>{
      const acc=api.account();
      const res=pullMountGacha(acc,n);
      api.saveAccount(acc);
      lastPulls=res.results;
      if(res.results.some(r=>!r.duplicate||['epic','legendary','mythic'].includes(r.rarity)))celebratePet(dialog);
      const news=res.results.filter(r=>!r.duplicate).map(r=>r.name);
      status.textContent=news.length?`獲得新坐騎：${news.join('、')}！`:`獲得 ${res.results.reduce((sum,r)=>sum+r.shards,0)} 坐騎碎片。`;
      page(2);
    };
    bar.append(
      button(`單抽 · ${GACHA_COSTS[1]} 卡普拉`,()=>doPull(1),(account.kafra??0)<GACHA_COSTS[1]),
      button(`五連抽 · ${GACHA_COSTS[5]} 卡普拉`,()=>doPull(5),(account.kafra??0)<GACHA_COSTS[5])
    );
    head.append(bar);
    panel.append(head);

    if(lastPulls.length){
      const box=el('div',null,'gacha-results');
      for(const r of lastPulls){
        const chip=el('div',null,`gacha-chip r-${r.rarity}`);
        chip.append(
          portrait(api.portrait(mounts[r.id].sheet)),
          el('b',r.name),
          el('small',r.duplicate?`重複 → +${r.shards} 碎片`:(r.guaranteed?'保底獲得！':'新收藏！'))
        );
        box.append(chip);
      }
      panel.append(box);
    }

    panel.append(el('h2','坐騎碎片兌換'));
    for(const [key,m] of Object.entries(mounts)){
      if(!m.exchange)continue;
      const owned=s.owned.includes(key);
      const row=el('div',null,'stable-row');
      const desc=el('div');
      const title=el('div',null,'mount-head');
      title.append(el('b',m.name),el('span',rarityLabels[m.rarity],`rarity-tag r-${m.rarity}`));
      desc.append(title,el('small',owned?'已收藏（抽中重複可得 '+(m.shards??0)+' 碎片）':`需 ${m.exchange} 坐騎碎片直接兌換`));
      const act=button(owned?'已收藏':`兌換 · ${m.exchange} 碎片`,()=>{
        const acc=api.account();
        exchangeMountShard(acc,key);
        api.saveAccount(acc);
        celebratePet(dialog);
        status.textContent=`成功兌換 ${m.name}！`;
        page(2);
      },owned||g.shards<m.exchange);
      row.append(portrait(api.portrait(m.sheet)),desc,act);
      panel.append(row);
    }
    const dustRow=el('div',null,'stable-row');
    const dustDesc=el('div');
    dustDesc.append(el('b',`卡塵補給包（+${SHARD_DUST_GAIN} 卡塵）`),el('small',`消耗 ${SHARD_DUST_COST} 坐騎碎片，隨時可換取寵物與坐騎養成卡塵。`));
    dustRow.append(dustDesc,button(`兌換 · ${SHARD_DUST_COST} 碎片`,()=>{
      const acc=api.account();
      exchangeMountShard(acc,'dust');
      api.saveAccount(acc);
      status.textContent=`已兌換 ${SHARD_DUST_GAIN} 卡塵！`;
      page(2);
    },g.shards<SHARD_DUST_COST));
    panel.append(dustRow);
  }

  function cosmetics(){
    const account=api.account(),st=mountStyle(account);
    panel.append(el('p','自訂腳下光環與奔跑拖尾（保留 100% 坐騎純淨原色），並可開關單人關卡的戰前騎乘登場演出。'));

    // Entrance showcase toggle
    const entRow=el('div',null,'stable-row');
    const entDesc=el('div');
    entDesc.append(el('b','戰前騎乘登場演出'),el('small','單人進入關卡或試煉時，開場 1.2 秒騎乘當前收藏坐騎疾馳入場（不影響騎士／十字軍大嘴鳥與戰鬥平衡）。'));
    entRow.append(entDesc,button(st.entrance?'已開啟':'已關閉',()=>{
      const acc=api.account();
      const next=setMountStyle(acc,{entrance:!st.entrance});
      api.saveAccount(acc);
      status.textContent=next.entrance?'已開啟戰前騎乘登場演出':'已關閉戰前騎乘登場演出';
      page(3);
    }));
    entRow.classList.toggle('riding',st.entrance);
    panel.append(entRow);

    panel.append(el('h2','腳下光環樣式'));
    for(const [key,cfg] of Object.entries(mountAuras)){
      const unlocked=eligibleMountCosmetic(account,'aura',key);
      const active=st.aura===key;
      const row=el('div',null,'stable-row');
      const desc=el('div');
      desc.append(el('b',cfg.name),el('small',unlocked?'已解鎖':cfg.rule,'muted-note'));
      row.append(desc,button(active?'使用中':unlocked?'套用':'未解鎖',async()=>{
        const acc=api.account();
        setMountStyle(acc,{aura:key});
        api.saveAccount(acc);
        await api.refreshRide?.(id);
        status.textContent=`已切換坐騎光環：${cfg.name}`;
        page(3);
      },active||!unlocked));
      row.classList.toggle('riding',active);
      panel.append(row);
    }

    panel.append(el('h2','廣場奔跑拖尾'));
    for(const [key,cfg] of Object.entries(mountTrails)){
      const unlocked=eligibleMountCosmetic(account,'trail',key);
      const active=st.trail===key;
      const row=el('div',null,'stable-row');
      const desc=el('div');
      desc.append(el('b',cfg.name),el('small',unlocked?'已解鎖':cfg.rule,'muted-note'));
      row.append(desc,button(active?'使用中':unlocked?'套用':'未解鎖',async()=>{
        const acc=api.account();
        setMountStyle(acc,{trail:key});
        api.saveAccount(acc);
        await api.refreshRide?.(id);
        status.textContent=`已切換奔跑拖尾：${cfg.name}`;
        page(3);
      },active||!unlocked));
      row.classList.toggle('riding',active);
      panel.append(row);
    }
  }

  function expedition(){
    const account=api.account(),pets=api.pets(),slots=account.expedition?.slots??[];
    const now=Date.now();
    const mountBondExp=activeMountBonds(account).expeditionMult;
    panel.append(el('p',`進行中 ${slots.length} / ${MAX_EXPEDITIONS}　·　派遣寵物離線探索，高培養與高星級寵物可提升收益${mountBondExp?'（幻獸傳說羈絆額外 +'+Math.round(mountBondExp*100)+'%）':''}。`));

    const countdowns=[];
    if(slots.length){
      panel.append(el('h2','進行中的遠征'));
      slots.forEach((slot,index)=>{
        const route=expeditionRoutes[slot.route];
        const row=el('div',null,'stable-row');
        const desc=el('div');
        const readyNow=now>=slot.endsAt;
        const mult=expeditionBonus(account,slot.pet);
        const timeEl=el('small',readyNow?'已完成！可以領取獎勵':'剩餘 '+formatRemain(slot.endsAt-now));
        countdowns.push({el:timeEl,endsAt:slot.endsAt});
        desc.append(el('b',`${route?.name??slot.route} · ${api.petName(slot.pet)} (×${mult})`),timeEl);
        const ctrls=el('div',null,'stable-actions');
        if(readyNow){
          ctrls.append(button('領取獎勵',()=>{
            const acc=api.account(),col={pets:api.pets()};
            const res=claimExpedition(acc,col,index,Date.now());
            api.saveAccount(acc);
            api.savePets?.(col);
            celebratePet(dialog);
            const parts=[`+${res.kafra} 卡普拉`,`+${res.dust} 卡塵`];
            if(res.shards)parts.push(`+${res.shards} 星核碎片`);
            if(res.mountShards)parts.push(`+${res.mountShards} 坐騎碎片`);
            parts.push(`親密 +${res.intimacy}`);
            status.textContent='遠征完成：'+parts.join('、');
            page(4);
          }));
        }else{
          ctrls.append(button('撤回',()=>{
            if(!confirm('提前撤回將無法獲得本次遠征獎勵，確定撤回？'))return;
            const acc=api.account();
            cancelExpedition(acc,index);
            api.saveAccount(acc);
            status.textContent='已撤回遠征。';
            page(4);
          }));
        }
        row.classList.toggle('riding',readyNow);
        row.append(portrait(api.portrait(slot.pet+'_pet')),desc,ctrls);
        panel.append(row);
      });
    }

    const busyPets=new Set(slots.map(s=>s.pet));
    const freePets=Object.keys(pets).filter(pid=>!busyPets.has(pid));
    panel.append(el('h2','派遣新遠征'));
    if(!Object.keys(pets).length){
      panel.append(el('p','尚未擁有任何寵物，先去取得一隻寵物再來派遣吧！'));
    }else{
      const picker=el('select');picker.setAttribute('aria-label','選擇派遣寵物');
      for(const pid of freePets){
        const mult=expeditionBonus(account,pid);
        picker.add(new Option(`${api.petName(pid)}（親密 ${pets[pid].intimacy??0} · 收益 ×${mult}）`,pid));
      }
      if(!freePets.length)picker.add(new Option('所有寵物皆已出發',''));
      const pickRow=el('div',null,'atlas-search');
      pickRow.append(el('span','派遣寵物：'),picker);
      panel.append(pickRow);

      for(const [routeId,r] of Object.entries(expeditionRoutes)){
        const row=el('div',null,'stable-row'),desc=el('div');
        const rewards=[`${r.kafra} 卡普拉`,`${r.dust} 卡塵`];
        if(r.shards)rewards.push(`${r.shards} 星核碎片`);
        if(r.mountShards)rewards.push(`${r.mountShards} 坐騎碎片`);
        rewards.push(`親密 +${r.intimacy}`);
        desc.append(
          el('b',`${r.name}（${r.minutes>=60?(r.minutes/60)+' 小時':r.minutes+' 分鐘'}）`),
          el('small',r.desc),
          el('small','基礎獎勵：'+rewards.join(' · '),'muted-note')
        );
        const canSend=slots.length<MAX_EXPEDITIONS&&freePets.length>0;
        const sendBtn=button('派遣',()=>{
          const acc=api.account();
          startExpedition(acc,api.pets(),routeId,picker.value,Date.now());
          api.saveAccount(acc);
          status.textContent=`已派遣 ${api.petName(picker.value)} 前往${r.name}！`;
          page(4);
        },!canSend);
        row.append(desc,sendBtn);
        panel.append(row);
      }
    }

    if(countdowns.length){
      timer=setInterval(()=>{
        const t=Date.now();
        let anyDone=false;
        for(const c of countdowns){
          if(t>=c.endsAt){c.el.textContent='已完成！可以領取獎勵';anyDone=true}
          else c.el.textContent='剩餘 '+formatRemain(c.endsAt-t);
        }
        if(anyDone){clearTimer();if(dialog.open)page(4)}
      },1000);
    }
  }

  function bonds(){
    const account=api.account(),pets=api.pets();
    const mRes=activeMountBonds(account),pRes=activePetBonds(pets);
    const ownedMounts=new Set(account.stable?.owned??[]);
    panel.append(el('h2','坐騎收藏成就 · '+ownedMounts.size+' / '+Object.keys(mounts).length));
    for(const g of stableGoals){
      const claimed=account.stable?.claimedGoals?.includes(g.count),locked=ownedMounts.size<g.count;
      const card=el('div',null,'stable-row'),info=el('div');
      info.append(el('b',g.name+' · '+g.count+' 隻'),el('small','坐騎碎片 ×'+g.shards+'　卡塵 ×'+g.dust));
      card.append(info,button(claimed?'已領取':locked?'未達成':'領取',()=>{
        const acc=api.account();
        claimStableGoal(acc,g.count);api.saveAccount(acc);page(5);
        status.textContent=g.name+' · 碎片 +'+g.shards+'、卡塵 +'+g.dust;
        celebratePet(dialog);
      },claimed||locked));
      panel.append(card);
    }

    panel.append(el('h2',`坐騎收藏羈絆（已啟用 ${mRes.unlocked.length} / ${mountBonds.length}）`));
    const mSummary=Object.entries(mRes.stats).map(([k,v])=>formatStat(k,v));
    if(mRes.plazaSpeed)mSummary.push(`廣場移速 +${Math.round(mRes.plazaSpeed*100)}%`);
    if(mRes.expeditionMult)mSummary.push(`遠征收益 +${Math.round(mRes.expeditionMult*100)}%`);
    if(mSummary.length)panel.append(el('p','坐騎羈絆加成：'+mSummary.join(' · '),'bond-summary'));
    for(const b of mountBonds){
      const have=b.ids.filter(mid=>ownedMounts.has(mid)).length;
      const done=have===b.ids.length;
      const card=el('div',null,'stable-row bond-card');
      card.classList.toggle('riding',done);
      const desc=el('div');
      const head=el('div',null,'mount-head');
      head.append(el('b',(done?'✓ ':'○ ')+b.name),el('span',b.desc,done?'tier-tag t-2':'tier-tag t-0'),el('small',`${have} / ${b.ids.length}`));
      const chips=el('div',null,'bond-pets');
      for(const mid of b.ids){
        const chip=button((ownedMounts.has(mid)?'✓ ':'')+mounts[mid].name,()=>page(1));
        chip.classList.toggle('locked',!ownedMounts.has(mid));
        chips.append(chip);
      }
      desc.append(head,chips);
      card.append(desc);
      panel.append(card);
    }

    panel.append(el('h2',`寵物收藏羈絆（已啟用 ${pRes.unlocked.length} / ${petBonds.length}）`));
    const statList=Object.entries(pRes.stats).map(([k,v])=>formatStat(k,v)).join(' · ');
    if(statList)panel.append(el('p','寵物羈絆加成：'+statList,'bond-summary'));
    for(const [name,ids,stat,value] of petBonds){
      const have=ids.filter(pid=>!!pets[pid]).length;
      const done=have===ids.length;
      const card=el('div',null,'stable-row bond-card');
      card.classList.toggle('riding',done);
      const desc=el('div');
      const head=el('div',null,'mount-head');
      head.append(el('b',(done?'✓ ':'○ ')+name),el('span',formatStat(stat,value),done?'tier-tag t-2':'tier-tag t-0'),el('small',`${have} / ${ids.length}`));
      const chips=el('div',null,'bond-pets');
      for(const pid of ids){
        const chip=button((pets[pid]?'✓ ':'')+api.petName(pid),()=>{selected=pid;page(0)});
        chip.classList.toggle('locked',!pets[pid]);
        chips.append(chip);
      }
      desc.append(head,chips);
      card.append(desc);
      panel.append(card);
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
      const assist=petAssist(selected,pet);
      if(assist)detail.append(el('p',assist.name+' · '+assist.text,'assist-label'));
      if(current){
        const update=fn=>{
          const a=api.account();
          fn(a);api.saveAccount(a);
          api.refreshPetForm(id);
          show(p);
        };
        if(pet?.evolved){
          const choices=el('div',null,'bond-pets');
          detail.append(el('b','星輝進化 · 星援效果 +25%'),choices);
          for(const [form,name] of Object.entries(petForms)){
            const opt=button(name,()=>update(a=>setPetForm(a,p.id,form)));
            opt.setAttribute('aria-pressed',String(pet.form===form));choices.append(opt);
          }
        }else{
          detail.append(el('small','三階一星解鎖星援。親密度達 500 可免費進化，保留原寵物並解鎖兩款造型。'));
          detail.append(button('星輝進化',()=>{
            update(a=>evolvePet(a,api.pets(),p.id));
            status.textContent=p.name+' 已進化，同行時顯示造型。';celebratePet(dialog);
          },!assist||!(current.intimacy>=500)));
        }
      }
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
      if(focus)grid.scrollTop=focus.offsetTop;
    };
    query.oninput=owned.onchange=filter;filter();
  }

  nav.append(
    button('寵物圖鑑',()=>page(0)),
    button('坐騎養成',()=>page(1)),
    button('坐騎扭蛋',()=>page(2)),
    button('坐騎裝飾',()=>page(3)),
    button('寵物遠征',()=>page(4)),
    button('收藏羈絆',()=>page(5))
  );
  page(initial);
  return dialog;
}

const hdMountCache=new WeakMap();
const mountAuraCache=new Map();
const trailTexCache=new Map();

function getMountAuraTexture(key,tier,Tex){
  const effectiveKey=key&&key!=='auto'&&mountAuras[key]?.colors?key:(tier===2?'star':tier===1?'frost':null);
  if(!effectiveKey)return null;
  if(mountAuraCache.has(effectiveKey))return mountAuraCache.get(effectiveKey);
  const [inner,outer]=mountAuras[effectiveKey].colors;
  const c=document.createElement('canvas');
  c.width=128;c.height=64;
  const ctx=c.getContext('2d');
  ctx.translate(64,32);
  const grad=ctx.createRadialGradient(0,0,10,0,0,58);
  grad.addColorStop(0,'rgba(255,255,255,0)');
  grad.addColorStop(0.52,inner);
  grad.addColorStop(0.76,outer);
  grad.addColorStop(1,'rgba(255,255,255,0)');
  ctx.save();ctx.scale(1,0.5);
  ctx.fillStyle=grad;ctx.beginPath();ctx.arc(0,0,58,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle=outer;
  ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(0,0,46,0,Math.PI*2);ctx.stroke();
  ctx.restore();
  const tex=Tex.from(c,true);
  mountAuraCache.set(effectiveKey,tex);
  return tex;
}

function getTrailTexture(trailKey,Tex){
  if(!trailKey||trailKey==='none'||!mountTrails[trailKey]?.color)return null;
  if(trailTexCache.has(trailKey))return trailTexCache.get(trailKey);
  const color=mountTrails[trailKey].color;
  const c=document.createElement('canvas');
  c.width=20;c.height=20;
  const ctx=c.getContext('2d');
  const grad=ctx.createRadialGradient(10,10,1,10,10,9);
  grad.addColorStop(0,'#ffffff');
  grad.addColorStop(0.45,color);
  grad.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=grad;ctx.beginPath();ctx.arc(10,10,9,0,Math.PI*2);ctx.fill();
  const tex=Tex.from(c,true);
  trailTexCache.set(trailKey,tex);
  return tex;
}

function buildCompactHdSheet(sheet,imgSource,desiredScale){
  const rawFrames=sheet._rawFrames;
  if(!imgSource||!Array.isArray(rawFrames)||!sheet.frames?.length)return sheet;
  const needed=new Set();
  for(const actName of ['idle','walk']){
    const act=sheet.actions?.[actName];
    if(!act?.dirs)continue;
    for(const dirFrames of act.dirs)for(const tex of dirFrames){
      const idx=sheet.frames.indexOf(tex);
      if(idx>=0)needed.add(idx);
    }
  }
  if(!needed.size)return sheet;

  const rw=imgSource.naturalWidth||imgSource.width||0;
  const rh=imgSource.naturalHeight||imgSource.height||0;
  let totalArea=0;
  for(const idx of needed){
    const fr=rawFrames[idx];
    if(fr)totalArea+=(Math.floor(fr[2])+2)*(Math.floor(fr[3])+2);
  }
  const pad=1,maxRowW=Math.min(960,Math.max(512,Math.ceil(Math.sqrt(totalArea)*1.15)));
  let curX=pad,curY=pad,rowH=0,atlasW=0,needW=0,needH=0;
  const placed=new Map();
  for(const idx of needed){
    const fr=rawFrames[idx];
    if(!fr)continue;
    const sx=Math.floor(fr[0]),sy=Math.floor(fr[1]);
    const w=Math.max(1,Math.floor(fr[2])),h=Math.max(1,Math.floor(fr[3]));
    if(sx+w>needW)needW=sx+w;
    if(sy+h>needH)needH=sy+h;
    if(curX+w+pad>maxRowW&&curX>pad){curX=pad;curY+=rowH+pad;rowH=0}
    placed.set(idx,{sx,sy,x:curX,y:curY,w,h});
    curX+=w+pad;
    if(curX>atlasW)atlasW=curX;
    if(h>rowH)rowH=h;
  }
  if(rw<needW||rh<needH)return null;
  const atlasH=curY+rowH+pad;
  if(atlasW<=0||atlasH<=0)return null;

  let scale=Math.min(3,desiredScale);
  while(scale>1&&(atlasW*scale>2048||atlasH*scale>2048))scale--;
  if(scale<=1)return null;

  const tmp=document.createElement('canvas');
  tmp.width=atlasW;tmp.height=atlasH;
  const tctx=tmp.getContext('2d',{willReadFrequently:true});
  const rects=[];
  for(const p of placed.values()){
    tctx.drawImage(imgSource,p.sx,p.sy,p.w,p.h,p.x,p.y,p.w,p.h);
    rects.push([p.x,p.y,p.w,p.h]);
  }
  const srcImg=tctx.getImageData(0,0,atlasW,atlasH);
  tmp.width=tmp.height=0;
  let hasOpaque=false;
  for(let i=3;i<srcImg.data.length;i+=4){if(srcImg.data[i]>0){hasOpaque=true;break}}
  if(!hasOpaque)return null;

  const out=upscaleSpriteSheetData(srcImg.data,atlasW,atlasH,rects,scale);
  const hdCanvas=document.createElement('canvas');
  hdCanvas.width=out.width;hdCanvas.height=out.height;
  hdCanvas.getContext('2d').putImageData(new ImageData(out.data,out.width,out.height),0,0);

  const sample=sheet.frames[0];
  const Tex=sample.constructor,Rect=sample.frame.constructor;
  const base=Tex.from(hdCanvas,true);
  base.source._resolution=out.scale;
  base.source.width=base.source.pixelWidth/out.scale;
  base.source.height=base.source.pixelHeight/out.scale;
  base.source.scaleMode='linear';
  base.source._tedHdScale=out.scale;

  const newTexByIdx=new Map();
  for(const [idx,p] of placed.entries()){
    const old=sheet.frames[idx];
    newTexByIdx.set(idx,new Tex({
      source:base.source,
      frame:new Rect(p.x,p.y,p.w,p.h),
      orig:new Rect(0,0,old.orig.width,old.orig.height),
      rotate:old.rotate,
      defaultAnchor:{x:old.defaultAnchor.x,y:old.defaultAnchor.y}
    }));
  }
  const actions={};
  for(const actName of ['idle','walk']){
    const act=sheet.actions?.[actName];
    if(!act)continue;
    actions[actName]={
      delay:act.delay,
      sounds:act.sounds,
      dirs:act.dirs.map(dirFrames=>dirFrames.map(tex=>{
        const idx=sheet.frames.indexOf(tex);
        return newTexByIdx.get(idx)??tex;
      }))
    };
  }
  return {id:sheet.id,hdScale:out.scale,actions,action(name){return this.actions[name]??this.actions.idle}};
}

export async function prepareHdMountSheet(sheet,desiredScale=getHdSpriteScale()){
  if(!sheet||desiredScale<=1||typeof document==='undefined')return sheet;
  try{
    const currentScale=sheet.frames?.[0]?.source?._tedHdScale??1;
    if(currentScale>=desiredScale)return sheet;
    let perSheet=hdMountCache.get(sheet);
    if(perSheet?.[desiredScale])return perSheet[desiredScale];
    const rawRes=sheet._rawTex?.source?.resource;
    let wrapped=buildCompactHdSheet(sheet,rawRes,desiredScale);
    if(!wrapped&&sheet.url){
      const img=new Image();
      img.crossOrigin='anonymous';
      img.src=sheet.url;
      await img.decode();
      wrapped=buildCompactHdSheet(sheet,img,desiredScale);
    }
    if(wrapped){
      if(!perSheet){perSheet=Object.create(null);hdMountCache.set(sheet,perSheet)}
      perSheet[desiredScale]=wrapped;
      return wrapped;
    }
  }catch{}
  return sheet;
}

export function repackHdMountSheet(sheet,desiredScale=getHdSpriteScale()){
  if(!sheet||desiredScale<=1||typeof document==='undefined')return sheet;
  try{
    const currentScale=sheet.frames?.[0]?.source?._tedHdScale??1;
    if(currentScale>=desiredScale)return sheet;
    let perSheet=hdMountCache.get(sheet);
    if(perSheet?.[desiredScale])return perSheet[desiredScale];
    const rawRes=sheet._rawTex?.source?.resource;
    const wrapped=buildCompactHdSheet(sheet,rawRes,desiredScale);
    if(!wrapped)return sheet;
    if(!perSheet){perSheet=Object.create(null);hdMountCache.set(sheet,perSheet)}
    perSheet[desiredScale]=wrapped;
    return wrapped;
  }catch{
    return sheet;
  }
}

const dirVec=[[0,1],[-.7,.7],[-1,0],[-.7,-.7],[0,-1],[.7,-.7],[1,0],[.7,.7]];
export function mountActor(player,key,create,growth,style){
  if(player.ride?.aura){try{player.ride.aura.destroy()}catch{}}
  if(player.ride?.trails){for(const tr of player.ride.trails){try{tr.sp.destroy()}catch{}}}
  if(!key){
    if(player.sprite){player.sprite.x=0;player.sprite.y=0}
    if(player.seasonCape){player.seasonCape.y=0}
    player.sitting=false;
    player.ride=null;
    return;
  }
  const m=mounts[key],ride=create(m.sheet);
  const tier=growth?.tier??0;
  const speed=growth?.speed??1.2;
  const tierScale=tier===2?1.08:tier===1?1.04:1;
  const baseScale=m.scale*tierScale;
  ride.scale.set(baseScale);
  // Keep every mount's authentic RO colors; never tint the mount body for tier upgrades.
  if(m.tint)ride.tint=m.tint;
  const idx=player.view.getChildIndex(player.sprite);
  const auraKey=style?.aura??'auto';
  const trailKey=style?.trail??'none';
  let aura=null;
  if(typeof document!=='undefined'&&ride.texture?.constructor&&ride.constructor?.from){
    try{
      const tex=getMountAuraTexture(auraKey,tier,ride.texture.constructor);
      if(tex){
        aura=ride.constructor.from(tex);
        aura.anchor?.set?.(.5,.5);
        aura.y=2;
        aura.scale?.set?.(tier===2?1.05:.92);
        player.view.addChildAt(aura,idx);
      }
    }catch{aura=null}
  }
  player.view.addChildAt(ride,player.view.getChildIndex(player.sprite));
  const lift=Math.round(m.lift*(tier===2?1.05:tier===1?1.02:1));
  player.ride={sprite:ride,aura,trailKey,trails:[],trailCd:0,lift,seatBack:m.seatBack??4,bob:m.bob??1.8,time:0,speed,tier,baseScale};
}

export function updateRider(p,dt,x,y){
  const ride=p.ride,moving=!!(x||y);
  if(moving){p.facingX=x;p.facingY=y}
  p.sitting=true;p.update(dt,0,0);
  const sprite=ride.sprite,pose=moving?'walk':'idle';
  if(sprite.actionName!==pose)sprite.play(pose);
  sprite.speed=moving?1.15:1;
  sprite.dir=p.sprite.dir;sprite.update(dt*1000);
  ride.time+=dt*(moving?9.5:3.2);
  const amp=moving?ride.bob:ride.bob*.35;
  const mountHop=Math.abs(Math.sin(ride.time))*amp*.45;
  const riderHop=Math.abs(Math.sin(ride.time-.28))*amp*.55;
  sprite.y=-mountHop;
  if(ride.aura){
    ride.aura.alpha=(ride.tier===2?.78:.62)+Math.sin(ride.time*.7)*.18;
  }
  const [dx,dy]=dirVec[(p.sprite.dir??0)%8]??dirVec[0];
  p.sprite.x=Math.round(-dx*ride.seatBack*10)/10;
  p.sprite.y=-ride.lift+dy*2-riderHop;
  if(p.seasonCape)p.seasonCape.y=p.sprite.y-1;

  // Batch 66: Lightweight plaza running trail particles (skipped if reduced motion).
  if(ride.trailKey&&ride.trailKey!=='none'&&typeof document!=='undefined'&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches){
    ride.trailCd=(ride.trailCd??0)-dt;
    if(moving&&ride.trailCd<=0&&ride.trails.length<10&&sprite.texture?.constructor&&sprite.constructor?.from){
      try{
        const tex=getTrailTexture(ride.trailKey,sprite.texture.constructor);
        if(tex){
          const sp=sprite.constructor.from(tex);
          sp.anchor?.set?.(.5,.5);
          sp.x=-dx*16+(Math.random()-.5)*14;
          sp.y=-4+(Math.random()-.5)*10;
          sp.scale?.set?.(.7+Math.random()*.5);
          p.view.addChildAt(sp,0);
          ride.trails.push({sp,vx:-dx*38+(Math.random()-.5)*14,vy:-dy*18-10,age:0,life:.48});
          ride.trailCd=.075;
        }
      }catch{}
    }
    for(let i=ride.trails.length-1;i>=0;i--){
      const tr=ride.trails[i];
      tr.age+=dt;
      if(tr.age>=tr.life){
        try{tr.sp.destroy()}catch{}
        ride.trails.splice(i,1);
        continue;
      }
      tr.sp.x+=tr.vx*dt;
      tr.sp.y+=tr.vy*dt;
      tr.sp.alpha=1-tr.age/tr.life;
    }
  }
}

// Batch 68: Prontera Plaza Mount Race mini-game (8 sequential checkpoints).
let activeRaceCancel=null;
export function startPlazaMountRace(plaza,api,charId,notice){
  if(activeRaceCancel){activeRaceCancel();activeRaceCancel=null}
  if(!plaza?.player||!plaza.spot)return;
  const pts=RACE_CHECKPOINTS.map(([dx,dy])=>{
    const [sx,sy]=plaza.spot(dx,dy);
    return plaza.walk?plaza.walk.nearestWalkable(sx,sy):[sx,sy];
  });
  let step=0,raf=0,closed=false;
  const startMs=performance.now();

  const hud=el('div',null,'mount-race-hud');
  const title=el('b','🏁 坐騎競速 · 1 / '+pts.length);
  const clock=el('span','0.0s','race-clock');
  const guideBtn=el('button','自動尋路下個檢查點','ro-btn small');guideBtn.type='button';
  const quitBtn=el('button','放棄','ro-btn small');quitBtn.type='button';
  hud.append(title,clock,guideBtn,quitBtn);
  document.getElementById('lobby-ui')?.append(hud);

  const marker=plaza.addLabel('🏁 檢查點 1','mount-race-marker');
  const guideToCurrent=()=>{
    if(closed)return;
    const [tx,ty]=pts[step];
    plaza.moveTo(tx,ty);
  };
  guideBtn.onclick=guideToCurrent;

  const cleanup=()=>{
    if(closed)return;
    closed=true;
    if(raf)cancelAnimationFrame(raf);
    hud.remove();
    marker?.remove();
    if(activeRaceCancel===cleanup)activeRaceCancel=null;
  };
  quitBtn.onclick=()=>{cleanup();notice?.('已取消坐騎競速。')};
  activeRaceCancel=cleanup;
  plaza.cleanup?.push(cleanup);

  const tick=()=>{
    if(closed||!plaza.player)return;
    const elapsed=performance.now()-startMs;
    clock.textContent=(elapsed/1000).toFixed(1)+'s';
    const [tx,ty]=pts[step];
    if(plaza.world3d?.project&&marker){
      const pt=plaza.world3d.project(tx,ty);
      marker.style.transform=`translate(${Math.round(pt.x)}px,${Math.round(pt.y-36)}px) translate(-50%,-100%)`;
      marker.textContent=`🏁 檢查點 ${step+1} / ${pts.length}`;
    }
    const dist=Math.hypot(plaza.player.x-tx,plaza.player.y-ty);
    if(dist<=96){
      step++;
      if(step>=pts.length){
        cleanup();
        try{
          const acc=api.account();
          const res=settleMountRace(acc,elapsed,Date.now());
          api.saveAccount(acc);
          void api.refreshRide?.(charId);
          celebratePet(document.body);
          const sec=(res.ms/1000).toFixed(1);
          const rewardStr=res.reward?` · 獲得 ${res.reward.mountShards} 坐騎碎片、${res.reward.kafra} 卡普拉、親密 +${res.reward.bond}`:'（今日獎勵已領）';
          notice?.(`🏆 坐騎競速完成！【${res.label}】${sec} 秒${res.isNewRecord?'（新紀錄！）':''}${rewardStr}`,true);
        }catch(e){notice?.(e.message,true)}
        return;
      }
      title.textContent=`🏁 坐騎競速 · ${step+1} / ${pts.length}`;
    }
    raf=requestAnimationFrame(tick);
  };
  notice?.('🏁 坐騎競速開始！依序通過普隆德拉 8 個光門檢查點！');
  raf=requestAnimationFrame(tick);
}

// Batch 68: Optional 1.2s Battle Entrance Mount Showcase (cosmetic only).
export function playMountEntrance(game,key,createSprite,growth,style,onNotice){
  if(!game?.player||!key||!mounts[key]||game.story||game.glastStory||game.practice||game.coop)return false;
  if(style?.entrance===false)return false;
  try{
    const m=mounts[key];
    const ride=createSprite(m.sheet);
    if(!ride)return false;
    const tier=growth?.tier??0;
    ride.scale.set(m.scale*(tier===2?1.08:tier===1?1.04:1));
    if(m.tint)ride.tint=m.tint;
    ride.play?.('walk');
    const p=game.player;
    p.view.addChildAt(ride,p.view.getChildIndex(p.sprite));
    onNotice?.(`✦ 騎乘「${m.name}」疾馳進場！`);
    let age=0;
    const duration=1200;
    game.addFx?.({
      view:ride,
      update(ms){
        age+=ms;
        if(age>=duration||p.dead||!ride.parent){
          p.sprite.y=0;
          try{ride.destroy()}catch{}
          return true;
        }
        const t=age/duration;
        ride.dir=p.sprite.dir;
        ride.update?.(ms);
        const liftFactor=t<0.75?1:Math.max(0,(1-t)/0.25);
        p.sprite.y=-m.lift*liftFactor;
        ride.alpha=t<0.75?1:Math.max(0,(1-t)/0.25);
        return false;
      }
    });
    return true;
  }catch{return false}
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

// The 3D billboard renderer draws textured sprites, not vector graphics.
const petArt=new Map();
function formSprite(form,Sprite){
  if(petArt.has(form))return new Sprite(petArt.get(form));
  const c=document.createElement('canvas');
  c.width=160;c.height=88;
  const ctx=c.getContext('2d');
  ctx.scale(2,2);ctx.translate(40,22);ctx.lineJoin='round';
  function path(points,fill,stroke){
    ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    ctx.closePath();ctx.fillStyle=fill;ctx.fill();
    ctx.lineWidth=1.3;ctx.strokeStyle=stroke;ctx.stroke();
  }
  function star(x,y,r){
    ctx.save();ctx.translate(x,y);
    path([[0,-r],[2,-2],[r,0],[2,2],[0,r],[-2,2],[-r,0],[-2,-2]],'#fff9ad','#b16c13');
    ctx.fillStyle='#fff';ctx.fillRect(-1,-2,2,4);ctx.restore();
  }
  if(form==='wings'){
    for(const side of [-1,1]){
      ctx.save();ctx.scale(side,1);
      for(let i=0;i<3;i++){
        const x=36-i*4,y=-17+i*10;
        path([[6,6],[x-12,y+6],[x,y],[x-3,y+10],[x-9,y+15],[12,12]],['#99ecff','#c2caff','#f4d6ff'][i],'#5945ad');
        path([[13,7],[x-2,y+3],[x-8,y+9]],'#fff','#ddfaff');
      }
      star(26,-7,5);ctx.restore();
    }
  }else{
    ctx.beginPath();ctx.ellipse(0,5,18,4,0,0,Math.PI*2);
    ctx.strokeStyle='#b57012';ctx.lineWidth=4;ctx.stroke();
    ctx.strokeStyle='#ffef85';ctx.lineWidth=2;ctx.stroke();
    path([[-13,4],[-16,-9],[-7,-4],[0,-13],[7,-4],[16,-9],[13,4]],'#ffcc4c','#9d5413');
    star(0,-5,7);star(20,0,4);star(-20,0,4);
  }
  const sprite=Sprite.from(c,true);
  petArt.set(form,sprite.texture);
  return sprite;
}
export function dressPet(actor,pet,Sprite){
  if(!actor)return;
  actor.starArt?.destroy();actor.starArt=null;
  if(!pet?.evolved||pet.form==='normal')return;
  const wings=pet.form==='wings',art=formSprite(pet.form,Sprite);
  const h=Math.max(18,Math.min(86,actor.sprite.height||32));
  art.anchor.set(.5,.5);
  art.scale.set(wings?Math.min(.85,Math.max(.5,actor.sprite.width/100)):.47);
  art.y=wings?-h*.55:-h-2;
  actor.view.addChildAt(art,wings?1:actor.view.children.length);
  actor.starArt=art;
}
