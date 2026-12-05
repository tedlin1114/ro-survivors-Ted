import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NG_CYCLES,
  MAX_NG_CYCLE,
  evaluateSets,
  applySetBonuses,
  ngState,
  setNgCycle,
  unlockAllNg,
  ngAdjustQuality,
  grantNgRunRewards,
} from '../ro-survivors-frontend-2026-12-02/custom/sets-ng-core.mjs';
import { MATERIALS } from '../ro-survivors-frontend-2026-12-02/custom/progression-core.mjs';
import { validateBackup } from '../ro-survivors-frontend-2026-12-02/custom/quality-of-life-core.mjs';

test('item sets activate 2/3/4pc bonuses without double-counting identical item IDs', () => {
  const dupRings = [{ itemId: 2604, stars: 0 }, { itemId: 2604, stars: 0 }];
  const evDup = evaluateSets(dupRings);
  assert.equal(evDup.sets.find(s => s.id === 'prontera_knight').count, 1);
  assert.equal(evDup.gearScoreBonus, 0);

  const knight3 = [
    { itemId: 2329, stars: 3 },
    { itemId: 2406, stars: 3 },
    { itemId: 2505, stars: 2 },
  ];
  const ev = evaluateSets(knight3);
  const knight = ev.sets.find(s => s.id === 'prontera_knight');
  assert.equal(knight.count, 3);
  assert.equal(knight.activeTiers.length, 2);
  // Ensure no accidental cross-set overlap
  assert.equal(ev.sets.filter(s => s.activeTiers.length > 0).length, 1);
  assert.equal(ev.starResonance.totalStars, 8);
  assert.equal(ev.starResonance.active.need, 8);

  const stats = {
    damageMult: 1, haste: 0, speedMult: 1, areaMult: 1, extraProjectiles: 0,
    damageReduction: 0, maxHpPct: 0, lifesteal: 0, discovery: 0, pickupRadius: 130,
    critChance: 0.03, critMult: 1.6, doubleChance: 0, flee: 0, expMult: 1, bossEliteMult: 1,
  };
  applySetBonuses(stats, ev);
  // 0.18 (knight 2pc) + 0.18 (star 8★) = +0.36 damageMult
  assert.ok(Math.abs(stats.damageMult - 1.36) < 1e-6);
  assert.ok(Math.abs(stats.damageReduction - 0.10) < 1e-6);
  assert.ok(Math.abs(stats.lifesteal - 0.03) < 1e-6);
  assert.ok(Math.abs(stats.discovery - 0.15) < 1e-6);
  assert.ok(ev.gearScoreBonus > 100);
});

test('NG+ cycle selection enforces unlocks and quality floor/upgrade rules', () => {
  const account = { kafra: 0, materials: {}, cards: {} };
  assert.equal(ngState(account).selected, 1);
  assert.throws(() => setNgCycle(account, 2), /尚未解鎖/);

  unlockAllNg(account);
  assert.equal(ngState(account).unlocked, MAX_NG_CYCLE);
  const c5 = setNgCycle(account, 5);
  assert.equal(c5.cycle, 5);
  assert.equal(ngState(account).selected, 5);

  // Cycle 5 guarantees at least Epic (3) and upgrades to Legend (4) on low roll
  assert.equal(ngAdjustQuality(0, 5, () => 0.99), 3);
  assert.equal(ngAdjustQuality(0, 5, () => 0.10), 4);
  // Cycle 1 preserves original quality
  assert.equal(ngAdjustQuality(0, 1, () => 0.0), 0);
});

test('NG+ victories unlock next cycle and award cycle bonus materials/dust/kafra', () => {
  const account = { kafra: 100, cardDust: 0, materials: {} };

  // Loss gives nothing
  const loss = grantNgRunRewards(account, 1, 1, false);
  assert.equal(loss.awarded, false);
  assert.equal(loss.unlockedNext, null);

  // 1st Tier-1 win on Cycle 1: does not yet unlock Cycle 2
  const w1 = grantNgRunRewards(account, 1, 1, true);
  assert.equal(w1.unlockedNext, null);
  assert.equal(account.ngUnlocked, 1);

  // 2nd Tier-1 win on Cycle 1: unlocks Cycle 2!
  const w2 = grantNgRunRewards(account, 1, 1, true);
  assert.equal(w2.unlockedNext?.cycle, 2);
  assert.equal(account.ngUnlocked, 2);

  // Tier-2 win on Cycle 2: immediately unlocks Cycle 3 AND grants Cycle 2 bonus rewards!
  const w3 = grantNgRunRewards(account, 2, 2, true);
  assert.equal(w3.unlockedNext?.cycle, 3);
  assert.equal(w3.awarded, true);
  assert.equal(account.kafra, 100 + NG_CYCLES[1].rewards.kafra);
  assert.equal(account.cardDust, NG_CYCLES[1].rewards.cardDust);
  assert.equal(account.materials[MATERIALS.oridecon], NG_CYCLES[1].rewards.oridecon);
  assert.equal(account.materials[MATERIALS.elunium], NG_CYCLES[1].rewards.elunium);
});

test('backup validation accepts NG+ save fields and rejects out-of-range cycles', () => {
  const base = {
    format: 'ro-survivors-ted-backup',
    version: 1,
    entries: {
      'ro-survivors.characters.v1': JSON.stringify([{ id: 'c1', name: 'A', job: 'swordsman', look: {}, stats: {}, record: {}, level: 1, equipped: {} }]),
      'ro-survivors.account.v1': JSON.stringify({
        inventory: [], cards: {}, materials: {}, unlocks: [], kafra: 100,
        ngCycle: 3, ngUnlocked: 4, ngWins: { 1: 2, 2: 1, 3: 1 },
      }),
    },
  };
  assert.doesNotThrow(() => validateBackup(JSON.stringify(base)));

  const bad = structuredClone(base);
  bad.entries['ro-survivors.account.v1'] = JSON.stringify({
    inventory: [], cards: {}, materials: {}, unlocks: [], kafra: 100, ngCycle: 9,
  });
  assert.throws(() => validateBackup(JSON.stringify(bad)));
});
