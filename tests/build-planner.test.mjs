import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  planBuild, confirmPlan, resolveBuild, changeBuild,
} from '../ro-survivors-frontend-2026-12-02/custom/build-planner.mjs';
import {
  baseStats, statSpent, totalStatPoints,
} from '../ro-survivors-frontend-2026-12-02/custom/stats-balance-core.mjs';
import { runes } from '../ro-survivors-frontend-2026-12-02/custom/ascension-core.mjs';

function fixture() {
  const defs = {
    1: { slot: 'weapon', wtype: 'staff', power: 5 },
    2: { slot: 'weapon', wtype: 'staff', power: 20 },
    3: { slot: 'weapon', wtype: 'sword', power: 90 },
    4: { slot: 'weapon', wtype: 'staff', power: 55, twoHanded: true },
    5: { slot: 'shield', power: 4 },
    6: { slot: 'armor', power: 18 },
    7: { slot: 'weapon', wtype: 'staff', power: 100 },
    8: { slot: 'weapon', wtype: 'staff', power: 25 },
  };
  const inventory = Object.keys(defs).map(id => ({ uid: 'u' + id, itemId: Number(id), cards: [null] }));
  inventory[4].safe = true;
  inventory[5].rune = 'flame';
  inventory[6].unid = true;
  const hero = {
    id: 'player', job: 'mage', level: 15, jobLevel: 4, inventory,
    equipped: { weapon: 'u1', shield: 'u5' }, stats: { ...baseStats(), int: 12 },
    talents: { ice: 2 }, cards: { 4001: 1 }, gearSets: { 1: { weapon: 'u1' } },
  };
  const taken = new Set(), writes = [];
  const api = {
    character: () => structuredClone(hero),
    characters: () => [hero, { id: 'other', equipped: { weapon: [...taken][0] } }],
    slots: ['weapon', 'shield', 'armor'],
    slotName: slot => slot,
    definition: id => defs[id],
    itemSlots: def => [def.slot],
    twoHanded: def => !!def.twoHanded,
    canEquip: (h, def) => def.slot !== 'armor' || h.job === 'mage',
    wornElsewhere: (h, uid) => taken.has(uid),
    equip(h, uid, slot) {
      const item = h.inventory.find(i => i.uid === uid);
      const def = defs[item?.itemId];
      if (!def || !api.canEquip(h, def) || slot !== def.slot || taken.has(uid)) return false;
      h.equipped[slot] = uid;
      if (def.twoHanded) delete h.equipped.shield;
      if (slot === 'shield' && h.equipped.weapon === 'u4') delete h.equipped.weapon;
      return true;
    },
    scoreCharacter: h => Object.values(h.equipped).reduce((sum, uid) => {
      const item = h.inventory.find(i => i.uid === uid);
      return sum + defs[item.itemId].power + (item.itemId === 2 && h.job === 'mage' ? 10 : 0);
    }, 0),
    cards: () => ({ 4001: { compound: 'armor' }, 4002: { compound: 'weapon' },
      4003: { compound: 'weapon' }, 4004: { compound: 'shoes' } }),
    cardSlot: slot => slot,
    scoreCard: (id, job) => id === 4002 && job === 'mage' ? 300 : id - 4000,
    statBudget: (level, stats) => totalStatPoints(level) - Object.values(stats).reduce((n, v) => n + statSpent(v), 0),
    talent: id => ['ice', 'fire', 'storm'].includes(id) ? { maxRank: 3 } : null,
    buildTalents: (h, ranks) => ranks.storm && !ranks.ice || Object.values(ranks).reduce((a, b) => a + b, 0) > h.jobLevel
      ? {} : { ...ranks },
    advanced: h => h.advancedJob === 'high_wizard',
    saveEquipment: (id, equipped) => api.saveBuild(id, { equipped }),
    saveBuild(id, patch) {
      assert.equal(id, hero.id);
      writes.push(structuredClone(patch));
      Object.assign(hero, patch);
    },
  };
  const ready = () => {};
  const change = (action, index = 0, name = '冰霜') =>
    changeBuild(api, hero.id, JSON.stringify(hero), ready, index, action, name);
  return { hero, api, change, taken, writes, ready };
}

test('job score chooses compatible gear, slot-matched cards and a real rune without mutating inventory', () => {
  const { hero, api, ready, writes } = fixture();
  const before = structuredClone(hero);
  const plan = planBuild(hero, api);
  assert.deepEqual(hero, before);
  assert.deepEqual(plan.equipped, { weapon: 'u2', shield: 'u5', armor: 'u6' });
  assert.equal(plan.after, 52);
  assert.deepEqual(plan.cards.map(c => c.id), [4001, 4002]);
  assert.equal(plan.enchant.name, runes.flame[0]);
  assert.equal(plan.enchant.target.uid, 'u2');
  assert.equal(plan.enchant.count, 1);
  const ranged = planBuild({ ...hero, job: 'archer' }, api);
  assert.equal(ranged.equipped.weapon, 'u8');
  assert.equal(ranged.enchant.key, 'gale');
  assert.deepEqual(ranged.cards.map(c => c.id), [4003]);
  confirmPlan(api, hero.id, plan, ready);
  assert.deepEqual(writes, [{ equipped: plan.equipped }]);
  assert.deepEqual(hero.inventory, before.inventory);
  assert.deepEqual(hero.cards, before.cards);
});

test('confirmation checks the current mode, stale preview, and a newly equipped shared item', () => {
  const { hero, api, taken, ready, writes } = fixture();
  const plan = planBuild(hero, api);
  assert.throws(() => confirmPlan(api, hero.id, plan, () => { throw Error('戰鬥中'); }), /戰鬥中/);
  taken.add('u2');
  assert.equal(planBuild(hero, api).equipped.weapon, 'u8');
  assert.throws(() => confirmPlan(api, hero.id, plan, ready));
  taken.clear();
  hero.inventory[1].refine = 2;
  assert.throws(() => confirmPlan(api, hero.id, plan, ready), /變動/);
  assert.equal(writes.length, 0);
});

test('named loadouts save independent snapshots and restore equipment, stats and skills in one write', () => {
  const { hero, change, writes } = fixture();
  const before = structuredClone(hero);
  change('save');
  hero.talents.ice = 1;
  hero.stats.int = 1;
  hero.stats.agi = 10;
  hero.equipped.weapon = 'u2';
  change('save', 3, '火系');
  change('rename', 3, '  火焰爆發  ');
  assert.equal(hero.buildSlots[3].name, '火焰爆發');
  assert.equal(hero.buildSlots[0].name, '冰霜');
  assert.deepEqual(Object.keys(writes[0]), ['buildSlots']);
  change('apply');
  assert.equal(writes.length, 4);
  assert.deepEqual(writes[3], { equipped: before.equipped, stats: before.stats, talents: before.talents });
  for (const k of Object.keys(before)) assert.deepEqual(hero[k], before[k]);
  change('apply', 3);
  assert.equal(hero.stats.agi, 10);
  assert.equal(hero.talents.ice, 1);
  change('delete', 3);
  assert.equal(hero.buildSlots[3], null);
  assert.equal(hero.buildSlots[0].name, '冰霜');
  assert.deepEqual(hero.gearSets, before.gearSets);
});

test('no partial write on missing, duplicated, foreign, unidentified or conflicting gear', () => {
  for (const damage of [
    f => { f.hero.inventory.shift(); },
    f => { f.hero.inventory.push({ ...f.hero.inventory[0] }); },
    f => { f.hero.inventory[0].owner = 'other'; },
    f => { f.taken.add('u1'); },
    f => { f.hero.buildSlots[0].equipped.weapon = 'u7'; },
    f => { f.hero.buildSlots[0].equipped.weapon = 'u4'; },
    f => { f.hero.buildSlots[0].equipped.shield = 'u1'; },
    f => { f.hero.buildSlots[0].equipped = {}; },
    f => { f.hero.buildSlots[0].equipped.unknown = 'u6'; },
  ]) {
    const f = fixture();
    f.change('save');
    damage(f);
    const before = structuredClone(f.hero);
    assert.throws(() => f.change('apply'));
    assert.deepEqual(f.hero, before);
    assert.equal(f.writes.length, 1);
  }
});

test('reject invalid or overspent stat/talent ranks, unmet prerequisites, and incompatible jobs or branches', () => {
  const { hero, change, api, writes } = fixture();
  change('save');
  const saved = hero.buildSlots[0];
  for (const patch of [
    ...[0, 2.5, '12', 99, 100].map(int => ({ stats: { ...baseStats(), int } })),
    { stats: {} }, { stats: { ...baseStats(), exp: 999 } },
    { talents: { ice: 0 } }, { talents: { ice: 4 } }, { talents: { fire: 2.2 } },
    { talents: { ice: 3, fire: 3 } }, { talents: { storm: 1 } }, { talents: { fake: 1 } },
    { spec: 1 }, { secondarySpec: 2 }, { job: 'archer' }, { path: 'strike' },
  ]) assert.throws(() => resolveBuild(hero, { ...saved, ...patch }, api));
  assert.equal(writes.length, 1);
});

test('third-job skills change only on an eligible character and never erase later ascension', () => {
  const { hero, change, writes } = fixture();
  Object.assign(hero, { job: 'wizard', advancedJob: 'high_wizard', level: 65 });
  change('save');
  hero.third = { from: 'high_wizard', path: 'strike' };
  change('save', 1, '星隕');
  hero.third.path = 'ward';
  change('apply');
  assert.equal(hero.third.path, 'ward');
  change('apply', 1);
  assert.equal(hero.third.path, 'strike');
  hero.buildSlots[1].path = 'invalid';
  assert.throws(() => change('apply', 1));
  assert.equal(writes.length, 4);
});

test('guard loadout writes, invalid names, indices, stale views and storage failures', () => {
  const { hero, api, change, writes, ready } = fixture();
  assert.throws(() => change('save', 0, '  '));
  assert.throws(() => change('save', 0, '名'.repeat(21)));
  assert.throws(() => change('save', -1));
  assert.throws(() => change('save', 4));
  const expected = JSON.stringify(hero);
  assert.throws(() => changeBuild(api, hero.id, expected, () => { throw Error('單機'); }, 0, 'save', '火'), /單機/);
  assert.equal(writes.length, 0);
  change('save');
  assert.throws(() => changeBuild(api, hero.id, expected, ready, 0, 'delete'), /變動/);
  const before = structuredClone(hero);
  api.saveBuild = () => { throw Error('quota'); };
  assert.throws(() => change('apply'), /quota/);
  assert.deepEqual(hero, before);
});
