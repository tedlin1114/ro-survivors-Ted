import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  canQuickReplay,
  nextPickRule,
  chooseSmartLevelOffer,
  chooseSmartChestOffer,
  shouldShowDamageNumber,
  effectiveFxAlpha,
  nextCleanPreset,
  normalizeRecycleLevel,
  nextRecycleLevel,
  recycleOreYield,
} from '../ro-survivors-frontend-2026-12-02/custom/farm-qol-core.mjs';
import { splitLoot } from '../ro-survivors-frontend-2026-12-02/custom/field-tools.mjs';
import {
  battleControlKeys,
  restoreBattleAutoChoices,
  setBattlePickRule,
} from '../ro-survivors-frontend-2026-12-02/standalone-battle-controls.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const FRONT = path.join(ROOT, 'ro-survivors-frontend-2026-12-02');

test('Batch 81: quick replay allows solo farm stages and blocks special/coop/story modes', () => {
  const solo = { stageId: 'prontera_field' };
  assert.equal(canQuickReplay(solo, { id: 'prontera_field' }, 'hero1', true), true);
  assert.equal(canQuickReplay(solo, { id: 'prontera_field' }, 'hero1', false), false);
  assert.equal(canQuickReplay(solo, { id: 'prontera_field' }, 'dev', true), false);
  assert.equal(canQuickReplay(solo, { story: true }, 'hero1', true), false);
  assert.equal(canQuickReplay(solo, { arena: true }, 'hero1', true), false);
  for (const flag of ['coop', 'standaloneParty', 'southGateReturn', 'isStory', 'glastStory', 'endless', 'practice', 'trialFloor', 'seedChallenge', 'rift', 'bossTrial']) {
    assert.equal(canQuickReplay({ ...solo, [flag]: true }, {}, 'hero1', true), false, `must block ${flag}`);
  }
});

test('Batch 82: smart auto-pick prioritizes focused cards, then applies strategy accurately', () => {
  const game = {
    focused: new Set(),
    focusedItems: new Set(),
    weapons: [{ id: 'meteor_storm', rank: 4 }, { id: 'fire_bolt', rank: 1 }],
  };
  const offers = [
    { id: 'hp_up', isNew: false, kind: 'passive', rarity: 1, upgrade: { stat: 'maxHp' } },
    { id: 'meteor_storm', isNew: false, rarity: 2, upgrade: { stat: 'damage' } },
    { id: 'storm_gust', isNew: true, rarity: 1 },
  ];

  assert.equal(chooseSmartLevelOffer(game, offers, 'new_first', () => 0).id, 'storm_gust');
  assert.equal(chooseSmartLevelOffer(game, offers, 'max_main', () => 0).id, 'meteor_storm');
  assert.equal(chooseSmartLevelOffer(game, offers, 'survival', () => 0).id, 'hp_up');
  assert.equal(chooseSmartLevelOffer(game, offers, 'offense', () => 0).id, 'meteor_storm');

  // Focused always wins regardless of strategy.
  game.focused.add('hp_up');
  assert.equal(chooseSmartLevelOffer(game, offers, 'offense', () => 0).id, 'hp_up');
  assert.equal(chooseSmartLevelOffer(game, offers, 'new_first', () => 0).id, 'hp_up');

  // Chest scoring respects offense vs survival slot & quality.
  const chests = [
    { slot: 'armor', item: 'silk_robe', quality: 1, refine: 0 },
    { slot: 'weapon', item: 'wizard_staff', quality: 1, refine: 0 },
  ];
  assert.equal(chooseSmartChestOffer(game, chests, 'offense', () => 0).item, 'wizard_staff');
  assert.equal(chooseSmartChestOffer(game, chests, 'survival', () => 0).item, 'silk_robe');
  game.focusedItems.add('silk_robe');
  assert.equal(chooseSmartChestOffer(game, chests, 'offense', () => 0).item, 'silk_robe');

  // Rule persistence in battle controls storage.
  const store = new Map();
  const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const g2 = {};
  setBattlePickRule(g2, nextPickRule('offense'), storage);
  assert.equal(g2.pickRule, 'max_main');
  const g3 = {};
  restoreBattleAutoChoices(g3, storage);
  assert.equal(g3.pickRule, 'max_main');
  assert.ok(battleControlKeys({}).includes('pickRule'));
  assert.ok(battleControlKeys({}).includes('cleanMode'));
});

test('Batch 83: clean combat mode filters enemy noise while preserving safety feedback and boss warnings', () => {
  const g = {};
  assert.equal(shouldShowDamageNumber(g, [10, 0, 0, 0, 16777215, 1.6, false], 'full'), true);
  assert.equal(shouldShowDamageNumber(g, [10, 0, 0, 0, 16777215, 1.6, false], 'off'), false);
  // Player damage taken (16732240) and heal (7929727) must ALWAYS stay visible.
  assert.equal(shouldShowDamageNumber(g, [120, 0, 0, 0, 16732240, 1.6, false], 'off'), true);
  assert.equal(shouldShowDamageNumber(g, [80, 0, 0, 0, 7929727, 1.6, false], 'off'), true);
  // Compact mode keeps crits and significant hits, hides tiny spam hits.
  assert.equal(shouldShowDamageNumber(g, [2000, 0, 0, 0, 16777215, 1.6, false], 'compact'), true);
  assert.equal(shouldShowDamageNumber(g, [120, 0, 0, 0, 16777215, 1.6, false], 'compact'), false);
  assert.equal(shouldShowDamageNumber(g, [120, 0, 0, 0, 16769126, 1.8, true], 'compact'), true);

  assert.equal(effectiveFxAlpha(1, 'full'), 1);
  assert.equal(effectiveFxAlpha(1, 'soft'), 0.6);
  assert.equal(effectiveFxAlpha(1, 'clean'), 0.3);
  assert.equal(nextCleanPreset('full', 'full').id, 'clean');
  assert.equal(nextCleanPreset('compact', 'soft').id, 'minimal');
  assert.equal(nextCleanPreset('off', 'clean').id, 'standard');
});

test('Batch 84: advanced auto-recycle scales ores by quality and strictly protects wishlist/rare/upgraded gear', () => {
  assert.equal(normalizeRecycleLevel({ autoRecycle: true }), 0);
  assert.equal(normalizeRecycleLevel({ autoRecycle: false }), -1);
  assert.equal(normalizeRecycleLevel({ autoRecycle: true, autoRecycleLevel: 2 }), 2);
  assert.equal(nextRecycleLevel(-1), 0);
  assert.equal(nextRecycleLevel(2), -1);
  assert.equal(recycleOreYield(0), 1);
  assert.equal(recycleOreYield(1), 2);
  assert.equal(recycleOreYield(2), 3);
  assert.equal(recycleOreYield(3), 0);

  const items = [
    { id: 100, quality: 0, src: 'poring' }, // plain normal -> 1 ore
    { id: 101, quality: 1, src: 'orc', affixes: [{ k: 'atk', v: 3 }] }, // good -> 2 ores at lvl >= 1
    { id: 102, quality: 2, src: 'orc', affixes: [{ k: 'atk', v: 5 }] }, // rare -> 3 ores at lvl === 2
    { id: 103, quality: 3, src: 'orc' }, // epic -> ALWAYS protected
    { id: 104, quality: 1, src: 'orc', stars: 1 }, // starred -> ALWAYS protected
    { id: 105, quality: 1, src: 'orc', rune: 'flame' }, // enchanted -> ALWAYS protected
    { id: 106, quality: 1, src: 'orc', legend: 'nova' }, // legend -> ALWAYS protected
    { id: 107, quality: 0, src: 'poring' }, // wishlist item -> ALWAYS protected
    { id: 108, quality: 0, src: 'baphomet' }, // boss drop -> ALWAYS protected
  ];
  const eligible = item => item.src !== 'baphomet';
  const isWished = item => item.id === 107;

  // Level 1: recycles normal (100) + good (101) = 2 items, 3 ores; keeps rare (102) and all protected.
  const g1 = { runLoot: [...items] };
  const kept1 = splitLoot(g1, 1, eligible, isWished);
  assert.equal(g1.recycledCount, 2);
  assert.equal(g1.recycled, 3);
  assert.deepEqual(kept1.map(i => i.id), [102, 103, 104, 105, 106, 107, 108]);

  // Level 2: recycles normal (100) + good (101) + rare (102) = 3 items, 6 ores; still protects epic, star, rune, legend, wishlist, boss!
  const g2 = { runLoot: [...items] };
  const kept2 = splitLoot(g2, 2, eligible, isWished);
  assert.equal(g2.recycledCount, 3);
  assert.equal(g2.recycled, 6);
  assert.deepEqual(kept2.map(i => i.id), [103, 104, 105, 106, 107, 108]);
});

test('Batches 81–84 hooks are wired into main bundle and quality-of-life', () => {
  const main = fs.readFileSync(path.join(FRONT, 'build/main-B5fPZH1M.js'), 'utf8');
  const qol = fs.readFileSync(path.join(FRONT, 'custom/quality-of-life.mjs'), 'utf8');
  assert.equal(main.includes('canQuickReplay('), true);
  assert.equal(main.includes('rb.id="btn-replay"'), true);
  assert.equal(main.includes('chooseSmartLevelOffer('), true);
  assert.equal(main.includes('shouldShowDamageNumber('), true);
  assert.equal(main.includes('effectiveFxAlpha('), true);
  assert.equal(main.includes('TedQol.isWishedGear'), true);
  assert.equal(qol.includes("dmgButton.id='ted-dmg-mode'"), true);
  assert.equal(qol.includes("fxButton.id='ted-fx-level'"), true);
  assert.equal(qol.includes("recycleBtn.id='ted-recycle-quick'"), true);
});
