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
 * Scope rule:
 * - **Entire Mesopotamia Pantheon** (`phase`, `sub_boss`, and `final_boss`):
 *   - Regular phases (`phase`) & Sub-Bosses (`sub_boss`): randomized, non-punitive reorganization (`random_shuffle`)
 *   - Final Boss — **Marduk** (`final_boss`): tactical self-protection + instant first-line shield reclose (`marduk_self_protect`)
 * - Other Pantheons (Greece, Aethel): NEVER run Mesopotamia reorganization.
 */
export function shouldRunArenaReorganization(
  worldId: GodThemeId,
  encounterKind: StageEncounterKind
): boolean {
  return (
    worldId === 'mesopotamia' &&
    (encounterKind === 'phase' || encounterKind === 'sub_boss' || encounterKind === 'final_boss')
  );
}

/**
 * Scales Marduk's defensive self-protection cadence smoothly by remaining HP ratio
 * (`1.0` full HP -> `idleMaxSec` ~8.4s; `0.0` critical HP -> `idleMinSec` ~5.6s).
 */
export function computeMardukDefenseIdleSec(hpRatio: number): number {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(hpRatio) ? hpRatio : 1));
  const minIdle = MESO_FINAL_BOSS_CONFIG.reorganization.idleMinSec;
  const maxIdle = MESO_FINAL_BOSS_CONFIG.reorganization.idleMaxSec;
  return Number((minIdle + (maxIdle - minIdle) * clamped).toFixed(2));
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
  private activeMode: ArenaReorgMode = 'random_shuffle';
  private shiftDirection: -1 | 1 = 1;
  private protectiveBossMode = false;
  private awaitingBallDescentReclose = false;
  private activePlanIsExpulsion = false;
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
   * Configures exact brick grid origin (`topOffset`, `maxRows`), initial cadence,
   * and whether tactical boss self-protection (`marduk_self_protect`) is active.
   */
  public configureForStage(
    topOffset: number,
    maxRows: number,
    idleCooldownSec?: number,
    protectiveBossMode = false
  ): void {
    this.protectiveBossMode = protectiveBossMode;
    this.spec = {
      ...this.spec,
      topOffset,
      maxRows: Math.max(4, maxRows),
    };
    this.reset();
    if (typeof idleCooldownSec === 'number' && Number.isFinite(idleCooldownSec)) {
      this.duration = Math.max(3.0, idleCooldownSec);
      // Initial phase/boss grace so reorganization kicks in once the player starts carving openings
      this.timer = Number((this.duration * (protectiveBossMode ? 0.72 : 0.62)).toFixed(2));
    }
  }

  public reset(): void {
    this.fsmState = 'idle';
    this.cycleIndex = 0;
    this.activeMode = this.protectiveBossMode ? 'marduk_self_protect' : 'random_shuffle';
    this.shiftDirection = 1;
    this.awaitingBallDescentReclose = false;
    this.activePlanIsExpulsion = false;
    this.plans = [];
    this.pulse = 0;
    this.duration = this.protectiveBossMode
      ? computeMardukDefenseIdleSec(1.0)
      : computePhaseReorganizationIdleSec(0.5);
    this.timer = this.duration;
  }

  public isProtectiveBossMode(): boolean {
    return this.protectiveBossMode;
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
   * Detects active balls currently trapped ABOVE the brick wall (in the boss/gap zone or upper rim),
   * where sealing the top wall would trap the ball with Marduk and give free hits!
   */
  public findBallsAboveBlocks(balls: Ball[], bricks: Brick[]): Ball[] {
    if (balls.length === 0 || bricks.length === 0) return [];
    const upperThresholdY = this.spec.topOffset + this.spec.brickHeight + 4;
    return balls.filter((b) => !b.stuckToPaddle && b.y <= upperThresholdY);
  }

  /**
   * Returns true as soon as ALL active balls have dropped safely BELOW the first defense row (`row 0`),
   * allowing Marduk to IMMEDIATELY snap the top defense line shut above them!
   */
  public areAllBallsBelowFirstDefenseRow(balls: Ball[]): boolean {
    const active = balls.filter((b) => !b.stuckToPaddle);
    if (active.length === 0) return false;
    const firstRowBottomY = this.spec.topOffset + this.spec.brickHeight;
    return active.every((b) => b.y > firstRowBottomY + b.radius + 4);
  }

  /**
   * Computes a strictly collision-free 1-to-1 target grid placement inside `blocksZone`
   * for all surviving bricks!
   * When `mode === 'marduk_self_protect'`:
   * - **Ball BELOW blocks (normal):** seals every breach directly beneath Marduk's X position,
   *   prioritizing obsidian/granite/bronze armor in the top shield rows and pushing explosives outward.
   * - **Ball ABOVE blocks (emergency expulsion):** opens a wide vertical drop funnel directly beneath
   *   the trapped upper ball (clearing columns top-to-bottom and sliding bricks to the outer flanks)
   *   so the ball drops straight back down away from Marduk instead of bouncing endlessly on him!
   */
  public planReorganization(
    bricks: Brick[],
    mode: ArenaReorgMode,
    bossCenterX?: number,
    balls: Ball[] = [],
    rng: () => number = Math.random,
    safeCols?: { minCol: number; maxCol: number }
  ): BrickMovePlan[] {
    if (bricks.length === 0) return [];
    const maxRowIndex = Math.max(0, this.spec.maxRows - 1);
    const plans: BrickMovePlan[] = [];
    const occupied = new Set<string>();
    const minCol = Math.max(0, Math.min(GRID_COLS - 1, safeCols?.minCol ?? 0));
    const maxCol = Math.max(minCol, Math.min(GRID_COLS - 1, safeCols?.maxCol ?? GRID_COLS - 1));

    const claimFreeCell = (prefCol: number, prefRow: number): { col: number; row: number } => {
      const clampedRow = Math.max(0, Math.min(maxRowIndex, prefRow));
      const span = Math.max(1, maxCol - minCol + 1);
      const wrappedCol = minCol + ((((prefCol - minCol) % span) + span) % span);
      const key = `${wrappedCol},${clampedRow}`;
      if (!occupied.has(key)) {
        occupied.add(key);
        return { col: wrappedCol, row: clampedRow };
      }
      // Deterministic spiral search inside blocksZone guaranteeing zero overlap
      for (let dist = 1; dist <= GRID_COLS + maxRowIndex; dist++) {
        for (let r = 0; r <= maxRowIndex; r++) {
          for (let c = minCol; c <= maxCol; c++) {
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

    if (mode === 'random_shuffle') {
      // Fair, non-punitive randomized reorganization for Mesopotamia phases & sub-bosses:
      // Uniformly shuffles surviving bricks into valid random cells inside the active grid window
      // (never clustering armor defensively and never dropping bricks closer to the paddle than the stage's safe depth!).
      const maxPresentRow = Math.min(
        maxRowIndex,
        bricks.reduce((acc, b) => Math.max(acc, b.row), 0)
      );
      const colsSpan = Math.max(1, maxCol - minCol + 1);
      const minRowsForCount = Math.ceil(bricks.length / colsSpan);
      // Keep a comfortable vertical breathing ceiling so random shuffles feel lively & varied without being oppressive
      const shuffleMaxRow = Math.min(
        maxRowIndex,
        Math.max(minRowsForCount, Math.min(maxPresentRow + 1, Math.max(5, maxPresentRow)))
      );

      const candidateCells: Array<{ col: number; row: number }> = [];
      for (let r = 0; r <= shuffleMaxRow; r++) {
        for (let c = minCol; c <= maxCol; c++) {
          candidateCells.push({ col: c, row: r });
        }
      }
      // Expand downward if narrowed walls + high brick count need extra rows
      if (candidateCells.length < bricks.length) {
        for (let r = shuffleMaxRow + 1; r <= maxRowIndex; r++) {
          for (let c = minCol; c <= maxCol; c++) {
            candidateCells.push({ col: c, row: r });
          }
        }
      }

      // True Fisher-Yates uniform shuffle
      for (let i = candidateCells.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = candidateCells[i];
        candidateCells[i] = candidateCells[j];
        candidateCells[j] = tmp;
      }

      // Assign each brick to a shuffled cell (preferring a cell different from its current one)
      const shuffledBricks = [...bricks];
      for (let i = shuffledBricks.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = shuffledBricks[i];
        shuffledBricks[i] = shuffledBricks[j];
        shuffledBricks[j] = tmp;
      }

      const targetMap = new Map<number, { col: number; row: number }>();
      let cursor = 0;
      for (const b of shuffledBricks) {
        // Pick next unused random cell, swapping with next candidate if identical to current position
        let picked = candidateCells[cursor];
        if (
          picked &&
          picked.col === b.col &&
          picked.row === b.row &&
          cursor + 1 < candidateCells.length
        ) {
          candidateCells[cursor] = candidateCells[cursor + 1];
          candidateCells[cursor + 1] = picked;
          picked = candidateCells[cursor];
        }
        cursor++;
        const dest = picked ? claimFreeCell(picked.col, picked.row) : claimFreeCell(b.col, b.row);
        targetMap.set(b.id, dest);
      }

      for (const b of bricks) {
        const dest = targetMap.get(b.id) ?? { col: b.col, row: b.row };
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

    if (mode === 'marduk_self_protect') {
      const colStep = this.spec.brickWidth + this.spec.gap;
      const upperBalls = this.findBallsAboveBlocks(balls, bricks);

      // EMERGENCY EXPULSION MODE: A ball broke through ABOVE the bricks and is pounding Marduk!
      // Part the bricks away from the ball's X-axis into an open vertical V-funnel so it drops right back down!
      if (upperBalls.length > 0) {
        // Focus on the highest ball (closest to Marduk)
        const threatBall = [...upperBalls].sort((a, b) => a.y - b.y)[0];
        const threatColFloat = Math.max(
          0.5,
          Math.min(
            GRID_COLS - 1.5,
            (threatBall.x - this.spec.marginX - this.spec.brickWidth * 0.5) / Math.max(1, colStep)
          )
        );

        // Compute how many columns we can leave 100% open top-to-bottom while still fitting all surviving bricks
        const rowsAvailable = maxRowIndex + 1;
        const minSideColsNeeded = Math.ceil(bricks.length / Math.max(1, rowsAvailable));
        const openColsCount = Math.max(2, Math.min(5, GRID_COLS - minSideColsNeeded));

        // Pick the exact `openColsCount` columns closest to the trapped upper ball
        const colsByProximity = Array.from({ length: GRID_COLS }, (_, c) => c).sort(
          (a, b) => Math.abs(a - threatColFloat) - Math.abs(b - threatColFloat)
        );
        const openCorridorCols = new Set<number>(colsByProximity.slice(0, openColsCount));

        // Rank slots OUTSIDE the open drop corridor first — pushing bricks toward the far outer edges
        // and slightly lower rows (inverted V-funnel: wider opening at the top so the ball falls cleanly!)
        const expulsionSlots: Array<{ col: number; row: number; score: number }> = [];
        for (let r = 0; r <= maxRowIndex; r++) {
          for (let c = 0; c < GRID_COLS; c++) {
            const inCorridor = openCorridorCols.has(c);
            const distFromThreat = Math.abs(c - threatColFloat);
            // Lower score = filled FIRST:
            // 1) Strictly prefer columns outside the open corridor (huge penalty for corridor cells)
            // 2) Prefer far edges (large distFromThreat) and lower rows first so top rows stay wide open!
            const corridorPenalty = inCorridor ? 1000 : 0;
            const funnelScore = corridorPenalty - distFromThreat * 4.2 - r * 1.15;
            expulsionSlots.push({ col: c, row: r, score: funnelScore });
          }
        }
        expulsionSlots.sort((a, b) => a.score - b.score || b.row - a.row || a.col - b.col);

        // Keep each brick near its current side when possible so the parting motion looks crisp & readable!
        const sortedBySide = [...bricks].sort((a, b) => {
          const da = Math.abs(a.col - threatColFloat);
          const db = Math.abs(b.col - threatColFloat);
          return db - da || b.row - a.row || a.id - b.id;
        });

        const assignedTargets = new Map<number, { col: number; row: number }>();
        for (const b of sortedBySide) {
          // Prefer an open slot on the same side of the threat ball first to minimize chaotic cross-screen gliding
          const brickSide = b.col >= threatColFloat ? 1 : -1;
          let chosen: { col: number; row: number } | null = null;
          for (const slot of expulsionSlots) {
            const k = `${slot.col},${slot.row}`;
            if (occupied.has(k)) continue;
            const slotSide = slot.col >= threatColFloat ? 1 : -1;
            if (!openCorridorCols.has(slot.col) && slotSide === brickSide) {
              occupied.add(k);
              chosen = { col: slot.col, row: slot.row };
              break;
            }
          }
          if (!chosen) {
            for (const slot of expulsionSlots) {
              const k = `${slot.col},${slot.row}`;
              if (!occupied.has(k)) {
                occupied.add(k);
                chosen = { col: slot.col, row: slot.row };
                break;
              }
            }
          }
          assignedTargets.set(b.id, chosen ?? claimFreeCell(b.col, b.row));
        }

        for (const b of bricks) {
          const dest = assignedTargets.get(b.id) ?? { col: b.col, row: b.row };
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

      const targetX =
        typeof bossCenterX === 'number' && Number.isFinite(bossCenterX)
          ? bossCenterX
          : this.worldWidth * 0.5;
      const bossCenterCol = Math.max(
        1.5,
        Math.min(
          GRID_COLS - 2.5,
          (targetX - this.spec.marginX - this.spec.brickWidth * 0.5) / Math.max(1, colStep)
        )
      );

      // Rank defensive value: Obsidian > Granite (3+ HP) > Bronze/Relic (2 HP) > Marble (1 HP) > Explosive (pushed away!)
      const defenseScore = (b: Brick): number => {
        if (b.kind === 'obsidian') return 100;
        if (b.kind === 'explosive') return 1;
        if (b.kind === 'bronze' && b.hp >= 3) return 55 + b.hp * 5;
        if (b.kind === 'bronze' || b.kind === 'relic') return 30 + b.hp * 5;
        return 12 + b.hp * 3;
      };

      const sortedBricks = [...bricks].sort((a, b) => {
        const diff = defenseScore(b) - defenseScore(a);
        if (diff !== 0) return diff;
        const da = Math.abs(a.col - bossCenterCol) + a.row * 0.35;
        const db = Math.abs(b.col - bossCenterCol) + b.row * 0.35;
        if (Math.abs(da - db) > 1e-4) return da - db;
        return a.id - b.id;
      });

      // Build dome/bastion slot priority directly beneath Marduk:
      // Row 0 (first defense line!) ALWAYS closes FIRST across Marduk's axis before filling lower rows.
      // If an active ball is currently still dropping through lower rows (`row >= 1`), avoid placing
      // bricks directly on top of the ball's active descent cell so it clears downward cleanly while Row 0 seals!
      const rowStep = this.spec.brickHeight + this.spec.gap;
      const descendingBallCells = new Set<string>();
      for (const ball of balls) {
        if (ball.stuckToPaddle) continue;
        const bRow = Math.floor((ball.y - this.spec.topOffset) / Math.max(1, rowStep));
        const bCol = Math.floor((ball.x - this.spec.marginX) / Math.max(1, colStep));
        if (bRow >= 1 && bRow <= maxRowIndex) {
          for (let dr = 0; dr <= 1; dr++) {
            const rr = bRow + dr;
            if (rr >= 1 && rr <= maxRowIndex && bCol >= 0 && bCol < GRID_COLS) {
              descendingBallCells.add(`${bCol},${rr}`);
            }
          }
        }
      }

      const allSlots: Array<{ col: number; row: number; score: number }> = [];
      for (let r = 0; r <= maxRowIndex; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
          const distFromBoss = Math.abs(c - bossCenterCol);
          const ballOverlapPenalty = r >= 1 && descendingBallCells.has(`${c},${r}`) ? 500 : 0;
          // Strongly prioritize closing the ENTIRE first defense line (row 0) first, centered under Marduk!
          const firstRowPriority = r === 0 ? -25 : 0;
          const score = ballOverlapPenalty + firstRowPriority + r * 4.5 + distFromBoss * 1.0;
          allSlots.push({ col: c, row: r, score });
        }
      }
      allSlots.sort((a, b) => a.score - b.score || a.row - b.row || a.col - b.col);

      // Separate explosives so Marduk keeps volatile blocks away from his core shield
      const defenders = sortedBricks.filter((b) => b.kind !== 'explosive');
      const explosives = sortedBricks.filter((b) => b.kind === 'explosive');

      const obsidianRowCols = new Map<number, Set<number>>();
      const hasAdjacentObsidian = (row: number, col: number): boolean => {
        const cols = obsidianRowCols.get(row);
        if (!cols) return false;
        return cols.has(col - 1) || cols.has(col + 1);
      };
      const markObsidian = (row: number, col: number): void => {
        let cols = obsidianRowCols.get(row);
        if (!cols) {
          cols = new Set<number>();
          obsidianRowCols.set(row, cols);
        }
        cols.add(col);
      };

      const assignedTargets = new Map<number, { col: number; row: number }>();

      // Place hardened & obsidian defenders into the highest-priority protective shield slots under Marduk!
      for (const b of defenders) {
        let chosen: { col: number; row: number } | null = null;
        if (b.kind === 'obsidian') {
          // Space obsidians slightly so they deflect direct shots under Marduk without soft-locking 100% of a row
          for (const slot of allSlots) {
            const k = `${slot.col},${slot.row}`;
            if (occupied.has(k)) continue;
            if (!hasAdjacentObsidian(slot.row, slot.col)) {
              occupied.add(k);
              markObsidian(slot.row, slot.col);
              chosen = { col: slot.col, row: slot.row };
              break;
            }
          }
        }
        if (!chosen) {
          for (const slot of allSlots) {
            const k = `${slot.col},${slot.row}`;
            if (!occupied.has(k)) {
              occupied.add(k);
              if (b.kind === 'obsidian') markObsidian(slot.row, slot.col);
              chosen = { col: slot.col, row: slot.row };
              break;
            }
          }
        }
        const dest = chosen ?? claimFreeCell(b.col, b.row);
        assignedTargets.set(b.id, dest);
      }

      // Push explosive blocks to the outermost flanks away from Marduk's central defense
      const outerSlots = [...allSlots].sort(
        (a, b) => Math.abs(b.col - bossCenterCol) - Math.abs(a.col - bossCenterCol) || a.row - b.row
      );
      for (const b of explosives) {
        let chosen: { col: number; row: number } | null = null;
        for (const slot of outerSlots) {
          const k = `${slot.col},${slot.row}`;
          if (!occupied.has(k)) {
            occupied.add(k);
            chosen = { col: slot.col, row: slot.row };
            break;
          }
        }
        const dest = chosen ?? claimFreeCell(b.col, b.row);
        assignedTargets.set(b.id, dest);
      }

      for (const b of bricks) {
        const dest = assignedTargets.get(b.id) ?? { col: b.col, row: b.row };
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
  public triggerTelegraph(
    bricks: Brick[],
    forcedMode?: ArenaReorgMode,
    bossCenterX?: number,
    balls: Ball[] = [],
    rng: () => number = Math.random,
    safeCols?: { minCol: number; maxCol: number }
  ): boolean {
    if (bricks.length === 0) return false;
    // Regular Mesopotamia phases & Sub-Bosses prioritize fair randomness (`random_shuffle`)!
    // Marduk Final Boss uses tactical self-protection (`marduk_self_protect`)!
    this.activeMode =
      forcedMode ??
      (this.protectiveBossMode ? 'marduk_self_protect' : 'random_shuffle');
    this.cycleIndex++;
    this.shiftDirection = this.cycleIndex % 2 === 0 ? -1 : 1;
    this.plans = this.planReorganization(bricks, this.activeMode, bossCenterX, balls, rng, safeCols);
    if (this.plans.length === 0) return false;

    // In Marduk self-protection mode, skip idle telegraph if every brick is already in its optimal cell!
    if (
      this.activeMode === 'marduk_self_protect' &&
      !this.plans.some((p) => p.fromCol !== p.toCol || p.fromRow !== p.toRow)
    ) {
      this.plans = [];
      return false;
    }

    const urgentExpulsion =
      this.activeMode === 'marduk_self_protect' &&
      this.findBallsAboveBlocks(balls, bricks).length > 0;
    this.activePlanIsExpulsion = urgentExpulsion;
    if (urgentExpulsion) {
      this.awaitingBallDescentReclose = true;
    }

    this.fsmState = 'telegraph';
    this.duration = urgentExpulsion
      ? 0.55
      : MESO_FINAL_BOSS_CONFIG.reorganization.telegraphDurationSec;
    this.timer = this.duration;
    return true;
  }

  /**
   * Immediately snaps surviving bricks back into a protective shield (closing Row 0 first!)
   * the instant the expelled ball drops below the first defense row — ZERO cooldown, ZERO telegraph delay!
   */
  private triggerInstantShieldReclose(
    bricks: Brick[],
    bossCenterX: number | undefined,
    balls: Ball[]
  ): boolean {
    if (bricks.length === 0) return false;
    this.activeMode = 'marduk_self_protect';
    this.activePlanIsExpulsion = false;
    this.awaitingBallDescentReclose = false;
    this.cycleIndex++;
    this.plans = this.planReorganization(bricks, 'marduk_self_protect', bossCenterX, balls);
    if (
      this.plans.length === 0 ||
      !this.plans.some((p) => p.fromCol !== p.toCol || p.fromRow !== p.toRow)
    ) {
      this.plans = [];
      return false;
    }

    this.fsmState = 'transitioning';
    this.duration = 0.36;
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
    progressOrHpRatio: number,
    bossCenterX?: number,
    safeCols?: { minCol: number; maxCol: number }
  ): 'none' | 'telegraph_started' | 'transition_started' | 'transition_completed' {
    this.pulse += dt;

    // Prune plans for any brick destroyed while telegraphing or gliding
    if (this.plans.length > 0) {
      const liveIds = new Set(bricks.map((b) => b.id));
      this.plans = this.plans.filter((p) => liveIds.has(p.brickId));
    }

    // Track whenever an active ball slips ABOVE the brick wall during Marduk's fight
    const hasUpperBall =
      this.protectiveBossMode && this.findBallsAboveBlocks(balls, bricks).length > 0;
    if (hasUpperBall) {
      this.awaitingBallDescentReclose = true;
    }
    const ballDroppedBelowFirstLine =
      this.protectiveBossMode &&
      this.awaitingBallDescentReclose &&
      !hasUpperBall &&
      this.areAllBallsBelowFirstDefenseRow(balls);

    if (this.fsmState === 'idle') {
      if (bricks.length === 0) return 'none';
      // INSTANT SHIELD RECLOSE: the moment the upper ball drops below Row 0, snap the first defense line shut!
      if (ballDroppedBelowFirstLine) {
        if (this.triggerInstantShieldReclose(bricks, bossCenterX, balls)) {
          return 'transition_started';
        }
      }
      // If a ball slipped ABOVE the brick wall toward Marduk, react rapidly to part the bricks and flush it down!
      if (hasUpperBall) {
        this.timer = Math.min(this.timer, 0.85);
      }
      this.timer -= dt;
      if (this.timer <= 0) {
        if (this.triggerTelegraph(bricks, undefined, bossCenterX, balls, Math.random, safeCols)) {
          return 'telegraph_started';
        }
        this.timer = this.protectiveBossMode ? 2.0 : 3.0;
      }
      return 'none';
    }

    if (this.fsmState === 'telegraph') {
      // If Marduk was about to open an expulsion corridor but the ball ALREADY dropped below Row 0,
      // cancel expulsion immediately and snap the shield closed above it!
      if (this.activePlanIsExpulsion && ballDroppedBelowFirstLine) {
        if (this.triggerInstantShieldReclose(bricks, bossCenterX, balls)) {
          return 'transition_started';
        }
      }

      this.timer -= dt;
      if (this.plans.length === 0) {
        this.fsmState = 'idle';
        this.activePlanIsExpulsion = false;
        this.timer = this.protectiveBossMode
          ? computeMardukDefenseIdleSec(progressOrHpRatio)
          : MESO_FINAL_BOSS_CONFIG.reorganization.idleMaxSec;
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
        this.duration = this.activePlanIsExpulsion
          ? 0.55
          : MESO_FINAL_BOSS_CONFIG.reorganization.transitionDurationSec;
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
      const finishedExpulsion = this.activePlanIsExpulsion;
      this.plans = [];
      this.activePlanIsExpulsion = false;
      this.fsmState = 'idle';

      // If the ball already dropped below Row 0 during expulsion glide, snap the shield shut right away!
      if (
        finishedExpulsion &&
        this.protectiveBossMode &&
        this.awaitingBallDescentReclose &&
        this.areAllBallsBelowFirstDefenseRow(balls)
      ) {
        if (this.triggerInstantShieldReclose(bricks, bossCenterX, balls)) {
          return 'transition_started';
        }
      }

      this.duration = this.protectiveBossMode
        ? computeMardukDefenseIdleSec(progressOrHpRatio)
        : computePhaseReorganizationIdleSec(progressOrHpRatio);
      this.timer = this.duration;
      return 'transition_completed';
    }

    return 'none';
  }
}
