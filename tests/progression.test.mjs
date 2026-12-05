import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_STARS,
  MATERIALS,
  CARD_DUST_VALUE,
  CARD_CRAFT_COST,
  starMultiplier,
  starLabel,
  duplicateCardCandidates,
  recycleCards,
  craftSpecificCard,
  synthesizeRandomCard,
  starUpgradePlan,
  starFodderCandidates,
  executeStarUpgrade,
  rerollCost,
  rollCandidateAffixes,
  payRerollCost,
} from '../ro-survivors-frontend-2026-12-02/custom/progression-core.mjs';
import { saleCandidates, validateBackup } from '../ro-survivors-frontend-2026-12-02/custom/quality-of-life-core.mjs';

const rankOf = id => (id >= 4900 ? 'mvp' : id >= 4500 ? 'mini' : 'normal');

test('duplicate card recycling preserves at least one copy and awards dust by rank', () => {
  const account = { cards: { 4001: 4, 4002: 1, 4501: 3, 4901: 2 }, cardDust: 0 };
  const normalDupes = duplicateCardCandidates(account.cards, rankOf, false);
  assert.deepEqual(normalDupes.map(d => [d.id, d.recycleCount]), [[4001, 3]]);

  const allDupes = duplicateCardCandidates(account.cards, rankOf, true);
  assert.equal(allDupes.length, 3);

  const res = recycleCards(account, allDupes.map(d => ({ id: d.id, qty: d.recycleCount })), rankOf);
  assert.equal(res.totalCount, 6);
  assert.equal(res.totalDust, 3 * CARD_DUST_VALUE.normal + 2 * CARD_DUST_VALUE.mini + 1 * CARD_DUST_VALUE.mvp);
  assert.deepEqual(account.cards, { 4001: 1, 4002: 1, 4501: 1, 4901: 1 });
  assert.equal(account.cardDust, res.totalDust);
});

test('random synthesis supports upgrade pity and direct crafting spends dust cleanly', () => {
  const pools = { normal: [4001, 4002], mini: [4501], mvp: [4901] };
  const account = { cards: { 4001: 1 }, cardDust: 1000, cardSynthPity: 9 };

  // 10th pull hits pity and upgrades normal tier -> mini card!
  const pityRes = synthesizeRandomCard(account, 'normal', pools, () => 0.1);
  assert.equal(pityRes.hitPity, true);
  assert.equal(pityRes.rank, 'mini');
  assert.equal(pityRes.cardId, 4501);
  assert.equal(account.cardSynthPity, 0);
  assert.equal(account.cards[4501], 1);

  // Direct craft MVP card
  const beforeDust = account.cardDust;
  craftSpecificCard(account, 4901, rankOf);
  assert.equal(account.cards[4901], 1);
  assert.equal(account.cardDust, beforeDust - CARD_CRAFT_COST.mvp);
  assert.throws(() => craftSpecificCard(account, 4901, rankOf), /卡粉不足/);
});

test('star upgrades support material and fodder modes, never drop stars, build pity, and return fodder cards', () => {
  assert.equal(starMultiplier({ stars: 0 }), 1);
  assert.equal(starMultiplier({ stars: MAX_STARS }), 1.6);
  assert.equal(starLabel(3), ' ★★★');

  const swordDef = { slot: 'weapon' };
  const target = { uid: 'main', itemId: 1104, quality: 3, cards: [], stars: 1, starPity: 0 };
  const sameFodder = { uid: 'f1', itemId: 1104, quality: 0, cards: [4001] };
  const lockedFodder = { uid: 'f2', itemId: 1104, quality: 2, safe: true, cards: [] };
  const wornFodder = { uid: 'f3', itemId: 1104, quality: 2, cards: [] };
  const account = {
    kafra: 1000,
    materials: { [MATERIALS.emveretarcon]: 5 },
    cards: {},
    inventory: [target, sameFodder, lockedFodder, wornFodder],
  };

  const equipped = new Set(['main', 'f3']);
  const fodders = starFodderCandidates(account, target, swordDef, equipped, () => swordDef, 'me');
  assert.deepEqual(fodders.map(f => f.uid), ['f1']);

  // Forced failure via material mode: never drops stars, increments pity
  const matPlan = starUpgradePlan(target, swordDef);
  const failRes = executeStarUpgrade(account, 'main', matPlan, equipped, () => 0.99);
  assert.equal(failRes.success, false);
  assert.equal(target.stars, 1);
  assert.equal(target.starPity, 1);

  // Next attempt hits guaranteed pity (pityMax=2 for 1★->2★) via fodder mode & returns fodder card!
  const fodPlan = starUpgradePlan(target, swordDef, sameFodder, swordDef);
  assert.equal(fodPlan.guaranteed, true);
  assert.equal(fodPlan.chance, 100);
  const okRes = executeStarUpgrade(account, 'main', fodPlan, equipped, () => 0.99);
  assert.equal(okRes.success, true);
  assert.equal(target.stars, 2);
  assert.equal(target.starPity, 0);
  assert.equal(okRes.returnedCards, 1);
  assert.equal(account.cards[4001], 1);
  assert.equal(account.inventory.some(i => i.uid === 'f1'), false);

  // Phase 1 batch sell protects starred items under keepEnhanced=true
  const starred = { uid: 's1', itemId: 1104, quality: 0, cards: [], stars: 1 };
  assert.deepEqual(saleCandidates({ inventory: [starred] }, new Set(), [0], 'me', true), []);
});

test('affix rerolling supports 1-affix lock, deduplication, and ore or pure-kafra payment', () => {
  const swordDef = { slot: 'weapon' };
  const plain = { uid: 'p', itemId: 1104, quality: 0, affixes: [] };
  assert.equal(rerollCost(plain, swordDef).eligible, false);

  const epic = {
    uid: 'e1',
    itemId: 1104,
    quality: 3,
    affixes: [{ stat: 'str', value: 5 }, { stat: 'crit', value: 0.05 }, { stat: 'atk', value: 12 }],
  };
  const unlockedCost = rerollCost(epic, swordDef, -1);
  const lockedCost = rerollCost(epic, swordDef, 1);
  assert.equal(lockedCost.hasLock, true);
  assert.equal(lockedCost.kafraWithOre, unlockedCost.kafraWithOre * 2);

  let rolls = 0;
  const candidate = rollCandidateAffixes(epic, () => {
    rolls++;
    return rolls === 1
      ? [{ stat: 'crit', value: 0.03 }, { stat: 'agi', value: 4 }, { stat: 'vit', value: 4 }]
      : [{ stat: 'dex', value: 6 }, { stat: 'agi', value: 4 }, { stat: 'luk', value: 5 }];
  }, 1);
  assert.deepEqual(candidate[1], { stat: 'crit', value: 0.05 });
  assert.equal(candidate.filter(a => a.stat === 'crit').length, 1);

  const account = { kafra: 1000, materials: { [MATERIALS.phracon]: 0 } };
  assert.throws(() => payRerollCost(account, lockedCost, true), /礦石不足/);
  const paid = payRerollCost(account, lockedCost, false);
  assert.equal(paid.kafraSpent, lockedCost.kafraOnly);
  assert.equal(account.kafra, 1000 - lockedCost.kafraOnly);
});

test('backup validation accepts Phase 2A fields and rejects out-of-range stars or negative dust', () => {
  const base = {
    format: 'ro-survivors-ted-backup',
    version: 1,
    entries: {
      'ro-survivors.characters.v1': JSON.stringify([{ id: 'c1', name: 'A', job: 'swordsman', look: {}, stats: {}, record: {}, level: 1, equipped: {} }]),
      'ro-survivors.account.v1': JSON.stringify({
        inventory: [{ uid: 'u1', itemId: 1104, cards: [], stars: 3, starPity: 1 }],
        cards: { 4001: 2 },
        materials: {},
        unlocks: [],
        kafra: 50,
        cardDust: 120,
        cardSynthPity: 4,
      }),
    },
  };
  assert.doesNotThrow(() => validateBackup(JSON.stringify(base)));

  const badStars = structuredClone(base);
  badStars.entries['ro-survivors.account.v1'] = JSON.stringify({
    inventory: [{ uid: 'u1', itemId: 1104, cards: [], stars: 9 }],
    cards: {}, materials: {}, unlocks: [], kafra: 0,
  });
  assert.throws(() => validateBackup(JSON.stringify(badStars)));

  const badDust = structuredClone(base);
  badDust.entries['ro-survivors.account.v1'] = JSON.stringify({
    inventory: [], cards: {}, materials: {}, unlocks: [], kafra: 0, cardDust: -5,
  });
  assert.throws(() => validateBackup(JSON.stringify(badDust)));
});
