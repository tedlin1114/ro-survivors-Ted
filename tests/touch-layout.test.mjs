import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTouchLayout, placeTouchControls, TOUCH_LAYOUT_KEY } from '../ro-survivors-frontend-2026-12-02/custom/touch-layout.mjs';
import { isSaveKey } from '../ro-survivors-frontend-2026-12-02/custom/quality-of-life-core.mjs';

const phone = { width: 374, height: 772, orientation: 'portrait', small: true, short: false };
const wide = { width: 776, height: 340, orientation: 'landscape', small: true, short: true };
const overlaps = (a, b) => a.left < b.left + b.width && a.left + a.width > b.left &&
  a.top < b.top + b.height && a.top + a.height > b.top;

test('touch preferences are device-local and reset without changing character saves', () => {
  assert.equal(isSaveKey(TOUCH_LAYOUT_KEY), false);
  const empty = { portrait: {}, landscape: {}, compact: false };
  for (const input of [null, undefined, 'bad', { compact: 'true', portrait: { invalid: {} } }]) {
    assert.deepEqual(normalizeTouchLayout(input), empty);
  }
  const prefs = normalizeTouchLayout({ portrait: { pause: { x: .3, y: .7, size: 110, opacity: 75 } }, compact: true });
  const draft = normalizeTouchLayout(JSON.parse(JSON.stringify(prefs)));
  assert.deepEqual(draft, prefs);
  draft.portrait.pause.size = 150;
  assert.equal(prefs.portrait.pause.size, 110);
  assert.deepEqual(prefs.landscape, {});
  assert.deepEqual(normalizeTouchLayout(), empty);
});

test('malformed settings cannot hide, shrink or disable pause or pin the floating joystick', () => {
  const { portrait } = normalizeTouchLayout({ portrait: {
    pause: { x: -12, y: 3, opacity: 0, size: -1, hidden: true },
    battle: { x: NaN, y: .5, size: 1e6, opacity: Infinity },
    stick: { x: .5, y: .2, size: 0, opacity: 22 },
    map: { x: '1', y: 1, size: '90', opacity: '10%' },
  } });
  assert.deepEqual(portrait.pause, { x: 0, y: 1, size: 100, opacity: 70 });
  assert.deepEqual(portrait.battle, { size: 150, opacity: 100 });
  assert.deepEqual(portrait.stick, { size: 75, opacity: 35 });
  assert.deepEqual(portrait.map, { size: 100, opacity: 100 });
});

test('dragging to a corner preserves edge anchoring on resize and expanded battle menus fit', () => {
  for (const area of [phone, wide, { ...wide, width: 518, height: 241 }, { ...phone, width: 800, height: 1000, small: false }]) {
    for (const x of [0, .3, 1]) for (const y of [0, .6, 1]) {
      const item = { x, y, size: 150 };
      const boxes = placeTouchControls(area, { pause: item, battle: item, map: item }, { battle: { width: 56, height: 261 } });
      for (const box of Object.values(boxes)) {
        assert.ok(box.left >= 0 && box.top >= 0);
        assert.ok(box.left + box.width <= area.width + .01 && box.top + box.height <= area.height + .01);
      }
      assert.equal(boxes.pause.left, (area.width - 69) * x);
      assert.equal(boxes.pause.top, (area.height - 69) * y);
      assert.ok(!overlaps(boxes.pause, boxes.battle));
      assert.ok(!overlaps(boxes.pause, boxes.map));
      assert.ok(!overlaps(boxes.map, boxes.battle));
    }
  }
});

test('timer and active buttons keep their hit areas when a saved position conflicts', () => {
  const timer = { left: 260, top: 135, width: 112, height: 200 };
  const item = { x: 1, y: .25 };
  const boxes = placeTouchControls(phone, { pause: item, battle: item, map: item }, {}, [timer]);
  for (const box of [boxes.pause, boxes.battle, boxes.map]) assert.ok(!overlaps(box, timer));
  assert.ok(!overlaps(boxes.pause, boxes.battle));
  assert.ok(!overlaps(boxes.map, boxes.battle));
  assert.ok(!overlaps(boxes.pause, boxes.map));
});
