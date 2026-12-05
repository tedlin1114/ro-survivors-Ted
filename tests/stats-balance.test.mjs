import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STAT_KEYS,
  baseStats,
  totalStatPoints,
  remainingStatPoints,
  presetsForJob,
  allocateRecommendedStats,
  applySoloBalance,
  SOLO_BALANCE,
} from '../ro-survivors-frontend-2026-12-02/custom/stats-balance-core.mjs';

test('every base and promoted job resolves tailored stat presets and spends points legally', () => {
  const jobs = [
    'swordsman', 'knight', 'crusader', 'mage', 'wizard', 'sage',
    'archer', 'hunter', 'bard', 'acolyte', 'priest', 'monk',
    'thief', 'assassin', 'rogue', 'merchant', 'blacksmith', 'alchemist',
    'taekwon', 'star_gladiator', 'soul_linker', 'ninja', 'gunslinger',
  ];
  for (const job of jobs) {
    const presets = presetsForJob(job);
    assert.ok(presets.length >= 1, `Missing preset for ${job}`);
    for (const lv of [1, 15, 50, 99]) {
      const res = allocateRecommendedStats(lv, baseStats(), presets[0], 'reset');
      assert.equal(remainingStatPoints(lv, res.stats), res.remaining);
      assert.ok(res.remaining >= 0, `${job} lv ${lv} overspent!`);
      assert.ok(res.spent > 0, `${job} lv ${lv} spent nothing`);
      for (const k of STAT_KEYS) {
        assert.ok(res.stats[k] >= 1 && res.stats[k] <= 99);
      }
    }
  }
  // Primary stat focus sanity checks
  const sw = allocateRecommendedStats(20, baseStats(), presetsForJob('swordsman')[0], 'reset').stats;
  assert.ok(sw.str > sw.int && sw.agi > sw.int);
  const mg = allocateRecommendedStats(20, baseStats(), presetsForJob('mage')[0], 'reset').stats;
  assert.ok(mg.int > mg.str && mg.dex > mg.str);
  const ar = allocateRecommendedStats(20, baseStats(), presetsForJob('archer')[0], 'reset').stats;
  assert.ok(ar.dex > ar.int && ar.agi > ar.int);
  const gun = allocateRecommendedStats(20, baseStats(), presetsForJob('gunslinger')[0], 'reset').stats;
  assert.ok(gun.dex > gun.str);
});

test('remaining-only mode preserves manual allocations without lowering any stat', () => {
  const manual = { str: 1, agi: 1, vit: 1, int: 15, dex: 1, luk: 1 };
  const preset = presetsForJob('swordsman')[0];
  const res = allocateRecommendedStats(15, manual, preset, 'remaining');
  assert.equal(res.stats.int, 15);
  assert.ok(res.stats.str > 1);
  assert.equal(remainingStatPoints(15, res.stats), res.remaining);
  assert.ok(res.remaining < totalStatPoints(15));
});

test('solo balance pass meaningfully boosts player attack, boss damage, haste, crit, and survival', () => {
  const stats = {
    damageMult: 1, haste: 0, areaMult: 1, reachMult: 1,
    critChance: 0.03, critMult: 1.6, bossEliteMult: 1,
    maxHp: 80, maxHpPct: 0, damageReduction: 0, lifesteal: 0,
    regen: 0, expMult: 1, pickupRadius: 130,
  };
  applySoloBalance(stats);
  assert.ok(Math.abs(stats.damageMult - (1 + SOLO_BALANCE.damageMultAdd)) < 1e-6);
  assert.ok(stats.haste >= 0.30);
  assert.ok(stats.areaMult >= 1.20);
  assert.ok(stats.reachMult >= 1.20);
  assert.ok(stats.critChance >= 0.15);
  assert.ok(stats.bossEliteMult >= 1.80);
  assert.ok(stats.maxHp >= 120);
  assert.ok(stats.maxHpPct >= 0.50);
  assert.ok(stats.damageReduction >= 0.15);
  assert.ok(stats.lifesteal >= 0.03);
  assert.ok(stats.regen >= 3);
  assert.ok(stats.expMult >= 1.7);
});
