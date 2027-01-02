import { equipmentPlan, QUALITIES } from './quality-of-life-core.mjs';
import { enrichCardAdvice, socketCardIntoItem, socketRecommendedCards } from './gear-sync-core.mjs';
import { resolveSet } from './field-tools.mjs';
import { STAT_KEYS, MIN_STAT, MAX_STAT, presetsForJob } from './stats-balance-core.mjs';
import { runes, statNames, ascended, careers, choosePath } from './ascension-core.mjs';

const SLOT_COUNT = 4;
const record = value => value && typeof value === 'object' && !Array.isArray(value);
const findItem = (hero, uid) => hero.inventory.find(item => item.uid === uid);
const wornItems = (hero, equipped) => Object.values(equipped).map(uid => findItem(hero, uid)).filter(Boolean);
const signature = hero => JSON.stringify(hero);
const sameRanks = (a, b) => Object.keys(a).length === Object.keys(b).length &&
  Object.entries(a).every(([key, value]) => Object.hasOwn(b, key) && b[key] === value);

function validatedEquipment(hero, equipped, api) {
  if (!record(equipped)) throw Error('找不到裝備配置。');
  const seen = new Set();
  for (const [slot, uid] of Object.entries(equipped)) {
    if (!api.slots.includes(slot)) throw Error('裝備欄位已變更。');
    if (uid == null) continue;
    const matches = hero.inventory.filter(item => item.uid === uid);
    const item = matches[0];
    if (!uid || seen.has(uid) || matches.length !== 1 || item.unid ||
        (item.owner && item.owner !== hero.id) || api.wornElsewhere(hero, uid))
      throw Error(api.slotName(slot) + '的裝備已移除、重複或無法使用。請重新配裝。');
    seen.add(uid);
  }
  // Replay the game's own equip operations, including two-handed and offhand conflicts.
  return resolveSet(hero, equipped, api);
}

function cardAdvice(hero, equipped, api) {
  const targets = new Map();
  for (const [slot, uid] of Object.entries(equipped)) {
    const item = findItem(hero, uid);
    if (!item) continue;
    const compound = api.cardSlot(api.definition(item.itemId).slot);
    const open = item.cards.some(card => card == null);
    if (!targets.has(compound) || open) targets.set(compound, { slot, open });
  }
  const choices = [];
  for (const [key, card] of Object.entries(api.cards())) {
    const id = Number(key);
    if (!Number.isInteger(id) || !card || !targets.has(card.compound)) continue;
    const score = api.scoreCard(id, hero.job);
    if (score > 0) choices.push({ id, score, count: hero.cards?.[id] ?? 0, ...targets.get(card.compound) });
  }
  // Prefer an immediately usable loose card, then rank by the native job weights.
  const priority = c => Number(c.open) * 2 + Number(c.count > 0);
  choices.sort((a, b) => priority(b) - priority(a) || b.score - a.score || a.id - b.id);
  const slots = new Set();
  return choices.filter(choice => {
    if (slots.has(choice.slot)) return false;
    slots.add(choice.slot);
    return true;
  }).slice(0, 3);
}

function enchantAdvice(hero, items) {
  const key = ['crusader', 'acolyte', 'priest'].includes(hero.job) ? 'tide'
    : ['archer', 'hunter', 'bard', 'ninja', 'gunslinger'].includes(hero.job) ? 'gale' : 'flame';
  const [name, stat, value] = runes[key];
  const count = items.filter(item => item.rune === key).length;
  const target = items.find(item => !item.rune && !item.safe && !item.unid && (!item.owner || item.owner === hero.id));
  return { key, name, bonus: statNames[stat] + ' +' + Math.round(value * 1000) / 10 + '%', count, target };
}

export function planBuild(hero, api) {
  // The native score includes job scaling, cards and sets. Keep its family and hand constraints.
  // A direct wornElsewhere lookup parses the character save each time. Snapshot it
  // once for scoring only. Native equip and the final validation still check live ownership.
  const worn = new Set(api.characters().filter(c => c.id !== hero.id).flatMap(c => Object.values(c.equipped ?? {})));
  const current = new Set(Object.values(hero.equipped));
  const inventory = hero.inventory.filter(item => !item.unid || current.has(item.uid));
  const plan = equipmentPlan({ ...hero, inventory }, { ...api, wornElsewhere: (_, uid) => worn.has(uid) });
  return {
    ...plan,
    cards: cardAdvice(hero, plan.equipped, api),
    enchant: enchantAdvice(hero, wornItems(hero, plan.equipped)),
    signature: signature(hero),
  };
}

function latest(api, id, expected) {
  const hero = api.character(id);
  if (!hero || hero.id !== id || signature(hero) !== expected)
    throw Error('角色或背包已變動，請重新開啟後再試。');
  return hero;
}

export function confirmPlan(api, id, plan, ready) {
  ready();
  const hero = latest(api, id, plan.signature);
  if (!plan.changes.length) throw Error('目前無需替換裝備。');
  const equipped = validatedEquipment(hero, plan.equipped, api);
  api.saveEquipment(id, equipped);
}

function buildName(input) {
  const name = typeof input === 'string' && input.trim();
  if (!name || name.length > 20 || /[\u0000-\u001f]/.test(name)) throw Error('請輸入 1 至 20 字的流派名稱。');
  return name;
}

function loadout(hero, name) {
  return {
    name: buildName(name), job: hero.job, advancedJob: hero.advancedJob ?? null,
    spec: hero.spec ?? null, secondarySpec: hero.secondarySpec ?? null,
    equipped: { ...hero.equipped }, stats: { ...hero.stats }, talents: { ...hero.talents },
    path: ascended(hero) ? hero.third.path : null,
  };
}

export function resolveBuild(hero, saved, api) {
  if (!record(saved) || saved.job !== hero.job || saved.advancedJob !== (hero.advancedJob ?? null) ||
      saved.spec !== (hero.spec ?? null) || saved.secondarySpec !== (hero.secondarySpec ?? null))
    throw Error('職業或專精已變更，請以目前配置重新儲存。');
  const { stats, talents } = saved;
  if (!record(stats) || Object.keys(stats).length !== STAT_KEYS.length ||
      !STAT_KEYS.every(key => Number.isInteger(stats[key]) && stats[key] >= MIN_STAT && stats[key] <= MAX_STAT) ||
      !(api.statBudget(hero.level, stats) >= 0)) throw Error('素質超出角色等級可用的點數或範圍。');
  if (!record(talents) || !Object.entries(talents).every(([id, rank]) =>
    Number.isInteger(rank) && rank > 0 && rank <= api.talent(id)?.maxRank) ||
      !sameRanks(talents, api.buildTalents(hero, talents)))
    throw Error('技能天賦不符合目前的前置條件、專精或點數限制。');
  const patch = { equipped: validatedEquipment(hero, saved.equipped, api), stats: { ...stats }, talents: { ...talents } };
  // A pre-ascension snapshot must never remove or unlock the character's third job.
  if (saved.path != null) {
    if (!ascended(hero)) throw Error('尚未開啟這項三轉技能。');
    patch.third = choosePath(hero, saved.path, api.advanced(hero));
  }
  return patch;
}

// The adapter writes one whitelisted character patch, never a copy of the shared inventory.
export function changeBuild(api, id, expected, ready, index, action, name) {
  ready();
  const hero = latest(api, id, expected);
  if (!Number.isInteger(index) || index < 0 || index >= SLOT_COUNT) throw Error('流派欄位無效。');
  const slots = Array.from({ length: SLOT_COUNT }, (_, i) => hero.buildSlots?.[i] ?? null);
  if (action === 'save') {
    slots[index] = loadout(hero, name);
    resolveBuild(hero, slots[index], api);
  } else if (action === 'apply') {
    const patch = resolveBuild(hero, slots[index], api);
    api.saveBuild(id, patch);
    return;
  } else if (action === 'rename' && slots[index]) {
    slots[index] = { ...slots[index], name: buildName(name) };
  } else if (action === 'delete') {
    slots[index] = null;
  } else throw Error('請先儲存流派。');
  api.saveBuild(id, { buildSlots: slots });
}

function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

function recommendation(panel, hero, plan, api, onSocketOne, onSocketAll) {
  const left = el('section'), right = el('aside');
  const preset = presetsForJob(hero.job, hero.promotion)[0];
  const score = el('div', null, 'bp-score');
  score.append(el('b', '裝備戰力'), el('strong', plan.before + ' → ' + plan.after));
  if (plan.after > plan.before) score.append(el('b', '+' + (plan.after - plan.before)));
  left.append(score, el('h2', preset.name), el('p', preset.desc),
    el('p', '依職業戰力與套裝加成挑選，保留武器類型與持握方式。'));
  const label = item => item ? api.itemName(item) + '（' + QUALITIES[item.quality ?? 0] + '）' : '空欄';
  for (const change of plan.changes) {
    const row = el('div', null, 'bp-swap');
    const item = findItem(hero, change.after);
    const icon = el('img');
    icon.alt = '';
    if (item) icon.src = api.gearIcon(item.itemId);
    const names = el('div');
    names.append(el('small', label(findItem(hero, change.before))), el('b', '→ ' + label(item)));
    row.append(icon, el('span', api.slotName(change.slot)), names);
    left.append(row);
  }
  if (!plan.changes.length) left.append(el('b', '目前沒有可提升戰力的替換裝備。', 'bp-empty'));

  const cardHead = el('div', null, 'ted-ng-head');
  cardHead.append(el('h2', '智慧卡片槽建議'));
  const enriched = enrichCardAdvice(hero, api.account ? api.account() : { inventory: hero.inventory, cards: hero.cards }, hero.equipped, plan.cards, api);
  const readyCards = enriched.filter(c => c.canSocket);
  if (readyCards.length && onSocketAll) {
    const allBtn = el('button', `一鍵插卡（${readyCards.length} 張）`, 'ro-btn primary small');
    allBtn.type = 'button';
    allBtn.id = 'ted-bp-socket-all';
    allBtn.onclick = () => onSocketAll(readyCards);
    cardHead.append(allBtn);
  }
  right.append(cardHead);

  for (const rec of enriched) {
    const row = el('div', null, 'bp-card');
    row.append(el('b', api.cardName(rec.id)), el('small', [
      api.slotName(rec.slot), rec.emptyIndex >= 0 ? '有空槽' : '無空槽', rec.ownedCount > 0 ? '持有 ' + rec.ownedCount : '缺卡',
    ].join(' · ')), el('div', api.cardBonuses(rec.id).join('、')), el('small', rec.hint, 'ted-muted'));
    if (rec.canSocket && onSocketOne) {
      const oneBtn = el('button', '一鍵插卡', 'ro-btn small');
      oneBtn.type = 'button';
      oneBtn.dataset.socketCard = String(rec.id);
      oneBtn.onclick = () => onSocketOne(rec);
      row.append(oneBtn);
    }
    right.append(row);
  }
  if (!enriched.length) right.append(el('p', '目前沒有對應裝備的推薦卡片。'));
  const { name, bonus, count, target } = plan.enchant;
  right.append(el('h2', '附魔建議'), el('b', name + '　' + bonus),
    el('p', '預計穿戴 ' + count + ' 件。' + (count >= 3 ? '已達同紋加成 +4%。' : '穿戴 3 件同紋可再加 4%。')),
    el('p', target ? '建議在「角色養成」為「' + api.itemName(target) + '」附魔，需 30 卡塵。' : '沒有可直接附魔的未上鎖空白裝備。'),
    el('small', '穿裝不會自動插卡或附魔；點擊「一鍵插卡」會直接將持有卡片嵌入空槽。'));
  panel.append(left, right);
}

function buildDetails(hero, saved, api) {
  const details = el('details');
  const items = Object.values(saved.equipped ?? {}).filter(Boolean);
  const talents = Object.entries(saved.talents ?? {}).map(([id, rank]) => ({ def: api.talent(id), rank }));
  const skills = talents.filter(t => t.def?.learn).map(t => t.def.name);
  if (saved.path && Object.hasOwn(careers, saved.advancedJob))
    skills.push(careers[saved.advancedJob][saved.path === 'strike' ? 1 : 2]);
  details.append(el('summary', items.length + ' 件裝備 · ' + talents.length + ' 項天賦　' + skills.join('、')),
    el('p', STAT_KEYS.map(key => key.toUpperCase() + ' ' + (saved.stats?.[key] ?? '？')).join('　')),
    el('p', '裝備：' + items.map(uid => {
      const item = findItem(hero, uid);
      return item ? api.itemName(item) : '缺少裝備';
    }).join('、')),
    el('p', '技能天賦：' + (talents.map(({ def, rank }) => (def?.name ?? '未知天賦') + ' Lv.' + rank).join('、') || '尚未分配')));
  return details;
}

export function openPlanner(api, id, modal, refresh, ready) {
  ready();
  const { dialog, body, actions } = modal('智慧配裝與流派');
  dialog.classList.add('ted-planner');
  const tabs = el('nav'), panel = el('div'), status = el('span');
  status.setAttribute('role', 'status');
  actions.prepend(status);
  actions.lastElementChild.textContent = '關閉';
  body.append(tabs, panel);
  const button = (label, fn, primary = false) => {
    const b = el('button', label, 'ro-btn small' + (primary ? ' primary' : ''));
    b.type = 'button';
    b.onclick = () => {
      status.textContent = '';
      try { fn(); } catch (error) { status.textContent = error.message; }
    };
    return b;
  };
  const preview = button('智慧配裝', () => draw(false));
  const builds = button('我的流派', () => draw(true));
  const identity = el('b');
  tabs.append(preview, builds, identity);
  let confirmButton;
  function draw(showBuilds) {
    ready();
    const hero = api.character(id);
    if (!hero) throw Error('找不到角色。');
    identity.textContent = api.jobName(hero.job) + '　Lv.' + hero.level;
    preview.setAttribute('aria-pressed', String(!showBuilds));
    builds.setAttribute('aria-pressed', String(showBuilds));
    confirmButton?.remove();
    panel.replaceChildren();
    panel.scrollTop = 0;
    panel.className = showBuilds ? 'bp-builds' : 'bp-plan';
    if (!showBuilds) {
      const plan = planBuild(hero, api);
      const handleSocketOne = rec => {
        try {
          ready();
          const res = socketCardIntoItem(api.account(), api.character(id), rec.itemUid, rec.id, api);
          api.saveAccount(res.account);
          refresh();
          draw(false);
          status.textContent = `已將「${res.cardName}」插入「${res.itemName}」`;
        } catch (error) { status.textContent = error.message; }
      };
      const handleSocketAll = list => {
        try {
          ready();
          const res = socketRecommendedCards(api.account(), api.character(id), list, api);
          api.saveAccount(res.account);
          refresh();
          draw(false);
          status.textContent = `已一鍵插入 ${res.applied.length} 張推薦卡片`;
        } catch (error) { status.textContent = error.message; }
      };
      recommendation(panel, hero, plan, api, handleSocketOne, handleSocketAll);
      if (plan.changes.length) {
        confirmButton = button('確認穿裝（' + plan.changes.length + ' 件）', () => {
          confirmPlan(api, id, plan, ready);
          refresh();
          draw(false);
          status.textContent = '已更新裝備。';
        }, true);
        actions.append(confirmButton);
      }
      return;
    }
    const expected = signature(hero);
    panel.append(el('p', '儲存目前的裝備、素質、技能天賦與已開啟的三轉技能。套用時會一起切換，保留原本的裝備配置欄。'));
    for (let i = 0; i < SLOT_COUNT; i++) {
      const saved = hero.buildSlots?.[i];
      const section = el('section'), row = el('div', null, 'bp-tools');
      const name = el('input');
      name.placeholder = '流派名稱';
      name.maxLength = 20;
      name.value = saved?.name ?? '';
      name.setAttribute('aria-label', '流派 ' + (i + 1) + ' 名稱');
      const change = (action, msg) => {
        changeBuild(api, id, expected, ready, i, action, name.value);
        refresh();
        draw(true);
        status.textContent = msg;
      };
      row.append(el('b', String(i + 1)), name);
      if (saved) {
        row.append(button('套用', () => change('apply', '已套用「' + saved.name + '」。'), true),
          button('改名', () => change('rename', '已更新名稱。')),
          button('覆寫', () => {
            if (confirm('將目前配置覆寫至「' + saved.name + '」？')) change('save', '已覆寫流派。');
          }),
          button('刪除', () => {
            if (confirm('刪除流派「' + saved.name + '」？身上裝備不受影響。')) change('delete', '已刪除流派。');
          }));
      } else row.append(button('儲存目前配置', () => change('save', '已儲存流派。')));
      section.append(row);
      if (saved) section.append(buildDetails(hero, saved, api));
      panel.append(section);
    }
    panel.append(el('small', '卡片與附魔以物品現況為準。請為要保留的裝備上鎖，避免誤售。'));
  }
  try { draw(false); } catch (error) { status.textContent = error.message; }
}
