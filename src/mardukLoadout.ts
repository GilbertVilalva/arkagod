import mardukLoadoutJson from './data/mardukLoadout.json';
import { GRID_COLS } from './levels';
import {
  computeMesopotamiaGridSpec,
  gridCellToXY,
  resolveBallsDuringReorganization,
  type BrickMovePlan,
  type GridGeometrySpec,
} from './mardukBoss';
import type {
  Ball,
  BallSkinId,
  Brick,
  MardukConvergenceRenderState,
  MesopotamiaLayoutZones,
} from './types';

export const MARDUK_LOADOUT_CONFIG = mardukLoadoutJson;
export const BOSS_LOADOUT_PRESETS = mardukLoadoutJson.bossLoadoutPresets;

export interface MardukPaddleParams {
  level: number;
  convergencePull: number;
  chargeRequired: number;
  cooldownMs: number;
  transitionDurationSec: number;
  flashDurationSec: number;
}

export interface MardukOrbParams {
  level: number;
  /** Probability (0..1) to bounce back upward and SAVE the player's life */
  saveBounceChance: number;
  /** Legacy alias kept in sync with `saveBounceChance` */
  reviveBounceChance: number;
  cooldownMs: number;
  minVerticalVelocityRatio: number;
  flashDurationSec: number;
}

export function getMardukPaddleParams(level: number): MardukPaddleParams {
  const cfg = mardukLoadoutJson.mardukPaddle;
  const lvl = Math.max(0, Math.min(5, Math.round(level)));
  const t = lvl / 5;
  return {
    level: lvl,
    convergencePull: Number(
      (cfg.convergencePullBase + (cfg.convergencePullMax - cfg.convergencePullBase) * t).toFixed(3)
    ),
    chargeRequired: Math.max(
      cfg.minChargeMax,
      Math.round(cfg.baseChargeMax - t * (cfg.baseChargeMax - cfg.minChargeMax))
    ),
    cooldownMs: cfg.cooldownMs,
    transitionDurationSec: cfg.transitionDurationSec,
    flashDurationSec: cfg.flashDurationSec,
  };
}

export function getMardukOrbParams(level: number): MardukOrbParams {
  const cfg = mardukLoadoutJson.mardukOrb;
  const lvl = Math.max(0, Math.min(5, Math.round(level)));
  const t = lvl / 5;
  const baseChance = cfg.saveBounceChanceBase ?? cfg.reviveBounceChanceBase;
  const maxChance = cfg.saveBounceChanceMax ?? cfg.reviveBounceChanceMax;
  const chance = Number((baseChance + (maxChance - baseChance) * t).toFixed(3));
  return {
    level: lvl,
    saveBounceChance: chance,
    reviveBounceChance: chance,
    cooldownMs: cfg.cooldownMs,
    minVerticalVelocityRatio: cfg.minVerticalVelocityRatio,
    flashDurationSec: cfg.flashDurationSec,
  };
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Pure 1-to-1 collision-free brick compaction planner for **Decreto de Convergência**:
 * - Pulls scattered remaining bricks tightly toward the central columns (`5..6`) and closes vertical row gaps,
 *   reducing empty holes so chained combos become dramatically more rewarding!
 * - Strictly clamps EVERY target cell inside `[topOffset..blocksBottom]` (`blocksZone 30%–64%` on boss stages,
 *   never invading bossZone `0%–24%`, gapZone `24%–30%`, or paddleZone `84%–92%`)!
 * - Guarantees ZERO overlapping cells (deterministic spiral fallback if preferred slot is claimed).
 */
export function planMardukConvergence(
  bricks: Brick[],
  spec: GridGeometrySpec,
  zones: MesopotamiaLayoutZones,
  convergencePull = 0.72
): BrickMovePlan[] {
  if (bricks.length === 0) return [];

  const clampedPull = Math.max(0.25, Math.min(1, convergencePull));
  const rowStep = spec.brickHeight + spec.gap;
  const maxAllowedByZone = Math.max(
    1,
    Math.floor((zones.blocksBottom - spec.topOffset - spec.brickHeight) / rowStep) + 1
  );
  const maxRowIdx = Math.max(0, Math.min(spec.maxRows, maxAllowedByZone) - 1);

  // Compute centroid of active bricks so convergence groups them naturally toward center
  const centerCol = (GRID_COLS - 1) * 0.5; // 5.5
  const minPresentRow = bricks.reduce((acc, b) => Math.min(acc, Math.max(0, b.row)), maxRowIdx);
  const targetTopRow = Math.max(0, Math.min(maxRowIdx, Math.round(minPresentRow * (1 - clampedPull * 0.5))));

  // Sort bricks by proximity to center so inner bricks claim core slots cleanly, outer bricks wrap tightly around them
  const ordered = [...bricks].sort((a, b) => {
    const da = Math.abs(a.col - centerCol) + Math.abs(a.row - targetTopRow) * 0.85;
    const db = Math.abs(b.col - centerCol) + Math.abs(b.row - targetTopRow) * 0.85;
    if (da !== db) return da - db;
    return a.id - b.id;
  });

  const occupied = new Set<string>();
  const claimNearestFree = (prefCol: number, prefRow: number): { col: number; row: number } => {
    const baseC = Math.max(0, Math.min(GRID_COLS - 1, Math.round(prefCol)));
    const baseR = Math.max(0, Math.min(maxRowIdx, Math.round(prefRow)));
    const key0 = `${baseC},${baseR}`;
    if (!occupied.has(key0)) {
      occupied.add(key0);
      return { col: baseC, row: baseR };
    }
    for (let dist = 1; dist <= GRID_COLS + maxRowIdx + 2; dist++) {
      let best: { col: number; row: number; score: number } | null = null;
      for (let r = 0; r <= maxRowIdx; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
          if (Math.abs(c - baseC) + Math.abs(r - baseR) !== dist) continue;
          const k = `${c},${r}`;
          if (occupied.has(k)) continue;
          const score = Math.abs(c - centerCol) * 1.15 + Math.abs(r - targetTopRow);
          if (!best || score < best.score) {
            best = { col: c, row: r, score };
          }
        }
      }
      if (best) {
        occupied.add(`${best.col},${best.row}`);
        return { col: best.col, row: best.row };
      }
    }
    return { col: baseC, row: baseR };
  };

  const plans: BrickMovePlan[] = [];
  for (const b of ordered) {
    // Pull column toward horizontal center and compress row gaps upward toward targetTopRow
    const pulledCol = b.col + (centerCol - b.col) * clampedPull;
    const pulledRow = targetTopRow + Math.max(0, b.row - minPresentRow) * (1 - clampedPull * 0.35);
    const dest = claimNearestFree(pulledCol, pulledRow);
    const pos = gridCellToXY(dest.col, dest.row, spec);
    plans.push({
      brickId: b.id,
      fromCol: b.col,
      fromRow: b.row,
      toCol: dest.col,
      toRow: dest.row,
      fromX: b.x,
      fromY: b.y,
      toX: pos.x,
      toY: pos.y,
    });
  }

  return plans;
}

/**
 * Runtime controller for Marduk Paddle's charged **Decreto de Convergência** (`triggerMardukConvergence`):
 * Smoothly glides remaining bricks together with strict `blocksZone` clamping, zero overlap,
 * immediate anti-stuck ball depenetration, and Babylonian pulse feedback!
 */
export class MardukConvergenceController {
  public readonly worldWidth: number;
  public readonly arenaHeight: number;
  public spec: GridGeometrySpec;
  public readonly zones: MesopotamiaLayoutZones;

  private active = false;
  private timer = 0;
  private duration = mardukLoadoutJson.mardukPaddle.transitionDurationSec;
  private flashTimer = 0;
  private flashDuration = mardukLoadoutJson.mardukPaddle.flashDurationSec;
  private plans: BrickMovePlan[] = [];
  private originX = 225;
  private originY = 724;
  private lastTriggerMs = -99999;

  constructor(worldWidth: number, arenaHeight: number) {
    this.worldWidth = worldWidth;
    this.arenaHeight = arenaHeight;
    const computed = computeMesopotamiaGridSpec(worldWidth, arenaHeight);
    this.spec = computed.spec;
    this.zones = computed.zones;
  }

  public reset(): void {
    this.active = false;
    this.timer = 0;
    this.flashTimer = 0;
    this.plans = [];
    this.lastTriggerMs = -99999;
  }

  public isActive(): boolean {
    return this.active;
  }

  public getFlashRatio(): number {
    return this.flashTimer > 0 ? Math.min(1, this.flashTimer / Math.max(0.01, this.flashDuration)) : 0;
  }

  /**
   * Executes **Decreto de Convergência** (`triggerMardukConvergence`):
   * Enforces `cooldownMs`, computes safe non-overlapping compacted brick positions strictly
   * inside `blocksZone` (for boss stages) or `[topOffset..blocksBottom]` (for regular stages),
   * and starts the smooth interpolated glide + paddle decree flash!
   */
  public triggerMardukConvergence(
    bricks: Brick[],
    balls: Ball[],
    paddleX: number,
    paddleY: number,
    level: number,
    isBossStage: boolean,
    nowMs = Date.now()
  ): { triggered: boolean; movedCount: number; plans: BrickMovePlan[] } {
    const params = getMardukPaddleParams(level);
    if (bricks.length === 0) {
      return { triggered: false, movedCount: 0, plans: [] };
    }
    if (nowMs - this.lastTriggerMs < params.cooldownMs) {
      return { triggered: false, movedCount: 0, plans: [] };
    }

    // Strict zone alignment: boss stages stay strictly in `blocksZone (30%–64%)`;
    // regular stages keep their natural `topOffset = 76` capped <= `blocksBottom (64%)`.
    const stageTopOffset = isBossStage ? this.zones.blocksTop + 6 : 76;
    const rowStep = this.spec.brickHeight + this.spec.gap;
    const maxRows = Math.max(
      4,
      Math.floor((this.zones.blocksBottom - stageTopOffset - this.spec.brickHeight) / rowStep) + 1
    );
    this.spec = {
      ...this.spec,
      topOffset: stageTopOffset,
      maxRows,
    };

    const plans = planMardukConvergence(bricks, this.spec, this.zones, params.convergencePull);
    if (plans.length === 0) {
      return { triggered: false, movedCount: 0, plans: [] };
    }

    this.plans = plans;
    this.active = true;
    this.duration = params.transitionDurationSec;
    this.timer = params.transitionDurationSec;
    this.flashDuration = params.flashDurationSec;
    this.flashTimer = params.flashDurationSec;
    this.originX = paddleX;
    this.originY = paddleY;
    this.lastTriggerMs = nowMs;

    // Immediate pre-flight safety depenetration for any ball near the grid
    resolveBallsDuringReorganization(balls, bricks, this.worldWidth, this.arenaHeight);

    const movedCount = plans.filter((p) => p.fromCol !== p.toCol || p.fromRow !== p.toRow).length;
    return { triggered: true, movedCount, plans };
  }

  public step(dt: number, bricks: Brick[], balls: Ball[]): boolean {
    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
    }
    if (!this.active) return false;

    const liveIds = new Set(bricks.map((b) => b.id));
    this.plans = this.plans.filter((p) => liveIds.has(p.brickId));

    this.timer -= dt;
    const rawProgress = 1 - Math.max(0, this.timer) / Math.max(0.01, this.duration);
    const eased = easeOutCubic(rawProgress);
    const brickMap = new Map(bricks.map((b) => [b.id, b]));

    for (const p of this.plans) {
      const b = brickMap.get(p.brickId);
      if (!b) continue;
      b.x = p.fromX + (p.toX - p.fromX) * eased;
      b.y = p.fromY + (p.toY - p.fromY) * eased;
      if (this.timer <= 0) {
        b.x = p.toX;
        b.y = p.toY;
        b.col = p.toCol;
        b.row = p.toRow;
      }
    }

    // Immediate ball depenetration on every glide frame (zero stuck balls!)
    resolveBallsDuringReorganization(balls, bricks, this.worldWidth, this.arenaHeight);

    if (this.timer <= 0) {
      this.active = false;
      this.plans = [];
      return true;
    }
    return false;
  }

  public getRenderState(): MardukConvergenceRenderState | null {
    if (!this.active && this.flashTimer <= 0) return null;
    const progress = this.active
      ? Math.max(0, Math.min(1, 1 - this.timer / Math.max(0.01, this.duration)))
      : 1;
    return {
      active: this.active,
      progress,
      flashRatio: this.getFlashRatio(),
      originX: this.originX,
      originY: this.originY,
      trails: this.plans.map((p) => ({
        fromX: p.fromX + this.spec.brickWidth * 0.5,
        fromY: p.fromY + this.spec.brickHeight * 0.5,
        toX: p.toX + this.spec.brickWidth * 0.5,
        toY: p.toY + this.spec.brickHeight * 0.5,
      })),
    };
  }
}

export interface BottomLineReversalContext {
  selectedBall: BallSkinId;
  orbLevel: number;
  paddleLineY: number;
  isStageEnding: boolean;
  nowMs: number;
  cooldownByBallMs: Record<number, number>;
  rng?: () => number;
}

export type BottomLineReversalOutcome = 'SAVED' | 'LOST_LIFE' | 'IGNORED';

export interface BottomLineReversalResult {
  outcome: BottomLineReversalOutcome;
  triggered: boolean;
  /** False when SAVED (life preserved!); true when LOST_LIFE */
  deductLife: boolean;
  hitX: number;
  hitY: number;
  saveBounceChance: number;
  reviveBounceChance: number;
}

/**
 * **Passiva da Bola de Marduk — Reversão Salvadora (`evaluateBottomLineReversal`)**:
 * - Evaluated BEFORE deducting life whenever a ball crosses `paddleLineY` downward (`vy > 0`)
 *   outside `STAGE_ENDING`.
 * - If `selectedBall === 'marduk'` and outside `cooldownMs`, rolls against `saveBounceChance`:
 *   - **`SAVED`**: reverses `ball.vy = -Math.abs(ball.vy)` with safe depenetration above
 *     `paddleLineY`, preserves exact speed + vertical floor, sets `deductLife: false` (NO life lost!),
 *     and starts anti-double-trigger `cooldownMs`.
 *   - **`LOST_LIFE`**: miss or in cooldown -> caller executes standard life-loss flow (`lives -= 1`,
 *     persistent Poseidon tide, Game Over / 30s rewarded ad).
 * - **`IGNORED`**: during `STAGE_ENDING` or when ball has not crossed `paddleLineY` downward.
 */
export function evaluateBottomLineReversal(
  ball: Pick<Ball, 'id' | 'x' | 'y' | 'vx' | 'vy' | 'radius' | 'speed'>,
  ctx: BottomLineReversalContext
): BottomLineReversalResult {
  const params = getMardukOrbParams(ctx.orbLevel);

  if (ctx.isStageEnding || ball.vy <= 0 || ball.y + ball.radius <= ctx.paddleLineY) {
    return {
      outcome: 'IGNORED',
      triggered: false,
      deductLife: false,
      hitX: ball.x,
      hitY: ctx.paddleLineY,
      saveBounceChance: params.saveBounceChance,
      reviveBounceChance: params.saveBounceChance,
    };
  }

  const lostLifeResult: BottomLineReversalResult = {
    outcome: 'LOST_LIFE',
    triggered: false,
    deductLife: true,
    hitX: ball.x,
    hitY: ctx.paddleLineY,
    saveBounceChance: params.saveBounceChance,
    reviveBounceChance: params.saveBounceChance,
  };

  if (ctx.selectedBall !== 'marduk') {
    return lostLifeResult;
  }

  const lastMs = ctx.cooldownByBallMs[ball.id] ?? -999999;
  if (ctx.nowMs - lastMs < params.cooldownMs) {
    return lostLifeResult;
  }

  const roll = (ctx.rng ?? Math.random)();
  // Register cooldown on evaluation attempt at the line so the same downward crossing rolls ONCE!
  ctx.cooldownByBallMs[ball.id] = ctx.nowMs;

  if (roll >= params.saveBounceChance) {
    return lostLifeResult;
  }

  const baseSpeed = ball.speed || Math.hypot(ball.vx, ball.vy) || 440;
  let nvx = ball.vx;
  let nvy = -Math.abs(ball.vy);
  const mag = Math.hypot(nvx, nvy) || 1;
  nvx = (nvx / mag) * baseSpeed;
  nvy = (nvy / mag) * baseSpeed;

  const minUpVy = baseSpeed * params.minVerticalVelocityRatio;
  if (Math.abs(nvy) < minUpVy) {
    nvy = -minUpVy;
    nvx = (nvx >= 0 ? 1 : -1) * Math.sqrt(Math.max(1, baseSpeed * baseSpeed - nvy * nvy));
  }

  ball.y = ctx.paddleLineY - ball.radius - 2.5;
  ball.vx = nvx;
  ball.vy = nvy;

  return {
    outcome: 'SAVED',
    triggered: true,
    deductLife: false,
    hitX: ball.x,
    hitY: ctx.paddleLineY,
    saveBounceChance: params.saveBounceChance,
    reviveBounceChance: params.saveBounceChance,
  };
}
