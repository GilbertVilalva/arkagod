// Image asset loader with clean black-background alpha keying for dark-fantasy sprites

import type { BrickVisualVariant } from './brickTextures';

export interface LoadedAssets {
  zeusBg: HTMLImageElement | null;
  mesopotamiaBg: HTMLImageElement | null;
  aethelBg: HTMLImageElement | null;
  zeusBossMasked: HTMLCanvasElement | null;
  finalBossMasked: HTMLCanvasElement | null;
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
  brickSprites: Partial<Record<BrickVisualVariant, HTMLImageElement>>;
}

const assets: LoadedAssets = {
  zeusBg: null,
  mesopotamiaBg: null,
  aethelBg: null,
  zeusBossMasked: null,
  finalBossMasked: null,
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
  brickSprites: {},
};

const BRICK_VARIANTS: BrickVisualVariant[] = [
  'stone_marble',
  'stone_ochre',
  'stone_slate',
  'stone_crimson',
  'stone_basalt',
  'bronze_carved',
  'granite_heavy',
  'obsidian_iron',
  'explosive_amber',
  'relic_gold',
];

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

  // BFS flood-fill from image borders to mark true outer black background
  // while preserving dark shadows INSIDE boss armor, beard, and cloak!
  const visited = new Uint8Array(size * size);
  const isBg = new Uint8Array(size * size);
  const queue = new Int32Array(size * size);
  let head = 0;
  let tail = 0;

  const isDarkBgPixel = (pIdx: number): boolean => {
    const o = pIdx * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    return Math.max(r, g, b) < 28;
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
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const maxC = Math.max(r, g, b);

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

/**
 * BFS black-background keyer + tight non-transparent bounding-box crop for wide 2D sprites
 * (`classic_paddle_ref`, `zeus_paddle_ref`, `marduk_paddle_theme`, `athena_shield_ref`),
 * ensuring pixel-exact hitbox alignment!
 */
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

function loadImageSafe(src: string, onReady: (img: HTMLImageElement) => void): void {
  let handled = false;
  let retried = false;
  const img = new Image();

  const finish = () => {
    if (handled || img.naturalWidth <= 0) return;
    handled = true;
    try {
      onReady(img);
    } catch (err) {
      console.error(`[ArkaGod Assets] Failed processing ${src}:`, err);
    }
  };

  img.onload = finish;
  img.onerror = () => {
    if (!retried) {
      retried = true;
      img.src = `${src}${src.includes('?') ? '&' : '?'}r=${Date.now()}`;
    }
  };

  img.src = src;

  if (img.complete && img.naturalWidth > 0) {
    finish();
  }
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

export function initAssets(): void {
  if (initialized) return;
  initialized = true;

  loadImageSafe('./assets/zeus-bg.jpg', (img) => {
    assets.zeusBg = img;
  });

  loadImageSafe('./assets/mesopotamia-bg.jpg', (img) => {
    assets.mesopotamiaBg = img;
  });

  loadImageSafe('./assets/aethel-bg.jpg', (img) => {
    assets.aethelBg = img;
  });

  loadImageSafe('./assets/vaelen-boss.jpg', (img) => {
    assets.vaelenBossMasked = buildMaskedBossCanvas(img);
  });

  loadImageSafe('./assets/soryn-boss.jpg', (img) => {
    assets.sorynBossMasked = buildMaskedBossCanvas(img);
  });

  loadImageSafe('./assets/kaelor-arena.png', (img) => {
    assets.kaelorBossMasked = buildDirectTransparentCanvas(img, 360, 360);
  });

  loadImageSafe('./assets/nyra-arena.png', (img) => {
    assets.nyraBossMasked = buildDirectTransparentCanvas(img, 360, 360);
  });

  loadImageSafe('./assets/archon-solis-arena.png', (img) => {
    assets.archonSolisBossMasked = buildDirectTransparentCanvas(img, 360, 360);
  });

  loadImageSafe('./assets/solis-paddle-ref.svg', (img) => {
    assets.solisPaddleRefMasked = buildDirectTransparentCanvas(img, 440, 120);
  });

  loadImageSafe('./assets/pazuzu-boss.jpg', (img) => {
    assets.pazuzuBossMasked = buildMaskedBossCanvas(img);
  });

  loadImageSafe('./assets/ishtar-boss.jpg', (img) => {
    assets.ishtarBossMasked = buildMaskedBossCanvas(img);
  });

  loadImageSafe('./assets/gilgamesh-boss.jpg', (img) => {
    assets.gilgameshBossMasked = buildMaskedBossCanvas(img);
  });

  loadImageSafe('./assets/tiamat-boss.jpg', (img) => {
    assets.tiamatBossMasked = buildMaskedBossCanvas(img);
  });

  loadImageSafe('./assets/marduk-boss.jpg', (img) => {
    assets.mardukBossMasked = buildMaskedBossCanvas(img);
  });

  loadImageSafe('./assets/zeus-boss.jpg', (img) => {
    assets.zeusBossMasked = buildMaskedBossCanvas(img);
  });

  loadImageSafe('./assets/final-boss-greece.jpg', (img) => {
    assets.finalBossMasked = buildMaskedBossCanvas(img);
  });

  loadImageSafe('./assets/iris-boss.jpg', (img) => {
    assets.irisBossMasked = buildMaskedBossCanvas(img);
  });

  loadImageSafe('./assets/hades-boss.jpg', (img) => {
    assets.hadesBossMasked = buildMaskedBossCanvas(img);
  });

  loadImageSafe('./assets/poseidon-boss.jpg', (img) => {
    assets.poseidonBossMasked = buildMaskedBossCanvas(img);
  });

  loadImageSafe('./assets/athena-boss.jpg', (img) => {
    assets.athenaBossMasked = buildMaskedBossCanvas(img);
  });

  loadImageSafe('./assets/classic-paddle-ref.jpg', (img) => {
    assets.classicPaddleRefMasked = buildMaskedCroppedSpriteCanvas(img, 440);
  });

  loadImageSafe('./assets/zeus-paddle-ref.jpg', (img) => {
    assets.zeusPaddleRefMasked = buildMaskedCroppedSpriteCanvas(img, 440);
  });

  loadImageSafe('./assets/marduk-paddle-ref.jpg', (img) => {
    assets.mardukPaddleRefMasked = buildMaskedCroppedSpriteCanvas(img, 440);
  });

  loadImageSafe('./assets/athena-shield-ref.jpg', (img) => {
    assets.athenaShieldRefMasked = buildMaskedCroppedSpriteCanvas(img, 560);
  });

  for (const variant of BRICK_VARIANTS) {
    loadImageSafe(`./assets/bricks/${variant}.png`, (img) => {
      assets.brickSprites[variant] = img;
    });
  }
}

export function getAssets(): LoadedAssets {
  if (!initialized) {
    initAssets();
  }
  return assets;
}
