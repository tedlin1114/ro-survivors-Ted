// Pure core logic for Batches 81–84:
// 81: Quick Replay eligibility
// 82: Smart Auto-Pick Level-Up & Chest Rules
// 83: Clean Combat Mode (Compact Damage Numbers & FX Opacity)
// 84: Advanced Auto-Recycle Rules with Wishlist & Rare Protections

// ---- Batch 81: Quick Replay ----
export function canQuickReplay(game, stageDef, charId, standalone = true) {
  if (!standalone || !game || !game.stageId || !charId || charId === 'dev') return false;
  if (game.coop || game.standaloneParty || game.southGateReturn) return false;
  if (game.isStory || game.glastStory || game.endless || game.practice) return false;
  if (game.trialFloor || game.seedChallenge || game.rift || game.bossTrial) return false;
  if (stageDef?.story || stageDef?.arena) return false;
  return true;
}

// ---- Batch 82: Smart Auto-Pick Rules ----
export const PICK_RULES = [
  { id: 'offense', label: '輸出優先', short: '輸出', hint: '優先選擇攻擊技能、高稀有度與輸出強化。' },
  { id: 'max_main', label: '升滿主技', short: '主技', hint: '優先升級已擁有且等級最高的主動技能。' },
  { id: 'new_first', label: '優先新技', short: '新技', hint: '優先學習尚未入手的主動技能與高稀有度卡片。' },
  { id: 'survival', label: '生存優先', short: '生存', hint: '優先選擇生命、防禦、回復、吸血與護盾強化。' },
  { id: 'random', label: '隨機預設', short: '隨機', hint: '沿用原版規則：優先已標記（Focus）技能，其餘隨機。' },
];

export const PICK_RULE_IDS = PICK_RULES.map(r => r.id);

export function normalizePickRule(rule) {
  return PICK_RULE_IDS.includes(rule) ? rule : 'offense';
}

export function nextPickRule(rule) {
  const idx = PICK_RULE_IDS.indexOf(normalizePickRule(rule));
  return PICK_RULE_IDS[(idx + 1) % PICK_RULE_IDS.length];
}

export function pickRuleMeta(rule) {
  const id = normalizePickRule(rule);
  return PICK_RULES.find(r => r.id === id) ?? PICK_RULES[0];
}

const OFFENSE_RX = /atk|matk|dmg|damage|crit|haste|cd|cool|area|range|count|proj|pierce|bolt|storm|fire|ice|thunder|meteor|gust|nova|bash|arrow|strike|slash|blow|poison|vulcan|輸出|傷害|攻擊|暴擊|攻速|冷卻|範圍/i;
const SURVIVAL_RX = /hp|vit|def|mdef|heal|regen|lifesteal|leech|shield|guard|dodge|flee|speed|move|armor|kyrie|angelus|assump|bless|sanct|生命|體力|防禦|回復|吸血|護盾|閃避|移速|減傷/i;

function choiceText(choice) {
  const parts = [
    choice?.id,
    choice?.name,
    choice?.item,
    choice?.slot,
    choice?.upgrade?.key,
    choice?.upgrade?.label,
    choice?.upgrade?.stat,
  ];
  return parts.filter(Boolean).join(' ');
}

function ownedWeaponRank(game, skillId) {
  if (!Array.isArray(game?.weapons)) return -1;
  const w = game.weapons.find(item => item?.id === skillId);
  return w ? (w.rank ?? w.level ?? 1) : -1;
}

export function scoreLevelChoice(game, choice, rule) {
  if (!choice) return -Infinity;
  const focused = Boolean(game?.focused?.has?.(choice.id));
  if (focused) return 10000;
  const rarity = Number(choice.rarity ?? 0);
  const rank = ownedWeaponRank(game, choice.id);
  const isWeapon = rank >= 0 || Boolean(choice.isNew && choice.kind !== 'passive');
  const text = choiceText(choice);
  const offMatch = OFFENSE_RX.test(text);
  const survMatch = SURVIVAL_RX.test(text);

  switch (normalizePickRule(rule)) {
    case 'new_first':
      return (choice.isNew ? 120 : 0) + (isWeapon ? 40 : 10) + rarity * 18 + Math.max(0, rank) * 2;
    case 'max_main':
      return (rank >= 0 ? 100 + rank * 20 : (choice.isNew ? 35 : 20)) + rarity * 16 + (offMatch ? 12 : 0);
    case 'survival':
      return (survMatch ? 110 : 0) + (!choice.isNew && rank >= 0 ? 25 : 0) + rarity * 16 + (isWeapon ? 15 : 20);
    case 'offense':
      return (offMatch ? 80 : 0) + (isWeapon ? 55 : 15) + (choice.isNew ? 30 : Math.max(0, rank) * 8) + rarity * 20;
    case 'random':
    default:
      return 0;
  }
}

export function chooseSmartLevelOffer(game, choices, rule = game?.pickRule ?? 'random', random = Math.random) {
  if (!Array.isArray(choices) || !choices.length) return null;
  for (const c of choices) {
    if (game?.focused?.has?.(c.id)) return c;
  }
  const mode = normalizePickRule(rule);
  if (mode === 'random') {
    return choices[Math.floor(random() * choices.length)];
  }
  let bestScore = -Infinity;
  let best = [];
  for (const c of choices) {
    const s = scoreLevelChoice(game, c, mode);
    if (s > bestScore) {
      bestScore = s;
      best = [c];
    } else if (s === bestScore) {
      best.push(c);
    }
  }
  return best[Math.floor(random() * best.length)] ?? choices[0];
}

export function chooseSmartChestOffer(game, choices, rule = game?.pickRule ?? 'random', random = Math.random) {
  if (!Array.isArray(choices) || !choices.length) return null;
  for (const c of choices) {
    if (game?.focusedItems?.has?.(c.item)) return c;
  }
  const mode = normalizePickRule(rule);
  if (mode === 'random') {
    return choices[Math.floor(random() * choices.length)];
  }
  let bestScore = -Infinity;
  let best = [];
  for (const c of choices) {
    const quality = Number(c.quality ?? 0);
    const refine = Number(c.refine ?? 0);
    const text = choiceText(c);
    let score = quality * 30 + refine * 18;
    if (mode === 'offense' && (OFFENSE_RX.test(text) || c.slot === 'weapon' || c.slot === 'acc1' || c.slot === 'acc2')) score += 25;
    if (mode === 'survival' && (SURVIVAL_RX.test(text) || c.slot === 'armor' || c.slot === 'shield' || c.slot === 'garment' || c.slot === 'shoes')) score += 25;
    if (mode === 'max_main' && refine > 0) score += 20;
    if (mode === 'new_first' && refine === 0) score += 15;
    if (score > bestScore) {
      bestScore = score;
      best = [c];
    } else if (score === bestScore) {
      best.push(c);
    }
  }
  return best[Math.floor(random() * best.length)] ?? choices[0];
}

// ---- Batch 83: Clean Combat Mode (Damage Numbers & FX Opacity) ----
export const DMG_MODES = [
  { id: 'full', label: '完整數字' },
  { id: 'compact', label: '精簡（爆擊／高傷）' },
  { id: 'off', label: '隱藏敵傷數字' },
];

export const FX_LEVELS = [
  { id: 'full', label: '特效 100%', mult: 1.0 },
  { id: 'soft', label: '特效 60%', mult: 0.6 },
  { id: 'clean', label: '特效 30%', mult: 0.3 },
];

export const CLEAN_PRESETS = [
  { id: 'standard', label: '標準', dmgMode: 'full', fxLevel: 'full' },
  { id: 'clean', label: '清爽', dmgMode: 'compact', fxLevel: 'soft' },
  { id: 'minimal', label: '極簡', dmgMode: 'off', fxLevel: 'clean' },
];

export function normalizeDmgMode(mode) {
  return DMG_MODES.some(m => m.id === mode) ? mode : 'full';
}

export function normalizeFxLevel(level) {
  return FX_LEVELS.some(l => l.id === level) ? level : 'full';
}

export function cleanPresetFrom(dmgMode, fxLevel) {
  const d = normalizeDmgMode(dmgMode);
  const f = normalizeFxLevel(fxLevel);
  return CLEAN_PRESETS.find(p => p.dmgMode === d && p.fxLevel === f)?.id ?? 'custom';
}

export function nextCleanPreset(dmgMode, fxLevel) {
  const cur = cleanPresetFrom(dmgMode, fxLevel);
  const idx = CLEAN_PRESETS.findIndex(p => p.id === cur);
  return CLEAN_PRESETS[(idx + 1) % CLEAN_PRESETS.length];
}

export function effectiveFxAlpha(baseOpacity, fxLevel) {
  const base = Number.isFinite(baseOpacity) ? Math.max(0.1, Math.min(1, baseOpacity)) : 1;
  const entry = FX_LEVELS.find(l => l.id === normalizeFxLevel(fxLevel)) ?? FX_LEVELS[0];
  return Math.round(base * entry.mult * 100) / 100;
}

const PLAYER_HURT_COLOR = 16732240;
const HEAL_COLOR = 7929727;

export function shouldShowDamageNumber(game, args, dmgMode = 'full') {
  const mode = normalizeDmgMode(dmgMode);
  if (mode === 'full') return true;
  const [value, , , , color, , isCrit] = args ?? [];
  // Always keep player damage taken and healing feedback readable for safety.
  if (color === PLAYER_HURT_COLOR || color === HEAL_COLOR) return true;
  if (typeof value !== 'number') return true;
  if (mode === 'off') return false;
  // Compact mode: always show crits; otherwise only show significant hits relative to recent peak.
  if (isCrit) return true;
  const prevPeak = Number(game?.compactDmgPeak ?? 0);
  const nextPeak = value > prevPeak ? value : prevPeak * 0.996;
  if (game) game.compactDmgPeak = nextPeak;
  const threshold = Math.max(250, nextPeak * 0.35);
  return value >= threshold;
}

// ---- Batch 84: Advanced Auto-Recycle Rules ----
export const RECYCLE_LEVELS = [
  { level: -1, label: '關閉', short: '關' },
  { level: 0, label: '普通小怪裝（每件 1 礦）', short: '普通' },
  { level: 1, label: '優良以下（普通 1／優良 2 礦）', short: '優良↓' },
  { level: 2, label: '精良以下（普通 1／優良 2／精良 3 礦）', short: '精良↓' },
];

export function normalizeRecycleLevel(source) {
  if (typeof source === 'number' && Number.isInteger(source) && source >= -1 && source <= 2) return source;
  if (source === true) return 0;
  if (source === false || source == null) return -1;
  if (typeof source === 'object') {
    if (typeof source.autoRecycleLevel === 'number' && Number.isInteger(source.autoRecycleLevel) &&
        source.autoRecycleLevel >= -1 && source.autoRecycleLevel <= 2) {
      return source.autoRecycleLevel;
    }
    return source.autoRecycle === true ? 0 : -1;
  }
  return -1;
}

export function nextRecycleLevel(level) {
  const cur = normalizeRecycleLevel(level);
  const idx = RECYCLE_LEVELS.findIndex(r => r.level === cur);
  return RECYCLE_LEVELS[(idx + 1) % RECYCLE_LEVELS.length].level;
}

export function recycleLevelMeta(level) {
  const cur = normalizeRecycleLevel(level);
  return RECYCLE_LEVELS.find(r => r.level === cur) ?? RECYCLE_LEVELS[0];
}

export function recycleOreYield(quality) {
  if (quality === 0) return 1;
  if (quality === 1) return 2;
  if (quality === 2) return 3;
  return 0;
}

export function shouldRecycleLootItem(item, maxLevel, eligible, isWished = () => false) {
  const limit = normalizeRecycleLevel(maxLevel);
  if (limit < 0 || !item) return false;
  const quality = Number(item.quality ?? 0);
  // Epic (3) and Mythic (4+) are NEVER auto-recycled.
  if (!Number.isInteger(quality) || quality < 0 || quality > limit || quality >= 3) return false;
  // Never recycle non-mob, unidentified, bound, locked, refined, starred, enchanted, legendary, or socketed items.
  if (!item.src || item.unid || item.owner || item.safe || item.refine || item.stars ||
      item.rune || item.legend || item.cards?.some(Boolean) || item.jewels?.some(Boolean)) {
    return false;
  }
  // At level 0 (plain normal mode), preserve items with rolled affixes just like the original behavior.
  if (limit === 0 && item.affixes?.length) return false;
  if (typeof isWished === 'function' && isWished(item)) return false;
  if (typeof eligible === 'function' && !eligible(item)) return false;
  return true;
}
