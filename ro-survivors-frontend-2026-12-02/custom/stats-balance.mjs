// UI for per-job One-Click Stat Allocation mounted inside #cp-tab-stats.
import {
  STAT_LABELS,
  presetsForJob,
  remainingStatPoints,
  allocateRecommendedStats,
} from './stats-balance-core.mjs';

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

export function mountStatAllocator(api, charId, modal, notify, refresh) {
  const host = document.getElementById('cp-tab-stats');
  if (!host) return;
  const char = api.character(charId);
  if (!char) return;

  const presets = presetsForJob(char.job, char.promotion);
  let bar = document.getElementById('ted-stat-alloc');
  if (!bar) {
    bar = el('div', null, 'ted-stat-bar');
    bar.id = 'ted-stat-alloc';
    host.prepend(bar);
  }

  let selectedId = bar.dataset.presetId;
  if (!presets.some(p => p.id === selectedId)) {
    selectedId = presets[0].id;
    bar.dataset.presetId = selectedId;
  }

  function currentPreset() {
    return presets.find(p => p.id === selectedId) ?? presets[0];
  }

  function openPreview(mode) {
    const latest = api.character(charId);
    if (!latest) return;
    const preset = currentPreset();
    const plan = allocateRecommendedStats(latest.level, latest.stats, preset, mode);

    const title = mode === 'reset'
      ? `重置並一鍵配點 · ${preset.name}`
      : `一鍵分配剩餘點數 · ${preset.name}`;
    const { dialog, body, actions } = modal(title);
    body.append(
      el('p', preset.desc, 'ted-muted'),
      el(
        'p',
        `角色等級 Lv.${latest.level} · 套用後剩餘點數：${plan.remaining}`,
        'ted-row-meta'
      )
    );

    const list = el('ul');
    for (const d of plan.diffs) {
      const delta = d.after - d.before;
      const sign = delta > 0 ? `+${delta}` : String(delta);
      list.append(el('li', `${STAT_LABELS[d.key]}：${d.before} → ${d.after}（${sign}）`));
    }
    if (!plan.diffs.length) {
      body.append(el('p', '目前配點與建議相同，或剩餘點數不足以再升級屬性。', 'ted-muted'));
      return;
    }
    body.append(list);

    actions.append(
      btn(
        '確認套用配點',
        () => {
          api.saveStats(charId, plan.stats);
          refresh();
          dialog.close();
          notify(`已套用「${preset.name}」配點！`);
        },
        'ro-btn primary small'
      )
    );
  }

  function render() {
    const latest = api.character(charId);
    if (!latest) return;
    const preset = currentPreset();
    const left = remainingStatPoints(latest.level, latest.stats);
    bar.replaceChildren();

    const row = el('div', null, 'ted-ng-head');
    const titleWrap = el('div', null, 'ted-stat-title');
    titleWrap.append(el('b', '職業建議配點：'));

    const sel = el('select', null, 'ted-select');
    sel.id = 'ted-stat-preset';
    for (const p of presets) {
      const opt = el('option', p.name);
      opt.value = p.id;
      if (p.id === selectedId) opt.selected = true;
      sel.append(opt);
    }
    sel.onchange = () => {
      selectedId = sel.value;
      bar.dataset.presetId = selectedId;
      render();
    };
    titleWrap.append(sel);

    const btns = el('div', null, 'ted-ng-btns');
    const fillBtn = btn(`一鍵配完剩餘（${left}點）`, () => openPreview('remaining'), 'ro-btn primary small');
    fillBtn.id = 'ted-stat-fill';
    fillBtn.disabled = left < 2;
    const resetBtn = btn('重置並套用推薦', () => openPreview('reset'), 'ro-btn small');
    resetBtn.id = 'ted-stat-reset-apply';
    const toSkillsBtn = btn('切換技能組 →', () => {
      document.querySelector('#charpanel .tab-btn[data-tab="talents"]')?.click();
    }, 'ro-btn small');
    toSkillsBtn.id = 'ted-stat-to-skills';
    btns.append(fillBtn, resetBtn, toSkillsBtn);

    row.append(titleWrap, btns);
    const desc = el('div', `${preset.desc}（單人模式已啟用攻擊強度與成長節奏平衡強化）`, 'ted-ng-info');
    bar.append(row, desc);
  }

  render();
  if (!host.dataset.tedStatSync) {
    host.dataset.tedStatSync = '1';
    host.addEventListener('click', e => {
      if (!bar.contains(e.target)) setTimeout(render, 0);
    });
  }
}
