import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SEED_MODIFIERS,
  SEED_STAGES,
  SEED_STORAGE_KEY,
  compareSeedEntries,
  decodeChallengeCode,
  encodeChallengeCode,
  formatSeedDuration,
  generateDailySeedChallenge,
  recordLocalSeedRun,
  scoreSeedRun,
  utc8DateKey,
} from '../ro-survivors-frontend-2026-12-02/custom/seed-challenge-core.mjs';
import { isSaveKey } from '../ro-survivors-frontend-2026-12-02/custom/quality-of-life-core.mjs';

test('daily seed generator is 100% deterministic per UTC+8 date and varied across days', () => {
  const a = generateDailySeedChallenge('2026-12-17');
  const b = generateDailySeedChallenge('2026-12-17');
  assert.deepEqual(a, b);
  assert.equal(a.mode, 'daily');
  assert.equal(a.dateKey, '2026-12-17');
  assert.equal(a.modifierIds.length, 2);
  assert.notEqual(a.modifierIds[0], a.modifierIds[1]);
  assert.ok(a.effects.scoreMult > 1.2);

  // Verify 14 consecutive dates produce diverse stages and distinct seeds
  const stages = new Set();
  const seeds = new Set();
  for (let day = 1; day <= 14; day++) {
    const ch = generateDailySeedChallenge(`2026-12-${String(day).padStart(2, '0')}`);
    stages.add(ch.stageId);
    seeds.add(ch.seed);
  }
  assert.ok(stages.size >= 4, `expected stage diversity, got ${stages.size}`);
  assert.equal(seeds.size, 14);

  // UTC+8 rollover check (2026-12-17T16:30:00Z == 2026-12-18 00:30 UTC+8)
  assert.equal(utc8DateKey(new Date('2026-12-17T15:30:00Z')), '2026-12-17');
  assert.equal(utc8DateKey(new Date('2026-12-17T16:30:00Z')), '2026-12-18');
});

test('challenge code encode/decode roundtrips losslessly and rejects malformed inputs safely', () => {
  for (const stage of SEED_STAGES.slice(0, 4)) {
    const code = encodeChallengeCode({
      stageId: stage.id,
      seed: 987654321,
      modifierIds: ['iron_horde', 'glass_cannon', 'chaos_surge'],
      difficultyId: 'hard',
    });
    const decoded = decodeChallengeCode(`  ${code.toLowerCase()}  `);
    assert.equal(decoded.ok, true);
    assert.equal(decoded.challenge.stageId, stage.id);
    assert.equal(decoded.challenge.seed, 987654321);
    assert.deepEqual(decoded.challenge.modifierIds, ['iron_horde', 'glass_cannon', 'chaos_surge']);
    assert.equal(decoded.challenge.difficultyId, 'hard');
    assert.equal(decoded.challenge.code, code);
  }

  // Malformed / invalid version / unknown stage / too many modifiers
  for (const bad of ['', 'HELLO', 'ROS2-PYR-1234-03-N1', 'ROS1-ZZZ-1234-03-N1', 'ROS1-PYR-0-03-N1', 'ROS1-PYR-1234-FF-N1', 'ROS1-PYR-1234-03-X9']) {
    const res = decodeChallengeCode(bad);
    assert.equal(res.ok, false, `expected failure for ${bad}`);
    assert.ok(typeof res.error === 'string' && res.error.length > 0);
  }
});

test('seed scoring rewards clears, faster times, and higher modifiers while excluding cheated runs', () => {
  const daily = generateDailySeedChallenge('2026-12-17');
  const loss = scoreSeedRun({ challenge: daily, cleared: false, clearSec: 400, kills: 500, bossesKilled: 1 });
  const slowWin = scoreSeedRun({ challenge: daily, cleared: true, clearSec: 650, kills: 500, bossesKilled: 3 });
  const fastWin = scoreSeedRun({ challenge: daily, cleared: true, clearSec: 420, kills: 500, bossesKilled: 3 });
  const cheated = scoreSeedRun({ challenge: daily, cleared: true, clearSec: 300, kills: 900, bossesKilled: 3, cheated: true });

  assert.ok(slowWin.score > loss.score);
  assert.ok(fastWin.score > slowWin.score);
  assert.equal(fastWin.eligibleForLeaderboard, true);
  assert.equal(cheated.eligibleForLeaderboard, false);
  assert.ok(compareSeedEntries(fastWin, slowWin) < 0);

  // Local store keeps only best non-cheated daily score
  let s = recordLocalSeedRun(null, slowWin);
  assert.equal(s.isNewBest, true);
  s = recordLocalSeedRun(s.store, fastWin);
  assert.equal(s.isNewBest, true);
  assert.equal(s.store.dailyBest['2026-12-17'].score, fastWin.score);
  s = recordLocalSeedRun(s.store, loss);
  assert.equal(s.isNewBest, false);
  assert.equal(s.store.dailyBest['2026-12-17'].score, fastWin.score);
  s = recordLocalSeedRun(s.store, cheated);
  assert.equal(s.isNewBest, false);
  assert.equal(s.store.dailyBest['2026-12-17'].score, fastWin.score);

  assert.equal(isSaveKey(SEED_STORAGE_KEY), true);
  assert.equal(formatSeedDuration(425), '7:05');
  assert.equal(SEED_MODIFIERS.length, 8);
});
