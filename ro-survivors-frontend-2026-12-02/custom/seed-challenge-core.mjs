// Daily Seed Challenge, Shareable Challenge Codes & Deterministic Scoring (Pure & Node-testable).

export const SEED_STORAGE_KEY = 'ro-survivors-ted.seed-challenge.v1';
export const CHALLENGE_CODE_VERSION = 'ROS1';
export const MAX_CUSTOM_MODIFIERS = 4;

export const SEED_STAGES = Object.freeze([
  { id: 'prontera', code: 'PRT', name: '普隆德拉原野', runLength: 720, tier: 1 },
  { id: 'sewer', code: 'SEW', name: '普隆德拉地下水路', runLength: 720, tier: 1 },
  { id: 'byalan', code: 'BYA', name: '海底洞穴', runLength: 720, tier: 1 },
  { id: 'anthell', code: 'ANT', name: '螞蟻地獄', runLength: 720, tier: 1 },
  { id: 'payon', code: 'PAY', name: '斐揚森林', runLength: 720, tier: 2 },
  { id: 'payon_cave', code: 'PYC', name: '斐揚洞穴', runLength: 720, tier: 2 },
  { id: 'geffen', code: 'GEF', name: '吉芬原野', runLength: 720, tier: 3 },
  { id: 'goblin_camp', code: 'GBC', name: '哥布靈營地', runLength: 720, tier: 3 },
  { id: 'pyramid', code: 'PYR', name: '夢羅克金字塔', runLength: 720, tier: 3 },
  { id: 'orc_village', code: 'ORC', name: '獸人村落', runLength: 720, tier: 3 },
  { id: 'labyrinth', code: 'LAB', name: '迷宮森林', runLength: 720, tier: 3 },
  { id: 'glast_heim', code: 'GLH', name: '格拉斯海姆古城', runLength: 720, tier: 3 },
]);

const STAGE_BY_ID = new Map(SEED_STAGES.map(s => [s.id, s]));
const STAGE_BY_CODE = new Map(SEED_STAGES.map(s => [s.code, s]));

export const SEED_MODIFIERS = Object.freeze([
  {
    bit: 0,
    id: 'iron_horde',
    name: '鐵壁魔潮',
    desc: '怪物血量 +40%',
    scoreBonus: 0.20,
    hpMult: 1.40,
    dmgMult: 1.00,
    speedMult: 1.00,
    playerDmgMult: 1.00,
    expMult: 1.00,
  },
  {
    bit: 1,
    id: 'swift_swarm',
    name: '疾風狂襲',
    desc: '怪物傷害 +25%、移速 +15%',
    scoreBonus: 0.15,
    hpMult: 1.00,
    dmgMult: 1.25,
    speedMult: 1.15,
    playerDmgMult: 1.00,
    expMult: 1.00,
  },
  {
    bit: 2,
    id: 'glass_cannon',
    name: '玻璃大砲',
    desc: '玩家傷害 +35%、怪物傷害 +40%',
    scoreBonus: 0.20,
    hpMult: 1.00,
    dmgMult: 1.40,
    speedMult: 1.00,
    playerDmgMult: 1.35,
    expMult: 1.00,
  },
  {
    bit: 3,
    id: 'titan_blood',
    name: '巨人血脈',
    desc: '怪物血量 +75%',
    scoreBonus: 0.30,
    hpMult: 1.75,
    dmgMult: 1.00,
    speedMult: 1.00,
    playerDmgMult: 1.00,
    expMult: 1.00,
  },
  {
    bit: 4,
    id: 'frenzy_exp',
    name: '狂熱歷練',
    desc: '經驗值 +45%、怪物血量 +30%、傷害 +20%',
    scoreBonus: 0.15,
    hpMult: 1.30,
    dmgMult: 1.20,
    speedMult: 1.00,
    playerDmgMult: 1.00,
    expMult: 1.45,
  },
  {
    bit: 5,
    id: 'brutal_strikes',
    name: '重擊強襲',
    desc: '怪物傷害 +45%',
    scoreBonus: 0.25,
    hpMult: 1.00,
    dmgMult: 1.45,
    speedMult: 1.00,
    playerDmgMult: 1.00,
    expMult: 1.00,
  },
  {
    bit: 6,
    id: 'armored_shell',
    name: '厚甲防線',
    desc: '玩家傷害 -15%、怪物血量 +25%',
    scoreBonus: 0.25,
    hpMult: 1.25,
    dmgMult: 1.00,
    speedMult: 1.00,
    playerDmgMult: 0.85,
    expMult: 1.00,
  },
  {
    bit: 7,
    id: 'chaos_surge',
    name: '混沌湧動',
    desc: '怪物血量 +50%、傷害 +30%',
    scoreBonus: 0.35,
    hpMult: 1.50,
    dmgMult: 1.30,
    speedMult: 1.00,
    playerDmgMult: 1.00,
    expMult: 1.00,
  },
]);

const MOD_BY_ID = new Map(SEED_MODIFIERS.map(m => [m.id, m]));
const MOD_BY_BIT = new Map(SEED_MODIFIERS.map(m => [m.bit, m]));

export const SEED_DIFFICULTIES = Object.freeze([
  { code: 'E1', id: 'easy', label: '簡單', easy: 1, hp: 1, damage: 1, scoreBonus: 0.00 },
  { code: 'N1', id: 'normal', label: '標準', easy: 0, hp: 1, damage: 1, scoreBonus: 0.15 },
  { code: 'H1', id: 'hard', label: '高壓', easy: 0, hp: 1.35, damage: 1.25, scoreBonus: 0.35 },
]);

const DIFF_BY_CODE = new Map(SEED_DIFFICULTIES.map(d => [d.code, d]));
const DIFF_BY_ID = new Map(SEED_DIFFICULTIES.map(d => [d.id, d]));

// FNV-1a 32-bit hash -> unsigned non-zero 32-bit seed
export function hash32(input) {
  let h = 2166136261 >>> 0;
  const s = String(input ?? '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h >>> 0) || 1;
}

export function mulberry32(seed) {
  let a = (Number(seed) >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function utc8DateKey(date = new Date()) {
  const ms = (date instanceof Date ? date.getTime() : Number(date)) + 8 * 3600 * 1000;
  const shifted = new Date(ms);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeSeed(seed) {
  const n = Number(seed);
  if (!Number.isFinite(n)) return 1;
  return (Math.floor(Math.abs(n)) >>> 0) || 1;
}

export function modifierMaskFromIds(modifierIds = []) {
  let mask = 0;
  let count = 0;
  const seen = new Set();
  for (const id of modifierIds || []) {
    const mod = MOD_BY_ID.get(id);
    if (!mod || seen.has(mod.id)) continue;
    if (count >= MAX_CUSTOM_MODIFIERS) break;
    seen.add(mod.id);
    mask |= 1 << mod.bit;
    count++;
  }
  return mask >>> 0;
}

export function modifierIdsFromMask(mask) {
  const m = Number(mask) >>> 0;
  const out = [];
  for (const mod of SEED_MODIFIERS) {
    if (m & (1 << mod.bit)) out.push(mod.id);
  }
  return out;
}

export function combineModifierEffects(modifierIds = [], difficultyId = 'normal') {
  const diff = DIFF_BY_ID.get(difficultyId) || DIFF_BY_CODE.get(difficultyId) || DIFF_BY_ID.get('normal');
  const mods = [];
  let hpMult = 1;
  let dmgMult = 1;
  let speedMult = 1;
  let playerDmgMult = 1;
  let expMult = 1;
  let scoreBonus = diff.scoreBonus;

  const seen = new Set();
  for (const id of modifierIds || []) {
    const mod = MOD_BY_ID.get(id);
    if (!mod || seen.has(mod.id)) continue;
    seen.add(mod.id);
    mods.push(mod);
    hpMult *= mod.hpMult;
    dmgMult *= mod.dmgMult;
    speedMult *= mod.speedMult;
    playerDmgMult *= mod.playerDmgMult;
    expMult *= mod.expMult;
    scoreBonus += mod.scoreBonus;
  }

  return {
    difficulty: diff,
    modifiers: mods,
    hpMult: Number(hpMult.toFixed(3)),
    dmgMult: Number(dmgMult.toFixed(3)),
    speedMult: Number(speedMult.toFixed(3)),
    playerDmgMult: Number(playerDmgMult.toFixed(3)),
    expMult: Number(expMult.toFixed(3)),
    scoreBonus: Number(scoreBonus.toFixed(3)),
    scoreMult: Number((1 + scoreBonus).toFixed(3)),
  };
}

export function encodeChallengeCode({
  stageId = 'prontera',
  seed = 1,
  modifierIds = [],
  difficultyId = 'normal',
} = {}) {
  const stage = STAGE_BY_ID.get(stageId) || SEED_STAGES[0];
  const safeSeed = normalizeSeed(seed);
  const mask = modifierMaskFromIds(modifierIds);
  const diff = DIFF_BY_ID.get(difficultyId) || DIFF_BY_CODE.get(difficultyId) || DIFF_BY_ID.get('normal');
  const seed36 = safeSeed.toString(36).toUpperCase();
  const maskHex = mask.toString(16).toUpperCase().padStart(2, '0');
  return `${CHALLENGE_CODE_VERSION}-${stage.code}-${seed36}-${maskHex}-${diff.code}`;
}

export function decodeChallengeCode(raw) {
  const cleaned = String(raw ?? '').trim().toUpperCase().replace(/\s+/g, '');
  if (!cleaned) return { ok: false, error: '請輸入挑戰碼（例如 ROS1-PYR-9K4X2-0A-N1）。' };
  const parts = cleaned.split('-');
  if (parts.length !== 5) {
    return { ok: false, error: '挑戰碼格式不正確，應為 ROS1-地圖-種子-詞綴-難度。' };
  }
  const [ver, stageCode, seedStr, maskStr, diffCode] = parts;
  if (ver !== CHALLENGE_CODE_VERSION) {
    return { ok: false, error: `不支援的挑戰碼版本「${ver}」（僅支援 ${CHALLENGE_CODE_VERSION}）。` };
  }
  const stage = STAGE_BY_CODE.get(stageCode);
  if (!stage) {
    return { ok: false, error: `未知的地圖代碼「${stageCode}」。` };
  }
  if (!/^[0-9A-Z]{1,8}$/.test(seedStr)) {
    return { ok: false, error: '種子碼格式無效。' };
  }
  const seed = parseInt(seedStr, 36);
  if (!Number.isFinite(seed) || seed <= 0 || seed > 0xFFFFFFFF) {
    return { ok: false, error: '種子數值超出範圍。' };
  }
  if (!/^[0-9A-F]{2}$/.test(maskStr)) {
    return { ok: false, error: '詞綴遮罩格式無效。' };
  }
  const mask = parseInt(maskStr, 16);
  const modifierIds = modifierIdsFromMask(mask);
  if (modifierIds.length > MAX_CUSTOM_MODIFIERS) {
    return { ok: false, error: `詞綴數量超過上限（最多 ${MAX_CUSTOM_MODIFIERS} 條）。` };
  }
  const diff = DIFF_BY_CODE.get(diffCode);
  if (!diff) {
    return { ok: false, error: `未知的難度代碼「${diffCode}」。` };
  }
  const effects = combineModifierEffects(modifierIds, diff.id);
  const canonicalCode = encodeChallengeCode({
    stageId: stage.id,
    seed,
    modifierIds,
    difficultyId: diff.id,
  });
  return {
    ok: true,
    challenge: {
      mode: 'custom',
      dateKey: null,
      stageId: stage.id,
      stageName: stage.name,
      stageCode: stage.code,
      seed: seed >>> 0,
      modifierIds,
      difficultyId: diff.id,
      code: canonicalCode,
      effects,
    },
  };
}

export function generateDailySeedChallenge(dateKey = utc8DateKey()) {
  const key = /^\d{4}-\d{2}-\d{2}$/.test(String(dateKey)) ? String(dateKey) : utc8DateKey();
  const baseSeed = hash32(`RO-DAILY:${key}`);
  const rng = mulberry32(baseSeed);

  // Pick stage deterministically across the full 12-stage pool
  const stageIdx = Math.floor(rng() * SEED_STAGES.length);
  const stage = SEED_STAGES[stageIdx];

  // Pick 2 distinct modifiers deterministically
  const pool = [...SEED_MODIFIERS];
  const picked = [];
  for (let i = 0; i < 2 && pool.length > 0; i++) {
    const idx = Math.floor(rng() * pool.length);
    picked.push(pool.splice(idx, 1)[0].id);
  }
  const runSeed = (Math.floor(rng() * 0xFFFFFFFE) + 1) >>> 0;
  const difficultyId = 'normal';
  const effects = combineModifierEffects(picked, difficultyId);
  const code = encodeChallengeCode({
    stageId: stage.id,
    seed: runSeed,
    modifierIds: picked,
    difficultyId,
  });

  return {
    mode: 'daily',
    dateKey: key,
    stageId: stage.id,
    stageName: stage.name,
    stageCode: stage.code,
    seed: runSeed,
    modifierIds: picked,
    difficultyId,
    code,
    effects,
  };
}

export function scoreSeedRun({
  challenge,
  cleared = false,
  clearSec = 0,
  runLength = 720,
  kills = 0,
  bossesKilled = 0,
  job = 'swordsman',
  charName = '',
  level = 1,
  cheated = false,
} = {}) {
  const safeKills = Math.max(0, Math.floor(Number(kills) || 0));
  const safeBosses = Math.max(0, Math.floor(Number(bossesKilled) || 0));
  const safeSec = Math.max(0, Math.round(Number(clearSec) || 0));
  const safeLen = Math.max(60, Math.round(Number(runLength) || 720));
  const effects = challenge?.effects || combineModifierEffects(challenge?.modifierIds || [], challenge?.difficultyId || 'normal');

  const baseScore = safeKills * 10 + safeBosses * 1500;
  const clearBonus = cleared ? 5000 + Math.max(0, safeLen - safeSec) * 20 : 0;
  const scoreMult = effects.scoreMult;
  const score = Math.max(0, Math.round((baseScore + clearBonus) * scoreMult));

  return {
    mode: challenge?.mode || 'custom',
    dateKey: challenge?.dateKey || null,
    code: challenge?.code || '',
    stageId: challenge?.stageId || 'prontera',
    stageName: challenge?.stageName || STAGE_BY_ID.get(challenge?.stageId)?.name || '',
    modifierIds: [...(challenge?.modifierIds || [])],
    score,
    baseScore,
    clearBonus,
    scoreMult,
    cleared: Boolean(cleared),
    clearSec: safeSec,
    kills: safeKills,
    bossesKilled: safeBosses,
    job: String(job || 'swordsman'),
    charName: String(charName || ''),
    level: Math.max(1, Math.floor(Number(level) || 1)),
    cheated: Boolean(cheated),
    eligibleForLeaderboard: !cheated && challenge?.mode === 'daily' && Boolean(challenge?.dateKey),
    at: Date.now(),
  };
}

export function compareSeedEntries(a, b) {
  const sa = Number(a?.score) || 0;
  const sb = Number(b?.score) || 0;
  if (sb !== sa) return sb - sa;
  const ca = a?.cleared ? 1 : 0;
  const cb = b?.cleared ? 1 : 0;
  if (cb !== ca) return cb - ca;
  const ta = Number(a?.clearSec) || 999999;
  const tb = Number(b?.clearSec) || 999999;
  if (ta !== tb) return ta - tb;
  return (Number(b?.kills) || 0) - (Number(a?.kills) || 0);
}

export function emptySeedStore() {
  return { version: 1, dailyBest: {}, history: [] };
}

export function normalizeSeedStore(raw) {
  if (!raw || typeof raw !== 'object') return emptySeedStore();
  const dailyBest = raw.dailyBest && typeof raw.dailyBest === 'object' ? { ...raw.dailyBest } : {};
  const history = Array.isArray(raw.history) ? raw.history.slice(0, 30) : [];
  return { version: 1, dailyBest, history };
}

export function recordLocalSeedRun(rawStore, runResult) {
  const store = normalizeSeedStore(rawStore);
  if (!runResult || typeof runResult !== 'object') return { store, isNewBest: false };
  let isNewBest = false;
  if (runResult.mode === 'daily' && runResult.dateKey && !runResult.cheated) {
    const prev = store.dailyBest[runResult.dateKey];
    if (!prev || compareSeedEntries(runResult, prev) < 0) {
      store.dailyBest[runResult.dateKey] = runResult;
      isNewBest = true;
    }
  }
  store.history = [runResult, ...store.history].slice(0, 30);
  return { store, isNewBest };
}

export function formatSeedDuration(secs) {
  const s = Math.max(0, Math.floor(Number(secs) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}
