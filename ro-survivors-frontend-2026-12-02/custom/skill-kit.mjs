import {skillSet,validSkillSet,sameSkills,checkSkills,describeSkills,encodeSkills,decodeSkills,TEST_SECONDS} from './skill-kit-core.mjs';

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

function showShare(modal,set,preview){
  const {body,actions,dialog}=modal('分享與匯入技能組');
  const input=el('textarea');
  input.rows=3;input.maxLength=30000;input.className='kit-code';
  input.placeholder='在這裡貼上 RO1. 分享碼';
  input.setAttribute('aria-label','技能組分享碼');
  const status=el('div',null,'kit-note');status.setAttribute('role','status');
  const code=encodeSkills(set);
  input.value=code;
  body.append(el('p','分享碼只含職業、專精和天賦點數。好友可在同職業角色上預覽。'),input,status);
  const copy=button('複製我的配點',async()=>{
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
    button('分享／匯入',()=>showShare(modal,skillSet(hero),preview)));
  return row;
}

export function skillPreview({api,hero,modal,set,title,saveLabel,afterSave,details}){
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
  const trial=button('A/B 試打 · 各 '+TEST_SECONDS+' 秒',guard(()=>{
    api.compareSkills(hero.id,checked,Number(count.value),descriptions.map(d=>d.title));
    dialog.close();
  }));
  const confirm=button(saveLabel,guard(()=>{
    api.applySkillSwitch(hero.id,checked);
    dialog.close();afterSave(checked,descriptions[1]);
  }),true);
  trial.disabled=confirm.disabled=!changed;
  controls.append(count,trial);
  if(changed)body.append(controls);
  body.append(note);actions.append(confirm);
}

export function showComparison(modal,rounds,count,leave,review){
  const {dialog,body,actions}=modal('技能組試打結果');
  dialog.classList.add('kit-preview');
  actions.firstChild.textContent='返回廣場';
  const [a,b]=rounds;
  const delta=a.dps?((b.dps/a.dps-1)*100).toFixed(1):null;
  const label=delta===null?'A 無傷害，無法計算差距':Number(delta)===0?'兩組 DPS 相同':'B 相較 A　'+(delta>0?'+':'')+delta+'% DPS';
  body.append(el('b',label),el('p','相同裝備 · 波利 ×'+count+' · 每組 '+TEST_SECONDS+' 秒 · 無升級卡'));
  const max=Math.max(a.dps,b.dps,1);
  for(const [i,result] of rounds.entries()){
    const line=el('div',null,'kit-score');
    const bar=el('progress');bar.max=max;bar.value=result.dps;
    line.append(el('b',(i?'B　':'A　')+result.title),el('span',result.dps.toLocaleString()+' DPS'),bar);
    const breakdown=el('details');
    breakdown.append(el('summary','總傷害 '+Math.round(result.total).toLocaleString()+' · 技能明細'));
    for(const row of result.rows)breakdown.append(el('div',row.name+'　'+Math.round(row.damage).toLocaleString()));
    body.append(line,breakdown);
  }
  body.append(el('p','試打包含普攻與已習得的主動技能。暴擊、走位會影響結果。角色仍使用原配點。','kit-note'));
  let onClose=leave;
  actions.append(button('再看 B 配點',()=>{onClose=review;dialog.close()},true));
  dialog.addEventListener('close',()=>onClose(),{once:true});
}
