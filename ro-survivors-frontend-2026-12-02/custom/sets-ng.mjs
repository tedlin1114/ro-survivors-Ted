// Phase 2B UI: Equipment Set Bonus summary/codex, Multi-Cycle (NG+) selector & HUD badge.
import { isLocalDeveloper } from './quality-of-life-core.mjs';
import {
  NG_CYCLES,
  evaluateSets,
  ngState,
  setNgCycle,
  unlockAllNg,
  grantNgRunRewards,
} from './sets-ng-core.mjs';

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

function equippedItemsOf(char) {
  if (!char) return [];
  const ids = new Set(Object.values(char.equipped ?? {}).filter(Boolean));
  return (char.inventory ?? []).filter(i => ids.has(i.uid));
}

export function openSetCodex(api, charId, modal) {
  const char = api.character(charId);
  const equipped = equippedItemsOf(char);
  const ownedIds = new Set((api.account()?.inventory ?? []).map(i => i.itemId));
  const ev = evaluateSets(equipped);

  const { dialog, body } = modal('套裝效果與星光共鳴圖鑑');
  dialog.classList.add('ted-prog-dialog');

  const top = el('div', null, 'ted-prog-bar');
  top.append(
    el('span', `全身總星數：${ev.starResonance.totalStars}★`, 'ted-pill dust'),
    el('span', `套裝戰力加成：+${ev.gearScoreBonus}`, 'ted-pill')
  );
  body.append(top);

  // Star resonance card
  const starBox = el('div', null, 'ted-card-box highlight');
  starBox.append(el('div', '全身星光共鳴（不限裝備，合計穿戴中裝備星數）', 'ted-box-title'));
  for (const tier of ev.starResonance.tiers) {
    const active = ev.starResonance.active?.need === tier.need;
    const reached = ev.starResonance.totalStars >= tier.need;
    const line = el(
      'div',
      `${active ? '★ [生效中] ' : reached ? '✓ ' : '○ '}${tier.name}：${tier.summary}`,
      active ? 'ted-set-tier active' : reached ? 'ted-set-tier reached' : 'ted-set-tier'
    );
    starBox.append(line);
  }
  body.append(starBox);

  // Classic RO item sets
  const list = el('div', null, 'ted-prog-list');
  for (const s of ev.sets) {
    const box = el('div', null, `ted-card-box${s.activeTiers.length ? ' highlight' : ''}`);
    box.append(
      el('div', `${s.name}（已穿戴 ${s.count} 件）`, 'ted-box-title'),
      el('div', s.theme, 'ted-row-meta')
    );

    const pieces = el('div', null, 'ted-piece-tags');
    const matched = new Set(s.matchedIds);
    for (const id of s.items) {
      const tagName = api.oreName ? api.oreName(id) : String(id);
      const cls = matched.has(id) ? 'ted-piece worn' : ownedIds.has(id) ? 'ted-piece owned' : 'ted-piece';
      const prefix = matched.has(id) ? '✓ ' : ownedIds.has(id) ? '背包 ' : '';
      pieces.append(el('span', `${prefix}${tagName}`, cls));
    }
    box.append(pieces);

    for (const t of s.tiers) {
      const on = s.count >= t.need;
      box.append(
        el(
          'div',
          `${on ? '★ ' : '○ '}[${t.need} 件] ${t.summary}`,
          on ? 'ted-set-tier active' : 'ted-set-tier'
        )
      );
    }
    list.append(box);
  }
  body.append(list);
}

export function mountSetSummary(api, charId, modal) {
  const host = document.getElementById('cp-tab-equip');
  if (!host) return;
  const char = api.character(charId);
  const ev = evaluateSets(equippedItemsOf(char));

  let box = document.getElementById('ted-set-summary');
  if (!box) {
    box = el('div', null, 'ted-set-banner');
    box.id = 'ted-set-summary';
    const equipBtn = document.getElementById('ted-equip');
    if (equipBtn && equipBtn.parentNode === host) equipBtn.after(box);
    else host.prepend(box);
  }

  const labelText = ev.activeLabels.length
    ? `套裝生效：${ev.activeLabels.join(' ＋ ')}（戰力 +${ev.gearScoreBonus}）`
    : `套裝效果：尚未觸發（全身總星數 ${ev.starResonance.totalStars}★）`;

  box.replaceChildren(
    el('span', labelText, 'ted-set-summary-text'),
    btn('套裝圖鑑', () => openSetCodex(api, charId, modal))
  );
}

export function mountNgSelector(api, notify) {
  const stagesEl = document.getElementById('stages');
  const bodyEl = stagesEl?.querySelector('.stages-body');
  if (!bodyEl) return;

  let bar = document.getElementById('ted-ng-bar');
  if (!bar) {
    bar = el('div', null, 'ted-ng-bar');
    bar.id = 'ted-ng-bar';
    bodyEl.parentNode.insertBefore(bar, bodyEl);
  }

  function render() {
    const acc = api.account();
    const st = ngState(acc);
    bar.replaceChildren();

    const head = el('div', null, 'ted-ng-head');
    head.append(el('b', `多周目挑戰（目前：${st.spec.name}）`));

    const btns = el('div', null, 'ted-ng-btns');
    for (const c of NG_CYCLES) {
      const locked = c.cycle > st.unlocked;
      const b = btn(
        locked ? `🔒 周目 ${c.roman}` : `周目 ${c.roman}`,
        () => {
          try {
            const latest = api.account();
            const chosen = setNgCycle(latest, c.cycle);
            api.saveAccount(latest);
            notify(`已切換為 ${chosen.name}（經驗 ×${chosen.expMult} · 掉率 ×${chosen.dropMult}）`);
            render();
          } catch (err) {
            notify(err.message, true);
          }
        },
        `ro-btn small${c.cycle === st.selected ? ' active primary' : ''}`
      );
      b.disabled = locked;
      if (locked) {
        const prevWins = Number(st.wins[c.cycle - 1]) || 0;
        b.title = `在周目 ${NG_CYCLES[c.cycle - 2].roman} 累計 2 勝（目前 ${prevWins}/2）或通關 1 次 T2+ 關卡解鎖`;
      }
      btns.append(b);
    }

    if (isLocalDeveloper(location.hostname) && st.unlocked < NG_CYCLES.length) {
      const devBtn = btn('本機測試：解鎖全周目', () => {
        const latest = api.account();
        unlockAllNg(latest);
        api.saveAccount(latest);
        notify('本機開發測試：已解鎖全部周目 I～V。');
        render();
      });
      devBtn.id = 'ted-dev-unlock-ng';
      btns.append(devBtn);
    }

    head.append(btns);

    const r = st.spec.rewards;
    const rewardNote = r.kafra
      ? `勝場加碼：+${r.kafra} 點 · +${r.cardDust} 卡粉 · +${r.oridecon} 神金/+${r.elunium} 鋁`
      : '通關 2 場（或 1 場 T2+ 關卡）解鎖二周目';
    const info = el(
      'div',
      `怪血 ×${st.spec.hpMult} · 怪傷 ×${st.spec.dmgMult} · 經驗 ×${st.spec.expMult} · 掉率 ×${st.spec.dropMult} · ${st.spec.qualityNote} ｜ ${rewardNote}`,
      'ted-ng-info'
    );
    bar.append(head, info);
  }

  render();
}

export function syncNgHudBadge(game) {
  let badge = document.getElementById('ted-ng-hud');
  const timerBox = document.getElementById('timer-box');
  if (!timerBox) return;
  if (!badge) {
    badge = el('div', '', 'ted-ng-hud hidden');
    badge.id = 'ted-ng-hud';
    timerBox.prepend(badge);
  }
  const cycle = game && !game.coop && !game.endless ? (game.ngCycle ?? 1) : 1;
  if (cycle > 1) {
    const spec = NG_CYCLES[cycle - 1];
    badge.textContent = `${spec.name} · 掉率 ×${spec.dropMult}`;
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

export function handleNgRunEnd(api, game, win, notify) {
  if (!api?.offline() || !game || game.coop || game.endless || !win) return;
  const cycle = game.ngCycle ?? 1;
  const stageTier = api.stageTier ? api.stageTier(game.stageId) : 1;
  const acc = api.account();
  const res = grantNgRunRewards(acc, cycle, stageTier, true);
  api.saveAccount(acc);
  if (res.awarded) {
    const r = res.rewards;
    notify(
      `周目 ${NG_CYCLES[cycle - 1].roman} 勝利加碼：+${r.kafra} 卡普拉點數、+${r.cardDust} 卡粉、+${r.oridecon} 神之金屬、+${r.elunium} 鋁！`,
      true
    );
  }
  if (res.unlockedNext) {
    notify(`🎉 已解鎖新難度「${res.unlockedNext.name}」！前往遠征隊長即可切換挑戰。`, true);
  }
}
