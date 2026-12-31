import type { GodThemeId } from './types';

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  isSecondary: boolean;
}

interface BgBolt {
  points: Array<{ x: number; y: number }>;
  life: number;
  maxLife: number;
  color: string;
}

interface ThemePalette {
  c1: string;
  c2: string;
  hasBolts: boolean;
  boltColor: string;
}

export class HomeAtmosphere {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private theme: GodThemeId;
  private pal: ThemePalette;
  private rafId: number | null = null;
  private lastTs = 0;
  private lastDrawTs = 0;
  private time = 0;
  private motes: AmbientMote[] = [];
  private bolts: BgBolt[] = [];
  private nextBoltTimer = 1.6;
  private flash = 0;

  constructor(canvas: HTMLCanvasElement, theme: GodThemeId) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
    this.theme = theme;
    this.pal = this.resolveThemePalette();
    this.resize();
    this.seedMotes();
    this.start();
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    // Soft ambient particles/glows need at most 1.25x DPR (cuts Android Hub GPU fillrate >2.5x!)
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    this.canvas.width = Math.max(1, Math.round(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.round(rect.height * dpr));
  }

  private resolveThemePalette(): ThemePalette {
    switch (this.theme) {
      case 'greece':
        return { c1: '#00D4FF', c2: '#F5C542', hasBolts: false, boltColor: '#00D4FF' };
      case 'mesopotamia':
        return { c1: '#F59E0B', c2: '#14B8A6', hasBolts: false, boltColor: '#F59E0B' };
      case 'aethel':
        return { c1: '#7DE8FF', c2: '#F5B942', hasBolts: false, boltColor: '#8B5CF6' };
      case 'egypt':
        return { c1: '#FFD700', c2: '#F59E0B', hasBolts: false, boltColor: '#FFD700' };
      case 'mesoamerica':
        return { c1: '#10F5A0', c2: '#FF3B30', hasBolts: false, boltColor: '#10F5A0' };
      case 'norse':
        return { c1: '#38F2C0', c2: '#CBD5E1', hasBolts: false, boltColor: '#38F2C0' };
      case 'yoruba':
        return { c1: '#FF3B30', c2: '#D97706', hasBolts: false, boltColor: '#FF3B30' };
    }
  }

  private seedMotes(): void {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const count = 30;
    this.motes = [];

    for (let i = 0; i < count; i++) {
      this.motes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 18,
        vy: this.theme === 'norse' ? 14 + Math.random() * 24 : -(16 + Math.random() * 34),
        size: 1.4 + Math.random() * 2.2,
        alpha: 0.28 + Math.random() * 0.58,
        phase: Math.random() * Math.PI * 2,
        isSecondary: i % 3 === 0,
      });
    }
  }

  private spawnSkyBolt(color: string): void {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const startX = w * (0.14 + Math.random() * 0.72);
    const pts: Array<{ x: number; y: number }> = [{ x: startX, y: 0 }];
    let cx = startX;
    let cy = 0;
    const steps = 7;
    const endY = h * (0.28 + Math.random() * 0.22);
    for (let i = 1; i <= steps; i++) {
      cx += (Math.random() - 0.5) * (w * 0.12);
      cy = (endY * i) / steps;
      pts.push({ x: cx, y: cy });
    }
    this.bolts.push({ points: pts, life: 0.36, maxLife: 0.36, color });
    this.flash = 0.55;
  }

  private start(): void {
    this.lastTs = performance.now();
    this.lastDrawTs = 0;
    // 30 FPS is silky-smooth for slow ambient Hub motes/lightning and halves mobile GPU/battery load!
    const minFrameMs = 33;
    const tick = (now: number) => {
      this.rafId = requestAnimationFrame(tick);
      if (this.lastDrawTs !== 0 && now - this.lastDrawTs < minFrameMs) return;
      this.lastDrawTs = now;

      const dt = Math.min(0.06, (now - this.lastTs) / 1000);
      this.lastTs = now;
      this.time += dt;
      this.update(dt);
      this.draw();
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    const w = this.canvas.width;
    const h = this.canvas.height;

    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * 1.9);
    }

    if (this.pal.hasBolts) {
      this.nextBoltTimer -= dt;
      if (this.nextBoltTimer <= 0) {
        this.spawnSkyBolt(this.pal.boltColor);
        this.nextBoltTimer = 2.6 + Math.random() * 3.4;
      }
      for (let i = this.bolts.length - 1; i >= 0; i--) {
        this.bolts[i].life -= dt;
        if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
      }
    }

    for (const m of this.motes) {
      m.x += (m.vx + Math.sin(this.time * 1.6 + m.phase) * 14) * dt;
      m.y += m.vy * dt;
      if (m.vy < 0 && m.y < -12) {
        m.y = h + 12;
        m.x = Math.random() * w;
      } else if (m.vy > 0 && m.y > h + 12) {
        m.y = -12;
        m.x = Math.random() * w;
      }
      if (m.x < -12) m.x = w + 12;
      if (m.x > w + 12) m.x = -12;
    }
  }

  private draw(): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const pal = this.pal;
    ctx.clearRect(0, 0, w, h);

    if (pal.hasBolts) {
      if (this.flash > 0.01) {
        ctx.fillStyle =
          this.theme === 'yoruba'
            ? `rgba(255, 76, 62, ${(this.flash * 0.16).toFixed(3)})`
            : `rgba(170, 238, 255, ${(this.flash * 0.18).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h * 0.52);
      }

      // GPU-fast 2-pass sky bolt glow (ZERO shadowBlur!)
      for (const bolt of this.bolts) {
        const a = Math.max(0, bolt.life / bolt.maxLife);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(bolt.points[0].x, bolt.points[0].y);
        for (let i = 1; i < bolt.points.length; i++) {
          ctx.lineTo(bolt.points[i].x, bolt.points[i].y);
        }
        ctx.globalAlpha = a * 0.28;
        ctx.strokeStyle = bolt.color;
        ctx.lineWidth = 8.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();

        ctx.globalAlpha = a * 0.85;
        ctx.lineWidth = 3.2;
        ctx.stroke();

        ctx.globalAlpha = a * 0.95;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }
    } else if (this.theme === 'norse') {
      ctx.save();
      ctx.fillStyle = 'rgba(56, 242, 192, 0.1)';
      for (let i = 0; i < 3; i++) {
        const sway = Math.sin(this.time * 0.7 + i * 1.6) * 40;
        const bx = w * (0.2 + i * 0.28) + sway;
        ctx.beginPath();
        ctx.moveTo(bx - 30, 0);
        ctx.lineTo(bx + 30, 0);
        ctx.lineTo(bx + 90, h * 0.65);
        ctx.lineTo(bx - 40, h * 0.65);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else {
      const pulse = 0.08 + 0.05 * Math.sin(this.time * 2.0);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = pal.c1;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.92, w * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // GPU-fast ambient motes (ZERO shadowBlur! Batched halo + core passes!)
    ctx.save();
    for (const m of this.motes) {
      const twinkle = 0.55 + 0.45 * Math.sin(this.time * 2.8 + m.phase);
      const a = m.alpha * twinkle;
      ctx.fillStyle = m.isSecondary ? pal.c2 : pal.c1;
      ctx.globalAlpha = a * 0.26;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size * 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
