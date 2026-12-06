// Pure rules for standalone Lantern Festival gacha, local GM mailbox rewards, and plaza broadcast marquee.

export const FESTIVAL_ORB_NAMES = ['節慶扭蛋', '白素貞扭蛋', '蛇王扭蛋'];
export const FESTIVAL_FRAG_IDS = [22682, 6481, 11723];
export const FESTIVAL_INCENSE_COST = [20, 10, 5];
export const FESTIVAL_CARD_POOLS = [[4210, 4259, 4227, 4217], [4372], [4330]];
export const FESTIVAL_CARD_CHANCE = 0.04;
export const LOCAL_BROWSER_ID_KEY = 'ro-survivors-ted.local-test-id';

function nonNegInt(value) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
}

export function getFestivalState(account) {
  const raw = account?.festival;
  const balls = Array.isArray(raw?.balls)
    ? [nonNegInt(raw.balls[0]), nonNegInt(raw.balls[1]), nonNegInt(raw.balls[2])]
    : [0, 0, 0];
  return { balls, incense: nonNegInt(raw?.incense) };
}

export function ensureFestivalState(account) {
  const next = getFestivalState(account);
  account.festival = next;
  return next;
}

export function ensureLocalGmState(account) {
  const raw = account?.localGm;
  const claimed = Array.isArray(raw?.claimed) ? [...new Set(raw.claimed.filter(id => typeof id === 'string'))] : [];
  const read = Array.isArray(raw?.read) ? [...new Set(raw.read.filter(id => typeof id === 'string'))] : [];
  const deleted = Array.isArray(raw?.deleted) ? [...new Set(raw.deleted.filter(id => typeof id === 'string'))] : [];
  const points = nonNegInt(raw?.points);
  const next = { points, claimed, read, deleted };
  account.localGm = next;
  return next;
}

export function normalizeReward(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const festivalBall = nonNegInt(raw.festivalBall !== undefined ? raw.festivalBall : raw.gacha);
  const whiteLadyBall = nonNegInt(raw.whiteLadyBall);
  const snakeLordBall = nonNegInt(raw.snakeLordBall);
  const kafra = nonNegInt(raw.kafra);
  const dust = nonNegInt(raw.dust);
  return {
    id: String(raw.id ?? ''),
    title: String(raw.title ?? '節慶獎勵'),
    audience: String(raw.audience ?? 'all'),
    at: Number.isFinite(raw.at) && raw.at > 0 ? raw.at : Date.now(),
    kafra,
    dust,
    festivalBall,
    whiteLadyBall,
    snakeLordBall,
    balls: [festivalBall, whiteLadyBall, snakeLordBall],
  };
}

export function formatRewardSummary(raw) {
  const reward = normalizeReward(raw);
  if (!reward) return '';
  const parts = [];
  reward.balls.forEach((qty, idx) => {
    if (qty > 0) parts.push(`${FESTIVAL_ORB_NAMES[idx]} ×${qty}`);
  });
  if (reward.kafra > 0) parts.push(`卡普拉點數 ×${reward.kafra.toLocaleString('zh-TW')}`);
  if (reward.dust > 0) parts.push(`卡塵 ×${reward.dust.toLocaleString('zh-TW')}`);
  return parts.join('、');
}

export function getFestivalFrags(account) {
  const mats = account?.materials ?? {};
  return FESTIVAL_FRAG_IDS.map(id => nonNegInt(mats[id]));
}

export function rollFestivalOrbs({ account, ownedCosmetics, cosmeticPool, ballIndex, count = 1, rng = Math.random }) {
  if (!Number.isInteger(ballIndex) || ballIndex < 0 || ballIndex > 2) {
    throw new Error('無效的扭蛋種類。');
  }
  if (!Number.isInteger(count) || count < 1 || count > 99) {
    throw new Error('無效的開啟數量。');
  }
  const festival = ensureFestivalState(account);
  if (festival.balls[ballIndex] < count) {
    throw new Error('扭蛋數量不足。');
  }
  if (!Array.isArray(cosmeticPool) || cosmeticPool.length === 0) {
    throw new Error('找不到此扭蛋的造型清單。');
  }
  account.materials ??= {};
  account.cards ??= {};

  const owned = new Set(ownedCosmetics ?? []);
  const newCosmetics = [];
  const got = [];
  const cardPool = FESTIVAL_CARD_POOLS[ballIndex] ?? [];
  const fragId = FESTIVAL_FRAG_IDS[ballIndex];

  festival.balls[ballIndex] -= count;
  for (let i = 0; i < count; i++) {
    if (cardPool.length > 0 && rng() < FESTIVAL_CARD_CHANCE) {
      const cardId = cardPool[Math.floor(rng() * cardPool.length) % cardPool.length];
      account.cards[cardId] = nonNegInt(account.cards[cardId]) + 1;
      got.push({ kind: 'card', id: cardId });
      continue;
    }
    const cosId = cosmeticPool[Math.floor(rng() * cosmeticPool.length) % cosmeticPool.length];
    if (owned.has(cosId)) {
      account.materials[fragId] = nonNegInt(account.materials[fragId]) + 1;
      got.push({ kind: 'cosmetic', id: cosId, dup: true });
    } else {
      owned.add(cosId);
      newCosmetics.push(cosId);
      got.push({ kind: 'cosmetic', id: cosId, dup: false });
    }
  }

  return {
    balls: [...festival.balls],
    frags: getFestivalFrags(account),
    got,
    newCosmetics,
  };
}

export function craftFestivalIncense({ account, ballIndex, count = 1 }) {
  if (!Number.isInteger(ballIndex) || ballIndex < 0 || ballIndex > 2) {
    throw new Error('無效的碎片種類。');
  }
  if (!Number.isInteger(count) || count < 1 || count > 999) {
    throw new Error('無效的製作數量。');
  }
  const festival = ensureFestivalState(account);
  account.materials ??= {};
  const fragId = FESTIVAL_FRAG_IDS[ballIndex];
  const need = FESTIVAL_INCENSE_COST[ballIndex] * count;
  const have = nonNegInt(account.materials[fragId]);
  if (have < need) {
    throw new Error('碎片不足，無法製作香。');
  }
  account.materials[fragId] = have - need;
  festival.incense += count;
  return {
    incense: festival.incense,
    frags: getFestivalFrags(account),
  };
}

function visibleRewards(rewards, browserId) {
  if (!Array.isArray(rewards)) return [];
  return rewards
    .map(normalizeReward)
    .filter(r => r && r.id && (r.audience === 'all' || (browserId && r.audience === browserId)));
}

export function buildLocalMailbox({ account, rewards, browserId }) {
  const gm = account?.localGm ?? {};
  const claimed = new Set(Array.isArray(gm.claimed) ? gm.claimed : []);
  const read = new Set(Array.isArray(gm.read) ? gm.read : []);
  const deleted = new Set(Array.isArray(gm.deleted) ? gm.deleted : []);

  const list = visibleRewards(rewards, browserId)
    .filter(r => !deleted.has(r.id))
    .slice()
    .reverse();

  const mail = list.map(r => {
    const summary = formatRewardSummary(r);
    const prefix = r.audience === 'all' ? '全服發放獎勵' : '指定測試獎勵';
    const body = `${prefix}！\n獎勵內容：${summary}\n\n領取後，節慶扭蛋會直接存入「燈籠節」介面供打開抽獎，點數與卡塵會直接存入帳號。`;
    const attach = {};
    if (r.kafra > 0) attach.kafra = r.kafra;
    if (r.dust > 0) attach.dust = r.dust;
    if (r.balls.some(n => n > 0)) attach.balls = [...r.balls];
    const isClaimed = claimed.has(r.id);
    return {
      id: `gm:${r.id}`,
      kind: 'gift',
      audience: r.audience,
      title: { es: r.title, en: r.title, zh: r.title },
      body: { es: body, en: body, zh: body },
      at: r.at,
      read: read.has(r.id) || isClaimed,
      claimed: isClaimed,
      attach: Object.keys(attach).length ? attach : null,
    };
  });

  const pending = mail.filter(m => m.attach && !m.claimed).length;
  return { mail, pending };
}

export function claimLocalMail({ account, rewards, browserId, mailId }) {
  const rawId = String(mailId ?? '').replace(/^gm:/, '');
  const reward = visibleRewards(rewards, browserId).find(r => r.id === rawId);
  if (!reward) throw new Error('找不到這封信件。');
  const gm = ensureLocalGmState(account);
  if (gm.claimed.includes(reward.id)) {
    throw new Error('這封信件的獎勵已經領取過了。');
  }
  const festival = ensureFestivalState(account);
  account.kafra = nonNegInt(account.kafra) + reward.kafra;
  if (reward.dust > 0) {
    account.cardDust = nonNegInt(account.cardDust) + reward.dust;
  }
  for (let i = 0; i < 3; i++) {
    festival.balls[i] += reward.balls[i];
  }
  gm.claimed.push(reward.id);
  if (!gm.read.includes(reward.id)) gm.read.push(reward.id);
  return reward;
}

export function markLocalMailRead({ account, rewards, browserId }) {
  const list = visibleRewards(rewards, browserId);
  if (!list.length) return false;
  const gm = ensureLocalGmState(account);
  let changed = false;
  for (const r of list) {
    if (!gm.read.includes(r.id)) {
      gm.read.push(r.id);
      changed = true;
    }
  }
  return changed;
}

export function deleteLocalMail({ account, mailId }) {
  const rawId = String(mailId ?? '').replace(/^gm:/, '');
  const gm = ensureLocalGmState(account);
  if (!gm.claimed.includes(rawId)) {
    throw new Error('請先領取附件再刪除信件。');
  }
  if (!gm.deleted.includes(rawId)) {
    gm.deleted.push(rawId);
  }
  return true;
}

export function buildBroadcastMarquee({ account, rewards }) {
  const claimed = new Set(Array.isArray(account?.localGm?.claimed) ? account.localGm.claimed : []);
  const deleted = new Set(Array.isArray(account?.localGm?.deleted) ? account.localGm.deleted : []);
  const unclaimed = visibleRewards(rewards, null)
    .filter(r => r.audience === 'all' && !claimed.has(r.id) && !deleted.has(r.id))
    .slice()
    .reverse();
  if (!unclaimed.length) return null;
  const items = unclaimed.map(r => {
    const summary = formatRewardSummary(r);
    return `【${r.title}】${summary}`;
  });
  const text = `📢 全服獎勵發放：${items.join('　｜　')} — 請至廣場「郵差」信箱區領取！`;
  return { count: unclaimed.length, items, text };
}

export function validateFestivalState(festival) {
  if (festival === undefined) return true;
  if (!festival || typeof festival !== 'object' || Array.isArray(festival)) return false;
  if (!Array.isArray(festival.balls) || festival.balls.length !== 3) return false;
  if (festival.balls.some(n => !Number.isSafeInteger(n) || n < 0)) return false;
  if (!Number.isSafeInteger(festival.incense) || festival.incense < 0) return false;
  return true;
}

export function validateLocalGmState(gm) {
  if (gm === undefined) return true;
  if (!gm || typeof gm !== 'object' || Array.isArray(gm)) return false;
  if (gm.points !== undefined && (!Number.isSafeInteger(gm.points) || gm.points < 0)) return false;
  for (const key of ['claimed', 'read', 'deleted']) {
    if (gm[key] !== undefined && (!Array.isArray(gm[key]) || gm[key].some(id => typeof id !== 'string'))) {
      return false;
    }
  }
  return true;
}
