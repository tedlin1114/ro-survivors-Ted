import {installTouchLayout} from './touch-layout.mjs';
import {openJournal} from './journal.mjs';
import {openAdventure} from './adventure.mjs';
import {showCompanions} from './companions.mjs';
import {openWishlist,celebrateWishlistDrop,openProfiles} from './experience.mjs';
import {matchesWishlist} from './experience-core.mjs';
import {openGrowth} from './ascension.mjs';
import {resolveSet} from './field-tools.mjs';
import { QUALITIES, equipmentPlan, saleCandidates, shouldFilterGear, makeBackup, validateBackup, restoreBackup, isLocalDeveloper } from './quality-of-life-core.mjs';
import { openCardWorkshop, openStarUpgrade, openAffixReroll } from './progression.mjs';
import { mountSetSummary, mountNgSelector, syncNgHudBadge, handleNgRunEnd } from './sets-ng.mjs';
import { mountStatAllocator } from './stats-balance.mjs';
import {showComparison} from './skill-kit.mjs';
import { mountSkillRespec } from './skill-respec.mjs';
import { initCloudSync } from './cloud-sync.mjs';
import { initOnlineSocial } from './online-social.mjs';
import { mountFloatingChat } from './floating-chat.mjs';

import {
  listBorrowableGear,
  borrowGearPlan,
  returnBorrowedGearPlan,
} from './gear-sync-core.mjs';
import {
  DMG_MODES, FX_LEVELS, CLEAN_PRESETS,
  normalizeDmgMode, normalizeFxLevel, cleanPresetFrom, nextCleanPreset,
  normalizeRecycleLevel, nextRecycleLevel, recycleLevelMeta,
} from './farm-qol-core.mjs';

import {showActivities,showRefine,reportPractice} from './winter-lab.mjs';
let cloudState,previewSkills;
let api, developer = null, onlineSocial = null;
const prefsKey = 'ro-survivors-ted.qol.v1';
let prefs = { mode:'auto', minimum: 0, compact: true, dmgMode: 'full', fxLevel: 'full' };
try {
  const saved = JSON.parse(localStorage.getItem(prefsKey));
  if (saved) prefs = {
    mode: ['eco','auto','normal'].includes(saved.mode) ? saved.mode : 'auto',
    minimum: [0,1,2,3,4].includes(saved.minimum) ? saved.minimum : 0,
    compact: saved.compact !== false,
    dmgMode: normalizeDmgMode(saved.dmgMode),
    fxLevel: normalizeFxLevel(saved.fxLevel),
  };
} catch {}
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
function persist() {
  try { localStorage.setItem(prefsKey, JSON.stringify(prefs)); } catch {}
  try { window.dispatchEvent(new Event('ro-save-replaced')); } catch {}
}
function message(text, important = false) {
  const feed = $('ted-loot-feed');
  const item = el('div', text, important ? 'ted-drop important' : 'ted-drop');
  feed.prepend(item);
  while (feed.children.length > 6) feed.lastChild.remove();
  setTimeout(() => item.remove(), important ? 10000 : 6000);
}
let modalSerial=0;
function modal(title) {
  const dialog = el('dialog', null, 'ted-dialog');
  const heading = el('h1', title); heading.id = 'ted-dialog-title-' + (++modalSerial); dialog.setAttribute('aria-labelledby', heading.id);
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
function loadouts(id, refresh) {
  ready();
  const {dialog,body} = modal('裝備配置與保護');
  const hero = api.character(id);
  const feedback = el('p','');
  feedback.setAttribute('role','status');
  body.append(feedback);
  function attempt(fn) {
    return () => {
      try {ready(); fn(api.character(id));}
      catch (error) {feedback.textContent=error.message;}
    };
  }
  for (let i=0;i<3;i++) {
    const preset=hero.gearSets?.[i];
    const row=el('div',null,'ted-set-line');
    const save=button(preset?'覆寫':'儲存',attempt(current=>{
      if (!Object.values(current.equipped).some(Boolean)) throw Error('請先穿上裝備。');
      if (preset && !confirm('覆寫這組裝備配置？')) return;
      api.saveSet(id,i,current.equipped);
      dialog.close();loadouts(id,refresh);
    }));
    row.append(el('b','配置 '+(i+1)),save);
    if (preset) {
      row.append(button('套用',attempt(current=>{
        const equipped=resolveSet(current,preset,api);
        api.saveEquipment(id,equipped);dialog.close();refresh();message('已切換配置 '+(i+1));
      })));
      const names=Object.values(preset).filter(Boolean).map(uid=>{
        const item=hero.inventory.find(v=>v.uid===uid);
        return item?api.itemName(item):'缺少裝備';
      });
      row.append(el('small',names.join('、')));
    }
    body.append(row);
  }
  body.append(el('p','配置只記錄穿戴欄位。請將要保留的裝備上鎖，以免販賣或贈送。'));
  const search=el('input'),list=el('div',null,'ted-lock-list');
  search.placeholder='搜尋背包裝備';
  const items=hero.inventory.filter(i=>!i.owner||i.owner===id);
  let page=0;
  function draw(){
    list.replaceChildren();
    const rows=items.filter(i=>api.itemName(i).toLowerCase().includes(search.value.trim().toLowerCase()));
    if(!rows.length) list.append(el('p','沒有符合的裝備'));
    for(const item of rows.slice(page*15,page*15+15)){
      const row=el('div',null,'ted-set-line');
      const lock=button(item.safe?'🔒 解鎖':'上鎖',attempt(()=>{
        const account=api.account(), live=account.inventory.find(v=>v.uid===item.uid);
        if(!live||Boolean(live.safe)!==Boolean(item.safe)) throw Error('裝備已變動，請重新開啟。');
        live.safe=!live.safe;
        api.saveAccount(account);
        item.safe=live.safe;
        lock.textContent=item.safe?'🔒 解鎖':'上鎖';
        refresh();
      }));
      row.append(lock,el('span',api.itemName(item)+' · '+QUALITIES[item.quality??0]+' +'+(item.refine||0)));
      list.append(row);
    }
    if(page) list.append(button('上一頁',()=>{page--;draw()}));
    if((page+1)*15<rows.length) list.append(button('下一頁',()=>{page++;draw()}));
    list.scrollTop=0;
  }
  search.oninput=()=>{page=0;draw()};
  body.append(search,list);
  draw();
  const auto=button('',attempt(current=>{
    const curLvl=normalizeRecycleLevel(current);
    const nextLvl=nextRecycleLevel(curLvl);
    if(curLvl<0&&nextLvl>=0&&!confirm('一般單人戰鬥結算時，會自動將符合品質上限的新掉落小怪裝備分解為初階精煉礦（普通 1／優良 2／精良 3）。永遠保護願望清單、史詩以上、帶星、附魔、精煉、插卡與傳說裝備。無法復原，確定開啟？'))return;
    api.setRecycle(id,nextLvl);
    hero.autoRecycle=nextLvl>=0;
    hero.autoRecycleLevel=nextLvl;
    label();
    syncRecycleHud();
  }));
  function label(){auto.textContent='自動分解規則：'+recycleLevelMeta(hero).label}
  label();body.append(auto,el('small',' 僅限單人新掉落；永遠保護願望清單、史詩以上、帶星、附魔、精煉、插卡與傳說裝備。'));
}

function openBorrowGear(id, refresh) {
  ready();
  const { dialog, body, actions } = modal('跨角色一鍵借裝／歸還');
  dialog.classList.add('ted-prog-dialog');
  actions.firstChild.textContent = '關閉';
  const status = el('p', '', 'ted-prog-msg');
  status.setAttribute('role', 'status');
  const stage = el('div');
  body.append(
    el('p', '直接向其他分身借穿「未上鎖且本職可用」的共用裝備，練完可一鍵歸還原主。已上鎖裝備永不被借走。', 'ted-muted'),
    status,
    stage
  );

  function render() {
    stage.replaceChildren();
    const chars = api.characters();
    const acc = api.account();
    const hero = chars.find(c => c.id === id);
    if (!hero) return;

    const borrowedEntries = Object.entries(hero.borrowedGear ?? {});
    const invByUid = new Map((acc.inventory ?? []).map(i => [i.uid, i]));

    // Section 1: Currently borrowed items + One-Click Return All
    if (borrowedEntries.length) {
      const box = el('div', null, 'ted-card-box highlight');
      const head = el('div', null, 'ted-ng-head');
      head.append(el('b', `目前借穿中（${borrowedEntries.length} 件）`));
      const retAll = button('一鍵歸還全部原主', () => {
        try {
          ready();
          const res = returnBorrowedGearPlan(api.characters(), api.account(), id, api);
          api.saveCharacters(res.characters);
          const msg = `已歸還 ${res.returned.length} 件給原角色` + (res.toBag.length ? `，另 ${res.toBag.length} 件退回共用背包` : '');
          status.textContent = msg;
          status.className = 'ted-prog-msg ok';
          message(msg);
          refresh();
          render();
        } catch (err) {
          status.textContent = err.message;
          status.className = 'ted-prog-msg error';
        }
      });
      retAll.id = 'ted-return-all-gear';
      retAll.classList.add('primary');
      head.append(retAll);
      box.append(head);

      for (const [uid, origin] of borrowedEntries) {
        const item = invByUid.get(uid);
        const donor = chars.find(c => c.id === origin.fromId);
        const row = el('div', null, 'ted-set-line');
        row.append(
          el('span', `${item ? api.itemName(item) : '已移除裝備'} · 來源：${donor?.name ?? '原角色'}（${api.slotName(origin.fromSlot)}）`),
          button('單件歸還', () => {
            try {
              ready();
              const res = returnBorrowedGearPlan(api.characters(), api.account(), id, api, uid);
              api.saveCharacters(res.characters);
              status.textContent = res.returned.length ? `已歸還給 ${res.returned[0].toName}` : (res.toBag[0]?.reason ?? '已歸還至共用背包');
              status.className = 'ted-prog-msg ok';
              refresh();
              render();
            } catch (err) {
              status.textContent = err.message;
              status.className = 'ted-prog-msg error';
            }
          })
        );
        box.append(row);
      }
      stage.append(box);
    }

    // Section 2: Borrowable gear grouped by donor character
    const groups = listBorrowableGear(chars, acc, id, api);
    if (!groups.length) {
      stage.append(el('p', '其他角色目前沒有未上鎖且本職可借穿的裝備。', 'ted-muted'));
      return;
    }

    for (const g of groups) {
      const box = el('div', null, 'ted-card-box');
      const head = el('div', null, 'ted-ng-head');
      head.append(el('b', `${g.donorName}（${api.jobName(g.donorJob)} Lv.${g.donorLevel}）· 可借 ${g.items.length} 件`));
      const borrowSetBtn = button(`一鍵借整套（${g.items.length} 件）`, () => {
        try {
          ready();
          const res = borrowGearPlan(api.characters(), api.account(), id, g.items.map(x => x.uid), api);
          api.saveCharacters(res.characters);
          const msg = `已向「${g.donorName}」借穿 ${res.borrowed.length} 件裝備`;
          status.textContent = msg;
          status.className = 'ted-prog-msg ok';
          message(msg);
          refresh();
          render();
        } catch (err) {
          status.textContent = err.message;
          status.className = 'ted-prog-msg error';
        }
      });
      borrowSetBtn.classList.add('primary');
      borrowSetBtn.dataset.borrowDonor = g.donorId;
      head.append(borrowSetBtn);
      box.append(head);

      for (const entry of g.items) {
        const row = el('div', null, 'ted-set-line');
        row.append(
          el('span', `${api.slotName(entry.targetSlot)}：${api.itemName(entry.item)}（${QUALITIES[entry.item.quality ?? 0]}）`),
          button('借穿此件', () => {
            try {
              ready();
              const res = borrowGearPlan(api.characters(), api.account(), id, [entry.uid], api);
              api.saveCharacters(res.characters);
              status.textContent = `已借穿「${api.itemName(entry.item)}」`;
              status.className = 'ted-prog-msg ok';
              refresh();
              render();
            } catch (err) {
              status.textContent = err.message;
              status.className = 'ted-prog-msg error';
            }
          })
        );
        box.append(row);
      }
      stage.append(box);
    }
  }

  render();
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
  const keepLabel = el('label'); keepLabel.append(keep, document.createTextNode('保留附魔、升星、精煉、插卡或鑲寶石的裝備'));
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
let syncRecycleHud = () => {};
export const TedQol = {
  mode:()=>prefs.mode,
  setMode(mode){
    if(prefs.mode!==mode){prefs.mode=mode;persist()}
    const button=$('ted-performance');
    if(button)button.textContent='效能：'+({auto:'自動',eco:'省電',normal:'原設定'})[mode];
  },
  dmgMode:()=>prefs.dmgMode,
  fxLevel:()=>prefs.fxLevel,
  cleanLabel(){
    const id=cleanPresetFrom(prefs.dmgMode,prefs.fxLevel);
    return CLEAN_PRESETS.find(p=>p.id===id)?.label??'自訂';
  },
  setDmgMode(mode){
    const next=normalizeDmgMode(mode);
    if(prefs.dmgMode!==next){prefs.dmgMode=next;persist();}
    const b=$('ted-dmg-mode');
    if(b)b.textContent='傷害數字：'+(DMG_MODES.find(m=>m.id===next)?.label??'完整數字');
  },
  setFxLevel(level){
    const next=normalizeFxLevel(level);
    if(prefs.fxLevel!==next){prefs.fxLevel=next;persist();}
    const b=$('ted-fx-level');
    if(b)b.textContent='戰鬥特效：'+(FX_LEVELS.find(f=>f.id===next)?.label??'特效 100%');
  },
  cycleCleanMode(){
    const preset=nextCleanPreset(prefs.dmgMode,prefs.fxLevel);
    TedQol.setDmgMode(preset.dmgMode);
    TedQol.setFxLevel(preset.fxLevel);
    message(`戰鬥畫面：${preset.label}（${DMG_MODES.find(m=>m.id===preset.dmgMode)?.label}／${FX_LEVELS.find(f=>f.id===preset.fxLevel)?.label}）`);
  },
  isWishedGear(itemId){
    if(!api?.account||itemId==null)return false;
    return matchesWishlist(api.account(),{kind:'gear',ref:itemId},api.eggToPet);
  },
  warn(game, source, shape, duration){
    if (!source.def?.boss || game!==api?.game() || game.time < game.nextAlert) return;
    game.nextAlert=game.time+1;
    const cue=shape.kind==='circle'?'離開圓圈':shape.kind==='cone'?'避開扇形':'離開預警區';
    const banner=el('div',null,'ted-drop important');
    $('ted-loot-feed').prepend(banner);
    const label='⚠ '+source.def.name+' · '+cue+' · ';
    let last;
    const update=left=>{
      if(left<=0 || source.dead || source.removed || game!==api.game())return banner.remove();
      const tenths=Math.ceil(left/100);
      if(last!==tenths)banner.textContent=label+(tenths/10).toFixed(1)+' 秒';
      last=tenths;
    };
    update(duration);
    game.alertNodes??=new Set();
    for(const node of game.alertNodes)if(!node.isConnected)game.alertNodes.delete(node);
    game.alertNodes.add(banner);
    return update;
  },
  init(adapter) {
    mountFloatingChat($('chat-toggle'));
    api=adapter;
    api.openPetBook=id=>showCompanions(api,id,modal,ready,0);
    $('pk-book').onclick=handle(()=>api.openPetBook(api.currentCharId()));
    const performanceButton=button('',()=>TedQol.setMode(({auto:'eco',eco:'normal',normal:'auto'})[prefs.mode]));
    performanceButton.id='ted-performance';
    const dmgButton=button('',()=>{
      const idx=DMG_MODES.findIndex(m=>m.id===prefs.dmgMode);
      TedQol.setDmgMode(DMG_MODES[(idx+1)%DMG_MODES.length].id);
    });
    dmgButton.id='ted-dmg-mode';
    const fxButton=button('',()=>{
      const idx=FX_LEVELS.findIndex(f=>f.id===prefs.fxLevel);
      TedQol.setFxLevel(FX_LEVELS[(idx+1)%FX_LEVELS.length].id);
    });
    fxButton.id='ted-fx-level';
    $('opt-body')?.after(performanceButton,dmgButton,fxButton);
    TedQol.setMode(prefs.mode);
    TedQol.setDmgMode(prefs.dmgMode);
    TedQol.setFxLevel(prefs.fxLevel);
    const feed=el('div'); feed.id='ted-loot-feed'; feed.setAttribute('aria-live','polite'); feed.setAttribute('aria-label','取得物品'); document.body.append(feed);
    mountButton($('sp-top'),'ted-backup-home','存檔備份',backups);
    mountButton($('lobby-actions'),'ted-backup-lobby','存檔備份',backups);
    const cloud = cloudState = initCloudSync(api, modal, message);
    onlineSocial = initOnlineSocial(api, modal, message, cloud);
    const controls=el('div',null,'ted-run-controls'); $('timer-box').append(controls);
    const filter=button('',()=>{prefs.minimum=(prefs.minimum+1)%5;persist();render();});
    const compact=button('',()=>{prefs.compact=!prefs.compact;persist();render();});
    const recycleBtn=button('',()=>{
      try{
        if(!api.offline())return;
        const cid=api.currentCharId();
        const hero=cid?api.character(cid):null;
        if(!hero)return;
        const next=nextRecycleLevel(hero);
        api.setRecycle(cid,next);
        render();
        message('自動分解規則：'+recycleLevelMeta(next).label);
      }catch(e){message(e.message,true);}
    });
    recycleBtn.id='ted-recycle-quick';
    function render(){
      filter.textContent=`裝備：${prefs.minimum ? QUALITIES[prefs.minimum]+'以上':'全部'}`;
      filter.title='僅篩選一般裝備；保留卡片、寵物蛋與劇情物品。';
      compact.textContent=`精簡掉落：${prefs.compact?'開':'關'}`;
      compact.setAttribute('aria-pressed',String(prefs.compact));
      const cid=api?.currentCharId?.(),hero=cid?api?.character?.(cid):null;
      const rMeta=recycleLevelMeta(hero);
      recycleBtn.hidden=!api?.offline?.()||!hero;
      recycleBtn.textContent=`分解：${rMeta.short}`;
      recycleBtn.title='單人結算自動分解規則：'+rMeta.label+'（永遠保護願望清單、史詩以上、帶星與附魔裝備）';
      recycleBtn.setAttribute('aria-pressed',String(rMeta.level>=0));
    }
    syncRecycleHud=render;
    controls.append(filter,compact,recycleBtn);render();
    installTouchLayout();
    if (isLocalDeveloper(location.hostname)) import('./dev-autoplay.mjs').then(m=>{developer=m.createAutoplay(api,controls,message);}).catch(e=>message('本機掛機工具載入失敗：'+e.message,true));
  },
  bossTrial(){handle(()=>{ready();onlineSocial?.trial()})()},
  companions(id,tab=0){handle(()=>showCompanions(api,id,modal,ready,tab))()},
  wishlist(){handle(()=>openWishlist(api,modal,ready,message))()},
  profiles(id,refresh){handle(()=>openProfiles(api,id,modal,ready,refresh,message))()},
  adventure(id,tab){handle(()=>openAdventure(api,id,modal,ready,tab))()},
  journal(id,tab){openJournal(api,id,modal,tab)},
  character(id,refresh){
    if(!api?.offline())return;
    const sync=()=>{
      refresh();
      mountSetSummary(api,id,modal);
      mountStatAllocator(api,id,modal,message,sync);
      mountSkillRespec(api,id,modal,message,sync);
      const b=$('ted-borrow'),hc=api.character(id),cnt=Object.keys(hc?.borrowedGear??{}).length;
      if(b)b.textContent=cnt?`跨角借裝 (${cnt})`:'跨角借裝';
    };
    let bar=$('ted-gear-tools');
    if(!bar){bar=el('div');bar.id='ted-gear-tools';$('cp-tab-equip')?.prepend(bar)}
    mountButton(bar,'ted-loadouts','配置／上鎖',()=>loadouts(id,sync));
    const curChar=api.character(id);
    const bCount=Object.keys(curChar?.borrowedGear??{}).length;
    const bBtn=mountButton(bar,'ted-borrow',bCount?`跨角借裝 (${bCount})`:'跨角借裝',()=>openBorrowGear(id,sync));
    bBtn.textContent=bCount?`跨角借裝 (${bCount})`:'跨角借裝';
    mountButton(bar,'ted-profiles','角色配置',()=>openProfiles(api,id,modal,ready,sync,message));
    mountButton(bar,'ted-wishlist','願望清單',()=>openWishlist(api,modal,ready,message));
    mountButton(bar,'ted-equip','一鍵穿裝',()=>previewEquipment(id,sync));
    mountButton(bar,'ted-build-planner','智慧配裝／流派',()=>{
      ready();
      import('./build-planner.mjs').then(({openPlanner})=>{
        ready();openPlanner(api,id,modal,sync,ready)
      }).catch(error=>message('無法開啟流派：'+error.message,true));
    });
    mountButton(bar,'ted-journal','魔物圖鑑／戰報',()=>openJournal(api,id,modal));
    mountButton(bar,'ted-growth','角色養成',()=>openGrowth(api,id,modal,sync,ready));
    mountSetSummary(api,id,modal);
    mountStatAllocator(api,id,modal,message,sync);
    previewSkills=mountSkillRespec(api,id,modal,message,sync);
    mountButton($('cp-tab-cards'),'ted-card-workshop','卡片回收／合成',()=>{ready();openCardWorkshop(api,modal,message,sync);});
  },
  stages(){
    if(api?.offline())mountNgSelector(api,message);
  },
  lobby(){
    $('ted-loot-feed')?.replaceChildren();
    onlineSocial?.refresh?.();
  },
  ngHud(game){syncNgHudBadge(game);syncRecycleHud();},
  runEnd(game,win){game.alertNodes?.forEach(node=>node.remove());handleNgRunEnd(api,game,win,message);},
  shop(id,refresh){
    if(!api?.offline())return;
    mountButton($('shop-sell'),'ted-sell','一鍵販賣',()=>batchSale(id,refresh));
    mountButton($('shop-sell'),'ted-card-workshop-shop','卡片回收／合成',()=>{ready();openCardWorkshop(api,modal,message,refresh);});
  },
  activities(actions,enabled){showActivities(modal,api,actions,enabled)},
  compareReport(comparison,leave,review){showComparison(modal,comparison,leave,review)},
  reviewSkills(set,options){handle(()=>previewSkills?.(set,'試打後確認配點',null,options))()},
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
  filter(game,kind,quality,special=false,ref=null){
    if(ref!=null&&api?.account&&matchesWishlist(api.account(),{kind,ref},api.eggToPet))return false;
    return shouldFilterGear(game,kind,quality,prefs.minimum,special);
  },
  checkWishlistDrop(drop){
    if(!api?.account||!drop)return false;
    if(!matchesWishlist(api.account(),drop,api.eggToPet))return false;
    const label=drop.kind==='card'?'卡片':drop.kind==='egg'?'寵物蛋':'裝備';
    celebrateWishlistDrop(message,api.dropName(drop),label);
    return true;
  },
  reveal(game,drop){
    if(!api || game?.coop || !(['gear','card'].includes(drop.kind)||developer?.active(game)&&drop.kind==='egg') || !(prefs.compact || developer?.active(game)))return false;
    const wished=matchesWishlist(api.account(),drop,api.eggToPet);
    if(!wished)message(`${drop.kind==='card'?'獲得卡片':drop.kind==='egg'?'獲得寵物蛋':'獲得裝備'}：${api.dropName(drop)}${QUALITIES[drop.quality]?' · '+QUALITIES[drop.quality]:''}`,drop.kind==='card'||drop.quality>=4);
    if(game.state==='reveal')game.state='playing';return true;
  },
  tick(game){developer?.tick(game);},
  auto(game){return developer?.active(game)??false;},
  stop(){api?.game()?.alertNodes?.forEach(node=>node.remove());developer?.stop();syncNgHudBadge(null);}
};
