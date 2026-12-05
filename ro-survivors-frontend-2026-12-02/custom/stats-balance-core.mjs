// Pure rules for per-job recommended stat allocation & single-player combat balance tuning.

export const STAT_KEYS = ['str', 'agi', 'vit', 'int', 'dex', 'luk'];
export const STAT_LABELS = { str: 'STR', agi: 'AGI', vit: 'VIT', int: 'INT', dex: 'DEX', luk: 'LUK' };
export const MIN_STAT = 1;
export const MAX_STAT = 99;

export function baseStats() {
  return { str: 1, agi: 1, vit: 1, int: 1, dex: 1, luk: 1 };
}

// Exact Ragnarok Online / RO Survivors stepped stat point formulas.
export function statStepCost(currentVal) {
  return Math.floor((currentVal - 1) / 10) + 2;
}

export function statSpent(val) {
  let sum = 0;
  for (let a = MIN_STAT; a < val; a++) sum += statStepCost(a);
  return sum;
}

export function totalStatPoints(level) {
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  let pts = 48;
  for (let a = 1; a < lv; a++) pts += Math.floor(a / 5) + 3;
  return pts;
}

export function remainingStatPoints(level, stats) {
  const used = STAT_KEYS.reduce((sum, k) => sum + statSpent(Math.max(MIN_STAT, Math.min(MAX_STAT, stats?.[k] ?? 1))), 0);
  return Math.max(0, totalStatPoints(level) - used);
}

// Per-job recommended build presets (respects 50-stat P0 soft-cap & stepped RO costs).
export const JOB_STAT_PRESETS = {
  swordsman: [
    {
      id: 'str_agi',
      name: '力敏輸出流（推薦）',
      desc: '主 STR 提攻、副 AGI 降冷卻，輔以 VIT 生存與 LUK 暴擊',
      stages: [
        { weights: { str: 5, agi: 3, vit: 2 }, caps: { str: 50, agi: 35, vit: 25 } },
        { weights: { str: 4, agi: 4, vit: 2, luk: 2 }, caps: { str: 70, agi: 65, vit: 45, luk: 40 } },
        { weights: { str: 4, agi: 3, luk: 3, vit: 2 }, caps: { str: 99, agi: 99, luk: 99, vit: 99 } },
      ],
    },
    {
      id: 'str_vit',
      name: '力體坦戰流',
      desc: '高血量與自然回復，適合穩紮穩打或高周目站樁',
      stages: [
        { weights: { str: 5, vit: 4, agi: 2 }, caps: { str: 50, vit: 45, agi: 25 } },
        { weights: { str: 4, vit: 4, agi: 3, luk: 1 }, caps: { str: 75, vit: 75, agi: 55, luk: 30 } },
        { weights: { str: 4, vit: 4, agi: 2, luk: 2 }, caps: { str: 99, vit: 99, agi: 99, luk: 99 } },
      ],
    },
  ],
  knight: null, // inherits swordsman
  crusader: null,
  mage: [
    {
      id: 'int_dex',
      name: '智巧瞬詠流（推薦）',
      desc: '主 INT 拉高魔攻、副 DEX 縮短詠唱，再補 AGI 降冷卻與 VIT',
      stages: [
        { weights: { int: 5, dex: 3, agi: 2, vit: 1 }, caps: { int: 50, dex: 40, agi: 25, vit: 20 } },
        { weights: { int: 4, dex: 4, agi: 3, vit: 2 }, caps: { int: 75, dex: 75, agi: 55, vit: 35 } },
        { weights: { int: 4, dex: 4, agi: 3, luk: 2, vit: 1 }, caps: { int: 99, dex: 99, agi: 99, luk: 99, vit: 99 } },
      ],
    },
    {
      id: 'int_agi_luk',
      name: '智敏爆法流',
      desc: '強化冷卻連發與法術暴擊，清場節奏極快',
      stages: [
        { weights: { int: 5, agi: 3, dex: 2, luk: 2 }, caps: { int: 50, agi: 40, dex: 30, luk: 30 } },
        { weights: { int: 4, agi: 4, luk: 3, dex: 2 }, caps: { int: 75, agi: 70, luk: 60, dex: 50 } },
        { weights: { int: 4, agi: 3, luk: 3, dex: 2 }, caps: { int: 99, agi: 99, luk: 99, dex: 99 } },
      ],
    },
  ],
  wizard: null,
  sage: null,
  archer: [
    {
      id: 'dex_agi',
      name: '靈敏連射流（推薦）',
      desc: '主 DEX 拉高遠程攻與雙重施法、副 AGI 降冷卻與閃避，補 LUK 暴擊',
      stages: [
        { weights: { dex: 5, agi: 3, luk: 2, vit: 1 }, caps: { dex: 50, agi: 40, luk: 25, vit: 18 } },
        { weights: { dex: 4, agi: 4, luk: 3, vit: 1 }, caps: { dex: 75, agi: 70, luk: 55, vit: 30 } },
        { weights: { dex: 4, agi: 3, luk: 4, vit: 1 }, caps: { dex: 99, agi: 99, luk: 99, vit: 99 } },
      ],
    },
    {
      id: 'dex_luk',
      name: '靈幸暴擊流',
      desc: '高暴擊與高連發，主打單體爆發與秒王',
      stages: [
        { weights: { dex: 5, luk: 4, agi: 2 }, caps: { dex: 50, luk: 45, agi: 25 } },
        { weights: { dex: 4, luk: 4, agi: 3, vit: 1 }, caps: { dex: 75, luk: 75, agi: 55, vit: 28 } },
        { weights: { dex: 4, luk: 4, agi: 3, vit: 1 }, caps: { dex: 99, luk: 99, agi: 99, vit: 99 } },
      ],
    },
  ],
  hunter: null,
  bard: null,
  acolyte: [
    {
      id: 'int_vit',
      name: '智體聖光流（推薦）',
      desc: '主 INT 提魔法傷害與治療量、副 VIT 坦度，輔以 DEX 減詠唱與 AGI',
      stages: [
        { weights: { int: 5, vit: 3, dex: 2, agi: 2 }, caps: { int: 50, vit: 35, dex: 30, agi: 25 } },
        { weights: { int: 4, vit: 3, dex: 3, agi: 3 }, caps: { int: 75, vit: 55, dex: 60, agi: 55 } },
        { weights: { int: 4, dex: 3, agi: 3, vit: 2 }, caps: { int: 99, dex: 99, agi: 99, vit: 99 } },
      ],
    },
  ],
  priest: null,
  monk: [
    {
      id: 'str_agi_monk',
      name: '力敏連擊武僧流（推薦）',
      desc: '主 STR 拳傷、副 AGI 連招冷卻，輔以 VIT 坦度與 LUK 暴擊',
      stages: [
        { weights: { str: 5, agi: 4, vit: 2 }, caps: { str: 50, agi: 40, vit: 25 } },
        { weights: { str: 4, agi: 4, vit: 2, luk: 2 }, caps: { str: 75, agi: 70, vit: 45, luk: 40 } },
        { weights: { str: 4, agi: 3, luk: 3, vit: 2 }, caps: { str: 99, agi: 99, luk: 99, vit: 99 } },
      ],
    },
  ],
  thief: [
    {
      id: 'str_agi_luk',
      name: '力敏爆擊流（推薦）',
      desc: '主 STR 傷害、副 AGI 攻速閃避與 LUK 暴擊，極致機動清怪',
      stages: [
        { weights: { str: 5, agi: 4, luk: 3, vit: 1 }, caps: { str: 50, agi: 45, luk: 35, vit: 18 } },
        { weights: { str: 4, agi: 4, luk: 4, vit: 1 }, caps: { str: 70, agi: 70, luk: 65, vit: 32 } },
        { weights: { str: 4, agi: 3, luk: 4, vit: 1 }, caps: { str: 99, agi: 99, luk: 99, vit: 99 } },
      ],
    },
    {
      id: 'str_int_poison',
      name: '力智毒傷流',
      desc: '搭配 INT 每點 +2% 物理技能毒傷，強化持續毒爆清群',
      stages: [
        { weights: { str: 5, agi: 3, int: 3, vit: 1 }, caps: { str: 50, agi: 38, int: 38, vit: 20 } },
        { weights: { str: 4, int: 4, agi: 3, vit: 2 }, caps: { str: 70, int: 70, agi: 60, vit: 35 } },
        { weights: { str: 4, int: 4, agi: 3, luk: 2 }, caps: { str: 99, int: 99, agi: 99, luk: 99 } },
      ],
    },
  ],
  assassin: null,
  rogue: null,
  merchant: [
    {
      id: 'str_agi_vit',
      name: '力敏重擊流（推薦）',
      desc: '主 STR 放大金錢攻擊威力、副 AGI 改善慢出手與冷卻，輔 VIT',
      stages: [
        { weights: { str: 5, agi: 3, vit: 3 }, caps: { str: 50, agi: 35, vit: 30 } },
        { weights: { str: 4, agi: 4, vit: 3, luk: 2 }, caps: { str: 75, agi: 65, vit: 50, luk: 35 } },
        { weights: { str: 4, agi: 3, luk: 3, vit: 2 }, caps: { str: 99, agi: 99, luk: 99, vit: 99 } },
      ],
    },
  ],
  blacksmith: null,
  alchemist: [
    {
      id: 'str_int_alch',
      name: '力智雙修鍊金流（推薦）',
      desc: '同時強化近戰與藥水／火煙瓶魔傷，輔 VIT 生存與 AGI 冷卻',
      stages: [
        { weights: { str: 4, int: 4, vit: 2, agi: 2 }, caps: { str: 50, int: 50, vit: 30, agi: 28 } },
        { weights: { str: 4, int: 4, agi: 3, vit: 2 }, caps: { str: 70, int: 70, agi: 55, vit: 45 } },
        { weights: { str: 4, int: 4, agi: 3, vit: 2 }, caps: { str: 99, int: 99, agi: 99, vit: 99 } },
      ],
    },
  ],
  taekwon: [
    {
      id: 'str_agi_tk',
      name: '旋風腿力敏流（推薦）',
      desc: '主 STR 踢擊威力、副 AGI 連踢冷卻、補 LUK 暴擊與 VIT',
      stages: [
        { weights: { str: 5, agi: 4, luk: 2, vit: 1 }, caps: { str: 50, agi: 42, luk: 28, vit: 20 } },
        { weights: { str: 4, agi: 4, luk: 3, vit: 2 }, caps: { str: 75, agi: 70, luk: 55, vit: 36 } },
        { weights: { str: 4, agi: 3, luk: 4, vit: 2 }, caps: { str: 99, agi: 99, luk: 99, vit: 99 } },
      ],
    },
  ],
  star_gladiator: null,
  soul_linker: [
    {
      id: 'int_dex_sl',
      name: '智巧靈魂法術流（推薦）',
      desc: '主 INT 靈魂法傷、副 DEX 瞬詠、輔 AGI 降冷卻與 VIT',
      stages: [
        { weights: { int: 5, dex: 3, agi: 2, vit: 2 }, caps: { int: 50, dex: 40, agi: 28, vit: 22 } },
        { weights: { int: 4, dex: 4, agi: 3, vit: 2 }, caps: { int: 75, dex: 70, agi: 55, vit: 40 } },
        { weights: { int: 4, dex: 4, agi: 3, luk: 2 }, caps: { int: 99, dex: 99, agi: 99, luk: 99 } },
      ],
    },
  ],
  ninja: [
    {
      id: 'dex_agi_ninja',
      name: '飛鏢靈敏流（推薦）',
      desc: '主 DEX 飛鏢遠程傷害、副 AGI 連投冷卻與閃避，輔 LUK 暴擊',
      stages: [
        { weights: { dex: 5, agi: 4, luk: 2, vit: 1 }, caps: { dex: 50, agi: 42, luk: 28, vit: 18 } },
        { weights: { dex: 4, agi: 4, luk: 3, int: 2 }, caps: { dex: 75, agi: 70, luk: 55, int: 40 } },
        { weights: { dex: 4, agi: 3, luk: 3, int: 2 }, caps: { dex: 99, agi: 99, luk: 99, int: 99 } },
      ],
    },
    {
      id: 'int_dex_ninjutsu',
      name: '忍術智巧流',
      desc: '主 INT 強化忍術魔攻、副 DEX 瞬詠、輔 AGI 冷卻',
      stages: [
        { weights: { int: 5, dex: 4, agi: 2, vit: 1 }, caps: { int: 50, dex: 45, agi: 25, vit: 18 } },
        { weights: { int: 4, dex: 4, agi: 3, vit: 2 }, caps: { int: 75, dex: 75, agi: 55, vit: 32 } },
        { weights: { int: 4, dex: 4, agi: 3, luk: 2 }, caps: { int: 99, dex: 99, agi: 99, luk: 99 } },
      ],
    },
  ],
  gunslinger: [
    {
      id: 'dex_agi_gun',
      name: '靈敏掃射流（推薦）',
      desc: '主 DEX 槍械遠程攻擊、副 AGI 射速冷卻、輔 LUK 暴擊與 VIT',
      stages: [
        { weights: { dex: 5, agi: 4, luk: 3, vit: 1 }, caps: { dex: 50, agi: 42, luk: 32, vit: 18 } },
        { weights: { dex: 4, agi: 4, luk: 4, vit: 1 }, caps: { dex: 75, agi: 70, luk: 65, vit: 32 } },
        { weights: { dex: 4, agi: 3, luk: 4, vit: 1 }, caps: { dex: 99, agi: 99, luk: 99, vit: 99 } },
      ],
    },
  ],
};

const BASE_FALLBACK = {
  knight: 'swordsman',
  crusader: 'swordsman',
  wizard: 'mage',
  sage: 'mage',
  hunter: 'archer',
  bard: 'archer',
  priest: 'acolyte',
  assassin: 'thief',
  rogue: 'thief',
  blacksmith: 'merchant',
  star_gladiator: 'taekwon',
};

export function presetsForJob(job, promotion = null) {
  const key = promotion || job;
  if (JOB_STAT_PRESETS[key]) return JOB_STAT_PRESETS[key];
  const mapped = BASE_FALLBACK[key] || job;
  return JOB_STAT_PRESETS[mapped] || JOB_STAT_PRESETS.swordsman;
}

export function allocateRecommendedStats(level, currentStats, preset, mode = 'remaining') {
  const next = mode === 'reset'
    ? baseStats()
    : {
        str: Math.max(MIN_STAT, Math.min(MAX_STAT, currentStats?.str ?? 1)),
        agi: Math.max(MIN_STAT, Math.min(MAX_STAT, currentStats?.agi ?? 1)),
        vit: Math.max(MIN_STAT, Math.min(MAX_STAT, currentStats?.vit ?? 1)),
        int: Math.max(MIN_STAT, Math.min(MAX_STAT, currentStats?.int ?? 1)),
        dex: Math.max(MIN_STAT, Math.min(MAX_STAT, currentStats?.dex ?? 1)),
        luk: Math.max(MIN_STAT, Math.min(MAX_STAT, currentStats?.luk ?? 1)),
      };

  let left = remainingStatPoints(level, next);
  const startLeft = left;

  for (const stage of preset.stages) {
    const keys = Object.keys(stage.weights);
    const totalWeight = keys.reduce((s, k) => s + stage.weights[k], 0);
    while (left > 0) {
      // Pick the stat that is furthest behind its proportional share within this stage and still affordable.
      let bestKey = null;
      let bestDeficit = -Infinity;
      const stageProgress = keys.reduce((s, k) => s + (next[k] - 1), 0) + 1;
      for (const k of keys) {
        const cap = Math.min(MAX_STAT, stage.caps[k] ?? MAX_STAT);
        if (next[k] >= cap) continue;
        const cost = statStepCost(next[k]);
        if (cost > left) continue;
        const desired = (stage.weights[k] / totalWeight) * stageProgress;
        const deficit = desired - (next[k] - 1);
        if (deficit > bestDeficit) {
          bestDeficit = deficit;
          bestKey = k;
        }
      }
      if (!bestKey) break;
      const cost = statStepCost(next[bestKey]);
      next[bestKey] += 1;
      left -= cost;
    }
  }

  // Spend any tiny leftover points on cheapest priority stat if affordable.
  const fallbackOrder = [...new Set(preset.stages.flatMap(s => Object.keys(s.weights))), ...STAT_KEYS];
  let progressed = true;
  while (progressed && left > 0) {
    progressed = false;
    for (const k of fallbackOrder) {
      if (next[k] >= MAX_STAT) continue;
      const cost = statStepCost(next[k]);
      if (cost <= left) {
        next[k] += 1;
        left -= cost;
        progressed = true;
        break;
      }
    }
  }

  const diffs = STAT_KEYS
    .map(k => ({ key: k, before: currentStats?.[k] ?? 1, after: next[k] }))
    .filter(d => d.before !== d.after);

  return { stats: next, remaining: left, spent: startLeft - left, diffs };
}

// Single-player balance pass: calibrated so a fresh Lv.1 character with recommended stats
// can smoothly clear waves and defeat Stage 1 bosses on early runs, while NG+ Cycles II–V
// preserve challenging late-game scaling for starred/set-geared builds.
export const SOLO_BALANCE = {
  damageMultAdd: 1.65,    // +165% base all-damage across melee/ranged/magic
  hasteAdd: 0.35,         // +35 haste (~26% faster attack & skill cadence)
  areaMultAdd: 0.25,      // +25% AoE skill coverage for smoother wave clear
  reachMultAdd: 0.25,     // +25% melee reach for safer kiting & hits
  critChanceAdd: 0.15,    // +15% base crit chance
  critMultAdd: 0.40,      // +40% crit damage (1.6x -> 2.0x)
  bossEliteMultAdd: 1.10, // +110% damage against Mini & MVP bosses
  maxHpAdd: 45,           // +45 flat base HP so squishy casters survive MVP slams
  maxHpPctAdd: 0.55,      // +55% max HP to prevent sudden boss one-shots
  damageReductionAdd: 0.16, // +16% damage reduction
  lifestealAdd: 0.03,     // +3% combat lifesteal sustain
  regenAdd: 3.5,          // +3.5 HP/s baseline regeneration
  expMultAdd: 0.75,       // +75% in-run EXP pacing so skill builds come online
  pickupRadiusAdd: 70,    // +70 pickup magnet radius
};

export function applySoloBalance(stats) {
  if (!stats) return;
  stats.damageMult += SOLO_BALANCE.damageMultAdd;
  stats.haste += SOLO_BALANCE.hasteAdd;
  stats.areaMult += SOLO_BALANCE.areaMultAdd;
  stats.reachMult += SOLO_BALANCE.reachMultAdd;
  stats.critChance += SOLO_BALANCE.critChanceAdd;
  stats.critMult += SOLO_BALANCE.critMultAdd;
  stats.bossEliteMult += SOLO_BALANCE.bossEliteMultAdd;
  stats.maxHp += SOLO_BALANCE.maxHpAdd;
  stats.maxHpPct += SOLO_BALANCE.maxHpPctAdd;
  stats.damageReduction += SOLO_BALANCE.damageReductionAdd;
  stats.lifesteal += SOLO_BALANCE.lifestealAdd;
  stats.regen += SOLO_BALANCE.regenAdd;
  stats.expMult += SOLO_BALANCE.expMultAdd;
  stats.pickupRadius += SOLO_BALANCE.pickupRadiusAdd;
}
