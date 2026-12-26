import {celebratePet} from './companions.mjs';
import {petSkill,raiseStar,starCosts} from './companions-core.mjs';
import {skillProfile,careers,ascended,choosePath,statNames,runes,train,enchant,ownedCards,bonds,palette,endlessSpec} from './ascension-core.mjs';

export function openGrowth(api,id,modal,refresh,ready,initial=0){
  ready();
  const {dialog,body,actions}=modal('冒險者養成');
  dialog.classList.add('ted-growth');
  const make=(tag,text)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;return el};
  const tabs=make('nav'),panel=make('section'),notice=make('span');
  notice.setAttribute('role','status');actions.prepend(notice);body.append(tabs,panel);
  let tab=initial;
  const button=(label,fn,disabled=false)=>{
    const b=make('button',label);b.className='ro-btn small';b.type='button';b.disabled=disabled;
    b.onclick=()=>{try{ready();notice.textContent='';fn()}catch(error){notice.textContent=error.message}};
    return b;
  };
  const text=s=>panel.append(make('p',s));
  const line=(...nodes)=>{const row=make('div');row.className='ted-set-line';row.append(...nodes);panel.append(row)};
  const done=msg=>{refresh();draw();notice.textContent=msg};
  const save=(key,value)=>{api.saveGrowth(id,key,value);done('設定已保存。')};
  const menu=['三轉','寵物','附魔','卡片圖鑑','外觀','無限塔'];
  menu.forEach((name,i)=>tabs.append(button(name,()=>{tab=i;draw()})));
  function draw(){
    const hero=api.character(id),account=api.account();
    if(!hero)throw Error('找不到角色。');
    panel.replaceChildren();panel.scrollTop=0;
    Array.from(tabs.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===tab)));
    if(tab===0){
      const career=api.advanced(hero)&&careers[hero.advancedJob];
      text('完成古城二轉且 Base Lv.60 後，選擇技能分支即完成三轉。保留原有技能樹，可在戰鬥外自由切換。');
      if(!career){text('目前未完成古城二轉，或此職業尚無對應路線。');return}
      const [name,strike,ward,key,buff]=career;
      const [targets,radius,,heal,guard]=skillProfile(hero.advancedJob);
      panel.append(make('h2',name+' · Lv.'+hero.level));
      text('職業被動：'+statNames[key]+' +'+Math.round(buff*100)+'%');
      for(const [path,label,desc] of [['strike',strike,`每 12 秒攻擊半徑 ${radius} 內最多 ${targets} 名敵人`],['ward',ward,`每 16 秒回復 ${Math.round(heal*100)}% 生命，4 秒內減傷 ${Math.round(guard*100)}%`]]){
        const active=ascended(hero)&&hero.third.path===path;
        line(button((active?'使用中 · ':'選擇 · ')+label,()=>{
          const current=api.character(id);
          save('third',choosePath(current,path,api.advanced(current)));
        },active||hero.level<60),make('span',desc));
      }
    }else if(tab===1){
      const pet=api.petId(hero);
      line(button('開啟寵物圖鑑',()=>api.openPetBook(id).addEventListener('close',draw,{once:true})));
      if(!pet){text('請先在寵物介面選擇同行寵物。');return}
      const state=account.companions?.[pet],rank=state?.rank??0;
      panel.append(make('h2',api.petName(pet)+' · '+['幼生','成長','成熟','進化'][rank]));
      text('持有卡塵 '+(account.cardDust??0)+' · 各寵物獨立培養，全帳號共用。每階增加 1.5% 傷害或生命。');
      const stars=state?.stars??0;
      text('第 3 階解鎖專屬技能與升星。切換分支保留星級。');
      if(rank===3){
        const cost=starCosts[stars];
        line(make('b','★'.repeat(stars)+'☆'.repeat(3-stars)),button(cost?'升星 · '+cost+' 卡塵':'已滿星',()=>{
          if(!confirm('消耗 '+cost+' 卡塵升至 '+(stars+1)+' 星？'))return;
          const acc=api.account();
          if(api.petId(api.character(id))!==pet)throw Error('同行寵物已變動。');
          raiseStar(acc,pet,stars);api.saveAccount(acc);done('升星成功！');celebratePet(dialog);
        },!cost));
      }
      for(const [branch,label] of [['hunt','狩獵'],['heal','守護']]){
        const same=state?.branch===branch;
        const cost=rank===3?0:20*(rank+1);
        line(button(label+(same?'（目前）':'')+' · '+(cost?'培養 '+cost+' 卡塵':'切換'),()=>{
          const acc=api.account();
          if(api.petId(api.character(id))!==pet||JSON.stringify(acc.companions?.[pet])!==JSON.stringify(state))throw Error('寵物已變動，請重新開啟。');
          if(cost){if(!confirm('花費 '+cost+' 卡塵培養為'+label+'型？'))return;train(acc,pet,branch)}
          else acc.companions[pet].branch=branch;
          api.saveAccount(acc);done('寵物培養已更新。');if(rank===2)celebratePet(dialog);
        },rank===3&&same));
        const skill=petSkill(pet,branch,stars);
        text(skill.name+' · '+skill.text);
      }
    }else if(tab===2){
      text('附魔每次 30 卡塵，會取代原刻紋，保留原詞條與套裝效果。穿戴 3 件同紋再加 4%。詞條洗鍊仍在鐵匠處。');
      const items=Object.values(hero.equipped).map(uid=>account.inventory.find(i=>i.uid===uid)).filter(Boolean);
      if(!items.length){text('請先穿上裝備。');return}
      const select=make('select');select.setAttribute('aria-label','附魔裝備');
      for(const i of items)select.add(new Option(api.itemName(i)+' · '+(runes[i.rune]?.[0]??'無刻紋')+(i.safe?' 🔒':''),i.uid));
      panel.append(select);text('持有卡塵 '+(account.cardDust??0));
      for(const [key,[name,stat,value]] of Object.entries(runes)){
        line(button(name+' · '+statNames[stat]+' +'+Math.round(value*1000)/10+'%',()=>{
          const uid=select.value;
          if(!confirm('為 '+select.selectedOptions[0].text+' 附上'+name+'？消耗 30 卡塵。'))return;
          const acc=api.account();
          if(!Object.values(api.character(id).equipped).includes(uid))throw Error('裝備已變動。');
          enchant(acc,uid,key,id);api.saveAccount(acc);done('附魔完成。');
        }));
      }
    }else if(tab===3){
      const catalog=api.cards(),owned=ownedCards(account,catalog),keys=Object.keys(catalog).map(Number).filter(Number.isInteger);
      text('持有 '+owned.size+' / '+keys.length+' 種 · 每 10 種生命 +1%，上限 10%。計入已插卡片，失去最後一張會取消加成。');
      for(const [name,ids,key,value] of bonds){
        text((ids.every(i=>owned.has(i))?'✓ ':'○ ')+name+' · '+statNames[key]+' +'+value*100+'% ｜ '+ids.map(i=>(owned.has(i)?'✓':'')+api.cardName(i)).join('、'));
      }
      const search=make('input'),list=make('div');search.placeholder='找卡片名稱或編號';
      const show=()=>{list.replaceChildren();const query=search.value.trim().toLowerCase();
        for(const n of keys){const label=n+' '+api.cardName(n);if(label.toLowerCase().includes(query))list.append(make('div',(owned.has(n)?'✓ ':'○ ')+label))}
      };
      search.oninput=show;panel.append(search,list);show();
    }else if(tab===4){
      text('染色使用目前職業的服裝，會替換已選時裝。羽翼和光環在下一場戰鬥顯示，不影響能力。');
      const dye=make('select');dye.setAttribute('aria-label','服裝配色');
      dye.add(new Option('原本職業服裝','original'));
      for(let i=0;i<api.dyeCount(hero);i++)dye.add(new Option('配色 '+(i+1),'dye:'+i));
      dye.value=account.styles?.[id]??'original';
      if(!dye.value)dye.selectedIndex=0;
      line(dye,button('套用染色',()=>{
        const acc=api.account();
        acc.styles={...acc.styles,[id]:dye.value};
        api.saveAccount(acc);done('已保存服裝配色。');
      }));
      const color=make('select');color.setAttribute('aria-label','光色');
      palette.forEach((value,i)=>color.add(new Option(['晨金','冰藍','星紫','薔薇'][i],value)));
      color.value=hero.aura?.color??palette[0];
      const effect=make('select');effect.setAttribute('aria-label','戰鬥外觀');
      for(const [value,label] of Object.entries({none:'關閉',wings:'羽翼',halo:'光環',both:'羽翼與光環'}))effect.add(new Option(label,value));
      effect.value=hero.aura?.kind??'none';
      line(color,effect,button('套用外觀',()=>save('aura',{kind:effect.value,color:color.value})));
    }else{
      const spec=endlessSpec(account);
      text('完成原試煉塔五層後開放。每層獨立開戰，通關自動保存。每週一台灣時間 00:00 更換詞綴，每四週重置賽季。');
      text('本季第 '+(spec.week+1)+' 週 · 歷史最高 '+(account.skyTower?.record??0)+'F');
      panel.append(make('h2',spec.title));
      text(spec.objective+' · '+['怪物密度提升','敵人生命提高 40%','全場落星','敵人傷害提高 25%'][spec.week]);
      text('一般樓層 40 卡普拉、6 卡塵。每五層首領戰 150 卡普拉、30 卡塵。');
      text('入口：遊戲廣場 → 單人試煉塔 → 無限塔。');
    }
  }
  draw();
}
