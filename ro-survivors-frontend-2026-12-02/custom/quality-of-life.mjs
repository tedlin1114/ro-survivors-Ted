import { QUALITIES, equipmentPlan, saleCandidates, shouldFilterGear, makeBackup, validateBackup, restoreBackup, isLocalDeveloper } from './quality-of-life-core.mjs';
import { openCardWorkshop, openStarUpgrade, openAffixReroll } from './progression.mjs';
import { mountSetSummary, mountNgSelector, syncNgHudBadge, handleNgRunEnd } from './sets-ng.mjs';
import { mountStatAllocator } from './stats-balance.mjs';
import { initCloudSync } from './cloud-sync.mjs';
import { initOnlineSocial } from './online-social.mjs';
import { mountFloatingChat } from './floating-chat.mjs';

import {showActivities,showRefine,reportPractice} from './winter-lab.mjs';
let cloudState;
let api, developer = null, onlineSocial = null;
const prefsKey = 'ro-survivors-ted.qol.v1';
let prefs = { minimum: 0, compact: true };
try { const saved = JSON.parse(localStorage.getItem(prefsKey)); if (saved) prefs = { minimum: [0,1,2,3,4].includes(saved.minimum) ? saved.minimum : 0, compact: saved.compact !== false }; } catch {}
const $ = id => document.getElementById(id);
function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function button(text, action) {
  const node = el('button', text, 'ro-btn small'); node.type = 'button'; node.onclick = action; return node;
}
function persist() { try { localStorage.setItem(prefsKey, JSON.stringify(prefs)); } catch {} }
function message(text, important = false) {
  const feed = $('ted-loot-feed');
  const item = el('div', text, important ? 'ted-drop important' : 'ted-drop');
  feed.prepend(item);
  while (feed.children.length > 6) feed.lastChild.remove();
  setTimeout(() => item.remove(), important ? 10000 : 6000);
}
function modal(title) {
  const dialog = el('dialog', null, 'ted-dialog');
  const heading = el('h1', title); heading.id = 'ted-dialog-title'; dialog.setAttribute('aria-labelledby', heading.id);
  const body = el('div'); const actions = el('div', null, 'ted-actions');
  const cancel = button('取消', () => dialog.close()); cancel.autofocus = true; actions.append(cancel);
  dialog.append(heading, body, actions); document.body.append(dialog);
  // Keep game-wide keyboard shortcuts from acting on keys typed inside this modal.
  dialog.addEventListener('keydown', e => e.stopPropagation());
  dialog.addEventListener('close', () => { dialog.returnValue = ''; dialog.remove(); });
  dialog.showModal();
  return { dialog, body, actions };
}
function ready() {
  if (!api.offline()) throw new Error('此功能僅適用單機存檔。');
  if (api.game() && api.game().state !== 'over') throw new Error('請先結束戰鬥再整理裝備。');
}
function handle(action) { return () => { try { action(); } catch (error) { message(error.message, true); } }; }
function mountButton(parent, id, text, action) {
  let b = $(id); if (!b) { b = button(text, handle(action)); b.id = id; parent?.prepend(b); }
  b.onclick = handle(action); return b;
}
function previewEquipment(id, refresh) {
  ready();
  const char = api.character(id); if (!char) return;
  const plan = equipmentPlan(char, api);
  const { dialog, body, actions } = modal('一鍵穿裝 · 確認替換');
  body.append(el('p', `戰力 ${plan.before} → ${plan.after}`), el('p', '依戰力推薦，保留武器類型與雙手／單手配置；不保證適合每個技能流派。'));
  const name = uid => { const item = char.inventory.find(i => i.uid === uid); return item ? api.itemName(item) : '空欄位'; };
  const list = el('ul');
  for (const change of plan.changes) list.append(el('li', `${api.slotName(change.slot)}：${name(change.before)} → ${name(change.after)}`));
  body.append(list);
  if (!plan.changes.length) { body.append(el('p', '目前沒有戰力更高且符合條件的裝備。')); return; }
  const signature = JSON.stringify(char);
  actions.append(button('確認穿裝', handle(() => {
    ready();
    const latest = api.character(id);
    if (JSON.stringify(latest) !== signature) throw new Error('裝備資料已變更，請關閉後重新預覽。');
    api.saveEquipment(id, plan.equipped); refresh(); dialog.close(); message(`已替換 ${plan.changes.length} 個裝備欄位。`);
  })));
}
function batchSale(owner, refresh) {
  ready();
  const { dialog, body, actions } = modal('一鍵販賣 · 品質篩選');
  body.append(el('p', '穿著中（包含其他角色）與已上鎖的裝備永不販賣。卡片冊與寵物不會被選取。'));
  const filters = el('fieldset'); filters.append(el('legend', '選擇要出售的品質'));
  const selected = new Set([0, 1, 2]);
  const summary = el('p'), list = el('ul'), error = el('p', '', 'ted-error'); error.setAttribute('role','alert');
  const keep = el('input'); keep.type = 'checkbox'; keep.checked = true;
  const keepLabel = el('label'); keepLabel.append(keep, document.createTextNode('保留已精煉、插卡或鑲寶石的裝備'));
  let candidates = [], signature = '', confirmed = false;
  const confirm = button('預覽販賣', () => {
    try {
      ready();
      const account = api.account();
      if (!confirmed) { confirmed = true; render(false); confirm.textContent = '確認出售'; return; }
      const fresh = saleCandidates(account, api.equippedIds(), [...selected], owner, keep.checked).filter(i => api.definition(i.itemId));
      if (JSON.stringify(fresh) !== signature) { confirmed = false; render(); throw new Error('物品已變更，請重新確認。'); }
      const ids = new Set(fresh.map(i => i.uid));
      const gain = fresh.reduce((sum, item) => sum + api.salePrice(item), 0);
      for (const item of fresh) for (const card of item.cards) if (card) account.cards[card] = (account.cards[card] ?? 0) + 1;
      account.inventory = account.inventory.filter(i => !ids.has(i.uid)); account.kafra += gain;
      api.saveAccount(account); refresh(); dialog.close(); message(`已出售 ${fresh.length} 件裝備，獲得 ${gain} 卡普拉點數。`);
    } catch (e) { error.textContent = e.message; }
  });
  function render(reset = true) {
    if (reset) { confirmed = false; confirm.textContent = '預覽販賣'; }
    candidates = saleCandidates(api.account(), api.equippedIds(), [...selected], owner, keep.checked).filter(i => api.definition(i.itemId));
    signature = JSON.stringify(candidates);
    summary.textContent = `${candidates.length} 件 · 預計獲得 ${candidates.reduce((sum, i) => sum + api.salePrice(i), 0)} 卡普拉點數`;
    list.replaceChildren(...candidates.map(i => el('li', `${api.itemName(i)} · ${QUALITIES[i.quality ?? 0]} · ${api.salePrice(i)} 點`)));
    confirm.disabled = !candidates.length;
    error.textContent = confirmed && !keep.checked ? '已包含強化裝備；插卡會退回卡冊，鑲嵌寶石依原販售規則會消失。' : '';
  }
  QUALITIES.forEach((name, q) => {
    const label = el('label'), check = el('input'); check.type = 'checkbox'; check.checked = selected.has(q);
    check.onchange = () => { check.checked ? selected.add(q) : selected.delete(q); render(); };
    label.append(check, document.createTextNode(name)); filters.append(label);
  });
  keep.onchange = () => render(); body.append(filters, keepLabel, summary, list, error); actions.append(confirm); render();
}
function download(data, prefix = 'RO-Ted-備份') {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = el('a'); link.href = url; link.download = `${prefix}-${new Date().toISOString().replace(/[:.]/g,'-')}.json`;
  link.click(); setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function backups() {
  const { dialog, body, actions } = modal('存檔備份與還原');
  body.append(el('p', '備份此網址的單人角色、裝備、卡片、寵物、進度與中途存檔。不包含登入憑證。不同網址的存檔各自獨立。'));
  const status = el('p'); status.setAttribute('role','status'); body.append(status);
  const assertMenu = () => { ready(); if (!api.canRestore()) throw new Error('請先回到角色選擇或首頁，再備份或還原，確保存檔一致。'); };
  actions.append(button('匯出備份', () => { try { assertMenu(); const data=makeBackup(localStorage); validateBackup(JSON.stringify(data)); download(data); status.textContent='已下載備份。'; } catch(e) { status.textContent=e.message; } }));
  const input = el('input'); input.type='file'; input.accept='.json,application/json'; input.setAttribute('aria-label','選擇存檔備份 JSON');
  const restore = button('選擇備份檔', () => { try { assertMenu(); input.click(); } catch(e) { status.textContent=e.message; } });
  input.hidden = true; body.append(input); actions.append(restore);
  input.onchange = async () => {
    try {
      assertMenu(); const file=input.files[0]; if (!file) return;
      if (file.size>10*1024*1024) throw new Error('備份超過 10 MB。');
      const data=validateBackup(await file.text());
      api.validateItems(data);
      const chars=JSON.parse(data.entries['ro-survivors.characters.v1']);
      status.textContent=`將還原 ${chars.length} 位角色：${chars.map(c=>c.name).join('、')}。現有進度將被取代，確認時會先下載目前存檔的備份。`;
      restore.textContent='確認覆蓋並重新載入';
      restore.onclick=() => {
        try { assertMenu(); download(makeBackup(localStorage),'RO-Ted-還原前備份'); restoreBackup(localStorage,data); dialog.close(); location.reload(); }
        catch(e) { status.textContent=e.message; }
      };
    } catch(e) { status.textContent=e.message; }
  };
}
export const TedQol = {
  init(adapter) {
    mountFloatingChat($('chat-toggle'));
    api=adapter;
    const feed=el('div'); feed.id='ted-loot-feed'; feed.setAttribute('aria-live','polite'); feed.setAttribute('aria-label','取得物品'); document.body.append(feed);
    mountButton($('sp-top'),'ted-backup-home','存檔備份',backups);
    mountButton($('lobby-actions'),'ted-backup-lobby','存檔備份',backups);
    const cloud = cloudState = initCloudSync(api, modal, message);
    onlineSocial = initOnlineSocial(api, modal, message, cloud);
    const controls=el('div',null,'ted-run-controls'); $('timer-box').append(controls);
    const filter=button('',()=>{prefs.minimum=(prefs.minimum+1)%5;persist();render();});
    const compact=button('',()=>{prefs.compact=!prefs.compact;persist();render();});
    function render(){filter.textContent=`裝備：${prefs.minimum ? QUALITIES[prefs.minimum]+'以上':'全部'}`; filter.title='僅篩選一般裝備；保留卡片、寵物蛋與劇情物品。';compact.textContent=`精簡掉落：${prefs.compact?'開':'關'}`;compact.setAttribute('aria-pressed',String(prefs.compact));}
    controls.append(filter,compact);render();
    if (isLocalDeveloper(location.hostname)) import('./dev-autoplay.mjs').then(m=>{developer=m.createAutoplay(api,controls,message);}).catch(e=>message('本機掛機工具載入失敗：'+e.message,true));
  },
  character(id,refresh){
    if(!api?.offline())return;
    const sync=()=>{refresh();mountSetSummary(api,id,modal);mountStatAllocator(api,id,modal,message,sync);};
    mountButton($('cp-tab-equip'),'ted-equip','一鍵穿裝',()=>previewEquipment(id,sync));
    mountSetSummary(api,id,modal);
    mountStatAllocator(api,id,modal,message,sync);
    mountButton($('cp-tab-cards'),'ted-card-workshop','卡片回收／合成',()=>{ready();openCardWorkshop(api,modal,message,sync);});
  },
  stages(){
    if(api?.offline())mountNgSelector(api,message);
  },
  lobby(){
    onlineSocial?.refresh?.();
  },
  ngHud(game){syncNgHudBadge(game);},
  runEnd(game,win){handleNgRunEnd(api,game,win,message);},
  shop(id,refresh){
    if(!api?.offline())return;
    mountButton($('shop-sell'),'ted-sell','一鍵販賣',()=>batchSale(id,refresh));
    mountButton($('shop-sell'),'ted-card-workshop-shop','卡片回收／合成',()=>{ready();openCardWorkshop(api,modal,message,refresh);});
  },
  activities(actions,enabled){showActivities(modal,api,actions,enabled)},
  practiceReport(game,skills,leave){reportPractice(modal,game,skills,leave)},
  smith(id,refresh,smith){
    if(!api?.offline())return;
    const smithBody = $('smith')?.querySelector('.smith-body');
    let bar = $('ted-smith-bar');
    if(!bar && smithBody){
      bar = el('div', null, 'ted-smith-bar');
      bar.id = 'ted-smith-bar';
      smithBody.parentNode.insertBefore(bar, smithBody);
    }
    if(bar){
      mountButton(bar,'ted-chain','連續精煉',()=>{ready();showRefine(modal,api,smith,()=>cloudState.canRefine())});
      mountButton(bar,'ted-reroll','詞條洗鍊',()=>{ready();openAffixReroll(api,id,modal,message,refresh);});
      mountButton(bar,'ted-star','裝備升星 ★',()=>{ready();openStarUpgrade(api,id,modal,message,refresh);});
    }
  },
  filter(game,kind,quality,special=false){return shouldFilterGear(game,kind,quality,prefs.minimum,special);},
  reveal(game,drop){
    if(!api || game?.coop || !(['gear','card'].includes(drop.kind)||developer?.active(game)&&drop.kind==='egg') || !(prefs.compact || developer?.active(game)))return false;
    message(`${drop.kind==='card'?'獲得卡片':drop.kind==='egg'?'獲得寵物蛋':'獲得裝備'}：${api.dropName(drop)}${QUALITIES[drop.quality]?' · '+QUALITIES[drop.quality]:''}`,drop.kind==='card'||drop.quality>=4);
    if(game.state==='reveal')game.state='playing';return true;
  },
  tick(game){developer?.tick(game);},
  auto(game){return developer?.active(game)??false;},
  stop(){developer?.stop();syncNgHudBadge(null);}
};
