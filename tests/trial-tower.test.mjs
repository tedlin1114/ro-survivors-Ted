import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRIAL_FLOORS, completeFloor, floorCleared, validateTrialProgress } from '../ro-survivors-frontend-2026-12-02/custom/trial-tower.mjs';

const snapshot = {
  v: 1, time: 42, hp: 40, player: { x: 10, y: 20 }, charExp: {},
  weapons: [{ id: 'firebolt' }], runItems: [], passives: [], passiveRank: [],
  slots: ['firebolt'], runLoot: [], runCards: [], pickups: [{ kind: 'chest' }], nextBoss: 1,
};

test('tower commits rewards and checkpoints together and rejects stale settlements', () => {
  const attempt = { floor: 1, runId: 'run', characterId: 'mage', snapshot: null };
  let account = { trialTower: { best: 0, checkpoint: attempt }, kafra: 0, materials: {} };
  for (let floor = 1; floor <= TRIAL_FLOORS.length; floor++) {
    const current = account.trialTower.checkpoint;
    assert.equal(current.floor, floor);
    assert.equal(completeFloor(account, { ...current, runId: 'wrong' }, snapshot), null);
    assert.equal(completeFloor(account, current, snapshot).finish, floor === TRIAL_FLOORS.length);
    const saved = JSON.stringify(account);
    assert.equal(completeFloor(account, current, snapshot), null);
    assert.equal(JSON.stringify(account), saved);
    account = JSON.parse(saved);
    assert.equal(validateTrialProgress(account.trialTower), true);
    if (account.trialTower.checkpoint) {
      assert.deepEqual(account.trialTower.checkpoint.snapshot.weapons, snapshot.weapons);
      assert.deepEqual(account.trialTower.checkpoint.snapshot.pickups, []);
    }
  }
  assert.equal(account.trialTower.best, 5);
  assert.equal(account.trialTower.checkpoint, null);
  assert.equal(account.kafra, 675);
  account.trialTower.checkpoint = attempt;
  assert.equal(completeFloor(account, attempt, snapshot).reward.kafra, 15);
});

test('floor objectives only clear when their own condition is met', () => {
  assert.equal(floorCleared(TRIAL_FLOORS[0], 100, 23, true), false);
  assert.equal(floorCleared(TRIAL_FLOORS[0], 1, 24, false), true);
  assert.equal(floorCleared(TRIAL_FLOORS[1], 54, 999, true), false);
  assert.equal(floorCleared(TRIAL_FLOORS[1], 55, 0, false), true);
  assert.equal(floorCleared(TRIAL_FLOORS[4], 999, 999, false), false);
  assert.equal(floorCleared(TRIAL_FLOORS[4], 15, 0, true), true);
});
