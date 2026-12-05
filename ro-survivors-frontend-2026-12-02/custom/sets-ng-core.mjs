// Pure rules for Phase 2B: RO Equipment Set Bonuses, Star Resonance, and Multi-Cycle (NG+) Progression.
import { clampStars, MATERIALS } from './progression-core.mjs';

export const ITEM_SETS = [
  {
    id: 'adventurer',
    name: '米德加爾特冒險套裝',
    theme: '前期全職通用 · 續航與農怪',
    items: [2302, 2303, 2304, 2305, 2306, 2502, 2402, 2102],
    tiers: [
      { need: 2, gs: 28, summary: '+12% 最大 HP · +8% 移速', stats: { maxHpPct: 0.12, speedMult: 0.08 } },
      { need: 3, gs: 55, summary: '+15% 傷害 · +15% 經驗值 · +45 拾取範圍', stats: { damageMult: 0.15, expMult: 0.15, pickupRadius: 45 } },
    ],
  },
  {
    id: 'prontera_knight',
    name: '普隆德拉騎士重甲套裝',
    theme: '物理近戰 · 高減傷與吸血反打',
    items: [2329, 2308, 2505, 2406, 2103, 2104, 2604],
    tiers: [
      { need: 2, gs: 42, summary: '+18% 傷害 · +10% 減傷', stats: { damageMult: 0.18, damageReduction: 0.10 } },
      { need: 3, gs: 75, summary: '+15% 技能範圍 · +3% 吸血 · +12% 冷卻加速', stats: { areaMult: 0.15, lifesteal: 0.03, haste: 0.12 } },
      { need: 4, gs: 120, summary: '+25% 傷害 · +25% 暴擊傷害 · +18% 對王傷害', stats: { damageMult: 0.25, critMult: 0.25, bossEliteMult: 0.18 } },
    ],
  },
  {
    id: 'geffen_sage',
    name: '吉芬秘法賢者套裝',
    theme: '法術與技能連發 · 範圍／投射物',
    items: [2333, 2324, 2504, 2404, 2107, 2605, 2607],
    tiers: [
      { need: 2, gs: 44, summary: '+14% 冷卻加速 · +15% 技能範圍', stats: { haste: 0.14, areaMult: 0.15 } },
      { need: 3, gs: 85, summary: '+22% 傷害 · +1 額外投射物', stats: { damageMult: 0.22, extraProjectiles: 1 } },
      { need: 4, gs: 125, summary: '+28% 傷害 · +12% 暴擊率 · +18% 對王傷害', stats: { damageMult: 0.28, critChance: 0.12, bossEliteMult: 0.18 } },
    ],
  },
  {
    id: 'morroc_shadow',
    name: '夢羅克暗影疾風套裝',
    theme: '暴擊閃避 · 連擊與極速收割',
    items: [2336, 2337, 2503, 2405, 2609, 2610],
    tiers: [
      { need: 2, gs: 44, summary: '+10% 暴擊率 · +10% 移速 · +8% 迴避', stats: { critChance: 0.10, speedMult: 0.10, flee: 0.08 } },
      { need: 3, gs: 82, summary: '+25% 暴擊傷害 · +12% 連擊機率 · +15% 傷害', stats: { critMult: 0.25, doubleChance: 0.12, damageMult: 0.15 } },
      { need: 4, gs: 125, summary: '+25% 傷害 · +16% 冷卻加速 · +4% 吸血', stats: { damageMult: 0.25, haste: 0.16, lifesteal: 0.04 } },
    ],
  },
  {
    id: 'angelic_sanctuary',
    name: '天使聖佑傳說套裝',
    theme: '高階全職畢業 · 掉寶與全能爆發',
    items: [2355, 2420, 2116, 2608],
    tiers: [
      { need: 2, gs: 68, summary: '+20% 最大 HP · +20% 傷害 · +20% 掉寶率', stats: { maxHpPct: 0.20, damageMult: 0.20, discovery: 0.20 } },
      { need: 3, gs: 135, summary: '+25% 傷害 · +15% 冷卻加速 · +5% 吸血 · +25% 對王傷害', stats: { damageMult: 0.25, haste: 0.15, lifesteal: 0.05, bossEliteMult: 0.25 } },
    ],
  },
];

export const STAR_RESONANCE_TIERS = [
  { need: 3, gs: 30, name: '星光共鳴 I（總星數 ≥ 3★）', summary: '+10% 傷害 · +10% 最大 HP', stats: { damageMult: 0.10, maxHpPct: 0.10 } },
  { need: 8, gs: 65, name: '星光共鳴 II（總星數 ≥ 8★）', summary: '+18% 傷害 · +10% 冷卻加速 · +15% 掉寶率', stats: { damageMult: 0.18, haste: 0.10, discovery: 0.15 } },
  { need: 15, gs: 120, name: '星光共鳴 III（總星數 ≥ 15★）', summary: '+28% 傷害 · +15% 技能範圍 · +3% 吸血 · +20% 對王傷害', stats: { damageMult: 0.28, areaMult: 0.15, lifesteal: 0.03, bossEliteMult: 0.20 } },
  { need: 25, gs: 210, name: '星光共鳴 IV（總星數 ≥ 25★）', summary: '+40% 傷害 · +1 額外投射物 · +25% 暴擊傷害 · +30% 掉寶率', stats: { damageMult: 0.40, extraProjectiles: 1, critMult: 0.25, discovery: 0.30 } },
];

export const MAX_NG_CYCLE = 5;

export const NG_CYCLES = [
  {
    cycle: 1,
    roman: 'I',
    name: '一周目 · 冒險',
    hpMult: 1,
    dmgMult: 1,
    expMult: 1,
    dropMult: 1,
    minQuality: 0,
    upgradeChance: 0,
    qualityNote: '原版掉落品質',
    rewards: { kafra: 0, cardDust: 0, oridecon: 0, elunium: 0 },
  },
  {
    cycle: 2,
    roman: 'II',
    name: '二周目 · 惡夢',
    hpMult: 2.2,
    dmgMult: 1.35,
    expMult: 1.6,
    dropMult: 1.35,
    minQuality: 1,
    upgradeChance: 0.25,
    qualityNote: '保底優良＋25% 升品',
    rewards: { kafra: 150, cardDust: 25, oridecon: 1, elunium: 1 },
  },
  {
    cycle: 3,
    roman: 'III',
    name: '三周目 · 煉獄',
    hpMult: 4.5,
    dmgMult: 1.75,
    expMult: 2.4,
    dropMult: 1.75,
    minQuality: 1,
    upgradeChance: 0.55,
    qualityNote: '保底優良＋55% 升品',
    rewards: { kafra: 350, cardDust: 60, oridecon: 2, elunium: 2 },
  },
  {
    cycle: 4,
    roman: 'IV',
    name: '四周目 · 混沌',
    hpMult: 9.0,
    dmgMult: 2.2,
    expMult: 3.5,
    dropMult: 2.2,
    minQuality: 2,
    upgradeChance: 0.50,
    qualityNote: '保底稀有＋50% 升品',
    rewards: { kafra: 650, cardDust: 110, oridecon: 3, elunium: 3 },
  },
  {
    cycle: 5,
    roman: 'V',
    name: '五周目 · 神域',
    hpMult: 18.0,
    dmgMult: 2.75,
    expMult: 5.0,
    dropMult: 2.8,
    minQuality: 3,
    upgradeChance: 0.45,
    qualityNote: '保底史詩＋45% 升傳說',
    rewards: { kafra: 1200, cardDust: 200, oridecon: 5, elunium: 5 },
  },
];

function mergeStats(target, add) {
  for (const [k, v] of Object.entries(add)) {
    target[k] = (target[k] ?? 0) + v;
  }
}

export function evaluateSets(equippedItems) {
  const uniqueIds = new Set();
  let totalStars = 0;
  for (const item of equippedItems ?? []) {
    if (!item) continue;
    if (Number.isInteger(item.itemId)) uniqueIds.add(item.itemId);
    totalStars += clampStars(item.stars);
  }

  const statBonuses = {};
  let gearScoreBonus = 0;
  const sets = [];
  const activeLabels = [];

  for (const def of ITEM_SETS) {
    const matchedIds = def.items.filter(id => uniqueIds.has(id));
    const count = matchedIds.length;
    const activeTiers = def.tiers.filter(t => count >= t.need);
    for (const t of activeTiers) {
      mergeStats(statBonuses, t.stats);
      gearScoreBonus += t.gs;
    }
    if (activeTiers.length) {
      const top = activeTiers[activeTiers.length - 1];
      activeLabels.push(`${def.name}（${count}/${top.need}）`);
    }
    sets.push({
      ...def,
      count,
      matchedIds,
      activeTiers,
      nextTier: def.tiers.find(t => count < t.need) ?? null,
    });
  }

  // Star resonance uses the highest unlocked tier (clean & non-explosive scaling).
  let activeStar = null;
  let nextStar = null;
  for (const tier of STAR_RESONANCE_TIERS) {
    if (totalStars >= tier.need) activeStar = tier;
    else if (!nextStar) nextStar = tier;
  }
  if (activeStar) {
    mergeStats(statBonuses, activeStar.stats);
    gearScoreBonus += activeStar.gs;
    activeLabels.push(activeStar.name);
  }

  return {
    sets,
    starResonance: { totalStars, active: activeStar, next: nextStar, tiers: STAR_RESONANCE_TIERS },
    activeLabels,
    statBonuses,
    gearScoreBonus,
  };
}

export function applySetBonuses(stats, evaluation) {
  const b = evaluation?.statBonuses;
  if (!stats || !b) return;
  if (b.damageMult) stats.damageMult += b.damageMult;
  if (b.haste) stats.haste += b.haste;
  if (b.speedMult) stats.speedMult += b.speedMult;
  if (b.areaMult) stats.areaMult += b.areaMult;
  if (b.extraProjectiles) stats.extraProjectiles += b.extraProjectiles;
  if (b.damageReduction) stats.damageReduction += b.damageReduction;
  if (b.maxHpPct) stats.maxHpPct += b.maxHpPct;
  if (b.lifesteal) stats.lifesteal += b.lifesteal;
  if (b.discovery) stats.discovery += b.discovery;
  if (b.pickupRadius) stats.pickupRadius += b.pickupRadius;
  if (b.critChance) stats.critChance += b.critChance;
  if (b.critMult) stats.critMult += b.critMult;
  if (b.doubleChance) stats.doubleChance += b.doubleChance;
  if (b.flee) stats.flee += b.flee;
  if (b.expMult) stats.expMult += b.expMult;
  if (b.bossEliteMult) stats.bossEliteMult += b.bossEliteMult;
}

export function clampCycle(cycle) {
  const n = Math.floor(Number(cycle) || 1);
  return Math.max(1, Math.min(MAX_NG_CYCLE, n));
}

export function ngSpec(cycle) {
  return NG_CYCLES[clampCycle(cycle) - 1];
}

export function ngState(account) {
  const unlocked = clampCycle(account?.ngUnlocked ?? 1);
  const selected = Math.min(unlocked, clampCycle(account?.ngCycle ?? 1));
  const wins = account?.ngWins && typeof account.ngWins === 'object' ? account.ngWins : {};
  return { unlocked, selected, wins, spec: ngSpec(selected) };
}

export function setNgCycle(account, cycle) {
  const st = ngState(account);
  const target = clampCycle(cycle);
  if (target > st.unlocked) throw new Error(`尚未解鎖周目 ${ngSpec(target).roman}。`);
  account.ngCycle = target;
  account.ngUnlocked = st.unlocked;
  return ngSpec(target);
}

export function unlockAllNg(account) {
  account.ngUnlocked = MAX_NG_CYCLE;
  return ngState(account);
}

export function ngAdjustQuality(baseQuality, cycle, rng = Math.random) {
  const spec = ngSpec(cycle);
  let q = Math.max(spec.minQuality, Math.floor(Number(baseQuality) || 0));
  if (q < 4 && spec.upgradeChance > 0 && rng() < spec.upgradeChance) {
    q = Math.min(4, q + 1);
  }
  return Math.max(0, Math.min(4, q));
}

export function grantNgRunRewards(account, cycle, stageTier = 1, win = false) {
  if (!win) return { awarded: false, unlockedNext: null, rewards: null };
  const c = clampCycle(cycle);
  const spec = ngSpec(c);
  account.ngUnlocked = clampCycle(account.ngUnlocked ?? 1);
  account.ngWins = account.ngWins && typeof account.ngWins === 'object' ? { ...account.ngWins } : {};
  account.ngWins[c] = (Number(account.ngWins[c]) || 0) + 1;

  // Unlock next NG+ cycle on 2 wins at current highest cycle OR 1 win on a Tier 2+ stage.
  let unlockedNext = null;
  if (c === account.ngUnlocked && account.ngUnlocked < MAX_NG_CYCLE && (account.ngWins[c] >= 2 || stageTier >= 2)) {
    account.ngUnlocked = c + 1;
    unlockedNext = ngSpec(account.ngUnlocked);
  }

  const r = spec.rewards;
  let awarded = false;
  if (r.kafra || r.cardDust || r.oridecon || r.elunium) {
    awarded = true;
    account.kafra = (account.kafra ?? 0) + r.kafra;
    account.cardDust = (account.cardDust ?? 0) + r.cardDust;
    account.materials = account.materials ?? {};
    if (r.oridecon) account.materials[MATERIALS.oridecon] = (account.materials[MATERIALS.oridecon] ?? 0) + r.oridecon;
    if (r.elunium) account.materials[MATERIALS.elunium] = (account.materials[MATERIALS.elunium] ?? 0) + r.elunium;
  }

  return { awarded, unlockedNext, rewards: awarded ? r : null, winsAtCycle: account.ngWins[c] };
}
