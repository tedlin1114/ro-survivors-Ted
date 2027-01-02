import {validAdventure} from './adventure-core.mjs';
import {validProgress} from './ascension-core.mjs';
import { validateTrialProgress } from './trial-tower.mjs';
import { validateFestivalState, validateLocalGmState } from './festival-mail-core.mjs';
// Pure rules shared by the game UI and regression tests.
export const QUALITIES = ['普通', '優良', '稀有', '史詩', '傳說'];
export const SAVE_KEYS = ['characters.v1', 'account.v1', 'achievements.v1', 'pets.v1', 'cosmetics.v1', 'profile.v1', 'difficulty.v1'].map(k => 'ro-survivors.' + k);
export const QOL_PREFS_KEY = 'ro-survivors-ted.qol.v1';
const SKILL_BOOK_KEY_RX = /^ted\.skill-book\.v1\.\[[^\u0000-\u001f]{1,200}\]$/;
const BATTLE_PREF_KEYS = new Set([
  'ro-survivors:battle-compact-drops',
  'ro-survivors:battle-choice:autoPick',
  'ro-survivors:battle-choice:autoChest',
  'ro-survivors:battle-choice:autoDeity',
  'ro-survivors:battle-choice:allowDash',
  'ro-survivors:battle-choice:pickRule',
]);
export const isPlainPrefKey = key => BATTLE_PREF_KEYS.has(key);
export const isSaveKey = key => SAVE_KEYS.includes(key)
  || key === 'ro-survivors-ted.seed-challenge.v1'
  || key === QOL_PREFS_KEY
  || SKILL_BOOK_KEY_RX.test(key)
  || isPlainPrefKey(key)
  || /^ro-survivors\.run\.v1\.[a-zA-Z0-9_-]+$/.test(key);
export const isLocalDeveloper = hostname =>
  ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(hostname) ||
  (/^(10\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})|192\.168\.(\d{1,3})\.(\d{1,3})|172\.(1[6-9]|2\d|3[01])\.(\d{1,3})\.(\d{1,3})|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.(\d{1,3})\.(\d{1,3}))$/.test(hostname) &&
    hostname.split('.').every(n => Number(n) <= 255));

export function saleCandidates(account, equipped, qualities, owner, keepEnhanced = true) {
  return account.inventory.filter(item => qualities.includes(item.quality ?? 0) &&
    (!item.owner || item.owner === owner) && !equipped.has(item.uid) && !item.safe &&
    (!keepEnhanced || !(item.rune || item.refine > 0 || item.stars > 0 || item.cards?.some(Boolean) || item.jewels?.some(Boolean))));
}

export function equipmentPlan(character, api) {
  const draft = structuredClone(character);
  const original = { ...character.equipped };
  const weapon = character.inventory.find(i => i.uid === original.weapon);
  const weaponDef = weapon && api.definition(weapon.itemId);
  // Keep weapon family, handedness and off-hand role; do not invalidate a build.
  for (const slot of api.slots) {
    let best = null, bestScore = api.scoreCharacter(draft);
    for (const item of draft.inventory) {
      const def = api.definition(item.itemId);
      if (!def || !api.canEquip(draft, def) || (item.owner && item.owner !== draft.id) ||
          api.wornElsewhere(draft, item.uid) || Object.values(draft.equipped).includes(item.uid) ||
          !api.itemSlots(def, draft.job).includes(slot)) continue;
      if (slot === 'weapon' && weaponDef &&
          (def.wtype !== weaponDef.wtype || api.twoHanded(def) !== api.twoHanded(weaponDef))) continue;
      if (slot === 'shield') {
        const main = draft.inventory.find(i => i.uid === draft.equipped.weapon);
        if (main && api.twoHanded(api.definition(main.itemId))) continue;
        const old = draft.inventory.find(i => i.uid === original.shield);
        if (old && api.definition(old.itemId).slot !== def.slot) continue;
      }
      const trial = { ...draft, equipped: { ...draft.equipped } };
      api.equip(trial, item.uid, slot);
      const score = api.scoreCharacter(trial);
      if (score > bestScore) { best = trial.equipped; bestScore = score; }
    }
    if (best) draft.equipped = best;
  }
  const changes = api.slots.filter(slot => original[slot] !== draft.equipped[slot])
    .map(slot => ({ slot, before: original[slot], after: draft.equipped[slot] }));
  return { equipped: draft.equipped, changes, before: api.scoreCharacter(character), after: api.scoreCharacter(draft) };
}

export function shouldFilterGear(game, kind, quality, threshold, special = false) {
  return !game.coop && !game.serverDrops && !game.isStory && !special && kind === 'loot' && quality >= 0 && quality < threshold;
}

function assertPlain(value, depth = 0) {
  if (depth > 40) throw new Error('存檔結構過深。');
  if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('存檔含有無效數字。');
  if (!value || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('存檔含有不允許的欄位。');
    assertPlain(child, depth + 1);
  }
}
export function validateBackup(text) {
  if (new TextEncoder().encode(text).length > 10 * 1024 * 1024) throw new Error('備份超過 10 MB。');
  const data = JSON.parse(text);
  assertPlain(data);
  if (data.format !== 'ro-survivors-ted-backup' || data.version !== 1 || !data.entries || Array.isArray(data.entries)) throw new Error('不支援的備份格式或版本。');
  for (const [key, value] of Object.entries(data.entries)) {
    if (!isSaveKey(key) || typeof value !== 'string') throw new Error('備份含有非遊戲存檔資料。');
    if (isPlainPrefKey(key)) {
      if (key.endsWith(':pickRule')) {
        if (!['offense', 'max_main', 'new_first', 'survival', 'random'].includes(value)) throw new Error('自動選技策略設定無效。');
      } else if (value !== '0' && value !== '1') {
        throw new Error('戰鬥快捷設定值無效。');
      }
      continue;
    }
    const parsed = JSON.parse(value);
    assertPlain(parsed);
    if (SKILL_BOOK_KEY_RX.test(key) && (!Array.isArray(parsed) || parsed.length > 12)) {
      throw new Error('技能收藏或戰報紀錄格式無效。');
    }
  }
  const chars = JSON.parse(data.entries[SAVE_KEYS[0]] ?? 'null');
  const account = JSON.parse(data.entries[SAVE_KEYS[1]] ?? 'null');
  if (!Array.isArray(chars) || !account || !Array.isArray(account.inventory) ||
      !account.cards || !account.materials || !Array.isArray(account.unlocks) ||
      !Number.isFinite(account.kafra) || account.kafra < 0 || !validateTrialProgress(account.trialTower) ||
      (account.cardDust !== undefined && (!Number.isFinite(account.cardDust) || account.cardDust < 0)) ||
      (account.cardSynthPity !== undefined && (!Number.isInteger(account.cardSynthPity) || account.cardSynthPity < 0)) ||
      (account.ngCycle !== undefined && (!Number.isInteger(account.ngCycle) || account.ngCycle < 1 || account.ngCycle > 5)) ||
      (account.ngUnlocked !== undefined && (!Number.isInteger(account.ngUnlocked) || account.ngUnlocked < 1 || account.ngUnlocked > 5)) ||
      (account.ngWins !== undefined && (!account.ngWins || typeof account.ngWins !== 'object' || Array.isArray(account.ngWins)))) throw new Error('角色或帳戶資料不完整。');
  const advanced = account.advancedTrials;
  if (advanced !== undefined && (!advanced || typeof advanced !== 'object' || Array.isArray(advanced) ||
      Object.entries(advanced).some(([id, won]) => !/^(sweep|hold|(outpost|deck|signal):[1-5])$/.test(id) || won !== true))) {
    throw new Error('特殊試煉或章節進度無效。');
  }
  if (!validateLocalGmState(account.localGm)) {
    throw new Error('GM 測試獎勵資料無效。');
  }
  if (!validateFestivalState(account.festival)) {
    throw new Error('燈籠節扭蛋資料無效。');
  }
  if (!validAdventure(account)) throw Error('冒險手冊或傳說裝備資料無效。');
  if (!validProgress(account,chars)) throw Error('三轉、寵物、坐騎、附魔或賽季進度無效。');
  const ids = new Set(), uids = new Set();
  for (const item of account.inventory) {
    if (!item || typeof item.uid !== 'string' || uids.has(item.uid) || !Number.isInteger(item.itemId) || !Array.isArray(item.cards) ||
        (item.stars !== undefined && (!Number.isInteger(item.stars) || item.stars < 0 || item.stars > 5)) ||
        (item.starPity !== undefined && (!Number.isInteger(item.starPity) || item.starPity < 0))) throw new Error('裝備資料不完整或識別碼重複。');
    uids.add(item.uid);
  }
  for (const char of chars) {
    if (!char || typeof char.id !== 'string' || ids.has(char.id) || typeof char.name !== 'string' ||
        typeof char.job !== 'string' || !char.look || !char.equipped || !char.stats || !char.record ||
        !Number.isFinite(char.level) || char.level < 1) throw new Error('角色資料不完整或識別碼重複。');
    ids.add(char.id);
    for (const uid of Object.values(char.equipped)) if (uid && !uids.has(uid)) throw new Error('角色穿著的裝備不在備份中。');
  }
  return data;
}
export function makeBackup(storage) {
  const entries = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (isSaveKey(key)) entries[key] = storage.getItem(key);
  }
  return { format: 'ro-survivors-ted-backup', version: 1, createdAt: new Date().toISOString(), entries };
}
export function restoreBackup(storage, data) {
  validateBackup(JSON.stringify(data));
  const before = makeBackup(storage).entries;
  const keys = new Set([...Object.keys(before), ...Object.keys(data.entries)]);
  try {
    // Remove old run saves as well, so restored characters cannot resume a mismatched run.
    for (const key of keys) storage.removeItem(key);
    for (const [key, value] of Object.entries(data.entries)) storage.setItem(key, value);
  } catch (error) {
    for (const key of keys) storage.removeItem(key);
    for (const [key, value] of Object.entries(before)) storage.setItem(key, value);
    throw new Error('儲存空間不足或無法寫入，已還原原存檔。', { cause: error });
  }
}
