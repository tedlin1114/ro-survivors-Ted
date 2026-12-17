import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MOON_BELL_TUNING,
  STAGE_BASE_HP_MULT,
  computeBellGuideState,
  computeCardAwareMonsterHpMult,
  countSocketedCards,
  evaluateSecondJobChecklist,
  renderSecondJobChecklistHtml,
} from '../ro-survivors-frontend-2026-12-02/custom/step0-fixes.mjs';

test('2nd job checklist clearly separates met vs missing requirements and unlocks ready CTA', () => {
  // Player at Job Lv 50 but missing GS 185 & Moonlight Flower
  const partial = evaluateSecondJobChecklist(
    { job: 'swordsman', jobLevel: 50, mvpsDefeated: ['eddga'] },
    140,
  );
  assert.equal(partial.promoted, false);
  assert.equal(partial.ready, false);
  assert.equal(partial.items.find(i => i.id === 'jobLv').ok, true);
  assert.equal(partial.items.find(i => i.id === 'gs').ok, false);
  assert.equal(partial.items.find(i => i.id === 'mvp').ok, false);
  assert.match(partial.summary, /2 項/);
  const htmlPartial = renderSecondJobChecklistHtml(partial, true);
  assert.match(htmlPartial, /目前 GS 140 \/ 185/);
  assert.doesNotMatch(htmlPartial, /data-go-promo-captain/);

  // Player meeting all 3 conditions
  const ready = evaluateSecondJobChecklist(
    { job: 'swordsman', jobLevel: 50, mvpsDefeated: ['eddga', 'moonlight'] },
    210,
  );
  assert.equal(ready.ready, true);
  assert.ok(ready.items.every(i => i.ok));
  const htmlReady = renderSecondJobChecklistHtml(ready, true);
  assert.match(htmlReady, /data-go-promo-captain="1"/);
  assert.match(htmlReady, /前往找遠征隊長/);

  // Already promoted character returns promoted:true and empty checklist HTML
  const done = evaluateSecondJobChecklist({ job: 'swordsman', promotion: 'knight', jobLevel: 50 }, 250);
  assert.equal(done.promoted, true);
  assert.equal(renderSecondJobChecklistHtml(done, true), '');
});

test('Moon Bell guide computes safe zone, sealed state, urgent tone, and offscreen edge arrow', () => {
  // Inside safe circle (including slight rim forgiveness)
  const inside = computeBellGuideState({
    playerX: 100,
    playerY: 100,
    bellX: 100 + MOON_BELL_TUNING.safeRadius + 4,
    bellY: 100,
    remaining: 6.2,
    sealed: false,
  });
  assert.equal(inside.inside, true);
  assert.equal(inside.tone, 'safe');

  // Outside and offscreen to the right
  const off = computeBellGuideState({
    playerX: 0,
    playerY: 0,
    bellX: 420,
    bellY: 0,
    remaining: 2.8,
    sealed: false,
    playerScreen: { x: 640, y: 400 },
    bellScreen: { x: 1600, y: 400 },
    viewportW: 1280,
    viewportH: 800,
  });
  assert.equal(off.inside, false);
  assert.equal(off.offscreen, true);
  assert.equal(off.tone, 'urgent');
  assert.ok(off.edgeX <= 1280 - 50 && off.edgeX >= 1200);
  assert.ok(Math.abs(off.angleDeg) < 1);

  // Sealed bell never counts as safe even if standing under it
  const sealed = computeBellGuideState({
    playerX: 0,
    playerY: 0,
    bellX: 0,
    bellY: 0,
    remaining: 15,
    sealed: true,
    bossName: '九尾狐',
  });
  assert.equal(sealed.inside, false);
  assert.equal(sealed.tone, 'sealed');
  assert.match(sealed.title, /九尾狐/);
});

test('card-aware monster base HP multiplier scales fairly by stage tier and socketed cards', () => {
  // Lv.1 Stage 1 with 0 cards stays approachable
  assert.equal(
    computeCardAwareMonsterHpMult({ stageId: 'prontera', equippedItems: [] }),
    STAGE_BASE_HP_MULT.prontera,
  );

  // Mid-stage Payon Cave with 4 socketed cards gets substantial HP increase
  const fourCards = [
    { inst: { cards: [4001, 4002] } },
    { inst: { cards: [4010] } },
    { inst: { cards: [4015] } },
  ];
  assert.equal(countSocketedCards(fourCards), 4);
  assert.equal(
    computeCardAwareMonsterHpMult({ stageId: 'payon_cave', equippedItems: fourCards }),
    Number((1.65 * 1.48).toFixed(3)),
  );

  // Late-game Glast Heim with 12 cards hits +120% card cap cleanly
  const twelveCards = [{ inst: { cards: [1, 2, 3, 4] } }, { inst: { cards: [5, 6, 7, 8] } }, { inst: { cards: [9, 10, 11, 12] } }];
  assert.equal(
    computeCardAwareMonsterHpMult({ stageId: 'glast_heim', equippedItems: twelveCards }),
    Number((1.85 * 2.2).toFixed(3)),
  );

  // Story quests stay capped for accessibility; co-op stays 1.0x to avoid server desync
  assert.equal(
    computeCardAwareMonsterHpMult({ stageId: 'glast_heim', equippedItems: twelveCards, isStory: true }),
    1.45,
  );
  assert.equal(
    computeCardAwareMonsterHpMult({ stageId: 'glast_heim', equippedItems: twelveCards, isCoop: true }),
    1,
  );
});
