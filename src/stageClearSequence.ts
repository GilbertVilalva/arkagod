import type { BossKind, LootDrop } from './types';

export const ORB_CLEAR_DRACHMAS_EACH = 10;

export type StageEndingKind = 'last_block' | 'sub_boss' | 'final_boss';
export type StageClearState = 'IDLE' | 'STAGE_ENDING' | 'COMPLETED';

export interface StageEndingTimingConfig {
  /** Total ending window duration in seconds before modal/transition */
  totalDelaySec: number;
  /** Crisp tactile hit-stop freeze right on the fatal blow (seconds) */
  hitStopSec: number;
  /** Duration of boss collapse / final storm dissipation visual phase (seconds) */
  collapseDurationSec: number;
  /** Timed discharge burst offsets (seconds after hit-stop) for final boss storm dissipation */
  dischargePulseTimesSec: number[];
}

export interface StageClearConfig {
  last_block: StageEndingTimingConfig;
  sub_boss: StageEndingTimingConfig;
  final_boss: StageEndingTimingConfig;
}

/**
 * Configurable ending-window timings eliminating abrupt stage cuts:
 * - last_block: 1.40s total (1.2s–1.6s) + 0.075s hit-stop (0.06s–0.09s)
 * - sub_boss:   2.35s total (2.0s–2.6s) + 0.085s hit-stop + collapse & arena drain
 * - final_boss: 3.40s total (3.0s–3.8s) + 0.090s hit-stop + storm discharge & dissipation
 */
export const DEFAULT_STAGE_CLEAR_CONFIG: StageClearConfig = {
  last_block: {
    totalDelaySec: 1.4,
    hitStopSec: 0.075,
    collapseDurationSec: 0.65,
    dischargePulseTimesSec: [],
  },
  sub_boss: {
    totalDelaySec: 2.35,
    hitStopSec: 0.085,
    collapseDurationSec: 1.45,
    dischargePulseTimesSec: [0.45, 0.95],
  },
  final_boss: {
    totalDelaySec: 3.4,
    hitStopSec: 0.09,
    collapseDurationSec: 2.25,
    dischargePulseTimesSec: [0.32, 0.85, 1.45, 2.0],
  },
};

export interface StageEndingVisualAnchor {
  x: number;
  y: number;
  name: string;
  accentColor: string;
  bossKind?: BossKind;
}

export interface StageClearStepResult {
  state: StageClearState;
  inHitStop: boolean;
  /** True on the exact single frame when STAGE_ENDING finishes and transitions to COMPLETED */
  completedNow: boolean;
  /** True when a scripted collapse / Zeus final discharge burst fires during the outro */
  dischargePulseNow: boolean;
  /** Normalized 0..1 progress across the whole ending window */
  progress: number;
  /** Normalized 0..1 progress of the boss collapse / final discharge phase */
  collapseProgress: number;
}

/**
 * Deterministic, idempotent `StageClearSequence` State Machine (`IDLE -> STAGE_ENDING -> COMPLETED`):
 * - Immediately locks out duplicate fatal-blow resolution, lethal ball loss, respawn, and power scheduling
 * - Runs a crisp tactile hit-stop followed by configurable outro delay per encounter kind
 * - Emits visual progress & storm discharge pulses for sub-boss collapse and Zeus's finale
 */
export class StageClearSequence {
  private readonly config: StageClearConfig;
  private state: StageClearState = 'IDLE';
  private kind: StageEndingKind | null = null;
  private totalDurationSec = 0;
  private elapsedSec = 0;
  private hitStopRemainingSec = 0;
  private collapseDurationSec = 0;
  private dischargeTimes: number[] = [];
  private nextDischargeIndex = 0;
  private anchor: StageEndingVisualAnchor | null = null;

  constructor(config: Partial<StageClearConfig> = {}) {
    this.config = {
      last_block: config.last_block ?? DEFAULT_STAGE_CLEAR_CONFIG.last_block,
      sub_boss: config.sub_boss ?? DEFAULT_STAGE_CLEAR_CONFIG.sub_boss,
      final_boss: config.final_boss ?? DEFAULT_STAGE_CLEAR_CONFIG.final_boss,
    };
  }

  public reset(): void {
    this.state = 'IDLE';
    this.kind = null;
    this.totalDurationSec = 0;
    this.elapsedSec = 0;
    this.hitStopRemainingSec = 0;
    this.collapseDurationSec = 0;
    this.dischargeTimes = [];
    this.nextDischargeIndex = 0;
    this.anchor = null;
  }

  public getState(): StageClearState {
    return this.state;
  }

  public getKind(): StageEndingKind | null {
    return this.kind;
  }

  public getAnchor(): StageEndingVisualAnchor | null {
    return this.anchor;
  }

  public getTotalDurationSec(): number {
    return this.totalDurationSec;
  }

  public getElapsedSec(): number {
    return this.elapsedSec;
  }

  public getRemainingSec(): number {
    if (this.state !== 'STAGE_ENDING') return 0;
    return Math.max(0, this.totalDurationSec - this.elapsedSec + this.hitStopRemainingSec);
  }

  public getProgress(): number {
    if (this.state === 'IDLE') return 0;
    if (this.state === 'COMPLETED') return 1;
    if (this.totalDurationSec <= 0) return 1;
    return Math.max(0, Math.min(1, this.elapsedSec / this.totalDurationSec));
  }

  public getCollapseProgress(): number {
    if (this.state === 'IDLE') return 0;
    if (this.state === 'COMPLETED') return 1;
    if (this.collapseDurationSec <= 0) return 1;
    return Math.max(0, Math.min(1, this.elapsedSec / this.collapseDurationSec));
  }

  public isActive(): boolean {
    return this.state === 'STAGE_ENDING';
  }

  /** True once fatal blow has been locked (both during STAGE_ENDING and COMPLETED) */
  public isEndingOrCompleted(): boolean {
    return this.state !== 'IDLE';
  }

  /** Guard: blocks life loss / respawn / game over after fatal blow */
  public blocksLifeLoss(): boolean {
    return this.state !== 'IDLE';
  }

  /** Guard: stops superpower scheduler & hazard spawning after fatal blow */
  public blocksPowerScheduler(): boolean {
    return this.state !== 'IDLE';
  }

  /** Guard: blocks pausing, paddle powers, or duplicate resolution during STAGE_ENDING */
  public blocksCombatInput(): boolean {
    return this.state !== 'IDLE';
  }

  /**
   * Transitions `IDLE -> STAGE_ENDING` exactly ONCE on fatal blow.
   * Any duplicate call (e.g. second ball or projectile hitting in the same frame) is rejected cleanly.
   */
  public trigger(kind: StageEndingKind, anchor: StageEndingVisualAnchor | null = null): boolean {
    if (this.state !== 'IDLE') {
      return false;
    }
    const timing = this.config[kind];
    this.state = 'STAGE_ENDING';
    this.kind = kind;
    this.totalDurationSec = timing.totalDelaySec;
    this.elapsedSec = 0;
    this.hitStopRemainingSec = timing.hitStopSec;
    this.collapseDurationSec = timing.collapseDurationSec;
    this.dischargeTimes = [...timing.dischargePulseTimesSec];
    this.nextDischargeIndex = 0;
    this.anchor = anchor;
    return true;
  }

  /**
   * Advances hit-stop and ending delay timer.
   * Returns `completedNow: true` strictly once when transitioning `STAGE_ENDING -> COMPLETED`.
   */
  public step(dt: number): StageClearStepResult {
    if (this.state !== 'STAGE_ENDING') {
      return {
        state: this.state,
        inHitStop: false,
        completedNow: false,
        dischargePulseNow: false,
        progress: this.getProgress(),
        collapseProgress: this.getCollapseProgress(),
      };
    }

    const safeDt = Math.max(0, dt);

    // 1. Crisp fatal-blow hit-stop window (0.06s–0.09s)
    if (this.hitStopRemainingSec > 0) {
      this.hitStopRemainingSec = Math.max(0, this.hitStopRemainingSec - safeDt);
      return {
        state: this.state,
        inHitStop: true,
        completedNow: false,
        dischargePulseNow: false,
        progress: 0,
        collapseProgress: 0,
      };
    }

    // 2. Advance smooth outro delay
    this.elapsedSec += safeDt;

    let dischargePulseNow = false;
    while (
      this.nextDischargeIndex < this.dischargeTimes.length &&
      this.elapsedSec >= this.dischargeTimes[this.nextDischargeIndex]
    ) {
      dischargePulseNow = true;
      this.nextDischargeIndex += 1;
    }

    if (this.elapsedSec >= this.totalDurationSec) {
      this.elapsedSec = this.totalDurationSec;
      this.state = 'COMPLETED';
      return {
        state: 'COMPLETED',
        inHitStop: false,
        completedNow: true,
        dischargePulseNow,
        progress: 1,
        collapseProgress: 1,
      };
    }

    return {
      state: 'STAGE_ENDING',
      inHitStop: false,
      completedNow: false,
      dischargePulseNow,
      progress: this.getProgress(),
      collapseProgress: this.getCollapseProgress(),
    };
  }
}

/**
 * Transforms every surviving Orb at stage/boss clear into `ORB_CLEAR_DRACHMAS_EACH` (10)
 * gleaming golden Dracmas that pop outward gently and fall naturally under gravity
 * (NO automatic magnetic vacuuming to the paddle!).
 */
export function buildOrbDrachmaTransformDrops(
  orbs: Array<{ x: number; y: number }>,
  allocateId: () => number,
  drachmasPerOrb = ORB_CLEAR_DRACHMAS_EACH
): LootDrop[] {
  const drops: LootDrop[] = [];
  for (let oIdx = 0; oIdx < orbs.length; oIdx++) {
    const orb = orbs[oIdx];
    const baseAngle = oIdx * 0.45;
    for (let k = 0; k < drachmasPerOrb; k++) {
      const ang = baseAngle + (Math.PI * 2 * k) / drachmasPerOrb;
      const spd = 62 + (k % 3) * 20;
      drops.push({
        id: allocateId(),
        kind: 'drachma',
        amount: 1,
        x: orb.x,
        y: orb.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.6 - 58,
        color: '#f5c749',
        spin: (k * Math.PI) / 5,
        radius: 7.5,
      });
    }
  }
  return drops;
}
