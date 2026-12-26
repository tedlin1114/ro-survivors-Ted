// Style-preserving HD upscaling & 3D crispness module (Phase A).
// Pure pixel algorithms (zero external dependencies) for RO character/monster sprites + 3D map filtering.

export const HD_STORAGE_KEY = 'ro-survivors-ted.hd-graphics.v1';
export const HD_MAPS_STORAGE_KEY = 'ro-survivors-ted.hd-maps.v1';
export const HD_MAPS_BASE_PATH = 'assets/maps_hd/';
export const HD_MODES = [
  { id: 'off', label: '原版像素', scale: 1 },
  { id: 'hd2', label: 'HD 2×', scale: 2 },
  { id: 'hd3', label: '極致 3×', scale: 3 },
];

const VALID_MODES = new Set(['off', 'hd2', 'hd3']);
const listeners = new Set();
const mapsListeners = new Set();
let cachedMode = null;
let cachedHdMaps = null;
let cachedManifestPromise = null;

export function isMobileTouchDevice() {
  try {
    if (globalThis.matchMedia?.('(pointer: coarse)')?.matches) return true;
    if ((globalThis.navigator?.maxTouchPoints ?? 0) > 0) return true;
  } catch {}
  return false;
}

// Keep large texture downloads opt-in on every device, including desktops.
export function getDefaultHdMapsEnabled() { return false; }

export function getHdMapsEnabled() {
  if (cachedHdMaps !== null) return cachedHdMaps;
  try {
    const raw = globalThis.localStorage?.getItem(HD_MAPS_STORAGE_KEY);
    if (raw === 'on') {
      cachedHdMaps = true;
      return true;
    }
    if (raw === 'off') {
      cachedHdMaps = false;
      return false;
    }
  } catch {}
  cachedHdMaps = getDefaultHdMapsEnabled();
  return cachedHdMaps;
}

export function setHdMapsEnabled(enabled) {
  const next = Boolean(enabled);
  const prev = getHdMapsEnabled();
  cachedHdMaps = next;
  try {
    globalThis.localStorage?.setItem(HD_MAPS_STORAGE_KEY, next ? 'on' : 'off');
  } catch {}
  if (next !== prev) {
    for (const fn of mapsListeners) {
      try { fn(next); } catch {}
    }
  }
  return next;
}

export function onHdMapsChange(fn) {
  mapsListeners.add(fn);
  return () => mapsListeners.delete(fn);
}

export function clearHdMapsManifestCache() {
  cachedManifestPromise = null;
}

export function resetHdStateCacheForTest() {
  cachedMode = null;
  cachedHdMaps = null;
  cachedManifestPromise = null;
}

export function loadHdMapsManifest(fetchImpl = globalThis.fetch, basePath = HD_MAPS_BASE_PATH) {
  if (cachedManifestPromise) return cachedManifestPromise;
  if (typeof fetchImpl !== 'function') return Promise.resolve(null);
  const url = `${basePath}manifest.json`;
  const p = Promise.resolve()
    .then(() => fetchImpl(url))
    .then((res) => (res && res.ok ? res.json() : null))
    .then((data) => {
      if (data && typeof data === 'object' && data.maps && typeof data.maps === 'object') {
        return data;
      }
      cachedManifestPromise = null;
      return null;
    })
    .catch(() => {
      cachedManifestPromise = null;
      return null;
    });
  cachedManifestPromise = p;
  return p;
}

export function resolveHdMapAsset(manifest, mapName, relPath, enabled = getHdMapsEnabled(), basePath = HD_MAPS_BASE_PATH) {
  if (!enabled || !manifest?.maps || !mapName || !relPath) return null;
  if (mapName === "tur_dun01" || mapName === "abyss_lake") mapName = "byalan_field";
  if (mapName === "abyss_lake_2") mapName = "payon_cave";
  if (mapName === "abyss_lake_3") mapName = "gef_dun01";
  if (mapName === "lhz_dun01") mapName = "c_tower2";
  if (mapName === "in_sphinx5") mapName = "pyramid";
  const entry = manifest.maps[mapName];
  if (!entry) return null;
  const rel = String(relPath).replace(/^\.\//, '');
  if ((rel === 'atlas.png' || rel === entry.atlas) && entry.atlas) {
    return `${basePath}${mapName}/${entry.atlas}`;
  }
  if (entry.models && Object.prototype.hasOwnProperty.call(entry.models, rel) && entry.models[rel]) {
    return `${basePath}${mapName}/${entry.models[rel]}`;
  }
  return null;
}

export function getHdMode() {
  if (cachedMode) return cachedMode;
  try {
    const raw = globalThis.localStorage?.getItem(HD_STORAGE_KEY);
    if (VALID_MODES.has(raw)) {
      cachedMode = raw;
      return cachedMode;
    }
  } catch {}
  cachedMode = 'hd2';
  return cachedMode;
}

export function setHdMode(mode) {
  const next = VALID_MODES.has(mode) ? mode : 'hd2';
  const prev = getHdMode();
  cachedMode = next;
  try {
    globalThis.localStorage?.setItem(HD_STORAGE_KEY, next);
  } catch {}
  if (next !== prev) {
    for (const fn of listeners) {
      try { fn(next); } catch {}
    }
  }
  return next;
}

export function onHdModeChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getHdSpriteScale(mode = getHdMode()) {
  return mode === 'hd3' ? 3 : mode === 'hd2' ? 2 : 1;
}

export function getWorldPixelRatio(mode = getHdMode(), dpr = 1, resLevel = 'high', isMobile = isMobileTouchDevice()) {
  const safeDpr = Math.max(1, Number(dpr) || 1);
  const isMid = resLevel === 'mid' || resLevel === 'medium';
  if (mode === 'off') {
    return resLevel === 'low' ? 0.65 : isMid ? 0.85 : 1;
  }
  const cap = isMobile ? 2 : (mode === 'hd3' ? 3 : 2);
  const mul = resLevel === 'low' ? 0.65 : isMid ? 0.85 : 1;
  return Math.max(1, Math.min(safeDpr, cap) * mul);
}

export function getHdSharpness(mode = getHdMode()) {
  return mode === 'hd3' ? 0.85 : mode === 'hd2' ? 0.55 : 0;
}

export function getTargetAnisotropy(mode = getHdMode(), maxAniso = 1) {
  const max = Math.max(1, Math.floor(Number(maxAniso) || 1));
  if (mode === 'off') return 1;
  return Math.min(max, mode === 'hd3' ? 16 : 8);
}

// Perceptual YUV distance (xBRZ-style) treating transparent pixels distinctly from opaque pixels.
function isOpaque(px) {
  return ((px >>> 24) & 255) >= 128;
}

function colorDist(a, b) {
  if (a === b) return 0;
  const oa = isOpaque(a);
  const ob = isOpaque(b);
  if (oa !== ob) return 999999;
  if (!oa && !ob) return 0;
  const r1 = a & 255, g1 = (a >>> 8) & 255, b1 = (a >>> 16) & 255;
  const r2 = b & 255, g2 = (b >>> 8) & 255, b2 = (b >>> 16) & 255;
  const dr = r1 - r2, dg = g1 - g2, db = b1 - b2;
  const dy = 0.299 * dr + 0.587 * dg + 0.114 * db;
  const du = -0.14713 * dr - 0.28886 * dg + 0.436 * db;
  const dv = 0.615 * dr - 0.51499 * dg - 0.10001 * db;
  return Math.abs(dy) * 48 + Math.abs(du) * 7 + Math.abs(dv) * 6;
}

// Weighted RGB blend that NEVER mixes transparent black into opaque edges.
function blendPx(dstPx, srcPx, weightNum, weightDen) {
  const od = isOpaque(dstPx);
  const os = isOpaque(srcPx);
  if (!od && !os) return 0;
  if (!od) return weightNum * 2 >= weightDen ? srcPx : 0;
  if (!os) return weightNum * 2 >= weightDen ? 0 : dstPx;
  const w2 = weightNum / weightDen;
  const w1 = 1 - w2;
  const r = Math.round((dstPx & 255) * w1 + (srcPx & 255) * w2);
  const g = Math.round(((dstPx >>> 8) & 255) * w1 + ((srcPx >>> 8) & 255) * w2);
  const b = Math.round(((dstPx >>> 16) & 255) * w1 + ((srcPx >>> 16) & 255) * w2);
  return (255 << 24) | (b << 16) | (g << 8) | r;
}

const YUV_EQ_THRESHOLD = 1400;
function similar(a, b) {
  return colorDist(a, b) <= YUV_EQ_THRESHOLD;
}

// Upscale a single frame rectangle (fx, fy, fw, fh) by 2x using EPX/xBR-inspired diagonal corner smoothing.
function upscaleFrame2x(src32, srcW, dst32, dstW, fx, fy, fw, fh) {
  const xEnd = fx + fw;
  const yEnd = fy + fh;
  for (let y = fy; y < yEnd; y++) {
    const yUp = y > fy ? y - 1 : fy;
    const yDn = y + 1 < yEnd ? y + 1 : yEnd - 1;
    const row = y * srcW;
    const rowUp = yUp * srcW;
    const rowDn = yDn * srcW;
    const dRow0 = (y * 2) * dstW;
    const dRow1 = dRow0 + dstW;

    for (let x = fx; x < xEnd; x++) {
      const E = src32[row + x];
      const xLt = x > fx ? x - 1 : fx;
      const xRt = x + 1 < xEnd ? x + 1 : xEnd - 1;

      const B = src32[rowUp + x];
      const H = src32[rowDn + x];
      const D = src32[row + xLt];
      const F = src32[row + xRt];

      let e0 = E, e1 = E, e2 = E, e3 = E;

      // Only smooth corners when opposing cardinal neighbors are NOT similar (preserves 1px thin lines & eyes!)
      if (!similar(B, H) && !similar(D, F)) {
        const A = src32[rowUp + xLt];
        const C = src32[rowUp + xRt];
        const G = src32[rowDn + xLt];
        const I = src32[rowDn + xRt];

        // Top-left corner (D & B form a diagonal)
        if (similar(D, B) && (!similar(E, A) || !similar(E, I))) {
          e0 = blendPx(E, similar(D, E) ? D : blendPx(D, B, 1, 2), 3, 4);
        }
        // Top-right corner (B & F)
        if (similar(B, F) && (!similar(E, C) || !similar(E, G))) {
          e1 = blendPx(E, similar(F, E) ? F : blendPx(B, F, 1, 2), 3, 4);
        }
        // Bottom-left corner (D & H)
        if (similar(D, H) && (!similar(E, G) || !similar(E, C))) {
          e2 = blendPx(E, similar(D, E) ? D : blendPx(D, H, 1, 2), 3, 4);
        }
        // Bottom-right corner (H & F)
        if (similar(H, F) && (!similar(E, I) || !similar(E, A))) {
          e3 = blendPx(E, similar(F, E) ? F : blendPx(H, F, 1, 2), 3, 4);
        }
      }

      const dx = x * 2;
      dst32[dRow0 + dx] = e0;
      dst32[dRow0 + dx + 1] = e1;
      dst32[dRow1 + dx] = e2;
      dst32[dRow1 + dx + 1] = e3;
    }
  }
}

// Upscale a single frame rectangle (fx, fy, fw, fh) by 3x using Scale3x/xBR-inspired multi-tap corner smoothing.
function upscaleFrame3x(src32, srcW, dst32, dstW, fx, fy, fw, fh) {
  const xEnd = fx + fw;
  const yEnd = fy + fh;
  for (let y = fy; y < yEnd; y++) {
    const yUp = y > fy ? y - 1 : fy;
    const yDn = y + 1 < yEnd ? y + 1 : yEnd - 1;
    const row = y * srcW;
    const rowUp = yUp * srcW;
    const rowDn = yDn * srcW;
    const dRow0 = (y * 3) * dstW;
    const dRow1 = dRow0 + dstW;
    const dRow2 = dRow1 + dstW;

    for (let x = fx; x < xEnd; x++) {
      const E = src32[row + x];
      const xLt = x > fx ? x - 1 : fx;
      const xRt = x + 1 < xEnd ? x + 1 : xEnd - 1;

      const B = src32[rowUp + x];
      const H = src32[rowDn + x];
      const D = src32[row + xLt];
      const F = src32[row + xRt];

      let e0 = E, e1 = E, e2 = E;
      let e3 = E, e4 = E, e5 = E;
      let e6 = E, e7 = E, e8 = E;

      if (!similar(B, H) && !similar(D, F)) {
        const A = src32[rowUp + xLt];
        const C = src32[rowUp + xRt];
        const G = src32[rowDn + xLt];
        const I = src32[rowDn + xRt];

        const db = similar(D, B);
        const bf = similar(B, F);
        const dh = similar(D, H);
        const hf = similar(H, F);

        if (db) {
          const c = blendPx(D, B, 1, 2);
          e0 = blendPx(E, c, 7, 8);
          if (!similar(E, C)) e1 = blendPx(E, B, 1, 2);
          if (!similar(E, G)) e3 = blendPx(E, D, 1, 2);
        }
        if (bf) {
          const c = blendPx(B, F, 1, 2);
          e2 = blendPx(E, c, 7, 8);
          if (!similar(E, A)) e1 = blendPx(E, B, 1, 2);
          if (!similar(E, I)) e5 = blendPx(E, F, 1, 2);
        }
        if (dh) {
          const c = blendPx(D, H, 1, 2);
          e6 = blendPx(E, c, 7, 8);
          if (!similar(E, A)) e3 = blendPx(E, D, 1, 2);
          if (!similar(E, I)) e7 = blendPx(E, H, 1, 2);
        }
        if (hf) {
          const c = blendPx(H, F, 1, 2);
          e8 = blendPx(E, c, 7, 8);
          if (!similar(E, C)) e5 = blendPx(E, F, 1, 2);
          if (!similar(E, G)) e7 = blendPx(E, H, 1, 2);
        }
      }

      const dx = x * 3;
      dst32[dRow0 + dx] = e0;
      dst32[dRow0 + dx + 1] = e1;
      dst32[dRow0 + dx + 2] = e2;
      dst32[dRow1 + dx] = e3;
      dst32[dRow1 + dx + 1] = e4;
      dst32[dRow1 + dx + 2] = e5;
      dst32[dRow2 + dx] = e6;
      dst32[dRow2 + dx + 1] = e7;
      dst32[dRow2 + dx + 2] = e8;
    }
  }
}

/**
 * Pure frame-isolated sprite sheet upscaler (works in both Node tests and browser).
 * Upscales each frame rect independently inside its clamped bounds so adjacent frames NEVER bleed.
 */
export function upscaleSpriteSheetData(srcData, srcW, srcH, frames, scale) {
  if (scale !== 2 && scale !== 3) {
    return { data: srcData, width: srcW, height: srcH, scale: 1 };
  }
  const dstW = srcW * scale;
  const dstH = srcH * scale;
  const dstBytes = new Uint8ClampedArray(dstW * dstH * 4);
  const src32 = new Uint32Array(srcData.buffer, srcData.byteOffset, srcW * srcH);
  const dst32 = new Uint32Array(dstBytes.buffer);

  const rects = Array.isArray(frames) && frames.length
    ? frames
    : [{ x: 0, y: 0, w: srcW, h: srcH }];

  const seen = new Set();
  for (const fr of rects) {
    const fx = Math.max(0, Math.floor(Array.isArray(fr) ? fr[0] : (fr?.x ?? 0)));
    const fy = Math.max(0, Math.floor(Array.isArray(fr) ? fr[1] : (fr?.y ?? 0)));
    const fw = Math.min(srcW - fx, Math.floor(Array.isArray(fr) ? fr[2] : (fr?.w ?? 0)));
    const fh = Math.min(srcH - fy, Math.floor(Array.isArray(fr) ? fr[3] : (fr?.h ?? 0)));
    if (fw <= 0 || fh <= 0) continue;
    const key = `${fx},${fy},${fw},${fh}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (scale === 2) upscaleFrame2x(src32, srcW, dst32, dstW, fx, fy, fw, fh);
    else upscaleFrame3x(src32, srcW, dst32, dstW, fx, fy, fw, fh);
  }
  return { data: dstBytes, width: dstW, height: dstH, scale };
}

/**
 * Browser helper: upscales an HTMLCanvasElement / HTMLImageElement / ImageBitmap into an Sx HD canvas.
 * Guards max WebGL texture dimension (4096) so large sheets automatically fall back to 2x or 1x safely!
 */
export function buildHdSpriteCanvas(sourceResource, frames, desiredScale = getHdSpriteScale(), maxTexSize = 4096) {
  if (!sourceResource || desiredScale <= 1) return null;
  const srcW = sourceResource.naturalWidth || sourceResource.width || 0;
  const srcH = sourceResource.naturalHeight || sourceResource.height || 0;
  if (srcW <= 0 || srcH <= 0) return null;

  const scale = selectSpriteScale(srcW, srcH, desiredScale, maxTexSize);
  if (scale <= 1) return null;

  let srcImageData;
  if (sourceResource instanceof ImageData) {
    srcImageData = sourceResource;
  } else {
    const tmp = document.createElement('canvas');
    tmp.width = srcW;
    tmp.height = srcH;
    const tctx = tmp.getContext('2d', { willReadFrequently: true });
    tctx.drawImage(sourceResource, 0, 0);
    srcImageData = tctx.getImageData(0, 0, srcW, srcH);
    tmp.width = tmp.height = 0;
  }

  const out = upscaleSpriteSheetData(srcImageData.data, srcW, srcH, frames, scale);
  const canvas = document.createElement('canvas');
  canvas.width = out.width;
  canvas.height = out.height;
  const ctx = canvas.getContext('2d');
  ctx.putImageData(new ImageData(out.data, out.width, out.height), 0, 0);
  return { canvas, scale: out.scale };
}

export function selectSpriteScale(srcW, srcH, desiredScale, maxTexSize = 4096, mobile = isMobileTouchDevice()) {
  const dimLimit = mobile ? Math.min(maxTexSize, 2048) : maxTexSize;
  const pixelBudget = mobile ? 2_500_000 : 12_000_000;
  let scale = Math.min(3, desiredScale);
  while (scale > 1 && (srcW * scale > dimLimit || srcH * scale > dimLimit || srcW * srcH * scale * scale > pixelBudget)) {
    scale--;
  }
  return scale;
}

const ultraTerrain = new Set(['byalan_field', 'payon_cave', 'gef_dun01', 'gl_prison1',
  'prontera', 'prontera_field', 'prontera_plaza', 'prt_fild08',
  'endless', 'festival', 'gef_fild08', 'gef_fild09_sur', 'geffen_field', 'goblin_camp',
  'goblin_pit', 'pay_fild08', 'payon_field', 'prt_maze02', 'prt_sewer', 'pyramid',
  'sunken', 'sunken_deck']);

export function terrainTier() {
  return !getHdMapsEnabled() ? 'original' : getHdMode() === 'hd3' ? 'ultra' : 'hd';
}

// Only request one resolution at a time. Already-4096 atlases reuse their HD URL.
export async function loadTerrainTexture(load, original, hd, tier) {
  const paths = [original];
  if (hd && tier !== 'original') {
    paths.unshift(hd);
    if (tier === 'ultra' && hd.endsWith('/atlas.webp') && ultraTerrain.has(hd.split('/').at(-2))) {
      paths.unshift(hd.replace(/atlas\.webp$/, 'atlas-4k.webp'));
    }
  }
  for (const url of paths) {
    try { return { tex: await load(url, true), url }; }
    catch (error) { if (url === original) throw error; }
  }
}
