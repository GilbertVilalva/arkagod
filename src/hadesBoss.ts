import hadesConfigJson from './data/hadesSubBoss.json';
import type {
  Brick,
  HadesBossState,
  HadesLayoutZones,
  HadesRiftNode,
  HadesRiftPair,
  HadesStateName,
} from './types';

export interface HadesLayoutValidationResult {
  valid: boolean;
  hadesBottom: number;
  blocksTop: number;
  blocksBottom: number;
  requiredMinGap: number;
  actualGap: number;
  adjustedStartY: number;
  maxRowsAllowed: number;
  reason?: string;
}

export interface RectBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export const HADES_SUB_BOSS_CONFIG = hadesConfigJson;

export function computeHadesLayoutZones(arenaHeight: number): HadesLayoutZones {
  const z = hadesConfigJson.layoutZones;
  return {
    hadesTop: Math.round(arenaHeight * z.hadesZone.topRatio),
    hadesBottom: Math.round(arenaHeight * z.hadesZone.bottomRatio),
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
 * Mandatory load-time anti-overlap validator for Hades (`gre_sub_hades`):
 * 1) Hades stays strictly inside hadesZone (0%..24%)
 * 2) gapZone (24%..30%) stays 100% empty (`hadesRect.bottom + minGap <= blocksRect.top`)
 * 3) All bricks stay strictly inside blocksZone (30%..64%)
 */
export function validateHadesLayoutZones(
  arenaHeight: number,
  hadesRect: { top: number; bottom: number },
  blocksRect: { top: number; bottom: number },
  rowStep: number
): HadesLayoutValidationResult {
  const zones = computeHadesLayoutZones(arenaHeight);
  const clampedHadesBottom = Math.min(hadesRect.bottom, zones.hadesBottom);
  const requiredTop = Math.max(zones.blocksTop, clampedHadesBottom + zones.minGap);
  const availableBlocksH = Math.max(rowStep, zones.blocksBottom - requiredTop);
  const maxRowsAllowed = Math.max(1, Math.floor(availableBlocksH / rowStep));
  const actualGap = blocksRect.top - hadesRect.bottom;

  const hadesInside = hadesRect.top >= zones.hadesTop && hadesRect.bottom <= zones.hadesBottom;
  const gapOk = hadesRect.bottom + zones.minGap <= blocksRect.top;
  const blocksInside =
    blocksRect.top >= zones.blocksTop && blocksRect.bottom <= zones.blocksBottom;

  const valid = hadesInside && gapOk && blocksInside;
  let reason: string | undefined;
  if (!hadesInside) {
    reason = `hadesRect [${hadesRect.top}..${hadesRect.bottom}] exceeded hadesZone [${zones.hadesTop}..${zones.hadesBottom}]`;
  } else if (!gapOk) {
    reason = `gap violation: hadesBottom(${hadesRect.bottom}) + minGap(${zones.minGap}) > blocksTop(${blocksRect.top})`;
  } else if (!blocksInside) {
    reason = `blocksRect [${blocksRect.top}..${blocksRect.bottom}] exceeded blocksZone [${zones.blocksTop}..${zones.blocksBottom}]`;
  }

  return {
    valid,
    hadesBottom: hadesRect.bottom,
    blocksTop: blocksRect.top,
    blocksBottom: blocksRect.bottom,
    requiredMinGap: zones.minGap,
    actualGap,
    adjustedStartY: requiredTop,
    maxRowsAllowed,
    reason,
  };
}

function circleIntersectsRect(
  cx: number,
  cy: number,
  radius: number,
  rect: RectBounds,
  pad = 0
): boolean {
  const left = rect.left - pad;
  const right = rect.right + pad;
  const top = rect.top - pad;
  const bottom = rect.bottom + pad;
  const closestX = Math.max(left, Math.min(cx, right));
  const closestY = Math.max(top, Math.min(cy, bottom));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= radius * radius;
}

/**
 * Controlled Random Rift Pair Spawner (`spawnRandomRiftPair`):
 * Randomly picks `(x, y)` coordinates for Rift A and Rift B strictly inside the safe open corridor
 * between `blocksZone.bottom` (64%) and `paddleZone.top` (84%), enforcing:
 * 1) Zero overlap with `hadesZone` (0%..24%), `blocksZone` (30%..64%), actual bricks, or `paddleZone` (84%..92%)
 * 2) Safe margin from left & right arena walls
 * 3) Minimum Euclidean separation (`minDistanceBetweenRifts`) between Rift A and Rift B
 */
export function spawnRandomRiftPair(
  arenaWidth: number,
  arenaHeight: number,
  options?: {
    bricks?: Brick[];
    hadesRect?: RectBounds;
    paddleRect?: RectBounds;
    rng?: () => number;
  }
): HadesRiftPair {
  const zones = computeHadesLayoutZones(arenaHeight);
  const cfg = hadesConfigJson.erebusRifts;
  const rng = options?.rng ?? Math.random;
  const radius = cfg.riftRadius;
  const sideMargin = Math.max(cfg.horizontalEdgeMargin, radius + 16);

  // Strictly inside the safe open corridor below blocksZone (64%) and above paddleZone (84%)
  const minX = sideMargin;
  const maxX = Math.max(minX + 10, arenaWidth - sideMargin);
  const minY = zones.blocksBottom + Math.max(cfg.verticalCorridorPadding, radius + 6);
  const maxY = Math.max(
    minY + 8,
    zones.paddleTop - Math.max(cfg.verticalCorridorPadding, radius + 12)
  );

  const bricks = options?.bricks ?? [];
  const hadesZoneRect: RectBounds = options?.hadesRect ?? {
    left: 0,
    right: arenaWidth,
    top: zones.hadesTop,
    bottom: zones.hadesBottom,
  };
  const blocksZoneRect: RectBounds = {
    left: 0,
    right: arenaWidth,
    top: zones.blocksTop,
    bottom: zones.blocksBottom,
  };
  const paddleZoneRect: RectBounds = options?.paddleRect ?? {
    left: 0,
    right: arenaWidth,
    top: zones.paddleTop,
    bottom: zones.paddleBottom,
  };

  const isPointClear = (x: number, y: number): boolean => {
    if (x < minX || x > maxX || y < minY || y > maxY) return false;
    if (circleIntersectsRect(x, y, radius, hadesZoneRect, 6)) return false;
    if (circleIntersectsRect(x, y, radius, blocksZoneRect, 4)) return false;
    if (circleIntersectsRect(x, y, radius, paddleZoneRect, 8)) return false;
    for (const b of bricks) {
      if (
        circleIntersectsRect(
          x,
          y,
          radius,
          { left: b.x, right: b.x + b.width, top: b.y, bottom: b.y + b.height },
          6
        )
      ) {
        return false;
      }
    }
    return true;
  };

  let bestA: HadesRiftNode | null = null;
  let bestB: HadesRiftNode | null = null;
  let bestDist = -1;

  for (let attempt = 0; attempt < cfg.maxPlacementAttempts; attempt++) {
    const ax = Math.round(minX + rng() * (maxX - minX));
    const ay = Math.round(minY + rng() * (maxY - minY));
    if (!isPointClear(ax, ay)) continue;

    const bx = Math.round(minX + rng() * (maxX - minX));
    const by = Math.round(minY + rng() * (maxY - minY));
    if (!isPointClear(bx, by)) continue;

    const dist = Math.hypot(bx - ax, by - ay);
    if (dist > bestDist) {
      bestDist = dist;
      bestA = { id: 'A', x: ax, y: ay, radius };
      bestB = { id: 'B', x: bx, y: by, radius };
    }
    if (dist >= cfg.minDistanceBetweenRifts) {
      break;
    }
  }

  // Deterministic safe fallback inside the open corridor if random draws were tight
  const midY = Math.round((minY + maxY) / 2);
  const riftA: HadesRiftNode = bestA ?? {
    id: 'A',
    x: Math.round(minX + (maxX - minX) * 0.2),
    y: midY,
    radius,
  };
  const riftB: HadesRiftNode = bestB ?? {
    id: 'B',
    x: Math.round(minX + (maxX - minX) * 0.8),
    y: midY,
    radius,
  };

  return {
    riftA,
    riftB,
    pulse: 0,
    teleportFlashA: 0,
    teleportFlashB: 0,
    ballCooldowns: {},
  };
}

export function createInitialHadesState(arenaWidth: number, arenaHeight: number): HadesBossState {
  const zones = computeHadesLayoutZones(arenaHeight);
  const cfg = hadesConfigJson.erebusRifts;
  const segments = hadesConfigJson.segments.map((s) => ({
    index: s.index,
    label: s.label,
    hp: s.hp,
    maxHp: s.hp,
    color: s.color,
  }));

  const centerY = Math.round(zones.hadesTop + (zones.hadesBottom - zones.hadesTop) * 0.5);

  return {
    fsmState: 'idle',
    stateTimer: cfg.switchIntervalSec,
    stateDuration: cfg.switchIntervalSec,
    activeSegmentIndex: 0,
    segments,
    zones,
    anchorX: arenaWidth * 0.5,
    anchorY: centerY,
    rifts: null,
  };
}

export function getHadesTotalHp(hades: HadesBossState): { hp: number; maxHp: number } {
  let hp = 0;
  let maxHp = 0;
  for (const seg of hades.segments) {
    hp += Math.max(0, seg.hp);
    maxHp += seg.maxHp;
  }
  return { hp, maxHp };
}

export function isHadesRiftState(state: HadesStateName): boolean {
  return state === 'rift_telegraph' || state === 'rift_active';
}
