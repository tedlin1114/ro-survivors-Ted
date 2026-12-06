import { MATERIALS } from './progression-core.mjs';

export const TRIAL_FLOORS = [
  { title: '前哨清剿', objective: '擊倒 24 隻怪物', kills: 24, density: 1.2, hp: 0.8, damage: 0.8 },
  { title: '群潮走廊', objective: '在怪潮中存活 55 秒', seconds: 55, density: 2.2, hp: 0.85, damage: 0.9 },
  { title: '守衛之間', objective: '擊倒試煉守衛', boss: 'mini', density: 1.15, hp: 1, damage: 1 },
  { title: '墜星迴廊', objective: '閃避落星並存活 50 秒', seconds: 50, hazard: true, density: 1.35, hp: 1.15, damage: 1.05 },
  { title: '塔頂決戰', objective: '擊倒塔頂首領', boss: 'mvp', hazard: true, density: 1.3, hp: 1.25, damage: 1.12 },
];

export function trialProgress(account) {
  return account.trialTower ?? { best: 0, checkpoint: null };
}

export function validateTrialProgress(progress) {
  if (progress === undefined) return true;
  if (!progress || !Number.isInteger(progress.best) || progress.best < 0 || progress.best > TRIAL_FLOORS.length) return false;
  const c = progress.checkpoint;
  if (c === null) return true;
  if (!c || typeof c.characterId !== 'string' || typeof c.runId !== 'string' ||
      !Number.isInteger(c.floor) || c.floor < 1 || c.floor > TRIAL_FLOORS.length) return false;
  if (c.floor === 1) return c.snapshot === null;
  const s = c.snapshot;
  return s?.v === 1 && Number.isFinite(s.time) && Number.isFinite(s.hp) &&
    Array.isArray(s.weapons) && Array.isArray(s.runItems) && Array.isArray(s.passives) &&
    Array.isArray(s.passiveRank) && Array.isArray(s.slots) && Array.isArray(s.runLoot) &&
    Array.isArray(s.runCards) && !!s.player && !!s.charExp;
}

// Store the reward and checkpoint in one account write. A stale completion cannot grant either twice.
export function completeFloor(account, attempt, snapshot) {
  const progress = trialProgress(account);
  const current = progress.checkpoint;
  if (!current || current.characterId !== attempt.characterId ||
      current.runId !== attempt.runId || current.floor !== attempt.floor) return null;
  const first = attempt.floor > progress.best;
  const finish = attempt.floor === TRIAL_FLOORS.length;
  const reward = { kafra: first ? 45 * attempt.floor : 15 * attempt.floor, dust: first ? 10 * attempt.floor : 3 * attempt.floor };
  const ore = attempt.floor >= 3 ? MATERIALS.oridecon : MATERIALS.phracon;
  account.materials[ore] = (account.materials[ore] ?? 0) + (first ? 2 : 1);
  account.kafra += reward.kafra;
  account.cardDust = (account.cardDust ?? 0) + reward.dust;
  account.trialTower = {
    best: Math.max(progress.best, attempt.floor),
    checkpoint: finish ? null : {
      ...current,
      floor: current.floor + 1,
      snapshot: {
        ...snapshot, pickups: [], bosses: [], nextBoss: 0, mvpUntil: -1,
        runLoot: [], runCards: [], runEggs: [], mobLoot: 0, mvpsKilled: [],
      },
    },
  };
  return { reward, finish };
}

export function floorCleared(floor, elapsed, kills, bossDefeated) {
  if (floor.boss) return bossDefeated;
  if (floor.kills) return kills >= floor.kills;
  return elapsed >= floor.seconds;
}
