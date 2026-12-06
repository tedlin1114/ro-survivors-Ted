import { MATERIALS } from './progression-core.mjs';

export const SPECIAL_TRIALS = [
  { id: 'sweep', title: '限時殲滅', objective: '90 秒內擊倒 45 隻怪物', stage: 'prontera', kills: 45, limit: 90, density: 3, hp: .75, damage: .85, reward: 100 },
  { id: 'hold', title: '據點防守', objective: '守護結界 65 秒，怪物靠近會消耗耐久', stage: 'prontera', seconds: 65, defend: true, hazard: true, density: 2, hp: .85, damage: .9, reward: 120 },
];
export const CHAPTER_TRIALS = [
  { id: 'outpost', title: '失落信標・地下前線', objective: '擊倒 36 隻怪物，打通信標入口', stage: 'sewer', kills: 36, density: 1.6, hp: .8, damage: .8, reward: 140 },
  { id: 'deck', title: '失落信標・沉船甲板', objective: '閃避落星並撐過 65 秒', stage: 'sunken', seconds: 65, hazard: true, density: 1.5, hp: .85, damage: .85, reward: 170 },
  { id: 'signal', title: '失落信標・深海決戰', objective: '擊倒信標守護者', stage: 'byalan', boss: 'mvp', hazard: true, density: 1.35, hp: .9, damage: .9, reward: 240 },
];

export function trialAvailable(account, spec, cycle) {
  if ((account.trialTower?.best ?? 0) < 5) return false;
  const index = CHAPTER_TRIALS.indexOf(spec);
  if (index < 0) return SPECIAL_TRIALS.includes(spec);
  const wins = account.advancedTrials ?? {};
  return index === 0 ? SPECIAL_TRIALS.some(trial => wins[trial.id] === true) :
    wins[`${CHAPTER_TRIALS[index - 1].id}:${cycle}`] === true;
}

export function settleAdvancedTrial(account, spec, cycle) {
  if (!trialAvailable(account, spec, cycle)) return null;
  const key = CHAPTER_TRIALS.includes(spec) ? `${spec.id}:${cycle}` : spec.id;
  const wins = account.advancedTrials ?? {};
  const first = wins[key] !== true;
  const kafra = Math.floor(spec.reward * (first ? 1 : .3) * (1 + (cycle - 1) * .25));
  const dust = Math.ceil(kafra / 5);
  account.kafra += kafra;
  account.cardDust = (account.cardDust ?? 0) + dust;
  account.materials[MATERIALS.elunium] = (account.materials[MATERIALS.elunium] ?? 0) + (first ? 2 : 1);
  account.advancedTrials = { ...wins, [key]: true };
  return { kafra, dust };
}

export function trialObjective(spec, elapsed, kills, bossDefeated, wardHp = 100) {
  if (wardHp <= 0 || elapsed > (spec.limit ?? Infinity)) return 'lost';
  if (spec.kills && kills >= spec.kills) return 'won';
  if (spec.seconds && elapsed >= spec.seconds) return 'won';
  if (spec.boss && bossDefeated) return 'won';
  return 'active';
}
