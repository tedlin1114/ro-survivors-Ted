import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  PRISON_ID, PRISON_MONSTERS, PRISON_STAGE, PRISON_GEAR, PRISON_STUN, PRISON_SLEEP,
  KNIGHTS_ID, KNIGHTS_MONSTERS, KNIGHTS_STAGE, KNIGHTS_GEAR, GIANT_WHISPER,
  DARK_SET_CARDS, darkSetText, lanceFormation, whipSwing, chainAngles, darkWaveAngles,
  hallClearIds, hallChronicle, resumeKnightsHall, applyKnightsCardStats, knightsHpFactor,
  variableCastFactor, prisonCardDamage, prisonCardHit, prisonCardCounter,
  aliceHitFactor, isMagicBurst, isFireBurst,
} from '../ro-survivors-frontend-2026-12-02/standalone-glast-heim.js';
import { usesSweptMovement } from '../ro-survivors-frontend-2026-12-02/standalone-pyramid.js';
import { skillHealing } from '../ro-survivors-frontend-2026-12-02/standalone-party-healing.js';
import { STAGE_BASE_HP_MULT } from '../ro-survivors-frontend-2026-12-02/custom/step0-fixes.mjs';

const ROOT = fileURLToPath(new URL('../ro-survivors-frontend-2026-12-02/', import.meta.url));
const ASSETS_DIR = path.join(ROOT, 'assets');

test('Batch 2 manifest and disk assets exist for Glast Heim Chivalry 1F & Underprison 2F', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ASSETS_DIR, 'manifest.json'), 'utf8'));

  for (const mapId of [KNIGHTS_ID, PRISON_ID]) {
    assert.ok(manifest.maps[mapId], `manifest.maps missing ${mapId}`);
    for (const reqFile of ['map.json', 'atlas.png', 'walk.bin', 'models.json']) {
      const p = path.join(ASSETS_DIR, 'maps', mapId, reqFile);
      assert.ok(fs.existsSync(p) && fs.statSync(p).size > 0, `missing map file ${p}`);
    }
    const banner = path.join(ASSETS_DIR, 'stages', `${mapId}.jpg`);
    assert.ok(fs.existsSync(banner) && fs.statSync(banner).size > 0, `missing banner ${banner}`);
  }

  for (const sp of [
    'raydric', 'raydric_archer', 'alice', 'whisper_boss', 'dark_illusion',
    'skel_prisoner', 'zombie_prisoner', 'injustice', 'rybio', 'phendark', 'zealotus',
    'alice_pet', 'aliza_pet', 'zealotus_pet',
  ]) {
    const rel = manifest.sprites[sp];
    assert.ok(rel, `manifest.sprites missing ${sp}`);
    const jsonPath = path.join(ASSETS_DIR, rel);
    assert.ok(fs.existsSync(jsonPath) && fs.statSync(jsonPath).size > 0, `missing sprite json ${jsonPath}`);
    const spJson = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    const imgName = spJson.meta?.image || `${sp}.png`;
    const pngPath = path.join(path.dirname(jsonPath), imgName);
    assert.ok(fs.existsSync(pngPath) && fs.statSync(pngPath).size > 0, `missing sprite png ${pngPath}`);
  }

  for (const cardId of ['4133', '4187', '4253', '4303', '4169', '4277', '4268', '4194', '4222', '4275', '4329']) {
    const entry = manifest.cards[cardId];
    assert.ok(entry?.image, `manifest.cards missing ${cardId}`);
    const cardPath = path.join(ASSETS_DIR, entry.image);
    assert.ok(fs.existsSync(cardPath) && fs.statSync(cardPath).size > 0, `missing card image ${cardPath}`);
  }

  for (const eggId of ['9026', '9027', '9120']) {
    const item = manifest.items[eggId];
    assert.ok(item?.icon, `manifest.items missing egg ${eggId}`);
    assert.ok(fs.existsSync(path.join(ASSETS_DIR, item.icon)));
    if (item.art) assert.ok(fs.existsSync(path.join(ASSETS_DIR, item.art)));
  }

  assert.ok(manifest.fxTextures.tex_prison_chain);
  assert.ok(fs.existsSync(path.join(ASSETS_DIR, manifest.fxTextures.tex_prison_chain)));

  for (const sKey of ['gl_knt01_raydric_attack', 'gl_prison1_whip', 'gl_prison1_chain', 'pets_alice_stand']) {
    assert.ok(manifest.sounds[sKey], `missing sound ${sKey}`);
    assert.ok(fs.existsSync(path.join(ASSETS_DIR, manifest.sounds[sKey])));
  }
});

test('Batch 2 stages, gear drops, swept walls, and balance table wire cleanly', () => {
  const mainJs = fs.readFileSync(path.join(ROOT, 'build/main-B5fPZH1M.js'), 'utf8');
  const soulJs = fs.readFileSync(path.join(ROOT, 'build/soul_linker-JI7_ZzFw.js'), 'utf8');

  assert.match(soulJs, /KNIGHTS_MONSTERS/);
  assert.match(soulJs, /PRISON_MONSTERS/);
  assert.match(soulJs, /registerKnightsCards/);
  assert.match(soulJs, /registerPrisonCards/);
  assert.match(soulJs, /linkKnightsDrops\(Dr\);linkPrisonDrops\(Dr\)/);
  assert.match(soulJs, /KNIGHTS_GEAR,PRISON_GEAR/);
  assert.match(mainJs, /\{id:KNIGHTS_ID,name:KNIGHTS_NAME,place:"Salón sur",levels:"68–72",tier:4,gsMin:580,after:CLOCK_TOWER_ID/);
  assert.match(mainJs, /\{id:PRISON_ID,name:PRISON_NAME,place:"Bloque de celdas",levels:"72–76",tier:4,gsMin:610,after:KNIGHTS_ID/);
  assert.equal(STAGE_BASE_HP_MULT.gl_knt01, 1.65);
  assert.equal(STAGE_BASE_HP_MULT.gl_prison1, 1.70);

  assert.equal(usesSweptMovement({ script: { map: KNIGHTS_ID } }), true);
  assert.equal(usesSweptMovement({ script: { map: PRISON_ID } }), true);
  assert.equal(usesSweptMovement({ script: { map: 'geffen' } }), false);
  assert.ok(Math.abs(skillHealing({ stats: { skillHealMult: 1.12 } }, 100) - 112) < 1e-9);
});

test('Batch 2 card stats, cast time, physical guard, and set bonus behave deterministically', () => {
  const statsLow = { atk: 100, critChance: 0.1, ext: { giantWhisper: 1, counterStunChance: PRISON_STUN.chance } };
  applyKnightsCardStats(statsLow, { str: 79, vit: 79, luk: 79, dex: 76 });
  assert.equal(statsLow.atk, 100);
  assert.equal(statsLow.ext.counterStunChance, PRISON_STUN.chance);

  const statsHigh = { atk: 100, critChance: 0.1, ext: { giantWhisper: 2, counterStunChance: PRISON_STUN.chance } };
  applyKnightsCardStats(statsHigh, { str: 80, vit: 80, luk: 80, dex: 77 });
  assert.equal(statsHigh.atk, 100 + GIANT_WHISPER.atk * 2);
  assert.ok(Math.abs(statsHigh.critChance - (0.1 + GIANT_WHISPER.crit * 2)) < 1e-9);
  assert.ok(Math.abs(statsHigh.ext.giantWhisperHp - GIANT_WHISPER.hp * 2) < 1e-9);
  assert.ok(Math.abs(statsHigh.ext.counterStunChance - PRISON_STUN.chance * PRISON_STUN.dexFactor) < 1e-9);

  // Dark Illusion + Dark Lord card set counts once (10% HP) and reduces cast time
  assert.deepEqual(DARK_SET_CARDS, [4169, 4168]);
  assert.ok(Math.abs(knightsHpFactor({ darkIllusion: 0.4, darkLordMeteorChance: 0.2, giantWhisperHp: 0.03 }) - 1.13) < 1e-9);
  assert.ok(Math.abs(variableCastFactor({ darkIllusion: 0.2 }) - 0.8) < 1e-9);
  assert.ok(darkSetText((_es, _en, zh) => zh).includes('10%'));

  // Alice card reduces boss physical hits by 40%, increases normal mob hits by 40%
  assert.ok(Math.abs(aliceHitFactor(0.4, 'mvp') - 0.6) < 1e-9);
  assert.ok(Math.abs(aliceHitFactor(0.4, false) - 1.4) < 1e-9);
  assert.equal(isMagicBurst('blaze'), true);
  assert.equal(isMagicBurst('slash'), false);
  assert.equal(isFireBurst('fire'), true);
});

test('Batch 2 Prison cards, boss skills, and legacy hall migration work cleanly', () => {
  assert.ok(Math.abs(prisonCardDamage({ performerDamage: 0.1 }, { src: 'arrow_vulcan', final: false }) - 1.1) < 1e-9);
  assert.equal(prisonCardDamage({ performerDamage: 0.1 }, { src: 'bash', final: false }), 1);

  let stolen = 0;
  let sonicFired = 0;
  const scheduled = [];
  const game = {
    time: 10,
    player: { dead: false },
    stats: { ext: { sonicBlowChance: 0.08, humanDrain: 0.01, counterStunChance: 0.5, counterSleepChance: 0.5 } },
    sonicBlowReadyAt: 0,
    stealLife: v => { stolen += v; },
    schedule: (_delay, fn) => scheduled.push(fn),
    hp: 100,
  };
  const mob = { dead: false, removed: false, hp: 500, def: { boss: false }, stunUntil: 0, sleepUntil: 0 };
  prisonCardHit(game, mob, 200, { src: 'bash' }, {
    tags: ['physical', 'melee'], race: 'demihuman', random: () => 0.01,
    sonicBlow: () => ({ fire: () => { sonicFired++; } }),
  });
  assert.equal(stolen, 2);
  scheduled.forEach(fn => fn());
  assert.equal(sonicFired, 1);

  prisonCardCounter(game, mob, () => 0.1);
  assert.equal(mob.stunUntil, 10 + PRISON_STUN.seconds);
  assert.equal(mob.sleepUntil, 10 + PRISON_SLEEP.seconds);

  const boss = { def: { boss: 'mvp' }, stunUntil: 0, sleepUntil: 0 };
  prisonCardCounter(game, boss, () => 0.0);
  assert.equal(boss.stunUntil, 0);
  assert.equal(boss.sleepUntil, 0);

  // Boss patterns & legacy chronicle migration
  assert.equal(lanceFormation({ x: 100, y: 100 }, false).length, 3);
  assert.equal(lanceFormation({ x: 100, y: 100 }, true).length, 6);
  assert.equal(chainAngles(() => 0.5).length, 8);
  assert.deepEqual(hallClearIds(['abyss_commander', 'dark_lord']), ['dark_illusion', 'dark_lord']);
  const chr = hallChronicle({ kills: { abyss_commander: 2 }, seen: ['mvp_abyss_commander_1'] });
  assert.equal(chr.kills.dark_illusion, 2);
  assert.equal(chr.kills.abyss_commander, undefined);
  assert.ok(chr.seen.includes('mvp_dark_illusion_1'));
  const resumed = resumeKnightsHall({ bosses: [{ id: 'abyss_commander' }], mvpsKilled: ['abyss_commander'], killsBy: [['abyss_commander', 3]] });
  assert.equal(resumed.bosses[0].id, 'dark_illusion');
  assert.deepEqual(resumed.mvpsKilled, ['dark_illusion']);
  assert.deepEqual(resumed.killsBy, [['dark_illusion', 3]]);
});
