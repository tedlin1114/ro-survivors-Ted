import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  applyReceivedGearGift,
  buildOnlineMailItems,
  buildOnlineMarquee,
  computeProfileSummary,
  createOnlineClient,
  creditRewardPayload,
  giftableInventory,
  guildLevelInfo,
  mergeMailboxes,
  prepareGearGift,
  removeGiftedGear,
  simulateWorldBossAssault,
} from '../ro-survivors-frontend-2026-12-02/custom/online-core.mjs';

test('gear gifting blocks equipped and locked items, removes cleanly, and grants unique uid to recipient', () => {
  const senderAccount = {
    inventory: [
      { uid: 'eq1', itemId: 1101, quality: 3, refine: 7, cards: [] },
      { uid: 'lk1', itemId: 1102, quality: 4, safe: true, cards: [] },
      { uid: 'ok1', itemId: 1103, quality: 4, refine: 5, stars: 2, owner: 'char_a', cards: [4001] },
    ],
  };
  const equipped = new Set(['eq1']);
  const giftable = giftableInventory(senderAccount, equipped);
  assert.deepEqual(giftable.map(i => i.uid), ['ok1']);

  assert.throws(() => prepareGearGift(senderAccount, equipped, 'eq1'), /穿著中/);
  assert.throws(() => prepareGearGift(senderAccount, equipped, 'lk1'), /已上鎖/);

  const { payload } = prepareGearGift(senderAccount, equipped, 'ok1');
  assert.equal(payload.owner, undefined);
  assert.equal(payload.itemId, 1103);
  assert.equal(payload.stars, 2);

  removeGiftedGear(senderAccount, 'ok1');
  assert.equal(senderAccount.inventory.some(i => i.uid === 'ok1'), false);

  const recipientAccount = { inventory: [{ uid: 'dup_uid', itemId: 1101, cards: [] }] };
  let tries = 0;
  const received = applyReceivedGearGift(recipientAccount, payload, () => (++tries === 1 ? 'dup_uid' : 'fresh_uid'));
  assert.equal(received.uid, 'fresh_uid');
  assert.equal(received.itemId, 1103);
  assert.equal(received.stars, 2);
  assert.deepEqual(received.cards, [4001]);
  assert.equal(recipientAccount.inventory.length, 2);
});

test('online mailbox & marquee unify online GM rewards, friend gear gifts, and world boss rewards', () => {
  const onlineData = {
    gmRewards: [
      { id: 'r1', title: '全服更新賀禮', audience: 'all', kafra: 200, dust: 15, festivalBall: 3, whiteLadyBall: 1, snakeLordBall: 0, at: 2000, read: false, claimed: false },
    ],
    gifts: [
      { id: 'g1', senderName: 'friend01', item: { uid: 'x1', itemId: 1103, quality: 4, refine: 6, cards: [] }, message: '送你神裝！', at: 3000, claimed: false },
    ],
    bossRewards: [
      { id: 'b1', title: '世界王・巴風特', kafra: 300, dust: 30, festivalBall: 2, whiteLadyBall: 1, snakeLordBall: 0, at: 2500, claimed: false },
    ],
    itemName: () => '測試神劍',
  };

  const onlineBox = buildOnlineMailItems(onlineData);
  assert.equal(onlineBox.pending, 3);
  assert.deepEqual(onlineBox.mail.map(m => m.id), ['gift:g1', 'wb:b1', 'ogm:r1']);
  assert.equal(onlineBox.mail[0].attach.gear.length, 1);
  assert.deepEqual(onlineBox.mail[2].attach.balls, [3, 1, 0]);

  const marquee = buildOnlineMarquee(onlineData);
  assert.ok(marquee);
  assert.equal(marquee.count, 3);
  assert.match(marquee.text, /全服更新賀禮/);
  assert.match(marquee.text, /節慶扭蛋 ×3/);
  assert.match(marquee.text, /friend01.*測試神劍/);
  assert.match(marquee.text, /世界王・巴風特/);

  const merged = mergeMailboxes(onlineBox, { mail: [{ id: 'gm:local1', at: 1000, claimed: true, attach: { kafra: 10 } }], pending: 0 });
  assert.equal(merged.mail.length, 4);
  assert.equal(merged.pending, 3);
});

test('guild levels, profile summary, reward crediting, and world boss assault scale cleanly', () => {
  assert.equal(guildLevelInfo(0).level, 1);
  assert.equal(guildLevelInfo(150).level, 3);
  assert.equal(guildLevelInfo(900).level, 5);
  assert.equal(guildLevelInfo(900).nextPoints, 1550);
  assert.equal(guildLevelInfo(1549).level, 5);
  assert.equal(guildLevelInfo(1550).level, 6);
  assert.equal(guildLevelInfo(1550).nextPoints, null);

  const summary = computeProfileSummary(
    [
      { name: '初學', job: 'swordsman', level: 5, record: { wins: 2 } },
      { name: '大法師', job: 'wizard', level: 40, record: { wins: 12 } },
    ],
    { trialTower: { best: 5 }, ngUnlocked: 3 },
    c => c.level * 100,
    'tedlin1114'
  );
  assert.equal(summary.mainCharName, '大法師');
  assert.equal(summary.bestGs, 4000);
  assert.equal(summary.bestTower, 5);
  assert.equal(summary.bestNg, 3);
  assert.equal(summary.totalWins, 14);

  const acc = { kafra: 50, materials: {} };
  creditRewardPayload(acc, { kafra: 100, dust: 25, festival_ball: 2, white_lady_ball: 1, snake_lord_ball: 3 });
  assert.equal(acc.kafra, 150);
  assert.equal(acc.cardDust, 25);
  assert.deepEqual(acc.festival.balls, [2, 1, 3]);

  const assault = simulateWorldBossAssault({ level: 30 }, () => 1800, { ngCycle: 3, guildLevel: 4, rng: () => 0.1 });
  assert.equal(assault.crit, true);
  assert.equal(assault.basicDamage + assault.skillDamage, assault.damage);
  assert.ok(assault.damage > 10000);
});

test('createOnlineClient calls Supabase RPCs with Bearer auth and handles missing Phase 4 SQL cleanly', async () => {
  const calls = [];
  const fakeFetch = async (url, opts) => {
    calls.push({ url, method: opts.method, headers: opts.headers, body: opts.body ? JSON.parse(opts.body) : null });
    if (url.includes('/rpc/is_gm_admin')) {
      return { ok: true, status: 200, text: async () => 'true' };
    }
    if (url.includes('/rpc/missing_fn')) {
      return { ok: false, status: 404, json: async () => ({ message: 'Could not find the function public.missing_fn' }) };
    }
    return { ok: true, status: 200, text: async () => '{"ok":true}', json: async () => [] };
  };

  let session = { accessToken: 'tok_123', refreshToken: 'ref_1', expiresAt: Date.now() + 3600_000, userId: 'u1', displayName: 'ted' };
  const client = createOnlineClient(
    { supabaseUrl: 'https://demo.supabase.co', supabaseAnonKey: 'sb_publishable_demo', configured: true },
    { getSession: () => session, setSession: s => { session = s; } },
    fakeFetch
  );

  assert.equal(await client.isGmAdmin(), true);
  assert.equal(calls[0].headers.Authorization, 'Bearer tok_123');
  await assert.rejects(() => client.rpc('missing_fn', {}), /schema-phase4\.sql/);
});

test('Phase 4 Supabase SQL enables RLS on every new table and grants execute to authenticated', () => {
  const sql = fs.readFileSync(new URL('../supabase/schema-phase4.sql', import.meta.url), 'utf8');
  for (const table of ['player_profiles', 'guilds', 'guild_members', 'gm_admins', 'gm_rewards', 'gm_claims', 'friendships', 'player_gifts', 'world_bosses', 'world_boss_hits', 'world_boss_claims', 'chat_messages']) {
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`), `Missing RLS on ${table}`);
    assert.match(sql, new RegExp(`revoke all on table public\\.${table} from anon`), `Missing anon revoke on ${table}`);
  }
  assert.match(sql, /unique \(sender_id, item_uid\)/);
  assert.match(sql, /for update/);
});
