// Step 0 Fixes & Card-Aware Monster HP Balance Module.
// Pure, unit-testable rules + lightweight HUD/UI helpers for:
//  1. 2nd Job Promotion transparency checklist & plaza guide
//  2. Payon Cave Moon Bell directional arrow, countdown HUD & fairness helpers
//  3. Cross-run announcement & bell-guide cleanup
//  4. Monster base HP scaling to counterbalance card-socketing power creep

export const PROMOTION_REQUIREMENTS = Object.freeze({
  stageId: 'prt_castle',
  jobLvMin: 50,
  gsMin: 185,
  requiredMvp: 'moonlight',
  requiredMvpLabel: '月夜貓（斐揚洞穴）',
  npcLabel: '遠征隊長（普隆德拉廣場東側）',
  stageLabel: '普隆德拉城',
});

export function evaluateSecondJobChecklist(character, gearScore = 0, req = PROMOTION_REQUIREMENTS) {
  if (!character) {
    return { promoted: false, ready: false, items: [], summary: '', guideText: '' };
  }
  if (character.promotion) {
    return {
      promoted: true,
      ready: true,
      items: [],
      summary: '已完成二轉',
      guideText: '',
    };
  }
  const jobLv = Math.max(1, Math.floor(Number(character.jobLevel) || 1));
  const gs = Math.max(0, Math.floor(Number(gearScore) || 0));
  const mvps = Array.isArray(character.mvpsDefeated) ? character.mvpsDefeated : [];
  const hasMvp = mvps.includes(req.requiredMvp);

  const items = [
    {
      id: 'jobLv',
      label: `一轉職業等級達 Job Lv ${req.jobLvMin}`,
      detail: `目前 Job Lv ${jobLv} / ${req.jobLvMin}`,
      ok: jobLv >= req.jobLvMin,
    },
    {
      id: 'gs',
      label: `裝備分數（GS）達 ${req.gsMin}`,
      detail: `目前 GS ${gs} / ${req.gsMin}`,
      ok: gs >= req.gsMin,
    },
    {
      id: 'mvp',
      label: `擊敗前置頭目：${req.requiredMvpLabel}`,
      detail: hasMvp ? '已擊敗' : '尚未擊敗',
      ok: hasMvp,
    },
  ];
  const ready = items.every(it => it.ok);
  const missing = items.filter(it => !it.ok).length;
  const summary = ready
    ? `條件全數達成！前往「${req.npcLabel}」挑戰「${req.stageLabel}」即可完成二轉`
    : `尚有 ${missing} 項二轉條件未達成（完成後找「${req.npcLabel}」進入「${req.stageLabel}」）`;
  const guideText = ready
    ? `所有二轉條件已就緒！在普隆德拉廣場東側與「遠征隊長」對話，選擇「${req.stageLabel}」完成轉職劇情即可解鎖二轉職業與新天賦樹。`
    : `達成上方全部條件後，在普隆德拉廣場東側與「遠征隊長」對話，選擇「${req.stageLabel}」即可晉升二轉（不會遺失一轉天賦）。`;
  return { promoted: false, ready, items, summary, guideText };
}

export function renderSecondJobChecklistHtml(status, canOpenCaptain = false) {
  if (!status || status.promoted) return '';
  ensureStyles();
  const rows = status.items
    .map(
      it => `<li class="ted-promo-item ${it.ok ? 'is-ok' : 'is-miss'}">
        <span class="ted-promo-mark">${it.ok ? '✓' : '✗'}</span>
        <span class="ted-promo-label">${it.label}</span>
        <span class="ted-promo-detail">${it.detail}</span>
      </li>`,
    )
    .join('');
  const cta = status.ready && canOpenCaptain
    ? `<div class="ted-promo-cta"><button type="button" class="ro-btn primary small" data-go-promo-captain="1">前往找遠征隊長（開啟普隆德拉城轉職）</button></div>`
    : '';
  return `<div class="ted-promo-guide${status.ready ? ' is-ready' : ''}">
    <div class="ted-promo-head"><b>二轉條件檢查清單（普隆德拉城）</b><span>${status.ready ? '可立即轉職！' : '未全部達成'}</span></div>
    <ul class="ted-promo-list">${rows}</ul>
    <div class="ted-promo-hint">${status.guideText}</div>
    ${cta}
  </div>`;
}

// Moon Bell readability & fairness state calculator (pure, testable).
export const MOON_BELL_TUNING = Object.freeze({
  safeRadius: 165,          // up from 150 for fairer ring edge readability
  safeTolerance: 8,         // visual rim forgiveness (old code was -4!)
  openDuration: 11,         // Bell #1: 9s -> 11s
  sealedDuration: 26,       // Bell #2: 23s -> 26s (6s sprint buffer after 20s unseal!)
  minPostUnsealSecs: 3.5,   // guarantee >=3.5s to reach bell right after unsealing
  minSpawnDist: 300,        // closer than 380..620 so bell stays reachable
  spawnSpread: 200,
});

export function computeBellGuideState({
  playerX,
  playerY,
  bellX,
  bellY,
  safeR = MOON_BELL_TUNING.safeRadius,
  safeTolerance = MOON_BELL_TUNING.safeTolerance,
  remaining = 0,
  sealed = false,
  bossName = '',
  playerScreen = null,
  bellScreen = null,
  viewportW = 1280,
  viewportH = 800,
}) {
  const dx = bellX - playerX;
  const dy = bellY - playerY;
  const dist = Math.hypot(dx, dy);
  const inside = !sealed && dist <= safeR + safeTolerance;
  const secs = Math.max(0, Number(remaining) || 0);

  let angleRad = Math.atan2(dy, dx);
  let offscreen = false;
  let edgeX = viewportW * 0.5;
  let edgeY = viewportH * 0.5;

  if (playerScreen && bellScreen) {
    const sdx = bellScreen.x - playerScreen.x;
    const sdy = bellScreen.y - playerScreen.y;
    if (Math.hypot(sdx, sdy) > 1) {
      angleRad = Math.atan2(sdy, sdx);
    }
    const margin = 52;
    offscreen =
      bellScreen.x < margin ||
      bellScreen.x > viewportW - margin ||
      bellScreen.y < margin ||
      bellScreen.y > viewportH - margin;
    // Clamp screen-edge arrow along ray from viewport center toward bellScreen
    const cx = viewportW * 0.5;
    const cy = viewportH * 0.5;
    const vx = bellScreen.x - cx;
    const vy = bellScreen.y - cy;
    const halfW = Math.max(40, cx - margin);
    const halfH = Math.max(40, cy - margin);
    const scale = Math.max(Math.abs(vx) / halfW, Math.abs(vy) / halfH, 1);
    edgeX = cx + vx / scale;
    edgeY = cy + vy / scale;
  }

  let tone = 'warn';
  let title = '';
  let sub = '';
  if (sealed) {
    tone = 'sealed';
    title = `🔒 月鐘封印中！先擊殺 ${bossName || '九尾狐'}`;
    sub = `剩餘 ${secs.toFixed(1)} 秒 · 解除後立刻躲進月鐘安全圈`;
  } else if (inside) {
    tone = 'safe';
    title = `✓ 已進入月鐘安全圈`;
    sub = `留在圈內等待鐘聲結束（剩餘 ${secs.toFixed(1)} 秒）`;
  } else {
    tone = secs <= 3.5 ? 'urgent' : 'warn';
    title = `🔔 立刻躲進月鐘安全圈！`;
    sub = `剩餘 ${secs.toFixed(1)} 秒 · 距離 ${Math.round(dist)}m`;
  }

  return {
    inside,
    dist,
    secs,
    sealed: Boolean(sealed),
    angleRad,
    angleDeg: (angleRad * 180) / Math.PI,
    offscreen,
    edgeX,
    edgeY,
    tone,
    title,
    sub,
  };
}

let stylesInjected = false;
function ensureStyles() {
  if (stylesInjected || typeof document === 'undefined') return;
  stylesInjected = true;
  const style = document.createElement('style');
  style.id = 'ted-step0-styles';
  style.textContent = `
    .ted-promo-guide{margin:8px 0 10px;padding:10px 12px;border-radius:10px;border:1px solid rgba(120,165,235,.45);background:linear-gradient(180deg,rgba(24,36,64,.92),rgba(16,24,44,.95));color:#eaf2ff;font-size:13px;line-height:1.45}
    .ted-promo-guide.is-ready{border-color:rgba(82,224,148,.75);box-shadow:0 0 12px rgba(64,210,130,.22)}
    .ted-promo-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;font-size:13.5px}
    .ted-promo-head span{font-size:12px;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.1)}
    .ted-promo-guide.is-ready .ted-promo-head span{background:rgba(56,196,120,.28);color:#9effc9;font-weight:700}
    .ted-promo-list{list-style:none;margin:0;padding:0;display:grid;gap:4px}
    .ted-promo-item{display:flex;align-items:center;gap:6px;padding:4px 8px;border-radius:6px;background:rgba(255,255,255,.05)}
    .ted-promo-item.is-ok .ted-promo-mark{color:#6df0a8;font-weight:900}
    .ted-promo-item.is-miss .ted-promo-mark{color:#ff8686;font-weight:900}
    .ted-promo-label{flex:1}
    .ted-promo-detail{font-size:12px;opacity:.85;white-space:nowrap}
    .ted-promo-hint{margin-top:7px;font-size:12px;color:#cfe0ff}
    .ted-promo-cta{margin-top:8px;display:flex;justify-content:flex-end}

    #ted-bell-hud{position:fixed;left:50%;top:62px;transform:translateX(-50%);z-index:26;pointer-events:none;display:none;flex-direction:column;align-items:center;gap:2px;padding:8px 16px;border-radius:12px;border:2px solid #ffd86b;background:rgba(18,14,10,.88);color:#fff6d6;box-shadow:0 6px 24px rgba(0,0,0,.55);text-align:center;min-width:230px;max-width:90vw}
    #ted-bell-hud.show{display:flex}
    #ted-bell-hud.tone-safe{border-color:#53f29f;background:rgba(10,36,24,.9);color:#d7ffe9}
    #ted-bell-hud.tone-sealed{border-color:#ff6b5c;background:rgba(44,12,12,.9);color:#ffe2df}
    #ted-bell-hud.tone-urgent{border-color:#ff4d4d;background:rgba(58,12,12,.94);color:#fff0c4;animation:tedBellPulse .55s infinite alternate}
    #ted-bell-hud .tbh-row{display:flex;align-items:center;gap:8px;font-weight:800;font-size:15px}
    #ted-bell-hud .tbh-arrow{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;background:rgba(255,216,107,.22);font-size:16px;line-height:1}
    #ted-bell-hud .tbh-sub{font-size:12.5px;opacity:.92}

    #ted-bell-edge{position:fixed;z-index:26;pointer-events:none;display:none;transform:translate(-50%,-50%);padding:6px 10px;border-radius:999px;border:2px solid #ffd86b;background:rgba(20,14,8,.92);color:#fff2bd;font-weight:900;font-size:13px;box-shadow:0 4px 16px rgba(0,0,0,.6);white-space:nowrap;align-items:center;gap:5px}
    #ted-bell-edge.show{display:flex}
    #ted-bell-edge.tone-sealed{border-color:#ff6b5c;color:#ffd2cc}
    #ted-bell-edge .tbe-ptr{display:inline-block;font-size:16px;line-height:1}
    @keyframes tedBellPulse{from{transform:translateX(-50%) scale(1)}to{transform:translateX(-50%) scale(1.04)}}
  `;
  document.head.appendChild(style);
}

export function updateBellGuideHud(state) {
  if (typeof document === 'undefined' || !state) return;
  ensureStyles();
  let hud = document.getElementById('ted-bell-hud');
  if (!hud) {
    hud = document.createElement('div');
    hud.id = 'ted-bell-hud';
    hud.innerHTML = '<div class="tbh-row"><span class="tbh-arrow">➜</span><span class="tbh-title"></span></div><div class="tbh-sub"></div>';
    document.body.appendChild(hud);
  }
  hud.className = `show tone-${state.tone}`;
  const arrow = hud.querySelector('.tbh-arrow');
  if (arrow) {
    arrow.style.display = state.inside ? 'none' : 'inline-flex';
    arrow.style.transform = `rotate(${state.angleDeg.toFixed(1)}deg)`;
  }
  const titleEl = hud.querySelector('.tbh-title');
  if (titleEl) titleEl.textContent = state.title;
  const subEl = hud.querySelector('.tbh-sub');
  if (subEl) subEl.textContent = state.sub;

  let edge = document.getElementById('ted-bell-edge');
  if (!edge) {
    edge = document.createElement('div');
    edge.id = 'ted-bell-edge';
    edge.innerHTML = '<span class="tbe-ptr">➤</span><span class="tbe-txt"></span>';
    document.body.appendChild(edge);
  }
  if (!state.inside && state.offscreen) {
    edge.className = `show tone-${state.tone}`;
    edge.style.left = `${Math.round(state.edgeX)}px`;
    edge.style.top = `${Math.round(state.edgeY)}px`;
    const ptr = edge.querySelector('.tbe-ptr');
    if (ptr) ptr.style.transform = `rotate(${state.angleDeg.toFixed(1)}deg)`;
    const txt = edge.querySelector('.tbe-txt');
    if (txt) txt.textContent = `${state.sealed ? '🔒' : '🔔'} ${state.secs.toFixed(0)}s`;
  } else {
    edge.className = '';
  }
}

export function clearBellGuideHud() {
  if (typeof document === 'undefined') return;
  const hud = document.getElementById('ted-bell-hud');
  if (hud) hud.className = '';
  const edge = document.getElementById('ted-bell-edge');
  if (edge) edge.className = '';
}

export function clearStaleRunBanners() {
  if (typeof document === 'undefined') return;
  const ann = document.getElementById('announce');
  if (ann) {
    if (ann._t) clearTimeout(ann._t);
    ann._t = null;
    ann.classList.remove('show');
    ann.textContent = '';
  }
  clearBellGuideHud();
}

// Compact mobile icon+short-label injector for #lobby-actions so ALL 9 buttons fit
// cleanly inside a 2-row 390px dock without needing horizontal dragging.
const MOBILE_LOBBY_LABELS = Object.freeze({
  'lobby-char': ['🎒', '角色'],
  'lobby-events': ['🎁', '活動'],
  'lobby-seed': ['🌱', '種子'],
  'lobby-trial': ['🗼', '試煉'],
  'lobby-friends': ['👥', '好友'],
  'lobby-options': ['⚙', '設定'],
  'lobby-town': ['⚔', '南門'],
  'ted-cloud-lobby': ['☁', '雲端'],
  'ted-backup-lobby': ['💾', '備份'],
  'lobby-switch': ['⇄', '換角'],
});

export function installLobbyActionsDragScroll() {
  if (typeof document === 'undefined') return;
  const bar = document.getElementById('lobby-actions');
  if (!bar) return;

  const ensureLabels = () => {
    for (const [id, [ico, label]] of Object.entries(MOBILE_LOBBY_LABELS)) {
      const btn = document.getElementById(id);
      if (!btn || btn.querySelector('.ted-m-lbl')) continue;
      const span = document.createElement('span');
      span.className = 'ted-m-lbl';
      span.setAttribute('aria-hidden', 'true');
      span.innerHTML = `<span class="ted-m-ico">${ico}</span><span>${label}</span>`;
      btn.appendChild(span);
    }
  };

  ensureLabels();
  if (bar.dataset.tedCompactDock === '1') return;
  bar.dataset.tedCompactDock = '1';

  // Keep touch events inside the bottom dock from walking the character underneath
  for (const ev of ['touchstart', 'pointerdown']) {
    bar.addEventListener(ev, e => e.stopPropagation(), { passive: true });
  }

  // Re-attach compact span if cloud-sync updates #ted-cloud-lobby textContent asynchronously
  if (typeof MutationObserver !== 'undefined') {
    let syncing = false;
    const obs = new MutationObserver(() => {
      if (syncing) return;
      syncing = true;
      try { ensureLabels(); } finally { syncing = false; }
    });
    obs.observe(bar, { childList: true, subtree: true });
  }
}

// Card-aware Monster Base HP Balance:
// Raises baseline monster HP by stage tier and adds smooth scaling per socketed card
// so card builds still feel strong without making stages trivial one-shots.
export const STAGE_BASE_HP_MULT = Object.freeze({
  prontera: 1.25,
  sewer: 1.45,
  byalan: 1.45,
  anthell: 1.45,
  payon: 1.65,
  payon_cave: 1.65,
  prt_castle: 1.40,
  louyang: 1.65,
  geffen: 1.85,
  goblin_camp: 1.85,
  goblin_throne: 1.85,
  pyramid: 1.85,
  orc_village: 1.85,
  labyrinth: 1.85,
  glast_heim: 1.85,
  geffen_dungeon: 1.55,
  clock_tower: 1.60,
  ted_winter: 1.65,
  biolab_b1: 1.625,
  gl_knt01: 1.65,
  gl_prison1: 1.70,
  abyss_03: 1.75,
  in_sphinx5: 1.75,
  tur_dun01: 1.8,
  endless: 1.75,
});

export const CARD_HP_STEP = 0.12;        // +12% monster base HP per socketed card
export const MAX_CARD_HP_BONUS = 1.20;   // caps at +120% (10+ cards)
export const STORY_HP_MULT_CAP = 1.45;   // keeps story/promotion quests fair & accessible

export function countSocketedCards(equippedItems) {
  if (!Array.isArray(equippedItems)) return 0;
  let total = 0;
  for (const entry of equippedItems) {
    const inst = entry?.inst ?? entry;
    if (Array.isArray(inst?.cards)) {
      for (const c of inst.cards) {
        if (c !== null && c !== undefined && c !== '') total++;
      }
    }
  }
  return total;
}

export function computeCardAwareMonsterHpMult({
  stageId = 'prontera',
  equippedItems = [],
  isStory = false,
  isCoop = false,
} = {}) {
  if (isCoop) return 1;
  const baseMult = STAGE_BASE_HP_MULT[stageId] ?? 1.5;
  const cards = countSocketedCards(equippedItems);
  const cardMult = 1 + Math.min(MAX_CARD_HP_BONUS, cards * CARD_HP_STEP);
  const combined = Number((baseMult * cardMult).toFixed(3));
  if (isStory) {
    return Math.min(STORY_HP_MULT_CAP, combined);
  }
  return combined;
}
