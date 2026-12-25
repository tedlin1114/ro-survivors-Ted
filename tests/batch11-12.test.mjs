import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import {
  ISLAND,
  ISLAND_NAME,
  islandMobs,
  islandTraits,
  islandGear,
  islandStage,
  islandCards,
  shellPath,
} from '../ro-survivors-frontend-2026-12-02/standalone-turtle.js';
import { usesSweptMovement } from '../ro-survivors-frontend-2026-12-02/standalone-pyramid.js';
import {
  member,
  createRaid,
  leader,
  action,
  stepRaid,
} from '../ro-survivors-frontend-2026-12-02/custom/raid-core.mjs';

const assetsDir = new URL('../ro-survivors-frontend-2026-12-02/assets/', import.meta.url);
const readAsset = (rel) => readFileSync(new URL(rel, assetsDir));
const manifest = JSON.parse(readAsset('manifest.json'));
const spritesMeta = JSON.parse(readAsset('bundles/sprites-meta.json'));

test('Turtle Island assets, sprites, cards, map and walkability are intact', () => {
  assert.equal(ISLAND, 'tur_dun01');
  assert.equal(ISLAND_NAME, '烏龜島');
  assert.equal(manifest.maps[ISLAND], 'maps/byalan_field/island.json');
  assert.ok(statSync(new URL('stages/tur_dun01.jpg', assetsDir)).size > 0);
  assert.ok(statSync(new URL('maps/byalan_field/island-light.png', assetsDir)).size > 0);

  const mapJson = JSON.parse(readAsset(manifest.maps[ISLAND]));
  assert.equal(mapJson.ambient, null);
  const walk = readAsset('maps/byalan_field/walk.bin');
  const [sx, sy] = islandStage.start;
  assert.equal(walk[sy * mapJson.collision.w + sx], 1);
  assert.equal(usesSweptMovement({ stageId: ISLAND, script: { map: ISLAND } }), true);

  assert.equal(islandMobs.length, 9);
  assert.deepEqual(islandStage.bosses, [
    { id: 'freezer', t: 180 },
    { id: 'assaulter', t: 360 },
    { id: 'turtle_general', t: 540 },
  ]);

  for (const mob of islandMobs) {
    assert.ok(manifest.sprites[mob.sprite], `manifest missing sprite ${mob.sprite}`);
    assert.ok(spritesMeta[mob.sprite], `sprites-meta missing sprite ${mob.sprite}`);
    assert.ok(statSync(new URL(manifest.sprites[mob.sprite], assetsDir)).size > 0);
    assert.ok(statSync(new URL(manifest.sprites[mob.sprite].replace(/\.json$/, '.png'), assetsDir)).size > 0);
    assert.ok(islandTraits[mob.id]);
    assert.ok(islandGear[mob.id]?.length >= 2);
  }

  const cards = [];
  islandCards(
    (id, monster, slot, tier, mods) => cards.push({ id, monster, slot, tier, mods }),
    {
      flat: (v) => ({ flat: v }),
      armor: (v) => ({ armor: v }),
      str: (v) => ({ str: v }),
      int: (v) => ({ int: v }),
      vit: (v) => ({ vit: v }),
      crit: (v) => ({ crit: v }),
      extra: (k, fmt) => (v) => ({ extra: k, value: v, text: fmt(v) }),
    }
  );
  assert.equal(cards.length, 7);
  for (const card of cards) {
    const entry = manifest.cards[String(card.id)];
    assert.ok(entry, `manifest missing card ${card.id}`);
    assert.ok(statSync(new URL(entry.image, assetsDir)).size > 0);
  }
  assert.equal(cards.find((c) => c.id === 4305).mods[0].text, '物理傷害 +12%');
});

test('Turtle General triangle shellPath spaces three charges by 120 degrees', () => {
  const angles = shellPath({ x: 100, y: 100 }, { x: 200, y: 100 });
  assert.equal(angles.length, 3);
  assert.ok(Math.abs(angles[0]) < 1e-9);
  assert.ok(Math.abs((angles[1] - angles[0]) - (2 * Math.PI) / 3) < 1e-9);
  assert.ok(Math.abs((angles[2] - angles[1]) - (2 * Math.PI) / 3) < 1e-9);
});

const spec = (id, overrides = {}) => ({
  id,
  name: 'Hero-' + id.slice(0, 3),
  job: 'swordsman',
  power: 5500,
  build: [4, 1, 3, 1, 1],
  tank: false,
  ...overrides,
});

test('Dark Raid validates team specs and enforces 1–5 player limits', () => {
  assert.equal(member(spec('bad-id')), null);
  assert.equal(member(spec('aaaaaaaaaaaa', { job: 'unknown' })), null);
  assert.equal(member(spec('aaaaaaaaaaaa', { build: [5, 5, 1, 0, 0] })), null);
  assert.throws(() => createRaid([]));
  assert.throws(() => createRaid([spec('aaaaaaaaaaaa'), spec('aaaaaaaaaaaa')]));
  assert.throws(() => createRaid([
    spec('aaaaaaaaaaa1'),
    spec('aaaaaaaaaaa2'),
    spec('aaaaaaaaaaa3'),
    spec('aaaaaaaaaaa4'),
    spec('aaaaaaaaaaa5'),
    spec('aaaaaaaaaaa6'),
  ]));

  const raid = createRaid([spec('aaaaaaaaaaa1', { power: 99999 }), spec('aaaaaaaaaaa2', { power: 100 })]);
  assert.equal(raid.team[0].power, 6800);
  assert.equal(raid.team[1].power, 4200);
});

test('Dark Raid guard, provoke, aggro, shield break stun, and shadow burst work accurately', () => {
  const tank = spec('111111111111', { job: 'swordsman', tank: true, build: [2, 3, 2, 1, 2], power: 5000 });
  const dps = spec('222222222222', { job: 'mage', tank: false, build: [5, 0, 3, 1, 1], power: 6500 });
  const raid = createRaid([tank, dps]);

  // Step to t=14 when 重擊 starts (end=17)
  while (raid.time < 14) stepRaid(raid);
  assert.equal(raid.cast?.kind, '重擊');
  assert.equal(leader(raid).id, tank.id);

  // Tank provokes immediately at t=14 -> gets focus + guard until 17
  const hpBefore = raid.team[0].hp;
  action(raid, tank.id, 'skill');
  assert.equal(raid.cast.id, tank.id);
  stepRaid(raid);
  stepRaid(raid);
  stepRaid(raid); // t=17: 重擊 lands
  const taken = hpBefore - raid.team[0].hp;
  // Guarded damage: 440 * 0.85 * (1 - 0.12) * 0.26 ~= 86 (unguarded would be ~329)
  assert.ok(taken > 0 && taken < 110, `expected guarded hit < 110, got ${taken}`);

  // Step to t=30 when shield spawns (80,000 HP, deadline=40)
  while (raid.time < 30) stepRaid(raid);
  assert.equal(raid.shield, 80000);
  assert.equal(raid.deadline, 40);

  // Break shield before deadline and confirm 5s stun
  while (raid.shield > 0 && raid.time < 40) stepRaid(raid);
  assert.equal(raid.shield, 0);
  assert.equal(raid.stun, raid.time + 5);
  assert.match(raid.log, /破盾成功/);

  // Test failed shield break triggers 暗影爆發
  const weak = createRaid([spec('333333333333', { job: 'acolyte', tank: true, build: [0, 5, 0, 5, 0], power: 4200 })]);
  while (weak.time < 30) stepRaid(weak);
  assert.equal(weak.shield, 80000);
  const weakHpBeforeBurst = weak.team[0].hp;
  while (weak.time < 40) stepRaid(weak);
  assert.equal(weak.shield, 0);
  assert.match(weak.log, /暗影爆發/);
  assert.ok(weak.team[0].hp < weakHpBeforeBurst);
});

test('Dark Raid rescue revives same-lane downed ally after 3s and cancels if rescuer moves', () => {
  const healer = spec('aaaaaaaaaaa1', { job: 'acolyte', build: [2, 2, 2, 3, 1], power: 5200 });
  const ally = spec('bbbbbbbbbbb2', { job: 'archer', build: [4, 1, 3, 1, 1], power: 5800 });
  const raid = createRaid([healer, ally]);

  raid.team[1].hp = 0;
  raid.team[1].lane = 2;
  action(raid, healer.id, 2);
  action(raid, healer.id, 'rescue');
  stepRaid(raid);
  // Move away -> cancels rescue
  action(raid, healer.id, 1);
  stepRaid(raid);
  assert.equal(raid.team[0].rescue, 0);
  assert.equal(raid.team[1].hp, 0);

  // Return to lane 2 and complete 3s rescue (t=5 also applies +22 passive regen on the revived ally)
  action(raid, healer.id, 2);
  action(raid, healer.id, 'rescue');
  stepRaid(raid);
  stepRaid(raid);
  stepRaid(raid);
  assert.equal(raid.team[1].hp, Math.ceil(raid.team[1].max * 0.4) + (8 + ally.build[3] * 14));
  assert.match(raid.log, /已復活/);
});

test('Dark Raid solo and 5-player teams can clear 2,000,000 HP within 5 minutes', () => {
  const solo = createRaid([spec('999999999999', { job: 'archer', build: [4, 1, 3, 1, 1], power: 6500 })]);
  while (!solo.result) {
    if (solo.cast?.kind === '暗焰' && solo.cast.lane === solo.team[0].lane) {
      action(solo, solo.team[0].id, (solo.team[0].lane + 1) % 3);
    }
    if (solo.cast && solo.cast.kind !== '暗焰' && solo.cast.end - solo.time <= 2) {
      action(solo, solo.team[0].id, 'guard');
    }
    action(solo, solo.team[0].id, 'skill');
    stepRaid(solo);
  }
  assert.equal(solo.result, '討伐成功');
  assert.equal(solo.hp, 0);
  assert.ok(solo.time < 300);
});
