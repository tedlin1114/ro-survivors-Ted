import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  normalizeAccountInput,
  validatePassword,
  resolveCloudConfig,
  createCloudClient,
  snapshotGuestSave,
  loadGuestSnapshot,
  CLOUD_OVERRIDE_KEY,
  autoRecovery, CLOUD_SESSION_KEY, describeImport, loadCloudSession, recoveryPoints, sameSave, saveCloudSession,
} from '../ro-survivors-frontend-2026-12-02/custom/cloud-sync-core.mjs';
import { initCloudSync, runCloudAccountMutation } from '../ro-survivors-frontend-2026-12-02/custom/cloud-sync.mjs';
import { makeBackup } from '../ro-survivors-frontend-2026-12-02/custom/quality-of-life-core.mjs';

class MemStorage {
  constructor(init = {}) { this.map = new Map(Object.entries(init)); }
  get length() { return this.map.size; }
  key(i) { return [...this.map.keys()][i]; }
  getItem(k) { return this.map.get(k) ?? null; }
  setItem(k, v) { this.map.set(k, String(v)); }
  removeItem(k) { this.map.delete(k); }
}

const sampleStorage = () => new MemStorage({
  'ro-survivors.characters.v1': JSON.stringify([{
    id: 'c1', name: '雲端劍士', job: 'swordsman', look: {}, stats: {}, record: {}, level: 12, equipped: {},
  }]),
  'ro-survivors.account.v1': JSON.stringify({
    inventory: [], cards: {}, materials: {}, unlocks: [], kafra: 250, cardDust: 80, ngCycle: 2, ngUnlocked: 2,
  }),
});

test('account input normalizes usernames and emails and validates password length', () => {
  assert.deepEqual(normalizeAccountInput('Ted_01'), { email: 'ted_01@users.ro-ted.app', displayName: 'Ted_01' });
  assert.deepEqual(normalizeAccountInput('Alice@Example.com'), { email: 'alice@example.com', displayName: 'alice' });
  assert.throws(() => normalizeAccountInput('ab'), /3～24/);
  assert.throws(() => normalizeAccountInput('bad user!'), /3～24/);
  assert.throws(() => validatePassword('12345'), /6 個字元/);
  assert.equal(validatePassword('secret123'), 'secret123');
});

test('cloud config requires HTTPS URL and supports local override', () => {
  assert.equal(resolveCloudConfig({ supabaseUrl: '', supabaseAnonKey: '' }).configured, false);
  assert.equal(resolveCloudConfig({ supabaseUrl: 'http://evil.test', supabaseAnonKey: 'abc' }).configured, false);
  const st = new MemStorage({ [CLOUD_OVERRIDE_KEY]: JSON.stringify({ supabaseUrl: 'https://demo.supabase.co/', supabaseAnonKey: 'anon-key' }) });
  const cfg = resolveCloudConfig({ supabaseUrl: '', supabaseAnonKey: '' }, st);
  assert.equal(cfg.configured, true);
  assert.equal(cfg.supabaseUrl, 'https://demo.supabase.co');
});

test('cloud client handles signup, login, initial push, optimistic update, and multi-device conflict', async () => {
  let dbRow = null;
  const mockFetch = async (url, opts) => {
    const method = opts?.method || 'GET';
    const body = opts?.body ? JSON.parse(opts.body) : null;
    const jsonRes = (status, data) => ({ ok: status >= 200 && status < 300, status, json: async () => data });

    if (url.endsWith('/auth/v1/signup')) {
      return jsonRes(200, {
        access_token: 'tok-1', refresh_token: 'ref-1', expires_in: 3600,
        user: { id: 'uid-1', email: body.email, user_metadata: body.data },
      });
    }
    if (url.includes('/auth/v1/token?grant_type=refresh_token')) {
      return jsonRes(200, {
        access_token: 'tok-2', refresh_token: 'ref-2', expires_in: 3600,
        user: { id: 'uid-1', email: 'ted@users.ro-ted.app', user_metadata: { display_name: 'Ted' } },
      });
    }
    if (url.includes('/rest/v1/player_saves')) {
      if (method === 'GET') return jsonRes(200, dbRow ? [dbRow] : []);
      if (method === 'POST') {
        dbRow = { ...body, updated_at: '2026-12-05T07:00:00Z' };
        return jsonRes(201, [dbRow]);
      }
      if (method === 'PATCH') {
        const m = url.match(/revision=eq\.(\d+)/);
        const expected = m ? Number(m[1]) : -1;
        if (dbRow && dbRow.revision === expected) {
          dbRow = { ...dbRow, ...body, updated_at: '2026-12-05T07:01:00Z' };
          return jsonRes(200, [dbRow]);
        }
        return jsonRes(200, []); // conflict!
      }
    }
    return jsonRes(404, { message: 'not found' });
  };

  const client = createCloudClient({ supabaseUrl: 'https://demo.supabase.co', supabaseAnonKey: 'k', table: 'player_saves', configured: true }, mockFetch);
  let session = await client.signUp('Ted', 'pass123');
  assert.equal(session.displayName, 'Ted');
  assert.equal(session.userId, 'uid-1');

  const st = sampleStorage();
  const payload = makeBackup(st);

  // Initial upload -> revision 1
  const r1 = await client.pushSave(session, payload, { expectedRevision: null, force: true });
  assert.equal(r1.conflict, false);
  assert.equal(r1.session.revision, 1);
  session = r1.session;

  // Normal optimistic update -> revision 2
  const r2 = await client.pushSave(session, payload, { expectedRevision: 1 });
  assert.equal(r2.conflict, false);
  assert.equal(r2.session.revision, 2);

  // Another device updates cloud to revision 3 -> stale client (rev 2) sees conflict!
  dbRow.revision = 3;
  const r3 = await client.pushSave(r2.session, payload, { expectedRevision: 2 });
  assert.equal(r3.conflict, true);
  assert.equal(r3.row.revision, 3);

  // Expired token auto-refreshes cleanly
  const expired = { ...r2.session, expiresAt: Date.now() - 1000 };
  const fetched = await client.fetchSave(expired);
  assert.equal(fetched.session.accessToken, 'tok-2');
  assert.equal(fetched.row.revision, 3);

  // Guest snapshot roundtrip
  assert.equal(snapshotGuestSave(st), true);
  assert.ok(loadGuestSnapshot(st));
});

test('Supabase SQL schema enables RLS with per-user auth.uid() isolation and authenticated grants', () => {
  const sql = readFileSync('supabase/schema.sql', 'utf8');
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /grant select, insert, update, delete on table public\.player_saves to authenticated/i);
  assert.match(sql, /auth\.uid\(\)\s*=\s*user_id/);
  assert.match(sql, /octet_length\(payload::text\)\s*<=\s*5242880/);
});

test('import recovery is account-scoped, bounded and excluded from uploads', async () => {
  const { protectImport } = await import('../ro-survivors-frontend-2026-12-02/custom/cloud-sync-core.mjs');
  const storage = sampleStorage();
  for (const n of [250, 300, 400]) {
    const key = 'ro-survivors.account.v1';
    storage.setItem(key, JSON.stringify({...JSON.parse(storage.getItem(key)), kafra:n}));
    const backup = makeBackup(storage);
    protectImport(storage, 'alice', backup);
    protectImport(storage, 'alice', backup);
    assert.deepEqual(makeBackup(storage).entries, backup.entries);
  }
  assert.deepEqual(recoveryPoints(storage, 'bob'), []);
  assert.deepEqual(recoveryPoints(storage, 'alice').map(r => describeImport(r.payload).split(' ').pop()), ['400','300']);
  storage.setItem = () => { throw Error('quota'); };
  assert.throws(() => protectImport(storage, 'bob', makeBackup(storage)), /已取消/);
});

const accountKey = 'ro-survivors.account.v1';
const user = { userId: 'alice', displayName: '艾莉', loginId: 'login-1', revision: 4, accessToken: 'mock', expiresAt: 9e12 };
const response = (status, body) => ({ ok: status < 400, status, json: async () => structuredClone(body) });
const settle = () => new Promise(resolve => setImmediate(resolve));

function withKafra(payload, kafra) {
  const copy = structuredClone(payload);
  copy.entries[accountKey] = JSON.stringify({ ...JSON.parse(copy.entries[accountKey]), kafra });
  return copy;
}

class Element extends EventTarget {
  children = [];
  classList = { add() {}, toggle() {} };
  append(...nodes) { this.children.push(...nodes); }
  prepend(node) { this.children.unshift(node); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute() {}
  all() { return [this, ...this.children.flatMap(node => node.all())]; }
}

// Run the actual storage watcher, retry timer and account dialog in memory.
// No real timer, credentials or network access are used by the sync client.
function browser(t, { online = true, session = user, revision = 4, cloud = makeBackup(sampleStorage()), request } = {}) {
  class Storage extends MemStorage {}
  const storage = new Storage(makeBackup(sampleStorage()).entries);
  const board = new Element(), body = new Element();
  const timers = new Map();
  const env = {
    window: new EventTarget(), document: Object.assign(new EventTarget(), {
      getElementById: id => id === 'sp-top' ? board : null,
      createElement: tag => Object.assign(new Element(), { tag }),
    }),
    Storage, localStorage: storage, navigator: { onLine: online },
    location: { hostname: 'localhost', reload: () => state.reloads++ },
    confirm: () => true,
    setTimeout: (fn, ms) => { timers.set(fn, ms); return fn; },
    clearTimeout: fn => timers.delete(fn),
    async fetch(url, opts) {
      assert.equal(new URL(url).origin, 'https://mock.invalid');
      const call = { url, method: opts.method, body: opts.body && JSON.parse(opts.body), headers: opts.headers };
      state.calls.push(call);
      const custom = await request?.(call, state);
      if (custom) return custom;
      if (call.method === 'GET') return response(200, state.row ? [state.row] : []);
      if (call.method === 'PATCH' && !url.endsWith('revision=eq.' + state.row?.revision)) return response(200, []);
      if (call.method === 'POST' && state.row) return response(409, {});
      state.row = { ...state.row, ...call.body, updated_at: '2026-12-06T00:00:00Z' };
      return response(200, [state.row]);
    },
  };
  for (const [key, value] of Object.entries(env)) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    });
  }
  const state = {
    storage, calls: [], messages: [], reloads: 0, timers,
    row: cloud && { revision, user_id: 'alice', payload: cloud, updated_at: '2026-12-05T00:00:00Z' },
    setMoney(n) { storage.setItem(accountKey, withKafra(makeBackup(storage), n).entries[accountKey]); },
    session: () => loadCloudSession(storage),
    online(value) { env.navigator.onLine = value; env.window.dispatchEvent(new Event(value ? 'online' : 'offline')); },
    badge: () => board.children[0].textContent,
    button: label => body.all().find(node => node.tag === 'button' && node.textContent?.startsWith(label)),
    body,
    async tick(ms) {
      assert.deepEqual([...timers.values()], [ms]);
      const [fn] = timers.keys();
      timers.delete(fn);
      fn();
      await settle();
    },
  };
  storage.setItem(CLOUD_OVERRIDE_KEY, JSON.stringify({ supabaseUrl: 'https://mock.invalid', supabaseAnonKey: 'mock' }));
  saveCloudSession(storage, session);
  state.sync = initCloudSync({ canRestore: () => true, validateItems() {} },
    () => ({ dialog: new Element(), body }), text => state.messages.push(text));
  return state;
}

test('offline writes coalesce and reconnect using latest local progress', async t => {
  const b = browser(t, { online: false });
  b.setMoney(301);
  b.setMoney(302);
  assert.ok(b.session().pendingSync);
  assert.match(b.badge(), /離線待同步/);
  assert.equal(b.calls.length, 0);
  assert.equal(b.timers.size, 0);
  b.online(true);
  await settle();
  await b.tick(1800);
  assert.deepEqual(b.calls.map(c => c.method), ['GET', 'PATCH']);
  assert.equal(JSON.parse(b.row.payload.entries[accountKey]).kafra, 302);
  assert.equal(b.session().pendingSync, false);
  assert.equal(b.session().revision, 5);
  assert.deepEqual(Object.keys(b.row.payload.entries).sort(), Object.keys(makeBackup(sampleStorage()).entries).sort());
  const [backup] = recoveryPoints(b.storage, 'alice');
  assert.equal(JSON.parse(backup.payload.entries[accountKey]).kafra, 250);
});

test('pending marker on boot survives failed reads and exponential upload retries, with manual retry', async t => {
  let n = 0;
  const b = browser(t, {
    cloud: withKafra(makeBackup(sampleStorage()), 100), session: { ...user, pendingSync: true },
    request() { if ([1, 3, 4].includes(++n)) throw Error('disconnected'); },
  });
  await settle();
  assert.ok(b.session().pendingSync);
  await b.tick(2000);
  await b.tick(1800);
  assert.match(b.badge(), /重試/);
  b.setMoney(400);
  await b.tick(2000);
  assert.deepEqual([...b.timers.values()], [4000]);
  assert.equal(await b.sync.syncNow(), true);
  assert.equal(b.timers.size, 0);
  assert.equal(JSON.parse(b.row.payload.entries[accountKey]).kafra, 400);
  assert.equal(b.session().revision, 5);
});

test('another local write during upload queues one follow-up at the accepted revision', async t => {
  const gate = Promise.withResolvers();
  const b = browser(t, { request: c => c.method === 'PATCH' ? gate.promise : undefined });
  await settle();
  b.setMoney(300);
  await b.tick(1800);
  b.setMoney(400);
  b.setMoney(500);
  assert.equal(await b.sync.syncNow(), false);
  assert.equal(b.timers.size, 0);
  gate.resolve();
  await settle();
  assert.ok(b.session().pendingSync);
  assert.match(b.badge(), /待同步/);
  await b.tick(1800);
  assert.match(b.calls[2].url, /revision=eq.5$/);
  assert.equal(b.row.revision, 6);
  assert.equal(JSON.parse(b.row.payload.entries[accountKey]).kafra, 500);
  assert.equal(b.timers.size, 0);
});

test('late upload after logout, login replacement or another tab advancing cannot change the session', async t => {
  for (const next of [null, { ...user, userId: 'bob' }, { ...user, loginId: 'other' }, { ...user, revision: 8 }]) {
    await t.test(next ? next.userId + ' / ' + next.loginId + ' / ' + next.revision : 'logout', async t => {
      const gate = Promise.withResolvers();
      const b = browser(t, { request: c => c.method === 'PATCH' ? gate.promise : undefined });
      await settle();
      b.setMoney(456);
      await b.tick(1800);
      saveCloudSession(b.storage, next);
      gate.resolve();
      await settle();
      assert.deepEqual(b.session(), next);
      assert.equal(b.timers.size, 0);
      assert.match(b.badge(), /重新整理/);
    });
  }
});

test('insert collision blocks auto-sync and offers revision-checked progress comparison and restore', async t => {
  const b = browser(t, { session: { ...user, revision: 0 }, cloud: null });
  await settle();
  b.row = { user_id: 'alice', revision: 6, payload: withKafra(makeBackup(b.storage), 999) };
  b.setMoney(345);
  await b.tick(1800);
  assert.deepEqual(b.calls.map(c => c.method), ['GET', 'POST', 'GET']);
  assert.equal(b.calls[1].headers.Prefer, 'return=representation');
  assert.ok(b.session().needsChoice);
  b.setMoney(456);
  assert.equal(await b.sync.syncNow(), false);
  assert.equal(b.timers.size, 0);
  b.sync.open();
  assert.ok(b.body.all().some(n => /本機.*試煉塔.*卡普拉 456/.test(n.textContent)));
  assert.ok(b.body.all().some(n => /雲端 #6.*周目.*卡普拉 999/.test(n.textContent)));
  b.row.revision++;
  await b.button('以本機覆蓋雲端').onclick();
  assert.equal(b.calls.at(-1).method, 'GET');
  assert.ok(b.session().needsChoice);
  await b.button('載入雲端存檔').onclick();
  assert.equal(b.reloads, 1);
  assert.equal(b.session().revision, 7);
  assert.equal(b.session().pendingSync, false);
  assert.equal(b.session().needsChoice, false);
  const [point] = recoveryPoints(b.storage, 'alice');
  assert.match(describeImport(point.payload), /卡普拉 456/);
  await b.button('還原至').onclick();
  assert.match(b.calls.at(-1).url, /revision=eq.7$/);
  assert.equal(b.row.revision, 8);
  assert.match(describeImport(b.row.payload), /卡普拉 456/);
});

test('losing the successful PATCH response does not duplicate the save or require manual conflict resolution', async t => {
  let lost = false;
  const b = browser(t, { request(c, state) {
    if (!lost && c.method === 'PATCH') {
      lost = true;
      state.row = { ...state.row, ...c.body };
      throw Error('connection lost');
    }
  } });
  await settle();
  b.setMoney(700);
  await b.tick(1800);
  await b.tick(2000);
  assert.equal(b.row.revision, 5);
  assert.equal(b.session().revision, 5);
  assert.equal(b.session().needsChoice, false);
  assert.equal(b.timers.size, 0);
});

test('recovery is deduplicated despite JSONB ordering and rate-limited across rapid saves', () => {
  const storage = sampleStorage();
  const payload = makeBackup(storage);
  const reordered = { ...payload, entries: Object.fromEntries(Object.entries(payload.entries).reverse()), createdAt: 'later' };
  assert.ok(sameSave(payload, reordered));
  assert.equal(autoRecovery(storage, 'alice', payload), true);
  assert.equal(autoRecovery(storage, 'alice', reordered), false);
  assert.equal(autoRecovery(storage, 'alice', withKafra(payload, 1)), false);
  assert.equal(recoveryPoints(storage, 'alice').length, 1);
  assert.equal(storage.getItem(CLOUD_SESSION_KEY), null);
});

test('failed recovery write prevents a manual pull from replacing local progress', async t => {
  const b = browser(t, { revision: 9, cloud: withKafra(makeBackup(sampleStorage()), 999) });
  await settle();
  b.sync.open();
  const set = b.storage.setItem.bind(b.storage);
  b.storage.setItem = (k, v) => { if (k.includes('recovery')) throw Error('quota'); set(k, v); };
  await b.button('載入雲端存檔').onclick();
  assert.equal(b.reloads, 0);
  assert.ok(b.session().needsChoice);
  assert.match(describeImport(makeBackup(b.storage)), /卡普拉 250/);
});

test('a local account change during a remote reward blocks applying the response and forces comparison', async t => {
  const b = browser(t);
  await settle();
  await assert.rejects(runCloudAccountMutation(() => {
    b.row.revision++;
    b.row.payload = withKafra(b.row.payload, 800);
    b.setMoney(600);
  }), /操作已送出/);
  await b.tick(1800);
  assert.ok(b.session().needsChoice);
  assert.equal(b.timers.size, 0);
  assert.match(describeImport(makeBackup(b.storage)), /卡普拉 600/);
});

test('a lost response followed by a newer write recovers the base before sending the newer progress', async t => {
  const b = browser(t, { request(c, state) {
    if (c.method === 'PATCH' && state.row.revision === 4) {
      state.row = { ...state.row, ...c.body };
      state.setMoney(900);
      throw Error('lost response');
    }
  } });
  await settle();
  b.setMoney(800);
  await b.tick(1800);
  await b.tick(2000);
  assert.ok(b.session().pendingSync);
  assert.equal(b.session().revision, 5);
  await b.tick(1800);
  assert.equal(b.row.revision, 6);
  assert.match(describeImport(b.row.payload), /卡普拉 900/);
});

test('dismissing login comparison and editing progress never implicitly imports a guest save', async t => {
  const b = browser(t, {
    session: null, cloud: withKafra(makeBackup(sampleStorage()), 10),
    request(c) {
      if (c.url.includes('grant_type=password')) return response(200, {
        access_token: 'token', refresh_token: 'ref', user: { id: 'alice' },
      });
    },
  });
  b.sync.open();
  const form = b.body.all().find(n => n.tag === 'form');
  form.all().find(n => n.name === 'username').value = 'alice';
  form.all().find(n => n.name === 'password').value = 'mock-password';
  await form.onsubmit(new Event('submit'));
  assert.ok(b.session().needsChoice);
  assert.equal(b.session().revision, 0);
  b.setMoney(888);
  window.dispatchEvent(new Event('pagehide'));
  assert.equal(await b.sync.syncNow(), false);
  assert.equal(b.timers.size, 0);
  assert.equal(b.calls.length, 2);
  b.sync.open();
  assert.ok(b.button('以本機覆蓋雲端'));
  await b.button('以本機覆蓋雲端').onclick();
  assert.equal(b.reloads, 1);
  assert.equal(b.session().revision, 5);
  assert.match(b.calls.at(-1).url, /revision=eq.4$/);
  assert.match(describeImport(recoveryPoints(b.storage, 'alice')[0].payload), /卡普拉 10/);
});

test('reload with a pending login choice and a previously empty cloud account stays paused', async t => {
  const b = browser(t, { session: { ...user, needsChoice: true, revision: 0, pendingSync: true }, cloud: null });
  await settle();
  assert.match(b.badge(), /衝突/);
  b.sync.open();
  assert.ok(b.button('匯入本機進度到雲端'));
  b.online(false);
  b.online(true);
  await settle();
  assert.equal(b.calls.length, 1);
  assert.equal(b.timers.size, 0);
  assert.ok(b.session().pendingSync);
});

test('refresh rotation survives a failed read and never restores a superseded login', async t => {
  const b = browser(t, {
    session: { ...user, expiresAt: 0, refreshToken: 'old', pendingSync: true },
    request(c, state) {
      if (c.url.includes('grant_type=refresh_token')) return response(200, {
        access_token: 'rotated', refresh_token: 'next', user: { id: 'alice' },
      });
      if (state.calls.length === 2) return response(503, {});
    },
  });
  await settle();
  assert.equal(b.session().refreshToken, 'next');
  assert.ok(b.session().pendingSync);
  await b.tick(2000);
  assert.equal(b.calls.at(-1).headers.Authorization, 'Bearer rotated');
  const client = createCloudClient({ configured: true, supabaseUrl: 'https://mock.invalid', supabaseAnonKey: 'mock' });
  const late = await client.refreshSession(b.session());
  saveCloudSession(b.storage, null);
  assert.throws(() => saveCloudSession(b.storage, late), /登入狀態已變動/);
  assert.equal(b.session(), null);
});

test('wrong user, invalid revision, and missing payload cannot be accepted as a successful save', async () => {
  const payload = makeBackup(sampleStorage());
  for (const patch of [{ user_id: 'bob' }, { revision: 99 }, { payload: null }, { payload: withKafra(payload, 1) }]) {
    const client = createCloudClient({ configured: true, supabaseUrl: 'https://mock.invalid', supabaseAnonKey: 'mock' },
      async () => response(200, [{ user_id: 'alice', revision: 5, payload, ...patch }]));
    await assert.rejects(client.pushSave(user, payload), /不符/);
  }
});

test('continuous writes cannot postpone upload indefinitely and repeated failures cap at one minute', async t => {
  const b = browser(t, { request: c => c.method === 'PATCH' ? response(503, {}) : undefined });
  await settle();
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  b.setMoney(301);
  now += 9500;
  b.setMoney(302);
  await b.tick(500);
  for (const delay of [2000, 4000, 8000, 16000, 32000, 60000, 60000]) {
    b.setMoney(303);
    await b.tick(delay);
  }
  b.online(false);
  assert.equal(b.timers.size, 0);
  assert.ok(b.session().pendingSync);
  assert.equal(b.session().revision, 4);
});

test('an offline logout cancels pending work and keeps an account-scoped restore point', async t => {
  const b = browser(t, { online: false });
  b.setMoney(707);
  b.sync.open();
  await b.button('登出帳號').onclick();
  b.online(true);
  await settle();
  assert.equal(b.session(), null);
  assert.equal(b.timers.size, 0);
  assert.equal(b.calls.filter(c => c.url.includes('/rest/')).length, 0);
  assert.match(describeImport(recoveryPoints(b.storage, 'alice')[0].payload), /卡普拉 707/);
  assert.deepEqual(recoveryPoints(b.storage, 'bob'), []);
});
