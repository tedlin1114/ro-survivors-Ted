// Pure core logic for Batches 85–87:
// 85: Targeted Auto-Reroll in Blacksmith
// 86: Cross-Character Borrow & Return Gear
// 87: Smart Card Socketing & Missing-Card Advice

// ---- Batch 85: Targeted Auto-Reroll ----
export const AFFIX_TARGETS = [
  { id: 'score_up', label: '戰力提升', match: (_texts, oldScore, newScore) => newScore > oldScore },
  { id: 'atk', label: 'ATK／物理', match: texts => texts.some(t => /(?:^|[^M])ATK|物理|STR/i.test(t)) },
  { id: 'matk', label: 'MATK／魔法', match: texts => texts.some(t => /MATK|魔法|INT/i.test(t)) },
  { id: 'crit', label: '暴擊／爆傷', match: texts => texts.some(t => /暴擊|爆擊|CRIT|LUK/i.test(t)) },
  { id: 'haste', label: '攻速／詠唱／冷卻', match: texts => texts.some(t => /攻速|詠唱|冷卻|ASPD|CD|HASTE|DEX|AGI/i.test(t)) },
  { id: 'damage', label: '增傷／首領傷害', match: texts => texts.some(t => /傷害|首領|MVP|BOSS|DMG|穿透/i.test(t)) },
  { id: 'defense', label: '生命／防禦／減傷', match: texts => texts.some(t => /HP|生命|VIT|DEF|MDEF|防禦|減傷|回復|吸血/i.test(t)) },
  { id: 'utility', label: '移速／經驗／掉寶', match: texts => texts.some(t => /移速|移動|經驗|EXP|掉寶|掉落|幸運/i.test(t)) },
];

export const AUTO_REROLL_LIMITS = [3, 5, 10, 20];

export function matchedAffixTargets(formattedTexts, oldScore, newScore, selectedIds) {
  const wanted = new Set(Array.isArray(selectedIds) ? selectedIds : []);
  const hits = [];
  for (const t of AFFIX_TARGETS) {
    if (!wanted.has(t.id)) continue;
    if (t.match(formattedTexts, oldScore, newScore)) hits.push(t);
  }
  return hits;
}

export function canAffordReroll(account, cost, useOre) {
  if (!account || !cost?.eligible) return false;
  if (useOre) {
    return (account.kafra ?? 0) >= cost.kafraWithOre && (account.materials?.[cost.oreId] ?? 0) >= cost.oreCount;
  }
  return (account.kafra ?? 0) >= cost.kafraOnly;
}

export function runTargetedAutoReroll({
  account,
  target,
  cost,
  useOre,
  maxAttempts = 5,
  selectedTargets = ['score_up'],
  lockIndex = -1,
  job,
  rollCandidate,
  rollAffixes,
  payCost,
  formatAffixes,
  scoreItem,
}) {
  const limit = Math.max(1, Math.min(20, Number(maxAttempts) || 5));
  const targets = Array.isArray(selectedTargets) && selectedTargets.length ? selectedTargets : ['score_up'];
  if (!canAffordReroll(account, cost, useOre)) {
    throw new Error(useOre ? '卡普拉點數或精煉礦石不足。' : '卡普拉點數不足。');
  }

  const oldAffixes = structuredClone(target.affixes ?? []);
  const oldScore = scoreItem({ ...target, affixes: oldAffixes }, job);

  let attempts = 0;
  let matched = false;
  let matchedLabels = [];
  let bestAffixes = null;
  let bestScore = -Infinity;
  let stoppedReason = 'limit';

  for (let i = 0; i < limit; i++) {
    if (!canAffordReroll(account, cost, useOre)) {
      stoppedReason = 'funds';
      break;
    }
    const candidate = rollCandidate(target, () => rollAffixes(target, job), lockIndex);
    payCost(account, cost, useOre);
    attempts += 1;

    const formatted = formatAffixes(candidate, target);
    const score = scoreItem({ ...target, affixes: candidate }, job);
    const hits = matchedAffixTargets(formatted, oldScore, score, targets);

    if (hits.length) {
      matched = true;
      matchedLabels = hits.map(h => h.label);
      bestAffixes = candidate;
      bestScore = score;
      stoppedReason = 'matched';
      break;
    }
    if (score > bestScore || !bestAffixes) {
      bestScore = score;
      bestAffixes = candidate;
    }
  }

  return {
    attempts,
    matched,
    matchedLabels,
    stoppedReason,
    oldAffixes,
    oldScore,
    newAffixes: bestAffixes,
    newScore: bestScore,
  };
}

// ---- Batch 86: Cross-Character Borrow & Return Gear ----
export function listBorrowableGear(characters, account, borrowerId, api) {
  const borrower = characters.find(c => c.id === borrowerId);
  if (!borrower) return [];
  const invByUid = new Map((account.inventory ?? []).map(i => [i.uid, i]));
  const groups = [];

  for (const donor of characters) {
    if (!donor || donor.id === borrowerId) continue;
    const items = [];
    for (const [slot, uid] of Object.entries(donor.equipped ?? {})) {
      if (!uid) continue;
      const item = invByUid.get(uid);
      if (!item || item.safe || item.unid) continue;
      if (item.owner && item.owner !== borrowerId) continue;
      const def = api.definition(item.itemId);
      if (!def || !api.canEquip(borrower, def)) continue;
      const validSlots = api.itemSlots(def, borrower.job);
      if (!validSlots.length) continue;
      const targetSlot = validSlots.includes(slot) ? slot : validSlots[0];
      items.push({
        uid,
        item,
        def,
        fromId: donor.id,
        fromName: donor.name,
        fromSlot: slot,
        targetSlot,
        score: api.scoreItem ? api.scoreItem(item, borrower.job) : 0,
      });
    }
    if (items.length) {
      groups.push({
        donorId: donor.id,
        donorName: donor.name,
        donorJob: donor.job,
        donorLevel: donor.level ?? 1,
        items,
      });
    }
  }
  return groups;
}

function equipOnDraft(char, invByUid, uid, preferredSlot, api) {
  const item = invByUid.get(uid);
  const def = item && api.definition(item.itemId);
  if (!item || !def || item.unid || !api.canEquip(char, def)) return false;
  if (Object.values(char.equipped ?? {}).includes(uid)) return false;
  const slots = api.itemSlots(def, char.job);
  const slot = preferredSlot && slots.includes(preferredSlot) ? preferredSlot : slots[0];
  if (!slot) return false;
  char.equipped = { ...(char.equipped ?? {}), [slot]: uid };
  const isTwoHand = wornUid => {
    const it = wornUid ? invByUid.get(wornUid) : null;
    const d = it ? api.definition(it.itemId) : null;
    return Boolean(d && api.twoHanded?.(d));
  };
  if (slot === 'weapon' && api.twoHanded?.(def)) delete char.equipped.shield;
  if (slot === 'shield' && isTwoHand(char.equipped.weapon)) delete char.equipped.weapon;
  return true;
}

export function borrowGearPlan(characters, account, borrowerId, uids, api) {
  const draftChars = structuredClone(characters);
  const borrower = draftChars.find(c => c.id === borrowerId);
  if (!borrower) throw new Error('找不到目前角色。');
  const invByUid = new Map((account.inventory ?? []).map(i => [i.uid, i]));
  const want = new Set(Array.isArray(uids) ? uids : [uids]);
  if (!want.size) throw new Error('請選擇要借穿的裝備。');

  const borrowed = [];
  borrower.borrowedGear = { ...(borrower.borrowedGear ?? {}) };

  const borrowerView = { ...borrower, inventory: account.inventory };

  for (const uid of want) {
    const item = invByUid.get(uid);
    if (!item) throw new Error('裝備已不在背包中，請重新整理。');
    if (item.safe) throw new Error('已上鎖的裝備不可跨角色借穿。');
    if (item.owner && item.owner !== borrowerId) throw new Error('此裝備已綁定其他角色。');
    const def = api.definition(item.itemId);
    if (!def || !api.canEquip(borrowerView, def)) continue;

    // Locate donor currently wearing this uid.
    let donor = null;
    let donorSlot = null;
    for (const c of draftChars) {
      if (c.id === borrowerId) continue;
      for (const [s, wornUid] of Object.entries(c.equipped ?? {})) {
        if (wornUid === uid) {
          donor = c;
          donorSlot = s;
          break;
        }
      }
      if (donor) break;
    }
    if (!donor || !donorSlot) continue;

    const validSlots = api.itemSlots(def, borrower.job);
    const targetSlot = validSlots.includes(donorSlot) ? donorSlot : validSlots[0];
    if (!targetSlot) continue;

    // Unequip from donor first, then equip onto borrower in memory.
    donor.equipped[donorSlot] = null;
    const ok = equipOnDraft(borrowerView, invByUid, uid, targetSlot, api);
    if (!ok) {
      donor.equipped[donorSlot] = uid;
      continue;
    }
    borrower.equipped = { ...borrowerView.equipped };
    const inheritedOrigin = donor.borrowedGear?.[uid];
    if (inheritedOrigin) {
      delete donor.borrowedGear[uid];
      borrower.borrowedGear[uid] = inheritedOrigin;
    } else {
      borrower.borrowedGear[uid] = { fromId: donor.id, fromSlot: donorSlot };
    }
    borrowed.push({ uid, fromId: donor.id, fromName: donor.name, fromSlot: donorSlot, targetSlot });
  }

  if (!borrowed.length) throw new Error('沒有可成功借穿的裝備（可能已被移動或不符合職業限制）。');
  if (!Object.keys(borrower.borrowedGear).length) delete borrower.borrowedGear;

  return { characters: draftChars, borrowed };
}

export function returnBorrowedGearPlan(characters, account, borrowerId, api, onlyUid = null) {
  const draftChars = structuredClone(characters);
  const borrower = draftChars.find(c => c.id === borrowerId);
  if (!borrower) throw new Error('找不到目前角色。');
  const map = borrower.borrowedGear ?? {};
  const entries = Object.entries(map).filter(([uid]) => !onlyUid || uid === onlyUid);
  if (!entries.length) throw new Error('目前沒有借來的裝備需要歸還。');

  const invByUid = new Map((account.inventory ?? []).map(i => [i.uid, i]));
  const returned = [];
  const toBag = [];

  for (const [uid, origin] of entries) {
    for (const [s, wornUid] of Object.entries(borrower.equipped ?? {})) {
      if (wornUid === uid) borrower.equipped[s] = null;
    }
    delete borrower.borrowedGear[uid];

    const item = invByUid.get(uid);
    const donor = draftChars.find(c => c.id === origin?.fromId);
    if (!item || !donor) {
      toBag.push({ uid, reason: '原角色或裝備不存在，已移回共用背包。' });
      continue;
    }

    const wornElsewhere = draftChars.some(c => Object.values(c.equipped ?? {}).includes(uid));
    if (wornElsewhere) continue;

    const targetSlot = origin.fromSlot;
    const donorView = { ...donor, inventory: account.inventory };
    const def = api.definition(item.itemId);
    if (def && targetSlot && !donor.equipped[targetSlot] && equipOnDraft(donorView, invByUid, uid, targetSlot, api)) {
      donor.equipped = { ...donorView.equipped };
      returned.push({ uid, toId: donor.id, toName: donor.name, toSlot: targetSlot });
    } else {
      toBag.push({ uid, toName: donor.name, reason: `${donor.name} 的對應欄位已有裝備，已安全歸還至共用背包。` });
    }
  }

  if (!Object.keys(borrower.borrowedGear ?? {}).length) delete borrower.borrowedGear;
  return { characters: draftChars, returned, toBag };
}

// ---- Batch 87: Smart Card Socketing ----
export function enrichCardAdvice(hero, account, equipped, adviceList, api) {
  const invByUid = new Map((account.inventory ?? []).map(i => [i.uid, i]));
  return (adviceList ?? []).map(entry => {
    const itemUid = equipped?.[entry.slot] ?? null;
    const item = itemUid ? invByUid.get(itemUid) : null;
    const cardsArr = Array.isArray(item?.cards) ? item.cards : [];
    const emptyIndex = cardsArr.findIndex(c => c == null);
    const ownedCount = account.cards?.[entry.id] ?? 0;
    const alreadyInItem = cardsArr.includes(entry.id);
    const canSocket = Boolean(item && emptyIndex >= 0 && ownedCount > 0);
    return {
      ...entry,
      itemUid,
      itemName: item ? api.itemName(item) : null,
      emptyIndex,
      ownedCount,
      alreadyInItem,
      canSocket,
      hint: canSocket
        ? `可直接插入「${api.itemName(item)}」空槽`
        : ownedCount <= 0
          ? '尚缺此卡 · 可透過刷圖或「卡片回收／合成」取得'
          : '目標裝備目前沒有空插槽',
    };
  });
}

export function socketCardIntoItem(account, hero, itemUid, cardId, api) {
  const draft = structuredClone(account);
  const owned = draft.cards?.[cardId] ?? 0;
  if (owned <= 0) throw new Error('卡片冊中已無此卡片。');
  const item = (draft.inventory ?? []).find(i => i.uid === itemUid);
  if (!item) throw new Error('找不到目標裝備。');
  if (item.owner && item.owner !== hero.id) throw new Error('此裝備不屬於目前角色。');
  const def = api.definition(item.itemId);
  const card = api.cards?.()?.[cardId];
  if (!def || !card) throw new Error('裝備或卡片資料不存在。');
  if (card.compound !== api.cardSlot(def.slot)) throw new Error('此卡片與裝備部位不相符。');
  if (!Array.isArray(item.cards)) throw new Error('此裝備沒有卡片插槽。');
  const emptyIdx = item.cards.findIndex(c => c == null);
  if (emptyIdx < 0) throw new Error('此裝備的卡片插槽已滿。');

  item.cards[emptyIdx] = cardId;
  if (owned <= 1) delete draft.cards[cardId];
  else draft.cards[cardId] = owned - 1;
  return { account: draft, slotIndex: emptyIdx, itemName: api.itemName(item), cardName: api.cardName(cardId) };
}

export function socketRecommendedCards(account, hero, enrichedAdvice, api) {
  let curAccount = structuredClone(account);
  const applied = [];
  for (const rec of enrichedAdvice ?? []) {
    if (!rec.itemUid) continue;
    if ((curAccount.cards?.[rec.id] ?? 0) <= 0) continue;
    try {
      const res = socketCardIntoItem(curAccount, hero, rec.itemUid, rec.id, api);
      curAccount = res.account;
      applied.push({ cardId: rec.id, cardName: res.cardName, itemName: res.itemName, slot: rec.slot });
    } catch {
      // Skip items that ran out of sockets or copies cleanly.
    }
  }
  if (!applied.length) throw new Error('目前沒有可直接插入的推薦卡片。');
  return { account: curAccount, applied };
}
