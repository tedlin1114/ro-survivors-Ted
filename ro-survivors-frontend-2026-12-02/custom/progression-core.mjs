// Pure progression rules for Phase 2A: card recycling/synthesis, equipment star upgrades & affix rerolling.

export const MAX_STARS = 5;
export const STAR_STEP_BONUS = 0.12; // +12% per star, up to +60% at 5★

export const MATERIALS = {
  phracon: 1010,
  emveretarcon: 1011,
  oridecon: 984,
  elunium: 985,
};

export const STAR_STEPS = [
  { target: 1, chance: 100, pityMax: 1, kafra: 100, oreCount: 2, weaponOre: MATERIALS.phracon, armorOre: MATERIALS.elunium },
  { target: 2, chance: 85, pityMax: 2, kafra: 220, oreCount: 3, weaponOre: MATERIALS.emveretarcon, armorOre: MATERIALS.elunium },
  { target: 3, chance: 65, pityMax: 3, kafra: 400, oreCount: 2, weaponOre: MATERIALS.oridecon, armorOre: MATERIALS.elunium },
  { target: 4, chance: 45, pityMax: 4, kafra: 650, oreCount: 4, weaponOre: MATERIALS.oridecon, armorOre: MATERIALS.elunium },
  { target: 5, chance: 30, pityMax: 5, kafra: 1000, oreCount: 6, weaponOre: MATERIALS.oridecon, armorOre: MATERIALS.elunium },
];

export const CARD_RANK_LABEL = { normal: '普通卡', mini: 'Mini 卡', mvp: 'MVP 卡' };
export const CARD_DUST_VALUE = { normal: 15, mini: 60, mvp: 200 };
export const CARD_CRAFT_COST = { normal: 60, mini: 220, mvp: 650 };
export const CARD_RANDOM_TIERS = {
  normal: { label: '普通卡隨機合成', cost: 35, rates: [{ rank: 'normal', weight: 80 }, { rank: 'mini', weight: 18 }, { rank: 'mvp', weight: 2 }] },
  mini: { label: 'Mini 卡隨機合成', cost: 130, rates: [{ rank: 'mini', weight: 82 }, { rank: 'mvp', weight: 18 }] },
  mvp: { label: 'MVP 卡隨機合成', cost: 420, rates: [{ rank: 'mvp', weight: 100 }] },
};

export function clampStars(stars) {
  const n = Math.floor(Number(stars) || 0);
  return Math.max(0, Math.min(MAX_STARS, n));
}

export function starMultiplier(item) {
  const stars = typeof item === 'number' ? clampStars(item) : clampStars(item?.stars);
  return 1 + stars * STAR_STEP_BONUS;
}

export function starLabel(stars) {
  const n = clampStars(stars);
  return n > 0 ? ' ' + '★'.repeat(n) : '';
}

export function cardRank(bossType) {
  if (bossType === 'mvp') return 'mvp';
  if (bossType === 'mini') return 'mini';
  return 'normal';
}

export function duplicateCardCandidates(cardsMap, getRank, includeBoss = false) {
  const list = [];
  for (const [idStr, rawCount] of Object.entries(cardsMap ?? {})) {
    const id = Number(idStr);
    const count = Math.floor(Number(rawCount) || 0);
    if (!Number.isInteger(id) || count <= 1) continue;
    const rank = getRank(id);
    if (!includeBoss && rank !== 'normal') continue;
    const recycleCount = count - 1;
    list.push({ id, rank, count, recycleCount, dust: recycleCount * CARD_DUST_VALUE[rank] });
  }
  return list.sort((a, b) => b.dust - a.dust || a.id - b.id);
}

export function recycleCards(account, entries, getRank) {
  let totalCount = 0, totalDust = 0;
  for (const { id, qty } of entries) {
    const have = Math.floor(Number(account.cards?.[id]) || 0);
    const take = Math.floor(Number(qty) || 0);
    if (take <= 0 || take > have) throw new Error('卡片數量不足，無法回收。');
    const rank = getRank(id);
    account.cards[id] = have - take;
    if (account.cards[id] <= 0) delete account.cards[id];
    totalCount += take;
    totalDust += take * CARD_DUST_VALUE[rank];
  }
  if (!totalCount) throw new Error('請選擇至少 1 張卡片進行回收。');
  account.cardDust = (account.cardDust ?? 0) + totalDust;
  return { totalCount, totalDust, dust: account.cardDust };
}

export function craftSpecificCard(account, cardId, getRank) {
  const rank = getRank(cardId);
  const cost = CARD_CRAFT_COST[rank];
  const dust = account.cardDust ?? 0;
  if (dust < cost) throw new Error(`卡粉不足（需要 ${cost}，目前 ${dust}）。`);
  account.cardDust = dust - cost;
  account.cards[cardId] = (account.cards[cardId] ?? 0) + 1;
  return { cardId, rank, cost, dust: account.cardDust };
}

export function synthesizeRandomCard(account, tier, pools, rng = Math.random) {
  const cfg = CARD_RANDOM_TIERS[tier];
  if (!cfg) throw new Error('不支援的合成階級。');
  const dust = account.cardDust ?? 0;
  if (dust < cfg.cost) throw new Error(`卡粉不足（需要 ${cfg.cost}，目前 ${dust}）。`);
  const pity = (account.cardSynthPity ?? 0) + 1;
  const hitPity = pity >= 10;

  let chosenRank = cfg.rates[0].rank;
  if (hitPity && cfg.rates.length > 1) {
    chosenRank = cfg.rates[1].rank;
  } else {
    const totalWeight = cfg.rates.reduce((sum, r) => sum + r.weight, 0);
    let roll = rng() * totalWeight;
    for (const entry of cfg.rates) {
      roll -= entry.weight;
      if (roll <= 0) { chosenRank = entry.rank; break; }
    }
  }
  const pool = pools[chosenRank]?.length ? pools[chosenRank] : pools.normal;
  if (!pool?.length) throw new Error('找不到可合成的卡片清單。');

  // Favor unowned cards (2x weight) for a rewarding progression loop.
  const weighted = pool.map(id => ({ id, weight: (account.cards?.[id] ?? 0) > 0 ? 1 : 2 }));
  const sum = weighted.reduce((acc, x) => acc + x.weight, 0);
  let pick = rng() * sum;
  let cardId = weighted[weighted.length - 1].id;
  for (const item of weighted) {
    pick -= item.weight;
    if (pick <= 0) { cardId = item.id; break; }
  }

  account.cardDust = dust - cfg.cost;
  account.cards[cardId] = (account.cards[cardId] ?? 0) + 1;
  account.cardSynthPity = hitPity || chosenRank !== tier ? 0 : pity;
  return {
    cardId,
    rank: chosenRank,
    upgraded: chosenRank !== tier,
    hitPity,
    cost: cfg.cost,
    dust: account.cardDust,
    pity: account.cardSynthPity,
  };
}

export function starUpgradePlan(item, def, fodder = null, fodderDef = null) {
  const stars = clampStars(item?.stars);
  if (!item || !def || def.starter) return { eligible: false, reason: '新手裝備無法升星。' };
  if (stars >= MAX_STARS) return { eligible: false, reason: '已達最高 5★。' };
  const step = STAR_STEPS[stars];
  const pity = Math.max(0, Math.floor(Number(item.starPity) || 0));
  const guaranteed = pity + 1 >= step.pityMax;
  const isWeapon = def.slot === 'weapon';
  const oreId = isWeapon ? step.weaponOre : step.armorOre;

  if (fodder && fodderDef) {
    const sameItem = fodder.itemId === item.itemId;
    const sameSlot = fodderDef.slot === def.slot;
    if (!sameItem && (!sameSlot || (fodder.quality ?? 0) < 1)) {
      return { eligible: false, reason: '祭品需為同名裝備，或同部位「優良」以上裝備。' };
    }
    const kafra = Math.round(step.kafra * (sameItem ? 0.5 : 0.6));
    const chance = guaranteed ? 100 : Math.min(100, step.chance + (sameItem ? 15 : 0));
    return {
      eligible: true,
      mode: 'fodder',
      sameItem,
      from: stars,
      to: stars + 1,
      chance,
      guaranteed,
      pity,
      pityMax: step.pityMax,
      kafra,
      oreId: null,
      oreCount: 0,
      fodderUid: fodder.uid,
    };
  }

  return {
    eligible: true,
    mode: 'material',
    sameItem: false,
    from: stars,
    to: stars + 1,
    chance: guaranteed ? 100 : step.chance,
    guaranteed,
    pity,
    pityMax: step.pityMax,
    kafra: step.kafra,
    oreId,
    oreCount: step.oreCount,
    fodderUid: null,
  };
}

export function starFodderCandidates(account, targetItem, targetDef, equippedIds, getDef, ownerId) {
  if (!targetItem || !targetDef) return [];
  return account.inventory.filter(item => {
    if (item.uid === targetItem.uid || item.safe || equippedIds.has(item.uid)) return false;
    if (item.owner && item.owner !== ownerId) return false;
    const def = getDef(item.itemId);
    if (!def || def.starter) return false;
    const sameItem = item.itemId === targetItem.itemId;
    const sameSlot = def.slot === targetDef.slot && (item.quality ?? 0) >= 1;
    return sameItem || sameSlot;
  }).sort((a, b) => {
    const aSame = a.itemId === targetItem.itemId ? 0 : 1;
    const bSame = b.itemId === targetItem.itemId ? 0 : 1;
    return aSame - bSame || (a.quality ?? 0) - (b.quality ?? 0) || (a.stars ?? 0) - (b.stars ?? 0);
  });
}

export function executeStarUpgrade(account, targetUid, plan, equippedIds, rng = Math.random) {
  if (!plan?.eligible) throw new Error(plan?.reason ?? '無法進行升星。');
  const item = account.inventory.find(i => i.uid === targetUid);
  if (!item) throw new Error('找不到目標裝備。');
  if (clampStars(item.stars) !== plan.from) throw new Error('裝備星級已變更，請重新選擇。');
  if ((account.kafra ?? 0) < plan.kafra) throw new Error(`卡普拉點數不足（需要 ${plan.kafra}）。`);

  let returnedCards = 0;
  if (plan.mode === 'material') {
    const haveOre = account.materials?.[plan.oreId] ?? 0;
    if (haveOre < plan.oreCount) throw new Error(`礦石不足（需要 ${plan.oreCount}，目前 ${haveOre}）。`);
    account.materials[plan.oreId] = haveOre - plan.oreCount;
  } else {
    const fodder = account.inventory.find(i => i.uid === plan.fodderUid);
    if (!fodder || fodder.uid === item.uid || fodder.safe || equippedIds.has(fodder.uid)) {
      throw new Error('祭品裝備無效、已上鎖或正在穿著中。');
    }
    for (const card of fodder.cards ?? []) {
      if (card) {
        account.cards[card] = (account.cards[card] ?? 0) + 1;
        returnedCards++;
      }
    }
    account.inventory = account.inventory.filter(i => i.uid !== fodder.uid);
  }

  account.kafra -= plan.kafra;
  const roll = rng() * 100;
  const success = plan.guaranteed || roll < plan.chance;
  if (success) {
    item.stars = plan.to;
    item.starPity = 0;
  } else {
    // Never drops stars or breaks gear; builds guaranteed pity.
    item.starPity = (item.starPity ?? 0) + 1;
  }
  return {
    success,
    stars: clampStars(item.stars),
    pity: item.starPity ?? 0,
    pityMax: plan.pityMax,
    returnedCards,
  };
}

export function rerollCost(item, def, lockIndex = -1) {
  const quality = Math.max(0, Math.floor(Number(item?.quality) || 0));
  if (!item || !def || def.starter || quality < 1) {
    return { eligible: false, reason: '僅「優良」以上（具隨機詞條）裝備可洗鍊。' };
  }
  const affixes = Array.isArray(item.affixes) ? item.affixes : [];
  const hasLock = lockIndex >= 0 && lockIndex < affixes.length;
  if (hasLock && affixes.length < 2) {
    return { eligible: false, reason: '至少需要 2 條詞條才能鎖定其中 1 條。' };
  }
  const baseKafra = quality * 60;
  const mult = hasLock ? 2 : 1;
  const oreId = def.slot === 'weapon' ? MATERIALS.phracon : MATERIALS.elunium;
  return {
    eligible: true,
    hasLock,
    lockIndex: hasLock ? lockIndex : -1,
    kafraWithOre: baseKafra * mult,
    oreId,
    oreCount: hasLock ? 2 : 1,
    kafraOnly: Math.round(baseKafra * mult * 1.5),
  };
}

export function rollCandidateAffixes(item, rollFn, lockIndex = -1) {
  const current = Array.isArray(item?.affixes) ? item.affixes : [];
  const hasLock = lockIndex >= 0 && lockIndex < current.length;
  const locked = hasLock ? structuredClone(current[lockIndex]) : null;
  let candidate = rollFn();
  if (!Array.isArray(candidate) || !candidate.length) throw new Error('無法產生新詞條。');

  if (locked) {
    // Keep locked affix at its original slot and avoid duplicating the same stat key if possible.
    for (let attempt = 0; attempt < 5; attempt++) {
      const next = structuredClone(candidate);
      const dupIdx = next.findIndex((a, idx) => idx !== lockIndex && a.stat === locked.stat && (a.skill ?? '') === (locked.skill ?? ''));
      if (dupIdx === -1) {
        if (lockIndex < next.length) next[lockIndex] = locked;
        else next.push(locked);
        return next;
      }
      candidate = rollFn();
    }
    const fallback = structuredClone(candidate);
    if (lockIndex < fallback.length) fallback[lockIndex] = locked;
    else fallback.push(locked);
    return fallback;
  }
  return candidate;
}

export function payRerollCost(account, cost, useOre = true) {
  if (!cost?.eligible) throw new Error(cost?.reason ?? '無法洗鍊此裝備。');
  if (useOre) {
    const haveOre = account.materials?.[cost.oreId] ?? 0;
    if (haveOre < cost.oreCount) throw new Error(`礦石不足（需要 ${cost.oreCount}，目前 ${haveOre}）。`);
    if ((account.kafra ?? 0) < cost.kafraWithOre) throw new Error(`卡普拉點數不足（需要 ${cost.kafraWithOre}）。`);
    account.materials[cost.oreId] = haveOre - cost.oreCount;
    account.kafra -= cost.kafraWithOre;
    return { kafraSpent: cost.kafraWithOre, oreSpent: cost.oreCount };
  }
  if ((account.kafra ?? 0) < cost.kafraOnly) throw new Error(`卡普拉點數不足（需要 ${cost.kafraOnly}）。`);
  account.kafra -= cost.kafraOnly;
  return { kafraSpent: cost.kafraOnly, oreSpent: 0 };
}
