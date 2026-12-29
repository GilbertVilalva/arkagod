import mesopotamiaConfigJson from './data/mesopotamiaBosses.json';
import { GRID_COLS } from './levels';
import { computeMesopotamiaLayoutZones } from './mesopotamiaBosses';
import type {
  ArenaReorgMode,
  ArenaReorgRenderState,
  ArenaReorgStateName,
  Ball,
  Brick,
  GodThemeId,
  MesopotamiaLayoutZones,
  PaddleInversionState,
  StageEncounterKind,
} from './types';

export const MESO_FINAL_BOSS_CONFIG = mesopotamiaConfigJson.finalBoss;

/**
 * Scope rule: **Arena Reorganization occurs ONLY in regular Mesopotamia Pantheon phases**,
 * NEVER during the Final Boss or Sub-Boss encounters!
 */
export function shouldRunArenaReorganization(
  worldId: GodThemeId,
  encounterKind: StageEncounterKind
): boolean {
  return worldId === 'mesopotamia' && encounterKind === 'phase';
}

/**
 * Smoothly scales reorganization cadence across Mesopotamia phases (`0.0` early Block 1 → `1.0` Stage 100):
 * calm & welcoming in early stages (~12.6s), building tension steadily toward the summit (~6.0s).
 */
export function computePhaseReorganizationIdleSec(proximityProgress: number): number {
  const t = Math.max(0, Math.min(1, Number.isFinite(proximityProgress) ? proximityProgress : 0));
  const maxIdle = 14.0;
  const minIdle = 6.0;
  return Number((maxIdle - (maxIdle - minIdle) * Math.pow(t, 0.92)).toFixed(2));
}

export interface BrickMovePlan {
  brickId: number;
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
}

export interface GridGeometrySpec {
  worldWidth: number;
  marginX: number;
  gap: number;
  brickWidth: number;
  brickHeight: number;
  topOffset: number;
  maxRows: number;
}

export function computeMesopotamiaGridSpec(
  worldWidth: number,
  arenaHeight: number
): { spec: GridGeometrySpec; zones: MesopotamiaLayoutZones } {
  const zones = computeMesopotamiaLayoutZones(arenaHeight);
  const marginX = 9;
  const gap = 2;
  const usableWidth = worldWidth - marginX * 2;
  const brickWidth = (usableWidth - gap * (GRID_COLS - 1)) / GRID_COLS;
  const brickHeight = 22;
  const topOffset = zones.blocksTop + 6;
  const rowStep = brickHeight + gap;
  const maxRows = Math.max(4, Math.floor((zones.blocksBottom - topOffset) / rowStep));

  return {
    spec: {
      worldWidth,
      marginX,
      gap,
      brickWidth,
      brickHeight,
      topOffset,
      maxRows,
    },
    zones,
  };
}

export function gridCellToXY(
  col: number,
  row: number,
  spec: GridGeometrySpec
): { x: number; y: number } {
  return {
    x: spec.marginX + col * (spec.brickWidth + spec.gap),
    y: spec.topOffset + row * (spec.brickHeight + spec.gap),
  };
}

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

/**
 * Pure toggle helper for the **Tábuas do Destino** superpower:
 * Alternates `inverted` strictly (`false -> true -> false -> true ...`),
 * emitting fresh visual flash state and human-readable status label so the player
 * ALWAYS recognizes the inversion state cleanly!
 */
export function createInitialPaddleInversionState(): PaddleInversionState {
  return {
    inverted: false,
    toggleCount: 0,
    flashTimer: 0,
    flashDuration: MESO_FINAL_BOSS_CONFIG.destinyTablet.flashDurationSec,
    lastToggleLabel: 'NORMAL',
  };
}

export function togglePaddleInversion(state: PaddleInversionState): PaddleInversionState {
  const nextInverted = !state.inverted;
  return {
    inverted: nextInverted,
    toggleCount: state.toggleCount + 1,
    flashTimer: state.flashDuration,
    flashDuration: state.flashDuration,
    lastToggleLabel: nextInverted ? 'INVERTIDO' : 'NORMAL',
  };
}

export function stepPaddleInversionFlash(state: PaddleInversionState, dt: number): void {
  if (state.flashTimer > 0) {
    state.flashTimer = Math.max(0, state.flashTimer - dt);
  }
}

/**
 * Applies inverted or normal horizontal movement delta with strict arena clamping.
 * Guarantees zero teleportation on toggle and zero out-of-bounds escape!
 */
export function computePaddleTargetWithInversion(
  currentTargetX: number,
  inputDeltaX: number,
  inverted: boolean,
  minX: number,
  maxX: number
): number {
  const signedDelta = inverted ? -inputDeltaX : inputDeltaX;
  const raw = currentTargetX + signedDelta;
  if (minX >= maxX) return (minX + maxX) * 0.5;
  return Math.max(minX, Math.min(maxX, raw));
}

/**
 * Prevents a ball from ever getting trapped inside a gliding/reorganizing brick.
 * Pushes overlapping balls cleanly out along the minimum-penetration axis without double-hits
 * and clamps inside the arena bounds!
 */
export function resolveBallsDuringReorganization(
  balls: Ball[],
  bricks: Brick[],
  arenaWidth: number,
  arenaHeight: number
): number {
  let depenetrations = 0;
  for (const ball of balls) {
    if (ball.stuckToPaddle) continue;

    for (let pass = 0; pass < 6; pass++) {
      let passHit = false;
      for (const brick of bricks) {
        const closestX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.width));
        const closestY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.height));
        const dx = ball.x - closestX;
        const dy = ball.y - closestY;
        const distSq = dx * dx + dy * dy;
        const r = ball.radius;

        if (distSq < r * r) {
          depenetrations++;
          passHit = true;
          // On later passes (ball pinched between adjacent bricks), force vertical ejection to clear the row cleanly!
          const forceVertical = pass >= 2;
          if (!forceVertical && distSq > 1e-4) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const ny = dy / dist;
            const push = r - dist + 1.5;
            ball.x += nx * push;
            ball.y += ny * push;
            const dot = ball.vx * nx + ball.vy * ny;
            if (dot < 0) {
              ball.vx -= 2 * dot * nx;
              ball.vy -= 2 * dot * ny;
            }
          } else {
            // Ball center is strictly inside the brick AABB or pinched horizontally — eject via nearest open face!
            const distLeft = Math.abs(ball.x - brick.x);
            const distRight = Math.abs(brick.x + brick.width - ball.x);
            const distTop = Math.abs(ball.y - brick.y);
            const distBottom = Math.abs(brick.y + brick.height - ball.y);
            const minEdge = forceVertical
              ? Math.min(distTop, distBottom)
              : Math.min(distLeft, distRight, distTop, distBottom);
            if (minEdge === distTop) {
              ball.y = brick.y - r - 1.8;
              ball.vy = -Math.abs(ball.vy);
            } else if (minEdge === distBottom) {
              ball.y = brick.y + brick.height + r + 1.8;
              ball.vy = Math.abs(ball.vy);
            } else if (minEdge === distLeft) {
              ball.x = brick.x - r - 1.8;
              ball.vx = -Math.abs(ball.vx);
            } else {
              ball.x = brick.x + brick.width + r + 1.8;
              ball.vx = Math.abs(ball.vx);
            }
          }

          // Preserve base speed & anti-horizontal-loop vertical floor
          const spd = ball.speed || Math.hypot(ball.vx, ball.vy) || 440;
          const mag = Math.hypot(ball.vx, ball.vy) || 1;
          ball.vx = (ball.vx / mag) * spd;
          ball.vy = (ball.vy / mag) * spd;
          const minVy = spd * 0.34;
          if (Math.abs(ball.vy) < minVy) {
            ball.vy = (ball.vy >= 0 ? 1 : -1) * minVy;
            ball.vx = (ball.vx >= 0 ? 1 : -1) * Math.sqrt(Math.max(1, spd * spd - ball.vy * ball.vy));
          }

          // Clamp strictly inside playable arena
          ball.x = Math.max(r + 3, Math.min(arenaWidth - r - 3, ball.x));
          ball.y = Math.max(r + 3, Math.min(arenaHeight - r - 3, ball.y));
        }
      }
      if (!passHit) break;
    }
  }
  return depenetrations;
}

/**
 * **ArenaReorganizationDirector** — Signature climax mechanic for the Mesopotamian Final Boss:
 * - Periodically telegraphs a Babylonian cuneiform decree (`telegraphDurationSec`) showing exact
 *   destination ghosts before smoothly sliding remaining bricks (`transitionDurationSec`)!
 * - Rotates cleanly across 3 collision-free modes (`column_shift`, `mirror_swap`, `formation_reconfigure`).
 * - Strictly respects `blocksZone` (`30%..64%` of `arenaHeight`), guarantees zero brick overlap,
 *   and ejects any overlapping balls safely without stuck states or duplicate hits!
 */
export class ArenaReorganizationDirector {
  public readonly worldWidth: number;
  public readonly arenaHeight: number;
  public spec: GridGeometrySpec;
  public readonly zones: MesopotamiaLayoutZones;

  private fsmState: ArenaReorgStateName = 'idle';
  private timer: number;
  private duration: number;
  private cycleIndex = 0;
  private activeMode: ArenaReorgMode = 'column_shift';
  private shiftDirection: -1 | 1 = 1;
  private plans: BrickMovePlan[] = [];
  private pulse = 0;

  constructor(worldWidth: number, arenaHeight: number) {
    this.worldWidth = worldWidth;
    this.arenaHeight = arenaHeight;
    const computed = computeMesopotamiaGridSpec(worldWidth, arenaHeight);
    this.spec = computed.spec;
    this.zones = computed.zones;
    this.duration = computePhaseReorganizationIdleSec(0.5);
    this.timer = this.duration;
  }

  /**
   * Configures exact brick grid origin (`topOffset`, `maxRows`) and initial cadence
   * for regular Mesopotamia Pantheon phases (e.g., `topOffset = 76`, `maxRows = 11`).
   */
  public configureForStage(
    topOffset: number,
    maxRows: number,
    idleCooldownSec?: number
  ): void {
    this.reset();
    this.spec = {
      ...this.spec,
      topOffset,
      maxRows: Math.max(4, maxRows),
    };
    if (typeof idleCooldownSec === 'number' && Number.isFinite(idleCooldownSec)) {
      this.duration = Math.max(3.0, idleCooldownSec);
      // Initial phase grace (~62% of full cooldown) so reorganization is perceptible early in the phase
      this.timer = Number((this.duration * 0.62).toFixed(2));
    }
  }

  public reset(): void {
    this.fsmState = 'idle';
    this.cycleIndex = 0;
    this.activeMode = 'column_shift';
    this.shiftDirection = 1;
    this.plans = [];
    this.pulse = 0;
    this.duration = computePhaseReorganizationIdleSec(0.5);
    this.timer = this.duration;
  }

  public getState(): ArenaReorgStateName {
    return this.fsmState;
  }

  public isBusy(): boolean {
    return this.fsmState !== 'idle';
  }

  public getActivePlans(): readonly BrickMovePlan[] {
    return this.plans;
  }

  public getRenderState(): ArenaReorgRenderState | null {
    if (this.fsmState === 'idle' || this.plans.length === 0) return null;
    const progress = Math.max(0, Math.min(1, 1 - this.timer / Math.max(0.01, this.duration)));
    return {
      phase: this.fsmState,
      mode: this.activeMode,
      progress,
      pulse: this.pulse,
      targets: this.plans.map((p) => ({
        fromX: p.fromX,
        fromY: p.fromY,
        toX: p.toX,
        toY: p.toY,
        width: this.spec.brickWidth,
        height: this.spec.brickHeight,
      })),
    };
  }

  /**
   * Computes a strictly collision-free 1-to-1 target grid placement inside `blocksZone`
   * for all surviving bricks!
   */
  public planReorganization(bricks: Brick[], mode: ArenaReorgMode): BrickMovePlan[] {
    if (bricks.length === 0) return [];
    const maxRowIndex = Math.max(0, this.spec.maxRows - 1);
    const plans: BrickMovePlan[] = [];
    const occupied = new Set<string>();

    const claimFreeCell = (prefCol: number, prefRow: number): { col: number; row: number } => {
      const clampedRow = Math.max(0, Math.min(maxRowIndex, prefRow));
      const wrappedCol = ((prefCol % GRID_COLS) + GRID_COLS) % GRID_COLS;
      const key = `${wrappedCol},${clampedRow}`;
      if (!occupied.has(key)) {
        occupied.add(key);
        return { col: wrappedCol, row: clampedRow };
      }
      // Deterministic spiral search inside blocksZone guaranteeing zero overlap
      for (let dist = 1; dist <= GRID_COLS + maxRowIndex; dist++) {
        for (let r = 0; r <= maxRowIndex; r++) {
          for (let c = 0; c < GRID_COLS; c++) {
            if (Math.abs(c - wrappedCol) + Math.abs(r - clampedRow) === dist) {
              const k = `${c},${r}`;
              if (!occupied.has(k)) {
                occupied.add(k);
                return { col: c, row: r };
              }
            }
          }
        }
      }
      return { col: wrappedCol, row: clampedRow };
    };

    if (mode === 'column_shift') {
      const shift = this.shiftDirection * 2;
      for (const b of bricks) {
        const dest = claimFreeCell(b.col + shift, b.row);
        const pos = gridCellToXY(dest.col, dest.row, this.spec);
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

    if (mode === 'mirror_swap') {
      const maxPresentRow = Math.min(
        maxRowIndex,
        bricks.reduce((acc, b) => Math.max(acc, b.row), 0)
      );
      for (const b of bricks) {
        const mirroredCol = GRID_COLS - 1 - b.col;
        const swappedRow = Math.max(0, Math.min(maxRowIndex, maxPresentRow - b.row));
        const dest = claimFreeCell(mirroredCol, swappedRow);
        const pos = gridCellToXY(dest.col, dest.row, this.spec);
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

    // `formation_reconfigure`: Babylonian Ziggurat / Twin-Pillar symmetric reconfiguration!
    const zigguratSlots: Array<{ col: number; row: number }> = [];
    const useTwinPillars = this.cycleIndex % 2 === 0;
    if (useTwinPillars) {
      // Twin Babylonian Gateways leaving dramatic central firing corridor
      for (let r = 0; r <= Math.min(5, maxRowIndex); r++) {
        for (const c of [1, 2, 3, 8, 9, 10, 4, 7, 0, 11, 5, 6]) {
          zigguratSlots.push({ col: c, row: r });
        }
      }
    } else {
      // Stepped Ziggurat Pyramid centered inside blocksZone
      for (let r = 0; r <= Math.min(5, maxRowIndex); r++) {
        const halfSpread = Math.min(5, 1 + r);
        for (let offset = 0; offset <= halfSpread; offset++) {
          const leftC = 5 - offset;
          const rightC = 6 + offset;
          if (leftC >= 0) zigguratSlots.push({ col: leftC, row: r });
          if (rightC < GRID_COLS) zigguratSlots.push({ col: rightC, row: r });
        }
      }
    }

    // Assign bricks deterministically to sacred slots
    for (let i = 0; i < bricks.length; i++) {
      const b = bricks[i];
      const slot = zigguratSlots[i % zigguratSlots.length] ?? { col: b.col, row: b.row };
      const dest = claimFreeCell(slot.col, slot.row);
      const pos = gridCellToXY(dest.col, dest.row, this.spec);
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

  /** Forces an immediate telegraphed reorganization (also used by tests). */
  public triggerTelegraph(bricks: Brick[], forcedMode?: ArenaReorgMode): boolean {
    if (bricks.length === 0) return false;
    const modes = MESO_FINAL_BOSS_CONFIG.reorganization.modes as ArenaReorgMode[];
    this.activeMode = forcedMode ?? modes[this.cycleIndex % modes.length] ?? 'column_shift';
    this.cycleIndex++;
    this.shiftDirection = this.cycleIndex % 2 === 0 ? -1 : 1;
    this.plans = this.planReorganization(bricks, this.activeMode);
    if (this.plans.length === 0) return false;

    this.fsmState = 'telegraph';
    this.duration = MESO_FINAL_BOSS_CONFIG.reorganization.telegraphDurationSec;
    this.timer = this.duration;
    return true;
  }

  /**
   * Steps the reorganization FSM & smoothly glides bricks during `transitioning`.
   * Returns lifecycle events so `game.ts` can fire `SoundDirector` cues cleanly!
   */
  public step(
    dt: number,
    bricks: Brick[],
    balls: Ball[],
    bossHpRatio: number
  ): 'none' | 'telegraph_started' | 'transition_started' | 'transition_completed' {
    this.pulse += dt;

    // Prune plans for any brick destroyed while telegraphing or gliding
    if (this.plans.length > 0) {
      const liveIds = new Set(bricks.map((b) => b.id));
      this.plans = this.plans.filter((p) => liveIds.has(p.brickId));
    }

    if (this.fsmState === 'idle') {
      if (bricks.length === 0) return 'none';
      this.timer -= dt;
      if (this.timer <= 0) {
        if (this.triggerTelegraph(bricks)) {
          return 'telegraph_started';
        }
        this.timer = 3.0;
      }
      return 'none';
    }

    if (this.fsmState === 'telegraph') {
      this.timer -= dt;
      if (this.plans.length === 0) {
        this.fsmState = 'idle';
        this.timer = MESO_FINAL_BOSS_CONFIG.reorganization.idleMaxSec;
        return 'none';
      }
      if (this.timer <= 0) {
        // Refresh exact `fromX/fromY` right as glide begins
        const brickMap = new Map(bricks.map((b) => [b.id, b]));
        for (const p of this.plans) {
          const b = brickMap.get(p.brickId);
          if (b) {
            p.fromX = b.x;
            p.fromY = b.y;
          }
        }
        this.fsmState = 'transitioning';
        this.duration = MESO_FINAL_BOSS_CONFIG.reorganization.transitionDurationSec;
        this.timer = this.duration;
        return 'transition_started';
      }
      return 'none';
    }

    // `transitioning`: smooth cubic ease-in-out glide + ball safety depenetration!
    this.timer -= dt;
    const rawProgress = 1 - Math.max(0, this.timer) / Math.max(0.01, this.duration);
    const eased = easeInOutCubic(rawProgress);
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

    resolveBallsDuringReorganization(balls, bricks, this.worldWidth, this.arenaHeight);

    if (this.timer <= 0) {
      this.plans = [];
      this.fsmState = 'idle';
      this.duration = computePhaseReorganizationIdleSec(bossHpRatio);
      this.timer = this.duration;
      return 'transition_completed';
    }

    return 'none';
  }
}
