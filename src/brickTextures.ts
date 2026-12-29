// 2x supersampled procedural ancient Greek architectural brick reliefs:
// Clean chiseled marble, sandstone, storm slate, imperial porphyry, dark basalt,
// forged bronze, fortified granite, steel-trimmed obsidian, and etched rune stones.
// Zero artificial cracks on intact bricks!

import type { BrickKind } from './types';

export type BrickVisualVariant =
  | 'stone_ochre'
  | 'stone_slate'
  | 'stone_marble'
  | 'stone_crimson'
  | 'stone_basalt'
  | 'bronze_carved'
  | 'granite_heavy'
  | 'obsidian_iron'
  | 'explosive_amber'
  | 'relic_gold';

const textureCache = new Map<string, HTMLCanvasElement>();

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface PaletteSpec {
  topBevel: string;
  leftBevel: string;
  rightBevel: string;
  bottomBevel: string;
  faceTop: string;
  faceBottom: string;
  sheen: string;
  grainLight: string;
  grainDark: string;
  inlayStroke?: string;
}

const PALETTES: Record<BrickVisualVariant, PaletteSpec> = {
  stone_ochre: {
    topBevel: '#e8cb92',
    leftBevel: '#c49d5a',
    rightBevel: '#6e5023',
    bottomBevel: '#422d10',
    faceTop: '#b08949',
    faceBottom: '#7a5926',
    sheen: 'rgba(255, 244, 210, 0.2)',
    grainLight: 'rgba(255, 242, 204, 0.07)',
    grainDark: 'rgba(42, 26, 8, 0.1)',
    inlayStroke: 'rgba(255, 232, 178, 0.22)',
  },
  stone_slate: {
    topBevel: '#8ab4e0',
    leftBevel: '#5b82ab',
    rightBevel: '#243a57',
    bottomBevel: '#132136',
    faceTop: '#456a94',
    faceBottom: '#263e5e',
    sheen: 'rgba(186, 226, 255, 0.22)',
    grainLight: 'rgba(200, 230, 255, 0.06)',
    grainDark: 'rgba(8, 16, 30, 0.12)',
    inlayStroke: 'rgba(165, 214, 255, 0.22)',
  },
  stone_marble: {
    topBevel: '#edf2f7',
    leftBevel: '#cfd7e3',
    rightBevel: '#7d8796',
    bottomBevel: '#4f5766',
    faceTop: '#c4ccd6',
    faceBottom: '#8f98a6',
    sheen: 'rgba(255, 255, 255, 0.34)',
    grainLight: 'rgba(255, 255, 255, 0.09)',
    grainDark: 'rgba(40, 48, 62, 0.08)',
    inlayStroke: 'rgba(255, 255, 255, 0.3)',
  },
  stone_crimson: {
    topBevel: '#d67887',
    leftBevel: '#a84c5b',
    rightBevel: '#541b25',
    bottomBevel: '#300c13',
    faceTop: '#8f3745',
    faceBottom: '#571b26',
    sheen: 'rgba(255, 200, 210, 0.2)',
    grainLight: 'rgba(255, 205, 214, 0.06)',
    grainDark: 'rgba(30, 6, 12, 0.12)',
    inlayStroke: 'rgba(255, 196, 206, 0.2)',
  },
  stone_basalt: {
    topBevel: '#9b8ec2',
    leftBevel: '#6d5f94',
    rightBevel: '#32284a',
    bottomBevel: '#1b152b',
    faceTop: '#594c7a',
    faceBottom: '#342a4d',
    sheen: 'rgba(218, 205, 255, 0.2)',
    grainLight: 'rgba(220, 210, 255, 0.06)',
    grainDark: 'rgba(14, 10, 24, 0.12)',
    inlayStroke: 'rgba(205, 190, 245, 0.2)',
  },
  bronze_carved: {
    topBevel: '#e0ab6c',
    leftBevel: '#b57b3c',
    rightBevel: '#5c3714',
    bottomBevel: '#331c08',
    faceTop: '#9c662e',
    faceBottom: '#5e3914',
    sheen: 'rgba(255, 232, 188, 0.26)',
    grainLight: 'rgba(255, 224, 170, 0.08)',
    grainDark: 'rgba(36, 18, 4, 0.12)',
    inlayStroke: 'rgba(255, 218, 152, 0.38)',
  },
  granite_heavy: {
    topBevel: '#a2aebf',
    leftBevel: '#788496',
    rightBevel: '#3a424f',
    bottomBevel: '#1f252e',
    faceTop: '#646f80',
    faceBottom: '#3c434f',
    sheen: 'rgba(225, 236, 252, 0.24)',
    grainLight: 'rgba(230, 240, 255, 0.07)',
    grainDark: 'rgba(14, 18, 24, 0.14)',
    inlayStroke: 'rgba(210, 224, 245, 0.28)',
  },
  obsidian_iron: {
    topBevel: '#222630',
    leftBevel: '#151820',
    rightBevel: '#050609',
    bottomBevel: '#010102',
    faceTop: '#0d0f14',
    faceBottom: '#040508',
    sheen: 'rgba(130, 145, 175, 0.1)',
    grainLight: 'rgba(120, 132, 158, 0.04)',
    grainDark: 'rgba(0, 0, 0, 0.35)',
    inlayStroke: 'rgba(82, 92, 114, 0.42)',
  },
  explosive_amber: {
    topBevel: '#ffba6b',
    leftBevel: '#d97630',
    rightBevel: '#6e250e',
    bottomBevel: '#3d1004',
    faceTop: '#993a17',
    faceBottom: '#521707',
    sheen: 'rgba(255, 226, 156, 0.25)',
    grainLight: 'rgba(255, 210, 130, 0.08)',
    grainDark: 'rgba(40, 8, 2, 0.15)',
    inlayStroke: 'rgba(255, 186, 92, 0.45)',
  },
  relic_gold: {
    topBevel: '#fff0b3',
    leftBevel: '#e0b048',
    rightBevel: '#825711',
    bottomBevel: '#4a2e05',
    faceTop: '#cf9b32',
    faceBottom: '#8c5d12',
    sheen: 'rgba(255, 250, 214, 0.35)',
    grainLight: 'rgba(255, 246, 200, 0.09)',
    grainDark: 'rgba(56, 34, 4, 0.12)',
    inlayStroke: 'rgba(255, 246, 196, 0.52)',
  },
};

function drawSculptedAshlar(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: PaletteSpec,
  rand: () => number,
  variant: BrickVisualVariant
): void {
  const b = Math.max(4, Math.round(Math.min(w, h) * 0.16)); // Crisp 45-degree stone chamfer width

  // 1. Four-sided mitered 3D stone bevel (gives real architectural depth!)
  // Top bevel
  ctx.fillStyle = spec.topBevel;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w - b, b);
  ctx.lineTo(b, b);
  ctx.closePath();
  ctx.fill();

  // Left bevel
  ctx.fillStyle = spec.leftBevel;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(b, b);
  ctx.lineTo(b, h - b);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Right bevel
  ctx.fillStyle = spec.rightBevel;
  ctx.beginPath();
  ctx.moveTo(w, 0);
  ctx.lineTo(w, h);
  ctx.lineTo(w - b, h - b);
  ctx.lineTo(w - b, b);
  ctx.closePath();
  ctx.fill();

  // Bottom bevel
  ctx.fillStyle = spec.bottomBevel;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(b, h - b);
  ctx.lineTo(w - b, h - b);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // 2. Central carved stone face
  const faceGrad = ctx.createLinearGradient(0, b, 0, h - b);
  faceGrad.addColorStop(0, spec.faceTop);
  faceGrad.addColorStop(1, spec.faceBottom);
  ctx.fillStyle = faceGrad;
  ctx.fillRect(b, b, w - b * 2, h - b * 2);

  // 3. Soft diagonal polished mineral sheen across the face
  ctx.save();
  ctx.beginPath();
  ctx.rect(b, b, w - b * 2, h - b * 2);
  ctx.clip();

  const sheenGrad = ctx.createLinearGradient(0, 0, w * 0.75, h);
  sheenGrad.addColorStop(0, spec.sheen);
  sheenGrad.addColorStop(0.55, 'rgba(255,255,255,0)');
  sheenGrad.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(b, b, w - b * 2, h - b * 2);

  // Ultra-fine subtle organic stone stipple (soft circles, zero blocky rectangles, zero fake cracks!)
  for (let i = 0; i < 42; i++) {
    const px = b + rand() * (w - b * 2);
    const py = b + rand() * (h - b * 2);
    const pr = 0.8 + rand() * 1.8;
    ctx.fillStyle = rand() > 0.48 ? spec.grainLight : spec.grainDark;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle marble cloud veining ONLY on marble variant (very soft, organic, not a sharp crack)
  if (variant === 'stone_marble') {
    ctx.strokeStyle = 'rgba(72, 82, 98, 0.14)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(b - 4, h * (0.28 + rand() * 0.35));
    ctx.bezierCurveTo(
      w * 0.35,
      h * (0.12 + rand() * 0.2),
      w * 0.65,
      h * (0.65 + rand() * 0.25),
      w - b + 4,
      h * (0.35 + rand() * 0.35)
    );
    ctx.stroke();
  }
  ctx.restore();

  // 4. Clean carved architectural border line framing the inner tablet
  if (spec.inlayStroke) {
    ctx.strokeStyle = spec.inlayStroke;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(b + 0.6, b + 0.6, w - b * 2 - 1.2, h - b * 2 - 1.2);
  }

  // 5. Special architectural details for reinforced/special stones
  if (variant === 'bronze_carved' || variant === 'relic_gold') {
    // Recessed Greek relief frame
    const pad = b + 4;
    ctx.strokeStyle = variant === 'relic_gold' ? 'rgba(255, 248, 200, 0.6)' : 'rgba(255, 224, 165, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
  } else if (variant === 'granite_heavy' || variant === 'obsidian_iron') {
    // 4 clean metallic corner rivets
    const inset = b + 5;
    for (const [rx, ry] of [
      [inset, inset],
      [w - inset, inset],
      [inset, h - inset],
      [w - inset, h - inset],
    ]) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.beginPath();
      ctx.arc(rx + 0.8, ry + 1, 2.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = variant === 'obsidian_iron' ? '#95a5c4' : '#ced9eb';
      ctx.beginPath();
      ctx.arc(rx, ry, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (variant === 'explosive_amber') {
    // Crisp etched volcanic glow diamond in center
    const cx = w / 2;
    const cy = h / 2;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, Math.min(w, h) * 0.42);
    g.addColorStop(0, 'rgba(255, 244, 175, 0.92)');
    g.addColorStop(0.45, 'rgba(255, 128, 42, 0.55)');
    g.addColorStop(1, 'rgba(255, 90, 20, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(b, b, w - b * 2, h - b * 2);
  }

  // 6. Crisp outer dark seam for clean interlocking masonry edges
  ctx.strokeStyle = 'rgba(6, 8, 14, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(0.8, 0.8, w - 1.6, h - 1.6);
}

export function getBrickTexture(
  variant: BrickVisualVariant,
  w: number,
  h: number,
  seedIdx: number
): HTMLCanvasElement {
  const scale = 2; // 2x supersampled for razor-sharp retina rendering
  const rw = Math.max(12, Math.round(w));
  const rh = Math.max(10, Math.round(h));
  const variantBucket = seedIdx % 3;
  const key = `v2:${variant}:${rw}x${rh}:${variantBucket}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = rw * scale;
  canvas.height = rh * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const rand = seededRand(variantBucket * 131 + variant.length * 47 + rw);
  drawSculptedAshlar(ctx, canvas.width, canvas.height, PALETTES[variant], rand, variant);

  textureCache.set(key, canvas);
  return canvas;
}

export function resolveBrickVariant(
  kind: BrickKind,
  color: string,
  maxHp: number
): BrickVisualVariant {
  if (kind === 'obsidian') return 'obsidian_iron';
  if (kind === 'explosive') return 'explosive_amber';
  if (kind === 'relic') return 'relic_gold';
  if (kind === 'mirror') return 'stone_slate';
  if (kind === 'bronze') return maxHp >= 3 ? 'granite_heavy' : 'bronze_carved';

  if (color === '#e8b948') return 'stone_ochre';
  if (color === '#3ea6e8') return 'stone_slate';
  if (color === '#cfd9eb') return 'stone_marble';
  if (color === '#d94b62') return 'stone_crimson';
  return 'stone_basalt';
}
