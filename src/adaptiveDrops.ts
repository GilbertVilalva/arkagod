import { POWERUP_META, type PowerUpType } from './types';

export interface AdaptiveDropInput {
  baseDropChance: number;
  baseMaxDrops: number;
  stageElapsedSec: number;
  secSinceLastPositiveDrop: number;
  bricksSinceLastDrop: number;
  isAbyss?: boolean;
}

export interface AdaptiveDropParams {
  /** Final probability [0..0.62] that breaking a brick drops a power-up */
  effectiveDropChance: number;
  /** Dynamic positive drop cap that scales smoothly with stage duration */
  effectiveMaxPositiveDrops: number;
  /** Cooldown between power-up spawns (tightens smoothly over time) */
  dropCooldownSec: number;
  /** Probability [0.76..1.0] that a spawned drop is positive (vs negative curse) */
  positiveShare: number;
  /** Extra chance contributed by elapsed stage time */
  timeBonusChance: number;
  /** Extra chance contributed by dry-spell pity */
  pityBonusChance: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Invisible Momentum & Anti-Frustration Drop Curve:
 * - Starts balanced & skill-driven (`0–20s`): ~14–16% base chance, 76% positive / 24% negative.
 * - As active play time rises (`20s -> 140s+`):
 *   - Smoothly boosts drop probability (up to +26% time bonus, hard-capped at 62% so it never spams).
 *   - Gradually favors positive power-ups (76% -> 94%, and 100% if >=22s without a positive drop).
 *   - Expands the positive drop budget (+1 every 18s, up to 18) so longer armored stages never run dry.
 * - Keeps wins feeling 100% earned by player skill while eliminating frustrating power-up droughts!
 */
export function computeAdaptiveDropParams(input: AdaptiveDropInput): AdaptiveDropParams {
  const elapsed = Math.max(0, input.stageElapsedSec);
  const sincePos = Math.max(0, input.secSinceLastPositiveDrop);
  const bricksDry = Math.max(0, input.bricksSinceLastDrop);

  // Smooth elapsed-time momentum curve (begins gently after 20s, reaches full strength by 140s)
  const timeT = clamp01((elapsed - 20) / 120);
  const timeBonusChance = Number((0.26 * Math.pow(timeT, 0.85)).toFixed(4));

  // Anti-drought pity combining time without a positive drop + consecutive bricks without a drop
  const timePity = clamp01((sincePos - 15) / 25) * 0.16;
  const brickPity = bricksDry > 6 ? (bricksDry - 6) * 0.025 : 0;
  const pityBonusChance = Number(Math.min(0.28, timePity + brickPity).toFixed(4));

  const effectiveDropChance = Number(
    Math.min(0.62, Math.max(0.05, input.baseDropChance + timeBonusChance + pityBonusChance)).toFixed(
      4
    )
  );

  // Cooldown eases smoothly from 2.6s -> 1.55s as the match stretches out
  const dropCooldownSec = Number((2.6 - timeT * 1.05).toFixed(2));

  // Positive share climbs from 76% -> 94% over time; guarantees positive after 22s dry spell!
  const positiveShare =
    sincePos >= 22 ? 1.0 : Number((0.76 + timeT * 0.18).toFixed(4));

  const effectiveMaxPositiveDrops = input.isAbyss
    ? Math.max(999, input.baseMaxDrops)
    : Math.min(18, Math.max(input.baseMaxDrops, input.baseMaxDrops + Math.floor(elapsed / 18)));

  return {
    effectiveDropChance,
    effectiveMaxPositiveDrops,
    dropCooldownSec,
    positiveShare,
    timeBonusChance,
    pityBonusChance,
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
