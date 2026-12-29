import aethelBossesJson from './data/aethelBosses.json';
import type {
  Ball,
  BallSkinId,
  Brick,
  CrownClockPhase,
  CrownClockRuntime,
  MagneticRailRuntime,
  MesopotamiaLayoutZones,
  MesopotamiaSubBossKind,
  MesopotamiaSubBossState,
  OrbitalWindowRuntime,
  StagedRefractionRuntime,
  VisibilityEclipseRuntime,
} from './types';

export const AETHEL_BOSSES_CONFIG = aethelBossesJson;
export const SOLIS_LOADOUT_PRESETS = aethelBossesJson.solisLoadout;

export type AethelSubBossKind = 'vaelen' | 'soryn' | 'kaelor' | 'nyra';
export type AethelCadenceEntityType = 'sub_boss' | 'archon_solis';

export interface AethelPowerCadenceProfile {
  entityType: AethelCadenceEntityType;
  hpRatio: number;
  intensity: number;
  cooldownMs: number;
  cooldownSec: number;
  triggerChance: number;
  minCooldownMs: number;
  maxConcurrentPowers: number;
  recheckOnSkipSec: number;
}

export function computeAethelLayoutZones(arenaHeight: number): MesopotamiaLayoutZones {
  const z = aethelBossesJson.layoutZones;
  return {
    bossTop: Math.round(arenaHeight * z.bossZone[0]),
    bossBottom: Math.round(arenaHeight * z.bossZone[1]),
    gapTop: Math.round(arenaHeight * z.gapZone[0]),
    gapBottom: Math.round(arenaHeight * z.gapZone[1]),
    blocksTop: Math.round(arenaHeight * z.blocksZone[0]),
    blocksBottom: Math.round(arenaHeight * z.blocksZone[1]),
    paddleTop: Math.round(arenaHeight * z.paddleZone[0]),
    paddleBottom: Math.round(arenaHeight * z.paddleZone[1]),
    minGap: z.minGapPx,
  };
}

export function validateAethelLayoutZones(
  zones: MesopotamiaLayoutZones,
  bossRectBottom: number,
  blocksRectTop: number
): { valid: boolean; reason?: string } {
  if (bossRectBottom > zones.bossBottom + 1) {
    return {
      valid: false,
      reason: `Aethel boss bottom (${bossRectBottom}) invades gapZone (${zones.bossBottom})`,
    };
  }
  if (blocksRectTop < zones.blocksTop - 1) {
    return {
      valid: false,
      reason: `Aethel blocks top (${blocksRectTop}) invades gapZone (${zones.blocksTop})`,
    };
  }
  if (bossRectBottom + zones.minGap > blocksRectTop) {
    return {
      valid: false,
      reason: `Aethel boss + minGap (${bossRectBottom + zones.minGap}) overlaps blocks (${blocksRectTop})`,
    };
  }
  return { valid: true };
}

/**
 * Pure `hpRatio`-only power cadence for Aethel Sub-Bosses (`Vaelen`, `Soryn`, `Kaelor`, `Nyra`)
 * and Final Boss (`Archon Solis`). NEVER scales by phase index!
 * Strictly enforces `minCooldownMs` and `maxConcurrentPowers === 1`.
 */
export function computeAethelPowerCadence(
  hpRatio: number,
  entityType: AethelCadenceEntityType
): AethelPowerCadenceProfile {
  const clampedHp = Math.max(0, Math.min(1, Number.isFinite(hpRatio) ? hpRatio : 1));
  const raw =
    entityType === 'archon_solis'
      ? aethelBossesJson.hpCadenceProfiles.archon_solis
      : aethelBossesJson.hpCadenceProfiles.sub_boss;

  const missingHp = 1 - clampedHp;
  const intensity = Math.pow(missingHp, raw.curveExponent);
  const rawCooldownMs = raw.startCooldownMs - (raw.startCooldownMs - raw.endCooldownMs) * intensity;
  const cooldownMs = Math.max(raw.minCooldownMs, Math.round(rawCooldownMs));
  const rawChance = raw.startTriggerChance + (raw.endTriggerChance - raw.startTriggerChance) * intensity;
  const triggerChance = Number(Math.max(0.1, Math.min(0.95, rawChance)).toFixed(4));

  return {
    entityType,
    hpRatio: clampedHp,
    intensity: Number(intensity.toFixed(4)),
    cooldownMs,
    cooldownSec: Number((cooldownMs / 1000).toFixed(3)),
    triggerChance,
    minCooldownMs: raw.minCooldownMs,
    maxConcurrentPowers: raw.maxConcurrentPowers,
    recheckOnSkipSec: raw.recheckOnSkipSec,
  };
}

export function getAethelSubBossTotalHp(kind: AethelSubBossKind): number {
  return aethelBossesJson.subBosses[kind].segments.reduce((acc, s) => acc + s.hp, 0);
}

export function createInitialAethelSubBossState(
  aethelKind: AethelSubBossKind,
  arenaWidth: number,
  arenaHeight: number
): MesopotamiaSubBossState {
  const zones = computeAethelLayoutZones(arenaHeight);
  const subCfg = aethelBossesJson.subBosses[aethelKind];
  const initialCadence = computeAethelPowerCadence(1.0, 'sub_boss');
  const mappedKind: MesopotamiaSubBossKind =
    aethelKind === 'vaelen'
      ? 'tiamat'
      : aethelKind === 'soryn'
        ? 'ishtar'
        : aethelKind === 'kaelor'
          ? 'gilgamesh'
          : 'pazuzu';

  return {
    kind: mappedKind,
    aethelKind,
    fsmState: 'idle',
    stateTimer: Math.max(3.4, initialCadence.cooldownSec * 0.48),
    stateDuration: Math.max(3.4, initialCadence.cooldownSec * 0.48),
    activeSegmentIndex: 0,
    segments: subCfg.segments.map((s, idx) => ({
      index: idx,
      label: s.label,
      hp: s.hp,
      maxHp: s.hp,
      color: s.color,
    })),
    zones,
    anchorX: arenaWidth * 0.5,
    anchorY: Math.round((zones.bossTop + zones.bossBottom) * 0.5),
    cycleIndex: 0,
    desertGale: null,
    ishtarStar: null,
    urukChains: null,
    chaosWalls: null,
    orbitalWindow: null,
    stagedRefraction: null,
    magneticRail: null,
    visibilityEclipse: null,
  };
}

// =========================================================================
// 1. VAELEN — JANELA DE ÓRBITA (Lateral Space-Warp Windows, ZERO Wall Narrowing!)
// =========================================================================

export function createVaelenOrbitalWindowRuntime(arenaHeight: number): OrbitalWindowRuntime {
  const cfg = aethelBossesJson.subBosses.vaelen.orbitalWindow;
  return {
    y: Math.round(arenaHeight * cfg.yRatio),
    halfHeight: cfg.halfHeight,
    thickness: cfg.thickness,
    reentryCooldownSec: cfg.reentryCooldownSec,
    bodyCooldowns: {},
    warpFlashLeft: 0,
    warpFlashRight: 0,
    pulse: 0,
  };
}

export function stepVaelenOrbitalWindow(win: OrbitalWindowRuntime, dt: number): void {
  win.pulse += dt;
  if (win.warpFlashLeft > 0) win.warpFlashLeft = Math.max(0, win.warpFlashLeft - dt * 3.4);
  if (win.warpFlashRight > 0) win.warpFlashRight = Math.max(0, win.warpFlashRight - dt * 3.4);
  for (const k of Object.keys(win.bodyCooldowns)) {
    const id = Number(k);
    const next = win.bodyCooldowns[id] - dt;
    if (next <= 0) delete win.bodyCooldowns[id];
    else win.bodyCooldowns[id] = next;
  }
}

/**
 * Warps a moving ball or projectile cleanly from one lateral edge of Vaelen's *Janela de Órbita*
 * to the opposite lateral edge while strictly preserving its vertical direction (`vy`) and velocity (`vx`)!
 * Prevents bounce reversal on the wall inside the window aperture.
 */
export function applyVaelenOrbitalWindow(
  body: { id: number; x: number; y: number; vx: number; vy: number; radius: number },
  win: OrbitalWindowRuntime,
  arenaWidth: number
): { warped: boolean; fromX: number; fromY: number; toX: number; toY: number } {
  if ((win.bodyCooldowns[body.id] ?? 0) > 0) {
    return { warped: false, fromX: body.x, fromY: body.y, toX: body.x, toY: body.y };
  }
  const inBand = body.y >= win.y - win.halfHeight && body.y <= win.y + win.halfHeight;
  if (!inBand) {
    return { warped: false, fromX: body.x, fromY: body.y, toX: body.x, toY: body.y };
  }

  const r = body.radius;
  const triggerMargin = r + win.thickness * 0.45;
  if (body.vx < 0 && body.x <= triggerMargin) {
    const fromX = 4;
    const fromY = body.y;
    body.x = arenaWidth - r - win.thickness * 0.55;
    win.bodyCooldowns[body.id] = win.reentryCooldownSec;
    win.warpFlashLeft = 1.0;
    win.warpFlashRight = 1.0;
    return { warped: true, fromX, fromY, toX: arenaWidth - 4, toY: body.y };
  }
  if (body.vx > 0 && body.x >= arenaWidth - triggerMargin) {
    const fromX = arenaWidth - 4;
    const fromY = body.y;
    body.x = r + win.thickness * 0.55;
    win.bodyCooldowns[body.id] = win.reentryCooldownSec;
    win.warpFlashLeft = 1.0;
    win.warpFlashRight = 1.0;
    return { warped: true, fromX, fromY, toX: 4, toY: body.y };
  }

  return { warped: false, fromX: body.x, fromY: body.y, toX: body.x, toY: body.y };
}

// =========================================================================
// 2. SORYN — REFRAÇÃO ESCALONADA (Delayed Secondary Pulse to Adjacent Brick!)
// =========================================================================

export function createSorynStagedRefractionRuntime(
  arenaWidth: number,
  arenaHeight: number
): StagedRefractionRuntime {
  const cfg = aethelBossesJson.subBosses.soryn.stagedRefraction;
  const y = Math.round(arenaHeight * cfg.yRatio);
  return {
    prisms: [
      { x: Math.round(arenaWidth * 0.24), y, radius: cfg.prismRadius, flash: 0 },
      { x: Math.round(arenaWidth * 0.76), y, radius: cfg.prismRadius, flash: 0 },
    ],
    pendingPulses: [],
    activeBeams: [],
    triggerCooldownByBrick: {},
    nextPulseId: 1,
    pulse: 0,
  };
}

/**
 * Queues a delayed secondary refraction pulse from a struck brick (or prism) to an adjacent
 * destructible brick (`dCol <= 2 && dRow <= 2`), with per-brick cooldown so there is NEVER a ball loop!
 */
export function queueSorynStagedPulse(
  runtime: StagedRefractionRuntime,
  sourceX: number,
  sourceY: number,
  bricks: Brick[],
  sourceBrick?: Brick | null
): boolean {
  const cfg = aethelBossesJson.subBosses.soryn.stagedRefraction;
  if (sourceBrick && (runtime.triggerCooldownByBrick[sourceBrick.id] ?? 0) > 0) {
    return false;
  }

  const candidates = bricks.filter((b) => {
    if (b.kind === 'obsidian' || b.hp <= 0) return false;
    if (sourceBrick && b.id === sourceBrick.id) return false;
    if (sourceBrick) {
      const dCol = Math.abs(b.col - sourceBrick.col);
      const dRow = Math.abs(b.row - sourceBrick.row);
      return dCol <= cfg.maxGridStep && dRow <= cfg.maxGridStep;
    }
    return true;
  });

  if (candidates.length === 0) return false;

  // Pick nearest adjacent destructible brick
  let best = candidates[0];
  let bestDist = Infinity;
  for (const c of candidates) {
    const cx = c.x + c.width * 0.5;
    const cy = c.y + c.height * 0.5;
    const d = Math.hypot(cx - sourceX, cy - sourceY);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }

  if (sourceBrick) {
    runtime.triggerCooldownByBrick[sourceBrick.id] = cfg.perBrickCooldownSec;
  }

  // Flash the nearest Soryn prism as the optical relay
  let nearestPrism = runtime.prisms[0];
  if (runtime.prisms.length > 1) {
    const d0 = Math.hypot(runtime.prisms[0].x - sourceX, runtime.prisms[0].y - sourceY);
    const d1 = Math.hypot(runtime.prisms[1].x - sourceX, runtime.prisms[1].y - sourceY);
    nearestPrism = d1 < d0 ? runtime.prisms[1] : runtime.prisms[0];
  }
  if (nearestPrism) nearestPrism.flash = 1.0;

  runtime.pendingPulses.push({
    id: runtime.nextPulseId++,
    fromX: sourceX,
    fromY: sourceY,
    toBrickId: best.id,
    toX: best.x + best.width * 0.5,
    toY: best.y + best.height * 0.5,
    delayRemaining: cfg.pulseDelaySec,
    totalDelay: cfg.pulseDelaySec,
    color: '#7DE8FF',
  });
  return true;
}

/**
 * Checks if a moving ball or projectile grazed one of Soryn's prisms (without looping!)
 * to trigger a staged secondary pulse onto the nearest brick.
 */
export function checkSorynPrismPass(
  body: { x: number; y: number; radius: number },
  runtime: StagedRefractionRuntime,
  bricks: Brick[]
): boolean {
  for (const prism of runtime.prisms) {
    if (prism.flash > 0.25) continue;
    const d = Math.hypot(body.x - prism.x, body.y - prism.y);
    if (d <= prism.radius + body.radius) {
      prism.flash = 1.0;
      return queueSorynStagedPulse(runtime, prism.x, prism.y, bricks, null);
    }
  }
  return false;
}

export function stepSorynStagedRefraction(
  runtime: StagedRefractionRuntime,
  dt: number,
  bricks: Brick[]
): Array<{ brick: Brick; fromX: number; fromY: number; toX: number; toY: number; damage: number }> {
  runtime.pulse += dt;
  for (const p of runtime.prisms) {
    if (p.flash > 0) p.flash = Math.max(0, p.flash - dt * 3.0);
  }
  for (const k of Object.keys(runtime.triggerCooldownByBrick)) {
    const id = Number(k);
    const next = runtime.triggerCooldownByBrick[id] - dt;
    if (next <= 0) delete runtime.triggerCooldownByBrick[id];
    else runtime.triggerCooldownByBrick[id] = next;
  }
  for (let i = runtime.activeBeams.length - 1; i >= 0; i--) {
    runtime.activeBeams[i].life -= dt;
    if (runtime.activeBeams[i].life <= 0) runtime.activeBeams.splice(i, 1);
  }

  const hits: Array<{
    brick: Brick;
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    damage: number;
  }> = [];
  const cfg = aethelBossesJson.subBosses.soryn.stagedRefraction;
  const brickMap = new Map(bricks.map((b) => [b.id, b]));

  for (let i = runtime.pendingPulses.length - 1; i >= 0; i--) {
    const p = runtime.pendingPulses[i];
    p.delayRemaining -= dt;
    const target = brickMap.get(p.toBrickId);
    if (target) {
      p.toX = target.x + target.width * 0.5;
      p.toY = target.y + target.height * 0.5;
    }
    if (p.delayRemaining <= 0) {
      runtime.pendingPulses.splice(i, 1);
      if (target && target.kind !== 'obsidian' && target.hp > 0) {
        runtime.activeBeams.push({
          fromX: p.fromX,
          fromY: p.fromY,
          toX: p.toX,
          toY: p.toY,
          life: 0.34,
          maxLife: 0.34,
          color: p.color,
        });
        hits.push({
          brick: target,
          fromX: p.fromX,
          fromY: p.fromY,
          toX: p.toX,
          toY: p.toY,
          damage: cfg.secondaryDamage,
        });
      }
    }
  }

  return hits;
}

// =========================================================================
// 3. KAELOR — TRILHO MAGNÉTICO (Short-Window Top/Lateral Gentle Magnetic Nodes!)
// =========================================================================

export function createKaelorMagneticRailRuntime(
  arenaWidth: number,
  arenaHeight: number,
  cycleIndex = 0
): MagneticRailRuntime {
  const cfg = aethelBossesJson.subBosses.kaelor.magneticRail;
  const sideY = Math.round(arenaHeight * cfg.yRatio);
  const altTop = cycleIndex % 2 === 1;
  const nodes = altTop
    ? [
        {
          id: 1,
          x: Math.round(arenaWidth * 0.28),
          y: Math.round(arenaHeight * 0.27),
          polarity: 'north' as const,
          radius: cfg.nodeRadius,
          pullAccel: cfg.pullAccel,
          flash: 0,
        },
        {
          id: 2,
          x: Math.round(arenaWidth * 0.72),
          y: Math.round(arenaHeight * 0.27),
          polarity: 'south' as const,
          radius: cfg.nodeRadius,
          pullAccel: cfg.pullAccel,
          flash: 0,
        },
      ]
    : [
        {
          id: 1,
          x: 24,
          y: sideY,
          polarity: 'north' as const,
          radius: cfg.nodeRadius,
          pullAccel: cfg.pullAccel,
          flash: 0,
        },
        {
          id: 2,
          x: arenaWidth - 24,
          y: sideY,
          polarity: 'south' as const,
          radius: cfg.nodeRadius,
          pullAccel: cfg.pullAccel,
          flash: 0,
        },
      ];

  return {
    nodes,
    minVerticalVelocityRatio: cfg.minVerticalVelocityRatio,
    pulse: 0,
  };
}

export function stepKaelorMagneticRail(rail: MagneticRailRuntime, dt: number): void {
  rail.pulse += dt;
  for (const n of rail.nodes) {
    if (n.flash > 0) n.flash = Math.max(0, n.flash - dt * 2.8);
  }
}

/**
 * Smooth, bounded magnetic pull from Kaelor's mounted rail nodes (zero chain traps, zero paddle inversion!).
 * Preserves exact base speed & vertical velocity floor for balls and gently bends player projectiles.
 */
export function applyKaelorMagneticRail(
  body: { x: number; y: number; vx: number; vy: number; speed?: number },
  rail: MagneticRailRuntime,
  dt: number
): boolean {
  let affected = false;
  const baseSpeed = body.speed || Math.hypot(body.vx, body.vy) || 440;
  let nvx = body.vx;
  let nvy = body.vy;

  for (const node of rail.nodes) {
    const dx = node.x - body.x;
    const dy = node.y - body.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 18 || dist > node.radius) continue;

    const falloff = 1 - dist / node.radius;
    const force = node.pullAccel * (0.35 + 0.65 * falloff);
    nvx += (dx / dist) * force * dt;
    nvy += (dy / dist) * force * dt;
    node.flash = Math.max(node.flash, 0.55);
    affected = true;
  }

  if (!affected) return false;

  const mag = Math.hypot(nvx, nvy) || 1;
  nvx = (nvx / mag) * baseSpeed;
  nvy = (nvy / mag) * baseSpeed;
  const minAbsVy = baseSpeed * rail.minVerticalVelocityRatio;
  if (Math.abs(nvy) < minAbsVy) {
    const vySign = nvy >= 0 ? 1 : -1;
    nvy = vySign * minAbsVy;
    nvx = (nvx >= 0 ? 1 : -1) * Math.sqrt(Math.max(1, baseSpeed * baseSpeed - nvy * nvy));
  }

  body.vx = nvx;
  body.vy = nvy;
  return true;
}

// =========================================================================
// 4. NYRA — ECLIPSE DE VISIBILIDADE (Block Outline Penumbra + Ball Sonar Ping!)
// =========================================================================

export function createNyraVisibilityEclipseRuntime(): VisibilityEclipseRuntime {
  const cfg = aethelBossesJson.subBosses.nyra.visibilityEclipse;
  return {
    eclipseIntensity: 0,
    targetIntensity: 1,
    penumbraMinAlpha: cfg.penumbraMinAlpha,
    pings: [],
    pingTimer: 0.15,
    pingIntervalSec: cfg.pingIntervalSec,
    pingMaxRadius: cfg.pingMaxRadius,
    pingDurationSec: cfg.pingDurationSec,
    smoothLerpRate: cfg.smoothLerpRate,
    pulse: 0,
  };
}

export function emitNyraBallPing(runtime: VisibilityEclipseRuntime, x: number, y: number): void {
  runtime.pings.push({
    x,
    y,
    radius: 12,
    maxRadius: runtime.pingMaxRadius,
    life: runtime.pingDurationSec,
    maxLife: runtime.pingDurationSec,
  });
}

export function stepNyraVisibilityEclipse(
  runtime: VisibilityEclipseRuntime,
  dt: number,
  balls: Array<Pick<Ball, 'x' | 'y' | 'stuckToPaddle'>>
): boolean {
  runtime.pulse += dt;
  runtime.eclipseIntensity +=
    (runtime.targetIntensity - runtime.eclipseIntensity) * Math.min(1, dt * runtime.smoothLerpRate);

  let pinged = false;
  runtime.pingTimer -= dt;
  if (runtime.pingTimer <= 0 && runtime.targetIntensity > 0.2) {
    runtime.pingTimer = runtime.pingIntervalSec;
    for (const b of balls) {
      if (!b.stuckToPaddle) {
        emitNyraBallPing(runtime, b.x, b.y);
        pinged = true;
      }
    }
  }

  for (let i = runtime.pings.length - 1; i >= 0; i--) {
    const p = runtime.pings[i];
    p.life -= dt;
    if (p.life <= 0) {
      runtime.pings.splice(i, 1);
      continue;
    }
    const prog = 1 - p.life / Math.max(0.01, p.maxLife);
    p.radius = 12 + (p.maxRadius - 12) * (1 - Math.pow(1 - prog, 2));
  }

  return pinged;
}

/**
 * Computes the visual opacity/reveal factor `[penumbraMinAlpha..1.0]` for a brick during Nyra's
 * *Eclipse de Visibilidade*. Bricks near an expanding ball ping wave snap back to full crisp illumination!
 */
export function computeBrickVisibilityAlpha(
  brick: Pick<Brick, 'x' | 'y' | 'width' | 'height' | 'hitFlash'>,
  runtime: VisibilityEclipseRuntime | null | undefined
): number {
  if (!runtime || runtime.eclipseIntensity <= 0.02) return 1;
  const baseDim = 1 - runtime.eclipseIntensity * (1 - runtime.penumbraMinAlpha);
  const bx = brick.x + brick.width * 0.5;
  const by = brick.y + brick.height * 0.5;

  let reveal = brick.hitFlash > 0.1 ? 0.85 : 0;
  for (const ping of runtime.pings) {
    const dist = Math.hypot(bx - ping.x, by - ping.y);
    const fade = Math.max(0, ping.life / Math.max(0.01, ping.maxLife));
    if (dist <= ping.radius + 26) {
      const bandBoost = dist >= ping.radius - 48 ? 1.0 : 0.72;
      reveal = Math.max(reveal, bandBoost * Math.min(1, fade * 1.45));
    }
  }

  return Math.max(runtime.penumbraMinAlpha, Math.min(1, baseDim + (1 - baseDim) * reveal));
}

// =========================================================================
// 5. ARCHON SOLIS — RELÓGIO DE COROA (Alternates Bricks Between Solar & Umbra!)
// =========================================================================

export function createInitialCrownClockRuntime(): CrownClockRuntime {
  const cfg = aethelBossesJson.finalBoss.crownClock;
  return {
    fsmState: 'idle',
    phase: 'solar',
    clockAngle: 0,
    timer: cfg.cooldownStartSec * 0.55,
    duration: cfg.cooldownStartSec * 0.55,
    pulse: 0,
    shiftFlash: 0,
    brickStates: {},
    umbraShieldedHits: {},
  };
}

/**
 * Assigns every remaining destructible brick to either `'solar'` (golden, bonus Drachma sparks)
 * or `'umbra'` (eclipsed obsidian-violet armor that absorbs 1st normal hit) in alternating
 * radial/columnar bands driven by the Crown Clock phase — NEVER moves or reorganizes bricks!
 */
export function assignCrownClockBrickPhases(
  clock: CrownClockRuntime,
  bricks: Brick[],
  phase: CrownClockPhase
): { solarCount: number; umbraCount: number } {
  clock.phase = phase;
  clock.brickStates = {};
  clock.umbraShieldedHits = {};
  let solarCount = 0;
  let umbraCount = 0;

  for (const b of bricks) {
    if (b.kind === 'obsidian') continue;
    const isEvenBand = (b.col + b.row) % 2 === 0;
    const assigned: CrownClockPhase =
      phase === 'solar' ? (isEvenBand ? 'solar' : 'umbra') : isEvenBand ? 'umbra' : 'solar';
    clock.brickStates[b.id] = assigned;
    if (assigned === 'solar') solarCount++;
    else umbraCount++;
  }

  return { solarCount, umbraCount };
}

/**
 * Evaluates damage against a brick under Archon Solis's *Relógio de Coroa*:
 * - `'solar'`: full damage (`+0` penalty) + chance to shed bonus Drachma sparks!
 * - `'umbra'`: absorbs the 1st normal ball/laser hit (`effectiveDamage = 0`, marks brick's Umbra veil cracked!)
 *   unless pierced by Fireball or Aethel's `Eco de Órbita`. Subsequent hits damage normally!
 */
export function evaluateCrownClockBrickHit(
  brick: Pick<Brick, 'id' | 'kind'>,
  rawDamage: number,
  clock: CrownClockRuntime | null | undefined,
  opts: { isFireball?: boolean; isOrbitEcho?: boolean } = {}
): {
  phase: CrownClockPhase | null;
  effectiveDamage: number;
  umbraAbsorbed: boolean;
  solarBonusSpark: boolean;
} {
  if (!clock || clock.fsmState !== 'active' || brick.kind === 'obsidian') {
    return {
      phase: null,
      effectiveDamage: rawDamage,
      umbraAbsorbed: false,
      solarBonusSpark: false,
    };
  }
  const phase = clock.brickStates[brick.id] ?? null;
  if (!phase) {
    return {
      phase: null,
      effectiveDamage: rawDamage,
      umbraAbsorbed: false,
      solarBonusSpark: false,
    };
  }
  if (phase === 'solar') {
    return {
      phase: 'solar',
      effectiveDamage: rawDamage,
      umbraAbsorbed: false,
      solarBonusSpark: true,
    };
  }

  // Umbra phase: absorbs 1st normal hit unless pierced by Fireball or Eco de Órbita
  const pierces = Boolean(opts.isFireball || opts.isOrbitEcho);
  if (!pierces && !clock.umbraShieldedHits[brick.id]) {
    clock.umbraShieldedHits[brick.id] = true;
    return {
      phase: 'umbra',
      effectiveDamage: 0,
      umbraAbsorbed: true,
      solarBonusSpark: false,
    };
  }

  return {
    phase: 'umbra',
    effectiveDamage: rawDamage,
    umbraAbsorbed: false,
    solarBonusSpark: false,
  };
}

// =========================================================
// SOLIS PADDLE & AETHEL CORE ORB LOADOUT PARAMS (0..5 Scale)
// =========================================================

export interface SolisPaddleParams {
  level: number;
  convergencePull: number;
  chargeRequired: number;
  cooldownMs: number;
  allowExpand: false;
}

export interface AethelOrbParams {
  level: number;
  orbitEchoChance: number;
  orbitEchoBonusDamage: number;
  cooldownMs: number;
  duplicatesMardukBottomSave: false;
}

export function getSolisPaddleParams(level: number): SolisPaddleParams {
  const cfg = aethelBossesJson.solisLoadout.solis_paddle_theme;
  const lvl = Math.max(0, Math.min(5, Math.round(level)));
  const t = lvl / 5;
  return {
    level: lvl,
    convergencePull: Number(
      (cfg.convergencePullBase + (cfg.convergencePullMax - cfg.convergencePullBase) * t).toFixed(3)
    ),
    chargeRequired: Math.max(
      cfg.minChargeMax,
      Math.round(cfg.baseChargeMax - t * (cfg.baseChargeMax - cfg.minChargeMax))
    ),
    cooldownMs: cfg.cooldownMs,
    allowExpand: false,
  };
}

export function getAethelOrbParams(level: number): AethelOrbParams {
  const cfg = aethelBossesJson.solisLoadout.aethel_orb_theme;
  const lvl = Math.max(0, Math.min(5, Math.round(level)));
  const t = lvl / 5;
  return {
    level: lvl,
    orbitEchoChance: Number(
      (cfg.orbitEchoChanceBase + (cfg.orbitEchoChanceMax - cfg.orbitEchoChanceBase) * t).toFixed(3)
    ),
    orbitEchoBonusDamage: cfg.orbitEchoBonusDamage,
    cooldownMs: Math.round(cfg.cooldownMsBase - (cfg.cooldownMsBase - cfg.cooldownMsMin) * t),
    duplicatesMardukBottomSave: false,
  };
}

export interface AethelOrbitEchoResult {
  triggered: boolean;
  bonusDamage: number;
}

/**
 * **Passiva da Bola Núcleo de Aethel — Eco de Órbita (`evaluateAethelOrbitEcho`)**:
 * - Triggers ONLY on armored/multi-HP bricks (`brick.maxHp >= 2`, non-obsidian) when `selectedBall === 'aethel'`.
 * - Enforces per-ball `cooldownMs` (`2200ms -> 1100ms` across Lv.0..5) and moderate chance (`18% -> 42%`).
 * - NEVER duplicates Marduk's bottom-line save!
 */
export function evaluateAethelOrbitEcho(
  ball: Pick<Ball, 'id'>,
  brick: Pick<Brick, 'kind' | 'maxHp'>,
  ctx: {
    selectedBall: BallSkinId;
    orbLevel: number;
    nowMs: number;
    cooldownByBallMs: Record<number, number>;
    rng?: () => number;
  }
): AethelOrbitEchoResult {
  if (ctx.selectedBall !== 'aethel' || brick.kind === 'obsidian' || brick.maxHp < 2) {
    return { triggered: false, bonusDamage: 0 };
  }
  const params = getAethelOrbParams(ctx.orbLevel);
  const lastMs = ctx.cooldownByBallMs[ball.id] ?? -999999;
  if (ctx.nowMs - lastMs < params.cooldownMs) {
    return { triggered: false, bonusDamage: 0 };
  }
  const roll = (ctx.rng ?? Math.random)();
  if (roll >= params.orbitEchoChance) {
    return { triggered: false, bonusDamage: 0 };
  }
  ctx.cooldownByBallMs[ball.id] = ctx.nowMs;
  return { triggered: true, bonusDamage: params.orbitEchoBonusDamage };
}
