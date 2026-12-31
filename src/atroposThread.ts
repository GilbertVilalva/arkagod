import type { Brick } from './types';

export const ATROPOS_TIMER_DURATION_MS = 20000;
export const ATROPOS_TELEGRAPH_DURATION_MS = 150;
export const ATROPOS_VFX_DURATION_MS = 350;
export const ATROPOS_SPARK_POOL_SIZE = 10;
export const ATROPOS_SPARK_LIFE_MS = 250;

export interface AtroposSparkSlot {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  lifeMs: number;
  maxLifeMs: number;
  isGold: boolean;
}

/**
 * Static pre-allocated particle pool (max 10 geometric sparks, ZERO per-frame allocations / GC!).
 */
export class AtroposParticlePool {
  public readonly slots: readonly AtroposSparkSlot[];
  public activeCount = 0;

  constructor(capacity = ATROPOS_SPARK_POOL_SIZE) {
    const arr: AtroposSparkSlot[] = [];
    for (let i = 0; i < capacity; i++) {
      arr.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        lifeMs: 0,
        maxLifeMs: ATROPOS_SPARK_LIFE_MS,
        isGold: i % 2 === 0,
      });
    }
    this.slots = arr;
  }

  public emitBurst(cx: number, cy: number, rng: () => number = Math.random): void {
    const count = this.slots.length;
    for (let i = 0; i < count; i++) {
      const slot = this.slots[i];
      const angle = (Math.PI * 2 * i) / count + (rng() - 0.5) * 0.42;
      const speed = 135 + rng() * 145;
      slot.active = true;
      slot.x = cx;
      slot.y = cy;
      slot.vx = Math.cos(angle) * speed;
      slot.vy = Math.sin(angle) * speed;
      slot.size = i % 3 === 0 ? 4.2 : 2.8;
      slot.lifeMs = ATROPOS_SPARK_LIFE_MS;
      slot.maxLifeMs = ATROPOS_SPARK_LIFE_MS;
      slot.isGold = i % 3 !== 0;
    }
    this.activeCount = count;
  }

  public step(dtMs: number): void {
    if (this.activeCount === 0) return;
    const dtSec = dtMs * 0.001;
    let alive = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      s.lifeMs -= dtMs;
      if (s.lifeMs <= 0) {
        s.active = false;
        s.lifeMs = 0;
        continue;
      }
      s.x += s.vx * dtSec;
      s.y += s.vy * dtSec;
      s.vx *= 0.94;
      s.vy *= 0.94;
      alive++;
    }
    this.activeCount = alive;
  }

  public reset(): void {
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].active = false;
      this.slots[i].lifeMs = 0;
    }
    this.activeCount = 0;
  }
}

/**
 * Zero-GC controller for **"Fio de Átropos" (Corte do Destino)**:
 * - Activates silently (zero visible timer UI) whenever `1` or `2` destructible bricks remain.
 * - Counts down 20.0s (`ATROPOS_TIMER_DURATION_MS = 20000`), continuing seamlessly if count drops `2 -> 1`.
 * - Fires a 350ms celestial cut:
 *   - `0..150ms`: golden celestial beam + ethereal blue runes converging from top onto the target brick.
 *   - `150ms` (exact single frame): deals 1 hit via `onStrike(brick)`, emits 10 pooled geometric sparks.
 *   - `150..350ms`: golden flash + fading beam & geometric sparks.
 * - After striking, if `1` or `2` destructible bricks still remain, immediately recharges the 20s timer.
 * - Only pauses & resets when `destructibleCount === 0` or `destructibleCount > 2` (or ineligible).
 */
export class AtroposThreadController {
  public atroposActive = false;
  public atroposRemainingMs = ATROPOS_TIMER_DURATION_MS;
  public atroposProgress = 0;
  public atroposLastHitTimeMs = 0;

  // Reusable VFX state primitives (zero per-frame object/string allocations!)
  public vfxActive = false;
  public vfxElapsedMs = 0;
  public hitApplied = false;
  public targetBrickId = -1;
  public targetX = 0;
  public targetY = 0;
  public targetW = 34;
  public targetH = 22;

  public readonly particlePool = new AtroposParticlePool(ATROPOS_SPARK_POOL_SIZE);

  public reset(): void {
    this.atroposActive = false;
    this.atroposRemainingMs = ATROPOS_TIMER_DURATION_MS;
    this.atroposProgress = 0;
    this.vfxActive = false;
    this.vfxElapsedMs = 0;
    this.hitApplied = false;
    this.targetBrickId = -1;
    this.particlePool.reset();
  }

  /**
   * Advances ONLY the active beam/flash decay & spark pool (used during STAGE_ENDING / victory outro
   * so the fatal last-block strike finishes fading out cleanly and never freezes on screen!).
   */
  public stepVisualDecay(dtMs: number): void {
    this.particlePool.step(dtMs);
    if (this.atroposActive) {
      this.clearTimer();
    }
    if (!this.vfxActive) return;
    this.vfxElapsedMs += dtMs;
    if (this.vfxElapsedMs >= ATROPOS_VFX_DURATION_MS) {
      this.vfxActive = false;
      this.vfxElapsedMs = 0;
      this.targetBrickId = -1;
    }
  }

  private clearTimer(): void {
    this.atroposActive = false;
    this.atroposRemainingMs = ATROPOS_TIMER_DURATION_MS;
    this.atroposProgress = 0;
  }

  private startFreshTimer(): void {
    this.atroposActive = true;
    this.atroposRemainingMs = ATROPOS_TIMER_DURATION_MS;
    this.atroposProgress = 0;
  }

  /**
   * Advances timer, telegraph/impact VFX, and pooled sparks with ZERO heap allocations per frame.
   */
  public step(
    dtMs: number,
    nowMs: number,
    bricks: readonly Brick[],
    eligible: boolean,
    onStrike: (brick: Brick) => void,
    rng: () => number = Math.random
  ): void {
    // Always advance active impact sparks so visual decay completes cleanly even after a clear
    this.particlePool.step(dtMs);

    // Count destructible bricks in ONE zero-allocation pass (no `.filter()`!)
    let destructibleCount = 0;
    let cand0: Brick | null = null;
    let cand1: Brick | null = null;
    let lockedTarget: Brick | null = null;

    for (let i = 0; i < bricks.length; i++) {
      const b = bricks[i];
      if (b.kind === 'obsidian' || b.hp <= 0) continue;
      if (destructibleCount === 0) cand0 = b;
      else if (destructibleCount === 1) cand1 = b;
      destructibleCount++;
      if (this.vfxActive && b.id === this.targetBrickId) {
        lockedTarget = b;
      }
    }

    // 1. Advance active 350ms celestial cut VFX (0..150ms telegraph -> 150ms single-frame strike -> 150..350ms decay)
    if (this.vfxActive) {
      if (lockedTarget) {
        this.targetX = lockedTarget.x + lockedTarget.width * 0.5;
        this.targetY = lockedTarget.y + lockedTarget.height * 0.5;
        this.targetW = lockedTarget.width;
        this.targetH = lockedTarget.height;
      }
      this.vfxElapsedMs += dtMs;

      if (!this.hitApplied && this.vfxElapsedMs >= ATROPOS_TELEGRAPH_DURATION_MS) {
        this.hitApplied = true; // Strict single-frame guard: prevents double-hits!
        if (eligible && lockedTarget && lockedTarget.hp > 0) {
          this.atroposLastHitTimeMs = nowMs;
          this.particlePool.emitBurst(this.targetX, this.targetY, rng);
          onStrike(lockedTarget);

          // Re-check surviving destructible brick count after native damage resolution
          let remainingAfterHit = 0;
          for (let i = 0; i < bricks.length; i++) {
            const b = bricks[i];
            if (b.kind !== 'obsidian' && b.hp > 0) remainingAfterHit++;
          }
          if (remainingAfterHit === 1 || remainingAfterHit === 2) {
            // 1 or 2 destructible bricks remain -> immediately recharge 20s timer!
            this.startFreshTimer();
          } else {
            this.clearTimer();
          }
        } else {
          this.clearTimer();
        }
      }

      if (this.vfxElapsedMs >= ATROPOS_VFX_DURATION_MS) {
        this.vfxActive = false;
        this.vfxElapsedMs = 0;
        this.targetBrickId = -1;
      }
      return;
    }

    // 2. Entry / Continuation gate: active whenever 1 or 2 destructible bricks remain!
    if (!eligible || destructibleCount < 1 || destructibleCount > 2 || !cand0) {
      if (this.atroposActive) {
        this.clearTimer();
      }
      return;
    }

    if (!this.atroposActive) {
      this.startFreshTimer();
    }

    this.atroposRemainingMs = Math.max(0, this.atroposRemainingMs - dtMs);
    this.atroposProgress = 1 - this.atroposRemainingMs / ATROPOS_TIMER_DURATION_MS;

    if (this.atroposRemainingMs <= 0) {
      const chosen = destructibleCount === 2 && cand1 ? (rng() < 0.5 ? cand0 : cand1) : cand0;
      this.vfxActive = true;
      this.vfxElapsedMs = 0;
      this.hitApplied = false;
      this.targetBrickId = chosen.id;
      this.targetX = chosen.x + chosen.width * 0.5;
      this.targetY = chosen.y + chosen.height * 0.5;
      this.targetW = chosen.width;
      this.targetH = chosen.height;
      this.atroposProgress = 1;
    }
  }
}
