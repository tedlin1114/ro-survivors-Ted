// Cloud Account Login, Auto-Sync & Guest Save Import UI (Supabase).
import { isLocalDeveloper, isSaveKey, makeBackup, validateBackup, restoreBackup } from './quality-of-life-core.mjs';
import { CLOUD_CONFIG } from './cloud-config.mjs';
import {
  describeImport, recoveryPoints, protectImport, autoRecovery, sameSave, CLOUD_SESSION_KEY,
  CLOUD_OVERRIDE_KEY,
  resolveCloudConfig,
  loadCloudSession,
  saveCloudSession,
  summarizeSavePayload,
  hasLocalCharacters,
  snapshotGuestSave,
  loadGuestSnapshot,
  createCloudClient,
} from './cloud-sync-core.mjs';

let executeAccountMutation;
export function runCloudAccountMutation(action) {
  if (!executeAccountMutation) throw new Error('雲端功能尚未就緒。');
  return executeAccountMutation(action);
}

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

function fmtTime(iso) {
  if (!iso) return '尚未同步';
  try {
    return new Date(iso).toLocaleString('zh-TW', { hour12: false });
  } catch {
    return iso;
  }
}

export function initCloudSync(api, modal, notify) {
  let session = loadCloudSession(localStorage);
  let status = session ? 'syncing' : 'guest';
  let conflictRow;
  let lastCloud = null;
  let unconfirmed = null;
  let needsCheck = !!session;
  let dirtyTimer;
  let dirtySince;
  let failures = 0;
  let syncing = false;
  let mutating = false;
  let suppressWatch = false;
  let pending = !!session?.pendingSync;
  let queueWarning = false;
  let refreshPanel;
  const badges = [];

  const allowLocalSetup = isLocalDeveloper(location.hostname);

  function getConfig() {
    return resolveCloudConfig(CLOUD_CONFIG, allowLocalSetup ? localStorage : null);
  }

  function current() {
    const stored = loadCloudSession(localStorage);
    if (!session || !stored || stored.userId !== session.userId || stored.loginId !== session.loginId ||
        stored.revision !== session.revision || stored.needsChoice !== session.needsChoice ||
        (!session.loginId && stored.accessToken !== session.accessToken)) return false;
    // A social feature may already have rotated this login's token.
    if (stored.accessToken !== session.accessToken) session = stored;
    return true;
  }

  function persist(patch) {
    if (!current()) throw Error('帳號或存檔版本已變動，請重新整理。');
    const next = { ...session, ...patch };
    saveCloudSession(localStorage, next);
    session = next;
  }

  function getClient() {
    return createCloudClient(getConfig(), undefined, (original, fresh) => {
      if (!current() || session.accessToken !== original.accessToken || session.userId !== fresh.userId ||
          session.revision !== original.revision) throw Error('登入狀態已變動，請重新整理。');
      // Persist a rotated refresh token even when the following save request fails.
      if (fresh !== original) persist({ accessToken: fresh.accessToken, refreshToken: fresh.refreshToken, expiresAt: fresh.expiresAt });
    });
  }

  function badgeText() {
    if (!session) return '☁️ 雲端帳號';
    const name = session.displayName || '已登入';
    if (status === 'syncing') return `☁️ ${name} · 同步中…`;
    if (status === 'dirty') return `☁️ ${name} · 待同步`;
    if (status === 'conflict') return `⚠️ ${name} · 同步衝突`;
    if (status === 'changed') return '⚠️ 帳號或版本已變動，請重新整理';
    if (status === 'retry') return `☁️ ${name} · 等待重試`;
    if (status === 'offline') return `☁️ ${name} · 離線${pending ? '待同步' : ''}`;
    return `☁️ ${name} · 已同步`;
  }

  function updateBadges() {
    const text = badgeText();
    for (const b of badges) {
      b.textContent = text;
      b.classList.toggle('ted-cloud-warn', ['conflict', 'changed', 'retry', 'offline'].includes(status));
      b.classList.toggle('ted-cloud-ok', !!session && status === 'synced');
    }
  }

  function mountCloudButton(parent, id) {
    if (!parent) return;
    let b = document.getElementById(id);
    if (!b) {
      b = btn(badgeText(), () => openModal('login'));
      b.id = id;
      parent.prepend(b);
    }
    b.onclick = () => openModal('login');
    if (!badges.includes(b)) badges.push(b);
    updateBadges();
  }

  function show(state) {
    status = state;
    updateBadges();
    if (session) refreshPanel?.();
  }

  function stopIfChanged() {
    if (current()) return false;
    clearTimeout(dirtyTimer);
    show('changed');
    return true;
  }

  // One durable queue entry per active login. The game keys already contain
  // the latest payload, so the session only needs a marker and its base revision.
  function markPending() {
    pending = true;
    if (session.pendingSync) return;
    try {
      persist({ pendingSync: true });
      queueWarning = false;
    } catch {
      if (!queueWarning) notify('無法保存待同步標記，請在離開前手動同步。', true);
      queueWarning = true;
    }
  }

  function schedule(delay = 1800) {
    clearTimeout(dirtyTimer);
    if (!session || syncing || mutating || stopIfChanged()) return;
    if (session.needsChoice && !needsCheck) return show('conflict');
    if (navigator.onLine === false) return show('offline');
    if (!pending && !needsCheck) return show('synced');
    show(failures ? 'retry' : 'dirty');
    dirtyTimer = setTimeout(() => {
      if (needsCheck) checkCloudOnBoot();
      else pushNow({ silent: true });
    }, delay);
  }

  function scheduleAutoSync() {
    if (!session || suppressWatch || stopIfChanged()) return;
    markPending();
    // Keep the debounce bounded during continuous play. Local writes must
    // neither postpone a backed-off retry nor force an earlier one.
    if (failures) return;
    const now = Date.now();
    dirtySince ??= now;
    schedule(Math.max(0, Math.min(1800, 10000 - (now - dirtySince))));
  }

  function conflict(row) {
    conflictRow = row;
    needsCheck = false;
    failures = 0;
    try { persist({ needsChoice: true }); }
    catch {
      // Never resume uploads just because storage could not record the conflict.
      if (stopIfChanged()) return;
      notify('無法保存衝突狀態，請先匯出本機存檔並重新整理。', true);
      needsCheck = true;
      failures = 1;
      return;
    }
    show('conflict');
    notify('本機與雲端存檔不同，已暫停自動同步。請到「雲端帳號」比較進度。', true);
  }

  function remember(payload) {
    try { autoRecovery(localStorage, session.userId, payload); }
    catch { notify('無法建立自動還原點，請檢查本機空間或匯出備份。', true); }
  }

  function accept(row, dirty = false) {
    persist({ revision: row.revision, lastSyncedAt: row.updated_at, pendingSync: dirty, needsChoice: false });
    lastCloud = row.payload;
    unconfirmed = null;
    conflictRow = undefined;
    pending = dirty;
    if (!dirty) dirtySince = undefined;
    needsCheck = false;
    failures = 0;
    show(dirty ? 'dirty' : 'synced');
  }

  function resume() {
    if (!session || syncing || mutating || stopIfChanged()) return;
    if (needsCheck || pending || session.needsChoice) {
      schedule(failures ? Math.min(60000, 2000 * 2 ** Math.min(failures - 1, 5)) : 1800);
    } else show('synced');
  }

  async function pushNow({ silent = false, transaction = false } = {}) {
    if (!session || syncing || (mutating && !transaction) || stopIfChanged() || session.needsChoice || conflictRow !== undefined) return false;
    if (!hasLocalCharacters(localStorage)) {
      failures = 0;
      if (pending) show('dirty');
      if (!silent) notify('本機沒有角色，已暫停上傳。', true);
      return false;
    }
    markPending();
    clearTimeout(dirtyTimer);
    if (navigator.onLine === false) { show('offline'); return false; }
    syncing = true;
    dirtySince = undefined;
    show('syncing');
    const previousAttempt = unconfirmed;
    try {
      const payload = makeBackup(localStorage);
      const base = session.revision ?? 0;
      if (lastCloud && !sameSave(lastCloud, payload)) remember(lastCloud);
      unconfirmed = payload;
      const res = await getClient().pushSave(session, payload, { expectedRevision: base });
      if (stopIfChanged()) return false;
      // A lost response can leave our exact upload on the server already.
      if (res.conflict && !(res.row?.revision > base && sameSave(res.row.payload, payload)) &&
          !(res.row?.revision === base + 1 && sameSave(res.row.payload, previousAttempt))) {
        conflict(res.row);
        return false;
      }
      const dirty = !sameSave(res.row.payload, makeBackup(localStorage));
      if (!lastCloud) remember(res.row.payload);
      accept(res.row, dirty);
      if (dirty) return false;
      window.dispatchEvent(new Event('ro-cloud-synced'));
      if (!silent) notify('雲端存檔已同步。');
      return true;
    } catch (err) {
      if (stopIfChanged()) return false;
      failures++;
      if (!silent || failures === 1) notify(`雲端同步失敗，已保留本機進度，將自動重試。${err.message}`, true);
      return false;
    } finally {
      syncing = false;
      resume();
    }
  }

  // Watch all writes to game save keys for seamless automatic cloud sync.
  const origSetItem = Storage.prototype.setItem;
  const origRemoveItem = Storage.prototype.removeItem;
  if (!window.__tedCloudStoragePatched) {
    window.__tedCloudStoragePatched = true;
    Storage.prototype.setItem = function patchedSet(k, v) {
      origSetItem.call(this, k, v);
      if (this === localStorage && isSaveKey(k)) scheduleAutoSync();
    };
    Storage.prototype.removeItem = function patchedRemove(k) {
      origRemoveItem.call(this, k);
      if (this === localStorage && isSaveKey(k)) scheduleAutoSync();
    };
  }
  window.addEventListener('ro-save-replaced', () => scheduleAutoSync());
  function flush() {
    if (!session || syncing || mutating || stopIfChanged()) return;
    if (needsCheck) checkCloudOnBoot();
    else if (pending) pushNow({ silent: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && status === 'dirty') flush();
    else if (!document.hidden && status === 'offline') flush();
  });
  window.addEventListener('pagehide', () => { if (status === 'dirty') flush(); });
  window.addEventListener('online', () => { if (pending || needsCheck) flush(); else resume(); });
  window.addEventListener('offline', () => {
    if (session && !syncing && !mutating && !session.needsChoice && !stopIfChanged()) {
      clearTimeout(dirtyTimer);
      show('offline');
    }
  });
  window.addEventListener('storage', e => {
    if (session && (e.key === CLOUD_SESSION_KEY || e.key === null)) stopIfChanged();
  });

  function applyPayloadAndReload(payload, row) {
    if (!current() || !api.canRestore()) throw Error('請確認帳號並回到首頁或角色選擇畫面。');
    api.validateItems(payload);
    suppressWatch = true;
    clearTimeout(dirtyTimer);
    try {
      restoreBackup(localStorage, payload);
      accept(row);
      location.reload();
    } finally {
      suppressWatch = false;
    }
  }

  async function checkCloudOnBoot() {
    if (!session || syncing || mutating || stopIfChanged()) return;
    if (navigator.onLine === false) return show('offline');
    clearTimeout(dirtyTimer);
    syncing = true;
    show('syncing');
    try {
      const { row } = await getClient().fetchSave(session);
      if (stopIfChanged()) return;
      needsCheck = false;
      failures = 0;
      const base = session.revision ?? 0;
      if (row && row.revision >= base && sameSave(row.payload, makeBackup(localStorage))) {
        accept(row);
      } else if (session.needsChoice || (row?.revision ?? 0) !== base) {
        conflict(row);
      } else {
        lastCloud = row?.payload ?? null;
      }
    } catch (err) {
      if (stopIfChanged()) return;
      needsCheck = true;
      failures++;
      if (failures === 1) notify(`無法檢查雲端存檔，稍後將自動重試。${err.message}`, true);
    } finally {
      syncing = false;
      resume();
    }
  }

  function openModal(initialMode = 'login') {
    const { dialog, body } = modal('雲端帳號與跨裝置同步');
    dialog.classList.add('ted-prog-dialog');

    let mode = initialMode; // 'login' | 'register' | 'setup'
    refreshPanel = render;
    dialog.addEventListener('close', () => { if (refreshPanel === render) refreshPanel = null; });
    const feedback = el('p', '', 'ted-prog-msg');
    feedback.setAttribute('role', 'status');
    const content = el('div');
    body.append(feedback, content);

    function setMsg(text, isError = false) {
      feedback.textContent = text;
      feedback.className = isError ? 'ted-prog-msg error' : 'ted-prog-msg ok';
    }

    function renderConfigForm(container) {
      const cfg = getConfig();
      const box = el('div', null, 'ted-card-box');
      box.append(
        el('div', 'Supabase 雲端資料庫連線設定', 'ted-box-title'),
        el('p', '請填入你的 Supabase Project URL 與 Anon / Publishable Key（可永久寫入 custom/cloud-config.mjs，或暫存於本瀏覽器測試）。', 'ted-muted')
      );
      const urlInput = el('input', null, 'ted-input ted-full');
      urlInput.placeholder = 'https://xxxxx.supabase.co';
      urlInput.value = cfg.supabaseUrl;
      const keyInput = el('input', null, 'ted-input ted-full');
      keyInput.placeholder = 'eyJhbGciOi... 或 sb_publishable_...';
      keyInput.value = cfg.supabaseAnonKey;

      const saveBtn = btn('儲存並測試連線', async () => {
        let u = urlInput.value.trim();
        const k = keyInput.value.trim();
        if (!u || !k) { setMsg('請完整填寫 Supabase Project URL 與 Key。', true); return; }
        if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
        try {
          const parsed = new URL(u);
          if (parsed.protocol !== 'https:') throw new Error('必須使用 https:// 開頭的 Supabase Project URL。');
          u = parsed.origin;
        } catch (err) {
          setMsg(`Project URL 格式不正確（應類似 https://xxxxx.supabase.co）：${err.message}`, true);
          return;
        }
        saveBtn.disabled = true;
        setMsg('正在測試 Supabase 連線…');
        try {
          const testCfg = resolveCloudConfig({ supabaseUrl: u, supabaseAnonKey: k });
          if (!testCfg.configured) throw new Error('Supabase Project URL 或 Key 格式無效。');
          const info = await createCloudClient(testCfg).checkConnection();
          localStorage.setItem(CLOUD_OVERRIDE_KEY, JSON.stringify({ supabaseUrl: u, supabaseAnonKey: k }));
          if (!info.autoconfirm) {
            setMsg('連線成功！但偵測到 Supabase 尚未關閉「Confirm email」，建議至 Auth -> Providers -> Email 關閉，或註冊時改填真實 Email。', true);
          } else {
            setMsg('Supabase 連線測試成功！現在可以直接註冊或登入帳號。');
          }
          mode = 'register';
          render();
        } catch (err) {
          setMsg(err.message, true);
        } finally {
          saveBtn.disabled = false;
        }
      }, 'ro-btn primary small');
      box.append(
        el('div', 'Project URL：', 'ted-row-meta'), urlInput,
        el('div', 'Anon / Publishable Key：', 'ted-row-meta'), keyInput,
        el('div', null, 'ted-actions')
      );
      box.lastChild.append(saveBtn);
      container.append(box);
    }

    // Pull, file import, conflict resolution and rollback all use the same
    // recheck, confirmation and recovery path. Never retry a destructive choice.
    async function replaceSave(payload = null, expected = conflictRow?.revision ?? (conflictRow === null ? 0 : session?.revision)) {
      if (!current() || syncing || mutating || !api.canRestore()) {
        setMsg('請確認登入狀態、回到首頁或角色選擇畫面，並等候同步完成。', true);
        return;
      }
      const local = makeBackup(localStorage);
      const unchanged = () => current() && api.canRestore() && sameSave(makeBackup(localStorage), local);
      mutating = true;
      clearTimeout(dirtyTimer);
      try {
        setMsg('正在檢查雲端存檔…');
        const client = getClient();
        const { row } = await client.fetchSave(session);
        if (!unchanged()) throw Error('帳號或本機存檔已變動，請重新操作。');
        if ((row?.revision ?? 0) !== (expected ?? 0) || (conflictRow && !sameSave(conflictRow.payload, row?.payload))) {
          conflict(row);
          throw Error('雲端版本已變動，請重新比較進度。');
        }
        const target = payload ?? row?.payload;
        if (!target) throw Error('雲端尚無存檔。');
        validateBackup(JSON.stringify(target));
        api.validateItems(target);
        if (!confirm(`帳號 ${session.displayName} · 本機最多保留兩份還原點。
目前雲端：${row ? '#' + row.revision + ' ' + describeImport(row.payload) : '無'}
目前本機：${describeImport(local)}
套用後：${describeImport(target)}
${payload ? '確定以此進度覆蓋雲端與本機嗎？' : '確定載入雲端進度並覆蓋本機嗎？'}`)) {
          setMsg('已取消。');
          return;
        }
        const backups = [];
        if (payload && row) backups.push(row.payload);
        if (local.entries['ro-survivors.characters.v1'] && local.entries['ro-survivors.account.v1']) backups.push(local);
        if (backups.length) protectImport(localStorage, session.userId, ...backups);
        if (!unchanged()) throw Error('本機存檔已變動，請重新操作。');
        if (!payload) {
          if (session.revision === 0) snapshotGuestSave(localStorage);
          applyPayloadAndReload(target, row);
          return;
        }
        setMsg('正在匯入…');
        // Reconcile a lost response or a failed local restore before the next upload.
        needsCheck = true;
        const result = await client.pushSave(session, payload, { expectedRevision: expected });
        if (!current()) throw Error('登入狀態已變動，請重新整理。');
        if (result.conflict || !unchanged()) {
          conflict(result.row);
          throw Error('存檔有變動，請重新比較進度。');
        }
        applyPayloadAndReload(payload, result.row);
      } catch (err) {
        setMsg(err.message, true);
      } finally {
        mutating = false;
        resume();
      }
    }

    function renderLoggedIn(container) {
      const top = el('div', null, 'ted-prog-bar');
      top.append(
        el('span', badgeText(), 'ted-pill dust'),
        el('span', `本機基準版本：#${session.revision || 0}`, 'ted-pill'),
        el('span', `最後同步：${fmtTime(session.lastSyncedAt)}`, 'ted-pill')
      );
      container.append(top);
      if (status === 'changed') {
        container.append(btn('重新整理', () => location.reload()));
        return;
      }

      if (session.needsChoice && conflictRow !== undefined) {
        const cloud = conflictRow;
        const local = makeBackup(localStorage);
        const warn = el('div', null, 'ted-card-box highlight');
        warn.append(
          el('div', '⚠️ 請比較進度並選擇要保留的存檔', 'ted-box-title'),
          el('p', `本機：${describeImport(local)}`, 'ted-row-meta'),
          el('p', cloud ? `雲端 #${cloud.revision}（${fmtTime(cloud.updated_at)}）：${describeImport(cloud.payload)}` : '雲端尚無存檔。', 'ted-row-meta'),
          el('p', '自動同步已暫停。關閉視窗後仍可回來選擇。', 'ted-muted')
        );
        const act = el('div', null, 'ted-actions');
        if (cloud) act.append(btn('載入雲端存檔', () => replaceSave(null, cloud.revision)));
        if (summarizeSavePayload(local).count) act.append(btn(cloud ? '以本機覆蓋雲端' : '匯入本機進度到雲端',
          () => replaceSave(makeBackup(localStorage), cloud?.revision ?? 0)));
        warn.append(act);
        container.append(warn);
      }

      const actionsBox = el('div', null, 'ted-card-box');
      actionsBox.append(
        el('div', pending ? '本機有尚未上傳的進度' : '雲端同步', 'ted-box-title'),
        el('p', '離線時保留最新本機進度，恢復連線後自動同步。失敗時會逐步延長重試間隔，最長一分鐘。發生衝突時會等你選擇存檔。', 'ted-muted'),
        el('p', '本機最多保留兩份還原點。同步前會定期備份上一份雲端進度，手動覆蓋前也會先備份。', 'ted-muted')
      );

      const btnRow = el('div', null, 'ted-prog-tabs');
      if (!session.needsChoice) {
        btnRow.append(
          btn(pending || failures ? '立即重試' : '立即同步至雲端', async () => {
            if (needsCheck) {
              await checkCloudOnBoot();
              if (needsCheck || !pending || session?.needsChoice) return setMsg(badgeText(), status !== 'synced');
            }
            const ok = await pushNow();
            setMsg(ok ? '已同步至雲端！' : badgeText(), !ok);
          }, 'ro-btn primary small'),
          btn('從雲端重新拉取', () => replaceSave())
        );
      } else if (needsCheck) btnRow.append(btn('重新檢查雲端版本', checkCloudOnBoot));

      // Import local JSON backup or saved Guest snapshot into this cloud account
      const fileInput = el('input');
      fileInput.type = 'file';
      fileInput.accept = '.json,application/json';
      fileInput.hidden = true;
      fileInput.onchange = async () => {
        try {
          if (!api.canRestore()) throw new Error('請先回到首頁或角色選擇畫面再匯入存檔。');
          const file = fileInput.files[0];
          if (!file) return;
          const user = session;
          const data = validateBackup(await file.text());
          if (user !== session || !current()) throw Error('帳號或存檔已變動，請重新選擇檔案。');
          await replaceSave(data);
          fileInput.value = '';
        } catch (err) {
          setMsg(err.message, true);
        }
      };
      btnRow.append(
        btn('匯入備份檔至雲端', () => fileInput.click())
      );

      try {
        for (const point of recoveryPoints(localStorage, session.userId)) {
          btnRow.append(btn('還原至 ' + fmtTime(point.time) + ' · ' + describeImport(point.payload),
            () => replaceSave(point.payload)));
        }
      } catch { setMsg('還原點損壞，請先匯出目前存檔。', true); }

      const guestSnap = loadGuestSnapshot(localStorage);
      if (guestSnap) {
        const gSum = summarizeSavePayload(guestSnap);
        btnRow.append(
          btn(`匯入先前訪客進度(${gSum.count}角)`, async () => {
            try {
              if (!api.canRestore()) throw new Error('請先回到首頁或角色選擇畫面再匯入訪客存檔。');
              await replaceSave(guestSnap);
            } catch (err) {
              setMsg(err.message, true);
            }
          })
        );
      }

      btnRow.append(
        btn('登出帳號', async () => {
          if (!current() || mutating || syncing) return setMsg('請確認登入狀態並等候同步完成。', true);
          if (pending && !session.needsChoice) await pushNow({ silent: true });
          if (!current()) return;
          if ((pending || session.needsChoice) && !confirm('還有未同步的進度。登出會停止重試並保留本機存檔，確定登出嗎？')) return;
          const previous = session;
          try {
            if (pending && hasLocalCharacters(localStorage)) protectImport(localStorage, session.userId, makeBackup(localStorage));
            saveCloudSession(localStorage, null);
          } catch (err) { return setMsg(err.message, true); }
          clearTimeout(dirtyTimer);
          session = null;
          conflictRow = undefined;
          lastCloud = null;
          unconfirmed = null;
          pending = needsCheck = false;
          dirtySince = undefined;
          failures = 0;
          show('guest');
          try { void getClient().signOut(previous); } catch {}
          window.dispatchEvent(new Event('ro-cloud-auth-changed'));
          setMsg('已登出雲端帳號（本機保留目前進度）。');
          render();
        })
      );

      actionsBox.append(btnRow, fileInput);
      container.append(actionsBox);
    }

    function renderAuth(container) {
      const cfg = getConfig();
      if (!allowLocalSetup && !cfg.configured) {
        container.append(el('p', '雲端帳號目前無法使用。', 'ted-muted'));
        return;
      }
      if (allowLocalSetup && (!cfg.configured || mode === 'setup')) {
        renderConfigForm(container);
        if (cfg.configured) {
          container.append(btn('返回登入／註冊', () => { mode = 'login'; render(); }));
        }
        return;
      }

      const tabs = el('div', null, 'ted-prog-tabs');
      const tLogin = btn('登入帳號', () => { mode = 'login'; setMsg(''); render(); });
      const tReg = btn('註冊新帳號', () => { mode = 'register'; setMsg(''); render(); });
      tLogin.classList.toggle('active', mode === 'login');
      tReg.classList.toggle('active', mode === 'register');
      tabs.append(tLogin, tReg);

      const form = el('form', null, 'ted-card-box');
      const userInp = el('input', null, 'ted-input ted-full');
      userInp.name = 'username';
      userInp.autocomplete = 'username';
      userInp.placeholder = '輸入帳號（3～24 碼英數）或 Email';
      const passInp = el('input', null, 'ted-input ted-full');
      passInp.type = 'password';
      passInp.name = 'password';
      passInp.autocomplete = mode === 'register' ? 'new-password' : 'current-password';
      passInp.placeholder = '密碼（至少 6 碼）';

      form.append(
        el('div', '帳號或 Email：', 'ted-row-meta'), userInp,
        el('div', '密碼：', 'ted-row-meta'), passInp
      );

      let pass2Inp = null;
      if (mode === 'register') {
        pass2Inp = el('input', null, 'ted-input ted-full');
        pass2Inp.type = 'password';
        pass2Inp.autocomplete = 'new-password';
        pass2Inp.placeholder = '再次輸入密碼確認';
        form.append(el('div', '確認密碼：', 'ted-row-meta'), pass2Inp);
      }

      const submitBtn = el('button', mode === 'register' ? '建立雲端帳號' : '登入並同步', 'ro-btn primary');
      submitBtn.type = 'submit';
      const foot = el('div', null, 'ted-actions');
      foot.append(submitBtn);
      form.append(foot);

      form.onsubmit = async e => {
        e.preventDefault();
        try {
          if (mode === 'register' && passInp.value !== pass2Inp.value) {
            throw new Error('兩次輸入的密碼不一致。');
          }
          submitBtn.disabled = true;
          setMsg(mode === 'register' ? '正在建立帳號…' : '正在登入並檢查雲端存檔…');
          const client = createCloudClient(getConfig());
          const newSession = mode === 'register'
            ? await client.signUp(userInp.value, passInp.value)
            : await client.signIn(userInp.value, passInp.value);

          const { session: fresh, row } = await client.fetchSave(newSession);
          if (session || loadCloudSession(localStorage)) throw Error('其他視窗已登入，請重新整理。');
          const local = makeBackup(localStorage);
          const localHas = summarizeSavePayload(local).count > 0;
          const identical = sameSave(local, row?.payload);
          const needsChoice = !identical && (!!row || localHas);
          const next = { ...fresh, needsChoice, revision: identical ? row.revision : 0, lastSyncedAt: identical ? row.updated_at : null };
          saveCloudSession(localStorage, next);
          session = next;
          conflictRow = needsChoice ? row : undefined;
          lastCloud = identical ? row.payload : null;
          show(needsChoice ? 'conflict' : 'synced');
          window.dispatchEvent(new Event('ro-cloud-auth-changed'));
          if (row && !identical && !localHas && api.canRestore() && sameSave(local, makeBackup(localStorage))) {
            if (local.entries['ro-survivors.account.v1'] && local.entries['ro-survivors.characters.v1']) {
              protectImport(localStorage, session.userId, local);
            }
            applyPayloadAndReload(row.payload, row);
            return;
          }
          setMsg(needsChoice ? '已登入，請先選擇存檔。' : `已登入 ${session.displayName}！`);
          render();
        } catch (err) {
          setMsg(err.message, true);
        } finally {
          submitBtn.disabled = false;
        }
      };

      const note = el(
        'p',
        '提示：支援直接輸入英文帳號或 Email；同一個帳號在手機、平板或電腦瀏覽器登入即可共用存檔並自動同步。',
        'ted-muted'
      );
      container.append(tabs, form, note);
      if (allowLocalSetup) {
        container.append(btn('變更 Supabase 連線設定', () => { mode = 'setup'; render(); }));
      }
    }

    function render() {
      content.replaceChildren();
      if (session) renderLoggedIn(content);
      else renderAuth(content);
    }

    render();
  }

  // Mount buttons on splash & lobby
  mountCloudButton(document.getElementById('sp-top'), 'ted-cloud-home');
  mountCloudButton(document.getElementById('lobby-actions'), 'ted-cloud-lobby');

  // Intercept splash screen's built-in "進入" / "建立帳號" tabs & character-select "建立帳號" in standalone mode
  if (api?.offline?.()) {
    const intercept = (selector, mode) => {
      const node = document.querySelector(selector);
      if (!node) return;
      node.addEventListener('click', e => {
        e.preventDefault();
        e.stopImmediatePropagation();
        openModal(mode);
      }, true);
    };
    intercept('[data-sp-tab="login"]', 'login');
    intercept('[data-sp-tab="register"]', 'register');
    intercept('#pb-register', 'register');
  }

  executeAccountMutation = async action => {
    if (!session || mutating || syncing) throw new Error('雲端存檔正在處理，請稍候再試。');
    if (api.game?.() && api.game().state !== 'over') throw new Error('請先結束戰鬥。');
    if (!current() || session.needsChoice) throw Error('請先確認雲端存檔。');
    mutating = true;
    clearTimeout(dirtyTimer);
    try {
      if (!await pushNow({ silent: true, transaction: true })) throw new Error('請先同步雲端存檔再操作。');
      if (pending || !current()) throw Error('帳號或存檔有變動，請先同步。');
      const expected = session.revision + 1;
      const key = 'ro-survivors.account.v1';
      const before = localStorage.getItem(key);
      needsCheck = true;
      const result = await action();
      if (!current()) throw Error('帳號已變動，請重新整理。');
      const { row } = await getClient().fetchSave(session);
      if (!current() || row?.revision !== expected || localStorage.getItem(key) !== before) {
        throw new Error('操作已送出，請重新載入雲端存檔確認結果。');
      }
      suppressWatch = true;
      localStorage.setItem(key, row.payload.entries[key]);
      accept(row, !sameSave(row.payload, makeBackup(localStorage)));
      window.dispatchEvent(new Event('ro-save-replaced'));
      return result;
    } finally {
      suppressWatch = false;
      mutating = false;
      resume();
    }
  };

  checkCloudOnBoot();

  return {
    open: openModal,
    canRefine: () => !session || (navigator.onLine && !mutating && !session.needsChoice && ["synced","dirty","syncing"].includes(status) && current()),
    syncNow: () => pushNow(),
  };
}
