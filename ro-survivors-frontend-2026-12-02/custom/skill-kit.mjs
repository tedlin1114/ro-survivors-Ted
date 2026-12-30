import {skillSet,validSkillSet,sameSkills,checkSkills,describeSkills,encodeSkills,decodeSkills,TRIAL_LENGTHS,trialOptions,skillBook,saveFavorite,damageComparison,BOOK_LIMIT} from './skill-kit-core.mjs';

function el(tag,text,cls){
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  if(cls)n.className=cls;
  return n;
}
function button(title,onClick,primary=false){
  const node=el('button',title,'ro-btn small'+(primary?' primary':''));
  node.type='button';node.onclick=onClick;return node;
}

function showShare(modal,set,preview,copyLabel='複製我的配點'){
  const {body,actions,dialog}=modal('分享與匯入技能組');
  const input=el('textarea');
  input.rows=3;input.maxLength=30000;input.className='kit-code';
  input.placeholder='在這裡貼上 RO1. 分享碼';
  input.setAttribute('aria-label','技能組分享碼');
  const status=el('div',null,'kit-note');status.setAttribute('role','status');
  const code=encodeSkills(set);
  input.value=code;
  body.append(el('p','分享碼只含職業、專精和天賦點數。好友可在同職業角色上預覽。'),input,status);
  const copy=button(copyLabel,async()=>{
    input.value=code;input.focus();input.select();
    try{await navigator.clipboard.writeText(code);status.textContent='已複製分享碼。'}
    catch{status.textContent=document.execCommand('copy')?'已複製分享碼。':'請長按選取的文字複製。'}
  });
  const reset=button('清空輸入框',()=>{
    input.value='';input.focus();status.textContent='請貼上好友的分享碼。';
  });
  actions.append(copy,reset,button('預覽匯入',()=>{
    try{preview(decodeSkills(input.value),'匯入技能組');dialog.close()}
    catch(e){status.textContent=e.message}
  },true));
}

export function kitActions(hero,modal,preview,notify){
  const row=el('div',null,'kit-actions');
  const undo=button('還原上次配點',()=>{
    try{preview(hero.previousSkills,'還原上次配點')}catch(e){notify(e.message,true)}
  });
  undo.disabled=!validSkillSet(hero.previousSkills)||hero.previousSkills.job!==hero.job;
  row.append(button('角色配置',()=>document.getElementById('ted-profiles')?.click()),undo,
    button('分享／匯入',()=>showShare(modal,skillSet(hero),preview)),
    button('收藏／戰報',()=>openBook(modal,hero,preview)));
  return row;
}

export function skillPreview({api,hero,modal,set,title,saveLabel,afterSave,details,options}){
  const env=api.talentContext(hero);
  const checked=checkSkills(hero,set,env);
  const before=skillSet(hero);
  const changed=!sameSkills(before,checked);
  const {dialog,body,actions}=modal(title);
  dialog.classList.add('kit-preview');
  const cards=el('div',null,'kit-compare');
  const descriptions=[before,checked].map(s=>describeSkills(s,env));
  descriptions.forEach(({title,skills,points},i)=>{
    const card=el('section');
    card.append(el('small',i?'B　預覽':'A　目前'),el('b',title+' · '+points+' 點'),
      el('span',skills.join('、')||'無已學主動技能'));
    cards.append(card);
  });
  const diff=el('details');
  const ranks=el('ul');
  for(const key of new Set([...Object.keys(before.talents),...Object.keys(checked.talents)])){
    const old=before.talents[key]??0,now=checked.talents[key]??0;
    const t=env.talentById(key);
    if(old!==now)ranks.append(el('li',(t?.name||key)+'　'+old+' → '+now));
  }
  diff.append(el('summary','配點變化（'+ranks.childElementCount+'）'),ranks);
  body.append(cards);
  if(details)body.append(el('p',details,'kit-note'));
  const full=el('details'),all=el('ul');
  full.append(el('summary','B 完整配點'),all);
  for(const [key,n] of Object.entries(checked.talents)){
    const t=env.talentById(key);
    all.append(el('li',(t.name||key)+'　Lv.'+n+'/'+t.maxRank));
  }
  body.append(diff);
  if(all.childElementCount)body.append(full);
  const controls=el('div',null,'kit-actions');
  const count=el('select');count.setAttribute('aria-label','試打目標');
  count.add(new Option('單體波利','1'));count.add(new Option('群體波利 ×6','6'));
  const duration=el('select');duration.setAttribute('aria-label','每組試打秒數');
  for(const n of TRIAL_LENGTHS)duration.add(new Option('各 '+n+' 秒',String(n)));
  const initial=trialOptions(options?.count,options?.seconds);
  count.value=String(initial.count);
  duration.value=String(initial.seconds);
  const note=el('div',changed?'免費切換，保留前一次配點。試打不會變更存檔。':'與目前配點相同。','kit-note');
  note.setAttribute('role','status');
  function guard(fn){
    return ()=>{
      try{
        const latest=api.character(hero.id);
        if(!latest||latest.jobLevel!==hero.jobLevel||latest.advancedJob!==hero.advancedJob||
          !sameSkills(before,skillSet(latest)))throw Error('角色已變動，請重新預覽。');
        if(!api.offline()||(api.game()&&api.game().state!=='over'))throw Error('請先返回單人廣場。');
        fn();
      }catch(e){note.textContent=e.message;note.classList.add('ted-error')}
    };
  }
  const trial=button('A/B 試打',guard(()=>{
    api.compareSkills(hero.id,checked,Number(count.value),descriptions.map(d=>d.title),Number(duration.value));
    dialog.close();
  }));
  const confirm=button(saveLabel,guard(()=>{
    api.applySkillSwitch(hero.id,checked);
    dialog.close();afterSave(checked,descriptions[1]);
  }),true);
  trial.disabled=confirm.disabled=!changed;
  controls.append(count,duration,trial);
  actions.append(button('收藏 B',()=>editFavorite(modal,hero,checked,descriptions[1].title,null,()=>{
    note.classList.remove('ted-error');note.textContent='已收藏 B，可在「收藏／戰報」查看。角色配點未變更。';
  })));
  if(changed)body.append(controls);
  body.append(note);actions.append(confirm);
}

function editFavorite(modal,hero,set,title,previous=null,refresh){
  const {body,actions,dialog}=modal(previous?'重新命名':'收藏技能組');
  const input=el('input',null,'kit-name');
  input.maxLength=24;input.value=title.slice(0,24);input.placeholder='輸入收藏名稱';
  input.setAttribute('aria-label','收藏名稱');
  const note=el('p','只在此瀏覽器保存技能配點，不會更動角色。','kit-note');
  note.setAttribute('role','status');
  function save(){
    try{
      const book=skillBook(hero,'favorites');
      book.write(saveFavorite(book.read(),input.value,set,previous));
      dialog.close();refresh?.();
    }catch(e){
      note.textContent=e instanceof DOMException?'瀏覽器無法保存收藏，請檢查儲存空間。':e.message;
      note.classList.add('ted-error');
    }
  }
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)save()};
  body.append(input,note);
  actions.append(button('儲存',save,true));
  input.focus();input.select();
}

function openBook(modal,hero,preview){
  const {dialog,body,actions}=modal('技能收藏與試打戰報');
  dialog.classList.add('kit-preview');
  actions.firstChild.textContent='關閉';
  const tabs=el('div',null,'kit-actions');
  const list=el('div'),note=el('p',null,'kit-note');
  note.setAttribute('role','status');
  const fav=button('我的收藏',()=>render('favorites'));
  const history=button('歷史戰報',()=>render('reports'));
  tabs.append(fav,history);
  body.append(tabs,note,list);
  function fail(error){
    note.textContent=error instanceof DOMException?'無法存取本機資料，請檢查瀏覽器設定。':error.message;
    note.classList.add('ted-error');body.scrollTop=0;
  }
  function review(set,title,options){
    try{
      preview(set,title,options?'依原目標與時間，使用角色目前的裝備與配點作為 A。':null,options);
      dialog.close();
    }catch(e){fail(e)}
  }
  function render(kind){
    const favorites=kind==='favorites',book=skillBook(hero,kind);
    const refresh=()=>render(kind);
    fav.classList.toggle('primary',favorites);history.classList.toggle('primary',!favorites);
    list.replaceChildren();note.classList.remove('ted-error');
    let items;
    try{items=book.read()}catch(e){fail(e);return}
    note.textContent='僅存於本機 · '+(favorites?'收藏 '+items.length+' / '+BOOK_LIMIT:'保留最近 '+BOOK_LIMIT+' 場完整試打');
    if(favorites)list.append(button('收藏目前配點',()=>editFavorite(modal,hero,skillSet(hero),'',null,refresh)));
    if(!items.length)list.append(el('p',favorites?'尚未收藏。也可從配點預覽收藏 B。':'完成兩組試打後，戰報會出現在這裡。'));
    for(const item of items){
      const row=el('section',null,'kit-record');
      const tools=el('div',null,'kit-actions');
      const remove=button('移除',()=>{
        if(remove.textContent==='移除'){remove.textContent='確認移除';return}
        try{
          book.write(book.read().filter(entry=>favorites?entry.name!==item.name:entry.at!==item.at));
          refresh();
        }catch(e){fail(e)}
      });
      if(favorites){
        row.append(el('b',item.name));
        tools.append(button('預覽',()=>review(item.set,'收藏 · '+item.name),true),
          button('改名',()=>editFavorite(modal,hero,item.set,item.name,item.name,refresh)),
          button('分享',()=>showShare(modal,item.set,(set,title)=>{preview(set,title);dialog.close()},'複製收藏配點')));
      }else{
        const [a,b]=item.rounds;
        row.append(el('small',new Date(item.at).toLocaleString('zh-TW')+' · 波利 ×'+item.count+' · 各 '+item.seconds+' 秒'),
          el('b',a.title+' '+a.dps.toLocaleString()+' → '+b.title+' '+b.dps.toLocaleString()+' DPS'));
        tools.append(button('戰報',()=>{
          const view=modal('歷史試打戰報');
          view.dialog.classList.add('kit-preview');
          view.actions.firstChild.textContent='返回';
          renderReport(view.body,item);
        }),button('預覽 A',()=>review(item.sets[0],'歷史配點 A',item)),
        button('預覽 B／重試',()=>review(item.sets[1],'歷史配點 B',item),true));
      }
      tools.append(remove);row.append(tools);list.append(row);
    }
  }
  render('favorites');
}

function renderReport(body,{rounds,count,seconds}){
  const [a,b]=rounds;
  const delta=a.dps?((b.dps/a.dps-1)*100).toFixed(1):null;
  const label=delta===null?'A 無傷害，無法計算差距':Number(delta)===0?'兩組 DPS 相同':'B 相較 A　'+(delta>0?'+':'')+delta+'% DPS';
  body.classList.add('kit-report');
  const scores=el('div',null,'kit-scores');
  body.append(el('b',label),el('p','相同裝備 · 波利 ×'+count+' · 每組 '+seconds+' 秒 · 無升級卡'),scores);
  const max=Math.max(a.dps,b.dps,1);
  for(const [i,result] of rounds.entries()){
    const line=el('div',null,'kit-score');
    const bar=el('progress');bar.max=max;bar.value=result.dps;
    bar.setAttribute('aria-label',i?'B DPS':'A DPS');
    line.append(el('b',(i?'B　':'A　')+result.title),el('span',result.dps.toLocaleString()+' DPS'),bar);
    line.append(el('small','總傷害 '+Math.round(result.total).toLocaleString()));
    scores.append(line);
  }
  const table=el('table',null,'kit-damage');
  table.append(el('caption','各技能傷害與占比'));
  const head=table.createTHead().insertRow();
  for(const text of ['技能','A','B','B − A'])head.append(el('th',text));
  const tbody=table.createTBody();
  for(const {name,damage,share,delta} of damageComparison(rounds)){
    const row=tbody.insertRow();
    row.append(el('th',name));
    damage.forEach((num,i)=>row.insertCell().append(Math.round(num).toLocaleString(),el('small',share[i].toFixed(1)+'%')));
    const diff=Math.round(delta);
    row.insertCell().append(el('b',(diff>0?'+':'')+diff.toLocaleString(),diff>0?'kit-gain':diff<0?'kit-loss':''));
  }
  body.append(tbody.rows.length?table:el('p','兩組都沒有造成傷害。'));
  body.append(el('p','試打包含普攻與已習得的主動技能。暴擊、走位會影響結果。試打不會變更配點。','kit-note'));
}

export function showComparison(modal,comparison,leave,review){
  const {dialog,body,actions}=modal('技能組試打結果');
  dialog.classList.add('kit-preview');
  actions.firstChild.textContent='返回廣場';
  const {heroes,results:rounds,count,seconds}=comparison;
  const report={at:Date.now(),sets:heroes.map(skillSet),rounds,count,seconds};
  renderReport(body,report);
  const book=skillBook(heroes[0],'reports');
  try{
    book.write([report,...book.read()]);
    body.append(el('small','已存至本機「收藏／戰報」。'));
  }catch{body.append(el('p','本次戰報無法存至本機。','kit-note ted-error'))}
  let onClose=leave;
  actions.append(button('再看 B 配點',()=>{onClose=review;dialog.close()},true));
  dialog.addEventListener('close',()=>onClose(),{once:true});
}
