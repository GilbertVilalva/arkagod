// On-demand image asset loader with black-background alpha keying for dark-fantasy sprites.
// Loads ONLY what the active screen/stage needs (eliminating eager 35-image + 17-BFS startup hitches).

import type { BossKind, GodThemeId, PaddleSkinId } from './types';

export interface LoadedAssets {
  zeusBg: HTMLImageElement | null;
  mesopotamiaBg: HTMLImageElement | null;
  aethelBg: HTMLImageElement | null;
  zeusBossMasked: HTMLCanvasElement | null;
  irisBossMasked: HTMLCanvasElement | null;
  hadesBossMasked: HTMLCanvasElement | null;
  poseidonBossMasked: HTMLCanvasElement | null;
  athenaBossMasked: HTMLCanvasElement | null;
  pazuzuBossMasked: HTMLCanvasElement | null;
  ishtarBossMasked: HTMLCanvasElement | null;
  gilgameshBossMasked: HTMLCanvasElement | null;
  tiamatBossMasked: HTMLCanvasElement | null;
  mardukBossMasked: HTMLCanvasElement | null;
  vaelenBossMasked: HTMLCanvasElement | null;
  sorynBossMasked: HTMLCanvasElement | null;
  kaelorBossMasked: HTMLCanvasElement | null;
  nyraBossMasked: HTMLCanvasElement | null;
  archonSolisBossMasked: HTMLCanvasElement | null;
  classicPaddleRefMasked: HTMLCanvasElement | null;
  zeusPaddleRefMasked: HTMLCanvasElement | null;
  mardukPaddleRefMasked: HTMLCanvasElement | null;
  solisPaddleRefMasked: HTMLCanvasElement | null;
  athenaShieldRefMasked: HTMLCanvasElement | null;
}

const assets: LoadedAssets = {
  zeusBg: null,
  mesopotamiaBg: null,
  aethelBg: null,
  zeusBossMasked: null,
  irisBossMasked: null,
  hadesBossMasked: null,
  poseidonBossMasked: null,
  athenaBossMasked: null,
  pazuzuBossMasked: null,
  ishtarBossMasked: null,
  gilgameshBossMasked: null,
  tiamatBossMasked: null,
  mardukBossMasked: null,
  vaelenBossMasked: null,
  sorynBossMasked: null,
  kaelorBossMasked: null,
  nyraBossMasked: null,
  archonSolisBossMasked: null,
  classicPaddleRefMasked: null,
  zeusPaddleRefMasked: null,
  mardukPaddleRefMasked: null,
  solisPaddleRefMasked: null,
  athenaShieldRefMasked: null,
};

const requestedKeys = new Set<string>();
let initialized = false;

function buildMaskedBossCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const size = 320;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  ctx.drawImage(img, 0, 0, size, size);

  const imgData = ctx.getImageData(0, 0, size, size);
  const data = imgData.data;

  const visited = new Uint8Array(size * size);
  const isBg = new Uint8Array(size * size);
  const queue = new Int32Array(size * size);
  let head = 0;
  let tail = 0;

  const isDarkBgPixel = (pIdx: number): boolean => {
    const o = pIdx * 4;
    return Math.max(data[o], data[o + 1], data[o + 2]) < 28;
  };

  const enqueue = (x: number, y: number) => {
    const pIdx = y * size + x;
    if (visited[pIdx]) return;
    visited[pIdx] = 1;
    if (isDarkBgPixel(pIdx)) {
      isBg[pIdx] = 1;
      queue[tail++] = pIdx;
    }
  };

  for (let x = 0; x < size; x++) {
    enqueue(x, 0);
    enqueue(x, size - 1);
  }
  for (let y = 0; y < size; y++) {
    enqueue(0, y);
    enqueue(size - 1, y);
  }

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % size;
    const cy = (cur - cx) / size;
    if (cx > 0) enqueue(cx - 1, cy);
    if (cx < size - 1) enqueue(cx + 1, cy);
    if (cy > 0) enqueue(cx, cy - 1);
    if (cy < size - 1) enqueue(cx, cy + 1);
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const pIdx = y * size + x;
      const o = pIdx * 4;
      const maxC = Math.max(data[o], data[o + 1], data[o + 2]);

      let alpha = 255;
      if (isBg[pIdx]) {
        alpha = 0;
      } else if (maxC < 44) {
        const hasBgNeighbor =
          (x > 0 && isBg[pIdx - 1]) ||
          (x < size - 1 && isBg[pIdx + 1]) ||
          (y > 0 && isBg[pIdx - size]) ||
          (y < size - 1 && isBg[pIdx + size]);
        if (hasBgNeighbor) {
          alpha = Math.round(((maxC - 16) / 28) * 255);
        }
      }

      if (y > size * 0.84) {
        const bottomFactor = Math.max(0, 1 - (y - size * 0.84) / (size * 0.16));
        alpha = Math.round(alpha * bottomFactor);
      }

      data[o + 3] = Math.max(0, Math.min(255, alpha));
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return c;
}

function buildMaskedCroppedSpriteCanvas(img: HTMLImageElement, maxW = 512): HTMLCanvasElement {
  const aspect = img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 16 / 9;
  const w = Math.min(maxW, Math.max(64, img.naturalWidth || maxW));
  const h = Math.max(32, Math.round(w / aspect));
  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d');
  if (!ctx) return work;

  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  const visited = new Uint8Array(w * h);
  const isBg = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isDarkBgPixel = (pIdx: number): boolean => {
    const o = pIdx * 4;
    return Math.max(data[o], data[o + 1], data[o + 2]) < 26;
  };

  const enqueue = (x: number, y: number) => {
    const pIdx = y * w + x;
    if (visited[pIdx]) return;
    visited[pIdx] = 1;
    if (isDarkBgPixel(pIdx)) {
      isBg[pIdx] = 1;
      queue[tail++] = pIdx;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueue(x, 0);
    enqueue(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    enqueue(0, y);
    enqueue(w - 1, y);
  }

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % w;
    const cy = (cur - cx) / w;
    if (cx > 0) enqueue(cx - 1, cy);
    if (cx < w - 1) enqueue(cx + 1, cy);
    if (cy > 0) enqueue(cx, cy - 1);
    if (cy < h - 1) enqueue(cx, cy + 1);
  }

  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const pIdx = y * w + x;
      const o = pIdx * 4;
      const maxC = Math.max(data[o], data[o + 1], data[o + 2]);
      let alpha = 255;
      if (isBg[pIdx]) {
        alpha = 0;
      } else if (maxC < 40) {
        const hasBgNeighbor =
          (x > 0 && isBg[pIdx - 1]) ||
          (x < w - 1 && isBg[pIdx + 1]) ||
          (y > 0 && isBg[pIdx - w]) ||
          (y < h - 1 && isBg[pIdx + w]);
        if (hasBgNeighbor) {
          alpha = Math.round(((maxC - 16) / 24) * 255);
        }
      }
      data[o + 3] = Math.max(0, Math.min(255, alpha));
      if (alpha > 18) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  if (maxX <= minX || maxY <= minY) return work;
  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const cropped = document.createElement('canvas');
  cropped.width = cropW;
  cropped.height = cropH;
  const cCtx = cropped.getContext('2d');
  if (cCtx) {
    cCtx.drawImage(work, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
  }
  return cropped;
}

function buildDirectTransparentCanvas(
  img: HTMLImageElement,
  targetW: number,
  targetH: number
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = targetW;
  c.height = targetH;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.drawImage(img, 0, 0, targetW, targetH);
  }
  return c;
}

function loadImageOnce(key: string, src: string, onReady: (img: HTMLImageElement) => void): void {
  if (requestedKeys.has(key)) return;
  requestedKeys.add(key);

  let handled = false;
  let retried = false;
  const img = new Image();

  const finish = () => {
    if (handled || img.naturalWidth <= 0) return;
    handled = true;
    try {
      onReady(img);
    } catch (err) {
      console.error(`[GodBreaker Assets] Failed processing ${src}:`, err);
    }
  };

  img.onload = finish;
  img.onerror = () => {
    if (!retried) {
      retried = true;
      img.src = `${src}${src.includes('?') ? '&' : '?'}r=${Date.now()}`;
    } else {
      requestedKeys.delete(key);
    }
  };

  img.src = src;
  if (img.complete && img.naturalWidth > 0) {
    finish();
  }
}

const BOSS_ASSET_SPECS: Partial<
  Record<BossKind, { key: keyof LoadedAssets; src: string; directSize?: number }>
> = {
  zeus: { key: 'zeusBossMasked', src: './assets/zeus-boss.jpg' },
  iris: { key: 'irisBossMasked', src: './assets/iris-boss.jpg' },
  hades: { key: 'hadesBossMasked', src: './assets/hades-boss.jpg' },
  poseidon: { key: 'poseidonBossMasked', src: './assets/poseidon-boss.jpg' },
  athena: { key: 'athenaBossMasked', src: './assets/athena-boss.jpg' },
  pazuzu: { key: 'pazuzuBossMasked', src: './assets/pazuzu-boss.jpg' },
  ishtar: { key: 'ishtarBossMasked', src: './assets/ishtar-boss.jpg' },
  gilgamesh: { key: 'gilgameshBossMasked', src: './assets/gilgamesh-boss.jpg' },
  tiamat: { key: 'tiamatBossMasked', src: './assets/tiamat-boss.jpg' },
  marduk: { key: 'mardukBossMasked', src: './assets/marduk-boss.jpg' },
  vaelen: { key: 'vaelenBossMasked', src: './assets/vaelen-boss.jpg' },
  soryn: { key: 'sorynBossMasked', src: './assets/soryn-boss.jpg' },
  kaelor: { key: 'kaelorBossMasked', src: './assets/kaelor-arena.png', directSize: 360 },
  nyra: { key: 'nyraBossMasked', src: './assets/nyra-arena.png', directSize: 360 },
  archon_solis: {
    key: 'archonSolisBossMasked',
    src: './assets/archon-solis-arena.png',
    directSize: 360,
  },
};

export function getWorldBgAsset(worldId: GodThemeId): HTMLImageElement | null {
  if (worldId === 'mesopotamia') {
    if (!assets.mesopotamiaBg) {
      loadImageOnce('bg:mesopotamia', './assets/mesopotamia-bg.jpg', (img) => {
        assets.mesopotamiaBg = img;
      });
    }
    return assets.mesopotamiaBg;
  }
  if (worldId === 'aethel') {
    if (!assets.aethelBg) {
      loadImageOnce('bg:aethel', './assets/aethel-bg.jpg', (img) => {
        assets.aethelBg = img;
      });
    }
    return assets.aethelBg;
  }
  if (!assets.zeusBg) {
    loadImageOnce('bg:greece', './assets/zeus-bg.jpg', (img) => {
      assets.zeusBg = img;
    });
  }
  return assets.zeusBg;
}

export function getBossSpriteAsset(kind: BossKind): HTMLCanvasElement | null {
  const spec = BOSS_ASSET_SPECS[kind];
  if (!spec) return null;
  const current = assets[spec.key] as HTMLCanvasElement | null;
  if (!current) {
    loadImageOnce(`boss:${kind}`, spec.src, (img) => {
      const processed = spec.directSize
        ? buildDirectTransparentCanvas(img, spec.directSize, spec.directSize)
        : buildMaskedBossCanvas(img);
      (assets as unknown as Record<string, HTMLCanvasElement | null>)[spec.key] = processed;
    });
  }
  return current;
}

export function getPaddleSpriteAsset(skinId: PaddleSkinId): HTMLCanvasElement | null {
  if (skinId === 'classic') {
    if (!assets.classicPaddleRefMasked) {
      loadImageOnce('paddle:classic', './assets/classic-paddle-ref.jpg', (img) => {
        assets.classicPaddleRefMasked = buildMaskedCroppedSpriteCanvas(img, 440);
      });
    }
    return assets.classicPaddleRefMasked;
  }
  if (skinId === 'thunder') {
    if (!assets.zeusPaddleRefMasked) {
      loadImageOnce('paddle:thunder', './assets/zeus-paddle-ref.jpg', (img) => {
        assets.zeusPaddleRefMasked = buildMaskedCroppedSpriteCanvas(img, 440);
      });
    }
    return assets.zeusPaddleRefMasked;
  }
  if (skinId === 'marduk') {
    if (!assets.mardukPaddleRefMasked) {
      loadImageOnce('paddle:marduk', './assets/marduk-paddle-ref.jpg', (img) => {
        assets.mardukPaddleRefMasked = buildMaskedCroppedSpriteCanvas(img, 440);
      });
    }
    return assets.mardukPaddleRefMasked;
  }
  if (skinId === 'solis') {
    if (!assets.solisPaddleRefMasked) {
      loadImageOnce('paddle:solis', './assets/solis-paddle-ref.svg', (img) => {
        assets.solisPaddleRefMasked = buildDirectTransparentCanvas(img, 440, 120);
      });
    }
    return assets.solisPaddleRefMasked;
  }
  return null;
}

export function getAthenaShieldAsset(): HTMLCanvasElement | null {
  if (!assets.athenaShieldRefMasked) {
    loadImageOnce('hazard:athena_shield', './assets/athena-shield-ref.jpg', (img) => {
      assets.athenaShieldRefMasked = buildMaskedCroppedSpriteCanvas(img, 560);
    });
  }
  return assets.athenaShieldRefMasked;
}

/**
 * Lightweight boot warm-up: only primes the default classical paddle (~21 KB).
 * All pantheon backgrounds, bosses, extra paddles, and Athena's shield load lazily on demand!
 */
export function initAssets(): void {
  if (initialized) return;
  initialized = true;
  getPaddleSpriteAsset('classic');
}

export function getAssets(): LoadedAssets {
  if (!initialized) {
    initAssets();
  }
  return assets;
}
