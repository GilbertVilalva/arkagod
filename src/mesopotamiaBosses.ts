import mesopotamiaConfigJson from './data/mesopotamiaBosses.json';
import { smoothDampValue } from './poseidonBoss';
import type {
  ChaosWallsRuntime,
  DesertGaleRuntime,
  IshtarStarRuntime,
  MesopotamiaLayoutZones,
  MesopotamiaSubBossKind,
  MesopotamiaSubBossState,
  UrukChainsRuntime,
} from './types';

export const MESOPOTAMIA_BOSSES_CONFIG = mesopotamiaConfigJson;

export interface MesopotamiaLayoutValidationResult {
  valid: boolean;
  bossBottom: number;
  blocksTop: number;
  blocksBottom: number;
  requiredMinGap: number;
  actualGap: number;
  adjustedStartY: number;
  maxRowsAllowed: number;
  reason?: string;
}

export function computeMesopotamiaLayoutZones(arenaHeight: number): MesopotamiaLayoutZones {
  const z = mesopotamiaConfigJson.layoutZones;
  return {
    bossTop: Math.round(arenaHeight * z.bossZone.topRatio),
    bossBottom: Math.round(arenaHeight * z.bossZone.bottomRatio),
    gapTop: Math.round(arenaHeight * z.gapZone.topRatio),
    gapBottom: Math.round(arenaHeight * z.gapZone.bottomRatio),
    blocksTop: Math.round(arenaHeight * z.blocksZone.topRatio),
    blocksBottom: Math.round(arenaHeight * z.blocksZone.bottomRatio),
    paddleTop: Math.round(arenaHeight * z.paddleZone.topRatio),
    paddleBottom: Math.round(arenaHeight * z.paddleZone.bottomRatio),
    minGap: Math.round(arenaHeight * z.minGapRatio),
  };
}

export function validateMesopotamiaLayoutZones(
  arenaHeight: number,
  bossRect: { top: number; bottom: number },
  blocksRect: { top: number; bottom: number },
  rowStep: number
): MesopotamiaLayoutValidationResult {
  const zones = computeMesopotamiaLayoutZones(arenaHeight);
  const clampedBossBottom = Math.min(bossRect.bottom, zones.bossBottom);
  const requiredTop = Math.max(zones.blocksTop, clampedBossBottom + zones.minGap);
  const availableH = Math.max(rowStep, zones.blocksBottom - requiredTop);
  const maxRowsAllowed = Math.max(1, Math.floor(availableH / rowStep));
  const actualGap = blocksRect.top - bossRect.bottom;

  const bossInside = bossRect.top >= zones.bossTop && bossRect.bottom <= zones.bossBottom;
  const gapOk = bossRect.bottom + zones.minGap <= blocksRect.top;
  const blocksInside =
    blocksRect.top >= zones.blocksTop && blocksRect.bottom <= zones.blocksBottom;

  const valid = bossInside && gapOk && blocksInside;
  let reason: string | undefined;
  if (!bossInside) {
    reason = `bossRect [${bossRect.top}..${bossRect.bottom}] exceeded bossZone [${zones.bossTop}..${zones.bossBottom}]`;
  } else if (!gapOk) {
    reason = `gap violation: bossBottom(${bossRect.bottom}) + minGap(${zones.minGap}) > blocksTop(${blocksRect.top})`;
  } else if (!blocksInside) {
    reason = `blocksRect [${blocksRect.top}..${blocksRect.bottom}] exceeded blocksZone [${zones.blocksTop}..${zones.blocksBottom}]`;
  }

  return {
    valid,
    bossBottom: bossRect.bottom,
    blocksTop: blocksRect.top,
    blocksBottom: blocksRect.bottom,
    requiredMinGap: zones.minGap,
    actualGap,
    adjustedStartY: requiredTop,
    maxRowsAllowed,
    reason,
  };
}

export function createInitialMesopotamiaSubBossState(
  kind: MesopotamiaSubBossKind,
  arenaWidth: number,
  arenaHeight: number
): MesopotamiaSubBossState {
  const zones = computeMesopotamiaLayoutZones(arenaHeight);
  const subCfg = mesopotamiaConfigJson.subBosses[kind];
  const segments = subCfg.segments.map((s) => ({
    index: s.index,
    label: s.label,
    hp: s.hp,
    maxHp: s.hp,
    color: s.color,
  }));
  const centerY = Math.round(zones.bossTop + (zones.bossBottom - zones.bossTop) * 0.5);

  return {
    kind,
    fsmState: 'idle',
    stateTimer: 1.8,
    stateDuration: 1.8,
    activeSegmentIndex: 0,
    segments,
    zones,
    anchorX: arenaWidth * 0.5,
    anchorY: centerY,
    cycleIndex: 0,
    desertGale: null,
    ishtarStar: null,
    urukChains: null,
    chaosWalls: null,
  };
}

export function getMesopotamiaSubBossTotalHp(state: MesopotamiaSubBossState): {
  hp: number;
  maxHp: number;
} {
  let hp = 0;
  let maxHp = 0;
  for (const seg of state.segments) {
    hp += Math.max(0, seg.hp);
    maxHp += seg.maxHp;
  }
  return { hp, maxHp };
}

// =========================================================================
// 1. PAZUZU — TEMPESTADE DE AREIA PROLONGADA (`applyPazuzuSandstormDrag`)
// =========================================================================

export function createDesertGaleRuntime(
  arenaHeight: number,
  direction: -1 | 1 = 1
): DesertGaleRuntime {
  const cfg = mesopotamiaConfigJson.subBosses.pazuzu.desertGale;
  return {
    y: Math.round(arenaHeight * cfg.yRatio),
    thickness: cfg.thickness,
    direction,
    accelX: cfg.accelX,
    accelYBias: cfg.accelYBias,
    carryDurationSec: cfg.carryDurationSec,
    maxSpeedScale: cfg.maxSpeedScale,
    minVerticalVelocityRatio: cfg.minVerticalVelocityRatio,
    pulse: 0,
    bodyCarryTimers: {},
  };
}

export function stepPazuzuSandstormTimers(gale: DesertGaleRuntime, dt: number): void {
  gale.pulse += dt;
  for (const k of Object.keys(gale.bodyCarryTimers)) {
    const id = Number(k);
    const next = gale.bodyCarryTimers[id] - dt;
    if (next <= 0) delete gale.bodyCarryTimers[id];
    else gale.bodyCarryTimers[id] = next;
  }
}

/**
 * Prolonged Sandstorm Drag (`applyPazuzuSandstormDrag`):
 * - Wide sweeping sand-wind corridor carries the Orb & Projectiles laterally/diagonally longer
 * - Applies lingering sandstorm carry momentum (`carryDurationSec`) even as the body exits the core
 * - Enforces smooth speed clamp & minimum vertical velocity ratio (zero infinite horizontal loops!)
 */
export function applyPazuzuSandstormDrag(
  body: { id?: number; x: number; y: number; vx: number; vy: number; radius: number; speed: number },
  gale: DesertGaleRuntime,
  dt: number
): boolean {
  const halfH = gale.thickness * 0.5;
  const bodyId = body.id ?? 0;
  const insideCore =
    body.y + body.radius >= gale.y - halfH && body.y - body.radius <= gale.y + halfH;

  let windFactor = 0;
  if (insideCore) {
    // Full wind strength at core center, smoothly tapered near edges
    const normDist = Math.min(1, Math.abs(body.y - gale.y) / Math.max(1, halfH));
    windFactor = 0.55 + 0.45 * Math.cos(normDist * Math.PI * 0.5);
    gale.bodyCarryTimers[bodyId] = gale.carryDurationSec;
  } else {
    const carryRem = gale.bodyCarryTimers[bodyId] ?? 0;
    if (carryRem > 0) {
      windFactor = 0.42 * (carryRem / Math.max(0.01, gale.carryDurationSec));
    }
  }

  if (windFactor <= 0) {
    return false;
  }

  const baseSpeed = body.speed || Math.hypot(body.vx, body.vy) || 420;
  const maxAllowedSpeed = baseSpeed * gale.maxSpeedScale;
  const prevVySign = body.vy >= 0 ? 1 : -1;

  // Prolonged lateral drag + subtle diagonal sand-lift bias
  let nvx = body.vx + gale.direction * gale.accelX * windFactor * dt;
  let nvy = body.vy + prevVySign * gale.accelYBias * windFactor * 0.35 * dt;

  // Smooth speed clamp keeping crisp mobile readability
  const mag = Math.hypot(nvx, nvy) || 1;
  const targetSpeed = Math.max(baseSpeed, Math.min(maxAllowedSpeed, mag));
  nvx = (nvx / mag) * targetSpeed;
  nvy = (nvy / mag) * targetSpeed;

  // Strict vertical safety floor preventing horizontal loops
  const minAbsVy = targetSpeed * gale.minVerticalVelocityRatio;
  if (Math.abs(nvy) < minAbsVy) {
    nvy = prevVySign * minAbsVy;
    const remX = Math.sqrt(Math.max(1, targetSpeed * targetSpeed - nvy * nvy));
    nvx = (nvx >= 0 ? 1 : -1) * remX;
  }

  body.vx = nvx;
  body.vy = nvy;
  return true;
}

/** Backward-compatible alias */
export const applyDesertGaleToBody = applyPazuzuSandstormDrag;

// =========================================================================
// 2. ISHTAR — CAMPO GRAVITACIONAL CONTÍNUO SEM COLISÃO RÍGIDA (`applyIshtarGravityField`)
// =========================================================================

export function createIshtarStarRuntime(
  arenaWidth: number,
  arenaHeight: number,
  positionIndex = 0,
  swirlDir: -1 | 1 = 1
): IshtarStarRuntime {
  const cfg = mesopotamiaConfigJson.subBosses.ishtar.starGravity;
  const ratios = cfg.xPositionsRatio;
  const xRatio = ratios[positionIndex % ratios.length] ?? 0.5;
  return {
    x: Math.round(arenaWidth * xRatio),
    y: Math.round(arenaHeight * cfg.yRatio),
    gravityRadius: cfg.gravityRadius,
    influenceRadius: cfg.gravityRadius,
    slingshotCoreRadius: cfg.slingshotCoreRadius,
    coreRadius: cfg.slingshotCoreRadius,
    rigidCollision: false,
    pullStrength: cfg.pullStrength,
    swirlStrength: cfg.swirlStrength,
    slingshotBoostScale: cfg.slingshotBoostScale,
    slingshotCooldownSec: cfg.slingshotCooldownSec,
    swirlDir,
    minVerticalVelocityRatio: cfg.minVerticalVelocityRatio,
    pulse: 0,
    hitFlash: 0,
    slingshotCooldowns: {},
  };
}

export function stepIshtarStarTimers(star: IshtarStarRuntime, dt: number): void {
  star.pulse += dt;
  if (star.hitFlash > 0) {
    star.hitFlash = Math.max(0, star.hitFlash - dt * 3.2);
  }
  for (const k of Object.keys(star.slingshotCooldowns)) {
    const id = Number(k);
    const next = star.slingshotCooldowns[id] - dt;
    if (next <= 0) delete star.slingshotCooldowns[id];
    else star.slingshotCooldowns[id] = next;
  }
}

/**
 * Pure Continuous Gravitational Field Solver (`applyIshtarGravityField`):
 * - ZERO rigid collision or obstacle rebound!
 * - Smoothly attracts & curves Orbs and Projectiles inside `gravityRadius` via radial + orbital pull
 * - Compact inner core (`slingshotCoreRadius`) accelerates/slingshots the body smoothly out of the well
 *   with a short grace cooldown so it NEVER destroys, traps, or bounces rigidly!
 */
export function applyIshtarGravityField(
  body: { id?: number; x: number; y: number; vx: number; vy: number; radius: number; speed: number },
  star: IshtarStarRuntime,
  dt: number
): { affected: boolean; slingshotted: boolean } {
  const dx = star.x - body.x;
  const dy = star.y - body.y;
  const dist = Math.hypot(dx, dy);
  const effectiveRadius = star.gravityRadius + body.radius;
  if (dist > effectiveRadius) {
    return { affected: false, slingshotted: false };
  }

  const bodyId = body.id ?? 0;
  const baseSpeed = body.speed || Math.hypot(body.vx, body.vy) || 420;
  const minAbsVy = baseSpeed * star.minVerticalVelocityRatio;
  const prevVySign = body.vy >= 0 ? 1 : -1;
  const safeDist = Math.max(8, dist);
  const rx = dx / safeDist;
  const ry = dy / safeDist;
  // Tangential orbital swirl vector
  const tx = -ry * star.swirlDir;
  const ty = rx * star.swirlDir;

  // Compact core: smooth gravitational slingshot (no rigid wall bounce, no trapping!)
  if (dist <= star.slingshotCoreRadius + body.radius * 0.5) {
    const onCooldown = (star.slingshotCooldowns[bodyId] ?? 0) > 0;
    if (!onCooldown) {
      const boostSpeed = baseSpeed * star.slingshotBoostScale;
      // Curve forward along current velocity + tangential orbital sling!
      let nvx = body.vx + tx * boostSpeed * 0.42;
      let nvy = body.vy + ty * boostSpeed * 0.25;
      const mag = Math.hypot(nvx, nvy) || 1;
      nvx = (nvx / mag) * boostSpeed;
      nvy = (nvy / mag) * boostSpeed;
      if (Math.abs(nvy) < boostSpeed * star.minVerticalVelocityRatio) {
        nvy = prevVySign * boostSpeed * star.minVerticalVelocityRatio;
        nvx = (nvx >= 0 ? 1 : -1) * Math.sqrt(Math.max(1, boostSpeed * boostSpeed - nvy * nvy));
      }
      body.vx = nvx;
      body.vy = nvy;
      star.slingshotCooldowns[bodyId] = star.slingshotCooldownSec;
      star.hitFlash = 1.0;
      return { affected: true, slingshotted: true };
    }
    return { affected: true, slingshotted: false };
  }

  // Smooth inverse-distance radial gravity attraction + subtle orbital curve
  const norm = Math.max(0, Math.min(1, 1 - dist / effectiveRadius));
  const gravityFalloff = 0.28 + 0.72 * Math.pow(norm, 0.85);
  const pull = star.pullStrength * gravityFalloff;
  const swirl = star.swirlStrength * norm;

  // If recently slingshotted, let the body cleanly escape the core before pulling strongly again
  const escapeScale = (star.slingshotCooldowns[bodyId] ?? 0) > 0 ? 0.2 : 1.0;

  let nvx = body.vx + (rx * pull * escapeScale + tx * swirl) * dt;
  let nvy = body.vy + (ry * pull * escapeScale + ty * swirl) * dt;

  const mag = Math.hypot(nvx, nvy) || 1;
  const clampedSpeed = Math.max(baseSpeed, Math.min(baseSpeed * star.slingshotBoostScale, mag));
  nvx = (nvx / mag) * clampedSpeed;
  nvy = (nvy / mag) * clampedSpeed;

  if (Math.abs(nvy) < minAbsVy) {
    nvy = prevVySign * minAbsVy;
    nvx = (nvx >= 0 ? 1 : -1) * Math.sqrt(Math.max(1, clampedSpeed * clampedSpeed - nvy * nvy));
  }

  body.vx = nvx;
  body.vy = nvy;
  return { affected: true, slingshotted: false };
}

/** Backward-compatible alias */
export const applyIshtarStarGravityToBody = applyIshtarGravityField;

// =========================================================================
// 3. GILGAMESH — CORRENTES MESOPOTÂMICAS REAIS (ELOS ARTICULADOS + SWAY + CCD)
// =========================================================================

export function createUrukChainsRuntime(
  arenaWidth: number,
  arenaHeight: number,
  positionIndex = 0
): UrukChainsRuntime {
  const cfg = mesopotamiaConfigJson.subBosses.gilgamesh.urukChains;
  const ratios = cfg.xPositionsRatio;
  const xRatio = ratios[positionIndex % ratios.length] ?? 0.5;
  const centerY = Math.round(arenaHeight * cfg.yRatio);
  return {
    x: Math.round(arenaWidth * xRatio),
    y: centerY,
    arenaWidth,
    leftAnchorY: centerY - 22,
    rightAnchorY: centerY - 22,
    chainSagPx: cfg.chainSagPx,
    chainHitThickness: cfg.chainHitThickness,
    contactDebounceSec: cfg.contactDebounceSec,
    captureRadius: cfg.captureRadius,
    holdDurationSec: cfg.holdDurationSec,
    launchBoostScale: cfg.launchBoostScale,
    reentryCooldownSec: cfg.reentryCooldownSec,
    pulse: 0,
    hitFlash: 0,
    swayOffset: 0,
    swayVelocity: 0,
    tensionPulse: 0,
    capturedBalls: {},
    ballCooldowns: {},
    contactDebounceByBody: {},
  };
}

/**
 * Evaluates a point along either the left (`'left'`) or right (`'right'`) catenary chain
 * stretching from the bronze Babylonian wall anchor mount to the central Golden Lock!
 */
export function sampleUrukChainPoint(
  chains: UrukChainsRuntime,
  side: 'left' | 'right',
  t: number
): { x: number; y: number } {
  const clampedT = Math.max(0, Math.min(1, t));
  const startX = side === 'left' ? 0 : chains.arenaWidth;
  const startY = side === 'left' ? chains.leftAnchorY : chains.rightAnchorY;
  const endX = chains.x;
  const endY = chains.y;

  const hasCapture = Object.keys(chains.capturedBalls).length > 0;
  // Chains pull taut when locking an orb, or sag naturally with physical spring sway!
  const effectiveSag = hasCapture ? chains.chainSagPx * 0.22 : chains.chainSagPx;
  const parabola = 4 * clampedT * (1 - clampedT);
  const ambientSway = Math.sin(chains.pulse * 2.4 + (side === 'left' ? 0 : 1.1)) * 2.2;

  return {
    x: startX + (endX - startX) * clampedT,
    y: startY + (endY - startY) * clampedT + parabola * (effectiveSag + chains.swayOffset + ambientSway),
  };
}

export function stepUrukChainsTimers(chains: UrukChainsRuntime, dt: number): void {
  chains.pulse += dt;
  if (chains.hitFlash > 0) {
    chains.hitFlash = Math.max(0, chains.hitFlash - dt * 3.5);
  }
  if (chains.tensionPulse > 0) {
    chains.tensionPulse = Math.max(0, chains.tensionPulse - dt * 2.8);
  }

  // Damped spring physics for physical chain sway on impacts!
  const springK = 52;
  const damping = 5.4;
  const accel = -springK * chains.swayOffset - damping * chains.swayVelocity;
  chains.swayVelocity += accel * dt;
  chains.swayOffset += chains.swayVelocity * dt;
  chains.swayOffset = Math.max(-24, Math.min(24, chains.swayOffset));

  for (const key of Object.keys(chains.ballCooldowns)) {
    const id = Number(key);
    const next = chains.ballCooldowns[id] - dt;
    if (next <= 0) delete chains.ballCooldowns[id];
    else chains.ballCooldowns[id] = next;
  }
  for (const key of Object.keys(chains.contactDebounceByBody)) {
    const id = Number(key);
    const next = chains.contactDebounceByBody[id] - dt;
    if (next <= 0) delete chains.contactDebounceByBody[id];
    else chains.contactDebounceByBody[id] = next;
  }
}

function distSqPointToSeg(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 1e-6) {
    return (px - ax) * (px - ax) + (py - ay) * (py - ay);
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  return (px - cx) * (px - cx) + (py - cy) * (py - cy);
}

/**
 * Swept CCD check against the full articulated bronze-gold chain links (left & right catenaries).
 */
function checkSweptChainSpanHit(
  prevX: number,
  prevY: number,
  nextX: number,
  nextY: number,
  radius: number,
  chains: UrukChainsRuntime
): { hit: boolean; hitX: number; hitY: number; nx: number; ny: number } {
  const threshold = radius + chains.chainHitThickness * 0.5;
  const threshSq = threshold * threshold;

  for (const side of ['left', 'right'] as const) {
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const p0 = sampleUrukChainPoint(chains, side, i / steps);
      const p1 = sampleUrukChainPoint(chains, side, (i + 1) / steps);
      // Sample midpoint of ball sweep against chain link segment
      const mx = (prevX + nextX) * 0.5;
      const my = (prevY + nextY) * 0.5;
      const dSqEnd = distSqPointToSeg(nextX, nextY, p0.x, p0.y, p1.x, p1.y);
      const dSqMid = distSqPointToSeg(mx, my, p0.x, p0.y, p1.x, p1.y);
      if (Math.min(dSqEnd, dSqMid) <= threshSq) {
        const segDx = p1.x - p0.x;
        const segDy = p1.y - p0.y;
        const segLen = Math.hypot(segDx, segDy) || 1;
        // Normal pointing back toward incoming side
        let nx = -segDy / segLen;
        let ny = segDx / segLen;
        const relY = prevY - (p0.y + p1.y) * 0.5;
        if (ny * relY < 0) {
          nx = -nx;
          ny = -ny;
        }
        return { hit: true, hitX: (p0.x + p1.x) * 0.5, hitY: (p0.y + p1.y) * 0.5, nx, ny };
      }
    }
  }
  return { hit: false, hitX: nextX, hitY: nextY, nx: 0, ny: -1 };
}

/**
 * Gilgamesh Articulated Uruk Chains Interaction (Swept CCD + 1 hit per contact debounce):
 * - Central Sumerian Golden Seal captures the Orb for 0.5s with taut chains & combat launch vector
 * - Heavy articulated left/right catenary chains physically deflect the Orb with damped sway & sparks!
 */
export function updateUrukChainsForBall(
  ball: { id: number; x: number; y: number; vx: number; vy: number; radius: number; speed: number },
  chains: UrukChainsRuntime,
  dt: number,
  prevX = ball.x,
  prevY = ball.y
): 'none' | 'captured_now' | 'holding' | 'released_now' | 'chain_deflected' {
  const existing = chains.capturedBalls[ball.id];
  if (existing) {
    existing.remainingSec -= dt;
    ball.x += (chains.x - ball.x) * Math.min(1, dt * 18);
    ball.y += (chains.y - ball.y) * Math.min(1, dt * 18);
    if (existing.remainingSec <= 0) {
      ball.vx = existing.launchVx;
      ball.vy = existing.launchVy;
      delete chains.capturedBalls[ball.id];
      chains.ballCooldowns[ball.id] = chains.reentryCooldownSec;
      chains.contactDebounceByBody[ball.id] = chains.contactDebounceSec;
      chains.hitFlash = 1.0;
      chains.tensionPulse = 1.0;
      chains.swayVelocity += (existing.launchVy >= 0 ? 1 : -1) * 140;
      return 'released_now';
    }
    return 'holding';
  }

  if ((chains.ballCooldowns[ball.id] ?? 0) > 0 || (chains.contactDebounceByBody[ball.id] ?? 0) > 0) {
    return 'none';
  }

  // 1. Central Golden Seal capture check (swept segment distance)
  const sealR = chains.captureRadius + ball.radius * 0.5;
  if (distSqPointToSeg(chains.x, chains.y, prevX, prevY, ball.x, ball.y) <= sealR * sealR) {
    const baseSpeed = ball.speed || Math.hypot(ball.vx, ball.vy) || 430;
    const boostedSpeed = baseSpeed * chains.launchBoostScale;
    const horizontalDir = ball.vx >= 0 ? -1 : 1;
    const verticalDir = ball.vy >= 0 ? 1 : -1;
    const angleFromVertical = 0.62;
    const launchVx = Math.sin(angleFromVertical) * boostedSpeed * horizontalDir;
    const launchVy = Math.cos(angleFromVertical) * boostedSpeed * verticalDir;

    chains.capturedBalls[ball.id] = {
      ballId: ball.id,
      remainingSec: chains.holdDurationSec,
      holdDurationSec: chains.holdDurationSec,
      launchVx,
      launchVy,
      launchSpeed: boostedSpeed,
    };
    chains.hitFlash = 0.9;
    chains.tensionPulse = 1.0;
    chains.swayVelocity += (ball.vy >= 0 ? 1 : -1) * 115;
    return 'captured_now';
  }

  // 2. Heavy physical catenary chain deflection (swept CCD + 1-hit contact debounce!)
  const chainHit = checkSweptChainSpanHit(prevX, prevY, ball.x, ball.y, ball.radius, chains);
  if (chainHit.hit) {
    const baseSpeed = ball.speed || Math.hypot(ball.vx, ball.vy) || 430;
    const dot = ball.vx * chainHit.nx + ball.vy * chainHit.ny;
    let rvx = dot < 0 ? ball.vx - 2 * dot * chainHit.nx : ball.vx;
    let rvy = dot < 0 ? ball.vy - 2 * dot * chainHit.ny : -ball.vy;
    const mag = Math.hypot(rvx, rvy) || 1;
    rvx = (rvx / mag) * baseSpeed;
    rvy = (rvy / mag) * baseSpeed;
    const minVy = baseSpeed * 0.36;
    if (Math.abs(rvy) < minVy) {
      rvy = (chainHit.ny >= 0 ? 1 : -1) * minVy;
      rvx = (rvx >= 0 ? 1 : -1) * Math.sqrt(Math.max(1, baseSpeed * baseSpeed - rvy * rvy));
    }
    ball.vx = rvx;
    ball.vy = rvy;
    ball.x += chainHit.nx * 3.5;
    ball.y += chainHit.ny * 3.5;
    chains.contactDebounceByBody[ball.id] = chains.contactDebounceSec;
    chains.hitFlash = 0.85;
    chains.tensionPulse = 0.9;
    chains.swayVelocity += (chainHit.ny >= 0 ? -1 : 1) * 135;
    return 'chain_deflected';
  }

  return 'none';
}

export function releaseAllUrukChainCaptures(
  balls: Array<{ id: number; vx: number; vy: number }>,
  chains: UrukChainsRuntime | null
): void {
  if (!chains) return;
  for (const ball of balls) {
    const cap = chains.capturedBalls[ball.id];
    if (cap) {
      ball.vx = cap.launchVx;
      ball.vy = cap.launchVy;
      delete chains.capturedBalls[ball.id];
    }
  }
  chains.capturedBalls = {};
}

/**
 * Swept CCD interception for player projectiles crossing Gilgamesh's Golden Seal OR heavy bronze chains!
 */
export function interceptProjectileWithUrukChains(
  prevX: number,
  prevY: number,
  nextX: number,
  nextY: number,
  projRadius: number,
  chains: UrukChainsRuntime
): boolean {
  const sealR = chains.captureRadius + projRadius;
  if (distSqPointToSeg(chains.x, chains.y, prevX, prevY, nextX, nextY) <= sealR * sealR) {
    chains.hitFlash = 0.95;
    chains.tensionPulse = 0.95;
    chains.swayVelocity -= 95;
    return true;
  }
  const spanHit = checkSweptChainSpanHit(prevX, prevY, nextX, nextY, projRadius, chains);
  if (spanHit.hit) {
    chains.hitFlash = 0.85;
    chains.tensionPulse = 0.85;
    chains.swayVelocity -= 110;
    return true;
  }
  return false;
}

// =========================================================================
// 4. MURALHAS BABILÔNICAS (`IshtarWallController` / `ArenaBoundsController`)
//    Sempre materiais (`activeSolid = true`) da entrada ao término do recuo,
//    com smoothDamp gradual, swept CCD anti-arremesso e clamp imediato do paddle!
// =========================================================================

const WALL_CONTACT_DEBOUNCE_SEC = 0.095;
const WALL_MIN_VERTICAL_RATIO = 0.34;
const WALL_DISMANTLE_EPSILON_PX = 0.12;

export function createChaosWallsRuntime(
  arenaHeight: number,
  stepTransitionY = Math.round(arenaHeight * 0.64)
): ChaosWallsRuntime {
  const cfg = mesopotamiaConfigJson.subBosses.tiamat.chaosWalls;
  return {
    globalFullHeight: true,
    activeSolid: false,
    wallState: 'inactive',
    topY: 0,
    bottomY: arenaHeight,
    currentInsetPx: 0,
    targetInsetPx: cfg.maxInsetPx,
    insetVelocity: 0,
    lowerInsetPx: 0,
    targetLowerInsetPx: cfg.maxInsetPx,
    lowerInsetVelocity: 0,
    stepTransitionY,
    maxInsetPx: cfg.maxInsetPx,
    smoothTimeSec: cfg.smoothTimeSec,
    maxSlideSpeed: cfg.maxSlideSpeed,
    pulse: 0,
    hitFlashLeft: 0,
    hitFlashRight: 0,
  };
}

export interface WallBodyCollisionResult {
  collided: boolean;
  side: 'left' | 'right' | null;
  hitX: number;
  hitY: number;
  isNarrowedWall: boolean;
  /** True only when contact is outside per-body debounce window (prevents SoundDirector spam!) */
  shouldEmitAudio: boolean;
}

/**
 * **IshtarWallController** (also exported as `ArenaBoundsController`):
 * - **Always Material (`activeSolid = true`)**: ZERO ghost/telegraph pop-in phase! Solid & collidable
 *   from frame 1 of entry (`entering`), through `holding`, and across the ENTIRE `retracting` slide
 *   until both walls return completely to `0px` and are dismantled (`inactive`).
 * - **Gradual SmoothDamp Narrowing & Retraction**: smooth continuous slide with zero snap or teleport.
 * - **Anti-Throw Swept CCD & Minimal Depenetration**: pushes balls/projectiles ONLY the exact minimum
 *   necessary outside the inner wall face, preserving exact base speed (zero speed boost/throw) and
 *   enforcing vertical velocity floor to prevent horizontal loops.
 * - **Immediate Paddle Clamp**: clamps both `paddle.x` and `paddle.targetX` smoothly every frame
 *   without explosive impulse, respecting minimum paddle & `blocksZone (30%..64%)` margins.
 */
export class IshtarWallController {
  public readonly arenaWidth: number;
  public readonly arenaHeight: number;
  private walls: ChaosWallsRuntime;
  private contactDebounceByBody: Record<number, number> = {};
  private simTimeSec = 0;

  constructor(arenaWidth: number, arenaHeight: number) {
    this.arenaWidth = arenaWidth;
    this.arenaHeight = arenaHeight;
    this.walls = createChaosWallsRuntime(arenaHeight);
    this.walls.targetInsetPx = 0;
    this.walls.targetLowerInsetPx = 0;
  }

  public reset(): void {
    this.walls = createChaosWallsRuntime(this.arenaHeight);
    this.walls.targetInsetPx = 0;
    this.walls.targetLowerInsetPx = 0;
    this.contactDebounceByBody = {};
    this.simTimeSec = 0;
  }

  /**
   * Immediately activates material solid walls (`activeSolid = true`) starting smoothly from `0px`!
   * No ghost/telegraph non-collidable intermediate phase ever exists.
   */
  public activateNarrowing(): void {
    this.walls.activeSolid = true;
    this.walls.wallState = 'entering';
  }

  /** Alias for `activateNarrowing()` */
  public activate(): void {
    this.activateNarrowing();
  }

  /**
   * Begins smooth gradual retraction back to outer edges (`0px`).
   * Walls REMAIN 100% solid & collidable (`activeSolid = true`) until fully retracted & dismantled!
   */
  public beginRetract(): void {
    if (!this.walls.activeSolid && this.walls.wallState === 'inactive') return;
    this.walls.wallState = 'retracting';
    this.walls.activeSolid = true;
  }

  public getWallState(): ChaosWallsRuntime['wallState'] {
    return this.walls.wallState;
  }

  public isSolidActive(): boolean {
    return this.walls.activeSolid;
  }

  public isVisuallyActive(): boolean {
    return (
      this.walls.activeSolid ||
      this.walls.currentInsetPx > WALL_DISMANTLE_EPSILON_PX ||
      this.walls.lowerInsetPx > WALL_DISMANTLE_EPSILON_PX
    );
  }

  public getWallsSnapshot(): ChaosWallsRuntime | null {
    if (!this.isVisuallyActive()) return null;
    return this.walls;
  }

  /**
   * Computes safe target wall insets that guarantee ZERO brick overlap in `blocksZone (30%..64%)`
   * and ZERO paddle soft-lock!
   */
  public computeSafeTargets(
    bricks: Array<{ x: number; y: number; width: number; height: number; kind?: string }>,
    paddleWidth: number
  ): { upperInset: number; lowerInset: number; stepY: number } {
    const cfg = mesopotamiaConfigJson.subBosses.tiamat.chaosWalls;
    const minCorridor = Math.max(cfg.minPlayableWidthPx, paddleWidth + 96);
    const maxSafeByPaddle = Math.max(0, Math.floor((this.arenaWidth - minCorridor) * 0.5));
    const desiredMax = Math.min(cfg.maxInsetPx, maxSafeByPaddle);

    const activeBricks = bricks.filter((b) => b.kind !== 'obsidian');
    if (activeBricks.length === 0) {
      return {
        upperInset: desiredMax,
        lowerInset: desiredMax,
        stepY: Math.round(this.arenaHeight * 0.64),
      };
    }

    let minBrickX = this.arenaWidth;
    let maxBrickRight = 0;
    let maxBrickBottom = Math.round(this.arenaHeight * 0.34);
    for (const b of activeBricks) {
      if (b.x < minBrickX) minBrickX = b.x;
      if (b.x + b.width > maxBrickRight) maxBrickRight = b.x + b.width;
      if (b.y + b.height > maxBrickBottom) maxBrickBottom = b.y + b.height;
    }

    const pad = cfg.brickSafePaddingPx;
    const leftClearance = Math.max(0, Math.floor(minBrickX - pad));
    const rightClearance = Math.max(0, Math.floor(this.arenaWidth - maxBrickRight - pad));
    const brickSafeInset = Math.min(desiredMax, leftClearance, rightClearance);

    return {
      upperInset: brickSafeInset,
      lowerInset: desiredMax,
      stepY: Math.min(Math.round(this.arenaHeight * 0.68), maxBrickBottom + 10),
    };
  }

  public step(
    dt: number,
    bricks: Array<{ x: number; y: number; width: number; height: number; kind?: string }>,
    paddleWidth: number
  ): void {
    this.simTimeSec += dt;
    this.walls.pulse += dt;
    if (this.walls.hitFlashLeft > 0) {
      this.walls.hitFlashLeft = Math.max(0, this.walls.hitFlashLeft - dt * 3.5);
    }
    if (this.walls.hitFlashRight > 0) {
      this.walls.hitFlashRight = Math.max(0, this.walls.hitFlashRight - dt * 3.5);
    }

    if (this.walls.wallState === 'entering' || this.walls.wallState === 'holding') {
      this.walls.activeSolid = true;
      const targets = this.computeSafeTargets(bricks, paddleWidth);
      this.walls.targetInsetPx = targets.upperInset;
      this.walls.targetLowerInsetPx = targets.lowerInset;
      this.walls.stepTransitionY = targets.stepY;
    } else if (this.walls.wallState === 'retracting') {
      // Remain 100% material & collidable throughout the entire retraction slide!
      this.walls.activeSolid = true;
      this.walls.targetInsetPx = 0;
      this.walls.targetLowerInsetPx = 0;
    } else {
      this.walls.activeSolid = false;
      this.walls.targetInsetPx = 0;
      this.walls.targetLowerInsetPx = 0;
      return;
    }

    const upperDamped = smoothDampValue(
      this.walls.currentInsetPx,
      this.walls.targetInsetPx,
      this.walls.insetVelocity,
      this.walls.smoothTimeSec,
      this.walls.maxSlideSpeed,
      dt
    );
    this.walls.currentInsetPx = Math.max(0, Math.min(this.walls.maxInsetPx, upperDamped.value));
    this.walls.insetVelocity = upperDamped.velocity;

    const lowerDamped = smoothDampValue(
      this.walls.lowerInsetPx,
      this.walls.targetLowerInsetPx,
      this.walls.lowerInsetVelocity,
      this.walls.smoothTimeSec,
      this.walls.maxSlideSpeed,
      dt
    );
    this.walls.lowerInsetPx = Math.max(0, Math.min(this.walls.maxInsetPx, lowerDamped.value));
    this.walls.lowerInsetVelocity = lowerDamped.velocity;

    // Transition entering -> holding cleanly once converged near targets
    if (
      this.walls.wallState === 'entering' &&
      Math.abs(this.walls.currentInsetPx - this.walls.targetInsetPx) < 0.75 &&
      Math.abs(this.walls.lowerInsetPx - this.walls.targetLowerInsetPx) < 0.75
    ) {
      this.walls.wallState = 'holding';
    }

    // Dismantle collision ONLY once BOTH walls finish returning completely to outer borders (0px)!
    if (
      this.walls.wallState === 'retracting' &&
      this.walls.currentInsetPx <= WALL_DISMANTLE_EPSILON_PX &&
      this.walls.lowerInsetPx <= WALL_DISMANTLE_EPSILON_PX
    ) {
      this.walls.currentInsetPx = 0;
      this.walls.lowerInsetPx = 0;
      this.walls.insetVelocity = 0;
      this.walls.lowerInsetVelocity = 0;
      this.walls.activeSolid = false;
      this.walls.wallState = 'inactive';
      this.contactDebounceByBody = {};
    }
  }

  /** Effective left wall X at vertical coordinate `y` across the entire arena height! */
  public getLeftWallX(y: number): number {
    if (!this.walls.activeSolid) return 0;
    if (y >= this.walls.stepTransitionY) {
      return Math.max(this.walls.currentInsetPx, this.walls.lowerInsetPx);
    }
    return this.walls.currentInsetPx;
  }

  /** Effective right wall X at vertical coordinate `y` across the entire arena height! */
  public getRightWallX(y: number): number {
    return this.arenaWidth - this.getLeftWallX(y);
  }

  /** Responsive horizontal paddle clamp keeping the paddle strictly inside the narrowed corridor! */
  public clampPaddleX(x: number, paddleWidth: number, paddleY: number): number {
    const halfW = paddleWidth * 0.5;
    const leftBound = this.getLeftWallX(paddleY) + halfW + 4;
    const rightBound = this.getRightWallX(paddleY) - halfW - 4;
    if (leftBound >= rightBound) {
      return this.arenaWidth * 0.5;
    }
    return Math.max(leftBound, Math.min(rightBound, x));
  }

  /**
   * Immediate non-explosive paddle clamp during wall advance/retraction:
   * smoothly pins both `paddle.x` and `paddle.targetX` inside current bounds without any throw impulse!
   */
  public clampPaddleImmediate(paddle: { x: number; targetX: number; width: number; y: number }): void {
    paddle.x = this.clampPaddleX(paddle.x, paddle.width, paddle.y);
    paddle.targetX = this.clampPaddleX(paddle.targetX, paddle.width, paddle.y);
  }

  /**
   * Swept/CCD solid wall collision + minimal depenetration for balls & projectiles:
   * - Active from `inset > 0.12px` throughout `entering`, `holding`, and `retracting`!
   * - Pushes out ONLY the minimum necessary distance (`leftWall + radius + 0.5`) without adding wall slide velocity!
   * - Preserves exact base speed & enforces vertical floor (`|vy| >= speed * 0.34`) against horizontal loops!
   * - Enforces per-body debounce (`0.095s`) so sliding walls NEVER spam SoundDirector or double-reflect!
   */
  public resolveBodyWallCollision(
    body: { id?: number; x: number; y: number; vx: number; vy: number; radius: number; speed?: number },
    prevX = body.x,
    prevY = body.y,
    nowSec = this.simTimeSec
  ): WallBodyCollisionResult {
    const inset = this.getLeftWallX(body.y);
    const prevInset = this.getLeftWallX(prevY);
    const effectiveInset = Math.max(inset, prevInset);
    const leftWall = Math.max(2, inset);
    const rightWall = Math.min(this.arenaWidth - 2, this.arenaWidth - inset);
    const isNarrowed = this.walls.activeSolid && effectiveInset > WALL_DISMANTLE_EPSILON_PX;

    const hitLeft =
      body.x - body.radius <= leftWall ||
      (prevX - body.radius > leftWall && body.x - body.radius <= leftWall);
    const hitRight =
      body.x + body.radius >= rightWall ||
      (prevX + body.radius < rightWall && body.x + body.radius >= rightWall);

    if (!hitLeft && !hitRight) {
      return {
        collided: false,
        side: null,
        hitX: body.x,
        hitY: body.y,
        isNarrowedWall: false,
        shouldEmitAudio: false,
      };
    }

    const side: 'left' | 'right' = hitLeft ? 'left' : 'right';
    const hitX = side === 'left' ? leftWall : rightWall;
    const bodyId = body.id ?? -1;
    const lastHit = this.contactDebounceByBody[bodyId] ?? -999;
    const inDebounce = bodyId >= 0 && nowSec - lastHit < WALL_CONTACT_DEBOUNCE_SEC;

    // Minimal exact depenetration strictly outside inner wall face (ZERO explosive throw!)
    const targetSpeed = body.speed ?? (Math.hypot(body.vx, body.vy) || 420);
    if (side === 'left') {
      body.x = Math.min(rightWall - body.radius - 0.5, leftWall + body.radius + 0.5);
      if (body.vx < 0 || !inDebounce) {
        body.vx = Math.abs(body.vx);
      }
      if (isNarrowed && !inDebounce) this.walls.hitFlashLeft = 1.0;
    } else {
      body.x = Math.max(leftWall + body.radius + 0.5, rightWall - body.radius - 0.5);
      if (body.vx > 0 || !inDebounce) {
        body.vx = -Math.abs(body.vx);
      }
      if (isNarrowed && !inDebounce) this.walls.hitFlashRight = 1.0;
    }

    // Preserve exact base speed (never multiply speed during wall slide!) & prevent horizontal loop
    const mag = Math.hypot(body.vx, body.vy) || 1;
    let nvx = (body.vx / mag) * targetSpeed;
    let nvy = (body.vy / mag) * targetSpeed;
    const minAbsVy = targetSpeed * WALL_MIN_VERTICAL_RATIO;
    if (Math.abs(nvy) < minAbsVy) {
      const vySign = nvy >= 0 ? 1 : -1;
      nvy = vySign * minAbsVy;
      const remX = Math.sqrt(Math.max(1, targetSpeed * targetSpeed - nvy * nvy));
      nvx = side === 'left' ? remX : -remX;
    }
    body.vx = nvx;
    body.vy = nvy;

    if (!inDebounce && bodyId >= 0) {
      this.contactDebounceByBody[bodyId] = nowSec;
    }

    return {
      collided: true,
      side,
      hitX,
      hitY: body.y,
      isNarrowedWall: isNarrowed,
      shouldEmitAudio: !inDebounce,
    };
  }

  /**
   * Immediately resolves paddle clamping + gentle depenetration of all active balls right after
   * the wall advances/retracts each frame, preventing pinning or sudden throws!
   */
  public enforcePaddleAndBallsBounds(
    paddle: { x: number; targetX: number; width: number; y: number },
    balls: Array<{
      id: number;
      x: number;
      y: number;
      vx: number;
      vy: number;
      radius: number;
      speed: number;
      stuckToPaddle?: boolean;
    }>,
    nowSec = this.simTimeSec
  ): void {
    this.clampPaddleImmediate(paddle);
    if (!this.walls.activeSolid) return;
    for (const ball of balls) {
      if (ball.stuckToPaddle) continue;
      this.resolveBodyWallCollision(ball, ball.x, ball.y, nowSec);
    }
  }
}

/** Backward-compatible alias */
export const ArenaBoundsController = IshtarWallController;

export function stepChaosWalls(walls: ChaosWallsRuntime, dt: number, retracting = false): void {
  walls.pulse += dt;
  if (walls.hitFlashLeft > 0) walls.hitFlashLeft = Math.max(0, walls.hitFlashLeft - dt * 3.5);
  if (walls.hitFlashRight > 0) walls.hitFlashRight = Math.max(0, walls.hitFlashRight - dt * 3.5);

  walls.activeSolid = true;
  walls.wallState = retracting ? 'retracting' : 'entering';
  const desiredTarget = retracting ? 0 : walls.maxInsetPx;
  walls.targetInsetPx = desiredTarget;
  walls.targetLowerInsetPx = desiredTarget;
  const damped = smoothDampValue(
    walls.currentInsetPx,
    desiredTarget,
    walls.insetVelocity,
    walls.smoothTimeSec,
    walls.maxSlideSpeed,
    dt
  );
  walls.currentInsetPx = Math.max(0, Math.min(walls.maxInsetPx, damped.value));
  walls.insetVelocity = damped.velocity;
  walls.lowerInsetPx = walls.currentInsetPx;
  walls.lowerInsetVelocity = walls.insetVelocity;

  if (retracting && walls.currentInsetPx <= WALL_DISMANTLE_EPSILON_PX) {
    walls.currentInsetPx = 0;
    walls.lowerInsetPx = 0;
    walls.insetVelocity = 0;
    walls.lowerInsetVelocity = 0;
    walls.activeSolid = false;
    walls.wallState = 'inactive';
  }
}

export function solveChaosWallsSolidCollision(
  body: { x: number; y: number; vx: number; vy: number; radius: number; speed?: number },
  prevX: number,
  _prevY: number,
  walls: ChaosWallsRuntime,
  arenaWidth: number
): { collided: boolean; side: 'left' | 'right' | null; hitX: number; hitY: number } {
  if (!walls.activeSolid) {
    return { collided: false, side: null, hitX: body.x, hitY: body.y };
  }

  const inset = body.y >= walls.stepTransitionY
    ? Math.max(walls.currentInsetPx, walls.lowerInsetPx)
    : walls.currentInsetPx;
  if (inset <= WALL_DISMANTLE_EPSILON_PX) {
    return { collided: false, side: null, hitX: body.x, hitY: body.y };
  }

  const leftEdge = inset;
  const rightEdge = arenaWidth - inset;
  const targetSpeed = body.speed ?? (Math.hypot(body.vx, body.vy) || 420);

  if (body.x - body.radius <= leftEdge || (prevX - body.radius > leftEdge && body.x - body.radius <= leftEdge)) {
    body.x = Math.min(rightEdge - body.radius - 0.5, leftEdge + body.radius + 0.5);
    body.vx = Math.abs(body.vx);
    const mag = Math.hypot(body.vx, body.vy) || 1;
    body.vx = (body.vx / mag) * targetSpeed;
    body.vy = (body.vy / mag) * targetSpeed;
    walls.hitFlashLeft = 1.0;
    return { collided: true, side: 'left', hitX: leftEdge, hitY: body.y };
  }

  if (body.x + body.radius >= rightEdge || (prevX + body.radius < rightEdge && body.x + body.radius >= rightEdge)) {
    body.x = Math.max(leftEdge + body.radius + 0.5, rightEdge - body.radius - 0.5);
    body.vx = -Math.abs(body.vx);
    const mag = Math.hypot(body.vx, body.vy) || 1;
    body.vx = (body.vx / mag) * targetSpeed;
    body.vy = (body.vy / mag) * targetSpeed;
    walls.hitFlashRight = 1.0;
    return { collided: true, side: 'right', hitX: rightEdge, hitY: body.y };
  }

  return { collided: false, side: null, hitX: body.x, hitY: body.y };
}
