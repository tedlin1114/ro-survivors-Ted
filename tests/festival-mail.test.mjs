import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FESTIVAL_CARD_POOLS,
  FESTIVAL_FRAG_IDS,
  buildBroadcastMarquee,
  buildLocalMailbox,
  claimLocalMail,
  craftFestivalIncense,
  deleteLocalMail,
  formatRewardSummary,
  markLocalMailRead,
  rollFestivalOrbs,
} from '../ro-survivors-frontend-2026-12-02/custom/festival-mail-core.mjs';
import { validateBackup } from '../ro-survivors-frontend-2026-12-02/custom/quality-of-life-core.mjs';

test('rollFestivalOrbs unlocks new cosmetics, converts dupes to real fragments, and drops boss cards', () => {
  const account = { kafra: 0, materials: {}, cards: {}, festival: { balls: [3, 1, 1], incense: 0 } };
  // First roll: rng >= 0.04 -> cosmetic 5001 (new); second roll: same cosmetic -> dup (+1 frag)
  const seq = [0.5, 0.0, 0.5, 0.0];
  let idx = 0;
  const res = rollFestivalOrbs({
    account,
    ownedCosmetics: new Set(),
    cosmeticPool: [5001, 5002],
    ballIndex: 0,
    count: 2,
    rng: () => seq[idx++],
  });
  assert.deepEqual(res.balls, [1, 1, 1]);
  assert.deepEqual(res.newCosmetics, [5001]);
  assert.equal(res.got[0].kind, 'cosmetic');
  assert.equal(res.got[0].dup, false);
  assert.equal(res.got[1].kind, 'cosmetic');
  assert.equal(res.got[1].dup, true);
  assert.equal(account.materials[FESTIVAL_FRAG_IDS[0]], 1);

  // Rare boss card drop on White Lady orb (ballIndex = 1)
  const cardRes = rollFestivalOrbs({
    account,
    ownedCosmetics: new Set([5001]),
    cosmeticPool: [6001],
    ballIndex: 1,
    count: 1,
    rng: () => 0.01,
  });
  assert.deepEqual(cardRes.balls, [1, 0, 1]);
  assert.equal(cardRes.got[0].kind, 'card');
  assert.equal(cardRes.got[0].id, FESTIVAL_CARD_POOLS[1][0]);
  assert.equal(account.cards[FESTIVAL_CARD_POOLS[1][0]], 1);

  // Insufficient orbs throws
  assert.throws(() => rollFestivalOrbs({
    account,
    ownedCosmetics: new Set(),
    cosmeticPool: [6001],
    ballIndex: 1,
    count: 1,
  }));
});

test('craftFestivalIncense consumes fragments and adds incense', () => {
  const account = { materials: { [FESTIVAL_FRAG_IDS[2]]: 12 }, festival: { balls: [0, 0, 0], incense: 1 } };
  const res = craftFestivalIncense({ account, ballIndex: 2, count: 2 });
  assert.equal(res.incense, 3);
  assert.equal(account.materials[FESTIVAL_FRAG_IDS[2]], 2);
  assert.throws(() => craftFestivalIncense({ account, ballIndex: 2, count: 1 }));
});

test('mailbox receives broadcast and targeted festival orb rewards, claims once, and updates marquee', () => {
  const account = { kafra: 100, materials: {}, cards: {} };
  const rewards = [
    { id: 'r1', title: '全服燈籠賀禮', audience: 'all', at: 1700000001000, festivalBall: 5, whiteLadyBall: 2, snakeLordBall: 1, kafra: 300, dust: 25 },
    { id: 'r2', title: '指定獎勵', audience: 'browser-a', at: 1700000002000, gacha: 3, kafra: 0, dust: 0 },
    { id: 'r3', title: '別人的獎勵', audience: 'browser-b', at: 1700000003000, festivalBall: 9, kafra: 0, dust: 0 },
  ];

  // Broadcast marquee only announces unclaimed audience === 'all'
  const marqueeBefore = buildBroadcastMarquee({ account, rewards });
  assert.ok(marqueeBefore);
  assert.equal(marqueeBefore.count, 1);
  assert.match(marqueeBefore.text, /全服燈籠賀禮/);
  assert.match(marqueeBefore.text, /節慶扭蛋 ×5/);
  assert.match(marqueeBefore.text, /白素貞扭蛋 ×2/);
  assert.match(marqueeBefore.text, /蛇王扭蛋 ×1/);
  assert.match(marqueeBefore.text, /郵差/);

  // Mailbox lists both r2 (newest) and r1 for browser-a, excluding r3
  const box = buildLocalMailbox({ account, rewards, browserId: 'browser-a' });
  assert.equal(box.pending, 2);
  assert.equal(box.mail.length, 2);
  assert.equal(box.mail[0].id, 'gm:r2');
  assert.deepEqual(box.mail[0].attach.balls, [3, 0, 0]);
  assert.equal(box.mail[1].id, 'gm:r1');
  assert.deepEqual(box.mail[1].attach.balls, [5, 2, 1]);

  // Cannot delete before claiming
  assert.throws(() => deleteLocalMail({ account, mailId: 'gm:r1' }));

  // Mark read + claim global reward
  assert.equal(markLocalMailRead({ account, rewards, browserId: 'browser-a' }), true);
  claimLocalMail({ account, rewards, browserId: 'browser-a', mailId: 'gm:r1' });
  assert.equal(account.kafra, 400);
  assert.equal(account.cardDust, 25);
  assert.deepEqual(account.festival.balls, [5, 2, 1]);

  // Claiming twice throws
  assert.throws(() => claimLocalMail({ account, rewards, browserId: 'browser-a', mailId: 'gm:r1' }));

  // Marquee disappears once all global rewards are claimed
  assert.equal(buildBroadcastMarquee({ account, rewards }), null);

  // Deleting claimed mail removes it from mailbox
  deleteLocalMail({ account, mailId: 'gm:r1' });
  const boxAfter = buildLocalMailbox({ account, rewards, browserId: 'browser-a' });
  assert.equal(boxAfter.mail.length, 1);
  assert.equal(boxAfter.pending, 1);
  assert.equal(formatRewardSummary(rewards[0]), '節慶扭蛋 ×5、白素貞扭蛋 ×2、蛇王扭蛋 ×1、卡普拉點數 ×300、卡塵 ×25');
});

test('validateBackup accepts valid festival and localGm fields and rejects corrupted ones', () => {
  const makePayload = account => JSON.stringify({
    format: 'ro-survivors-ted-backup',
    version: 1,
    entries: {
      'ro-survivors.characters.v1': JSON.stringify([]),
      'ro-survivors.account.v1': JSON.stringify({
        inventory: [],
        cards: {},
        kafra: 0,
        materials: {},
        unlocks: [],
        ...account,
      }),
    },
  });

  assert.ok(validateBackup(makePayload({
    festival: { balls: [5, 2, 1], incense: 3 },
    localGm: { claimed: ['r1'], read: ['r1'], deleted: [] },
  })));
  assert.throws(() => validateBackup(makePayload({ festival: { balls: [-1, 0, 0], incense: 0 } })));
  assert.throws(() => validateBackup(makePayload({ festival: { balls: [1, 2], incense: 0 } })));
});
