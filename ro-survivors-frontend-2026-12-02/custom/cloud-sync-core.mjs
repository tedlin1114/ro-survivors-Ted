// Zero-dependency Supabase Auth + PostgREST Cloud Save client (pure & unit-testable).
import { makeBackup, validateBackup, restoreBackup } from './quality-of-life-core.mjs';

export const CLOUD_SESSION_KEY = 'ro-survivors-ted.cloud-session.v1';
export const CLOUD_OVERRIDE_KEY = 'ro-survivors-ted.cloud-config.v1';
export const GUEST_BACKUP_KEY = 'ro-survivors-ted.guest-backup.v1';

export function normalizeAccountInput(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) throw new Error('請輸入帳號或 Email。');
  if (trimmed.includes('@')) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) throw new Error('Email 格式不正確。');
    const email = trimmed.toLowerCase();
    return { email, displayName: email.split('@')[0] };
  }
  if (!/^[a-zA-Z0-9_-]{3,24}$/.test(trimmed)) {
    throw new Error('帳號需為 3～24 碼英數字、底線（_）或連字號（-），或直接填寫完整 Email。');
  }
  const slug = trimmed.toLowerCase();
  return { email: `${slug}@users.ro-ted.app`, displayName: trimmed };
}

export function validatePassword(password) {
  const pwd = String(password ?? '');
  if (pwd.length < 6) throw new Error('密碼至少需要 6 個字元。');
  if (pwd.length > 72) throw new Error('密碼長度不可超過 72 個字元。');
  return pwd;
}

export function resolveCloudConfig(defaultCfg, storage = null) {
  let override = null;
  try {
    const raw = storage?.getItem?.(CLOUD_OVERRIDE_KEY);
    if (raw) override = JSON.parse(raw);
  } catch {}
  let url = String(override?.supabaseUrl || defaultCfg?.supabaseUrl || '').trim();
  if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
  try {
    if (url) {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:') url = parsed.origin;
    }
  } catch {}
  url = url.replace(/\/+$/, '');
  const anonKey = String(override?.supabaseAnonKey || defaultCfg?.supabaseAnonKey || '').trim();
  const table = String(defaultCfg?.table || 'player_saves');
  return {
    supabaseUrl: url,
    supabaseAnonKey: anonKey,
    table,
    configured: Boolean(url && anonKey && /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(url)),
  };
}

export function loadCloudSession(storage) {
  try {
    const raw = storage?.getItem?.(CLOUD_SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || typeof s.accessToken !== 'string' || !s.accessToken || typeof s.userId !== 'string' || !s.userId ||
        !Number.isSafeInteger(s.revision ?? 0) || (s.revision ?? 0) < 0) return null;
    return s;
  } catch {
    return null;
  }
}

// Online features also refresh tokens. A late refresh must never resurrect a
// signed-out account or revert a revision / queued write saved in the meantime.
const refreshSource = new WeakMap();
export function saveCloudSession(storage, session) {
  const source = refreshSource.get(session);
  if (source) {
    const current = loadCloudSession(storage);
    if (!current || current.userId !== source.userId || current.accessToken !== source.accessToken ||
        current.loginId !== source.loginId) throw Error('登入狀態已變動，請重新整理。');
    session = { ...current, accessToken: session.accessToken, refreshToken: session.refreshToken, expiresAt: session.expiresAt };
  }
  if (!session) storage.removeItem(CLOUD_SESSION_KEY);
  else storage.setItem(CLOUD_SESSION_KEY, JSON.stringify(session));
}

export function summarizeSavePayload(payload) {
  if (!payload?.entries) return { chars: [], count: 0, names: [] };
  try {
    const chars = JSON.parse(payload.entries['ro-survivors.characters.v1'] ?? '[]');
    if (!Array.isArray(chars)) return { chars: [], count: 0, names: [] };
    return {
      chars,
      count: chars.length,
      names: chars.map(c => `${c.name}(Lv.${c.level ?? 1})`),
    };
  } catch {
    return { chars: [], count: 0, names: [] };
  }
}

export function hasLocalCharacters(storage) {
  try {
    const data = makeBackup(storage);
    return summarizeSavePayload(data).count > 0;
  } catch {
    return false;
  }
}

export function snapshotGuestSave(storage) {
  try {
    const data = makeBackup(storage);
    if (summarizeSavePayload(data).count > 0) {
      storage.setItem(GUEST_BACKUP_KEY, JSON.stringify(data));
      return true;
    }
  } catch {}
  return false;
}

export function loadGuestSnapshot(storage) {
  try {
    const raw = storage?.getItem?.(GUEST_BACKUP_KEY);
    if (!raw) return null;
    return validateBackup(raw);
  } catch {
    return null;
  }
}

async function parseError(res) {
  let body = null;
  try { body = await res.json(); } catch {}
  const msg = body?.error_description || body?.msg || body?.message || body?.hint || `HTTP ${res.status}`;
  if (/invalid login credentials/i.test(msg)) return '帳號或密碼錯誤。';
  if (/user already registered|already been registered/i.test(msg)) return '此帳號已被註冊，請直接登入或換一個帳號。';
  if (/email not confirmed/i.test(msg)) return '此專案尚未關閉 Email 驗證（請至 Supabase Auth 設定關閉 Confirm email，或先完成收信驗證）。';
  if (/password.*at least/i.test(msg)) return '密碼強度不足，請使用至少 6 個字元。';
  if (/rate limit/i.test(msg)) return '操作過於頻繁，請稍候再試。';
  return msg;
}

function toSession(authData, fallbackDisplay = '') {
  const user = authData?.user ?? {};
  if (!user.id || !authData?.access_token) throw Error('登入資料不完整，請重新登入。');
  const expiresIn = Number(authData?.expires_in) || 3600;
  return {
    loginId: globalThis.crypto?.randomUUID?.() ?? String(Date.now()),
    accessToken: authData.access_token,
    refreshToken: authData.refresh_token,
    expiresAt: Date.now() + expiresIn * 1000,
    userId: user.id,
    email: user.email || '',
    displayName: user.user_metadata?.display_name || fallbackDisplay || (user.email || '').split('@')[0] || '玩家',
    revision: 0,
    lastSyncedAt: null,
  };
}

export function createCloudClient(config, fetchImpl = globalThis.fetch.bind(globalThis), beforeSaveRequest = null) {
  if (!config?.configured) {
    throw new Error('尚未設定 Supabase 連線資訊（supabaseUrl 與 supabaseAnonKey）。');
  }
  const base = config.supabaseUrl;
  const key = config.supabaseAnonKey;
  const table = config.table || 'player_saves';

  const authHeaders = token => {
    const headers = { apikey: key, 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    else if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
    return headers;
  };

  async function safeFetch(url, opts) {
    try {
      return await fetchImpl(url, { ...opts, signal: globalThis.AbortSignal?.timeout?.(20000) });
    } catch (err) {
      throw new Error(`無法連線到 Supabase（${err?.message || '網路或快取被阻擋'}）。請確認 Project URL 正確，並重新整理網頁套用最新版快取。`);
    }
  }

  async function checkConnection() {
    const res = await safeFetch(`${base}/auth/v1/settings`, {
      method: 'GET',
      headers: authHeaders(),
    });
    if (!res.ok) throw new Error(`連線測試失敗（${await parseError(res)}），請確認 Project URL 與 Anon / Publishable Key 正確。`);
    const data = await res.json().catch(() => ({}));
    return {
      ok: true,
      emailEnabled: data?.external?.email !== false,
      autoconfirm: data?.mailer_autoconfirm === true,
    };
  }

  async function signUp(accountInput, password) {
    const { email, displayName } = normalizeAccountInput(accountInput);
    const pwd = validatePassword(password);
    const res = await safeFetch(`${base}/auth/v1/signup`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ email, password: pwd, data: { display_name: displayName } }),
    });
    if (!res.ok) throw new Error(await parseError(res));
    const data = await res.json();
    if (!data?.access_token) {
      throw new Error('帳號已建立，但 Supabase 要求 Email 驗證。請在 Supabase Dashboard -> Authentication -> Providers -> Email 關閉「Confirm email」，或收信驗證後再登入。');
    }
    return toSession(data, displayName);
  }

  async function signIn(accountInput, password) {
    const { email, displayName } = normalizeAccountInput(accountInput);
    const pwd = validatePassword(password);
    const res = await safeFetch(`${base}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ email, password: pwd }),
    });
    if (!res.ok) throw new Error(await parseError(res));
    const data = await res.json();
    return toSession(data, displayName);
  }

  async function refreshSession(session) {
    if (!session?.refreshToken) throw new Error('登入憑證已過期，請重新登入。');
    const res = await safeFetch(`${base}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ refresh_token: session.refreshToken }),
    });
    if (!res.ok) throw new Error('登入已過期，請重新登入。');
    const data = await res.json();
    const next = toSession(data, session.displayName);
    if (next.userId !== session.userId) throw Error('登入帳號不符，請重新登入。');
    const fresh = { ...session, accessToken: next.accessToken, refreshToken: next.refreshToken, expiresAt: next.expiresAt };
    refreshSource.set(fresh, session);
    return fresh;
  }

  async function ensureFreshSession(session) {
    if (!session) return null;
    if (Date.now() < (session.expiresAt ?? 0) - 60_000) return session;
    return refreshSession(session);
  }

  async function signOut(session) {
    if (!session?.accessToken) return;
    try {
      await safeFetch(`${base}/auth/v1/logout`, {
        method: 'POST',
        headers: authHeaders(session.accessToken),
      });
    } catch {}
  }

  function checkedRow(rows, userId) {
    if (!Array.isArray(rows) || rows.length > 1) throw Error('雲端存檔回應格式不正確。');
    if (!rows.length) return null;
    const row = rows[0];
    if (row?.user_id !== userId || !Number.isSafeInteger(row.revision) || row.revision < 1 || !row.payload) {
      throw Error('雲端帳號或存檔版本不符。');
    }
    validateBackup(JSON.stringify(row.payload));
    return row;
  }

  async function fetchSave(session) {
    const fresh = await ensureFreshSession(session);
    beforeSaveRequest?.(session, fresh);
    const url = `${base}/rest/v1/${encodeURIComponent(table)}?user_id=eq.${encodeURIComponent(fresh.userId)}&select=user_id,username,revision,payload,updated_at`;
    const res = await safeFetch(url, { method: 'GET', headers: authHeaders(fresh.accessToken) });
    if (!res.ok) throw new Error(`讀取雲端存檔失敗：${await parseError(res)}`);
    return { session: fresh, row: checkedRow(await res.json(), fresh.userId) };
  }

  async function pushSave(session, payload, { expectedRevision = session.revision } = {}) {
    validateBackup(JSON.stringify(payload));
    const revision = expectedRevision ?? 0;
    if (!Number.isSafeInteger(revision) || revision < 0) throw Error('存檔版本無效。');
    const fresh = await ensureFreshSession(session);
    beforeSaveRequest?.(session, fresh);
    // Never upsert. Even a confirmed overwrite is conditional on the reviewed revision.
    const path = `${base}/rest/v1/${encodeURIComponent(table)}`;
    const filter = `?user_id=eq.${encodeURIComponent(fresh.userId)}&revision=eq.${revision}`;
    const data = { username: fresh.displayName, revision: revision + 1, payload };
    if (!revision) data.user_id = fresh.userId;
    const res = await safeFetch(revision ? path + filter : path, {
      method: revision ? 'PATCH' : 'POST',
      headers: { ...authHeaders(fresh.accessToken), Prefer: 'return=representation' },
      body: JSON.stringify(data),
    });
    const collision = !revision && res.status === 409;
    if (!res.ok && !collision) throw new Error(`同步雲端存檔失敗：${await parseError(res)}`);
    const saved = collision ? null : checkedRow(await res.json(), fresh.userId);
    if (!saved) {
      const latest = await fetchSave(fresh);
      return { conflict: true, ...latest };
    }
    if (saved.revision !== revision + 1 || !sameSave(saved.payload, payload)) {
      throw Error('雲端回傳的存檔與上傳內容不符。');
    }
    return {
      conflict: false,
      session: { ...fresh, revision: saved.revision, lastSyncedAt: saved.updated_at },
      row: saved,
    };
  }

  function applyCloudPayload(storage, payload, { backupGuestFirst = true } = {}) {
    if (backupGuestFirst) snapshotGuestSave(storage);
    restoreBackup(storage, payload);
  }

  return {
    checkConnection,
    signUp,
    signIn,
    refreshSession,
    ensureFreshSession,
    signOut,
    fetchSave,
    pushSave,
    applyCloudPayload,
  };
}

// Backup timestamps and Postgres JSONB key ordering do not identify progress.
export function sameSave(a, b) {
  if (!a?.entries || !b?.entries) return false;
  const keys = Object.keys(a.entries);
  return keys.length === Object.keys(b.entries).length && keys.every(k => a.entries[k] === b.entries[k]);
}

export function describeImport(payload) {
  const { names, chars } = summarizeSavePayload(payload);
  let account;
  try { account = JSON.parse(payload.entries['ro-survivors.account.v1'] ?? '{}') ?? {}; }
  catch { return '帳戶資料無法讀取，請先匯出備份。'; }
  const wins = chars.reduce((sum, ch) => sum + (Number(ch.record?.wins) || 0), 0);
  const tower = account.trialTower?.best ?? 0;
  const trials = Object.keys(account.advancedTrials ?? {}).length;
  return `${names.length} 位角色（${names.join('、') || '無角色'}） · 勝利 ${wins} 次 · 已解鎖第 ${account.ngUnlocked ?? 1} 周目 · 試煉塔 ${tower} 層 · 特殊試煉 ${trials} 項 · 卡塵 ${account.cardDust ?? 0} · 裝備 ${account.inventory?.length ?? 0} · 卡普拉 ${account.kafra ?? 0}`;
}

const recoveryKey = id => 'ro-survivors-ted.recovery.v1.' + id;
export function recoveryPoints(storage, id) {
  if (!id) return [];
  const records = JSON.parse(storage.getItem(recoveryKey(id)) || '[]');
  return records.map(item => ({ time: item.time, payload: validateBackup(JSON.stringify(item.payload)) }));
}

export function protectImport(storage, id, ...payloads) {
  if (!id) throw Error('請重新登入');
  const previous = recoveryPoints(storage, id);
  const records = [];
  for (const point of [...payloads.map(payload => ({time: Date.now(), payload})), ...previous]) {
    if (records.length === 2) break;
    validateBackup(JSON.stringify(point.payload));
    if (!records.some(item => sameSave(item.payload, point.payload))) records.push(point);
  }
  try {
    storage.setItem(recoveryKey(id), JSON.stringify(records));
  } catch {
    throw Error('本機空間不足，無法建立還原點，已取消覆蓋。');
  }
}

// Keep the previous known-good cloud save, without rotating out both manual
// restore points during a burst of equipment changes.
export function autoRecovery(storage, id, payload, now = Date.now()) {
  if (!id || !payload) return false;
  const points = recoveryPoints(storage, id);
  if (points.some(p => sameSave(p.payload, payload)) || (points.length && now - points[0].time < 15 * 60_000)) return false;
  protectImport(storage, id, payload);
  return true;
}
