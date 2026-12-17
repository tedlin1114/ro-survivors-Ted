// Daily Seed Challenge, Shareable Challenge Code & Leaderboard UI (mobile-portrait friendly, zero extra cost).
import { CLOUD_CONFIG } from './cloud-config.mjs';
import { loadCloudSession, resolveCloudConfig } from './cloud-sync-core.mjs';
import {
  MAX_CUSTOM_MODIFIERS,
  SEED_DIFFICULTIES,
  SEED_MODIFIERS,
  SEED_STAGES,
  SEED_STORAGE_KEY,
  combineModifierEffects,
  compareSeedEntries,
  decodeChallengeCode,
  encodeChallengeCode,
  formatSeedDuration,
  generateDailySeedChallenge,
  normalizeSeedStore,
  recordLocalSeedRun,
  scoreSeedRun,
  utc8DateKey,
} from './seed-challenge-core.mjs';

const JOB_LABELS_ZH = {
  swordsman: '劍士', knight: '騎士', crusader: '十字軍', lord_knight: '騎士領主', paladin: '聖殿十字軍',
  mage: '法師', wizard: '巫師', sage: '賢者', high_wizard: '超魔導師', professor: '智者',
  archer: '弓箭手', hunter: '獵人', bard: '吟遊詩人', dancer: '舞孃', sniper: '神射手', clown: '搞笑藝人', gypsy: '冷豔舞姬',
  acolyte: '服事', priest: '祭司', monk: '武僧', high_priest: '神官', champion: '武術宗師',
  thief: '盜賊', assassin: '刺客', rogue: '流氓', assassin_cross: '十字刺客', stalker: '神行太保',
  merchant: '商人', blacksmith: '鐵匠', alchemist: '鍊金術師', whitesmith: '神工匠', creator: '創造者',
  taekwon: '跆拳少年', star_gladiator: '拳聖', soul_linker: '悟靈士', ninja: '忍者', gunslinger: '神槍手',
};

function jobLabel(id) {
  return JOB_LABELS_ZH[id] || id || '冒險者';
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

export function loadLocalSeedStore() {
  try {
    const raw = globalThis.localStorage?.getItem(SEED_STORAGE_KEY);
    return normalizeSeedStore(raw ? JSON.parse(raw) : null);
  } catch {
    return normalizeSeedStore(null);
  }
}

export function saveLocalSeedStore(store) {
  try {
    globalThis.localStorage?.setItem(SEED_STORAGE_KEY, JSON.stringify(normalizeSeedStore(store)));
  } catch {}
}

function getAuthContext() {
  const cfg = resolveCloudConfig(CLOUD_CONFIG);
  const session = loadCloudSession();
  if (!cfg.configured || !session?.accessToken || !session?.userId) return null;
  return {
    baseUrl: cfg.supabaseUrl.replace(/\/+$/, ''),
    anonKey: cfg.supabaseAnonKey,
    accessToken: session.accessToken,
    userId: session.userId,
    username: session.username || session.email?.split('@')[0] || '玩家',
  };
}

export async function fetchDailySeedLeaderboard(dateKey = utc8DateKey(), limit = 25) {
  const auth = getAuthContext();
  if (!auth) {
    return { status: 'guest', rows: [], message: '登入雲端帳號即可檢視並上傳今日全服排行榜。' };
  }
  try {
    const url = `${auth.baseUrl}/rest/v1/daily_seed_scores?date_key=eq.${encodeURIComponent(dateKey)}&select=user_id,username,char_name,job,char_level,stage_id,challenge_code,score,cleared,clear_sec,kills,score_mult,updated_at&order=score.desc,cleared.desc,clear_sec.asc,kills.desc&limit=${limit}`;
    const res = await fetch(url, {
      headers: {
        apikey: auth.anonKey,
        Authorization: `Bearer ${auth.accessToken}`,
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      if (res.status === 404 || text.includes('PGRST205') || text.includes('42P01') || text.includes('daily_seed_scores')) {
        return { status: 'not_migrated', rows: [], message: '雲端排行榜資料表尚未啟用（請執行 supabase/schema-seed-challenge.sql），目前顯示本機紀錄。' };
      }
      return { status: 'error', rows: [], message: `排行榜暫時無法連線（HTTP ${res.status}），目前顯示本機紀錄。` };
    }
    const rows = await res.json();
    return { status: 'ok', rows: Array.isArray(rows) ? rows : [], currentUserId: auth.userId, message: '' };
  } catch {
    return { status: 'offline', rows: [], message: '目前處於離線狀態，顯示本機最佳紀錄。' };
  }
}

export async function submitDailySeedScore(result) {
  if (!result?.eligibleForLeaderboard) return { uploaded: false, reason: 'ineligible' };
  const auth = getAuthContext();
  if (!auth) return { uploaded: false, reason: 'guest' };
  try {
    const res = await fetch(`${auth.baseUrl}/rest/v1/rpc/submit_daily_seed_score`, {
      method: 'POST',
      headers: {
        apikey: auth.anonKey,
        Authorization: `Bearer ${auth.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        p_date_key: result.dateKey,
        p_username: auth.username,
        p_char_name: result.charName || auth.username,
        p_job: result.job,
        p_char_level: result.level,
        p_stage_id: result.stageId,
        p_challenge_code: result.code,
        p_score: result.score,
        p_cleared: result.cleared,
        p_clear_sec: result.clearSec,
        p_kills: result.kills,
        p_score_mult: result.scoreMult,
      }),
    });
    if (!res.ok) {
      return { uploaded: false, reason: `http_${res.status}` };
    }
    const data = await res.json().catch(() => ({}));
    return { uploaded: true, improved: Boolean(data?.improved) };
  } catch {
    return { uploaded: false, reason: 'network' };
  }
}

let stylesAdded = false;
function ensureStyles() {
  if (stylesAdded || typeof document === 'undefined') return;
  stylesAdded = true;
  const s = document.createElement('style');
  s.id = 'ted-seed-styles';
  s.textContent = `
    #ted-seed-overlay{position:fixed;inset:0;z-index:35;background:rgba(8,12,24,.72);display:none;align-items:center;justify-content:center;padding:12px}
    #ted-seed-overlay.open{display:flex}
    .ted-seed-win{width:min(620px,96vw);max-height:90vh;display:flex;flex-direction:column;background:linear-gradient(180deg,#1c2742,#121a2e);color:#edf3ff;border:2px solid #5c82c4;border-radius:14px;box-shadow:0 16px 48px rgba(0,0,0,.65);overflow:hidden}
    .ted-seed-head{display:flex;align-items:center;justify-content:space-between;padding:12px 16px;background:linear-gradient(90deg,#263a66,#1d2c4f);border-bottom:1px solid rgba(130,170,240,.3)}
    .ted-seed-head b{font-size:16px}
    .ted-seed-tabs{display:flex;gap:6px;padding:10px 14px 0;border-bottom:1px solid rgba(130,170,240,.2)}
    .ted-seed-tab{flex:1;padding:8px 6px;border:1px solid rgba(130,170,240,.28);border-bottom:none;border-radius:8px 8px 0 0;background:rgba(255,255,255,.05);color:#b9cdf5;font-weight:700;font-size:13px;cursor:pointer}
    .ted-seed-tab.active{background:#2a4273;color:#fff;border-color:#78a6f5}
    .ted-seed-body{padding:14px;overflow-y:auto;display:flex;flex-direction:column;gap:12px;font-size:13.5px}
    .ted-seed-card{padding:12px;border-radius:10px;border:1px solid rgba(120,165,235,.35);background:rgba(255,255,255,.04);display:flex;flex-direction:column;gap:8px}
    .ted-seed-row{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
    .ted-seed-code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;padding:4px 9px;border-radius:6px;background:rgba(0,0,0,.35);border:1px solid rgba(140,180,255,.35);color:#9ee8ff;letter-spacing:.4px}
    .ted-seed-mods{display:flex;flex-wrap:wrap;gap:6px}
    .ted-seed-mod{padding:5px 9px;border-radius:8px;background:rgba(255,196,86,.13);border:1px solid rgba(255,204,102,.42);color:#ffe8ad;font-size:12.5px}
    .ted-seed-mod small{display:block;color:#d6c7a0;font-size:11.5px}
    .ted-seed-actions{display:flex;gap:8px;flex-wrap:wrap}
    .ted-seed-actions .ro-btn{flex:1;min-width:120px}
    .ted-seed-input{width:100%;box-sizing:border-box;padding:9px 11px;border-radius:8px;border:1px solid rgba(130,170,240,.45);background:rgba(7,12,24,.7);color:#fff;font-family:ui-monospace,monospace;font-size:14px}
    .ted-seed-select{padding:7px 9px;border-radius:8px;border:1px solid rgba(130,170,240,.45);background:#10192e;color:#fff;font-size:13px}
    .ted-seed-mod-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:6px}
    .ted-seed-mod-pick{text-align:left;padding:7px 9px;border-radius:8px;border:1px solid rgba(130,170,240,.28);background:rgba(255,255,255,.04);color:#d7e5ff;cursor:pointer;font-size:12.5px}
    .ted-seed-mod-pick.on{border-color:#ffd36e;background:rgba(255,204,102,.18);color:#fff4d1}
    .ted-seed-mod-pick small{display:block;opacity:.8;font-size:11px;margin-top:2px}
    .ted-seed-err{color:#ff9494;font-size:12.5px}
    .ted-seed-ok{color:#86f5b9;font-size:12.5px}
    .ted-seed-table{width:100%;border-collapse:collapse;font-size:12.5px}
    .ted-seed-table th,.ted-seed-table td{padding:7px 6px;border-bottom:1px solid rgba(130,170,240,.18);text-align:left}
    .ted-seed-table th{color:#9eb8e8;font-weight:700;font-size:12px}
    .ted-seed-table tr.is-me{background:rgba(82,224,148,.16);color:#d8ffe9;font-weight:700}
    .ted-seed-note{font-size:12px;color:#b2c7ee;line-height:1.45}

    #ted-seed-hud{position:fixed;left:12px;top:108px;z-index:22;pointer-events:none;display:none;padding:5px 12px;border-radius:999px;background:rgba(16,28,50,.88);border:1px solid rgba(120,210,255,.55);color:#d9f3ff;font-size:12px;font-weight:700;box-shadow:0 3px 12px rgba(0,0,0,.45);white-space:nowrap;max-width:calc(100vw - 24px);overflow:hidden;text-overflow:ellipsis}
    #ted-seed-hud.show{display:block}

    .ted-seed-result{margin:10px 0;padding:12px 14px;border-radius:10px;border:1px solid rgba(110,220,175,.55);background:linear-gradient(180deg,rgba(18,42,38,.92),rgba(12,26,34,.95));color:#e6fff3;font-size:13px;display:flex;flex-direction:column;gap:6px;text-align:left}
    .ted-seed-result-score{font-size:20px;font-weight:900;color:#7dffbe}
    @media (max-width: 560px){
      .ted-seed-win{width:98vw;max-height:92vh;border-radius:12px}
      .ted-seed-mod-grid{grid-template-columns:1fr 1fr}
      .ted-seed-table th:nth-child(4),.ted-seed-table td:nth-child(4){display:none}
    }
  `;
  document.head.appendChild(s);
}

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    return true;
  } catch {
    return false;
  }
}

export function setSeedBattleHud(challenge) {
  if (typeof document === 'undefined') return;
  ensureStyles();
  let el = document.getElementById('ted-seed-hud');
  if (!challenge) {
    if (el) el.className = '';
    return;
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'ted-seed-hud';
    document.body.appendChild(el);
  }
  const modsText = challenge.effects.modifiers.map(m => m.name).join('・') || '無詞綴';
  const tag = challenge.mode === 'daily' ? `🌱 每日種子 ${challenge.dateKey}` : `🌱 挑戰碼 ${challenge.code}`;
  el.textContent = `${tag} · ${challenge.stageName} · ${modsText}（${challenge.effects.scoreMult.toFixed(2)}×）`;
  el.className = 'show';
}

export function clearSeedBattleHud() {
  setSeedBattleHud(null);
}

export function settleSeedChallengeRun({
  challenge,
  cleared,
  clearSec,
  runLength,
  kills,
  bossesKilled,
  job,
  charName,
  level,
  cheated = false,
}) {
  const result = scoreSeedRun({
    challenge,
    cleared,
    clearSec,
    runLength,
    kills,
    bossesKilled,
    job,
    charName,
    level,
    cheated,
  });
  const prevStore = loadLocalSeedStore();
  const { store, isNewBest } = recordLocalSeedRun(prevStore, result);
  saveLocalSeedStore(store);

  const uploadPromise = result.eligibleForLeaderboard
    ? submitDailySeedScore(result)
    : Promise.resolve({ uploaded: false, reason: result.cheated ? 'cheated' : 'custom' });

  return { result, isNewBest, uploadPromise };
}

export function mountSeedResultIntoGameOver(settlement) {
  if (typeof document === 'undefined' || !settlement?.result) return;
  ensureStyles();
  const { result, isNewBest, uploadPromise } = settlement;
  const host = document.querySelector('#gameover .ro-body') || document.querySelector('#gameover');
  if (!host) return;
  host.querySelector('.ted-seed-result')?.remove();
  const box = document.createElement('div');
  box.className = 'ted-seed-result';
  const title = result.mode === 'daily' ? `🌱 每日種子挑戰結算（${result.dateKey}）` : `🌱 自訂種子挑戰結算`;
  const badge = isNewBest ? ' · 🏆 今日新高！' : '';
  const statusHint = result.cheated
    ? '偵測到自動掛機／開發模式，本次成績不計入排行榜'
    : result.mode === 'daily'
      ? '正在同步今日排行榜…'
      : '自訂挑戰碼成績已記錄至本機歷史';

  box.innerHTML = `
    <div><b>${esc(title)}${badge}</b></div>
    <div class="ted-seed-result-score">${result.score.toLocaleString()} 分 <small style="font-size:12px;color:#bdebd6">（倍率 ${result.scoreMult.toFixed(2)}× · ${result.cleared ? '通關' : '未通關'} · ${formatSeedDuration(result.clearSec)} · 擊殺 ${result.kills}）</small></div>
    <div class="ted-seed-row">
      <span class="ted-seed-code">${esc(result.code)}</span>
      <button type="button" class="ro-btn small" data-copy-seed-res="1">複製成績與挑戰碼</button>
    </div>
    <div class="ted-seed-note" data-seed-upload-status="1">${esc(statusHint)}</div>
  `;
  const copyBtn = box.querySelector('[data-copy-seed-res]');
  if (copyBtn) {
    copyBtn.onclick = async () => {
      const share = `【RO Survivors 種子挑戰】${result.stageName}｜${result.score.toLocaleString()} 分（${result.cleared ? '通關' : '未通關'} ${formatSeedDuration(result.clearSec)} / 擊殺 ${result.kills}）\n挑戰碼：${result.code}`;
      const ok = await copyText(share);
      copyBtn.textContent = ok ? '已複製！' : '複製失敗';
      setTimeout(() => { copyBtn.textContent = '複製成績與挑戰碼'; }, 1600);
    };
  }
  host.prepend(box);

  uploadPromise?.then(up => {
    const st = box.querySelector('[data-seed-upload-status]');
    if (!st || result.cheated || result.mode !== 'daily') return;
    if (up?.uploaded) {
      st.textContent = up.improved ? '✓ 已上傳並刷新雲端今日排行榜！' : '✓ 雲端排行榜已保留你更高的今日紀錄。';
    } else if (up?.reason === 'guest') {
      st.textContent = '本機紀錄已保存；登入雲端帳號後即可上傳至今日排行榜。';
    } else {
      st.textContent = '本機紀錄已保存（雲端排行榜暫未連線或資料表尚未初始化）。';
    }
  });
}

export function openSeedChallengeModal({ character, onLaunch }) {
  if (typeof document === 'undefined') return;
  ensureStyles();

  let overlay = document.getElementById('ted-seed-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'ted-seed-overlay';
    document.body.appendChild(overlay);
    overlay.addEventListener('pointerdown', e => {
      if (e.target === overlay) close();
    });
  }

  let activeTab = 'daily';
  let pasteText = '';
  let customStage = SEED_STAGES[0].id;
  let customDiff = 'normal';
  let customMods = ['iron_horde', 'swift_swarm'];
  let customSeed = (Math.floor(Math.random() * 0xFFFFFFFE) + 1) >>> 0;
  let toastMsg = '';
  let lbCache = null;

  const close = () => {
    overlay.classList.remove('open');
  };

  const launchChallenge = (challenge) => {
    close();
    if (typeof onLaunch === 'function') onLaunch(challenge);
  };

  const render = () => {
    const todayKey = utc8DateKey();
    const daily = generateDailySeedChallenge(todayKey);
    const store = loadLocalSeedStore();
    const todayBest = store.dailyBest[todayKey] || null;

    let bodyHtml = '';
    if (activeTab === 'daily') {
      const modsHtml = daily.effects.modifiers
        .map(m => `<div class="ted-seed-mod"><b>${esc(m.name)}</b> (+${Math.round(m.scoreBonus * 100)}%)<small>${esc(m.desc)}</small></div>`)
        .join('');
      const bestHtml = todayBest
        ? `<div class="ted-seed-row"><span>今日個人最佳：<b>${todayBest.score.toLocaleString()} 分</b>（${todayBest.cleared ? '通關' : '未通關'} · ${formatSeedDuration(todayBest.clearSec)} · 擊殺 ${todayBest.kills}）</span></div>`
        : `<div class="ted-seed-note">今日尚未挑戰。全體玩家今日使用完全相同的隨機種子、地圖與詞綴，並保留正常戰鬥掉寶與經驗！</div>`;

      bodyHtml = `
        <div class="ted-seed-card">
          <div class="ted-seed-row">
            <b>📅 今日種子：${esc(daily.dateKey)}（UTC+8）</b>
            <span class="ted-seed-code">${esc(daily.code)}</span>
          </div>
          <div class="ted-seed-row">
            <span>今日地圖：<b>${esc(daily.stageName)}</b></span>
            <span>計分倍率：<b>${daily.effects.scoreMult.toFixed(2)}×</b></span>
          </div>
          <div class="ted-seed-mods">${modsHtml}</div>
          ${bestHtml}
          <div class="ted-seed-actions">
            <button type="button" class="ro-btn primary" data-seed-launch-daily="1">開始今日挑戰</button>
            <button type="button" class="ro-btn" data-seed-copy-daily="1">複製今日挑戰碼</button>
          </div>
          ${toastMsg ? `<div class="ted-seed-ok">${esc(toastMsg)}</div>` : ''}
        </div>
        <div class="ted-seed-note">
          計分公式：<code>(擊殺×10 ＋ 頭目×1500 ＋ 通關速刷加分) × 詞綴倍率</code>。種子挑戰不覆蓋一般遠征續局存檔；開啟本機自動掛機之場次不入榜。
        </div>
      `;
    } else if (activeTab === 'custom') {
      const parsed = pasteText.trim() ? decodeChallengeCode(pasteText) : null;
      const customCode = encodeChallengeCode({
        stageId: customStage,
        seed: customSeed,
        modifierIds: customMods,
        difficultyId: customDiff,
      });
      const customEffects = combineModifierEffects(customMods, customDiff);
      const customStageObj = SEED_STAGES.find(s => s.id === customStage) || SEED_STAGES[0];

      bodyHtml = `
        <div class="ted-seed-card">
          <b>📋 貼上朋友的挑戰碼</b>
          <input class="ted-seed-input" data-seed-paste="1" value="${esc(pasteText)}" placeholder="貼上 ROS1-... 挑戰碼，例如 ${esc(daily.code)}" />
          ${parsed && !parsed.ok ? `<div class="ted-seed-err">${esc(parsed.error)}</div>` : ''}
          ${parsed && parsed.ok ? `
            <div class="ted-seed-ok">✓ 解析成功：${esc(parsed.challenge.stageName)} · ${esc(parsed.challenge.effects.difficulty.label)} · ${parsed.challenge.effects.modifiers.map(m => esc(m.name)).join('・') || '無詞綴'}（${parsed.challenge.effects.scoreMult.toFixed(2)}×）</div>
            <div class="ted-seed-actions">
              <button type="button" class="ro-btn primary" data-seed-launch-parsed="1">使用此挑戰碼開打</button>
            </div>
          ` : ''}
        </div>

        <div class="ted-seed-card">
          <div class="ted-seed-row">
            <b>🛠️ 自訂生成分享挑戰碼</b>
            <button type="button" class="ro-btn small" data-seed-reroll="1">🎲 換一組種子</button>
          </div>
          <div class="ted-seed-row">
            <label>地圖：
              <select class="ted-seed-select" data-seed-stage="1">
                ${SEED_STAGES.map(s => `<option value="${s.id}"${s.id === customStage ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}
              </select>
            </label>
            <label>難度：
              <select class="ted-seed-select" data-seed-diff="1">
                ${SEED_DIFFICULTIES.map(d => `<option value="${d.id}"${d.id === customDiff ? ' selected' : ''}>${esc(d.label)} (+${Math.round(d.scoreBonus * 100)}%)</option>`).join('')}
              </select>
            </label>
          </div>
          <div class="ted-seed-note">選擇詞綴（最多 ${MAX_CUSTOM_MODIFIERS} 條，目前 ${customMods.length}/${MAX_CUSTOM_MODIFIERS}，總倍率 <b>${customEffects.scoreMult.toFixed(2)}×</b>）：</div>
          <div class="ted-seed-mod-grid">
            ${SEED_MODIFIERS.map(m => {
              const on = customMods.includes(m.id);
              return `<button type="button" class="ted-seed-mod-pick${on ? ' on' : ''}" data-seed-mod="${m.id}"><b>${esc(m.name)}</b> (+${Math.round(m.scoreBonus * 100)}%)<small>${esc(m.desc)}</small></button>`;
            }).join('')}
          </div>
          <div class="ted-seed-row">
            <span class="ted-seed-code">${esc(customCode)}</span>
            <span>倍率 <b>${customEffects.scoreMult.toFixed(2)}×</b></span>
          </div>
          <div class="ted-seed-actions">
            <button type="button" class="ro-btn primary" data-seed-launch-custom="1">以自訂種子開打</button>
            <button type="button" class="ro-btn" data-seed-copy-custom="1">複製分享碼</button>
          </div>
          ${toastMsg ? `<div class="ted-seed-ok">${esc(toastMsg)}</div>` : ''}
        </div>
      `;
    } else {
      // Leaderboard tab
      const localDailyRows = Object.values(store.dailyBest)
        .filter(r => r.dateKey === todayKey)
        .sort(compareSeedEntries);

      let tableHtml = '';
      if (!lbCache) {
        tableHtml = '<div class="ted-seed-note">正在讀取今日排行榜…</div>';
      } else if (lbCache.status === 'ok' && lbCache.rows.length > 0) {
        tableHtml = `<table class="ted-seed-table">
          <thead><tr><th>#</th><th>角色 / 玩家</th><th>職業</th><th>時間</th><th>分數</th></tr></thead>
          <tbody>${lbCache.rows.map((r, idx) => `
            <tr class="${r.user_id && r.user_id === lbCache.currentUserId ? 'is-me' : ''}">
              <td>${idx + 1}</td>
              <td>${esc(r.char_name || r.username)}</td>
              <td>${esc(jobLabel(r.job))}</td>
              <td>${r.cleared ? '✓ ' : ''}${formatSeedDuration(r.clear_sec)}</td>
              <td><b>${Number(r.score || 0).toLocaleString()}</b></td>
            </tr>`).join('')}
          </tbody>
        </table>`;
      } else if (lbCache.status === 'ok') {
        tableHtml = '<div class="ted-seed-note">今日還沒有人上榜，快搶下今日第一名！</div>';
      } else {
        const localHtml = localDailyRows.length
          ? `<table class="ted-seed-table">
              <thead><tr><th>#</th><th>角色</th><th>職業</th><th>時間</th><th>分數</th></tr></thead>
              <tbody>${localDailyRows.map((r, idx) => `
                <tr class="is-me">
                  <td>${idx + 1}</td>
                  <td>${esc(r.charName)}</td>
                  <td>${esc(jobLabel(r.job))}</td>
                  <td>${r.cleared ? '✓ ' : ''}${formatSeedDuration(r.clearSec)}</td>
                  <td><b>${Number(r.score || 0).toLocaleString()}</b></td>
                </tr>`).join('')}
              </tbody>
            </table>`
          : '<div class="ted-seed-note">今日尚未有本機挑戰紀錄。</div>';
        tableHtml = `<div class="ted-seed-note">${esc(lbCache.message)}</div>${localHtml}`;
      }

      bodyHtml = `
        <div class="ted-seed-card">
          <div class="ted-seed-row">
            <b>🏆 今日種子排行榜（${esc(todayKey)} · ${esc(daily.stageName)}）</b>
            <button type="button" class="ro-btn small" data-seed-refresh-lb="1">重新整理</button>
          </div>
          ${tableHtml}
        </div>
      `;
    }

    overlay.innerHTML = `
      <div class="ted-seed-win">
        <div class="ted-seed-head">
          <b>🌱 每日種子挑戰＆排行榜${character?.name ? ` · ${esc(character.name)}` : ''}</b>
          <button type="button" class="ro-btn small" data-seed-close="1">關閉</button>
        </div>
        <div class="ted-seed-tabs">
          <button type="button" class="ted-seed-tab${activeTab === 'daily' ? ' active' : ''}" data-seed-tab="daily">今日挑戰</button>
          <button type="button" class="ted-seed-tab${activeTab === 'custom' ? ' active' : ''}" data-seed-tab="custom">挑戰碼／自訂</button>
          <button type="button" class="ted-seed-tab${activeTab === 'leaderboard' ? ' active' : ''}" data-seed-tab="leaderboard">今日排行榜</button>
        </div>
        <div class="ted-seed-body">${bodyHtml}</div>
      </div>
    `;

    overlay.querySelector('[data-seed-close]').onclick = close;
    overlay.querySelectorAll('[data-seed-tab]').forEach(btn => {
      btn.onclick = () => {
        activeTab = btn.dataset.seedTab;
        toastMsg = '';
        render();
        if (activeTab === 'leaderboard' && !lbCache) loadLb();
      };
    });

    const launchDailyBtn = overlay.querySelector('[data-seed-launch-daily]');
    if (launchDailyBtn) launchDailyBtn.onclick = () => launchChallenge(daily);

    const copyDailyBtn = overlay.querySelector('[data-seed-copy-daily]');
    if (copyDailyBtn) {
      copyDailyBtn.onclick = async () => {
        const ok = await copyText(daily.code);
        toastMsg = ok ? `已複製今日挑戰碼：${daily.code}` : '無法存取剪貼簿，請手動複製挑戰碼。';
        render();
      };
    }

    const pasteInp = overlay.querySelector('[data-seed-paste]');
    if (pasteInp) {
      pasteInp.oninput = () => {
        pasteText = pasteInp.value;
        const pos = pasteInp.selectionStart;
        render();
        const nextInp = overlay.querySelector('[data-seed-paste]');
        if (nextInp) {
          nextInp.focus();
          try { nextInp.setSelectionRange(pos, pos); } catch {}
        }
      };
    }

    const launchParsedBtn = overlay.querySelector('[data-seed-launch-parsed]');
    if (launchParsedBtn) {
      launchParsedBtn.onclick = () => {
        const res = decodeChallengeCode(pasteText);
        if (res.ok) launchChallenge(res.challenge);
      };
    }

    const stageSel = overlay.querySelector('[data-seed-stage]');
    if (stageSel) stageSel.onchange = () => { customStage = stageSel.value; render(); };

    const diffSel = overlay.querySelector('[data-seed-diff]');
    if (diffSel) diffSel.onchange = () => { customDiff = diffSel.value; render(); };

    const rerollBtn = overlay.querySelector('[data-seed-reroll]');
    if (rerollBtn) rerollBtn.onclick = () => { customSeed = (Math.floor(Math.random() * 0xFFFFFFFE) + 1) >>> 0; toastMsg = ''; render(); };

    overlay.querySelectorAll('[data-seed-mod]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.seedMod;
        if (customMods.includes(id)) customMods = customMods.filter(x => x !== id);
        else if (customMods.length < MAX_CUSTOM_MODIFIERS) customMods = [...customMods, id];
        render();
      };
    });

    const launchCustomBtn = overlay.querySelector('[data-seed-launch-custom]');
    if (launchCustomBtn) {
      launchCustomBtn.onclick = () => {
        const code = encodeChallengeCode({ stageId: customStage, seed: customSeed, modifierIds: customMods, difficultyId: customDiff });
        const parsed = decodeChallengeCode(code);
        if (parsed.ok) launchChallenge(parsed.challenge);
      };
    }

    const copyCustomBtn = overlay.querySelector('[data-seed-copy-custom]');
    if (copyCustomBtn) {
      copyCustomBtn.onclick = async () => {
        const code = encodeChallengeCode({ stageId: customStage, seed: customSeed, modifierIds: customMods, difficultyId: customDiff });
        const ok = await copyText(code);
        toastMsg = ok ? `已複製自訂挑戰碼：${code}` : '無法存取剪貼簿，請手動複製挑戰碼。';
        render();
      };
    }

    const refreshLbBtn = overlay.querySelector('[data-seed-refresh-lb]');
    if (refreshLbBtn) refreshLbBtn.onclick = () => { lbCache = null; render(); loadLb(); };
  };

  const loadLb = async () => {
    lbCache = await fetchDailySeedLeaderboard(utc8DateKey(), 25);
    if (activeTab === 'leaderboard' && overlay.classList.contains('open')) render();
  };

  overlay.classList.add('open');
  render();
}
