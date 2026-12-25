import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  GEFFEN_DUNGEON_ID,
  GEFFEN_DUNGEON_MONSTERS,
  GEFFEN_DUNGEON_STAGE,
  GEFFEN_DUNGEON_NAMES_ZH,
  registerGeffenDungeonGearDrops,
} from '../ro-survivors-frontend-2026-12-02/standalone-geffen-dungeon.js';
import {
  CLOCK_TOWER_ID,
  CLOCK_TOWER_MONSTERS,
  CLOCK_TOWER_STAGE,
  CLOCK_TOWER_TRAITS,
  CLOCK_TOWER_GEAR,
  clockTowerText,
} from '../ro-survivors-frontend-2026-12-02/standalone-clock-tower.js';
import {
  applyRidewordBonus,
  triggerPunk,
  clockGuardDamage,
  clockCardDamage,
  triggerTimeholder,
  captureClockCardTimers,
  restoreClockCardTimers,
} from '../ro-survivors-frontend-2026-12-02/standalone-clock-tower-cards.js';
import {
  activateBossFury,
  limitFuryDamage,
  bossAttackRate,
  DOPPELGANGER_FRENZY,
  expireDoppelgangerFrenzy,
  captureBossFury,
  restoreBossFury,
} from '../ro-survivors-frontend-2026-12-02/standalone-boss-fury.js';
import {
  TIME_STOP,
  startTimeStop,
  updateClockCast,
  releaseTimeStop,
  captureTimeStop,
  restoreTimeStop,
} from '../ro-survivors-frontend-2026-12-02/standalone-time-stop.js';
import {
  castMarionetteOnDodge,
  MARIONETTE_MIRROR,
} from '../ro-survivors-frontend-2026-12-02/standalone-mirror-image.js';

const FE_DIR = path.resolve('ro-survivors-frontend-2026-12-02');
const ASSETS_DIR = path.join(FE_DIR, 'assets');

test('Batch 1 manifest and disk assets exist and are non-empty for Geffen Dungeon 2F & Clock Tower', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ASSETS_DIR, 'manifest.json'), 'utf8'));

  for (const mapId of ['gef_dun01', 'c_tower2']) {
    assert.ok(manifest.maps[mapId], `manifest.maps missing ${mapId}`);
    for (const reqFile of ['map.json', 'atlas.png', 'walk.bin', 'walls.bin', 'models.json']) {
      const p = path.join(ASSETS_DIR, 'maps', mapId, reqFile);
      const minSize = reqFile === 'walls.bin' ? 0 : 1;
      assert.ok(fs.existsSync(p) && fs.statSync(p).size >= minSize, `missing map file ${p}`);
    }
  }
  for (const stageBanner of ['geffen_dungeon.jpg', 'clock_tower.jpg']) {
    const p = path.join(ASSETS_DIR, 'stages', stageBanner);
    assert.ok(fs.existsSync(p) && fs.statSync(p).size > 0, `missing stage banner ${p}`);
  }

  for (const sp of ['marionette', 'deviruchi', 'nightmare', 'doppelganger', 'punk', 'rideword', 'clock', 'alarm', 'elder', 'c_tower_manager', 'timeholder']) {
    const rel = manifest.sprites[sp];
    assert.ok(rel, `manifest.sprites missing ${sp}`);
    const jsonPath = path.join(ASSETS_DIR, rel);
    assert.ok(fs.existsSync(jsonPath) && fs.statSync(jsonPath).size > 0, `missing sprite json ${jsonPath}`);
    const spJson = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    const imgName = spJson.meta?.image || `${sp}.png`;
    const pngPath = path.join(path.dirname(jsonPath), imgName);
    assert.ok(fs.existsSync(pngPath) && fs.statSync(pngPath).size > 0, `missing sprite png ${pngPath}`);
  }

  for (const cardId of ['4113', '4122', '4127', '4166', '4204', '4142', '4313', '4185', '4299', '4244', '4251', '4626', '4229', '4625']) {
    const entry = manifest.cards[cardId];
    assert.ok(entry?.image, `manifest.cards missing ${cardId}`);
    const p = path.join(ASSETS_DIR, entry.image);
    assert.ok(fs.existsSync(p) && fs.statSync(p).size > 0, `missing card image ${p}`);
  }

  for (const bgm of ['geffen_dungeon', 'clock_tower']) {
    assert.ok(manifest.bgm[bgm], `manifest.bgm missing ${bgm}`);
    const p = path.join(ASSETS_DIR, manifest.bgm[bgm]);
    assert.ok(fs.existsSync(p) && fs.statSync(p).size > 0, `missing bgm ${p}`);
  }

  for (const fx of ['tex_fury_ring_red', 'tex_fury_current', 'tex_fury_super1', 'tex_fury_super2', 'tex_fury_super3', 'tex_fury_super4', 'tex_fury_super5']) {
    assert.ok(manifest.fxTextures[fx], `manifest.fxTextures missing ${fx}`);
    const p = path.join(ASSETS_DIR, manifest.fxTextures[fx]);
    assert.ok(fs.existsSync(p) && fs.statSync(p).size > 0, `missing fx texture ${p}`);
  }

  assert.ok(manifest.sounds.monk_fury, 'manifest.sounds missing monk_fury');
  assert.ok(fs.existsSync(path.join(ASSETS_DIR, manifest.sounds.monk_fury)));
});

test('Geffen Dungeon 2F and Clock Tower stages, gear drops, and zh-TW translations wire cleanly', () => {
  assert.equal(GEFFEN_DUNGEON_ID, 'geffen_dungeon');
  assert.equal(GEFFEN_DUNGEON_STAGE.map, 'gef_dun01');
  assert.equal(GEFFEN_DUNGEON_STAGE.bosses.at(-1).id, 'doppelganger');
  assert.equal(GEFFEN_DUNGEON_NAMES_ZH[GEFFEN_DUNGEON_MONSTERS.at(-1).name], '死靈');

  const dropTable = {
    whisper: [{ id: 1001, rate: 10 }],
    hunter_fly: [{ id: 1002, rate: 10 }],
    skel_soldier: [{ id: 1003, rate: 10 }],
    sohee: [{ id: 1004, rate: 10 }],
    baphomet_jr: [{ id: 1005, rate: 10 }],
    nine_tail: [{ id: 1006, rate: 10 }],
    ghostring: [{ id: 1007, rate: 10 }],
  };
  registerGeffenDungeonGearDrops(dropTable);
  assert.ok(dropTable.geffen_ghoul.some(d => d.id === 1809));
  assert.ok(dropTable.doppelganger.some(d => d.id === 5017));

  assert.equal(CLOCK_TOWER_ID, 'clock_tower');
  assert.equal(CLOCK_TOWER_STAGE.map, 'c_tower2');
  assert.equal(CLOCK_TOWER_STAGE.bosses.at(-1).id, 'timeholder');
  assert.equal(Object.keys(CLOCK_TOWER_TRAITS).length, CLOCK_TOWER_MONSTERS.length);
  assert.equal(clockTowerText('zh-TW', 'Timeholder'), '時間支配者');
  assert.ok(CLOCK_TOWER_GEAR.timeholder.some(d => d.id === 2235));

  const mainJs = fs.readFileSync(path.join(FE_DIR, 'build/main-B5fPZH1M.js'), 'utf8');
  assert.ok(mainJs.includes('id:"geffen_dungeon"') && mainJs.includes('gsMin:490'));
  assert.ok(mainJs.includes('id:"clock_tower"') && mainJs.includes('gsMin:520'));
  assert.ok(mainJs.includes('Dr.geffen_whisper') === false);
  const slJs = fs.readFileSync(path.join(FE_DIR, 'build/soul_linker-JI7_ZzFw.js'), 'utf8');
  assert.ok(slJs.includes('Dr.geffen_whisper=Dr.whisper'));
  assert.ok(slJs.includes('de(4142, "doppelganger"'));
  assert.ok(slJs.includes('registerClockTowerCards'));
});

test('T4 Boss Fury clamps crossing 50% HP, doubles speed/damage, and roundtrips state', () => {
  const game = {
    time: 10,
    endless: null,
    isStory: false,
    script: {},
    itemTier: () => 4,
    passiveFx() {},
    events: { onBosses() {} },
    bosses: [],
  };
  const boss = {
    def: { id: 'doppelganger', boss: 'mvp', bossMelee: { interval: 1.4 } },
    hp: 600,
    maxHp: 1000,
    damage: 100,
    speedMult: 1,
    dead: false,
    removed: false,
    furyUntil: 0,
    frenzyUntil: 0,
    frenzyReadyAt: 0,
    attackCd: 0.7,
    busyUntil: 0,
    tierFury: false,
  };
  // Clamps damage to exactly half HP (100 out of 600 -> 500)
  const clamped = limitFuryDamage(game, boss, 350, 0);
  assert.equal(clamped, 100);
  boss.hp -= clamped;
  assert.equal(activateBossFury(game, boss), true);
  assert.equal(boss.tierFury, true);
  assert.equal(boss.damage, 200);
  assert.equal(boss.speedMult, 2);
  assert.equal(bossAttackRate(boss), 2);
  assert.equal(limitFuryDamage(game, boss, 50, 0), 0); // invulnerable during burst

  // Doppelganger frenzy stacks attack rate to 4x and expires cleanly
  assert.equal(DOPPELGANGER_FRENZY.can(game, boss), false); // during burst
  game.time = 12;
  assert.equal(DOPPELGANGER_FRENZY.can(game, boss), true);
  DOPPELGANGER_FRENZY.run(game, boss);
  assert.equal(bossAttackRate(boss), 4);
  const saved = captureBossFury(game, boss);
  assert.equal(saved.tierFury, true);
  assert.ok(saved.frenzyLeft > 0);

  const resumed = {
    def: boss.def, hp: 400, maxHp: 1000, damage: 100, speedMult: 1,
    dead: false, removed: false, furyUntil: 0, frenzyUntil: 0, frenzyReadyAt: 0, attackCd: 0, tierFury: false,
  };
  restoreBossFury({ time: 12, endless: null, isStory: false, script: {}, itemTier: () => 4 }, resumed, saved);
  assert.equal(resumed.tierFury, true);
  assert.equal(resumed.damage, 200);
  assert.ok(resumed.frenzyUntil > 12);

  game.time = 20;
  expireDoppelgangerFrenzy(game, boss);
  assert.equal(boss.frenzyUntil, 0);
  assert.equal(bossAttackRate(boss), 2);
});

test('Timeholder Time Stop freezes player on dial hit, releases on expiry, and roundtrips', () => {
  let disposed = false;
  const dial = { x: 0, y: 0, w: 0, h: 0, progress: 0, dispose() { disposed = true; } };
  const game = {
    time: 5,
    timeStopUntil: 0,
    clockCast: null,
    movePath: [{ x: 1, y: 1 }],
    pickShieldUntil: 0,
    weapons: [{ casting: true, echo: {}, endCast(g, flag) { this.casting = flag; } }],
    player: { x: 100, y: 100, moving: true, dead: false, hurtFlash: 10, sprite: { timeStopped: false, tint: 0 } },
    zoneDecal: () => dial,
    buffValue: () => 0,
    bosses: [],
    bossBrains: new Map(),
  };
  const boss = {
    def: { id: 'timeholder', boss: 'mvp' }, x: 0, y: 0, dead: false, removed: false, tierFury: false,
    face() {}, setState() {},
  };
  game.bosses.push(boss);
  game.bossBrains.set(boss, { skills: [{ name: TIME_STOP.name }], ready: [8] });

  const warn = startTimeStop(game, boss, { aim: () => ({ x: 100, y: 100 }) }, 1);
  assert.equal(warn, TIME_STOP.warning);
  assert.ok(game.clockCast);

  let hitCalled = false;
  game.time = 8;
  updateClockCast(game, () => { hitCalled = true; });
  assert.equal(hitCalled, true);
  assert.equal(disposed, true);
  assert.equal(game.player.sprite.timeStopped, true);
  assert.equal(game.weapons[0].casting, false);
  assert.equal(game.weapons[0].echo, null);

  const snap = captureTimeStop(game);
  assert.ok(snap.timeStop.left > 0);
  assert.equal(snap.timeStop.cooldown, 8);

  const g2 = {
    time: 1, timeStopUntil: 0, clockCast: null, movePath: null,
    weapons: [], player: { moving: false, dead: false, hurtFlash: 0, sprite: { timeStopped: false, tint: 0xffffff } },
    bosses: [boss], bossBrains: new Map([[boss, { skills: [{ name: TIME_STOP.name }], ready: [0] }]]),
    zoneDecal: () => dial,
  };
  restoreTimeStop(g2, snap.timeStop, () => 1);
  assert.equal(g2.player.sprite.timeStopped, true);
  assert.equal(g2.bossBrains.get(boss).ready[0], 8);

  assert.equal(releaseTimeStop(game), false);
  game.time = 20;
  assert.equal(releaseTimeStop(game), true);
  assert.equal(game.player.sprite.timeStopped, false);
});

test('Clock Tower cards and Marionette dodge clone behave deterministically', () => {
  const stats = { int: 10, armor: 5, ext: { rideword: 2, magicBossDamage: 0.15, physicalMobDamage: 0.15 } };
  applyRidewordBonus(stats, ['acolyte', 'priest']);
  assert.equal(stats.int, 12);
  assert.equal(stats.armor, 7);

  assert.equal(clockCardDamage(stats.ext, { def: { boss: 'mvp' } }, ['magic']), 1.15);
  assert.equal(clockCardDamage(stats.ext, { def: {} }, ['physical']), 1.15);
  assert.equal(clockCardDamage(stats.ext, { def: {} }, ['magic']), 1);

  const game = {
    time: 10,
    punkReadyAt: 0,
    punkUntil: 0,
    clockReadyAt: 0,
    timeholderReadyAt: 0,
    marionetteReadyAt: 0,
    timeStopUntil: 0,
    pvp: false,
    player: { x: 0, y: 0, dead: false, mirrorDecoy: null, cast() {} },
    stats: { maxHp: 1000, ext: { punkSpeed: 0.2, clockGuard: 0.4, timeholderMatk: 0.15, marionette: 1 } },
    enemies: [
      { x: 50, y: 0, dead: false, removed: false, hp: 100, hiddenUntil: 0, clockStopUntil: 0, def: {}, view: { timeStopped: false } },
      { x: 50, y: 0, dead: false, removed: false, hp: 100, hiddenUntil: 0, clockStopUntil: 0, def: { boss: 'mvp' }, view: { timeStopped: false } },
    ],
  };
  assert.equal(triggerPunk(game), true);
  assert.equal(triggerPunk(game), false);
  assert.equal(clockGuardDamage(game, 300, 0, 0.75), 180);
  assert.equal(clockGuardDamage(game, 300, 0, 0.75), 300); // on cooldown

  assert.equal(triggerTimeholder(game, game.enemies[0], {}, ['magic']), true);
  assert.ok(game.enemies[0].clockStopUntil > 10);
  assert.equal(game.enemies[1].clockStopUntil, 0); // bosses immune

  const timers = captureClockCardTimers(game);
  const g2 = { time: 20, punkUntil: 0, punkReadyAt: 0, clockReadyAt: 0, timeholderReadyAt: 0 };
  restoreClockCardTimers(g2, timers.clockCardTimers);
  assert.ok(g2.punkReadyAt > 20 && g2.clockReadyAt > 20 && g2.timeholderReadyAt > 20);

  let added = 0;
  const fakeClone = { facingX: 0, facingY: 1, x: 0, y: 0, sprite: { alpha: 1, tint: 0 }, view: {}, update() {} };
  const fakeWorld = {
    time: 10,
    marionetteReadyAt: 0,
    stats: { maxHp: 500, ext: { marionette: 1 } },
    player: { x: 0, y: 0, dead: false, mirrorDecoy: null, cast() {} },
    entityLayer: { addChild() {} },
    addFx() { added++; },
  };
  const ok = castMarionetteOnDodge(fakeWorld, {
    makeClone: () => fakeClone,
    view: () => ({}),
    puff() {},
    sound() {},
  });
  assert.equal(ok, true);
  assert.equal(added, 1);
  assert.equal(fakeWorld.marionetteReadyAt, 10 + MARIONETTE_MIRROR.cooldown);
});
