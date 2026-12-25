import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  clearHdMapsManifestCache,
  getDefaultHdMapsEnabled,
  getHdMapsEnabled,
  getHdMode,
  getHdSpriteScale,
  getTargetAnisotropy,
  getWorldPixelRatio,
  loadHdMapsManifest,
  onHdMapsChange,
  onHdModeChange,
  resetHdStateCacheForTest,
  resolveHdMapAsset,
  setHdMapsEnabled,
  setHdMode,
  upscaleSpriteSheetData,
} from '../ro-survivors-frontend-2026-12-02/custom/hd-graphics.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HD_MAPS_DIR = path.resolve(__dirname, '../ro-survivors-frontend-2026-12-02/assets/maps_hd');

function makeImg(w, h, fill = [0, 0, 0, 0]) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = fill[0];
    data[i * 4 + 1] = fill[1];
    data[i * 4 + 2] = fill[2];
    data[i * 4 + 3] = fill[3];
  }
  return data;
}

function setPx(data, w, x, y, rgba) {
  const o = (y * w + x) * 4;
  data[o] = rgba[0];
  data[o + 1] = rgba[1];
  data[o + 2] = rgba[2];
  data[o + 3] = rgba[3];
}

function getPx(data, w, x, y) {
  const o = (y * w + x) * 4;
  return [data[o], data[o + 1], data[o + 2], data[o + 3]];
}

test('2x and 3x sprite upscalers smooth diagonal edges without black alpha halos', () => {
  const w = 4, h = 4;
  const src = makeImg(w, h, [0, 0, 0, 0]);
  const white = [250, 250, 250, 255];
  // Diagonal white staircase inside transparent background
  setPx(src, w, 1, 1, white);
  setPx(src, w, 2, 1, white);
  setPx(src, w, 1, 2, white);

  for (const scale of [2, 3]) {
    const out = upscaleSpriteSheetData(src, w, h, [[0, 0, w, h]], scale);
    assert.equal(out.width, w * scale);
    assert.equal(out.height, h * scale);
    assert.equal(out.scale, scale);

    // No opaque pixel may ever be darkened by transparent [0,0,0,0] bleed
    for (let i = 0; i < out.width * out.height; i++) {
      const a = out.data[i * 4 + 3];
      if (a > 0) {
        assert.equal(a, 255);
        assert.equal(out.data[i * 4], 250);
        assert.equal(out.data[i * 4 + 1], 250);
        assert.equal(out.data[i * 4 + 2], 250);
      }
    }
    // Check diagonal corner smoothing actually beveled the inner corner at (2,2) top-left subpixel
    const cornerPx = getPx(out.data, out.width, 2 * scale, 2 * scale);
    assert.deepEqual(cornerPx, white, `Expected diagonal corner beveled at scale ${scale}`);
  }
});

test('frame-isolated upscaling prevents zero-gap adjacent frames from bleeding into each other', () => {
  const w = 6, h = 3;
  const src = makeImg(w, h, [0, 0, 0, 0]);
  const red = [230, 30, 30, 255];
  const blue = [30, 80, 240, 255];
  // Frame 0: x=0..2 all red; Frame 1: x=3..5 all blue (0px gap!)
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 3; x++) setPx(src, w, x, y, red);
    for (let x = 3; x < 6; x++) setPx(src, w, x, y, blue);
  }
  const out = upscaleSpriteSheetData(src, w, h, [[0, 0, 3, 3], [3, 0, 3, 3]], 2);
  // Every pixel in frame 0 output (x=0..5) must remain pure red; every pixel in frame 1 (x=6..11) pure blue
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 6; x++) assert.deepEqual(getPx(out.data, out.width, x, y), red);
    for (let x = 6; x < 12; x++) assert.deepEqual(getPx(out.data, out.width, x, y), blue);
  }
});

test('HD mode selection controls sprite scale, 3D pixel ratio, anisotropy, and notifies listeners', () => {
  const events = [];
  const off = onHdModeChange(m => events.push(m));
  setHdMode('off');
  assert.equal(getHdMode(), 'off');
  assert.equal(getHdSpriteScale(), 1);
  assert.equal(getWorldPixelRatio('off', 3, 'high'), 1);
  assert.equal(getTargetAnisotropy('off', 16), 1);

  setHdMode('hd2');
  assert.equal(getHdSpriteScale(), 2);
  assert.equal(getWorldPixelRatio('hd2', 3, 'high'), 2);
  assert.equal(getTargetAnisotropy('hd2', 16), 8);

  setHdMode('hd3');
  assert.equal(getHdSpriteScale(), 3);
  assert.equal(getWorldPixelRatio('hd3', 3, 'high', false), 3);
  assert.equal(getWorldPixelRatio('hd3', 2, 'high', false), 2);
  assert.equal(getWorldPixelRatio('hd3', 3, 'high', true), 2);
  assert.equal(getTargetAnisotropy('hd3', 16), 16);
  assert.deepEqual(events.slice(-2), ['hd2', 'hd3']);
  off();
  setHdMode('hd2');
});

test('HD map pack preference defaults, persistence, manifest caching, and URL resolution', async () => {
  resetHdStateCacheForTest();
  assert.equal(getDefaultHdMapsEnabled(false), false);
  assert.equal(getDefaultHdMapsEnabled(true), false);

  const changes = [];
  const unsub = onHdMapsChange(v => changes.push(v));
  setHdMapsEnabled(false);
  assert.equal(getHdMapsEnabled(), false);
  setHdMapsEnabled(true);
  assert.equal(getHdMapsEnabled(), true);
  assert.deepEqual(changes.slice(-1), [true]);
  unsub();

  const fakeManifest = {
    version: 1,
    scale: 2,
    maps: {
      prontera_plaza: {
        atlas: 'atlas.webp',
        models: { 'models/t0.png': 'models/t0.webp' },
      },
    },
  };

  // Resolution when enabled vs disabled vs unknown map
  assert.equal(
    resolveHdMapAsset(fakeManifest, 'prontera_plaza', 'atlas.png', true),
    'assets/maps_hd/prontera_plaza/atlas.webp',
  );
  assert.equal(
    resolveHdMapAsset(fakeManifest, 'prontera_plaza', 'models/t0.png', true),
    'assets/maps_hd/prontera_plaza/models/t0.webp',
  );
  assert.equal(resolveHdMapAsset(fakeManifest, 'prontera_plaza', 'models/missing.png', true), null);
  assert.equal(resolveHdMapAsset(fakeManifest, 'prontera_plaza', 'atlas.png', false), null);
  assert.equal(resolveHdMapAsset(fakeManifest, 'prt_fild08', 'atlas.png', true), null);

  // Manifest loader caches successful fetch and retries after failure
  clearHdMapsManifestCache();
  let calls = 0;
  const failFetch = async () => { calls++; return { ok: false }; };
  assert.equal(await loadHdMapsManifest(failFetch), null);
  assert.equal(calls, 1);

  const okFetch = async () => { calls++; return { ok: true, json: async () => fakeManifest }; };
  const m1 = await loadHdMapsManifest(okFetch);
  const m2 = await loadHdMapsManifest(okFetch);
  assert.deepEqual(m1, fakeManifest);
  assert.strictEqual(m1, m2);
  assert.equal(calls, 2);
});

test('generated HD map manifest covers all 23 game maps with existing non-empty WebP textures', () => {
  const manifestPath = path.join(HD_MAPS_DIR, 'manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'assets/maps_hd/manifest.json should exist');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.scale, 2);
  const srcMapsDir = path.resolve(HD_MAPS_DIR, '../maps');
  const expectedMaps = fs.readdirSync(srcMapsDir, { withFileTypes: true })
    .filter(d => d.isDirectory() && fs.existsSync(path.join(srcMapsDir, d.name, 'atlas.png')))
    .map(d => d.name)
    .sort();
  assert.ok(expectedMaps.length >= 23, `expected at least 23 maps, found ${expectedMaps.length}`);
  assert.deepEqual(Object.keys(manifest.maps || {}).sort(), expectedMaps);
  for (const mapName of expectedMaps) {
    const entry = manifest.maps?.[mapName];
    assert.ok(entry, `manifest must include ${mapName}`);
    const atlasPath = path.join(HD_MAPS_DIR, mapName, entry.atlas);
    assert.ok(fs.existsSync(atlasPath) && fs.statSync(atlasPath).size > 10000, `${mapName} HD atlas must exist`);
    const modelEntries = Object.entries(entry.models || {});
    assert.ok(modelEntries.length > 0, `${mapName} must include HD model textures`);
    for (const [, rel] of modelEntries) {
      const p = path.join(HD_MAPS_DIR, mapName, rel);
      assert.ok(fs.existsSync(p) && fs.statSync(p).size >= 32, `missing HD model texture ${p}`);
      const hdr = fs.readFileSync(p).subarray(0, 12);
      assert.equal(hdr.subarray(0, 4).toString('ascii'), 'RIFF', `invalid RIFF header for ${p}`);
      assert.equal(hdr.subarray(8, 12).toString('ascii'), 'WEBP', `invalid WEBP header for ${p}`);
    }
  }
});

test('startup metadata bundles match assets/manifest.json sprites and strs completely', () => {
  const assetsDir = path.resolve(HD_MAPS_DIR, '..');
  const manifest = JSON.parse(fs.readFileSync(path.join(assetsDir, 'manifest.json'), 'utf8'));
  const spritesBundle = JSON.parse(fs.readFileSync(path.join(assetsDir, 'bundles/sprites-meta.json'), 'utf8'));
  const strBundle = JSON.parse(fs.readFileSync(path.join(assetsDir, 'bundles/str-meta.json'), 'utf8'));
  assert.deepEqual(Object.keys(spritesBundle).sort(), Object.keys(manifest.sprites || {}).sort());
  assert.deepEqual(Object.keys(strBundle).sort(), Object.keys(manifest.str || {}).sort());
});
