export interface BossHitboxRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface SweptBallInput {
  ballId: number;
  prevX: number;
  prevY: number;
  nextX: number;
  nextY: number;
  vx: number;
  vy: number;
  radius: number;
  speed: number;
}

export interface BossCollisionResult {
  collided: boolean;
  /** True only when contact debounce / segment i-frame allows applying 1 valid hit */
  shouldApplyDamage: boolean;
  resolvedX: number;
  resolvedY: number;
  resolvedVx: number;
  resolvedVy: number;
  hitX: number;
  hitY: number;
  normalX: number;
  normalY: number;
}

export const BOSS_CONTACT_DEBOUNCE_SEC = 0.1; // 100ms invulnerability window (within 0.08s–0.12s spec)

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Liang-Barsky swept segment vs expanded AABB intersection.
 * Returns earliest impact time `t ∈ [0, 1]` and outward unit normal `(nx, ny)`, or null if no hit.
 */
function intersectSweptExpandedAabb(
  x0: number,
  y0: number,
  dx: number,
  dy: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number
): { t: number; nx: number; ny: number } | null {
  let tEnter = 0;
  let tExit = 1;
  let hitNx = 0;
  let hitNy = 0;

  // X slab
  if (Math.abs(dx) < 1e-8) {
    if (x0 < minX || x0 > maxX) return null;
  } else {
    const invDx = 1 / dx;
    let t1 = (minX - x0) * invDx;
    let t2 = (maxX - x0) * invDx;
    let nx = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      nx = 1;
    }
    if (t1 > tEnter) {
      tEnter = t1;
      hitNx = nx;
      hitNy = 0;
    }
    tExit = Math.min(tExit, t2);
    if (tEnter > tExit) return null;
  }

  // Y slab
  if (Math.abs(dy) < 1e-8) {
    if (y0 < minY || y0 > maxY) return null;
  } else {
    const invDy = 1 / dy;
    let t1 = (minY - y0) * invDy;
    let t2 = (maxY - y0) * invDy;
    let ny = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      ny = 1;
    }
    if (t1 > tEnter) {
      tEnter = t1;
      hitNx = 0;
      hitNy = ny;
    }
    tExit = Math.min(tExit, t2);
    if (tEnter > tExit) return null;
  }

  if (tEnter < 0 || tEnter > 1) return null;
  return { t: tEnter, nx: hitNx, ny: hitNy };
}

/**
 * Solid Swept CCD Boss/Sub-Boss Collision Solver:
 * - Prevents pass-through and tunneling even at extreme ball speeds (4–6x base speed)
 * - Blocks the Orb from passing over/getting trapped above or inside the boss
 * - Reflects velocity strictly outward and repositions the ball onto the outer boundary
 * - Enforces per-ball & segment invulnerability debounce (`0.10s`) so a single pass yields strictly 1 hit!
 */
export function solveBossSolidCollision(
  input: SweptBallInput,
  bossRect: BossHitboxRect,
  debounceMap: Record<number, number>,
  segmentInvulnTimer: number,
  nowSec: number,
  debounceSec = BOSS_CONTACT_DEBOUNCE_SEC
): BossCollisionResult {
  const { ballId, prevX, prevY, nextX, nextY, radius, speed } = input;
  const eps = 1.5;

  const expLeft = bossRect.left - radius;
  const expRight = bossRect.right + radius;
  const expTop = bossRect.top - radius;
  const expBottom = bossRect.bottom + radius;

  const dx = nextX - prevX;
  const dy = nextY - prevY;

  let collided = false;
  let nx = 0;
  let ny = 1;
  let impactX = nextX;
  let impactY = nextY;

  // Case 1: Ball already overlaps expanded AABB at start or end (e.g., boss glided into ball)
  const startsInside =
    prevX >= expLeft && prevX <= expRight && prevY >= expTop && prevY <= expBottom;
  const endsInside =
    nextX >= expLeft && nextX <= expRight && nextY >= expTop && nextY <= expBottom;

  if (!startsInside) {
    const swept = intersectSweptExpandedAabb(
      prevX,
      prevY,
      dx,
      dy,
      expLeft,
      expRight,
      expTop,
      expBottom
    );
    if (swept) {
      collided = true;
      impactX = prevX + dx * swept.t;
      impactY = prevY + dy * swept.t;
      nx = swept.nx;
      ny = swept.ny;
    }
  }

  if (!collided && (startsInside || endsInside)) {
    collided = true;
    const refX = endsInside ? nextX : prevX;
    const refY = endsInside ? nextY : prevY;
    const penLeft = Math.abs(refX - expLeft);
    const penRight = Math.abs(expRight - refX);
    const penTop = Math.abs(refY - expTop);
    const penBottom = Math.abs(expBottom - refY);
    const minPen = Math.min(penLeft, penRight, penTop, penBottom);

    if (minPen === penBottom) {
      nx = 0;
      ny = 1;
    } else if (minPen === penTop) {
      nx = 0;
      ny = -1;
    } else if (minPen === penLeft) {
      nx = -1;
      ny = 0;
    } else {
      nx = 1;
      ny = 0;
    }
    impactX = refX;
    impactY = refY;
  }

  if (!collided) {
    return {
      collided: false,
      shouldApplyDamage: false,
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

  // Fallback normal if degenerate (0,0)
  if (nx === 0 && ny === 0) {
    const cx = (bossRect.left + bossRect.right) * 0.5;
    const cy = (bossRect.top + bossRect.bottom) * 0.5;
    const ox = impactX - cx;
    const oy = impactY - cy;
    const olen = Math.hypot(ox, oy) || 1;
    nx = ox / olen;
    ny = oy / olen;
  }

  // Reposition ball strictly onto the outer collision boundary (never trapped inside!)
  let resolvedX = impactX;
  let resolvedY = impactY;
  if (nx < 0) resolvedX = expLeft - eps;
  else if (nx > 0) resolvedX = expRight + eps;
  if (ny < 0) resolvedY = expTop - eps;
  else if (ny > 0) resolvedY = expBottom + eps;

  // Reflect velocity strictly outward along collision normal
  let rvx = input.vx;
  let rvy = input.vy;
  const dot = rvx * nx + rvy * ny;
  if (dot < 0) {
    rvx -= 2 * dot * nx;
    rvy -= 2 * dot * ny;
  } else {
    // Ball was pushed into by moving boss — guarantee outward velocity sign
    if (nx !== 0) rvx = Math.sign(nx) * Math.max(Math.abs(rvx), speed * 0.35);
    if (ny !== 0) rvy = Math.sign(ny) * Math.max(Math.abs(rvy), speed * 0.35);
  }

  // Prevent cheap upward bounce trapping above boss's top edge (force decisive downward deflection on top contact)
  if (ny < 0 && bossRect.top <= 72) {
    rvy = Math.abs(rvy) || speed * 0.45;
    resolvedY = expBottom + eps;
    ny = 1;
  }

  // Preserve exact ball speed magnitude
  const mag = Math.hypot(rvx, rvy) || 1;
  rvx = (rvx / mag) * speed;
  rvy = (rvy / mag) * speed;

  // Enforce minimum vertical component so the ball never gets locked horizontally
  const minVy = speed * 0.24;
  if (Math.abs(rvy) < minVy) {
    rvy = (rvy >= 0 ? 1 : -1) * minVy;
    const nextAbsVx = Math.sqrt(Math.max(1, speed * speed - rvy * rvy));
    rvx = (rvx >= 0 ? 1 : -1) * nextAbsVx;
  }

  // Exact contact point on the solid boss boundary for sparks & hit VFX
  const hitX = clamp(impactX, bossRect.left, bossRect.right);
  const hitY = clamp(impactY, bossRect.top, bossRect.bottom);

  // Per-ball contact debounce + segment i-frame guarantee strictly 1 hit per valid contact!
  const ballBlocked = (debounceMap[ballId] ?? -999) > nowSec;
  const segBlocked = segmentInvulnTimer > 0;
  const shouldApplyDamage = !ballBlocked && !segBlocked;
  if (shouldApplyDamage) {
    debounceMap[ballId] = nowSec + debounceSec;
  }

  return {
    collided: true,
    shouldApplyDamage,
    resolvedX,
    resolvedY,
    resolvedVx: rvx,
    resolvedVy: rvy,
    hitX,
    hitY,
    normalX: nx,
    normalY: ny,
  };
}
