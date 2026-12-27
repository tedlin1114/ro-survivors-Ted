import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  cleanBranchName,
  formatBranchOption,
  planSkillSwitch,
} from '../ro-survivors-frontend-2026-12-02/custom/skill-respec-core.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const FRONT = path.join(ROOT, 'ro-survivors-frontend-2026-12-02');

function makeMockWizardEnv({ specLimit = 1, mainBudget = 50, baseBudget = 50 } = {}) {
  const ROW_STEP = 5;
  const branches = {
    mage: [{ name: 'Fuego' }, { name: 'Hielo' }, { name: 'Arcano' }],
    wizard: [{ name: 'Fuego' }, { name: 'Hielo' }, { name: 'Tormenta' }],
  };
  const skillNames = {
    fire_bolt: '火箭術',
    cold_bolt: '冰箭術',
    lightning_bolt: '雷擊術',
    meteor_storm: '隕石術',
    fire_pillar: '火柱攻擊',
    frost_nova: '霜凍之術',
    storm_gust: '暴風雪',
    jupitel_thunder: '雷鳴術',
    lord_of_vermilion: '怒雷強擊',
  };

  function make2ndBranch(branch, sk1, sk2) {
    return [
      { id: `wizard.${branch}.s1`, job: 'wizard', branch, row: 0, col: 0, maxRank: 1, learn: sk1, name: skillNames[sk1] },
      { id: `wizard.${branch}.p0`, job: 'wizard', branch, row: 0, col: 2, maxRank: 5, name: `被動${branch}-0` },
      { id: `wizard.${branch}.s1a1`, job: 'wizard', branch, row: 1, col: 0, maxRank: 3, path: `${sk1}.a`, req: `wizard.${branch}.s1`, name: `${sk1}A1` },
      { id: `wizard.${branch}.s1b1`, job: 'wizard', branch, row: 1, col: 1, maxRank: 3, path: `${sk1}.b`, req: `wizard.${branch}.s1`, name: `${sk1}B1` },
      { id: `wizard.${branch}.p1`, job: 'wizard', branch, row: 1, col: 2, maxRank: 5, name: `被動${branch}-1` },
      { id: `wizard.${branch}.p2`, job: 'wizard', branch, row: 2, col: 2, maxRank: 5, name: `被動${branch}-2` },
      { id: `wizard.${branch}.s2`, job: 'wizard', branch, row: 3, col: 3, maxRank: 1, learn: sk2, name: skillNames[sk2] },
      { id: `wizard.${branch}.s2a1`, job: 'wizard', branch, row: 4, col: 3, maxRank: 3, path: `${sk2}.a`, req: `wizard.${branch}.s2`, name: `${sk2}A1` },
      { id: `wizard.${branch}.s2b1`, job: 'wizard', branch, row: 4, col: 4, maxRank: 3, path: `${sk2}.b`, req: `wizard.${branch}.s2`, name: `${sk2}B1` },
      { id: `wizard.${branch}.p3`, job: 'wizard', branch, row: 4, col: 2, maxRank: 5, name: `被動${branch}-3` },
      { id: `wizard.${branch}.p4`, job: 'wizard', branch, row: 5, col: 2, maxRank: 5, name: `被動${branch}-4` },
      { id: `wizard.${branch}.p5`, job: 'wizard', branch, row: 6, col: 2, maxRank: 5, name: `被動${branch}-5` },
      { id: `wizard.${branch}.p6`, job: 'wizard', branch, row: 7, col: 2, maxRank: 5, name: `被動${branch}-6` },
      { id: `wizard.${branch}.s1af`, job: 'wizard', branch, row: 9, col: 0, maxRank: 1, path: `${sk1}.a`, name: `${sk1}A終極` },
      { id: `wizard.${branch}.s1bf`, job: 'wizard', branch, row: 9, col: 1, maxRank: 1, path: `${sk1}.b`, name: `${sk1}B終極` },
      { id: `wizard.${branch}.adv`, job: 'wizard', branch, row: 0, col: 5, maxRank: 3, advanced: true, name: `進階專精${branch}` },
    ];
  }

  function make1stBranch(branch, sk) {
    return [
      { id: `mage.${branch}.s1`, job: 'mage', branch, row: 0, col: 0, maxRank: 1, learn: sk, name: skillNames[sk] },
      { id: `mage.${branch}.p0`, job: 'mage', branch, row: 0, col: 1, maxRank: 5, name: `法師${branch}-0` },
      { id: `mage.${branch}.p1`, job: 'mage', branch, row: 1, col: 1, maxRank: 5, name: `法師${branch}-1` },
      { id: `mage.${branch}.p2`, job: 'mage', branch, row: 2, col: 1, maxRank: 5, req: `mage.${branch}.p0`, name: `法師${branch}-2` },
      { id: `mage.${branch}.p3`, job: 'mage', branch, row: 3, col: 1, maxRank: 5, name: `法師${branch}-3` },
    ];
  }

  const allTalents = {
    mage: [
      ...make1stBranch(0, 'fire_bolt'),
      ...make1stBranch(1, 'cold_bolt'),
      ...make1stBranch(2, 'lightning_bolt'),
    ],
    wizard: [
      ...make2ndBranch(0, 'meteor_storm', 'fire_pillar'),
      ...make2ndBranch(1, 'frost_nova', 'storm_gust'),
      ...make2ndBranch(2, 'jupitel_thunder', 'lord_of_vermilion'),
    ],
  };
  const byId = new Map([...allTalents.mage, ...allTalents.wizard].map(t => [t.id, t]));
  const budgets = { mage: baseBudget, wizard: mainBudget };

  function canAdd(t, ranks, chosen) {
    if ((ranks[t.id] ?? 0) >= t.maxRank) return false;
    if (t.job === 'wizard' && !chosen.includes(t.branch)) return false;
    const spentJob = Object.entries(ranks).reduce((sum, [id, r]) => sum + (byId.get(id)?.job === t.job ? r : 0), 0);
    if (spentJob >= budgets[t.job]) return false;
    if (t.req && (ranks[t.req] ?? 0) < byId.get(t.req).maxRank) return false;
    if (t.path) {
      const prefix = t.path.slice(0, t.path.lastIndexOf('.'));
      for (const other of allTalents[t.job]) {
        if (other.branch === t.branch && other.path && other.path !== t.path &&
            other.path.slice(0, other.path.lastIndexOf('.')) === prefix && (ranks[other.id] ?? 0) > 0) {
          return false;
        }
      }
    }
    if (!t.advanced) {
      const below = allTalents[t.job]
        .filter(o => o.branch === t.branch && o.row < t.row && !o.advanced)
        .reduce((sum, o) => sum + (ranks[o.id] ?? 0), 0);
      if (below < t.row * ROW_STEP) return false;
    }
    return true;
  }

  return {
    jobLine: ['mage', 'wizard'],
    specLimit,
    branchesOf: j => branches[j] ?? [],
    talentsOf: (j, chosen = []) => (allTalents[j] ?? []).filter(t => !t.advanced || (specLimit === 2 && chosen.includes(t.branch))),
    talentById: id => byId.get(id) ?? null,
    budgetOf: j => budgets[j] ?? 0,
    skillName: id => skillNames[id] ?? id,
    canAdd,
    validate: (ranks, spec, sec) => {
      const chosen = spec == null ? [] : (sec != null && specLimit === 2 ? [spec, sec] : [spec]);
      const out = {};
      const entries = Object.entries(ranks).filter(([, r]) => r > 0)
        .sort(([a], [b]) => (byId.get(a).job === 'wizard') - (byId.get(b).job === 'wizard') || byId.get(a).row - byId.get(b).row);
      for (let changed = true; changed;) {
        changed = false;
        for (const [id, want] of entries) {
          const def = byId.get(id);
          while ((out[id] ?? 0) < want && canAdd(def, out, chosen)) {
            out[id] = (out[id] ?? 0) + 1;
            changed = true;
          }
        }
      }
      return out;
    },
  };
}

test('gear and loot acquisition strings contain no exclamation marks', () => {
  const main = fs.readFileSync(path.join(FRONT, 'build/main-B5fPZH1M.js'), 'utf8');
  const sl = fs.readFileSync(path.join(FRONT, 'build/soul_linker-JI7_ZzFw.js'), 'utf8');
  const exp = fs.readFileSync(path.join(FRONT, 'custom/experience.mjs'), 'utf8');

  assert.equal(main.includes('`¡${t}!`'), false, 'run item toast must not wrap in ¡...!');
  assert.equal(main.includes('`¡${jt(e.ref)}!`'), false, 'card pickup toast must not wrap in ¡...!');
  assert.equal(main.includes('this.events.onLoot(e.refine>0?`${t} +${e.refine}`:t,e.quality)'), true);
  assert.equal(main.includes('this.events.onLoot(jt(e.ref),Gn)'), true);

  for (const bad of [
    '"¡NUEVO!":"新！"',
    '"¡Objeto encontrado!":"找到物品！"',
    '"¡Has conseguido {what}!":"你獲得了 {what}！"',
    '"¡Has creado {what}!":"你製作了 {what}！"',
    '"¡Carta!":"卡片！"',
    '"¡Cosmético nuevo!":"新造型！"',
  ]) {
    assert.equal(sl.includes(bad), false, `zh-TW loot string must not keep exclamation mark: ${bad}`);
  }
  assert.equal(exp.includes('願望清單掉落！'), false, 'wishlist drop message must not contain ！');
});

test('wizard one-click switch from Fire to Lightning switches spec, active skills, and 1st job', () => {
  const env = makeMockWizardEnv({ specLimit: 1, mainBudget: 50, baseBudget: 50 });
  const hero = {
    id: 'w1',
    job: 'wizard',
    jobLevel: 50,
    spec: 0,
    talents: { 'wizard.0.s1': 1, 'wizard.0.p0': 5, 'mage.0.s1': 1 },
  };

  const plan = planSkillSwitch(hero, { primaryBranch: 2, pathVariant: 'a', syncBaseJob: true }, env);
  assert.equal(plan.spec, 2);
  assert.equal(plan.secondarySpec, undefined);
  assert.equal(plan.talents['wizard.2.s1'], 1, 'should learn Jupitel Thunder');
  assert.equal(plan.talents['wizard.2.s2'], 1, 'should learn Lord of Vermilion');
  assert.equal(plan.talents['wizard.2.s1a1'], 3, 'should take path A steps');
  assert.equal(plan.talents['wizard.2.s1b1'], undefined, 'must not mix mutually exclusive path B');
  assert.equal(plan.talents['wizard.0.s1'], undefined, 'old Fire talents must be cleared');
  assert.equal(plan.talents['mage.2.s1'], 1, 'synced 1st-job Mage should learn Lightning Bolt');
  assert.equal(plan.summary.afterSkills.includes('雷鳴術'), true);
  assert.equal(plan.summary.afterSkills.includes('怒雷強擊'), true);
  assert.ok(plan.summary.mainSpent > 0 && plan.summary.mainSpent <= 50);

  // Path B variant selects B path exclusively.
  const planB = planSkillSwitch(hero, { primaryBranch: 1, pathVariant: 'b', syncBaseJob: false }, env);
  assert.equal(planB.spec, 1);
  assert.equal(planB.talents['wizard.1.s1'], 1);
  assert.equal(planB.talents['wizard.1.s1b1'], 3);
  assert.equal(planB.talents['wizard.1.s1a1'], undefined);
  assert.equal(planB.talents['mage.0.s1'], 1, 'when syncBaseJob is false, keep 1st-job talents untouched');
});

test('advanced 2nd job supports dual-specialization one-click switching', () => {
  const env = makeMockWizardEnv({ specLimit: 2, mainBudget: 70, baseBudget: 50 });
  const hero = {
    id: 'hw1',
    job: 'wizard',
    advancedJob: 'high_wizard',
    jobLevel: 70,
    spec: 0,
    talents: { 'wizard.0.s1': 1 },
  };
  const plan = planSkillSwitch(hero, { primaryBranch: 2, secondaryBranch: 1, pathVariant: 'a', syncBaseJob: true }, env);
  assert.equal(plan.spec, 2);
  assert.equal(plan.secondarySpec, 1);
  assert.equal(plan.talents['wizard.2.s1'], 1);
  assert.equal(plan.talents['wizard.2.s2'], 1);
  assert.equal(plan.talents['wizard.2.adv'], 3, 'advanced mastery in primary branch should be allocated');
  assert.equal(plan.talents['wizard.1.s1'], 1, 'secondary branch active skill should be learned');
  assert.equal(plan.talents['wizard.1.adv'], 3, 'advanced mastery in secondary branch should be allocated');
  assert.ok(plan.summary.mainSpent <= 70 && plan.summary.mainSpent >= 55);
});

test('branch labels localize Spanish fallback names cleanly', () => {
  assert.equal(cleanBranchName('Tormenta', 2), '雷電系');
  assert.equal(cleanBranchName('Fuego', 0), '火系');
  const label = formatBranchOption(
    { name: 'Tormenta' },
    2,
    [{ branch: 2, learn: 'jupitel_thunder', name: 'JT' }, { branch: 2, learn: 'lord_of_vermilion', name: 'LoV' }],
    id => ({ jupitel_thunder: '雷鳴術', lord_of_vermilion: '怒雷強擊' }[id])
  );
  assert.equal(label, '雷電系（雷鳴術・怒雷強擊）');
});

test('skill respec adapter and UI hooks are wired in main bundle and quality-of-life', () => {
  const main = fs.readFileSync(path.join(FRONT, 'build/main-B5fPZH1M.js'), 'utf8');
  const qol = fs.readFileSync(path.join(FRONT, 'custom/quality-of-life.mjs'), 'utf8');
  assert.equal(main.includes('talentContext:(hero)=>{'), true);
  assert.equal(main.includes('applySkillSwitch:(id,patch)=>{'), true);
  assert.equal(qol.includes('mountSkillRespec(api,id,modal,message,sync)'), true);
});
