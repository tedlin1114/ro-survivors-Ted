// UI for One-Click Skill Build / Element Switcher mounted inside #cp-tab-talents.
import {
  formatBranchOption,
  planSkillSwitch,
  defaultBaseBranch,
} from './skill-respec-core.mjs';

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function btn(text, onClick, className = 'ro-btn small') {
  const b = el('button', text, className);
  b.type = 'button';
  b.onclick = onClick;
  return b;
}

export function mountSkillRespec(api, charId, modal, notify, refresh) {
  const host = document.getElementById('cp-tab-talents');
  if (!host || !api?.talentContext || !api?.applySkillSwitch) return;
  const char = api.character(charId);
  if (!char) return;

  const env = api.talentContext(char);
  const mainBranches = env.branchesOf(char.job) ?? [];
  if (!mainBranches.length) return;

  let bar = document.getElementById('ted-skill-respec');
  if (!bar) {
    bar = el('div', null, 'ted-stat-bar ted-skill-bar');
    bar.id = 'ted-skill-respec';
    host.prepend(bar);
  }

  const jobKey = `${char.id}:${char.job}:${char.advancedJob ?? ''}`;
  if (bar.dataset.jobKey !== jobKey) {
    bar.dataset.jobKey = jobKey;
    const initPrimary = Number.isInteger(char.spec) && char.spec >= 0 && char.spec < mainBranches.length
      ? char.spec
      : 0;
    bar.dataset.primary = String(initPrimary);
    bar.dataset.secondary = Number.isInteger(char.secondarySpec) && char.secondarySpec !== initPrimary
      ? String(char.secondarySpec)
      : '';
    bar.dataset.variant = 'a';
    bar.dataset.syncBase = '1';
  }

  function state() {
    const primaryBranch = Math.max(0, Math.min(mainBranches.length - 1, Number(bar.dataset.primary) || 0));
    const rawSec = bar.dataset.secondary;
    const secondaryBranch = rawSec !== '' && Number(rawSec) !== primaryBranch ? Number(rawSec) : null;
    const pathVariant = bar.dataset.variant === 'b' ? 'b' : 'a';
    const syncBaseJob = bar.dataset.syncBase !== '0';
    return { primaryBranch, secondaryBranch, pathVariant, syncBaseJob };
  }

  function openPreview(overridePrimary) {
    const latest = api.character(charId);
    if (!latest) return;
    if (api.game && api.game() && api.game().state !== 'over') {
      notify('請先結束戰鬥再切換技能組。', true);
      return;
    }
    const latestEnv = api.talentContext(latest);
    const cur = state();
    const primaryBranch = overridePrimary ?? cur.primaryBranch;
    const secondaryBranch = cur.secondaryBranch === primaryBranch ? null : cur.secondaryBranch;
    const plan = planSkillSwitch(latest, {
      primaryBranch,
      secondaryBranch,
      pathVariant: cur.pathVariant,
      syncBaseJob: cur.syncBaseJob,
    }, latestEnv);

    const { summary } = plan;
    const heading = summary.secondaryName
      ? `一鍵切換技能組 · ${summary.primaryName} ＋ ${summary.secondaryName}`
      : `一鍵切換技能組 · ${summary.primaryName}`;
    const { dialog, body, actions } = modal(heading);

    body.append(
      el('p', '免費重新分配天賦點數並切換流派專精（單機模式不消耗卡普拉點數），隨時可再切回原流派。', 'ted-muted'),
      el(
        'p',
        `點數分配：${summary.totalSpent} / ${summary.totalBudget} 點` +
          (summary.baseBranchName ? `（一轉同步：${summary.baseBranchName}）` : ''),
        'ted-row-meta'
      )
    );

    const skillBox = el('div', null, 'ted-skill-diff');
    skillBox.append(
      el('div', `目前主動技能：${summary.beforeSkills.length ? summary.beforeSkills.join('、') : '尚未學習'}`),
      el('div', `切換後技能：${summary.afterSkills.length ? summary.afterSkills.join('、') : '依現有 Job 等級配點'}`)
    );
    body.append(skillBox);

    if (summary.allocatedList.length) {
      const list = el('ul');
      for (const item of summary.allocatedList) {
        const tag = item.learn ? '【主動技能】' : item.advanced ? '【進階專精】' : '';
        list.append(el('li', `${tag}${item.name} Lv.${item.rank}/${item.maxRank}`));
      }
      body.append(list);
    } else {
      body.append(el('p', '目前可用天賦點數為 0，只會切換流派專精設定。', 'ted-muted'));
    }

    const signature = JSON.stringify({
      job: latest.job,
      jobLevel: latest.jobLevel,
      spec: latest.spec ?? null,
      secondarySpec: latest.secondarySpec ?? null,
      talents: latest.talents,
    });

    actions.append(
      btn('確認切換技能組', () => {
        try {
          const check = api.character(charId);
          const nowSig = JSON.stringify({
            job: check.job,
            jobLevel: check.jobLevel,
            spec: check.spec ?? null,
            secondarySpec: check.secondarySpec ?? null,
            talents: check.talents,
          });
          if (nowSig !== signature) throw new Error('角色天賦已變更，請關閉後重新預覽。');
          api.applySkillSwitch(charId, {
            spec: plan.spec,
            secondarySpec: plan.secondarySpec,
            talents: plan.talents,
          });
          bar.dataset.primary = String(primaryBranch);
          bar.dataset.secondary = secondaryBranch != null ? String(secondaryBranch) : '';
          dialog.close();
          refresh();
          setTimeout(() => {
            const tab = document.querySelector(`#cp-trees .tree-tab[data-b="${primaryBranch}"]`);
            tab?.click();
          }, 0);
          notify(`已一鍵切換至「${summary.primaryName}」技能組`);
        } catch (error) {
          notify(error.message, true);
        }
      }, 'ro-btn primary small')
    );
  }

  function render() {
    const latest = api.character(charId);
    if (!latest) return;
    const latestEnv = api.talentContext(latest);
    const branches = latestEnv.branchesOf(latest.job) ?? [];
    const mainTalents = latestEnv.talentsOf(latest.job, [0, 1, 2]) ?? [];
    const cur = state();
    bar.replaceChildren();

    const head = el('div', null, 'ted-ng-head');
    const titleWrap = el('div', null, 'ted-stat-title');
    titleWrap.append(el('b', '一鍵切換技能組：'));

    const quickRow = el('div', null, 'ted-skill-pills');
    branches.forEach((b, idx) => {
      const label = formatBranchOption(b, idx, mainTalents, latestEnv.skillName);
      const isCurrent = latestEnv.specLimit > 0
        ? (latest.spec === idx || latest.secondarySpec === idx)
        : cur.primaryBranch === idx;
      const pill = btn(label, () => {
        bar.dataset.primary = String(idx);
        if (bar.dataset.secondary === String(idx)) bar.dataset.secondary = '';
        render();
        openPreview(idx);
      }, 'ro-btn small' + (isCurrent ? ' primary' : ''));
      pill.dataset.skillBranch = String(idx);
      quickRow.append(pill);
    });

    const controls = el('div', null, 'ted-skill-controls');
    if (latestEnv.specLimit === 2) {
      const secWrap = el('label', null, 'ted-skill-opt');
      secWrap.append(document.createTextNode('副專精：'));
      const secSel = el('select', null, 'ted-select');
      secSel.id = 'ted-skill-secondary';
      const noneOpt = el('option', '無（單修集中）');
      noneOpt.value = '';
      secSel.append(noneOpt);
      branches.forEach((b, idx) => {
        if (idx === cur.primaryBranch) return;
        const opt = el('option', formatBranchOption(b, idx, mainTalents, latestEnv.skillName));
        opt.value = String(idx);
        if (cur.secondaryBranch === idx) opt.selected = true;
        secSel.append(opt);
      });
      secSel.onchange = () => {
        bar.dataset.secondary = secSel.value;
        render();
      };
      secWrap.append(secSel);
      controls.append(secWrap);
    }

    const varWrap = el('label', null, 'ted-skill-opt');
    varWrap.append(document.createTextNode('強化路線：'));
    const varSel = el('select', null, 'ted-select');
    varSel.id = 'ted-skill-variant';
    const optA = el('option', '路線 A（範圍／連發）'); optA.value = 'a';
    const optB = el('option', '路線 B（爆發／單體）'); optB.value = 'b';
    varSel.append(optA, optB);
    varSel.value = cur.pathVariant;
    varSel.onchange = () => { bar.dataset.variant = varSel.value; };
    varWrap.append(varSel);
    controls.append(varWrap);

    if (latestEnv.jobLine.length >= 2) {
      const syncLabel = el('label', null, 'ted-skill-opt');
      const syncBox = el('input');
      syncBox.type = 'checkbox';
      syncBox.id = 'ted-skill-sync-base';
      syncBox.checked = cur.syncBaseJob;
      syncBox.onchange = () => { bar.dataset.syncBase = syncBox.checked ? '1' : '0'; };
      const baseJob = latestEnv.jobLine[0];
      const baseBranches = latestEnv.branchesOf(baseJob) ?? [];
      const baseIdx = defaultBaseBranch(latest.job, cur.primaryBranch, baseBranches);
      const baseName = formatBranchOption(baseBranches[baseIdx], baseIdx, latestEnv.talentsOf(baseJob, []) ?? [], latestEnv.skillName);
      syncLabel.append(syncBox, document.createTextNode(`同步切換一轉（${baseName}）`));
      controls.append(syncLabel);
    }

    const applyBtn = btn('一鍵套用目前選項', () => openPreview(), 'ro-btn primary small');
    applyBtn.id = 'ted-skill-apply';
    controls.append(applyBtn);

    head.append(titleWrap);
    const tip = el('div', '點擊上方任一流派即可免費預覽並一鍵重配天賦與專精（例如從火系改練雷系或冰系體驗差異）。', 'ted-ng-info');
    bar.append(head, quickRow, controls, tip);
  }

  render();
}
