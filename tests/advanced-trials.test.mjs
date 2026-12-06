import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTER_TRIALS, SPECIAL_TRIALS, trialAvailable, settleAdvancedTrial, trialObjective } from '../ro-survivors-frontend-2026-12-02/custom/advanced-trials.mjs';
import { claimLocalRewards } from '../ro-survivors-frontend-2026-12-02/custom/local-test-events.mjs';

test('special trials unlock the chapter and each cycle requires its own clears', () => {
  const account = { trialTower: { best: 4 }, kafra: 0, materials: {} };
  const [first, second, final] = CHAPTER_TRIALS;
  assert.equal(trialAvailable(account, SPECIAL_TRIALS[0], 1), false);
  account.trialTower.best = 5;
  assert.equal(settleAdvancedTrial(account, first, 1), null);
  settleAdvancedTrial(account, SPECIAL_TRIALS[0], 1);
  assert.equal(settleAdvancedTrial(account, second, 1), null);
  const reward = settleAdvancedTrial(account, first, 1);
  assert.ok(settleAdvancedTrial(account, first, 1).kafra < reward.kafra);
  assert.equal(trialAvailable(account, second, 2), false);
  settleAdvancedTrial(account, second, 1);
  assert.equal(trialAvailable(account, final, 1), true);
});

test('sweep and defense reject success after time runs out or the ward breaks', () => {
  const [sweep, hold] = SPECIAL_TRIALS;
  assert.equal(trialObjective(sweep, 91, 45, false), 'lost');
  assert.equal(trialObjective(sweep, 89, 45, false), 'won');
  assert.equal(trialObjective(hold, 64, 0, false, 99), 'active');
  assert.equal(trialObjective(hold, 65, 0, false, 0), 'lost');
  assert.equal(trialObjective(hold, 65, 0, false, 1), 'won');
});

test('broadcast and targeted grants credit real festival orbs, kafra, and dust once', () => {
  const account = { kafra: 0, materials: {}, cards: {} };
  const award = { title: '測試補給', kafra: 80, dust: 10, festivalBall: 2, whiteLadyBall: 1, snakeLordBall: 3 };
  const data = { rewards: [
    { id: 'test', audience: 'all', ...award },
    { id: 'other', audience: 'elsewhere', ...award },
    { id: 'target', audience: 'here', ...award },
  ] };
  assert.equal(claimLocalRewards(account, data, 'here').length, 2);
  assert.equal(claimLocalRewards(account, data, 'here').length, 0);
  assert.equal(account.kafra, 160);
  assert.equal(account.cardDust, 20);
  assert.deepEqual(account.festival.balls, [4, 2, 6]);
});
