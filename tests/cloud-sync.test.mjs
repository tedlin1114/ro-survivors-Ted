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
} from '../ro-survivors-frontend-2026-12-02/custom/cloud-sync-core.mjs';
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
  const { protectImport, recoveryPoints, describeImport } = await import('../ro-survivors-frontend-2026-12-02/custom/cloud-sync-core.mjs');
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
