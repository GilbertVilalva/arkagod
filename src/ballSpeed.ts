/**
 * Canonical per-Pantheon Ball Speed Progression (`WORLD_H = 800`):
 * - Starts at an approachable, lively speed (`325 px/s`) so players easily acclimate without monotony.
 * - Increments progressively from Phase 1 (`325 px/s`) to Phase 100 (`435 px/s`) WITHIN each Pantheon.
 * - Resets identically for EVERY Pantheon (NEVER accumulates from one Pantheon to the next!).
 * - All Sub-Bosses and Final Bosses use the exact initial speed (`325 px/s`) so fights focus on boss mechanics.
 */
export const BALL_SPEED_CONFIG = {
  /** Ideal initial speed on Phase 1 AND on every Sub-Boss / Final Boss (px/s on 450x800 arena) */
  initialSpeedPxPerSec: 325,
  /** Gentle acclimation speed reached at Phase 10 */
  phase10SpeedPxPerSec: 343,
  /** Peak regular-phase speed reached at Phase 100 of each Pantheon */
  phase100SpeedPxPerSec: 435,
  /** Sub-bosses and Final Bosses always start at the exact initial speed */
  bossBaseSpeedPxPerSec: 325,
} as const;

export function getPantheonPhaseBallSpeed(phaseNumber: number, totalPhases = 100): number {
  const safeTotal = Math.max(20, Math.round(totalPhases));
  const p = Math.max(1, Math.min(safeTotal, Math.round(phaseNumber)));
  if (p <= 10) {
    const t = (p - 1) / 9;
    return Math.round(
      BALL_SPEED_CONFIG.initialSpeedPxPerSec +
        (BALL_SPEED_CONFIG.phase10SpeedPxPerSec - BALL_SPEED_CONFIG.initialSpeedPxPerSec) * t
    );
  }
  const t = (p - 10) / Math.max(1, safeTotal - 10);
  return Math.round(
    BALL_SPEED_CONFIG.phase10SpeedPxPerSec +
      (BALL_SPEED_CONFIG.phase100SpeedPxPerSec - BALL_SPEED_CONFIG.phase10SpeedPxPerSec) * t
  );
}

export function getPantheonBossBallSpeed(): number {
  return BALL_SPEED_CONFIG.bossBaseSpeedPxPerSec;
}
