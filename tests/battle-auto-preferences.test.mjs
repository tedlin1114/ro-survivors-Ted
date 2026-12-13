import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  restoreBattleAutoChoices,
  setBattleAutoChoice,
} from '../ro-survivors-frontend-2026-12-02/standalone-battle-controls.js';

test('automatic choices carry across runs and explicit off overrides a resumed run', () => {
  const values = new Map();
  const storage = {
    getItem: key => values.get(key),
    setItem: (key, value) => values.set(key, value),
  };
  const firstRun = {};
  for (const key of ['autoPick', 'autoChest', 'autoDeity']) {
    setBattleAutoChoice(firstRun, key, true, storage);
  }

  const nextRun = {};
  restoreBattleAutoChoices(nextRun, storage);
  assert.deepEqual(nextRun, { autoPick: true, autoChest: true, autoDeity: true });

  setBattleAutoChoice(nextRun, 'autoDeity', false, storage);
  const resumedRun = { ...firstRun };
  restoreBattleAutoChoices(resumedRun, storage);
  assert.deepEqual(resumedRun, { autoPick: true, autoChest: true, autoDeity: false });
});

test('automatic choices still work when browser storage is unavailable', () => {
  const blockedStorage = {
    getItem() { throw new Error('Storage blocked'); },
    setItem() { throw new Error('Storage blocked'); },
  };
  const game = {};
  setBattleAutoChoice(game, 'autoDeity', true, blockedStorage);
  restoreBattleAutoChoices(game, blockedStorage);
  assert.equal(game.autoDeity, true);
});
