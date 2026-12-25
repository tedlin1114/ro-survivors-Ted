// Cloud Account Login, Auto-Sync & Guest Save Import UI (Supabase).
import { isLocalDeveloper, isSaveKey, makeBackup, validateBackup, restoreBackup } from './quality-of-life-core.mjs';
import { CLOUD_CONFIG } from './cloud-config.mjs';
import {
  describeImport, recoveryPoints, protectImport,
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
  let status = session ? 'synced' : 'guest'; // guest | synced | dirty | syncing | conflict | offline | stale
  let conflictRow = null;
  let dirtyTimer = null;
  let syncing = false;
  let mutating = false;
  let suppressWatch = false;
  const badges = [];

  const allowLocalSetup = isLocalDeveloper(location.hostname);

  function getConfig() {
    return resolveCloudConfig(CLOUD_CONFIG, allowLocalSetup ? localStorage : null);
  }

  function getClient() {
    return createCloudClient(getConfig());
  }

  function badgeText() {
    if (!session) return '☁️ 雲端帳號';
    const name = session.displayName || '已登入';
    if (status === 'syncing') return `☁️ ${name} · 同步中…`;
    if (status === 'dirty') return `☁️ ${name} · 待同步`;
    if (status === 'conflict') return `⚠️ ${name} · 同步衝突`;
    if (status === 'stale') return `☁️ ${name} · 有雲端新版`;
    if (status === 'offline') return `☁️ ${name} · 離線`;
    return `☁️ ${name} · 已同步`;
  }

  function updateBadges() {
    const text = badgeText();
    for (const b of badges) {
      b.textContent = text;
      b.classList.toggle('ted-cloud-warn', status === 'conflict' || status === 'stale');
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

  async function pushNow({ force = false, silent = false, transaction = false } = {}) {
    if (!session || syncing || (mutating && !transaction)) return false;
    const cfg = getConfig();
    if (!cfg.configured) return false;
    if (!hasLocalCharacters(localStorage) && !force) return false;

    syncing = true;
    status = 'syncing';
    updateBadges();
    try {
      const client = createCloudClient(cfg);
      const payload = makeBackup(localStorage);
      const expectedRevision = force ? null : (session.revision || null);
      const res = await client.pushSave(session, payload, { expectedRevision, force });
      session = res.session;
      saveCloudSession(localStorage, session);
      if (res.conflict) {
        conflictRow = res.row;
        status = 'conflict';
        updateBadges();
        notify('偵測到其他裝置有較新的雲端存檔，請點「雲端帳號」選擇載入或覆蓋。', true);
        return false;
      }
      conflictRow = null;
      status = 'synced';
      updateBadges();
      window.dispatchEvent(new Event('ro-cloud-synced'));
      if (!silent) notify('雲端存檔已同步。');
      return true;
    } catch (err) {
      status = 'offline';
      updateBadges();
      if (!silent) notify(`雲端同步失敗：${err.message}`, true);
      return false;
    } finally {
      syncing = false;
    }
  }

  function scheduleAutoSync() {
    if (!session || suppressWatch || status === 'conflict' || status === 'stale') return;
    status = 'dirty';
    updateBadges();
    clearTimeout(dirtyTimer);
    dirtyTimer = setTimeout(() => { pushNow({ silent: true }); }, 1800);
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
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && status === 'dirty') {
      clearTimeout(dirtyTimer);
      pushNow({ silent: true });
    }
  });
  window.addEventListener('pagehide', () => {
    if (status === 'dirty') {
      clearTimeout(dirtyTimer);
      pushNow({ silent: true });
    }
  });

  function applyPayloadAndReload(payload, newRev, updatedAt, backupGuestFirst = true) {
    suppressWatch = true;
    clearTimeout(dirtyTimer);
    try {
      if (backupGuestFirst) snapshotGuestSave(localStorage);
      restoreBackup(localStorage, payload);
      if (session) {
        session = { ...session, revision: newRev, lastSyncedAt: updatedAt };
        saveCloudSession(localStorage, session);
      }
      location.reload();
    } finally {
      suppressWatch = false;
    }
  }

  async function checkCloudOnBoot() {
    if (!session) return;
    const cfg = getConfig();
    if (!cfg.configured) return;
    try {
      const client = createCloudClient(cfg);
      const { session: fresh, row } = await client.fetchSave(session);
      session = { ...fresh, revision: session.revision ?? 0, lastSyncedAt: session.lastSyncedAt ?? null };
      saveCloudSession(localStorage, session);
      if (row && row.revision > (session.revision ?? 0)) {
        conflictRow = row;
        status = 'stale';
        updateBadges();
        notify('其他裝置有更新的雲端存檔！請點擊「☁️ 雲端帳號」載入最新進度。', true);
      } else {
        status = 'synced';
        updateBadges();
      }
    } catch {
      status = 'offline';
      updateBadges();
    }
  }

  function openModal(initialMode = 'login') {
    const { dialog, body } = modal('雲端帳號與跨裝置同步');
    dialog.classList.add('ted-prog-dialog');

    let mode = initialMode; // 'login' | 'register' | 'setup' | 'resolve'
    let pendingResolution = null; // { cloudRow, localPayload }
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

    async function importSave(payload, expected = session?.revision) {
      if (!session || syncing || mutating || !api.canRestore()) {
        setMsg('請回到首頁或角色選擇畫面，並等候同步完成。', true);
        return;
      }
      const id = session.userId;
      const local = makeBackup(localStorage);
      const unchanged = () => session?.userId === id && loadCloudSession(localStorage)?.userId === id &&
        api.canRestore() && JSON.stringify(makeBackup(localStorage).entries) === JSON.stringify(local.entries);
      mutating = true;
      try {
        validateBackup(JSON.stringify(payload));
        api.validateItems(payload);
        const client = getClient();
        const {session: fresh, row} = await client.fetchSave(session);
        if (fresh !== session && unchanged()) {
          session = fresh;
          saveCloudSession(localStorage, fresh);
        }
        if (!unchanged() || (row?.revision ?? 0) !== (expected ?? 0)) throw Error('存檔已變動，請重新載入後再試。');
        const before = row?.payload ?? local;
        if (!confirm(`帳號 ${session.displayName} · 匯入前會在此裝置保留最多兩份還原點。
目前雲端：${row ? describeImport(before) : '無'}
本機：${describeImport(local)}
匯入後：${describeImport(payload)}
確定覆蓋嗎？`)) return;
        protectImport(localStorage, id, before, local);
        if (!unchanged()) throw Error('本機存檔已變動，請重新操作。');
        setMsg('正在匯入…');
        const result = await client.pushSave(fresh, payload, {expectedRevision: expected, insertOnly: !expected});
        if (result.conflict || !unchanged()) throw Error('帳號或存檔有變動，請重新載入確認雲端版本。');
        session = { ...result.session, revision: session.revision, lastSyncedAt: session.lastSyncedAt };
        applyPayloadAndReload(payload, result.session.revision, result.session.lastSyncedAt, false);
      } catch (err) {
        setMsg(err.message, true);
      } finally {
        mutating = false;
        if (status === 'dirty') scheduleAutoSync();
      }
    }

    function renderResolution(container) {
      const { cloudRow, localPayload } = pendingResolution;
      const localSum = summarizeSavePayload(localPayload);
      const cloudSum = cloudRow?.payload ? summarizeSavePayload(cloudRow.payload) : { count: 0, names: [] };

      const box = el('div', null, 'ted-card-box highlight');
      if (!cloudRow) {
        box.append(
          el('div', `歡迎 ${session.displayName}！偵測到本機有訪客進度`, 'ted-box-title'),
          el('p', `本機訪客存檔共有 ${localSum.count} 位角色：${localSum.names.join('、')}`, 'ted-row-meta'),
          el('p', '是否要直接將目前的訪客進度匯入到這個雲端帳號？（匯入後跨裝置會自動同步）', 'ted-muted')
        );
        const row = el('div', null, 'ted-actions');
        row.append(
          btn('匯入訪客存檔到雲端（推薦）', async () => {
            await importSave(localPayload, 0);
          }, 'ro-btn primary small'),
          btn('略過（保留訪客備份並重新開始）', () => {
            snapshotGuestSave(localStorage);
            pendingResolution = null;
            setMsg('已將原本訪客存檔備份於本機；之後也可隨時從帳號面板匯入。');
            render();
          })
        );
        box.append(row);
      } else {
        box.append(
          el('div', '本機與雲端皆有存檔，請選擇要保留哪一份', 'ted-box-title'),
          el('p', `☁️ 雲端存檔（版本 #${cloudRow.revision} · ${fmtTime(cloudRow.updated_at)}）：${cloudSum.count} 位角色（${cloudSum.names.join('、') || '無'}）`, 'ted-row-meta'),
          el('p', `💻 本機存檔：${localSum.count} 位角色（${localSum.names.join('、') || '無'}）`, 'ted-row-meta'),
          el('p', '選擇載入雲端時，系統會先將目前的本機訪客存檔備份在瀏覽器中以防遺失。', 'ted-muted')
        );
        const row = el('div', null, 'ted-actions');
        row.append(
          btn('載入雲端存檔（推薦）', () => {
            applyPayloadAndReload(cloudRow.payload, cloudRow.revision, cloudRow.updated_at, true);
          }, 'ro-btn primary small'),
          btn('匯入本機存檔覆蓋雲端', async () => {
            await importSave(localPayload, cloudRow.revision);
          })
        );
        box.append(row);
      }
      container.append(box);
    }

    function renderLoggedIn(container) {
      const top = el('div', null, 'ted-prog-bar');
      top.append(
        el('span', `帳號：${session.displayName}`, 'ted-pill dust'),
        el('span', `雲端版本：#${session.revision || 0}`, 'ted-pill'),
        el('span', `最後同步：${fmtTime(session.lastSyncedAt)}`, 'ted-pill')
      );
      container.append(top);

      if ((status === 'conflict' || status === 'stale') && conflictRow) {
        const cSum = summarizeSavePayload(conflictRow.payload);
        const warn = el('div', null, 'ted-card-box highlight');
        warn.append(
          el('div', '⚠️ 偵測到其他裝置有較新的雲端存檔', 'ted-box-title'),
          el('p', `雲端版本 #${conflictRow.revision}（${fmtTime(conflictRow.updated_at)}）· ${cSum.count} 位角色：${cSum.names.join('、')}`, 'ted-row-meta')
        );
        const act = el('div', null, 'ted-actions');
        act.append(
          btn('載入最新雲端存檔（推薦）', () => {
            if (!api.canRestore()) { setMsg('請先回到首頁或角色選擇畫面再載入雲端存檔。', true); return; }
            applyPayloadAndReload(conflictRow.payload, conflictRow.revision, conflictRow.updated_at, true);
          }, 'ro-btn primary small'),
          btn('強制以本機覆蓋雲端', async () => {
            await importSave(makeBackup(localStorage), conflictRow.revision);
          })
        );
        warn.append(act);
        container.append(warn);
      }

      const actionsBox = el('div', null, 'ted-card-box');
      actionsBox.append(
        el('div', '自動同步已開啟', 'ted-box-title'),
        el('p', '每次戰鬥結算、換裝、升星、洗鍊、合卡或配點後會自動同步到雲端；換手機或電腦登入同一帳號即可無縫續玩。', 'ted-muted')
      );

      const btnRow = el('div', null, 'ted-prog-tabs');
      btnRow.append(
        btn('立即同步至雲端', async () => {
          setMsg('同步中…');
          const ok = await pushNow({ force: false });
          if (ok) { setMsg('已同步至雲端！'); render(); }
        }, 'ro-btn primary small'),
        btn('從雲端重新拉取', async () => {
          if (mutating) return setMsg('請等候存檔處理完成。', true);
          try {
            if (!api.canRestore()) throw new Error('請先回到首頁或角色選擇畫面再從雲端載入。');
            setMsg('正在檢查雲端存檔…');
            const client = getClient();
            const { session: fresh, row } = await client.fetchSave(session);
            session = fresh;
            saveCloudSession(localStorage, session);
            if (!row?.payload) { setMsg('雲端尚無存檔，請先點「立即同步至雲端」。', true); return; }
            applyPayloadAndReload(row.payload, row.revision, row.updated_at, true);
          } catch (err) {
            setMsg(err.message, true);
          }
        })
      );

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
          const data = validateBackup(await file.text());
          await importSave(data);
          fileInput.value = '';
        } catch (err) {
          suppressWatch = false;
          setMsg(err.message, true);
        }
      };
      btnRow.append(
        btn('匯入備份檔至雲端', () => fileInput.click())
      );

      try {
        for (const point of recoveryPoints(localStorage, session.userId)) {
          btnRow.append(btn('還原至 ' + fmtTime(point.time) + ' · ' + describeImport(point.payload),
            () => importSave(point.payload)));
        }
      } catch { setMsg('還原點損壞，請先匯出目前存檔。', true); }

      const guestSnap = loadGuestSnapshot(localStorage);
      if (guestSnap) {
        const gSum = summarizeSavePayload(guestSnap);
        btnRow.append(
          btn(`匯入先前訪客進度(${gSum.count}角)`, async () => {
            try {
              if (!api.canRestore()) throw new Error('請先回到首頁或角色選擇畫面再匯入訪客存檔。');
              await importSave(guestSnap);
            } catch (err) {
              suppressWatch = false;
              setMsg(err.message, true);
            }
          })
        );
      }

      btnRow.append(
        btn('登出帳號', async () => {
          if (mutating) return setMsg('請等候存檔處理完成。', true);
          setMsg('正在儲存並登出…');
          if (status === 'dirty') await pushNow({ silent: true });
          try { await getClient().signOut(session); } catch {}
          session = null;
          conflictRow = null;
          status = 'guest';
          saveCloudSession(localStorage, null);
          updateBadges();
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
          const client = getClient();
          const newSession = mode === 'register'
            ? await client.signUp(userInp.value, passInp.value)
            : await client.signIn(userInp.value, passInp.value);

          const { session: fresh, row } = await client.fetchSave(newSession);
          session = fresh;
          if (row) {
            session.revision = row.revision;
            session.lastSyncedAt = row.updated_at;
          }
          saveCloudSession(localStorage, session);
          status = 'synced';
          updateBadges();
          window.dispatchEvent(new Event('ro-cloud-auth-changed'));

          const localPayload = makeBackup(localStorage);
          const localHas = summarizeSavePayload(localPayload).count > 0;

          if (!row && localHas) {
            // New account + local guest progress -> offer 1-click import!
            pendingResolution = { cloudRow: null, localPayload };
            render();
            return;
          }
          if (row && !localHas) {
            // New device with empty local storage -> auto-apply cloud save!
            if (api.canRestore()) {
              applyPayloadAndReload(row.payload, row.revision, row.updated_at, false);
              return;
            }
            conflictRow = row;
            status = 'stale';
            updateBadges();
            setMsg('登入成功！請回到首頁或角色選擇畫面後點擊「載入最新雲端存檔」。');
            render();
            return;
          }
          if (row && localHas) {
            // Both cloud and local have characters -> ask cleanly!
            pendingResolution = { cloudRow: row, localPayload };
            render();
            return;
          }

          setMsg(`已登入 ${session.displayName}！接下來建立角色與遊玩進度都會自動同步到雲端。`);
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
      if (pendingResolution) renderResolution(content);
      else if (session) renderLoggedIn(content);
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
    const user = session.userId;
    mutating = true;
    clearTimeout(dirtyTimer);
    try {
      if (!await pushNow({ silent: true, transaction: true })) throw new Error('請先同步雲端存檔再操作。');
      const expected = session.revision + 1;
      const key = 'ro-survivors.account.v1';
      const before = localStorage.getItem(key);
      const result = await action();
      const { row, session: fresh } = await createCloudClient(getConfig()).fetchSave(
        loadCloudSession(localStorage) ?? session
      );
      if (session?.userId !== user || row?.revision !== expected || localStorage.getItem(key) !== before) {
        throw new Error('操作已送出，請重新載入雲端存檔確認結果。');
      }
      validateBackup(JSON.stringify(row.payload));
      suppressWatch = true;
      localStorage.setItem(key, row.payload.entries[key]);
      session = { ...fresh, revision: row.revision, lastSyncedAt: row.updated_at };
      saveCloudSession(localStorage, session);
      updateBadges();
      window.dispatchEvent(new Event('ro-save-replaced'));
      return result;
    } finally {
      suppressWatch = false;
      mutating = false;
    }
  };

  checkCloudOnBoot();

  return {
    open: openModal,
    canRefine: () => !session || (navigator.onLine && !mutating && !conflictRow && ["synced","dirty","syncing"].includes(status) && loadCloudSession(localStorage)?.userId===session.userId),
    syncNow: () => pushNow({ force: false }),
  };
}
