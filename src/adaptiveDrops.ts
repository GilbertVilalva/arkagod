import { POWERUP_META, type PowerUpType } from './types';

export const ENDGAME_TENSION_MIN_RATIO = 0.75;
export const ENDGAME_TENSION_MAX_RATIO = 0.9;

/**
 * Per-attempt luck profile rolled once whenever a stage starts or restarts.
 * Breaks metronomic predictability so every run feels alive and slightly different!
 */
export interface AttemptDropProfile {
  /** Per-attempt luck offset in [-0.08, +0.06] */
  attemptLuckBias: number;
  /** Per-attempt drop chance cap in [0.38, 0.46] for regular stages */
  regularChanceCap: number;
  /** Per-attempt positive-pity threshold in [22, 36] seconds */
  pityWindowSec: number;
  /** Probability [0.84, 0.94] that a drop triggered after `pityWindowSec` is positive (keeps subtle tension!) */
  pityPositiveBoost: number;
  /** Starting cooldown between drops in [1.8, 3.2] seconds */
  initialCooldownSec: number;
  /** Late-stage minimum cooldown between drops in [1.4, 2.2] seconds */
  minCooldownSec: number;
  /** Opening positive vs negative share in [0.60, 0.72] */
  initialPositiveShare: number;
  /** Late-stage positive vs negative cap in [0.82, 0.86] */
  maxPositiveShare: number;
}

export interface AdaptiveDropInput {
  baseDropChance: number;
  baseMaxDrops: number;
  stageElapsedSec: number;
  secSinceLastPositiveDrop: number;
  bricksSinceLastDrop: number;
  /** Fraction of initial destructible bricks already destroyed (0.0 -> 1.0) */
  destructionRatio?: number;
  attemptProfile?: AttemptDropProfile;
  isBossStage?: boolean;
  isAbyss?: boolean;
}

export interface AdaptiveDropParams {
  /** Final probability that breaking a brick drops a power-up (braked in 75%..90% endgame tension!) */
  effectiveDropChance: number;
  /** Dynamic positive drop cap that scales gently with stage duration and contracts in 75%..90% */
  effectiveMaxPositiveDrops: number;
  /** Variable cooldown between power-up spawns (non-metronomic) */
  dropCooldownSec: number;
  /** Probability that a spawned drop is positive (curbed in 75%..90% tension window) */
  positiveShare: number;
  /** Extra chance contributed by elapsed stage time */
  timeBonusChance: number;
  /** Extra chance contributed by dry-spell pity (contained in 75%..90%) */
  pityBonusChance: number;
  /** True while stage progress sits in the high-tension 75%..90% endgame brake window */
  inEndgameTensionWindow: boolean;
  /** True when spawned drops should use lateral/diagonal greed-dilemma vectors */
  greedTrajectoryBias: boolean;
}

export interface GreedDropVector {
  vx: number;
  vy: number;
  isGreedDrop: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

/**
 * Generates a fresh per-attempt luck profile (`attemptLuckBias` in `[-0.08, +0.06]`)
 * so consecutive retries of the same stage never feel identically scripted or overly safe.
 */
export function createAttemptDropProfile(rng: () => number = Math.random): AttemptDropProfile {
  const luckBias = Number((-0.08 + rng() * 0.14).toFixed(4)); // [-0.08, +0.06]
  const luckNorm = clamp01((luckBias + 0.08) / 0.14); // 0.0 (unlucky run) -> 1.0 (lucky run)

  // Cap stays strictly within [0.38, 0.46] for regular stages (down from 0.62!)
  const regularChanceCap = Number(clamp(0.38 + luckNorm * 0.08, 0.38, 0.46).toFixed(3));

  // Variable pity window in [22s, 36s] (luckier runs recover slightly sooner, tougher runs test nerves longer)
  const pityWindowSec = Number(
    clamp(36 - luckNorm * 11 + (rng() - 0.5) * 4, 22, 36).toFixed(1)
  );
  const pityPositiveBoost = Number(clamp(0.84 + luckNorm * 0.08, 0.84, 0.92).toFixed(3));

  // Non-metronomic cooldown ranges: initial [1.8s..3.2s] -> late [1.4s..2.2s]
  const initialCooldownSec = Number(
    clamp(3.0 - luckNorm * 0.9 + (rng() - 0.5) * 0.45, 1.8, 3.2).toFixed(2)
  );
  const minCooldownSec = Number(
    clamp(
      Math.min(initialCooldownSec - 0.25, 2.05 - luckNorm * 0.5 + (rng() - 0.5) * 0.25),
      1.4,
      2.2
    ).toFixed(2)
  );

  // Opening positive share [0.60..0.72] -> late ceiling [0.82..0.86]
  const initialPositiveShare = Number(
    clamp(0.6 + luckNorm * 0.1 + (rng() - 0.5) * 0.03, 0.6, 0.72).toFixed(3)
  );
  const maxPositiveShare = Number(
    clamp(0.82 + luckNorm * 0.04, 0.82, 0.86).toFixed(3)
  );

  return {
    attemptLuckBias: luckBias,
    regularChanceCap,
    pityWindowSec,
    pityPositiveBoost,
    initialCooldownSec,
    minCooldownSec,
    initialPositiveShare,
    maxPositiveShare,
  };
}

const DEFAULT_NEUTRAL_PROFILE: AttemptDropProfile = {
  attemptLuckBias: 0,
  regularChanceCap: 0.42,
  pityWindowSec: 28.0,
  pityPositiveBoost: 0.88,
  initialCooldownSec: 2.5,
  minCooldownSec: 1.75,
  initialPositiveShare: 0.66,
  maxPositiveShare: 0.84,
};

/**
 * Unpredictable, Tense-Yet-Fair Drop Curve with Endgame Tension Brake (75%–90%):
 * - Incorporates per-attempt luck variance (`attemptLuckBias` in `[-0.08, +0.06]`).
 * - Caps regular-stage drop chance at `38%–46%`.
 * - Between `75%` and `90%` brick destruction (`0.75 <= destructionRatio <= 0.90`):
 *   - Applies a positive drop brake (`0.48x` drop chance, tighter positive budget, contained pity <= `0.04`,
 *     no automatic pity positive-share override, `-14%` positive share) to preserve late-stage tension!
 *   - Enables `greedTrajectoryBias` so spawned drops drift diagonally toward risky lateral flanks!
 */
export function computeAdaptiveDropParams(input: AdaptiveDropInput): AdaptiveDropParams {
  const profile = input.attemptProfile ?? DEFAULT_NEUTRAL_PROFILE;
  const elapsed = Math.max(0, input.stageElapsedSec);
  const sincePos = Math.max(0, input.secSinceLastPositiveDrop);
  const bricksDry = Math.max(0, input.bricksSinceLastDrop);
  const destructionRatio =
    typeof input.destructionRatio === 'number' && Number.isFinite(input.destructionRatio)
      ? clamp01(input.destructionRatio)
      : 0;

  const inEndgameTensionWindow =
    !input.isAbyss &&
    destructionRatio >= ENDGAME_TENSION_MIN_RATIO &&
    destructionRatio <= ENDGAME_TENSION_MAX_RATIO;

  // Smooth elapsed-time curve starting after ~24s, plateauing around 150s
  const timeT = clamp01((elapsed - 24) / 126);
  const timeBonusChance = Number((0.17 * Math.pow(timeT, 0.9)).toFixed(4));

  // Variable dry-spell pity scaled to this attempt's pity window (`22s..36s`), strictly contained in 75%..90%!
  const pityStartSec = Math.max(12, profile.pityWindowSec * 0.62);
  const timePity =
    clamp01((sincePos - pityStartSec) / Math.max(8, profile.pityWindowSec - pityStartSec)) * 0.13;
  const brickPity = bricksDry > 7 ? (bricksDry - 7) * 0.02 : 0;
  const rawPity = Math.min(0.2, timePity + brickPity);
  const pityBonusChance = Number(
    (inEndgameTensionWindow ? Math.min(0.04, rawPity * 0.25) : rawPity).toFixed(4)
  );

  // Boss stages keep a slightly higher ceiling (~52%) than regular stages (38%..46%)
  const stageCap = input.isBossStage
    ? clamp(profile.regularChanceCap + 0.08, 0.46, 0.54)
    : profile.regularChanceCap;

  let rawChance =
    input.baseDropChance + profile.attemptLuckBias * 0.45 + timeBonusChance + pityBonusChance;
  if (inEndgameTensionWindow) {
    // Endgame 75%-90% brake: significantly cuts power-up rain during the decisive climax!
    rawChance *= 0.48;
  }
  const effectiveDropChance = Number(clamp(rawChance, 0.03, stageCap).toFixed(4));

  // Non-metronomic cooldown easing smoothly between initial [1.8..3.2s] and min [1.4..2.2s]
  let dropCooldownSec = clamp(
    profile.initialCooldownSec -
      timeT * (profile.initialCooldownSec - profile.minCooldownSec),
    profile.minCooldownSec,
    profile.initialCooldownSec
  );
  if (inEndgameTensionWindow) {
    dropCooldownSec = Math.min(3.8, dropCooldownSec * 1.28);
  }
  dropCooldownSec = Number(dropCooldownSec.toFixed(2));

  // Positive share climbs from [0.60..0.72] -> [0.82..0.86]; curbed inside 75%..90% tension window!
  let positiveShare =
    profile.initialPositiveShare +
    timeT * (profile.maxPositiveShare - profile.initialPositiveShare);
  if (!inEndgameTensionWindow && sincePos >= profile.pityWindowSec) {
    positiveShare = Math.max(positiveShare, profile.pityPositiveBoost);
  }
  if (inEndgameTensionWindow) {
    positiveShare = clamp(positiveShare - 0.14, 0.5, 0.72);
  } else {
    positiveShare = clamp(positiveShare, 0.6, 0.92);
  }
  positiveShare = Number(positiveShare.toFixed(4));

  // Dynamic positive drop budget scales modestly with elapsed play, but is trimmed in 75%..90%!
  let effectiveMaxPositiveDrops = input.isAbyss
    ? Math.max(999, input.baseMaxDrops)
    : Math.min(14, Math.max(input.baseMaxDrops, input.baseMaxDrops + Math.floor(elapsed / 24)));
  if (inEndgameTensionWindow) {
    effectiveMaxPositiveDrops = Math.max(2, Math.min(effectiveMaxPositiveDrops, input.baseMaxDrops - 1));
  }

  return {
    effectiveDropChance,
    effectiveMaxPositiveDrops,
    dropCooldownSec,
    positiveShare,
    timeBonusChance,
    pityBonusChance,
    inEndgameTensionWindow,
    greedTrajectoryBias: inEndgameTensionWindow,
  };
}

/**
 * Computes the falling trajectory for a spawned PowerUpItem:
 * - Outside tension/risk windows: standard predictable vertical descent (`vx = 0, vy = 155`).
 * - Inside `75%–90%` endgame tension (or risky flank spawns with multiball/fast-ball):
 *   launches diagonally away from the paddle's current position toward the outer arena flanks
 *   with brisker descent (`vy = 185..218`, `|vx| = 58..96`), creating a real greed dilemma
 *   (chase the risky edge drop vs. stay disciplined and save the main ball!).
 */
export function computeGreedDropVector(
  spawnX: number,
  paddleX: number,
  arenaWidth: number,
  inTensionWindow: boolean,
  highSpeedOrMultiBall: boolean,
  rng: () => number = Math.random
): GreedDropVector {
  const triggerGreed = inTensionWindow || (highSpeedOrMultiBall && rng() < 0.45);
  if (!triggerGreed) {
    return { vx: 0, vy: 155, isGreedDrop: false };
  }

  // Steer away from current paddle X toward the farther lateral edge!
  const mid = arenaWidth * 0.5;
  let dir: -1 | 1;
  if (Math.abs(paddleX - mid) >= 24) {
    dir = paddleX >= mid ? -1 : 1;
  } else {
    dir = spawnX >= mid ? 1 : -1;
  }

  const speedX = 58 + rng() * 38; // 58..96 px/s lateral drift
  const speedY = 185 + rng() * 33; // 185..218 px/s brisk fall

  return {
    vx: Number((dir * speedX).toFixed(1)),
    vy: Number(speedY.toFixed(1)),
    isGreedDrop: true,
  };
}

export function isPositivePowerUp(type: PowerUpType): boolean {
  return !POWERUP_META[type]?.isCurse;
}

/**
 * Selects a power-up type from weighted positive & negative pools using `positiveShare`.
 */
export function rollAdaptivePowerUpType(
  weights: ReadonlyArray<{ type: PowerUpType; weight: number }>,
  positiveShare: number,
  rng: () => number = Math.random
): PowerUpType {
  const positives = weights.filter((w) => isPositivePowerUp(w.type) && w.weight > 0);
  const negatives = weights.filter((w) => !isPositivePowerUp(w.type) && w.weight > 0);

  const pickPositive = negatives.length === 0 || rng() < clamp01(positiveShare);
  const pool = pickPositive ? positives : negatives;
  if (pool.length === 0) return 'multiball';

  const total = pool.reduce((sum, item) => sum + item.weight, 0);
  let roll = rng() * total;
  for (const item of pool) {
    roll -= item.weight;
    if (roll <= 0) return item.type;
  }
  return pool[pool.length - 1].type;
}
