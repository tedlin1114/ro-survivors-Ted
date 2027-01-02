import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  runTargetedAutoReroll,
  listBorrowableGear,
  borrowGearPlan,
  returnBorrowedGearPlan,
  enrichCardAdvice,
  socketCardIntoItem,
  socketRecommendedCards,
} from '../ro-survivors-frontend-2026-12-02/custom/gear-sync-core.mjs';
import {
  SAVE_KEYS,
  QOL_PREFS_KEY,
  isSaveKey,
  makeBackup,
  validateBackup,
  restoreBackup,
} from '../ro-survivors-frontend-2026-12-02/custom/quality-of-life-core.mjs';
import { TOUCH_LAYOUT_KEY } from '../ro-survivors-frontend-2026-12-02/custom/touch-layout.mjs';
import { skillBook } from '../ro-survivors-frontend-2026-12-02/custom/skill-kit-core.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const FRONT = path.join(ROOT, 'ro-survivors-frontend-2026-12-02');

function makeStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    get length() { return map.size; },
    key: i => [...map.keys()][i] ?? null,
    getItem: k => map.has(k) ? map.get(k) : null,
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
    keys: () => [...map.keys()],
  };
}

test('Batch 85: targeted auto-reroll stops immediately on target match and deducts exact tries', () => {
  const account = { kafra: 1000, materials: { 1010: 20 } };
  const target = { uid: 'g1', quality: 2, affixes: [{ k: 'def', v: 1 }] };
  const cost = { eligible: true, kafraWithOre: 50, oreId: 1010, oreCount: 2, kafraOnly: 120 };
  const rolls = [
    [{ k: 'def', v: 2 }],
    [{ k: 'hp', v: 10 }],
    [{ k: 'matk', v: 12 }],
    [{ k: 'crit', v: 99 }], // should never be reached
  ];
  let idx = 0;

  const res = runTargetedAutoReroll({
    account,
    target,
    cost,
    useOre: true,
    maxAttempts: 5,
    selectedTargets: ['matk'],
    lockIndex: -1,
    job: 'wizard',
    rollCandidate: (_t, fn) => fn(),
    rollAffixes: () => rolls[idx++],
    payCost: (acc, c, ore) => {
      acc.kafra -= ore ? c.kafraWithOre : c.kafraOnly;
      if (ore) acc.materials[c.oreId] -= c.oreCount;
    },
    formatAffixes: aff => aff.map(a => a.k === 'matk' ? `+${a.v}% MATK` : `+${a.v} DEF`),
    scoreItem: it => (it.affixes?.[0]?.v ?? 0) * 10,
  });

  assert.equal(res.matched, true);
  assert.equal(res.attempts, 3);
  assert.equal(res.stoppedReason, 'matched');
  assert.deepEqual(res.matchedLabels, ['MATK／魔法']);
  assert.equal(account.kafra, 850);
  assert.equal(account.materials[1010], 14);
  assert.deepEqual(res.newAffixes, [{ k: 'matk', v: 12 }]);
});

test('Batch 85: unmatched auto-reroll preserves highest-score roll and stops when funds run out', () => {
  const account = { kafra: 240, materials: {} };
  const target = { uid: 'g2', quality: 2, affixes: [{ k: 'def', v: 5 }] };
  const cost = { eligible: true, kafraWithOre: 50, oreId: 1010, oreCount: 2, kafraOnly: 120 };
  const rolls = [[{ k: 'def', v: 40 }], [{ k: 'def', v: 15 }]];
  let idx = 0;

  const res = runTargetedAutoReroll({
    account,
    target,
    cost,
    useOre: false,
    maxAttempts: 10,
    selectedTargets: ['matk'],
    lockIndex: -1,
    job: 'wizard',
    rollCandidate: (_t, fn) => fn(),
    rollAffixes: () => rolls[idx++],
    payCost: (acc, c) => { acc.kafra -= c.kafraOnly; },
    formatAffixes: aff => aff.map(a => `+${a.v} DEF`),
    scoreItem: it => (it.affixes?.[0]?.v ?? 0),
  });

  assert.equal(res.matched, false);
  assert.equal(res.attempts, 2);
  assert.equal(res.stoppedReason, 'funds');
  assert.equal(res.newScore, 40, 'must retain highest score roll across attempts');
  assert.equal(account.kafra, 0);
});

test('Batch 86: cross-character borrow skips locked gear, tracks origin, and returns safely to original owner', () => {
  const defs = {
    1601: { slot: 'weapon', wtype: 'staff' },
    2301: { slot: 'armor' },
    2601: { slot: 'acc' },
  };
  const api = {
    definition: id => defs[id],
    canEquip: () => true,
    itemSlots: def => def.slot === 'acc' ? ['acc1', 'acc2'] : [def.slot],
    equip: (char, uid, slot) => { char.equipped[slot] = uid; return true; },
    scoreItem: () => 100,
  };
  const account = {
    inventory: [
      { uid: 'u-staff', itemId: 1601, quality: 3, cards: [] },
      { uid: 'u-armor', itemId: 2301, quality: 3, safe: true, cards: [] }, // locked!
      { uid: 'u-ring', itemId: 2601, quality: 2, cards: [] },
    ],
  };
  const chars = [
    { id: 'c1', name: '大法師', job: 'wizard', level: 80, equipped: { weapon: 'u-staff', armor: 'u-armor', acc1: 'u-ring' } },
    { id: 'c2', name: '分身法', job: 'mage', level: 40, equipped: { weapon: null, armor: null, acc1: null } },
  ];

  const groups = listBorrowableGear(chars, account, 'c2', api);
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].items.map(i => i.uid), ['u-staff', 'u-ring'], 'locked armor must be excluded');

  const borrowed = borrowGearPlan(chars, account, 'c2', ['u-staff', 'u-ring'], api);
  assert.equal(borrowed.borrowed.length, 2);
  const donorAfter = borrowed.characters.find(c => c.id === 'c1');
  const borrowerAfter = borrowed.characters.find(c => c.id === 'c2');
  assert.equal(donorAfter.equipped.weapon, null);
  assert.equal(donorAfter.equipped.armor, 'u-armor');
  assert.equal(borrowerAfter.equipped.weapon, 'u-staff');
  assert.equal(borrowerAfter.equipped.acc1, 'u-ring');
  assert.equal(borrowerAfter.borrowedGear['u-staff'].fromId, 'c1');

  // Donor equips a replacement weapon on weapon slot before return -> weapon goes safely to bag, ring returns to donor!
  donorAfter.equipped.weapon = 'other-weapon';
  const ret = returnBorrowedGearPlan(borrowed.characters, account, 'c2', api);
  const donorFinal = ret.characters.find(c => c.id === 'c1');
  const borrowerFinal = ret.characters.find(c => c.id === 'c2');
  assert.equal(borrowerFinal.equipped.weapon, null);
  assert.equal(borrowerFinal.equipped.acc1, null);
  assert.equal(borrowerFinal.borrowedGear, undefined);
  assert.equal(donorFinal.equipped.acc1, 'u-ring', 'ring returns to empty donor slot');
  assert.equal(donorFinal.equipped.weapon, 'other-weapon', 'donor new weapon must never be overwritten');
  assert.equal(ret.returned.length, 1);
  assert.equal(ret.toBag.length, 1);
});

test('Batch 87: smart card socketing inserts held cards into open sockets and consumes card book copies', () => {
  const defs = { 1601: { slot: 'weapon' }, 2301: { slot: 'armor' } };
  const cardDefs = { 4001: { compound: 'weapon' }, 4002: { compound: 'armor' } };
  const api = {
    definition: id => defs[id],
    cards: () => cardDefs,
    cardSlot: s => s,
    itemName: it => `裝備#${it.itemId}`,
    cardName: id => `卡片#${id}`,
  };
  const hero = { id: 'h1', job: 'wizard', equipped: { weapon: 'w1', armor: 'a1' } };
  const account = {
    inventory: [
      { uid: 'w1', itemId: 1601, cards: [null, null] },
      { uid: 'a1', itemId: 2301, cards: [4099] }, // full!
    ],
    cards: { 4001: 2, 4002: 1 },
  };
  const baseAdvice = [
    { id: 4001, slot: 'weapon', open: true, count: 2 },
    { id: 4002, slot: 'armor', open: false, count: 1 },
  ];
  const enriched = enrichCardAdvice(hero, account, hero.equipped, baseAdvice, api);
  assert.equal(enriched[0].canSocket, true);
  assert.equal(enriched[1].canSocket, false);

  const one = socketCardIntoItem(account, hero, 'w1', 4001, api);
  assert.deepEqual(one.account.inventory[0].cards, [4001, null]);
  assert.equal(one.account.cards[4001], 1);

  const all = socketRecommendedCards(account, hero, enriched, api);
  assert.equal(all.applied.length, 1);
  assert.deepEqual(all.account.inventory[0].cards, [4001, null]);
  assert.equal(all.account.cards[4001], 1);
});

test('Batch 88: skill favorites, battle reports, QoL prefs and battle choices sync in backup/cloud while keeping touch layout local', () => {
  const hero = {
    id: 'h1', name: '同步法師', job: 'wizard', level: 80,
    look: { gender: 'm' }, equipped: {}, stats: { str: 1, agi: 1, vit: 1, int: 1, dex: 1, luk: 1 }, record: {},
  };
  const account = { inventory: [], cards: {}, kafra: 100, materials: {}, unlocks: [] };
  const store = makeStorage({
    [SAVE_KEYS[0]]: JSON.stringify([hero]),
    [SAVE_KEYS[1]]: JSON.stringify(account),
    [QOL_PREFS_KEY]: JSON.stringify({ mode: 'eco', minimum: 2, compact: true, dmgMode: 'compact', fxLevel: 'soft' }),
    'ro-survivors:battle-choice:pickRule': 'max_main',
    'ro-survivors:battle-choice:allowDash': '0',
    [TOUCH_LAYOUT_KEY]: JSON.stringify({ compact: true }),
  });

  // Write skill favorite via real skillBook helper
  const book = skillBook(hero, 'favorites', store);
  book.write([{ name: '雷系速刷', set: { job: 'wizard', spec: 2, secondarySpec: null, talents: { 'wizard.2.s1': 1 } } }]);

  assert.equal(isSaveKey(QOL_PREFS_KEY), true);
  assert.equal(isSaveKey('ro-survivors:battle-choice:pickRule'), true);
  assert.equal(isSaveKey(TOUCH_LAYOUT_KEY), false, 'touch layout must remain device-local');

  const backup = makeBackup(store);
  const favKey = 'ted.skill-book.v1.' + JSON.stringify(['h1', 'wizard', 'favorites']);
  assert.ok(backup.entries[favKey], 'skill favorites must be included in backup/cloud payload');
  assert.ok(backup.entries[QOL_PREFS_KEY], 'QoL prefs must be included in backup/cloud payload');
  assert.equal(backup.entries['ro-survivors:battle-choice:pickRule'], 'max_main');
  assert.equal(backup.entries[TOUCH_LAYOUT_KEY], undefined, 'touch layout must stay out of backup');

  const validated = validateBackup(JSON.stringify(backup));
  const targetStore = makeStorage();
  restoreBackup(targetStore, validated);
  assert.equal(targetStore.getItem('ro-survivors:battle-choice:pickRule'), 'max_main');
  assert.equal(skillBook(hero, 'favorites', targetStore).read()[0].name, '雷系速刷');

  // Reject invalid plain pref values cleanly
  assert.throws(() => validateBackup(JSON.stringify({
    ...backup,
    entries: { ...backup.entries, 'ro-survivors:battle-choice:pickRule': 'invalid_rule' },
  })));
});

test('Batches 85–88 UI and adapter hooks are wired cleanly', () => {
  const main = fs.readFileSync(path.join(FRONT, 'build/main-B5fPZH1M.js'), 'utf8');
  const prog = fs.readFileSync(path.join(FRONT, 'custom/progression.mjs'), 'utf8');
  const qol = fs.readFileSync(path.join(FRONT, 'custom/quality-of-life.mjs'), 'utf8');
  const bp = fs.readFileSync(path.join(FRONT, 'custom/build-planner.mjs'), 'utf8');

  assert.equal(main.includes('saveCharacters:(chars)=>{'), true);
  assert.equal(prog.includes("autoRunBtn.id = 'ted-auto-reroll-go'"), true);
  assert.equal(qol.includes("'ted-borrow'"), true);
  assert.equal(bp.includes("allBtn.id = 'ted-bp-socket-all'"), true);
});
