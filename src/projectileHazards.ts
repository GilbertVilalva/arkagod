import {
  applyKaelorMagneticRail,
  applyVaelenOrbitalWindow,
  queueSorynStagedPulse,
  type SorynBossTarget,
} from './aethelBosses';
import { solveAthenaShieldSolidCollision } from './athenaBoss';
import { deflectBallByConcaveArc } from './irisBoss';
import {
  applyIshtarGravityField,
  applyPazuzuSandstormDrag,
  interceptProjectileWithUrukChains,
  solveChaosWallsSolidCollision,
} from './mesopotamiaBosses';
import type {
  AthenaShieldOrientation,
  AthenaShieldRuntime,
  Brick,
  ChaosWallsRuntime,
  DesertGaleRuntime,
  HadesRiftPair,
  IrisConcaveArcGeometry,
  IshtarStarRuntime,
  MagneticRailRuntime,
  OrbitalWindowRuntime,
  StagedRefractionRuntime,
  UrukChainsRuntime,
} from './types';

export interface ProjectileBody {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  speed: number;
  bouncesRemaining: number;
  waterDamped: boolean;
  reflected: boolean;
}

export interface IrisArcHazardContext {
  arc: IrisConcaveArcGeometry;
  deflectDeg: number;
  minDeflectDeg: number;
  maxDeflectDeg: number;
  minVerticalVelocityRatio: number;
  cooldownMap: Record<number, number>;
  cooldownSec: number;
}

export interface ErebusRiftsHazardContext {
  rifts: HadesRiftPair;
  arenaWidth: number;
  arenaHeight: number;
  reentryCooldownSec: number;
}

export interface WaterSurfaceHazardContext {
  currentWaterY: number;
  baseWaterY: number;
  dragFactor?: number;
}

export interface ProjectileHazardContext {
  athenaShield?: AthenaShieldRuntime | null;
  irisArc?: IrisArcHazardContext | null;
  erebusRifts?: ErebusRiftsHazardContext | null;
  waterSurface?: WaterSurfaceHazardContext | null;
  desertGale?: { gale: DesertGaleRuntime; subDt: number } | null;
  ishtarStar?: { star: IshtarStarRuntime; subDt: number } | null;
  urukChains?: UrukChainsRuntime | null;
  chaosWalls?: { walls: ChaosWallsRuntime; arenaWidth: number } | null;
  orbitalWindow?: { win: OrbitalWindowRuntime; arenaWidth: number } | null;
  magneticRail?: { rail: MagneticRailRuntime; subDt: number } | null;
  stagedRefraction?: {
    runtime: StagedRefractionRuntime;
    bricks: Brick[];
    bossTarget?: SorynBossTarget | null;
  } | null;
}

export type ProjectileHazardEvent =
  | {
      type: 'athena_shield';
      hitX: number;
      hitY: number;
      orientation: AthenaShieldOrientation;
      triggeredImpact: boolean;
    }
  | {
      type: 'iris_refract';
      hitX: number;
      hitY: number;
    }
  | {
      type: 'hades_rift';
      entryX: number;
      entryY: number;
      exitX: number;
      exitY: number;
    }
  | {
      type: 'poseidon_water';
      hitX: number;
      hitY: number;
      absorbed: boolean;
    }
  | {
      type: 'uruk_chains';
      hitX: number;
      hitY: number;
    }
  | {
      type: 'chaos_walls';
      hitX: number;
      hitY: number;
    }
  | {
      type: 'vaelen_orbital_window';
      fromX: number;
      fromY: number;
      toX: number;
      toY: number;
    }
  | {
      type: 'soryn_prism';
      hitX: number;
      hitY: number;
    };

export interface ProjectileHazardResolution {
  consumed: boolean;
  teleported: boolean;
  events: ProjectileHazardEvent[];
}

function distSqPointToSegment(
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
    const dx = px - ax;
    const dy = py - ay;
    return dx * dx + dy * dy;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy;
}

/**
 * Unified Swept/CCD Superpower Hazard Pipeline for Player Projectiles (`paddle_laser` & `orb_lightning`):
 * Passes projectiles through the exact same superpower physics as the Orb:
 * 1. Escudo de Atena -> Total repulsion / solid block (NEVER penetrates; reflects via curved surface normal)
 * 2. Arco Côncavo da Íris -> Normal-guided angular refraction (±12°..±18°, speed preserved)
 * 3. Fendas do Érebo -> Swept teleportation from Rift A <-> B with reentryCooldown (zero loop)
 * 4. Água de Poseidon -> Hydrodynamic absorption when descending into active water or surface drag on crossing
 */
export function resolveProjectileHazardInteractions(
  proj: ProjectileBody,
  prevX: number,
  prevY: number,
  hazards: ProjectileHazardContext,
  nowSec: number
): ProjectileHazardResolution {
  const events: ProjectileHazardEvent[] = [];
  let consumed = false;
  let teleported = false;

  // 1. Escudo de Atena: Swept bi-ellipse CCD total repulsion (NEVER passes through!)
  if (hazards.athenaShield) {
    const shield = hazards.athenaShield;
    const res = solveAthenaShieldSolidCollision(
      {
        ballId: proj.id,
        prevX,
        prevY,
        nextX: proj.x,
        nextY: proj.y,
        vx: proj.vx,
        vy: proj.vy,
        radius: proj.radius,
        speed: proj.speed,
      },
      shield,
      nowSec
    );
    if (res.collided) {
      proj.x = res.resolvedX;
      proj.y = res.resolvedY;
      proj.vx = res.resolvedVx;
      proj.vy = res.resolvedVy;
      proj.reflected = true;
      events.push({
        type: 'athena_shield',
        hitX: res.hitX,
        hitY: res.hitY,
        orientation: shield.orientation,
        triggeredImpact: res.triggeredImpact,
      });
      if (proj.bouncesRemaining <= 0) {
        consumed = true;
        return { consumed, teleported, events };
      }
      proj.bouncesRemaining -= 1;
    }
  }

  // 2. Arco Côncavo da Íris: Swept curve-normal angular refraction
  if (hazards.irisArc) {
    const iris = hazards.irisArc;
    if ((iris.cooldownMap[proj.id] ?? 0) <= 0) {
      const sampleFractions = [0.34, 0.67, 1.0];
      for (const f of sampleFractions) {
        const sx = prevX + (proj.x - prevX) * f;
        const sy = prevY + (proj.y - prevY) * f;
        const res = deflectBallByConcaveArc(
          sx,
          sy,
          proj.vx,
          proj.vy,
          proj.radius,
          proj.speed,
          iris.arc,
          iris.deflectDeg,
          iris.minDeflectDeg,
          iris.maxDeflectDeg,
          iris.minVerticalVelocityRatio
        );
        if (res.refracted) {
          proj.vx = res.vx;
          proj.vy = res.vy;
          iris.cooldownMap[proj.id] = iris.cooldownSec;
          events.push({
            type: 'iris_refract',
            hitX: res.contactX,
            hitY: res.contactY,
          });
          break;
        }
      }
    }
  }

  // 3. Fendas do Érebo (Hades / Travessia do Estige): Swept segment-vs-rift teleportation
  if (hazards.erebusRifts) {
    const { rifts, arenaWidth, arenaHeight, reentryCooldownSec } = hazards.erebusRifts;
    if ((rifts.ballCooldowns[proj.id] ?? 0) <= 0) {
      const triggerRadiusA = rifts.riftA.radius + proj.radius * 0.65;
      const triggerRadiusB = rifts.riftB.radius + proj.radius * 0.65;
      const distSqA = distSqPointToSegment(
        rifts.riftA.x,
        rifts.riftA.y,
        prevX,
        prevY,
        proj.x,
        proj.y
      );
      const distSqB = distSqPointToSegment(
        rifts.riftB.x,
        rifts.riftB.y,
        prevX,
        prevY,
        proj.x,
        proj.y
      );

      let entry: typeof rifts.riftA | null = null;
      let exit: typeof rifts.riftB | null = null;
      if (distSqA <= triggerRadiusA * triggerRadiusA) {
        entry = rifts.riftA;
        exit = rifts.riftB;
      } else if (distSqB <= triggerRadiusB * triggerRadiusB) {
        entry = rifts.riftB;
        exit = rifts.riftA;
      }

      if (entry && exit) {
        const spd = Math.hypot(proj.vx, proj.vy) || proj.speed;
        const ux = proj.vx / spd;
        const uy = proj.vy / spd;
        const exitOffset = exit.radius * 0.6;
        proj.x = Math.max(
          proj.radius + 4,
          Math.min(arenaWidth - proj.radius - 4, exit.x + ux * exitOffset)
        );
        proj.y = Math.max(
          proj.radius + 4,
          Math.min(arenaHeight - proj.radius - 4, exit.y + uy * exitOffset)
        );
        rifts.ballCooldowns[proj.id] = reentryCooldownSec;
        rifts.teleportFlashA = 1.0;
        rifts.teleportFlashB = 1.0;
        teleported = true;
        events.push({
          type: 'hades_rift',
          entryX: entry.x,
          entryY: entry.y,
          exitX: exit.x,
          exitY: exit.y,
        });
      }
    }
  }

  // 4. Água de Poseidon: Active water sheet absorption / hydrodynamic drag
  if (hazards.waterSurface && hazards.waterSurface.currentWaterY < hazards.waterSurface.baseWaterY - 0.5) {
    const waterY = hazards.waterSurface.currentWaterY;
    const enteringFromAbove = prevY + proj.radius < waterY && proj.y + proj.radius >= waterY;
    const submerged = proj.y + proj.radius >= waterY;

    if (enteringFromAbove && proj.vy > 0) {
      // Deflected/descending projectile plunging into active ocean water is absorbed with a splash!
      proj.waterDamped = true;
      consumed = true;
      events.push({
        type: 'poseidon_water',
        hitX: proj.x,
        hitY: waterY,
        absorbed: true,
      });
    } else if (submerged && !proj.waterDamped) {
      // Projectile launching through / skimming active water takes clean hydrodynamic drag once
      const drag = hazards.waterSurface.dragFactor ?? 0.82;
      proj.vx *= drag;
      proj.vy *= drag;
      proj.speed = Math.hypot(proj.vx, proj.vy);
      proj.waterDamped = true;
      events.push({
        type: 'poseidon_water',
        hitX: proj.x,
        hitY: waterY,
        absorbed: false,
      });
    }
  }

  // 5. Pazuzu — Tempestade de Areia Prolongada: lateral/diagonal drag carries projectile
  if (hazards.desertGale) {
    applyPazuzuSandstormDrag(proj, hazards.desertGale.gale, hazards.desertGale.subDt);
  }

  // 6. Ishtar — Estrela como Campo Gravitacional (SEM colisão rígida!): orbital pull bends projectile
  if (hazards.ishtarStar) {
    applyIshtarGravityField(proj, hazards.ishtarStar.star, hazards.ishtarStar.subDt);
  }

  // 6b. Vaelen — Janela de Órbita (Aethel): lateral edge warp preserving vertical direction
  if (hazards.orbitalWindow) {
    const warp = applyVaelenOrbitalWindow(
      proj,
      hazards.orbitalWindow.win,
      hazards.orbitalWindow.arenaWidth
    );
    if (warp.warped) {
      teleported = true;
      events.push({
        type: 'vaelen_orbital_window',
        fromX: warp.fromX,
        fromY: warp.fromY,
        toX: warp.toX,
        toY: warp.toY,
      });
    }
  }

  // 6c. Kaelor — Trilho Magnético (Aethel): gentle short-window attraction toward mounted magnetic nodes
  if (hazards.magneticRail) {
    applyKaelorMagneticRail(proj, hazards.magneticRail.rail, hazards.magneticRail.subDt);
  }

  // 6d. Soryn — Endurecimento Prismático (Aethel): swept player projectiles touching a prism ALSO trigger hardening laser!
  if (hazards.stagedRefraction) {
    const srCtx = hazards.stagedRefraction;
    for (const prism of srCtx.runtime.prisms) {
      if (prism.flash > 0.25) continue;
      const hitR = prism.radius + proj.radius;
      const dSq = distSqPointToSegment(prism.x, prism.y, prevX, prevY, proj.x, proj.y);
      if (dSq <= hitR * hitR) {
        prism.flash = 1.0;
        if (
          queueSorynStagedPulse(
            srCtx.runtime,
            prism.x,
            prism.y,
            srCtx.bricks,
            null,
            srCtx.bossTarget
          )
        ) {
          events.push({
            type: 'soryn_prism',
            hitX: prism.x,
            hitY: prism.y,
          });
        }
        break;
      }
    }
  }

  // 7. Gilgamesh — Correntes de Uruk: golden chains intercept & shatter player projectiles
  if (hazards.urukChains) {
    const caught = interceptProjectileWithUrukChains(
      prevX,
      prevY,
      proj.x,
      proj.y,
      proj.radius,
      hazards.urukChains
    );
    if (caught) {
      consumed = true;
      events.push({
        type: 'uruk_chains',
        hitX: hazards.urukChains.x,
        hitY: hazards.urukChains.y,
      });
      return { consumed, teleported, events };
    }
  }

  // 8. Tiamat — Muralhas do Caos: solid unbreakable lateral flank reflection
  if (hazards.chaosWalls) {
    const wallRes = solveChaosWallsSolidCollision(
      proj,
      prevX,
      prevY,
      hazards.chaosWalls.walls,
      hazards.chaosWalls.arenaWidth
    );
    if (wallRes.collided) {
      proj.reflected = true;
      events.push({
        type: 'chaos_walls',
        hitX: wallRes.hitX,
        hitY: wallRes.hitY,
      });
      if (proj.bouncesRemaining <= 0) {
        consumed = true;
        return { consumed, teleported, events };
      }
      proj.bouncesRemaining -= 1;
    }
  }

  return { consumed, teleported, events };
}
