import type { SweptBallInput } from './bossCollision';
import athenaConfigJson from './data/athenaSubBoss.json';
import type {
  AthenaBossState,
  AthenaLayoutZones,
  AthenaRefAssetsSlot,
  AthenaShieldOrientation,
  AthenaShieldRuntime,
} from './types';

export interface AthenaLayoutValidationResult {
  valid: boolean;
  athenaBottom: number;
  blocksTop: number;
  blocksBottom: number;
  shieldTop: number;
  shieldBottom: number;
  shieldWidth: number;
  shieldWidthRatio: number;
  requiredMinGap: number;
  actualGap: number;
  adjustedStartY: number;
  maxRowsAllowed: number;
  reason?: string;
}

export interface AthenaShieldCollisionResult {
  collided: boolean;
  /** True only when contact debounce allows emitting rebound VFX/SFX (1 crisp bounce per contact) */
  triggeredImpact: boolean;
  resolvedX: number;
  resolvedY: number;
  resolvedVx: number;
  resolvedVy: number;
  hitX: number;
  hitY: number;
  normalX: number;
  normalY: number;
}

export const ATHENA_SUB_BOSS_CONFIG = athenaConfigJson;

export const ATHENA_REF_ASSETS: AthenaRefAssetsSlot = {
  ...athenaConfigJson.refAssetsSlot,
  fallbackMode: 'procedural_aegis_crest',
};

export const ATHENA_SHIELD_REF_ASSET = {
  assetId: athenaConfigJson.shieldConfig.assetId,
  spritePath: athenaConfigJson.shieldConfig.spritePath,
} as const;

export const CLASSIC_PADDLE_REF_ASSET = {
  assetId: athenaConfigJson.refAssetsSlot.classicPaddleAssetId,
  spritePath: athenaConfigJson.refAssetsSlot.classicPaddleSpritePath,
} as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function computeAthenaLayoutZones(arenaHeight: number): AthenaLayoutZones {
  const z = athenaConfigJson.layoutZones;
  return {
    athenaTop: Math.round(arenaHeight * z.athenaZone.topRatio),
    athenaBottom: Math.round(arenaHeight * z.athenaZone.bottomRatio),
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
 * Evaluates a point & outward normal along the domed elliptical Escudo de Atena rim (`athena_shield_ref`).
 */
export function evaluateAthenaShieldCurve(
  shield: Pick<AthenaShieldRuntime, 'x' | 'y' | 'yBase' | 'width' | 'height' | 'bellyDepth'>,
  uRaw: number
): { x: number; y: number; nxDown: number; nyDown: number; tx: number; ty: number } {
  const u = clamp(uRaw, -1, 1);
  const rx = shield.width * 0.5;
  const ry = shield.height * 0.5;
  const cx = shield.x + u * rx;
  const sinTheta = Math.sqrt(Math.max(0, 1 - u * u));
  // Lower curved rim of the domed 3D disc shield
  const cy = shield.y + ry * sinTheta;
  const gx = (u * rx) / Math.max(1, rx * rx);
  const gy = (ry * sinTheta) / Math.max(1, ry * ry);
  const len = Math.hypot(gx, gy) || 1;
  const nxDown = gx / len;
  const nyDown = Math.max(0.15, gy / len);
  const nLen = Math.hypot(nxDown, nyDown) || 1;
  return {
    x: cx,
    y: cy,
    nxDown: nxDown / nLen,
    nyDown: nyDown / nLen,
    tx: nyDown / nLen,
    ty: -nxDown / nLen,
  };
}

/**
 * Responsive layout calculator for the domed Greek Aegis Shield (`athena_shield_ref`):
 * - Wide imposing horizontal span (`60%..78%` of arena width, default `66%` = `296px`)
 * - Vertically centered symmetrically between the actual lowest brick bottom edge and the paddle top!
 */
export function createAthenaShieldRuntime(
  arenaWidth: number,
  arenaHeight: number,
  positionIndex = 0,
  customCenterY?: number,
  actualBricksBottom?: number,
  actualPaddleTop?: number,
  forcedOrientation?: AthenaShieldOrientation,
  rng: () => number = Math.random
): AthenaShieldRuntime {
  const zones = computeAthenaLayoutZones(arenaHeight);
  const sCfg = athenaConfigJson.shieldConfig;

  const usableMaxW = arenaWidth - sCfg.horizontalMargin * 2;
  const minW = Math.round(arenaWidth * sCfg.minWidthRatio);
  const maxW = Math.min(usableMaxW, Math.round(arenaWidth * sCfg.maxWidthRatio));
  const width = clamp(Math.round(arenaWidth * sCfg.widthRatio), Math.min(minW, maxW), maxW);

  // Match the natural 3D domed shield proportions of `athena_shield_ref` (~3.5 : 1)
  const height = Math.round(width / 3.52);
  const halfH = height * 0.5;

  // True visual symmetry: center the domed shield cleanly halfway between bricks and paddle!
  const effectiveBricksBottom =
    actualBricksBottom ?? Math.round(zones.blocksTop + 6 + 5 * 25 - 3);
  const effectivePaddleTop = actualPaddleTop ?? zones.paddleBottom - 20;
  const symmetricMidY = Math.round((effectiveBricksBottom + effectivePaddleTop) * 0.5);

  const safeMinCenterY = effectiveBricksBottom + halfH + 22;
  const safeMaxCenterY = effectivePaddleTop - halfH - 42;
  const desiredCenterY = customCenterY ?? symmetricMidY;
  const y = clamp(desiredCenterY, safeMinCenterY, safeMaxCenterY);

  const topY = Math.round(y - halfH);
  const bottomY = Math.round(y + halfH);

  const positions = sCfg.horizontalPositionsRatio;
  const ratio = positions[((positionIndex % positions.length) + positions.length) % positions.length];
  const halfW = width * 0.5;
  const minX = sCfg.horizontalMargin + halfW;
  const maxX = arenaWidth - sCfg.horizontalMargin - halfW;
  const anchorX = clamp(Math.round(arenaWidth * ratio), minX, maxX);

  const orientation: AthenaShieldOrientation =
    forcedOrientation ?? (rng() < 0.5 ? 'ORIENTATION_CONVEX_DOWN' : 'ORIENTATION_CONVEX_UP');

  return {
    x: anchorX,
    anchorX,
    y,
    yBase: y,
    width,
    height,
    thickness: height,
    orientation,
    bellyDepth: 0,
    archHeight: sCfg.archHeight,
    topY,
    bottomY,
    driftAmplitudePx: Math.min(sCfg.driftAmplitudePx, Math.max(4, (maxX - minX) * 0.5)),
    driftSpeedRad: sCfg.driftSpeedRad,
    driftPhase: positionIndex * 1.4,
    positionIndex,
    unbreakable: true,
    fullRepulsion: true,
    hitFlash: 0,
    lastHitX: null,
    lastHitY: null,
    contactDebounceByBall: {},
  };
}

/**
 * Updates Escudo de Atena subtle composed guard sway while strictly respecting side margins.
 */
export function stepAthenaShieldMotion(
  shield: AthenaShieldRuntime,
  arenaWidth: number,
  dt: number
): void {
  shield.driftPhase += dt * shield.driftSpeedRad;
  if (shield.hitFlash > 0) {
    shield.hitFlash = Math.max(0, shield.hitFlash - dt * 4.2);
  }
  const sCfg = athenaConfigJson.shieldConfig;
  const halfW = shield.width * 0.5;
  const minX = sCfg.horizontalMargin + halfW;
  const maxX = arenaWidth - sCfg.horizontalMargin - halfW;
  const nextX = shield.anchorX + Math.sin(shield.driftPhase) * shield.driftAmplitudePx;
  shield.x = clamp(nextX, minX, maxX);
}

export interface ShieldReflectionResult {
  vx: number;
  vy: number;
  normalX: number;
  normalY: number;
}

/**
 * Real Angular Radial Reflection (`calculateShieldReflection`):
 * Computes the reflection vector strictly from the exact impact point on the curved shield arc:
 *   `normal = (impactPoint - curvatureCenter).normalized()`
 *   `reflectionVector = velocity - 2 * dot(velocity, normal) * normal`
 * Produces sharp diagonal outward deflection near the extremities while preserving ball speed!
 */
export function calculateShieldReflection(
  ball: Pick<SweptBallInput, 'vx' | 'vy' | 'speed'>,
  shield: Pick<AthenaShieldRuntime, 'x' | 'y' | 'width' | 'height' | 'orientation'>,
  impactPoint: { x: number; y: number }
): ShieldReflectionResult {
  const isUp = shield.orientation === 'ORIENTATION_CONVEX_UP';
  // Shift virtual curvature center slightly toward the flat side so hitting the dome extremities
  // yields pronounced diagonal normals (left/right dispersion) rather than flat orthogonal bounces!
  const curveCenterX = shield.x;
  const curveCenterY = shield.y + (isUp ? shield.height * 0.42 : -shield.height * 0.42);

  let dx = impactPoint.x - curveCenterX;
  let dy = impactPoint.y - curveCenterY;
  if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) {
    dy = isUp ? -1 : 1;
  }

  const len = Math.hypot(dx, dy) || 1;
  let nx = dx / len;
  let ny = dy / len;

  // Ensure normal faces against incoming velocity when ball hits the flatter opposite lip
  const vDotN = ball.vx * nx + ball.vy * ny;
  let rvx = ball.vx;
  let rvy = ball.vy;
  if (vDotN < 0) {
    rvx = ball.vx - 2 * vDotN * nx;
    rvy = ball.vy - 2 * vDotN * ny;
  } else {
    // Ball approached the opposite concave/lip side -> flip outward relative to shield center
    const altDx = impactPoint.x - shield.x;
    const altDy = impactPoint.y - shield.y;
    const altLen = Math.hypot(altDx, altDy) || 1;
    nx = altDx / altLen;
    ny = altDy / altLen;
    const altDot = ball.vx * nx + ball.vy * ny;
    if (altDot < 0) {
      rvx = ball.vx - 2 * altDot * nx;
      rvy = ball.vy - 2 * altDot * ny;
    } else {
      rvx = nx * ball.speed;
      rvy = ny * ball.speed;
    }
  }

  // Preserve exact ball speed magnitude & guard against near-0° infinite horizontal stall
  const mag = Math.hypot(rvx, rvy) || 1;
  rvx = (rvx / mag) * ball.speed;
  rvy = (rvy / mag) * ball.speed;

  const minAbsVy = ball.speed * athenaConfigJson.shieldConfig.minVerticalVelocityRatio;
  if (Math.abs(rvy) < minAbsVy) {
    const vySign = ny !== 0 ? Math.sign(ny) : rvy >= 0 ? 1 : -1;
    rvy = vySign * minAbsVy;
    const nextAbsVx = Math.sqrt(Math.max(1, ball.speed * ball.speed - rvy * rvy));
    rvx = (rvx >= 0 ? 1 : -1) * nextAbsVx;
  }

  return { vx: rvx, vy: rvy, normalX: nx, normalY: ny };
}

/**
 * Reusable Total-Repulsion Unbreakable Domed Shield Collider ("Escudo de Atena" — `athena_shield_ref`):
 * - Models the true asymmetric bi-ellipse silhouette of the 3D domed shield (tall curved dome on one face,
 *   shallower beveled rim skirt on the opposite face), dynamically oriented by `shield.orientation`:
 *   * `ORIENTATION_CONVEX_UP`: dome faces upward, skirt faces downward
 *   * `ORIENTATION_CONVEX_DOWN`: dome faces downward, skirt faces upward
 * - Continuous sub-stepped Swept CCD along `(prevX, prevY) -> (nextX, nextY)` -> ZERO pass-through at 2400 px/s!
 * - Zero damage to the shield (`unbreakable: true`), strictly 1 crisp rebound per contact (`0.08s` debounce)!
 */
export function solveAthenaShieldSolidCollision(
  input: SweptBallInput,
  shield: AthenaShieldRuntime,
  nowSec: number,
  debounceSec = athenaConfigJson.shieldConfig.contactDebounceSec
): AthenaShieldCollisionResult {
  const { ballId, prevX, prevY, nextX, nextY, radius } = input;
  const rx = shield.width * 0.5;
  // Asymmetric bi-ellipse hugging the exact pixels of `athena-shield-ref.jpg`:
  // Widest rim sits offset toward the skirt side; curved dome spans 64% of height, lip spans 34%.
  const isUp = shield.orientation === 'ORIENTATION_CONVEX_UP';
  const rimY = shield.y + (isUp ? shield.height * 0.14 : -shield.height * 0.14);
  const ryDome = shield.height * 0.62;
  const ryLip = shield.height * 0.34;
  const ex = rx + radius;
  const eyDome = ryDome + radius;
  const eyLip = ryLip + radius;
  const eps = 1.6;

  // Fast AABB rejection
  const minY = isUp ? rimY - eyDome - 4 : rimY - eyLip - 4;
  const maxY = isUp ? rimY + eyLip + 4 : rimY + eyDome + 4;
  if (
    Math.max(prevX, nextX) < shield.x - ex - 4 ||
    Math.min(prevX, nextX) > shield.x + ex + 4 ||
    Math.max(prevY, nextY) < minY ||
    Math.min(prevY, nextY) > maxY
  ) {
    return {
      collided: false,
      triggeredImpact: false,
      resolvedX: nextX,
      resolvedY: nextY,
      resolvedVx: input.vx,
      resolvedVy: input.vy,
      hitX: nextX,
      hitY: nextY,
      normalX: 0,
      normalY: 0,
    };
  }

  const getActiveEy = (dy: number): { ry: number; ey: number } => {
    const onDomeSide = isUp ? dy < 0 : dy > 0;
    return onDomeSide ? { ry: ryDome, ey: eyDome } : { ry: ryLip, ey: eyLip };
  };

  // Continuous swept sampling along the ball segment (step <= 3.0px) guarantees ZERO pass-through!
  const segLen = Math.hypot(nextX - prevX, nextY - prevY);
  const steps = Math.max(1, Math.ceil(segLen / Math.max(2.5, radius * 0.3)));

  let hitXSample = nextX;
  let hitYSample = nextY;
  let collided = false;

  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const sx = prevX + (nextX - prevX) * t;
    const sy = prevY + (nextY - prevY) * t;
    const dx = sx - shield.x;
    const dy = sy - rimY;
    const { ey } = getActiveEy(dy);
    const nxRel = dx / ex;
    const nyRel = dy / ey;
    if (nxRel * nxRel + nyRel * nyRel <= 1.0) {
      hitXSample = sx;
      hitYSample = sy;
      collided = true;
      break;
    }
  }

  if (!collided) {
    return {
      collided: false,
      triggeredImpact: false,
      resolvedX: nextX,
      resolvedY: nextY,
      resolvedVx: input.vx,
      resolvedVy: input.vy,
      hitX: nextX,
      hitY: nextY,
      normalX: 0,
      normalY: 0,
    };
  }

  // Exact outward bi-elliptical gradient normal at the contact point
  let dx = hitXSample - shield.x;
  let dy = hitYSample - rimY;
  if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) {
    dx = prevX - shield.x;
    dy = prevY - rimY || (isUp ? -1 : 1);
  }

  const { ry, ey } = getActiveEy(dy);
  const gradX = dx / (ex * ex);
  const gradY = dy / (ey * ey);
  const gradLen = Math.hypot(gradX, gradY) || 1;
  const nx = gradX / gradLen;
  const ny = gradY / gradLen;

  // Project contact center cleanly onto the expanded bi-ellipse outer boundary + safety epsilon
  const q = Math.sqrt((dx / ex) * (dx / ex) + (dy / ey) * (dy / ey)) || 1e-4;
  const boundaryX = shield.x + dx / q;
  const boundaryY = rimY + dy / q;
  const resolvedX = boundaryX + nx * eps;
  const resolvedY = boundaryY + ny * eps;

  // Exact contact point on the physical shield rim for radiant impact starburst VFX & radial reflection
  const qRim = Math.sqrt((dx / rx) * (dx / rx) + (dy / ry) * (dy / ry)) || 1e-4;
  const hitX = shield.x + dx / qRim;
  const hitY = rimY + dy / qRim;

  // Real angular diagonal reflection via `calculateShieldReflection(ball, shield, impactPoint)`!
  const reflected = calculateShieldReflection(input, shield, { x: hitX, y: hitY });
  const rvx = reflected.vx;
  const rvy = reflected.vy;

  const blocked = (shield.contactDebounceByBall[ballId] ?? -999) > nowSec;
  const triggeredImpact = !blocked;
  if (triggeredImpact) {
    shield.contactDebounceByBall[ballId] = nowSec + debounceSec;
    shield.hitFlash = 1.0;
    shield.lastHitX = hitX;
    shield.lastHitY = hitY;
  }

  return {
    collided: true,
    triggeredImpact,
    resolvedX,
    resolvedY,
    resolvedVx: rvx,
    resolvedVy: rvy,
    hitX,
    hitY,
    normalX: reflected.normalX,
    normalY: reflected.normalY,
  };
}

/**
 * Mandatory load-time anti-overlap & responsive span validator for Athena (`gre_sub_athena`).
 */
export function validateAthenaLayoutZones(
  arenaHeight: number,
  athenaRect: { top: number; bottom: number },
  blocksRect: { top: number; bottom: number },
  rowStep: number,
  shieldRect?: { top: number; bottom: number },
  arenaWidth = 450
): AthenaLayoutValidationResult {
  const zones = computeAthenaLayoutZones(arenaHeight);
  const sCfg = athenaConfigJson.shieldConfig;
  const defaultShield = createAthenaShieldRuntime(
    arenaWidth,
    arenaHeight,
    0,
    undefined,
    blocksRect.bottom,
    zones.paddleBottom - 20
  );
  const sTop = shieldRect?.top ?? defaultShield.topY;
  const sBottom = shieldRect?.bottom ?? defaultShield.bottomY;
  const widthRatio = defaultShield.width / Math.max(1, arenaWidth);

  const clampedBottom = Math.min(athenaRect.bottom, zones.athenaBottom);
  const requiredTop = Math.max(zones.blocksTop, clampedBottom + zones.minGap);
  const availableBlocksH = Math.max(rowStep, zones.blocksBottom - requiredTop);
  const maxRowsAllowed = Math.max(1, Math.floor(availableBlocksH / rowStep));
  const actualGap = blocksRect.top - athenaRect.bottom;

  const bossInside =
    athenaRect.top >= zones.athenaTop && athenaRect.bottom <= zones.athenaBottom;
  const gapOk = athenaRect.bottom + zones.minGap <= blocksRect.top;
  const blocksInside =
    blocksRect.top >= zones.blocksTop && blocksRect.bottom <= zones.blocksBottom;
  const shieldClear = sTop >= blocksRect.bottom + 20 && sBottom <= zones.paddleTop - 20;
  const widthOk = widthRatio >= sCfg.minWidthRatio - 0.01 && widthRatio <= sCfg.maxWidthRatio + 0.01;

  const valid = bossInside && gapOk && blocksInside && shieldClear && widthOk;
  let reason: string | undefined;
  if (!bossInside) {
    reason = `athenaRect [${athenaRect.top}..${athenaRect.bottom}] exceeded athenaZone [${zones.athenaTop}..${zones.athenaBottom}]`;
  } else if (!gapOk) {
    reason = `gap violation: athenaBottom(${athenaRect.bottom}) + minGap(${zones.minGap}) > blocksTop(${blocksRect.top})`;
  } else if (!blocksInside) {
    reason = `blocksRect [${blocksRect.top}..${blocksRect.bottom}] exceeded blocksZone [${zones.blocksTop}..${zones.blocksBottom}]`;
  } else if (!shieldClear) {
    reason = `shieldRect [${sTop}..${sBottom}] violated centered open corridor (${blocksRect.bottom + 20}..${zones.paddleTop - 20})`;
  } else if (!widthOk) {
    reason = `shield widthRatio (${widthRatio.toFixed(2)}) outside [${sCfg.minWidthRatio}..${sCfg.maxWidthRatio}]`;
  }

  return {
    valid,
    athenaBottom: athenaRect.bottom,
    blocksTop: blocksRect.top,
    blocksBottom: blocksRect.bottom,
    shieldTop: sTop,
    shieldBottom: sBottom,
    shieldWidth: defaultShield.width,
    shieldWidthRatio: widthRatio,
    requiredMinGap: zones.minGap,
    actualGap,
    adjustedStartY: requiredTop,
    maxRowsAllowed,
    reason,
  };
}

export function createInitialAthenaState(
  arenaWidth: number,
  arenaHeight: number
): AthenaBossState {
  const zones = computeAthenaLayoutZones(arenaHeight);
  const sCfg = athenaConfigJson.shieldConfig;
  const segments = athenaConfigJson.segments.map((s) => ({
    index: s.index,
    label: s.label,
    hp: s.hp,
    maxHp: s.hp,
    color: s.color,
  }));

  const centerY = Math.round(zones.athenaTop + (zones.athenaBottom - zones.athenaTop) * 0.5);

  return {
    fsmState: 'idle',
    stateTimer: sCfg.idleDurationSec * 0.65,
    stateDuration: sCfg.idleDurationSec * 0.65,
    activeSegmentIndex: 0,
    segments,
    zones,
    anchorX: arenaWidth * 0.5,
    anchorY: centerY,
    shield: null,
    nextPositionIndex: 0,
    refAssets: { ...ATHENA_REF_ASSETS },
  };
}

export function getAthenaTotalHp(athena: AthenaBossState): { hp: number; maxHp: number } {
  let hp = 0;
  let maxHp = 0;
  for (const seg of athena.segments) {
    hp += Math.max(0, seg.hp);
    maxHp += seg.maxHp;
  }
  return { hp, maxHp };
}
