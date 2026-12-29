import irisConfigJson from './data/irisSubBoss.json';
import type {
  IrisBossState,
  IrisConcaveArcGeometry,
  IrisLayoutZones,
  IrisRefractionWall,
  IrisStateName,
} from './types';

export interface IrisLayoutValidationResult {
  valid: boolean;
  irisBottom: number;
  blocksTop: number;
  blocksBottom: number;
  wallTop: number;
  wallBottom: number;
  requiredMinGap: number;
  actualGap: number;
  adjustedStartY: number;
  maxRowsAllowed: number;
  reason?: string;
}

export interface ConcaveArcDeflectionResult {
  refracted: boolean;
  vx: number;
  vy: number;
  contactX: number;
  contactY: number;
  normalX: number;
  normalY: number;
}

export const IRIS_SUB_BOSS_CONFIG = irisConfigJson;

export function computeIrisLayoutZones(arenaHeight: number): IrisLayoutZones {
  const z = irisConfigJson.layoutZones;
  return {
    irisTop: Math.round(arenaHeight * z.irisZone.topRatio),
    irisBottom: Math.round(arenaHeight * z.irisZone.bottomRatio),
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
 * Computes the Rainbow Bridge / Dome Refraction Arc (`∩`) geometry strictly inside the open corridor
 * between blocksZone.bottom (64%) and paddleZone.top (84%).
 *
 * The circle center sits BELOW the corridor (`centerY > paddleZone.top`) with angles centered on
 * `-π/2` so the rainbow arches UPWARD like a classic bridge/dome (`∩` — peak at center, lower tips
 * at left & right flanks), guaranteeing:
 *   arc.topY > blocksZone.bottom  AND  arc.bottomY < paddleZone.top
 */
export function computeConcaveArcGeometry(
  arenaWidth: number,
  arenaHeight: number
): IrisConcaveArcGeometry {
  const zones = computeIrisLayoutZones(arenaHeight);
  const rw = irisConfigJson.refractionWall;
  const bandThickness = rw.bandThickness ?? rw.thickness;
  const halfT = bandThickness / 2;

  const radius = Math.round(arenaHeight * (rw.radiusRatio ?? 0.47));
  const maxHalfSpanByWidth = Math.asin(
    Math.min(0.92, (arenaWidth * 0.5 - (rw.horizontalMargin ?? 22)) / Math.max(1, radius))
  );
  const halfSpanRad = Math.min(rw.halfSpanRad ?? 0.54, maxHalfSpanByWidth);

  const rawCenterY = Math.round(arenaHeight * (rw.centerYRatio ?? 1.16));

  // Clamp centerY so BOTH the upper center peak stays below blocksZone.bottom AND
  // the lowered left/right tips stay safely above paddleZone.top!
  const minSafeTopY = zones.blocksBottom + 20;
  const maxSafeBottomY = zones.paddleTop - 22;
  const minCenterY = Math.ceil(minSafeTopY + halfT + radius);
  const maxCenterY = Math.floor(maxSafeBottomY - halfT + radius * Math.cos(halfSpanRad));
  const centerY =
    minCenterY <= maxCenterY
      ? Math.max(minCenterY, Math.min(maxCenterY, rawCenterY))
      : Math.round((minCenterY + maxCenterY) * 0.5);

  const peakY = centerY - radius;
  const tipY = centerY - radius * Math.cos(halfSpanRad);

  return {
    centerX: arenaWidth * 0.5,
    centerY,
    radius,
    startAngle: -Math.PI / 2 - halfSpanRad,
    endAngle: -Math.PI / 2 + halfSpanRad,
    halfSpanRad,
    bandThickness,
    topY: Math.round(peakY - halfT),
    bottomY: Math.round(tipY + halfT),
  };
}

/**
 * Computes normal-guided controlled angular deflection when an Orb touches/crosses the
 * Rainbow Bridge/Dome Refraction Arc (`∩`):
 * - Uses the exact local outward dome normal `(cos(theta), sin(theta))` at impact angle `theta`
 * - Applies controlled deflection (±12°..±18°) guided by the inverted `∩` curvature normal
 * - Preserves exact base ball speed and vertical crossing direction (ZERO horizontal loops!)
 */
export function deflectBallByConcaveArc(
  ballX: number,
  ballY: number,
  ballVx: number,
  ballVy: number,
  ballRadius: number,
  ballSpeed: number,
  arc: IrisConcaveArcGeometry,
  signedDeflectDeg: number,
  minDeflectDeg = 12,
  maxDeflectDeg = 18,
  minVerticalVelocityRatio = 0.42
): ConcaveArcDeflectionResult {
  const dx = ballX - arc.centerX;
  const dy = ballY - arc.centerY;
  const dist = Math.hypot(dx, dy);
  const radialBand = arc.bandThickness * 0.5 + ballRadius;

  if (Math.abs(dist - arc.radius) > radialBand) {
    return {
      refracted: false,
      vx: ballVx,
      vy: ballVy,
      contactX: ballX,
      contactY: ballY,
      normalX: 0,
      normalY: 0,
    };
  }

  // `Math.atan2(dy, dx)` is naturally in `[-π, 0]` for points above `centerY` (centered around `-π/2`)
  const theta = Math.atan2(dy, dx);
  const anglePad = (ballRadius / Math.max(1, arc.radius)) * 0.7;
  if (theta < arc.startAngle - anglePad || theta > arc.endAngle + anglePad) {
    return {
      refracted: false,
      vx: ballVx,
      vy: ballVy,
      contactX: ballX,
      contactY: ballY,
      normalX: 0,
      normalY: 0,
    };
  }

  // Exact unit outward normal of the upward-arching `∩` bridge dome
  const normalX = Math.cos(theta);
  const normalY = Math.sin(theta);
  const contactX = arc.centerX + normalX * arc.radius;
  const contactY = arc.centerY + normalY * arc.radius;

  // Curve-normal slope parameter u ∈ [-1..+1]: left flank (-1) leans left, right flank (+1) leans right
  const u = Math.max(-1, Math.min(1, (theta - -Math.PI / 2) / Math.max(0.01, arc.halfSpanRad)));
  const magDeg = Math.max(minDeflectDeg, Math.min(maxDeflectDeg, Math.abs(signedDeflectDeg)));

  // Deflection guided by the upward dome normal (outward tilt along slope) blended with base polarity at peak
  const curveSign = Math.abs(u) > 0.18 ? (u > 0 ? 1 : -1) : signedDeflectDeg >= 0 ? 1 : -1;
  const effectiveMagDeg = minDeflectDeg + (magDeg - minDeflectDeg) * (0.45 + 0.55 * Math.abs(u));
  const deflectRad = ((curveSign * effectiveMagDeg) * Math.PI) / 180;

  const prevVySign = ballVy >= 0 ? 1 : -1;
  const cosA = Math.cos(deflectRad);
  const sinA = Math.sin(deflectRad);
  let nvx = ballVx * cosA - ballVy * sinA;
  let nvy = ballVx * sinA + ballVy * cosA;

  // Preserve vertical crossing direction & minimum vertical ratio (ZERO horizontal loops!)
  const minAbsVy = ballSpeed * minVerticalVelocityRatio;
  if (Math.sign(nvy) !== prevVySign || Math.abs(nvy) < minAbsVy) {
    nvy = prevVySign * Math.max(minAbsVy, Math.abs(nvy));
  }
  const maxAbsVx = Math.sqrt(Math.max(1, ballSpeed * ballSpeed - nvy * nvy));
  const vxSign = nvx === 0 ? curveSign : Math.sign(nvx);
  nvx = vxSign * Math.min(Math.abs(nvx), maxAbsVx);

  const mag = Math.hypot(nvx, nvy) || 1;
  return {
    refracted: true,
    vx: (nvx / mag) * ballSpeed,
    vy: (nvy / mag) * ballSpeed,
    contactX,
    contactY,
    normalX,
    normalY,
  };
}

/**
 * Mandatory load-time layout validator ensuring:
 * 1) Íris stays strictly inside irisZone (0%..24%)
 * 2) Gap zone (24%..30%) stays 100% clear (`irisRect.bottom + minGap <= blocksRect.top`)
 * 3) All bricks stay strictly inside blocksZone (30%..64%)
 * 4) Concave Refraction Arc stays strictly below blocksZone.bottom and above paddleZone.top
 */
export function validateIrisLayoutZones(
  arenaHeight: number,
  irisRect: { top: number; bottom: number },
  blocksRect: { top: number; bottom: number },
  rowStep: number,
  wallRect?: { top: number; bottom: number }
): IrisLayoutValidationResult {
  const zones = computeIrisLayoutZones(arenaHeight);
  const defaultArc = computeConcaveArcGeometry(450, arenaHeight);
  const resolvedWall = wallRect ?? {
    top: defaultArc.topY,
    bottom: defaultArc.bottomY,
  };

  const clampedIrisBottom = Math.min(irisRect.bottom, zones.irisBottom);
  const requiredTop = Math.max(zones.blocksTop, clampedIrisBottom + zones.minGap);
  const availableBlocksH = Math.max(rowStep, zones.blocksBottom - requiredTop);
  const maxRowsAllowed = Math.max(1, Math.floor(availableBlocksH / rowStep));
  const actualGap = blocksRect.top - irisRect.bottom;

  const irisInside = irisRect.top >= zones.irisTop && irisRect.bottom <= zones.irisBottom;
  const gapOk = irisRect.bottom + zones.minGap <= blocksRect.top;
  const blocksInside =
    blocksRect.top >= zones.blocksTop && blocksRect.bottom <= zones.blocksBottom;
  const wallOk =
    resolvedWall.top > zones.irisBottom &&
    resolvedWall.top > zones.blocksBottom &&
    resolvedWall.bottom < zones.paddleTop;

  const valid = irisInside && gapOk && blocksInside && wallOk;

  let reason: string | undefined;
  if (!irisInside) {
    reason = `irisRect [${irisRect.top}..${irisRect.bottom}] exceeded irisZone [${zones.irisTop}..${zones.irisBottom}]`;
  } else if (!gapOk) {
    reason = `gap violation: irisBottom(${irisRect.bottom}) + minGap(${zones.minGap}) > blocksTop(${blocksRect.top})`;
  } else if (!blocksInside) {
    reason = `blocksRect [${blocksRect.top}..${blocksRect.bottom}] exceeded blocksZone [${zones.blocksTop}..${zones.blocksBottom}]`;
  } else if (!wallOk) {
    reason = `concaveArc [${resolvedWall.top}..${resolvedWall.bottom}] must sit strictly between blocksBottom(${zones.blocksBottom}) and paddleTop(${zones.paddleTop})`;
  }

  return {
    valid,
    irisBottom: irisRect.bottom,
    blocksTop: blocksRect.top,
    blocksBottom: blocksRect.bottom,
    wallTop: resolvedWall.top,
    wallBottom: resolvedWall.bottom,
    requiredMinGap: zones.minGap,
    actualGap,
    adjustedStartY: requiredTop,
    maxRowsAllowed,
    reason,
  };
}

export function createInitialIrisState(arenaWidth: number, arenaHeight: number): IrisBossState {
  const zones = computeIrisLayoutZones(arenaHeight);
  const rw = irisConfigJson.refractionWall;
  const segments = irisConfigJson.segments.map((s) => ({
    index: s.index,
    label: s.label,
    hp: s.hp,
    maxHp: s.hp,
    color: s.color,
  }));

  const arc = computeConcaveArcGeometry(arenaWidth, arenaHeight);
  const firstAngle = rw.angleSequenceDeg[0] ?? 14;
  const refractionWall: IrisRefractionWall = {
    y: Math.round((arc.topY + arc.bottomY) * 0.5),
    thickness: arc.bandThickness,
    horizontalMargin: rw.horizontalMargin,
    arc,
    phase: 'inactive',
    phaseTimer: 0,
    phaseDuration: rw.telegraphDurationSec,
    deflectDeg: firstAngle,
    minDeflectDeg: rw.minDeflectDeg,
    maxDeflectDeg: rw.maxDeflectDeg,
    angleStepIndex: 0,
    pulse: 0,
    lastCrossX: null,
    lastCrossY: null,
    lastCrossFlash: 0,
    ballCooldowns: {},
  };

  const centerY = Math.round(zones.irisTop + (zones.irisBottom - zones.irisTop) * 0.5);

  return {
    fsmState: 'idle',
    stateTimer: rw.cooldownSec,
    activeSegmentIndex: 0,
    segments,
    zones,
    anchorX: arenaWidth * 0.5,
    anchorY: centerY,
    refractionWall,
  };
}

export function getIrisTotalHp(iris: IrisBossState): { hp: number; maxHp: number } {
  let hp = 0;
  let maxHp = 0;
  for (const seg of iris.segments) {
    hp += Math.max(0, seg.hp);
    maxHp += seg.maxHp;
  }
  return { hp, maxHp };
}

export function getNextRefractionAngleDeg(currentStepIndex: number): {
  nextStepIndex: number;
  deflectDeg: number;
} {
  const seq = irisConfigJson.refractionWall.angleSequenceDeg;
  const nextStepIndex = (currentStepIndex + 1) % seq.length;
  return {
    nextStepIndex,
    deflectDeg: seq[nextStepIndex] ?? 14,
  };
}

export function isIrisWallState(state: IrisStateName): boolean {
  return state === 'refraction_wall_active';
}
