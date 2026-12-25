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
    if (!s || typeof s.accessToken !== 'string' || typeof s.userId !== 'string') return null;
    return s;
  } catch {
    return null;
  }
}

export function saveCloudSession(storage, session) {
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
  const expiresIn = Number(authData?.expires_in) || 3600;
  return {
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

export function createCloudClient(config, fetchImpl = globalThis.fetch.bind(globalThis)) {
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
      return await fetchImpl(url, opts);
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
    next.revision = session.revision ?? 0;
    next.lastSyncedAt = session.lastSyncedAt ?? null;
    return next;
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

  async function fetchSave(session) {
    const fresh = await ensureFreshSession(session);
    const url = `${base}/rest/v1/${encodeURIComponent(table)}?user_id=eq.${encodeURIComponent(fresh.userId)}&select=user_id,username,revision,payload,updated_at`;
    const res = await safeFetch(url, {
      method: 'GET',
      headers: authHeaders(fresh.accessToken),
    });
    if (!res.ok) throw new Error(`讀取雲端存檔失敗：${await parseError(res)}`);
    const rows = await res.json();
    const row = Array.isArray(rows) ? rows[0] ?? null : null;
    if (row?.payload) {
      validateBackup(JSON.stringify(row.payload));
    }
    return { session: fresh, row };
  }

  async function pushSave(session, payload, { expectedRevision = null, force = false, insertOnly = false } = {}) {
    validateBackup(JSON.stringify(payload));
    const fresh = await ensureFreshSession(session);
    const nextRev = Math.max(1, (expectedRevision ?? fresh.revision ?? 0) + 1);

    if (force || !expectedRevision) {
      // Initial insert or explicit force overwrite via upsert
      const url = `${base}/rest/v1/${encodeURIComponent(table)}?on_conflict=user_id`;
      const res = await safeFetch(url, {
        method: 'POST',
        headers: {
          ...authHeaders(fresh.accessToken),
          Prefer: insertOnly ? 'return=representation' : 'resolution=merge-duplicates,return=representation',
        },
        body: JSON.stringify({
          user_id: fresh.userId,
          username: fresh.displayName,
          revision: nextRev,
          payload,
        }),
      });
      if (!res.ok) throw new Error(`上傳雲端存檔失敗：${await parseError(res)}`);
      const rows = await res.json();
      const saved = rows[0] ?? { revision: nextRev, updated_at: new Date().toISOString() };
      return {
        conflict: false,
        session: { ...fresh, revision: saved.revision, lastSyncedAt: saved.updated_at },
        row: saved,
      };
    }

    // Optimistic concurrency update: only succeeds if cloud revision still equals expectedRevision!
    const url = `${base}/rest/v1/${encodeURIComponent(table)}?user_id=eq.${encodeURIComponent(fresh.userId)}&revision=eq.${expectedRevision}`;
    const res = await safeFetch(url, {
      method: 'PATCH',
      headers: {
        ...authHeaders(fresh.accessToken),
        Prefer: 'return=representation',
      },
      body: JSON.stringify({
        username: fresh.displayName,
        revision: nextRev,
        payload,
      }),
    });
    if (!res.ok) throw new Error(`同步雲端存檔失敗：${await parseError(res)}`);
    const rows = await res.json();
    if (!Array.isArray(rows) || !rows.length) {
      // Another device updated the cloud save first!
      const latest = await fetchSave(fresh);
      return { conflict: true, session: latest.session, row: latest.row };
    }
    const saved = rows[0];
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

export function describeImport(payload) {
  const { names } = summarizeSavePayload(payload);
  const account = JSON.parse(payload.entries['ro-survivors.account.v1'] ?? '{}');
  return `${names.join('、') || '無角色'} · 裝備 ${account.inventory?.length ?? 0} · 卡普拉 ${account.kafra ?? 0}`;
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
    const entries = JSON.stringify(point.payload.entries);
    if (!records.some(item => JSON.stringify(item.payload.entries) === entries)) records.push(point);
  }
  try {
    storage.setItem(recoveryKey(id), JSON.stringify(records));
  } catch {
    throw Error('本機空間不足，無法建立還原點，已取消匯入。');
  }
}
