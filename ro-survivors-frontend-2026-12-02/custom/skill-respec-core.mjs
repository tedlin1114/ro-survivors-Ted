// Pure logic for One-Click Skill Build / Element Switcher across all jobs.

const BRANCH_ZH_FALLBACK = {
  Fuego: '火系',
  Hielo: '冰系',
  Tormenta: '雷電系',
  Arcano: '奧術／雷系',
};

export function cleanBranchName(rawName, index) {
  const name = typeof rawName === 'string' ? rawName.trim() : '';
  if (!name) return `分支 ${index + 1}`;
  if (Object.hasOwn(BRANCH_ZH_FALLBACK, name)) return BRANCH_ZH_FALLBACK[name];
  return name;
}

export function branchSkillsSummary(talents, branch, skillName = id => id) {
  const seen = new Set();
  const names = [];
  for (const t of talents) {
    if (t.branch !== branch || !t.learn || seen.has(t.learn)) continue;
    seen.add(t.learn);
    names.push(skillName(t.learn) || t.name);
  }
  return names;
}

export function formatBranchOption(branchDef, branchIndex, talents, skillName = id => id) {
  const base = cleanBranchName(branchDef?.name, branchIndex);
  const skills = branchSkillsSummary(talents, branchIndex, skillName);
  return skills.length ? `${base}（${skills.join('・')}）` : base;
}

export function defaultBaseBranch(secondJob, secondBranch, baseBranches) {
  const count = Array.isArray(baseBranches) ? baseBranches.length : 0;
  if (!count) return 0;
  return Math.max(0, Math.min(count - 1, Number(secondBranch) || 0));
}

function chosenPathsForBranch(talents, branch, pathVariant) {
  const groups = new Map();
  for (const t of talents) {
    if (t.branch !== branch || !t.path) continue;
    const dot = t.path.lastIndexOf('.');
    const prefix = dot > 0 ? t.path.slice(0, dot) : t.path;
    if (!groups.has(prefix)) groups.set(prefix, new Set());
    groups.get(prefix).add(t.path);
  }
  const allowed = new Set();
  for (const set of groups.values()) {
    const sorted = [...set].sort();
    const pick = pathVariant === 'b' && sorted.length > 1 ? sorted[1] : sorted[0];
    allowed.add(pick);
  }
  return allowed;
}

function collectPrereqs(talents, byId, seeds) {
  const prereqs = new Set();
  const queue = [...seeds];
  while (queue.length) {
    const cur = queue.pop();
    for (const reqId of [cur.req, cur.req2]) {
      if (!reqId || prereqs.has(reqId)) continue;
      const dep = byId.get(reqId);
      if (dep) {
        prereqs.add(reqId);
        queue.push(dep);
      }
    }
  }
  return prereqs;
}

export function allocateBranchTalents({
  talents,
  budget,
  branch,
  pathVariant = 'a',
  canAdd,
  ranks,
}) {
  if (!Number.isFinite(budget) || budget <= 0) return 0;
  const branchTalents = talents.filter(t => t.branch === branch);
  if (!branchTalents.length) return 0;

  const allowedPaths = chosenPathsForBranch(branchTalents, branch, pathVariant);
  const eligible = branchTalents.filter(t => !t.path || allowedPaths.has(t.path));
  const byId = new Map(eligible.map(t => [t.id, t]));
  const important = eligible.filter(t => t.learn || t.path || t.advanced);
  const prereqs = collectPrereqs(eligible, byId, important);

  const priorityOf = t => {
    if (t.learn) return 0;
    if (t.advanced) return 1;
    if (prereqs.has(t.id)) return 2;
    if (t.path) return 3;
    return 4;
  };

  const ordered = [...eligible].sort((a, b) => {
    const pa = priorityOf(a);
    const pb = priorityOf(b);
    if (pa !== pb) return pa - pb;
    if ((a.row ?? 0) !== (b.row ?? 0)) return (a.row ?? 0) - (b.row ?? 0);
    if ((a.col ?? 0) !== (b.col ?? 0)) return (a.col ?? 0) - (b.col ?? 0);
    return String(a.id).localeCompare(String(b.id));
  });

  let spent = 0;
  while (spent < budget) {
    let picked = null;
    for (const t of ordered) {
      if ((ranks[t.id] ?? 0) >= t.maxRank) continue;
      if (canAdd(t, ranks)) {
        picked = t;
        break;
      }
    }
    if (!picked) break;
    ranks[picked.id] = (ranks[picked.id] ?? 0) + 1;
    spent += 1;
  }
  return spent;
}

function sumJobRanks(ranks, byId, job) {
  let total = 0;
  for (const [id, r] of Object.entries(ranks)) {
    if (byId.get(id)?.job === job) total += r;
  }
  return total;
}

function learnedSkillNames(ranks, byId, skillName) {
  const seen = new Set();
  const list = [];
  for (const [id, r] of Object.entries(ranks)) {
    if (!(r > 0)) continue;
    const t = byId.get(id);
    if (t?.learn && !seen.has(t.learn)) {
      seen.add(t.learn);
      list.push(skillName(t.learn) || t.name);
    }
  }
  return list;
}

export function planSkillSwitch(hero, opts, env) {
  const jobLine = env.jobLine;
  const specLimit = env.specLimit;
  const mainJob = hero.job;
  const mainBranches = env.branchesOf(mainJob) ?? [];
  if (!mainBranches.length) throw new Error('此職業目前沒有可切換的技能天賦樹。');

  const primaryBranch = Number(opts.primaryBranch);
  if (!Number.isInteger(primaryBranch) || primaryBranch < 0 || primaryBranch >= mainBranches.length) {
    throw new Error('請選擇有效的流派分支。');
  }

  let secondaryBranch = null;
  if (opts.secondaryBranch != null && opts.secondaryBranch !== '') {
    const sb = Number(opts.secondaryBranch);
    if (Number.isInteger(sb) && sb >= 0 && sb < mainBranches.length && sb !== primaryBranch) {
      secondaryBranch = sb;
    }
  }

  const pathVariant = opts.pathVariant === 'b' ? 'b' : 'a';
  const syncBaseJob = opts.syncBaseJob !== false;

  const nextSpec = specLimit >= 1 ? primaryBranch : undefined;
  const nextSecondarySpec = specLimit === 2 && secondaryBranch != null ? secondaryBranch : undefined;
  const chosenSpecs = nextSpec == null
    ? []
    : (nextSecondarySpec != null ? [nextSpec, nextSecondarySpec] : [nextSpec]);

  const allTalentsByJob = new Map();
  const byId = new Map();
  for (const j of jobLine) {
    const list = env.talentsOf(j, chosenSpecs) ?? [];
    allTalentsByJob.set(j, list);
    for (const t of list) byId.set(t.id, t);
  }
  // Include existing hero talents in lookup for before-skills summary.
  const prevById = new Map(byId);
  for (const id of Object.keys(hero.talents ?? {})) {
    if (!prevById.has(id)) {
      const def = env.talentById?.(id);
      if (def) prevById.set(id, def);
    }
  }

  const ranks = {};
  const baseJob = jobLine.length >= 2 ? jobLine[0] : null;
  let resolvedBaseBranch = null;

  // 1. First-job talents (when character is a 2nd job).
  if (baseJob) {
    const baseBranches = env.branchesOf(baseJob) ?? [];
    const baseBudget = env.budgetOf(baseJob);
    const baseTalents = allTalentsByJob.get(baseJob) ?? [];
    if (syncBaseJob && baseBranches.length) {
      resolvedBaseBranch = opts.baseBranch != null && opts.baseBranch !== ''
        ? Math.max(0, Math.min(baseBranches.length - 1, Number(opts.baseBranch)))
        : defaultBaseBranch(mainJob, primaryBranch, baseBranches);
      const canAddBase = (t, cur) => env.canAdd(t, cur, chosenSpecs);
      let left = baseBudget;
      left -= allocateBranchTalents({
        talents: baseTalents,
        budget: left,
        branch: resolvedBaseBranch,
        pathVariant,
        canAdd: canAddBase,
        ranks,
      });
      // Overflow leftover 1st-job points into secondary or adjacent branches so no points are wasted.
      const overflowOrder = [];
      if (nextSecondarySpec != null && nextSecondarySpec < baseBranches.length && nextSecondarySpec !== resolvedBaseBranch) {
        overflowOrder.push(nextSecondarySpec);
      }
      for (let b = 0; b < baseBranches.length; b++) {
        if (b !== resolvedBaseBranch && !overflowOrder.includes(b)) overflowOrder.push(b);
      }
      for (const b of overflowOrder) {
        if (left <= 0) break;
        left -= allocateBranchTalents({
          talents: baseTalents,
          budget: left,
          branch: b,
          pathVariant,
          canAdd: canAddBase,
          ranks,
        });
      }
    } else {
      for (const [id, r] of Object.entries(hero.talents ?? {})) {
        if (prevById.get(id)?.job === baseJob && r > 0) ranks[id] = r;
      }
    }
  }

  // 2. Active job talents (1st job or 2nd job + advanced masteries).
  const mainBudget = env.budgetOf(mainJob);
  const mainTalents = allTalentsByJob.get(mainJob) ?? [];
  const canAddMain = (t, cur) => env.canAdd(t, cur, chosenSpecs);

  if (specLimit === 0) {
    let left = mainBudget;
    left -= allocateBranchTalents({
      talents: mainTalents,
      budget: left,
      branch: primaryBranch,
      pathVariant,
      canAdd: canAddMain,
      ranks,
    });
    const overflow = [];
    if (secondaryBranch != null) overflow.push(secondaryBranch);
    for (let b = 0; b < mainBranches.length; b++) {
      if (b !== primaryBranch && !overflow.includes(b)) overflow.push(b);
    }
    for (const b of overflow) {
      if (left <= 0) break;
      left -= allocateBranchTalents({
        talents: mainTalents,
        budget: left,
        branch: b,
        pathVariant,
        canAdd: canAddMain,
        ranks,
      });
    }
  } else if (nextSecondarySpec != null) {
    // Dual-specialization (Glast advanced 2nd job): invest primary to reach row-9 capstone, then secondary.
    const primaryTarget = mainBudget <= 36
      ? Math.ceil(mainBudget * 0.65)
      : Math.min(mainBudget, Math.max(36, Math.round(mainBudget * 0.65)));
    let spentPrimary = allocateBranchTalents({
      talents: mainTalents,
      budget: primaryTarget,
      branch: primaryBranch,
      pathVariant,
      canAdd: canAddMain,
      ranks,
    });
    let left = mainBudget - spentPrimary;
    if (left > 0) {
      left -= allocateBranchTalents({
        talents: mainTalents,
        budget: left,
        branch: nextSecondarySpec,
        pathVariant,
        canAdd: canAddMain,
        ranks,
      });
    }
    if (left > 0) {
      left -= allocateBranchTalents({
        talents: mainTalents,
        budget: left,
        branch: primaryBranch,
        pathVariant,
        canAdd: canAddMain,
        ranks,
      });
    }
    if (left > 0) {
      allocateBranchTalents({
        talents: mainTalents,
        budget: left,
        branch: nextSecondarySpec,
        pathVariant,
        canAdd: canAddMain,
        ranks,
      });
    }
  } else {
    allocateBranchTalents({
      talents: mainTalents,
      budget: mainBudget,
      branch: primaryBranch,
      pathVariant,
      canAdd: canAddMain,
      ranks,
    });
  }

  const validated = env.validate(ranks, nextSpec, nextSecondarySpec);
  const skillName = env.skillName ?? (id => id);

  const mainSpent = sumJobRanks(validated, byId, mainJob);
  const baseBudget = baseJob ? env.budgetOf(baseJob) : 0;
  const baseSpent = baseJob ? sumJobRanks(validated, byId, baseJob) : 0;

  const allocatedList = Object.entries(validated)
    .map(([id, rank]) => {
      const def = byId.get(id) ?? prevById.get(id);
      return {
        id,
        rank,
        maxRank: def?.maxRank ?? rank,
        name: def?.name ?? id,
        job: def?.job ?? mainJob,
        branch: def?.branch ?? 0,
        learn: Boolean(def?.learn),
        advanced: Boolean(def?.advanced),
      };
    })
    .sort((a, b) => Number(a.job === mainJob) - Number(b.job === mainJob) || Number(b.learn) - Number(a.learn) || Number(b.advanced) - Number(a.advanced) || a.branch - b.branch || a.name.localeCompare(b.name));

  return {
    spec: nextSpec,
    secondarySpec: nextSecondarySpec,
    talents: validated,
    summary: {
      primaryBranch,
      secondaryBranch: nextSecondarySpec ?? null,
      baseBranch: resolvedBaseBranch,
      primaryName: formatBranchOption(mainBranches[primaryBranch], primaryBranch, mainTalents, skillName),
      secondaryName: nextSecondarySpec != null
        ? formatBranchOption(mainBranches[nextSecondarySpec], nextSecondarySpec, mainTalents, skillName)
        : null,
      baseBranchName: baseJob && resolvedBaseBranch != null
        ? formatBranchOption((env.branchesOf(baseJob) ?? [])[resolvedBaseBranch], resolvedBaseBranch, allTalentsByJob.get(baseJob) ?? [], skillName)
        : null,
      pathVariant,
      beforeSkills: learnedSkillNames(hero.talents ?? {}, prevById, skillName),
      afterSkills: learnedSkillNames(validated, byId, skillName),
      mainSpent,
      mainBudget,
      baseSpent,
      baseBudget,
      totalSpent: mainSpent + baseSpent,
      totalBudget: mainBudget + baseBudget,
      allocatedList,
    },
  };
}
