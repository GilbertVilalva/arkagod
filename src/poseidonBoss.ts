import poseidonConfigJson from './data/poseidonSubBoss.json';
import type {
  PersistentPoolTideState,
  PoseidonBossState,
  PoseidonLayoutZones,
  PoseidonStateName,
} from './types';

export interface PoseidonLayoutValidationResult {
  valid: boolean;
  poseidonBottom: number;
  blocksTop: number;
  blocksBottom: number;
  baseWaterY: number;
  maxWaterY: number;
  bossMaxWaterY: number;
  subsequentMaxWaterY: number;
  minPaddleTopY: number;
  requiredMinGap: number;
  actualGap: number;
  adjustedStartY: number;
  maxRowsAllowed: number;
  reason?: string;
}

export const POSEIDON_SUB_BOSS_CONFIG = poseidonConfigJson;

/**
 * Critically damped spring (`smoothDamp`, Game Programming Gems 4) for butter-smooth water
 * elevation & surface wave modulation — eliminates abrupt linear kinks and visual snapping!
 */
export function smoothDampValue(
  current: number,
  target: number,
  currentVelocity: number,
  smoothTime: number,
  maxSpeed: number,
  dt: number
): { value: number; velocity: number } {
  if (dt <= 0) {
    return { value: current, velocity: currentVelocity };
  }
  const clampedSmoothTime = Math.max(0.05, smoothTime);
  const omega = 2 / clampedSmoothTime;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);

  let change = current - target;
  const originalTarget = target;
  const maxChange = maxSpeed * clampedSmoothTime;
  change = Math.max(-maxChange, Math.min(maxChange, change));
  const clampedTarget = current - change;

  const temp = (currentVelocity + omega * change) * dt;
  let newVelocity = (currentVelocity - omega * temp) * exp;
  let output = clampedTarget + (change + temp) * exp;

  // Prevent overshoot past target
  if ((originalTarget - current > 0) === (output > originalTarget)) {
    output = originalTarget;
    newVelocity = 0;
  }

  return { value: output, velocity: newVelocity };
}

export function computePoseidonLayoutZones(arenaHeight: number): PoseidonLayoutZones {
  const z = poseidonConfigJson.layoutZones;
  return {
    poseidonTop: Math.round(arenaHeight * z.poseidonZone.topRatio),
    poseidonBottom: Math.round(arenaHeight * z.poseidonZone.bottomRatio),
    gapTop: Math.round(arenaHeight * z.gapZone.topRatio),
    gapBottom: Math.round(arenaHeight * z.gapZone.bottomRatio),
    blocksTop: Math.round(arenaHeight * z.blocksZone.topRatio),
    blocksBottom: Math.round(arenaHeight * z.blocksZone.bottomRatio),
    paddleTop: Math.round(arenaHeight * z.paddleZone.topRatio),
    paddleBottom: Math.round(arenaHeight * z.paddleZone.bottomRatio),
    minGap: Math.round(arenaHeight * z.minGapRatio),
  };
}

/**
 * Computes the safe ocean elevation range scaled to `arenaHeight`:
 * - `baseWaterY`: resting low-tide floor below the Aegis (largest screen-Y -> water eliminated!)
 * - `maxWaterY`: highest allowed water ceiling (smallest screen-Y, clamped safely below `blocksZone`)
 * - `minSafePaddleY`: highest allowed Aegis top-Y so the paddle NEVER invades `blocksZone`
 */
export function computeSafeWaterBounds(
  arenaHeight: number,
  basePaddleY: number,
  paddleHeight: number,
  mode: 'boss' | 'subsequent' = 'boss',
  lowestBlockBottom?: number
): { baseWaterY: number; maxWaterY: number; minSafePaddleY: number } {
  const zones = computePoseidonLayoutZones(arenaHeight);
  const wCfg = poseidonConfigJson.waterLevelConfig;

  const baseWaterY = Math.min(
    arenaHeight - 8,
    Math.max(basePaddleY + paddleHeight + 34, Math.round(arenaHeight * wCfg.baseWaterYRatio))
  );

  const effectiveBlocksBottom = Math.max(zones.blocksBottom, lowestBlockBottom ?? zones.blocksBottom);
  const minSafePaddleY = effectiveBlocksBottom + wCfg.minClearanceBelowBlocks;

  const desiredCeilingY =
    mode === 'boss'
      ? Math.round(arenaHeight * wCfg.bossMaxWaterYRatio)
      : Math.round(arenaHeight * wCfg.subsequentMaxWaterYRatio);

  const coupling = Math.max(0.1, wCfg.shieldCouplingRatio);
  const maxRiseForPaddle = Math.max(0, (basePaddleY - minSafePaddleY) / coupling);
  const ceilingFromPaddleClamp = Math.ceil(baseWaterY - maxRiseForPaddle);
  const minWaterBelowPaddle = minSafePaddleY + paddleHeight + 10;

  const maxWaterY = Math.min(
    baseWaterY,
    Math.max(desiredCeilingY, ceilingFromPaddleClamp, minWaterBelowPaddle)
  );

  return { baseWaterY, maxWaterY, minSafePaddleY };
}

/**
 * Proportional Aegis/Paddle Coupling Formula:
 * The sea sits naturally below the Aegis. As the sea is established at `currentWaterY < baseWaterY`,
 * the Aegis rises proportionally by `(baseWaterY - currentWaterY) * shieldCouplingRatio`,
 * clamped safely below `blocksZone`. When water is eliminated (`currentWaterY === baseWaterY`),
 * the Aegis rests smoothly back at `basePaddleY`!
 */
export function computeCoupledPaddleY(
  basePaddleY: number,
  currentWaterY: number,
  baseWaterY: number,
  maxWaterY: number,
  shieldCouplingRatio: number,
  minSafePaddleY: number
): number {
  const clampedWater = Math.max(maxWaterY, Math.min(baseWaterY, currentWaterY));
  const seaRise = Math.max(0, baseWaterY - clampedWater);
  const rawPaddleY = basePaddleY - seaRise * shieldCouplingRatio;
  return Math.max(minSafePaddleY, Math.min(basePaddleY, rawPaddleY));
}

/**
 * Computes the reduced target water level when a valid hit lands on a brick, sub-boss, or boss,
 * clamping strictly to `baseWaterY` (where the water layer is completely eliminated!).
 */
export function computeTideRecedeTarget(
  currentWaterY: number,
  existingTargetY: number | null,
  recedeDelta: number,
  baseWaterY: number
): number {
  const anchor = existingTargetY !== null ? existingTargetY : currentWaterY;
  return Math.min(baseWaterY, anchor + Math.max(0, recedeDelta));
}

/**
 * Life-loss / respawn / 30s-rewarded-ad persistence hook:
 * Preserves exact `currentWaterY` when `resetOnLifeLost === false`.
 */
export function preserveTideOnLifeLost(
  currentWaterY: number,
  baseWaterY: number,
  maxWaterY: number,
  resetOnLifeLost = poseidonConfigJson.waterLevelConfig.resetOnLifeLost
): number {
  if (resetOnLifeLost) {
    return baseWaterY;
  }
  return Math.max(maxWaterY, Math.min(baseWaterY, currentWaterY));
}

/**
 * Initializes the fixed-level water controller for subsequent phases.
 * ZERO continuous rise: when triggered, water establishes a fixed height and holds steady
 * until reduced & completely eliminated by valid hits on bricks, sub-bosses, or bosses!
 */
export function createInitialPersistentPoolTideState(
  arenaHeight: number,
  basePaddleY: number,
  paddleHeight = 20,
  lowestBlockBottom?: number
): PersistentPoolTideState {
  const wCfg = poseidonConfigJson.waterLevelConfig;
  const { baseWaterY, maxWaterY, minSafePaddleY } = computeSafeWaterBounds(
    arenaHeight,
    basePaddleY,
    paddleHeight,
    'subsequent',
    lowestBlockBottom
  );

  return {
    baseWaterY,
    maxWaterY,
    minSafePaddleY,
    currentWaterY: baseWaterY,
    targetWaterY: baseWaterY,
    continuousRise: false,
    establishedRisePx: wCfg.subsequentEstablishedRisePx,
    subsequentStepRise: wCfg.subsequentEstablishedRisePx,
    brickHitReducePx: wCfg.brickHitReducePx,
    bossHitReducePx: wCfg.bossHitReducePx,
    blockBreakRecede: wCfg.brickHitReducePx,
    shieldCouplingRatio: wCfg.shieldCouplingRatio,
    resetOnLifeLost: wCfg.resetOnLifeLost,
    riseSmoothSpeed: wCfg.riseSmoothSpeed,
    recedeSmoothSpeed: wCfg.recedeSmoothSpeed,
    waterVelocityY: 0,
    smoothTimeRiseSec: wCfg.smoothTimeRiseSec,
    smoothTimeRecedeSec: wCfg.smoothTimeRecedeSec,
    waveAmplitude: 2.6,
    waveAmplitudeVel: 0,
    recedePulse: 0,
    surgePulse: 0,
    telegraphActive: false,
    telegraphProgress: 0,
  };
}

/**
 * Establishes the water at a FIXED level (`baseWaterY - establishedRisePx`, clamped to `maxWaterY`)
 * when Poseidon's water power triggers in a level — ZERO continuous rise!
 */
export function applySubsequentTideStep(tide: PersistentPoolTideState): number {
  const fixedLevelY = Math.max(tide.maxWaterY, tide.baseWaterY - tide.establishedRisePx);
  // Establish at the fixed height (or stay at current if already higher); never creeps continuously!
  tide.targetWaterY = Math.min(tide.targetWaterY, fixedLevelY);
  tide.surgePulse = 1.0;
  tide.telegraphActive = false;
  tide.telegraphProgress = 0;
  return tide.targetWaterY;
}

/**
 * Reduces & eliminates the established water level on every valid impact against
 * a brick (`target = 'brick'`), sub-boss, or final boss (`target = 'boss'`)!
 * Returns true if water was active and reduced.
 */
export function applyHitReductionToPersistentTide(
  tide: PersistentPoolTideState,
  target: 'brick' | 'boss' = 'brick'
): boolean {
  if (tide.targetWaterY >= tide.baseWaterY && tide.currentWaterY >= tide.baseWaterY) {
    return false;
  }
  const delta = target === 'boss' ? tide.bossHitReducePx : tide.brickHitReducePx;
  tide.targetWaterY = Math.min(tide.baseWaterY, tide.targetWaterY + delta);
  tide.recedePulse = target === 'boss' ? 1.0 : 0.75;
  return true;
}

/** Backward-compatible alias for brick impact water reduction */
export function applyBrickBreakRecedeToPersistentTide(tide: PersistentPoolTideState): boolean {
  return applyHitReductionToPersistentTide(tide, 'brick');
}

/**
 * Smoothly moves `currentWaterY` toward fixed `targetWaterY` using a critically damped spring
 * (`smoothDampValue`) — ZERO abrupt snapping, ZERO continuous passive rise!
 */
export function stepPersistentPoolTide(tide: PersistentPoolTideState, dt: number): void {
  if (tide.recedePulse > 0) {
    tide.recedePulse = Math.max(0, tide.recedePulse - dt * 2.1);
  }
  if (tide.surgePulse > 0) {
    tide.surgePulse = Math.max(0, tide.surgePulse - dt * 1.5);
  }

  const isRising = tide.targetWaterY < tide.currentWaterY;
  const smoothTime = isRising ? tide.smoothTimeRiseSec : tide.smoothTimeRecedeSec;
  const maxSpeed = isRising ? tide.riseSmoothSpeed : tide.recedeSmoothSpeed;

  const dampedY = smoothDampValue(
    tide.currentWaterY,
    tide.targetWaterY,
    tide.waterVelocityY,
    smoothTime,
    maxSpeed,
    dt
  );
  tide.currentWaterY = Math.max(tide.maxWaterY, Math.min(tide.baseWaterY, dampedY.value));
  tide.waterVelocityY = dampedY.velocity;

  if (Math.abs(tide.currentWaterY - tide.targetWaterY) < 0.08 && Math.abs(tide.waterVelocityY) < 0.6) {
    tide.currentWaterY = tide.targetWaterY;
    tide.waterVelocityY = 0;
  }

  // Smoothly modulate surface wave swell amplitude based on vertical water velocity & surge/recede impulses
  const speedRatio = Math.min(1, Math.abs(tide.waterVelocityY) / Math.max(1, maxSpeed));
  const targetWaveAmp = 2.4 + speedRatio * 2.1 + Math.max(tide.surgePulse, tide.recedePulse) * 1.4;
  const dampedWave = smoothDampValue(
    tide.waveAmplitude,
    targetWaveAmp,
    tide.waveAmplitudeVel,
    poseidonConfigJson.waterLevelConfig.waveSmoothTimeSec,
    18,
    dt
  );
  tide.waveAmplitude = dampedWave.value;
  tide.waveAmplitudeVel = dampedWave.velocity;
}

/**
 * Critically damped water step for Poseidon Sub-Boss (`established_tide`):
 * Smoothly eases `currentWaterY` toward `targetWaterY` and settles `waveAmplitude` with zero snapping!
 */
export function stepPoseidonBossWater(poseidon: PoseidonBossState, dt: number): boolean {
  const isRising = poseidon.targetWaterY < poseidon.currentWaterY;
  const smoothTime = isRising ? poseidon.smoothTimeRiseSec : poseidon.smoothTimeRecedeSec;
  const maxSpeed = isRising ? poseidon.riseSmoothSpeed : poseidon.recedeSmoothSpeed;

  const dampedY = smoothDampValue(
    poseidon.currentWaterY,
    poseidon.targetWaterY,
    poseidon.waterVelocityY,
    smoothTime,
    maxSpeed,
    dt
  );
  poseidon.currentWaterY = Math.max(
    poseidon.maxWaterY,
    Math.min(poseidon.baseWaterY, dampedY.value)
  );
  poseidon.waterVelocityY = dampedY.velocity;

  if (
    Math.abs(poseidon.currentWaterY - poseidon.targetWaterY) < 0.08 &&
    Math.abs(poseidon.waterVelocityY) < 0.6
  ) {
    poseidon.currentWaterY = poseidon.targetWaterY;
    poseidon.waterVelocityY = 0;
  }

  const speedRatio = Math.min(1, Math.abs(poseidon.waterVelocityY) / Math.max(1, maxSpeed));
  const targetWaveAmp = 2.5 + speedRatio * 2.2 + poseidon.recedePulse * 1.4;
  const dampedWave = smoothDampValue(
    poseidon.waveAmplitude,
    targetWaveAmp,
    poseidon.waveAmplitudeVel,
    poseidonConfigJson.waterLevelConfig.waveSmoothTimeSec,
    18,
    dt
  );
  poseidon.waveAmplitude = dampedWave.value;
  poseidon.waveAmplitudeVel = dampedWave.velocity;

  return (
    poseidon.targetWaterY >= poseidon.baseWaterY &&
    poseidon.currentWaterY >= poseidon.baseWaterY - 0.35 &&
    Math.abs(poseidon.waterVelocityY) < 1.0
  );
}

/**
 * Reduces Poseidon's established fixed water level on a valid brick or boss hit until eliminated!
 */
export function reducePoseidonWaterByHit(
  poseidon: PoseidonBossState,
  target: 'brick' | 'boss'
): boolean {
  if (poseidon.fsmState === 'defeated') return false;
  if (poseidon.targetWaterY >= poseidon.baseWaterY && poseidon.currentWaterY >= poseidon.baseWaterY) {
    return false;
  }
  const delta = target === 'boss' ? poseidon.bossHitReducePx : poseidon.brickHitReducePx;
  poseidon.targetWaterY = Math.min(poseidon.baseWaterY, poseidon.targetWaterY + delta);
  poseidon.recedeTargetY = poseidon.targetWaterY;
  poseidon.recedePulse = target === 'boss' ? 1.0 : 0.75;
  return true;
}

/**
 * Mandatory load-time anti-overlap validator for Poseidon (`gre_sub_poseidon`).
 */
export function validatePoseidonLayoutZones(
  arenaHeight: number,
  poseidonRect: { top: number; bottom: number },
  blocksRect: { top: number; bottom: number },
  rowStep: number,
  paddleHeight = 20
): PoseidonLayoutValidationResult {
  const zones = computePoseidonLayoutZones(arenaHeight);
  const wCfg = poseidonConfigJson.waterLevelConfig;
  const basePaddleY = zones.paddleBottom - paddleHeight;
  const bossBounds = computeSafeWaterBounds(arenaHeight, basePaddleY, paddleHeight, 'boss');
  const subsequentBounds = computeSafeWaterBounds(
    arenaHeight,
    basePaddleY,
    paddleHeight,
    'subsequent'
  );
  const minPaddleTopY = computeCoupledPaddleY(
    basePaddleY,
    bossBounds.maxWaterY,
    bossBounds.baseWaterY,
    bossBounds.maxWaterY,
    wCfg.shieldCouplingRatio,
    bossBounds.minSafePaddleY
  );

  const clampedBottom = Math.min(poseidonRect.bottom, zones.poseidonBottom);
  const requiredTop = Math.max(zones.blocksTop, clampedBottom + zones.minGap);
  const availableBlocksH = Math.max(rowStep, zones.blocksBottom - requiredTop);
  const maxRowsAllowed = Math.max(1, Math.floor(availableBlocksH / rowStep));
  const actualGap = blocksRect.top - poseidonRect.bottom;

  const bossInside =
    poseidonRect.top >= zones.poseidonTop && poseidonRect.bottom <= zones.poseidonBottom;
  const gapOk = poseidonRect.bottom + zones.minGap <= blocksRect.top;
  const blocksInside =
    blocksRect.top >= zones.blocksTop && blocksRect.bottom <= zones.blocksBottom;
  const waterSafe =
    minPaddleTopY >= zones.blocksBottom + wCfg.minClearanceBelowBlocks &&
    bossBounds.maxWaterY > minPaddleTopY + paddleHeight;

  const valid = bossInside && gapOk && blocksInside && waterSafe;
  let reason: string | undefined;
  if (!bossInside) {
    reason = `poseidonRect [${poseidonRect.top}..${poseidonRect.bottom}] exceeded poseidonZone [${zones.poseidonTop}..${zones.poseidonBottom}]`;
  } else if (!gapOk) {
    reason = `gap violation: poseidonBottom(${poseidonRect.bottom}) + minGap(${zones.minGap}) > blocksTop(${blocksRect.top})`;
  } else if (!blocksInside) {
    reason = `blocksRect [${blocksRect.top}..${blocksRect.bottom}] exceeded blocksZone [${zones.blocksTop}..${zones.blocksBottom}]`;
  } else if (!waterSafe) {
    reason = `coupled paddle (${minPaddleTopY}) or maxWaterY (${bossBounds.maxWaterY}) violates clearance below blocksBottom (${zones.blocksBottom})`;
  }

  return {
    valid,
    poseidonBottom: poseidonRect.bottom,
    blocksTop: blocksRect.top,
    blocksBottom: blocksRect.bottom,
    baseWaterY: bossBounds.baseWaterY,
    maxWaterY: bossBounds.maxWaterY,
    bossMaxWaterY: bossBounds.maxWaterY,
    subsequentMaxWaterY: subsequentBounds.maxWaterY,
    minPaddleTopY,
    requiredMinGap: zones.minGap,
    actualGap,
    adjustedStartY: requiredTop,
    maxRowsAllowed,
    reason,
  };
}

export function createInitialPoseidonState(
  arenaWidth: number,
  arenaHeight: number,
  paddleHeight = 20
): PoseidonBossState {
  const zones = computePoseidonLayoutZones(arenaHeight);
  const wCfg = poseidonConfigJson.waterLevelConfig;
  const basePaddleY = zones.paddleBottom - paddleHeight;
  const { baseWaterY, maxWaterY } = computeSafeWaterBounds(
    arenaHeight,
    basePaddleY,
    paddleHeight,
    'boss'
  );

  const segments = poseidonConfigJson.segments.map((s) => ({
    index: s.index,
    label: s.label,
    hp: s.hp,
    maxHp: s.hp,
    color: s.color,
  }));

  const centerY = Math.round(zones.poseidonTop + (zones.poseidonBottom - zones.poseidonTop) * 0.5);
  const fixedTargetY = Math.max(maxWaterY, baseWaterY - wCfg.establishedRisePx);

  return {
    fsmState: 'established_tide',
    activeSegmentIndex: 0,
    segments,
    zones,
    anchorX: arenaWidth * 0.5,
    anchorY: centerY,
    baseWaterY,
    maxWaterY,
    currentWaterY: baseWaterY,
    targetWaterY: fixedTargetY,
    recedeTargetY: null,
    continuousRise: false,
    constantRiseSpeed: 0,
    establishedRisePx: wCfg.establishedRisePx,
    brickHitReducePx: wCfg.brickHitReducePx,
    bossHitReducePx: wCfg.bossHitReducePx,
    blockBreakRecede: wCfg.brickHitReducePx,
    bossHitRecede: wCfg.bossHitReducePx,
    reestablishCooldown: 0,
    shieldCouplingRatio: wCfg.shieldCouplingRatio,
    resetOnLifeLost: wCfg.resetOnLifeLost,
    riseSmoothSpeed: wCfg.riseSmoothSpeed,
    recedeSmoothSpeed: wCfg.recedeSmoothSpeed,
    waterVelocityY: 0,
    smoothTimeRiseSec: wCfg.smoothTimeRiseSec,
    smoothTimeRecedeSec: wCfg.smoothTimeRecedeSec,
    waveAmplitude: 2.6,
    waveAmplitudeVel: 0,
    recedePulse: 0,
    wavePhase: 0,
  };
}

export function getPoseidonTotalHp(poseidon: PoseidonBossState): { hp: number; maxHp: number } {
  let hp = 0;
  let maxHp = 0;
  for (const seg of poseidon.segments) {
    hp += Math.max(0, seg.hp);
    maxHp += seg.maxHp;
  }
  return { hp, maxHp };
}

export function isPoseidonWaterRising(state: PoseidonStateName): boolean {
  return state === 'established_tide';
}
