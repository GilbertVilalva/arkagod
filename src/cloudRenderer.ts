import type { CloudLayerPalette, CloudTransitionConfig } from './mapProgression';

interface CloudPuff {
  /** Normalized horizontal center (-0.1..1.1) */
  u: number;
  /** Normalized vertical offset (0.28..0.82) */
  v: number;
  /** Base horizontal radius ratio of canvas width */
  rx: number;
  /** Base vertical radius ratio of canvas height */
  ry: number;
  /** Side affiliation for smooth parting animation */
  side: 'left' | 'right' | 'center';
  /** Phase offset for organic breathing & drift */
  phase: number;
  layer: 0 | 1 | 2;
}

interface MistMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Deterministic multi-scale cloud puff cluster built in 3 depth layers:
 * - Layer 0: wide dark desaturated back volume (atmospheric mass)
 * - Layer 1: sculpted overlapping mid-scale blobs (organic cumulus silhouette, zero cartoon outlines)
 * - Layer 2: foreground soft puffs with directional top rim-lighting
 */
function buildCloudPuffs(seed: number): CloudPuff[] {
  const puffs: CloudPuff[] = [];
  const rand = (i: number) => {
    const x = Math.sin((seed + 1) * 91.7 + i * 37.3) * 10000;
    return x - Math.floor(x);
  };

  // Layer 0 — Rear dark desaturated volume (6 broad overlapping masses)
  const rearPositions = [0.04, 0.22, 0.42, 0.58, 0.78, 0.96];
  rearPositions.forEach((u, i) => {
    puffs.push({
      u: u + (rand(i) - 0.5) * 0.04,
      v: 0.56 + (rand(i + 10) - 0.5) * 0.08,
      rx: 0.19 + rand(i + 20) * 0.06,
      ry: 0.34 + rand(i + 30) * 0.09,
      side: u < 0.45 ? 'left' : u > 0.55 ? 'right' : 'center',
      phase: rand(i + 40) * Math.PI * 2,
      layer: 0,
    });
  });

  // Layer 1 — Mid sculpted overlapping cumulus blobs (12 varied circles/ellipses)
  const midPositions = [
    0.02, 0.11, 0.20, 0.30, 0.40, 0.48, 0.53, 0.62, 0.72, 0.81, 0.90, 0.98,
  ];
  midPositions.forEach((u, i) => {
    const isEdge = u < 0.18 || u > 0.82;
    puffs.push({
      u: u + (rand(i + 50) - 0.5) * 0.03,
      v: (isEdge ? 0.52 : 0.58) + (rand(i + 60) - 0.5) * 0.1,
      rx: 0.11 + rand(i + 70) * 0.055,
      ry: 0.22 + rand(i + 80) * 0.1,
      side: u < 0.48 ? 'left' : u > 0.52 ? 'right' : 'center',
      phase: rand(i + 90) * Math.PI * 2,
      layer: 1,
    });
  });

  // Layer 2 — Upper/foreground directional rim-lit crests (8 crisp luminous domes)
  const rimPositions = [0.08, 0.21, 0.35, 0.46, 0.55, 0.67, 0.80, 0.93];
  rimPositions.forEach((u, i) => {
    puffs.push({
      u: u + (rand(i + 110) - 0.5) * 0.025,
      v: 0.47 + (rand(i + 120) - 0.5) * 0.09,
      rx: 0.095 + rand(i + 130) * 0.045,
      ry: 0.18 + rand(i + 140) * 0.075,
      side: u < 0.49 ? 'left' : 'right',
      phase: rand(i + 150) * Math.PI * 2,
      layer: 2,
    });
  });

  return puffs;
}

const cloudPuffSpriteCache = new Map<string, [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement]>();

function getCloudPuffSprites(
  palette: CloudLayerPalette
): [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement] {
  const key = `${palette.rearColor}|${palette.midColor}|${palette.highColor}`;
  const cached = cloudPuffSpriteCache.get(key);
  if (cached) return cached;

  const size = 128;
  const half = size / 2;
  const buildLayer = (layer: 0 | 1 | 2): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const octx = c.getContext('2d');
    if (!octx) return c;
    const grad = octx.createRadialGradient(
      half,
      half - half * 0.28,
      half * 0.08,
      half,
      half + half * 0.1,
      half
    );
    if (layer === 0) {
      grad.addColorStop(0, palette.midColor);
      grad.addColorStop(0.58, palette.rearColor);
      grad.addColorStop(1, 'rgba(8, 13, 26, 0)');
    } else if (layer === 1) {
      grad.addColorStop(0, palette.highColor);
      grad.addColorStop(0.55, palette.midColor);
      grad.addColorStop(0.86, palette.rearColor);
      grad.addColorStop(1, 'rgba(8, 13, 26, 0)');
    } else {
      grad.addColorStop(0, palette.highColor);
      grad.addColorStop(0.62, palette.midColor);
      grad.addColorStop(1, 'rgba(8, 13, 26, 0)');
    }
    octx.fillStyle = grad;
    octx.fillRect(0, 0, size, size);
    return c;
  };

  const trio: [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement] = [
    buildLayer(0),
    buildLayer(1),
    buildLayer(2),
  ];
  cloudPuffSpriteCache.set(key, trio);
  return trio;
}

function drawVolumetricCloudBank(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  puffs: CloudPuff[],
  motes: MistMote[],
  palette: CloudLayerPalette,
  time: number,
  driftSpeed: number,
  breatheAmp: number,
  partingAmount: number // 0 = sealed full bank, 1 = parted portal opening in center
): void {
  ctx.clearRect(0, 0, w, h);

  // Pre-baked 3-layer puff sprites (ZERO per-frame createRadialGradient allocations!)
  const puffSprites = getCloudPuffSprites(palette);

  // Soft atmospheric horizon mist glow behind cloud layers
  ctx.fillStyle = palette.mistGlow;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.52, w * 0.46, h * 0.46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Render strictly back-to-front across the 3 depth layers
  for (let layer = 0; layer <= 2; layer++) {
    const sprite = puffSprites[layer];
    for (const p of puffs) {
      if (p.layer !== layer) continue;

      const alpha =
        p.side === 'center' && partingAmount > 0.05
          ? Math.max(0, 1 - partingAmount * 1.15)
          : 1;
      if (alpha <= 0.01) continue;

      const partShift =
        p.side === 'left'
          ? -partingAmount * w * 0.28
          : p.side === 'right'
            ? partingAmount * w * 0.28
            : 0;
      const driftX = Math.sin(time * driftSpeed + p.phase) * (layer === 0 ? 4.5 : layer === 1 ? 7.5 : 10);
      const breatheY = Math.cos(time * (driftSpeed * 1.45) + p.phase) * breatheAmp;
      const scaleBreathe = 1 + Math.sin(time * 0.6 + p.phase) * 0.025;

      const cx = p.u * w + partShift + driftX;
      const cy = p.v * h + breatheY;
      const rx = p.rx * w * scaleBreathe;
      const ry = p.ry * h * scaleBreathe;

      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, cx - rx, cy - ry, rx * 2, ry * 2);

      // Soft directional upper-edge rim light (lightweight 2-pass stroke, ZERO expensive mobile shadowBlur!)
      if (layer === 2) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / Math.max(1, rx));
        ctx.strokeStyle = palette.rimColor;
        ctx.lineCap = 'round';
        ctx.globalAlpha = alpha * 0.28;
        ctx.lineWidth = 6.0;
        ctx.beginPath();
        ctx.arc(0, 0, rx * 0.78, Math.PI * 1.14, Math.PI * 1.86);
        ctx.stroke();
        ctx.globalAlpha = alpha * 0.82;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, rx * 0.78, Math.PI * 1.14, Math.PI * 1.86);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  ctx.globalAlpha = 1;

  // Fine drifting atmospheric mist particles
  ctx.save();
  for (const m of motes) {
    const mx = ((m.x + time * m.vx) % 1 + 1) % 1;
    const my = m.y + Math.sin(time * 0.9 + m.phase) * 0.08;
    const pulse = 0.45 + 0.55 * Math.sin(time * 1.8 + m.phase);
    ctx.globalAlpha = m.alpha * pulse;
    ctx.fillStyle = palette.particleColor;
    ctx.beginPath();
    ctx.arc(mx * w, my * h, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

interface ManagedCloudCanvas {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  puffs: CloudPuff[];
  motes: MistMote[];
  parted: boolean;
  visible: boolean;
}

/**
 * High-performance mobile Canvas manager for all Saga Map cloud gates.
 * Uses a single RAF loop + IntersectionObserver so offscreen clouds consume zero CPU/GPU!
 */
export class MapCloudGateController {
  private items: ManagedCloudCanvas[] = [];
  private config: CloudTransitionConfig;
  private observer: IntersectionObserver | null = null;
  private rafId: number | null = null;
  private startTime = performance.now();

  constructor(canvases: HTMLCanvasElement[], config: CloudTransitionConfig) {
    this.config = config;

    for (let i = 0; i < canvases.length; i++) {
      const canvas = canvases[i];
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      // Soft atmospheric clouds need only 1x resolution — cuts mobile canvas fillrate by >2x!
      const dpr = 1;
      const w = Math.max(300, canvas.clientWidth || 390);
      const h = Math.max(120, canvas.clientHeight || 144);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const parted = canvas.dataset.cloudParted === 'true';
      const puffs = buildCloudPuffs(i + 1);
      const motes: MistMote[] = Array.from({ length: 10 }, (_, idx) => ({
        x: ((idx * 0.113 + i * 0.27) % 1),
        y: 0.28 + ((idx * 0.19) % 0.46),
        r: 1.1 + (idx % 3) * 0.65,
        vx: (idx % 2 === 0 ? 1 : -1) * (0.008 + (idx % 4) * 0.003),
        vy: 0,
        alpha: 0.28 + (idx % 3) * 0.14,
        phase: idx * 1.17 + i,
      }));

      this.items.push({
        canvas,
        ctx,
        puffs,
        motes,
        parted,
        visible: true,
      });
    }

    if (typeof IntersectionObserver !== 'undefined') {
      this.observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const found = this.items.find((it) => it.canvas === entry.target);
            if (found) found.visible = entry.isIntersecting;
          }
        },
        { rootMargin: '140px 0px' }
      );
      for (const it of this.items) {
        this.observer.observe(it.canvas);
      }
    }

    this.startLoop();
  }

  private startLoop(): void {
    let lastDraw = 0;
    const minFrameMs = 44; // ~22 FPS is silky-smooth for slow-drifting map clouds and saves mobile GPU!
    const tick = (now: number) => {
      this.rafId = requestAnimationFrame(tick);
      if (lastDraw !== 0 && now - lastDraw < minFrameMs) return;
      lastDraw = now;
      const elapsed = (now - this.startTime) / 1000;
      for (const it of this.items) {
        if (!it.visible) continue;
        const w = it.canvas.clientWidth || 390;
        const h = it.canvas.clientHeight || 144;
        drawVolumetricCloudBank(
          it.ctx,
          w,
          h,
          it.puffs,
          it.motes,
          this.config.palette,
          elapsed,
          this.config.driftSpeed,
          this.config.breatheAmplitude,
          it.parted ? 0.85 : 0
        );
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.observer?.disconnect();
    this.observer = null;
    this.items = [];
  }
}

/**
 * Full-screen post-Sub-Boss Cloud Transition Portal:
 * Smoothly envelopes the camera with 3-layer dark-fantasy clouds, fires `onMidpoint`
 * to scroll into the newly revealed block, then expands & dissipates in easeOutCubic
 * with fine drifting silver-mist particles and zero harsh flicker.
 */
export function playCloudTransitionOverlay(
  container: HTMLElement,
  config: CloudTransitionConfig,
  options?: {
    subtitle?: string;
    onMidpoint?: () => void;
    onComplete?: () => void;
  }
): () => void {
  const wrap = document.createElement('div');
  wrap.className = 'cloud-transition-overlay';

  const canvas = document.createElement('canvas');
  canvas.className = 'cloud-transition-canvas';
  wrap.appendChild(canvas);

  if (options?.subtitle) {
    const caption = document.createElement('div');
    caption.className = 'cloud-transition-caption';
    caption.textContent = options.subtitle;
    wrap.appendChild(caption);
  }

  container.appendChild(wrap);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    options?.onMidpoint?.();
    options?.onComplete?.();
    wrap.remove();
    return () => undefined;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const w = Math.max(320, container.clientWidth || 390);
  const h = Math.max(640, container.clientHeight || 844);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const puffs = buildCloudPuffs(77);
  const particles = Array.from({ length: config.particleCount }, (_, i) => ({
    x: (Math.sin(i * 41.3) * 0.5 + 0.5) * w,
    y: (Math.cos(i * 23.7) * 0.5 + 0.5) * h,
    vx: (Math.sin(i * 17.9) * 24),
    vy: -(18 + (i % 5) * 9),
    r: 1.2 + (i % 4) * 0.65,
    alpha: 0.35 + (i % 3) * 0.2,
  }));

  const totalMs = config.transitionDurationMs;
  const start = performance.now();
  let midpointFired = false;
  let rafId: number | null = null;
  let destroyed = false;

  const cleanup = () => {
    if (destroyed) return;
    destroyed = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    wrap.remove();
  };

  const tick = (now: number) => {
    if (destroyed) return;
    const rawT = (now - start) / totalMs;
    if (rawT >= 1) {
      cleanup();
      options?.onComplete?.();
      return;
    }

    if (!midpointFired && rawT >= 0.34) {
      midpointFired = true;
      options?.onMidpoint?.();
    }

    ctx.clearRect(0, 0, w, h);

    // Phase A (0..0.34): clouds glide smoothly inward; Phase B (0.34..1.0): expand & dissipate outward in easeOutCubic
    const isClosing = rawT < 0.34;
    const closingEase = easeOutCubic(rawT / 0.34);
    const openingEase = easeOutCubic((rawT - 0.34) / 0.66);

    const overallAlpha = isClosing ? closingEase : Math.max(0, 1 - openingEase * 1.05);
    const parting = isClosing ? (1 - closingEase) * 0.95 : openingEase * 1.45;

    // Soft atmospheric mist veil
    ctx.save();
    ctx.fillStyle = config.palette.veilTint;
    ctx.globalAlpha = overallAlpha * 0.85;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    // Draw 3 stacked horizontal volumetric banks spanning the full screen height
    const bandHeights = [h * 0.38, h * 0.44, h * 0.38];
    const bandTops = [-h * 0.04, h * 0.28, h * 0.62];
    const elapsedSec = (now - start) / 1000;

    ctx.save();
    ctx.globalAlpha = overallAlpha;
    for (let b = 0; b < 3; b++) {
      ctx.save();
      ctx.translate(0, bandTops[b]);
      drawVolumetricCloudBank(
        ctx,
        w,
        bandHeights[b],
        puffs,
        [],
        config.palette,
        elapsedSec + b * 1.3,
        config.driftSpeed * 1.4,
        config.breatheAmplitude,
        parting
      );
      ctx.restore();
    }

    // Fine drifting mist particles expanding smoothly in easeOutCubic
    ctx.fillStyle = config.palette.particleColor;
    for (const pt of particles) {
      const px = pt.x + pt.vx * elapsedSec;
      const py = pt.y + pt.vy * elapsedSec;
      ctx.globalAlpha = pt.alpha * overallAlpha;
      ctx.beginPath();
      ctx.arc(px, py, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);
  return cleanup;
}
