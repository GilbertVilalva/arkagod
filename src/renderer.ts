import { computeBallEclipseVisibility, computeBrickVisibilityAlpha } from './aethelBosses';
import {
  ATROPOS_TELEGRAPH_DURATION_MS,
  ATROPOS_VFX_DURATION_MS,
  type AtroposThreadController,
} from './atroposThread';
import {
  getAthenaShieldAsset,
  getBossSpriteAsset,
  getPaddleSpriteAsset,
  getWorldBgAsset,
} from './assets';
import { resolveBrickVariant } from './brickTextures';
import { getPaddleSkin } from './loadout';
import { sampleUrukChainPoint } from './mesopotamiaBosses';
import type { StageEndingKind, StageEndingVisualAnchor } from './stageClearSequence';
import {
  POWERUP_META,
  type ActivePoolPowerRuntime,
  type ArenaReorgRenderState,
  type AthenaShieldRuntime,
  type Ball,
  type BallSkinId,
  type Boss,
  type BossProjectile,
  type BottomReversalFlash,
  type Brick,
  type ChaosWallsRuntime,
  type CrownClockRuntime,
  type DesertGaleRuntime,
  type DestinyProximityState,
  type FloatingText,
  type HadesRiftPair,
  type IrisConcaveArcGeometry,
  type IshtarStarRuntime,
  type LaserBolt,
  type LevelDef,
  type LightningArc,
  type LootDrop,
  type MagneticRailRuntime,
  type MardukConvergenceRenderState,
  type OrbitalWindowRuntime,
  type Paddle,
  type PaddleInversionState,
  type PaddleSkinId,
  type Particle,
  type PersistentPoolTideState,
  type PowerUpItem,
  type SkyLightningStrike,
  type StagedRefractionRuntime,
  type UrukChainsRuntime,
  type VisibilityEclipseRuntime,
} from './types';

export const WORLD_W = 450;
export const WORLD_H = 800;

export interface RenderState {
  level: LevelDef;
  time: number;
  shakeX: number;
  shakeY: number;
  skyFlash: number;
  paddle: Paddle;
  balls: Ball[];
  bricks: Brick[];
  powerUps: PowerUpItem[];
  lootDrops: LootDrop[];
  lasers: LaserBolt[];
  boss: Boss | null;
  secondaryBoss?: Boss | null;
  abyssAtmosphere?: {
    depthMeters: number;
    skyTop: string;
    skyMid: string;
    skyBottom: string;
    particleColor: string;
    dangerProximity: number;
    goldenFeverSec: number;
  } | null;
  bossProjectiles: BossProjectile[];
  activePoolPower: ActivePoolPowerRuntime | null;
  persistentTide: PersistentPoolTideState | null;
  arenaWalls?: ChaosWallsRuntime | null;
  arenaReorg?: ArenaReorgRenderState | null;
  atroposThread?: AtroposThreadController | null;
  mardukConvergence?: MardukConvergenceRenderState | null;
  bottomReversalFlashes?: BottomReversalFlash[];
  paddleInversion?: PaddleInversionState | null;
  destinyProximity?: DestinyProximityState | null;
  skyLightnings: SkyLightningStrike[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  lightningArcs: LightningArc[];
  shieldActive: boolean;
  shieldRemaining: number;
  combo: number;
  launchHint: boolean;
  preLaunch: boolean;
  hideRestingBall: boolean;
  selectedPaddle: PaddleSkinId;
  selectedBall: BallSkinId;
  paddleHasPower: boolean;
  paddleCharge: number;
  paddleChargeMax: number;
  paddleChargeRatio: number;
  paddlePowerReady: boolean;
  stageEnding?: {
    kind: StageEndingKind;
    progress: number;
    collapseProgress: number;
    anchor: StageEndingVisualAnchor | null;
  } | null;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function renderGame(ctx: CanvasRenderingContext2D, state: RenderState): void {
  const { level, time, shakeX, shakeY, skyFlash } = state;

  ctx.save();
  ctx.translate(shakeX, shakeY);

  // 1. Zeus / Mount Olympus thematic sky backdrop
  drawZeusBackdrop(ctx, level, time, skyFlash, state.skyLightnings);

  // 1a. Depth-reactive Abyss atmosphere (0m -> 100m -> 250m -> 500m+), ambient depth embers & Golden Fever aura
  if (state.abyssAtmosphere) {
    const atmo = state.abyssAtmosphere;
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    grad.addColorStop(0, atmo.skyTop);
    grad.addColorStop(0.55, atmo.skyMid);
    grad.addColorStop(1, atmo.skyBottom);
    ctx.save();
    ctx.globalAlpha = 0.86;
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Lightweight deterministic depth particles (zero allocations per frame!)
    ctx.fillStyle = atmo.goldenFeverSec > 0 ? '#FFD954' : atmo.particleColor;
    for (let i = 0; i < 18; i++) {
      const px = ((i * 73 + 29) % WORLD_W) + Math.sin(time * 0.9 + i) * 8;
      const py = WORLD_H - ((time * (18 + (i % 4) * 9) + i * 51) % WORLD_H);
      const pr = 1.2 + (i % 3) * 0.65;
      ctx.globalAlpha = atmo.goldenFeverSec > 0 ? 0.55 : 0.3;
      ctx.fillRect(px, py, pr * 2, pr * 2);
    }

    // Golden Fever (Coroa Divina 8s) radiant border shimmer
    if (atmo.goldenFeverSec > 0) {
      const pulse = 0.22 + 0.16 * Math.sin(time * 8);
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = '#FFD954';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, WORLD_W - 6, WORLD_H - 6);
    }

    // Pulsing crimson proximity alert when lowest brick is <= 65px from paddle!
    if (atmo.dangerProximity > 0) {
      const freq = 5 + atmo.dangerProximity * 9;
      const pulse =
        (0.18 + 0.38 * (0.5 + 0.5 * Math.sin(time * freq))) * (0.55 + atmo.dangerProximity * 0.45);
      const alertTop = Math.max(0, state.paddle.y - 68);
      const alertGrad = ctx.createLinearGradient(0, alertTop, 0, state.paddle.y + 8);
      alertGrad.addColorStop(0, 'rgba(255, 59, 48, 0)');
      alertGrad.addColorStop(1, `rgba(255, 59, 48, ${pulse.toFixed(3)})`);
      ctx.globalAlpha = 1;
      ctx.fillStyle = alertGrad;
      ctx.fillRect(0, alertTop, WORLD_W, state.paddle.y + 8 - alertTop);

      ctx.strokeStyle = `rgba(255, 110, 90, ${(pulse * 1.15).toFixed(3)})`;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(2, alertTop, WORLD_W - 4, WORLD_H - alertTop - 2);
    }
    ctx.restore();
  }

  // 1b. Progressive Mesopotamian Destiny Proximity Indicator (pre-climax stages only, purely visual!)
  if (state.destinyProximity?.visible) {
    drawDestinyProximityIndicator(ctx, state.destinyProximity, time);
  }

  // 1c. Mesopotamian Final Boss / Phase â€” Arena Reorganization Decree Overlay (beneath moving bricks!)
  if (state.arenaReorg) {
    drawArenaReorganizationOverlay(ctx, state.arenaReorg, time);
  }
  if (state.mardukConvergence) {
    drawMardukConvergenceOverlay(ctx, state.mardukConvergence, time);
  }

  // 2. Shield barrier (Barreira do Olimpo â€” tracks elevated paddle when tide rises!)
  if (state.shieldActive) {
    const shieldY = Math.min(WORLD_H - 16, state.paddle.y + state.paddle.height + 12);
    drawShieldBarrier(ctx, time, state.shieldRemaining, shieldY);
  }

  // 3. Sky-lightning warning zones (behind bricks & paddle for readability)
  for (const strike of state.skyLightnings) {
    if (strike.state === 'warning') {
      drawSkyLightningWarning(ctx, strike, state.paddle.y, time);
    }
  }

  // 1d. Archon Solis â€” RelÃ³gio de Coroa celestial astrolabe ring (beneath bricks!)
  const crownClock = state.boss?.crownClockState ?? null;
  if (crownClock && crownClock.fsmState !== 'idle') {
    drawArchonCrownClockRing(ctx, crownClock, time);
  }

  // Resolve active Nyra Visibility Eclipse (from Nyra sub-boss OR cumulative pool power)
  const activeVisibilityEclipse =
    state.boss?.mesopotamiaState?.visibilityEclipse ??
    (state.activePoolPower?.id === 'nyra_ash_tide' ? state.activePoolPower.visibilityEclipse : null) ??
    null;

  // 4. Bricks â€” first cast deep Ancient-Bricks rock overhang shadow, then render interlocking stone/crystal tiles!
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  for (const brick of state.bricks) {
    const visA = computeBrickVisibilityAlpha(brick, activeVisibilityEclipse);
    ctx.globalAlpha = 0.42 * visA;
    ctx.fillRect(brick.x + 2, brick.y + 6, brick.width, brick.height);
  }
  ctx.restore();
  for (const brick of state.bricks) {
    const visA = computeBrickVisibilityAlpha(brick, activeVisibilityEclipse);
    if (visA < 0.99) {
      ctx.save();
      ctx.globalAlpha = visA;
      drawBrick(ctx, brick, time);
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 232, 255, 0.24)';
      ctx.lineWidth = 1;
      ctx.strokeRect(brick.x + 0.5, brick.y + 0.5, brick.width - 1, brick.height - 1);
      ctx.restore();
    } else {
      drawBrick(ctx, brick, time);
    }
    if (crownClock && crownClock.fsmState === 'active') {
      const bPhase = crownClock.brickStates[brick.id];
      if (bPhase) {
        drawCrownClockBrickBadge(ctx, brick, bPhase, Boolean(crownClock.umbraShieldedHits[brick.id]), time);
      }
    }
  }

  // 5. Boss (Zeus / Ãris / Hades) & Sub-Boss Arena Mechanics (drawn beneath #FFFFFF orb!)
  if (state.secondaryBoss) {
    drawBoss(ctx, state.secondaryBoss, time);
  }
  if (state.boss) {
    drawBoss(ctx, state.boss, time);
    if (state.boss.irisState) {
      drawIrisRefractionWall(ctx, state.boss, time);
    }
    const hs = state.boss.hadesState;
    if (hs && hs.rifts) {
      const isTel = hs.fsmState === 'rift_telegraph';
      const prog = Math.max(0, Math.min(1, 1 - hs.stateTimer / Math.max(0.01, hs.stateDuration)));
      const fade = !isTel && hs.stateTimer < 0.45 ? Math.max(0, hs.stateTimer / 0.45) : 1;
      drawErebusRifts(ctx, hs.rifts, isTel, prog, fade, time);
    }
    const ps = state.boss.poseidonState;
    if (ps && ps.currentWaterY < ps.baseWaterY - 0.5) {
      drawRisingOceanWater(
        ctx,
        ps.currentWaterY,
        ps.baseWaterY,
        ps.maxWaterY,
        state.paddle,
        false,
        1,
        false,
        ps.recedePulse,
        time,
        ps.waveAmplitude,
        ps.waterVelocityY
      );
    }
    const as = state.boss.athenaState;
    if (as && as.shield && (as.fsmState === 'shield_telegraph' || as.fsmState === 'shield_active')) {
      const isTel = as.fsmState === 'shield_telegraph';
      const prog = Math.max(0, Math.min(1, 1 - as.stateTimer / Math.max(0.01, as.stateDuration)));
      const fade = !isTel && as.stateTimer < 0.45 ? Math.max(0, as.stateTimer / 0.45) : 1;
      drawAthenaShield(ctx, as.shield, isTel, prog, fade, time);
    }
    const ms = state.boss.mesopotamiaState;
    if (ms && (ms.fsmState === 'telegraph' || ms.fsmState === 'active')) {
      const isTel = ms.fsmState === 'telegraph';
      const prog = Math.max(0, Math.min(1, 1 - ms.stateTimer / Math.max(0.01, ms.stateDuration)));
      const fade = !isTel && ms.stateTimer < 0.45 ? Math.max(0, ms.stateTimer / 0.45) : 1;
      if (ms.desertGale) drawDesertGale(ctx, ms.desertGale, isTel, prog, fade, time);
      if (ms.ishtarStar) drawIshtarStar(ctx, ms.ishtarStar, isTel, prog, fade, time);
      if (ms.urukChains) drawUrukChains(ctx, ms.urukChains, isTel, prog, fade, time);
      if (ms.orbitalWindow) drawVaelenOrbitalWindow(ctx, ms.orbitalWindow, isTel, prog, fade, time);
      if (ms.stagedRefraction) drawSorynStagedRefraction(ctx, ms.stagedRefraction, isTel, prog, fade, time);
      if (ms.magneticRail) drawKaelorMagneticRail(ctx, ms.magneticRail, isTel, prog, fade, time);
    }
  }

  // 5b. Sculpted Babylonian Narrowing Walls (`IshtarWallController` / `ArenaBoundsController` â€” ALWAYS material!)
  if (state.arenaWalls && state.arenaWalls.activeSolid) {
    drawChaosWalls(ctx, state.arenaWalls);
  }

  // 5a. Persistent Poseidon Tide in subsequent phases (holds elevated level until bricks break!)
  if (!state.boss?.poseidonState && state.persistentTide) {
    const pt = state.persistentTide;
    if (pt.currentWaterY < pt.baseWaterY - 0.5) {
      drawRisingOceanWater(
        ctx,
        pt.currentWaterY,
        pt.baseWaterY,
        pt.maxWaterY,
        state.paddle,
        false,
        1,
        true,
        pt.recedePulse,
        time,
        pt.waveAmplitude,
        pt.waterVelocityY
      );
    }
    if (pt.telegraphActive) {
      drawRisingOceanWater(
        ctx,
        pt.currentWaterY,
        pt.currentWaterY,
        pt.maxWaterY,
        state.paddle,
        true,
        pt.telegraphProgress,
        true,
        0,
        time
      );
    }
  }

  // 5b. Active Cumulative Sub-Boss Superpower from Pantheon Pool (drawn beneath #FFFFFF ball!)
  if (state.activePoolPower) {
    drawActivePoolPower(ctx, state.activePoolPower, state.paddle, time);
  }

  // 6. Boss projectiles
  for (const proj of state.bossProjectiles) {
    drawBossProjectile(ctx, proj, time);
  }

  // 7. Power-ups & Mythological Loot Drops (Dracmas & Fragmentos de Ã‰ter)
  for (const drop of state.lootDrops) {
    drawLootDrop(ctx, drop);
  }
  for (const item of state.powerUps) {
    drawPowerUp(ctx, item, time);
  }

  // 8. Lasers & Storm Orb Ascending Lightning Bolts (cloaked inside Nyra's Eclipse Zones!)
  for (const bolt of state.lasers) {
    const boltVis = computeBallEclipseVisibility(bolt, activeVisibilityEclipse);
    if (boltVis <= 0.02) continue;
    if (boltVis < 0.99) {
      ctx.save();
      ctx.globalAlpha = boltVis;
      drawLaserBolt(ctx, bolt, time);
      ctx.restore();
    } else {
      drawLaserBolt(ctx, bolt, time);
    }
  }

  // 9. Paddle (Ã‰gide customizada + barrinha interna de carregamento do poder)
  drawPaddle(
    ctx,
    state.paddle,
    state.selectedPaddle,
    state.paddleHasPower,
    state.paddleCharge,
    state.paddleChargeMax,
    state.paddleChargeRatio,
    state.paddlePowerReady,
    time
  );

  // 9b. TÃ¡buas do Destino â€” Paddle Inversion Seal & Flash Feedback (`NORMAL` vs `INVERTIDO`)
  if (state.paddleInversion && (state.paddleInversion.inverted || state.paddleInversion.flashTimer > 0)) {
    drawPaddleInversionOverlay(ctx, state.paddle, state.paddleInversion, time);
  }
  if (state.bottomReversalFlashes && state.bottomReversalFlashes.length > 0) {
    drawBottomReversalFlashes(ctx, state.bottomReversalFlashes, time);
  }

  // 10. Balls (Orbes Divinos â€” ficam INVISÃVEIS ao atravessar as Zonas de Eclipse de Nyra!)
  if (!state.hideRestingBall) {
    const endingFade = state.stageEnding
      ? Math.max(0.14, 1 - state.stageEnding.progress * 1.05)
      : 1;
    for (const ball of state.balls) {
      const eclipseVis = computeBallEclipseVisibility(ball, activeVisibilityEclipse);
      const finalAlpha = endingFade * eclipseVis;
      if (finalAlpha <= 0.015) continue;
      ctx.save();
      ctx.globalAlpha = finalAlpha;
      drawBall(ctx, ball, state.selectedBall, state.preLaunch && ball.stuckToPaddle, time);
      ctx.restore();
    }
  }

  // 10b. Nyra â€” Zonas de Eclipse bem definidas em diversos pontos do mapa (desenhadas sobre a arena!)
  if (activeVisibilityEclipse) {
    const msNyra = state.boss?.mesopotamiaState;
    const poolNyra = state.activePoolPower?.id === 'nyra_ash_tide' ? state.activePoolPower : null;
    if (msNyra?.visibilityEclipse && (msNyra.fsmState === 'telegraph' || msNyra.fsmState === 'active')) {
      const isTel = msNyra.fsmState === 'telegraph';
      const prog = Math.max(0, Math.min(1, 1 - msNyra.stateTimer / Math.max(0.01, msNyra.stateDuration)));
      const fade = !isTel && msNyra.stateTimer < 0.55 ? Math.max(0, msNyra.stateTimer / 0.55) : 1;
      drawNyraVisibilityEclipseOverlay(ctx, msNyra.visibilityEclipse, isTel, prog, fade, time);
    } else if (poolNyra?.visibilityEclipse) {
      const isTel = poolNyra.phase === 'telegraph';
      const prog = Math.max(0, Math.min(1, 1 - poolNyra.timer / Math.max(0.01, poolNyra.duration)));
      const fade = !isTel && poolNyra.timer < 0.55 ? Math.max(0, poolNyra.timer / 0.55) : 1;
      drawNyraVisibilityEclipseOverlay(ctx, poolNyra.visibilityEclipse, isTel, prog, fade, time);
    }
  }

  // 11. Active sky-lightning bolts (in foreground for maximum impact!)
  for (const strike of state.skyLightnings) {
    if (strike.state !== 'warning') {
      drawSkyLightningBolt(ctx, strike);
    }
  }

  // 12. Explosive chain lightning arcs
  for (const arc of state.lightningArcs) {
    drawLightningArc(ctx, arc, time);
  }

  // 13. Particles
  for (const p of state.particles) {
    drawParticle(ctx, p);
  }

  // 13b. Fio de Átropos (Corte do Destino) — Minimalist celestial beam, runic ring & pooled sparks (zero visible timer!)
  if (state.atroposThread) {
    drawAtroposThreadVfx(ctx, state.atroposThread, time);
  }

  // 14. Floating score/effect texts
  for (const ft of state.floatingTexts) {
    const progress = 1 - ft.life / ft.maxLife;
    const alpha = Math.max(0, 1 - Math.pow(progress, 1.8));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `800 ${Math.round(15 * ft.scale)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#070612';
    ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  // 15. Clean launch hint (no paddle/orb text names â€” purely visual identity!)
  if (state.launchHint) {
    const pulse = 0.55 + 0.45 * Math.sin(time * 4.5);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.font = '700 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(
      state.preLaunch ? 'TOQUE ACIMA PARA LANÃ‡AR' : 'TOQUE PARA LANÃ‡AR',
      WORLD_W / 2,
      state.paddle.y - 44
    );
    ctx.restore();
  }

  // 16. Stage Ending Outro VFX (last-block glow burst, sub-boss collapse, Zeus storm dissipation & clean fade)
  if (state.stageEnding) {
    drawStageEndingOutro(ctx, state.stageEnding, time);
  }

  ctx.restore();
}

function drawStageEndingOutro(
  ctx: CanvasRenderingContext2D,
  ending: NonNullable<RenderState['stageEnding']>,
  time: number
): void {
  const { kind, progress, collapseProgress, anchor } = ending;
  ctx.save();

  if (anchor && collapseProgress < 1) {
    const easeOut = 1 - Math.pow(1 - collapseProgress, 3);
    const fade = Math.max(0, 1 - collapseProgress);
    const accent = anchor.accentColor || '#F5C542';

    if (kind === 'last_block') {
      const r = 16 + easeOut * 68;
      ctx.strokeStyle = accent;
      ctx.globalAlpha = fade * 0.72;
      ctx.lineWidth = 2.4 * fade + 0.6;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === 'sub_boss') {
      // Sub-boss collapse & divine aura dissolution rings
      const grad = ctx.createRadialGradient(
        anchor.x,
        anchor.y,
        6,
        anchor.x,
        anchor.y,
        36 + easeOut * 118
      );
      grad.addColorStop(0, `rgba(255, 255, 255, ${fade * 0.55})`);
      grad.addColorStop(0.42, `${accent}${Math.round(fade * 140)
        .toString(16)
        .padStart(2, '0')}`);
      grad.addColorStop(1, 'rgba(11, 19, 43, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 36 + easeOut * 118, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = accent;
      ctx.globalAlpha = fade * 0.8;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 26 + easeOut * 96, 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === 'final_boss') {
      // Zeus final storm dissipation: expanding golden-cyan corona calming the storm sky
      const r = 42 + easeOut * 175;
      const corona = ctx.createRadialGradient(anchor.x, anchor.y, 8, anchor.x, anchor.y, r);
      corona.addColorStop(0, `rgba(255, 252, 232, ${fade * 0.72})`);
      corona.addColorStop(0.35, `rgba(0, 212, 255, ${fade * 0.42})`);
      corona.addColorStop(0.68, `rgba(245, 197, 66, ${fade * 0.28})`);
      corona.addColorStop(1, 'rgba(11, 19, 43, 0)');
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, r, 0, Math.PI * 2);
      ctx.fill();

      // Twin dissipating thunder-rings
      ctx.strokeStyle = '#7ef3ff';
      ctx.globalAlpha = fade * 0.75;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 28 + easeOut * 135, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#F5C542';
      ctx.globalAlpha = fade * 0.68;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 18 + Math.sin(time * 9) * 3 + easeOut * 95, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Gentle tail-end transition veil into the victory/reward modal (never flashes or cuts harshly)
  const veilStart = kind === 'final_boss' ? 0.78 : kind === 'sub_boss' ? 0.8 : 0.84;
  if (progress > veilStart) {
    const t = Math.max(0, Math.min(1, (progress - veilStart) / (1 - veilStart)));
    ctx.fillStyle = `rgba(6, 10, 24, ${(t * t * 0.48).toFixed(3)})`;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }

  ctx.restore();
}

const arenaBgCache = new Map<string, HTMLCanvasElement>();

function getCachedArenaBg(
  worldId: string,
  activeBg: HTMLImageElement,
  isMesopotamia: boolean,
  isDarkSubBossStage: boolean
): HTMLCanvasElement {
  const key = `${worldId}:${isDarkSubBossStage ? 1 : 0}`;
  const cached = arenaBgCache.get(key);
  if (cached) return cached;

  const pad = 20;
  const cw = WORLD_W + pad * 2;
  const ch = WORLD_H + pad * 2;
  const off = document.createElement('canvas');
  off.width = cw;
  off.height = ch;
  const octx = off.getContext('2d');
  if (!octx) return off;

  octx.fillStyle = isMesopotamia ? '#140F0A' : isDarkSubBossStage ? '#080D1A' : '#0B132B';
  octx.fillRect(0, 0, cw, ch);

  const scale = Math.max(
    (WORLD_W + 24) / activeBg.naturalWidth,
    (WORLD_H + 24) / activeBg.naturalHeight
  );
  const dw = activeBg.naturalWidth * scale;
  const dh = activeBg.naturalHeight * scale;
  const dx = pad + (WORLD_W - dw) / 2;
  const dy = pad + (WORLD_H - dh) / 2;

  octx.globalAlpha = isMesopotamia ? 0.42 : 0.46;
  octx.drawImage(activeBg, dx, dy, dw, dh);
  octx.globalAlpha = 1;

  const veil = octx.createLinearGradient(0, pad, 0, pad + WORLD_H);
  if (isMesopotamia) {
    veil.addColorStop(0, 'rgba(18, 12, 7, 0.62)');
    veil.addColorStop(0.5, 'rgba(20, 15, 10, 0.52)');
    veil.addColorStop(1, 'rgba(14, 10, 6, 0.74)');
  } else {
    veil.addColorStop(0, 'rgba(11, 19, 43, 0.62)');
    veil.addColorStop(0.5, 'rgba(11, 19, 43, 0.52)');
    veil.addColorStop(1, 'rgba(11, 19, 43, 0.72)');
  }
  octx.fillStyle = veil;
  octx.fillRect(0, 0, cw, ch);

  arenaBgCache.set(key, off);
  return off;
}

function drawZeusBackdrop(
  ctx: CanvasRenderingContext2D,
  level: LevelDef,
  time: number,
  skyFlash: number,
  strikes: SkyLightningStrike[]
): void {
  const { palette } = level;
  const activeBg = getWorldBgAsset(level.worldId);
  const isMesopotamia = level.worldId === 'mesopotamia';

  // High-contrast dark pantheon base (#080D1A / #0B132B for Greece; #140F0A for Mesopotamia)
  const isDarkSubBossStage =
    level.boss?.kind === 'iris' ||
    level.boss?.kind === 'hades' ||
    level.boss?.kind === 'poseidon' ||
    level.boss?.kind === 'athena' ||
    level.boss?.kind === 'pazuzu' ||
    level.boss?.kind === 'ishtar' ||
    level.boss?.kind === 'gilgamesh' ||
    level.boss?.kind === 'tiamat';

  // Distant subtle sheet-lightning / ziggurat brazier glow
  const ambientPulse = Math.max(0, Math.sin(time * 0.7) * Math.sin(time * 3.1) - 0.84) * 2.5;
  const flashIntensity = Math.min(0.45, skyFlash * 0.35 + ambientPulse * 0.16);

  if (activeBg && activeBg.complete && activeBg.naturalWidth > 0) {
    // Pre-baked offscreen backdrop + veil -> 1 GPU drawImage/frame (zero per-frame gradient/scaling!)
    const cachedBg = getCachedArenaBg(level.worldId, activeBg, isMesopotamia, isDarkSubBossStage);
    ctx.drawImage(cachedBg, -20, -20);
    if (flashIntensity > 0.04) {
      ctx.fillStyle = isMesopotamia
        ? `rgba(245, 190, 110, ${(flashIntensity * 0.12).toFixed(3)})`
        : `rgba(140, 215, 255, ${(flashIntensity * 0.12).toFixed(3)})`;
      ctx.fillRect(-20, -20, WORLD_W + 40, WORLD_H + 40);
    }
  } else {
    ctx.fillStyle = isMesopotamia ? '#140F0A' : isDarkSubBossStage ? '#080D1A' : '#0B132B';
    ctx.fillRect(-20, -20, WORLD_W + 40, WORLD_H + 40);
    // Low-saturation fallback while image loads
    const bg = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    bg.addColorStop(0, isMesopotamia ? '#0D0906' : '#070d1f');
    bg.addColorStop(0.52, isMesopotamia ? '#140F0A' : '#0B132B');
    bg.addColorStop(1, isMesopotamia ? '#21160C' : '#101b38');
    ctx.fillStyle = bg;
    ctx.fillRect(-20, -20, WORLD_W + 40, WORLD_H + 40);
    drawOlympusTempleSilhouette(ctx, time, flashIntensity);
  }

  // Charged cloud glow above incoming strikes
  if (activeBg && activeBg.complete && activeBg.naturalWidth > 0) {
    drawStrikeCloudGlows(ctx, strikes);
  } else {
    drawStormClouds(ctx, palette.cloud, time, flashIntensity, strikes);
  }

  // Subtle low-contrast ambient temple motes
  drawOlympusMotes(ctx, time, level.id);

  if (!(activeBg && activeBg.complete && activeBg.naturalWidth > 0)) {
    drawTempleColumns(ctx, palette.pillar, time);
  }

  // Subtle edge framing lines
  ctx.save();
  ctx.fillStyle = 'rgba(245, 197, 66, 0.18)';
  ctx.fillRect(0, 0, 1.5, WORLD_H);
  ctx.fillRect(WORLD_W - 1.5, 0, 1.5, WORLD_H);
  ctx.restore();

  // Full-sky lightning flash overlay when Zeus strikes
  if (skyFlash > 0.02) {
    ctx.save();
    ctx.fillStyle = `rgba(185, 238, 255, ${skyFlash * 0.22})`;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.restore();
  }
}

function drawStrikeCloudGlows(
  ctx: CanvasRenderingContext2D,
  strikes: SkyLightningStrike[]
): void {
  if (strikes.length === 0) return;
  ctx.save();
  for (const s of strikes) {
    const charge = s.state === 'warning' ? 1 - s.timer / s.warningDuration : 1;
    const g = ctx.createRadialGradient(s.x, 22, 4, s.x, 22, 62);
    g.addColorStop(0, `rgba(215, 248, 255, ${0.35 + charge * 0.48})`);
    g.addColorStop(0.5, `rgba(92, 225, 255, ${0.16 + charge * 0.26})`);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(s.x - 66, 0, 132, 88);
  }
  ctx.restore();
}

function drawOlympusTempleSilhouette(
  ctx: CanvasRenderingContext2D,
  time: number,
  flash: number
): void {
  ctx.save();

  // Mountain ridges rising from lower mist
  ctx.fillStyle = `rgba(10, 14, 34, ${0.42 - flash * 0.08})`;
  ctx.beginPath();
  ctx.moveTo(0, WORLD_H);
  ctx.lineTo(0, 625);
  ctx.lineTo(85, 560);
  ctx.lineTo(155, 588);
  ctx.lineTo(225, 515);
  ctx.lineTo(295, 588);
  ctx.lineTo(368, 555);
  ctx.lineTo(WORLD_W, 620);
  ctx.lineTo(WORLD_W, WORLD_H);
  ctx.closePath();
  ctx.fill();

  // Temple of Zeus silhouette perched on Mount Olympus peak
  const tx = WORLD_W / 2;
  const ty = 515;
  const tw = 156;
  const th = 72;

  ctx.fillStyle = `rgba(26, 36, 72, ${0.46 + flash * 0.25})`;
  // Pediment roof triangle
  ctx.beginPath();
  ctx.moveTo(tx - tw / 2 - 10, ty);
  ctx.lineTo(tx, ty - 28);
  ctx.lineTo(tx + tw / 2 + 10, ty);
  ctx.closePath();
  ctx.fill();

  // Architrave beam
  ctx.fillRect(tx - tw / 2 - 4, ty, tw + 8, 7);

  // 6 Doric columns
  const colCount = 6;
  const colW = 10;
  const spacing = (tw - colW) / (colCount - 1);
  for (let i = 0; i < colCount; i++) {
    const cx = tx - tw / 2 + i * spacing;
    ctx.fillRect(cx, ty + 7, colW, th);
  }

  // Base stylobate steps
  ctx.fillRect(tx - tw / 2 - 12, ty + 7 + th, tw + 24, 8);
  ctx.fillRect(tx - tw / 2 - 20, ty + 15 + th, tw + 40, 8);

  // Faint golden lightning crest watermark inside temple pediment
  ctx.strokeStyle = `rgba(255, 217, 74, ${0.14 + flash * 0.35 + 0.04 * Math.sin(time * 2)})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(tx - tw / 2 - 10, ty);
  ctx.lineTo(tx, ty - 28);
  ctx.lineTo(tx + tw / 2 + 10, ty);
  ctx.stroke();

  // Low golden mist over temple base
  const mist = ctx.createLinearGradient(0, 560, 0, 740);
  mist.addColorStop(0, 'rgba(130, 195, 255, 0)');
  mist.addColorStop(0.5, 'rgba(110, 170, 235, 0.08)');
  mist.addColorStop(1, 'rgba(9, 10, 24, 0.28)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 560, WORLD_W, 180);

  ctx.restore();
}

function drawStormClouds(
  ctx: CanvasRenderingContext2D,
  cloudColor: string,
  time: number,
  flash: number,
  strikes: SkyLightningStrike[]
): void {
  ctx.save();

  // Back cloud layer
  const drift1 = (time * 9) % (WORLD_W + 140);
  ctx.fillStyle = cloudColor;
  ctx.globalAlpha = 0.35 + flash * 0.25;
  for (let i = -1; i < 6; i++) {
    const cx = ((i * 110 + drift1) % (WORLD_W + 140)) - 70;
    const cy = 22 + Math.sin(i * 1.7) * 8;
    ctx.beginPath();
    ctx.arc(cx, cy, 44, 0, Math.PI * 2);
    ctx.arc(cx + 34, cy - 6, 34, 0, Math.PI * 2);
    ctx.arc(cx - 32, cy - 4, 30, 0, Math.PI * 2);
    ctx.fill();
  }

  // Front darker storm bank
  const drift2 = (time * 15) % (WORLD_W + 160);
  ctx.fillStyle = '#0d142b';
  ctx.globalAlpha = 0.45;
  for (let i = -1; i < 6; i++) {
    const cx = ((i * 125 - drift2 + WORLD_W + 160) % (WORLD_W + 160)) - 80;
    const cy = 10 + Math.cos(i * 2.1) * 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.arc(cx + 30, cy + 4, 28, 0, Math.PI * 2);
    ctx.fill();
  }

  // Charged electric glow inside clouds directly above incoming strikes
  for (const s of strikes) {
    const charge = s.state === 'warning' ? 1 - s.timer / s.warningDuration : 1;
    const g = ctx.createRadialGradient(s.x, 22, 4, s.x, 22, 56);
    g.addColorStop(0, `rgba(255, 240, 150, ${0.45 + charge * 0.45})`);
    g.addColorStop(0.5, `rgba(92, 225, 255, ${0.22 + charge * 0.25})`);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.fillRect(s.x - 60, 0, 120, 82);
  }

  ctx.restore();
}

function drawOlympusMotes(ctx: CanvasRenderingContext2D, time: number, seed: number): void {
  ctx.save();
  // Batched by color (2 fillStyle assignments instead of 26!)
  for (let pass = 0; pass < 2; pass++) {
    ctx.fillStyle = pass === 0 ? '#ffe58f' : '#8ce9ff';
    for (let i = pass; i < 20; i += 2) {
      const px = ((i * 79 + seed * 37) % (WORLD_W - 24)) + 12;
      const basePy = ((i * 137 + seed * 83) % (WORLD_H - 90)) + 40;
      const py =
        (((basePy - time * (6 + (i % 4) * 3)) % (WORLD_H - 80)) + (WORLD_H - 80)) % (WORLD_H - 80) +
        40;
      ctx.globalAlpha = 0.18 + 0.4 * Math.abs(Math.sin(time * (1.2 + (i % 3) * 0.5) + i));
      const r = i % 5 === 0 ? 1.7 : 1.05;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawTempleColumns(ctx: CanvasRenderingContext2D, color: string, time: number): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.2;

  // Left & right fluted columns
  for (const x of [0, WORLD_W - 11]) {
    ctx.fillRect(x, 0, 11, WORLD_H);
  }

  // Subtle vertical fluting highlight
  ctx.fillStyle = '#fff0b8';
  ctx.globalAlpha = 0.14 + 0.04 * Math.sin(time * 1.8);
  ctx.fillRect(2, 0, 1.5, WORLD_H);
  ctx.fillRect(WORLD_W - 3.5, 0, 1.5, WORLD_H);

  // Golden border edge
  ctx.globalAlpha = 0.32;
  ctx.fillStyle = '#f5c249';
  ctx.fillRect(0, 0, 2, WORLD_H);
  ctx.fillRect(WORLD_W - 2, 0, 2, WORLD_H);
  ctx.restore();
}

function drawSkyLightningWarning(
  ctx: CanvasRenderingContext2D,
  strike: SkyLightningStrike,
  paddleY: number,
  time: number
): void {
  const progress = Math.max(0, Math.min(1, 1 - strike.timer / strike.warningDuration));
  const ease = progress * progress; // Builds up softly, intensifies gently near strike
  const shimmer = 0.65 + 0.35 * Math.sin(time * 18 + strike.seed);

  ctx.save();

  // 1. Whisper-subtle ionized air column descending from storm clouds
  const colHalfW = strike.width * (0.42 + ease * 0.25);
  const colGrad = ctx.createLinearGradient(strike.x - colHalfW, 0, strike.x + colHalfW, 0);
  const maxAlpha = (0.04 + ease * 0.14) * shimmer;
  colGrad.addColorStop(0, 'rgba(130, 225, 255, 0)');
  colGrad.addColorStop(0.5, `rgba(170, 235, 255, ${maxAlpha})`);
  colGrad.addColorStop(1, 'rgba(130, 225, 255, 0)');
  ctx.fillStyle = colGrad;
  ctx.fillRect(strike.x - colHalfW, 20, colHalfW * 2, WORLD_H - 20);

  // 2. Subtle crackling micro-sparks in upper clouds hinting where the bolt is forming
  ctx.strokeStyle = `rgba(220, 246, 255, ${(0.22 + ease * 0.62) * shimmer})`;
  ctx.lineWidth = 1.2 + ease * 0.8;
  ctx.beginPath();
  const branchDepth = 34 + ease * 58;
  let bx = strike.x;
  let by = 14;
  ctx.moveTo(bx, by);
  for (let i = 1; i <= 4; i++) {
    const jitter = Math.sin(time * 34 + strike.seed + i * 2.3) * (6 + ease * 6);
    bx = strike.x + jitter;
    by = 14 + (branchDepth * i) / 4;
    ctx.lineTo(bx, by);
  }
  ctx.stroke();

  // 3. Tiny drifting static motes falling down the ionized air
  ctx.fillStyle = `rgba(255, 240, 170, ${0.25 + ease * 0.5})`;
  for (let i = 0; i < 4; i++) {
    const t = ((time * (1.2 + i * 0.3) + strike.seed + i * 0.27) % 1);
    const my = 30 + t * (paddleY - 24);
    const mx = strike.x + Math.sin(t * 14 + i + strike.seed) * 6;
    ctx.beginPath();
    ctx.arc(mx, my, 1.1 + ease * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Soft static shimmer on the paddle horizon (no harsh red target!)
  const haloY = paddleY + 8;
  const haloR = 14 + ease * 14;
  const halo = ctx.createRadialGradient(strike.x, haloY, 1, strike.x, haloY, haloR);
  halo.addColorStop(0, `rgba(255, 244, 184, ${(0.12 + ease * 0.42) * shimmer})`);
  halo.addColorStop(0.55, `rgba(110, 224, 255, ${(0.08 + ease * 0.22) * shimmer})`);
  halo.addColorStop(1, 'rgba(110, 224, 255, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.ellipse(strike.x, haloY, haloR * 1.15, haloR * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSkyLightningBolt(ctx: CanvasRenderingContext2D, strike: SkyLightningStrike): void {
  if (strike.segments.length < 2) return;
  const alpha =
    strike.state === 'striking'
      ? 1
      : Math.max(0, strike.timer / 0.28);

  ctx.save();
  ctx.globalAlpha = alpha;

  // Outer electric blue-gold halo
  ctx.strokeStyle = '#6be4ff';
  ctx.lineWidth = strike.width * 0.52;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(strike.segments[0].x, strike.segments[0].y);
  for (let i = 1; i < strike.segments.length; i++) {
    ctx.lineTo(strike.segments[i].x, strike.segments[i].y);
  }
  ctx.stroke();

  // Golden mid-core
  ctx.strokeStyle = '#ffe270';
  ctx.lineWidth = strike.width * 0.28;
  ctx.stroke();

  // Blinding white inner plasma
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(3, strike.width * 0.13);
  ctx.stroke();

  // Side micro-branches
  ctx.strokeStyle = 'rgba(180, 245, 255, 0.85)';
  ctx.lineWidth = 1.8;
  for (let i = 2; i < strike.segments.length - 2; i += 3) {
    const pt = strike.segments[i];
    const dir = i % 2 === 0 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + dir * 24, pt.y + 26);
    ctx.lineTo(pt.x + dir * 34, pt.y + 52);
    ctx.stroke();
  }

  // Impact flash ring at bottom
  const last = strike.segments[strike.segments.length - 1];
  const g = ctx.createRadialGradient(last.x, last.y - 8, 2, last.x, last.y - 8, 42);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  g.addColorStop(0.4, 'rgba(255, 217, 74, 0.65)');
  g.addColorStop(1, 'rgba(92, 225, 255, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(last.x, last.y - 8, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawShieldBarrier(
  ctx: CanvasRenderingContext2D,
  time: number,
  remaining: number,
  y = WORLD_H - 16
): void {
  const blink = remaining < 3 ? 0.45 + 0.55 * Math.abs(Math.sin(time * 14)) : 1;
  ctx.save();
  ctx.globalAlpha = blink;

  const grad = ctx.createLinearGradient(0, y - 6, 0, y + 8);
  grad.addColorStop(0, 'rgba(122, 168, 255, 0)');
  grad.addColorStop(0.5, 'rgba(122, 210, 255, 0.9)');
  grad.addColorStop(1, 'rgba(245, 194, 73, 0.2)');
  ctx.fillStyle = grad;
  ctx.fillRect(4, y - 6, WORLD_W - 8, 12);

  ctx.strokeStyle = '#c8f0ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(6, y);
  for (let x = 6; x <= WORLD_W - 6; x += 18) {
    const wave = Math.sin(x * 0.08 + time * 8) * 2.2;
    ctx.lineTo(x, y + wave);
  }
  ctx.stroke();
  ctx.restore();
}

// =========================================================================
// OFFSCREEN 2X BRICK SPRITE CACHE (Eliminates 100+ ctx.clip() & 200+ gradients/frame!)
// =========================================================================
const brickSpriteCache = new Map<string, HTMLCanvasElement>();

function getCachedBrickSprite(
  styleKey: 'obsidian' | 'amethyst' | 'sapphire' | 'marble' | 'relic' | 'gold',
  w: number,
  h: number
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const rw = Math.max(8, Math.round(w));
  const rh = Math.max(8, Math.round(h));
  const cacheKey = `${styleKey}:${rw}x${rh}`;
  const existing = brickSpriteCache.get(cacheKey);
  if (existing) return existing;

  const scale = 2;
  const off = document.createElement('canvas');
  off.width = rw * scale;
  off.height = rh * scale;
  const octx = off.getContext('2d');
  if (!octx) return null;
  octx.scale(scale, scale);

  let topCol = '#FFF4B8';
  let midCol = '#DDA52A';
  let botCol = '#7C4B0A';
  let bevelLight = 'rgba(255, 248, 204, 0.9)';
  let bevelDark = 'rgba(66, 36, 4, 0.66)';
  let rimCol = '#F5C542';
  let isJeweled = true;

  if (styleKey === 'obsidian') {
    topCol = '#161921';
    midCol = '#07080C';
    botCol = '#010103';
    bevelLight = 'rgba(84, 92, 112, 0.42)';
    bevelDark = 'rgba(0, 0, 0, 0.96)';
    rimCol = '#3B4254';
    isJeweled = false;
  } else if (styleKey === 'amethyst') {
    topCol = '#F5D0FE';
    midCol = '#A855F7';
    botCol = '#581C87';
    bevelLight = 'rgba(250, 232, 255, 0.88)';
    bevelDark = 'rgba(46, 16, 101, 0.72)';
    rimCol = '#D8B4FE';
  } else if (styleKey === 'sapphire') {
    topCol = '#E0F7FF';
    midCol = '#38BDF8';
    botCol = '#075985';
    bevelLight = 'rgba(240, 250, 255, 0.92)';
    bevelDark = 'rgba(8, 47, 73, 0.68)';
    rimCol = '#7DD3FC';
  } else if (styleKey === 'marble') {
    topCol = '#F8FAFC';
    midCol = '#94C5E8';
    botCol = '#2C5278';
    bevelLight = 'rgba(255, 255, 255, 0.94)';
    bevelDark = 'rgba(15, 34, 62, 0.62)';
    rimCol = '#CBE8FF';
  } else if (styleKey === 'relic') {
    midCol = '#F5C542';
  }

  // 1. Base metallic/crystal body gradient (rendered ONCE into offscreen cache!)
  const bodyGrad = octx.createLinearGradient(0, 0, 0, rh);
  bodyGrad.addColorStop(0, topCol);
  bodyGrad.addColorStop(0.42, midCol);
  bodyGrad.addColorStop(1, botCol);
  octx.fillStyle = bodyGrad;
  roundRectPath(octx, 0, 0, rw, rh, 2.5);
  octx.fill();

  // 2. Sculpted 4-sided crystal chamfer bevels
  const b = 4.2;
  octx.fillStyle = bevelLight;
  octx.beginPath();
  octx.moveTo(1, 1);
  octx.lineTo(rw - 1, 1);
  octx.lineTo(rw - b, b);
  octx.lineTo(b, b);
  octx.closePath();
  octx.fill();

  octx.fillStyle = styleKey === 'obsidian' ? 'rgba(120, 130, 152, 0.14)' : 'rgba(255, 255, 255, 0.24)';
  octx.beginPath();
  octx.moveTo(1, 1);
  octx.lineTo(b, b);
  octx.lineTo(b, rh - b);
  octx.lineTo(1, rh - 1);
  octx.closePath();
  octx.fill();

  octx.fillStyle = bevelDark;
  octx.beginPath();
  octx.moveTo(b, rh - b);
  octx.lineTo(rw - b, rh - b);
  octx.lineTo(rw - 1, rh - 1);
  octx.lineTo(1, rh - 1);
  octx.closePath();
  octx.fill();

  octx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  octx.beginPath();
  octx.moveTo(rw - b, b);
  octx.lineTo(rw - 1, 1);
  octx.lineTo(rw - 1, rh - 1);
  octx.lineTo(rw - b, rh - b);
  octx.closePath();
  octx.fill();

  // 3. Pre-baked crystal diagonal sheen OR forged obsidian recessed face with corner rivets
  if (isJeweled) {
    const diagGrad = octx.createLinearGradient(0, 0, rw, rh);
    diagGrad.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
    diagGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.08)');
    diagGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.26)');
    diagGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    octx.fillStyle = diagGrad;
    octx.fillRect(2, 2, rw - 4, rh - 4);
  } else {
    octx.fillStyle = '#040508';
    octx.fillRect(b, b, rw - b * 2, rh - b * 2);
    octx.strokeStyle = 'rgba(92, 102, 124, 0.36)';
    octx.lineWidth = 0.9;
    octx.strokeRect(b + 0.5, b + 0.5, rw - b * 2 - 1, rh - b * 2 - 1);
    octx.fillStyle = '#6C768D';
    for (const [rx, ry] of [
      [b + 2.4, b + 2.4],
      [rw - b - 2.4, b + 2.4],
      [b + 2.4, rh - b - 2.4],
      [rw - b - 2.4, rh - b - 2.4],
    ]) {
      octx.beginPath();
      octx.arc(rx, ry, 1.15, 0, Math.PI * 2);
      octx.fill();
    }
  }

  // 4. Outer metallic rim contour
  octx.strokeStyle = rimCol;
  octx.lineWidth = styleKey === 'obsidian' ? 1.2 : 1.35;
  roundRectPath(octx, 0.7, 0.7, rw - 1.4, rh - 1.4, 2.2);
  octx.stroke();

  brickSpriteCache.set(cacheKey, off);
  return off;
}

function drawBrick(ctx: CanvasRenderingContext2D, brick: Brick, time: number): void {
  const { x, y, width: w, height: h, kind } = brick;
  const variant = resolveBrickVariant(kind, brick.color, brick.maxHp);

  let styleKey: 'obsidian' | 'amethyst' | 'sapphire' | 'marble' | 'relic' | 'gold' = 'gold';
  if (kind === 'obsidian') {
    styleKey = 'obsidian';
  } else if (
    (kind === 'bronze' && brick.maxHp >= 5) ||
    kind === 'explosive' ||
    variant === 'explosive_amber' ||
    variant === 'stone_crimson'
  ) {
    styleKey = 'amethyst';
  } else if (
    kind === 'mirror' ||
    variant === 'stone_slate' ||
    variant === 'stone_basalt' ||
    variant === 'granite_heavy'
  ) {
    styleKey = 'sapphire';
  } else if (variant === 'stone_marble') {
    styleKey = 'marble';
  } else if (kind === 'relic') {
    styleKey = 'relic';
  }

  // Ultra-fast single GPU drawImage from pre-baked 2x sprite cache (zero clip, zero per-brick gradients!)
  const cached = getCachedBrickSprite(styleKey, w, h);
  if (cached) {
    ctx.drawImage(cached, x, y, w, h);
  } else {
    ctx.fillStyle = brick.color;
    ctx.fillRect(x, y, w, h);
  }

  // Subtle animated star glint ONLY on special relic/explosive bricks (zero ctx.clip!)
  if (kind === 'relic' || kind === 'explosive') {
    const shimmer = 0.4 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(time * 2.8 + brick.id * 1.7), 2);
    const gx = x + w * 0.5;
    const gy = y + h * 0.5;
    ctx.save();
    ctx.fillStyle = kind === 'explosive' ? '#FAE8FF' : '#FFFBEB';
    ctx.globalAlpha = 0.72 * shimmer;
    ctx.beginPath();
    ctx.moveTo(gx, gy - 4.5);
    ctx.lineTo(gx + 1.1, gy - 1.1);
    ctx.lineTo(gx + 5.5, gy);
    ctx.lineTo(gx + 1.1, gy + 1.1);
    ctx.lineTo(gx, gy + 4.5);
    ctx.lineTo(gx - 1.1, gy + 1.1);
    ctx.lineTo(gx - 5.5, gy);
    ctx.lineTo(gx - 1.1, gy - 1.1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Hit flash highlight
  if (brick.hitFlash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${brick.hitFlash * 0.72})`;
    ctx.fillRect(x, y, w, h);
  }

  // Soryn Prismatic Hardening Armor Overlay (+1 hit crystalline reinforcement!)
  if (kind !== 'obsidian' && (brick.hardenedCount ?? 0) > 0) {
    const hCount = brick.hardenedCount ?? 0;
    const hFlash = brick.hardenedFlash ?? 0;
    const shimmer = 0.65 + 0.35 * Math.sin(time * 4.4 + brick.id * 1.1);
    ctx.save();
    ctx.fillStyle = `rgba(125, 232, 255, ${(0.22 + hFlash * 0.35).toFixed(3)})`;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);

    ctx.strokeStyle = hFlash > 0.2 ? '#FFFFFF' : `rgba(125, 232, 255, ${(0.78 + 0.2 * shimmer).toFixed(3)})`;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

    // 4 sculpted amber-gold crystal corner brackets
    const cb = 5;
    ctx.strokeStyle = '#F5B942';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + 1, y + cb); ctx.lineTo(x + 1, y + 1); ctx.lineTo(x + cb, y + 1);
    ctx.moveTo(x + w - cb, y + 1); ctx.lineTo(x + w - 1, y + 1); ctx.lineTo(x + w - 1, y + cb);
    ctx.moveTo(x + 1, y + h - cb); ctx.lineTo(x + 1, y + h - 1); ctx.lineTo(x + cb, y + h - 1);
    ctx.moveTo(x + w - cb, y + h - 1); ctx.lineTo(x + w - 1, y + h - 1); ctx.lineTo(x + w - 1, y + h - cb);
    ctx.stroke();

    // Compact crystalline reinforcement pips showing hardened armor layers
    const pips = Math.min(3, hCount);
    for (let pi = 0; pi < pips; pi++) {
      const px = x + w - 5.5 - pi * 5.2;
      const py = y + h - 5.2;
      ctx.fillStyle = pi % 2 === 0 ? '#E8FCFF' : '#F5B942';
      ctx.beginPath();
      ctx.moveTo(px, py - 2.6);
      ctx.lineTo(px + 2.2, py);
      ctx.lineTo(px, py + 2.6);
      ctx.lineTo(px - 2.2, py);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Asymmetric Abyss Brick Overlays: 2x1 Runic Monolith & 2x2 Resonance Core
  if (brick.brickSize === '2x1') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 217, 122, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
    const cxm = x + w * 0.5;
    const cym = y + h * 0.5;
    ctx.strokeStyle = 'rgba(255, 240, 178, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cxm - 7, cym - 4);
    ctx.lineTo(cxm, cym - 7);
    ctx.lineTo(cxm + 7, cym - 4);
    ctx.moveTo(cxm - 7, cym + 4);
    ctx.lineTo(cxm, cym + 7);
    ctx.lineTo(cxm + 7, cym + 4);
    ctx.stroke();
    ctx.restore();
  } else if (brick.brickSize === '2x2') {
    const cxr = x + w * 0.5;
    const cyr = y + h * 0.5;
    const pulse = 0.65 + 0.35 * Math.sin(time * 5.2 + brick.id);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 217, 84, ${(0.75 + 0.25 * pulse).toFixed(3)})`;
    ctx.lineWidth = 2.0;
    ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
    ctx.fillStyle = `rgba(192, 132, 252, ${(0.24 * pulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(cxr, cyr, Math.min(w, h) * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFF5B8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cxr, cyr - 11);
    ctx.lineTo(cxr + 11, cyr);
    ctx.lineTo(cxr, cyr + 11);
    ctx.lineTo(cxr - 11, cyr);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // Directional Energy Shield Face (Abyss 6:00+): bright metallic cyan-gold deflector bar on shielded edge
  if (brick.directionalShield) {
    ctx.save();
    ctx.strokeStyle = '#7DE8FF';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (brick.directionalShield === 'bottom') {
      ctx.moveTo(x + 2, y + h - 1.5);
      ctx.lineTo(x + w - 2, y + h - 1.5);
    } else if (brick.directionalShield === 'top') {
      ctx.moveTo(x + 2, y + 1.5);
      ctx.lineTo(x + w - 2, y + 1.5);
    } else if (brick.directionalShield === 'left') {
      ctx.moveTo(x + 1.5, y + 2);
      ctx.lineTo(x + 1.5, y + h - 2);
    } else {
      ctx.moveTo(x + w - 1.5, y + 2);
      ctx.lineTo(x + w - 1.5, y + h - 2);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Armor reinforcement corner rivets for heavy multi-HP bricks (3-HP Granite, 4-HP Deep Steel, 5-HP Mythic Alloy)
  if (kind === 'bronze' && brick.maxHp >= 3) {
    const rivetColor =
      brick.maxHp >= 5 ? '#FFE599' : brick.maxHp === 4 ? '#A8D4FF' : '#D5E1F2';
    ctx.fillStyle = rivetColor;
    const inset = 3.2;
    ctx.fillRect(x + inset, y + inset, 2.2, 2.2);
    ctx.fillRect(x + w - inset - 2.2, y + inset, 2.2, 2.2);
    ctx.fillRect(x + inset, y + h - inset - 2.2, 2.2, 2.2);
    ctx.fillRect(x + w - inset - 2.2, y + h - inset - 2.2, 2.2, 2.2);
    if (brick.maxHp >= 4) {
      // Subtle metallic center crest bar distinguishing 4-HP & 5-HP fortified stones
      ctx.strokeStyle = brick.maxHp >= 5 ? 'rgba(255, 224, 130, 0.78)' : 'rgba(155, 210, 255, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
    }
  }

  // Delicate branching hairline cracks ONLY when a multi-hit brick has been damaged
  if (kind !== 'obsidian' && brick.hp < brick.maxHp) {
    const hitsTaken = brick.maxHp - brick.hp;
    ctx.strokeStyle = 'rgba(8, 12, 22, 0.86)';
    ctx.lineWidth = hitsTaken >= 3 ? 1.55 : 1.25;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.34, y + 3);
    ctx.lineTo(x + w * 0.44, y + h * 0.42);
    ctx.lineTo(x + w * 0.39, y + h * 0.74);
    ctx.moveTo(x + w * 0.44, y + h * 0.42);
    ctx.lineTo(x + w * 0.56, y + h * 0.56);
    if (hitsTaken >= 2) {
      ctx.moveTo(x + w * 0.7, y + 3);
      ctx.lineTo(x + w * 0.62, y + h * 0.48);
      ctx.lineTo(x + w * 0.68, y + h - 3);
    }
    if (hitsTaken >= 3) {
      ctx.moveTo(x + w * 0.2, y + h * 0.55);
      ctx.lineTo(x + w * 0.44, y + h * 0.42);
      ctx.lineTo(x + w * 0.82, y + h * 0.64);
    }
    ctx.stroke();
  }
}

function drawPaddle(
  ctx: CanvasRenderingContext2D,
  paddle: Paddle,
  skinId: PaddleSkinId,
  hasPower: boolean,
  charge: number,
  chargeMax: number,
  chargeRatio: number,
  powerReady: boolean,
  time: number
): void {
  const skin = getPaddleSkin(skinId);
  const stunJitter = paddle.stunTimer > 0 ? Math.sin(time * 62) * 2.2 : 0;
  const left = paddle.x - paddle.width / 2 + stunJitter;
  const top = paddle.y;
  const w = paddle.width;
  const h = paddle.height;
  const cx = paddle.x + stunJitter;

  ctx.save();

  // Ancient forged bronze chain/rope rail track spanning across the arena
  const railY = top + h * 0.56;
  ctx.strokeStyle = 'rgba(20, 14, 10, 0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, railY + 1);
  ctx.lineTo(WORLD_W, railY + 1);
  ctx.stroke();

  ctx.strokeStyle = skinId === 'frost' ? '#4a6b8a' : skinId === 'thunder' ? '#3d587d' : '#735334';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, railY);
  ctx.lineTo(WORLD_W, railY);
  ctx.stroke();

  ctx.strokeStyle =
    skinId === 'thunder'
      ? 'rgba(126, 243, 255, 0.35)'
      : skinId === 'fiery'
        ? 'rgba(255, 145, 77, 0.38)'
        : 'rgba(235, 196, 134, 0.42)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(0, railY - 0.5);
  ctx.lineTo(WORLD_W, railY - 0.5);
  ctx.stroke();
  ctx.setLineDash([]);

  // GPU-fast outer aura when power is ready, stunned, or firing laser (zero shadowBlur!)
  if (powerReady && hasPower) {
    const readyPulse = 0.55 + 0.45 * Math.sin(time * 10);
    ctx.save();
    ctx.strokeStyle = skin.accent;
    ctx.globalAlpha = 0.35 + readyPulse * 0.45;
    ctx.lineWidth = 3.2;
    roundRectPath(ctx, left - 4, top - 4, w + 8, h + 8, 12);
    ctx.stroke();
    ctx.restore();
  } else if (paddle.stunTimer > 0 || paddle.laserActive) {
    ctx.save();
    ctx.strokeStyle = paddle.stunTimer > 0 ? '#6be8ff' : '#ffd94a';
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 2.6;
    roundRectPath(ctx, left - 3, top - 3, w + 6, h + 6, 11);
    ctx.stroke();
    ctx.restore();
  }

  const classicalBossSprite = getPaddleSpriteAsset(skinId);
  if (classicalBossSprite && paddle.stunTimer <= 0) {
    // Unified Classical V-Notch Architecture rendered in ONE seamless draw call with STRICT FIXED
    // vertical height (`FIXED_SPRITE_H = 26`, `scaleY = 1`) â€” zero slice seams, zero vertical growth!
    const FIXED_SPRITE_H = 26;
    const drawW = w + 8;
    const drawH = FIXED_SPRITE_H;
    const drawX = cx - drawW / 2;
    const drawY = top - 3;

    ctx.save();
    ctx.drawImage(classicalBossSprite, drawX, drawY, drawW, drawH);
    if (paddle.hitFlash > 0.04) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.55, paddle.hitFlash * 0.55);
      ctx.drawImage(classicalBossSprite, drawX, drawY, drawW, drawH);
    }
    ctx.restore();

    // Crisp luminous top bounce line along the upper rim for razor-sharp mobile readability
    ctx.save();
    ctx.strokeStyle =
      skinId === 'thunder'
        ? 'rgba(224, 250, 255, 0.85)'
        : skinId === 'solis'
          ? 'rgba(198, 245, 255, 0.86)'
          : skinId === 'marduk'
            ? 'rgba(255, 244, 204, 0.86)'
            : 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(left + 12, top + 0.5);
    ctx.lineTo(left + w - 12, top + 0.5);
    ctx.stroke();
    ctx.restore();
  } else {
    // Main paddle hull tailored to elemental skins / stunned state / fallback while sprite loads
    const bodyGrad = ctx.createLinearGradient(left, top, left, top + h);
    if (paddle.stunTimer > 0) {
      bodyGrad.addColorStop(0, '#dcf8ff');
      bodyGrad.addColorStop(0.5, '#52c8ff');
      bodyGrad.addColorStop(1, '#1d4d9c');
    } else if (paddle.hitFlash > 0) {
      bodyGrad.addColorStop(0, '#fff2d6');
      bodyGrad.addColorStop(1, skin.accent);
    } else if (skinId === 'thunder') {
      bodyGrad.addColorStop(0, '#2a5a9c');
      bodyGrad.addColorStop(0.52, '#132a54');
      bodyGrad.addColorStop(1, '#081229');
    } else if (skinId === 'fiery') {
      bodyGrad.addColorStop(0, '#7a2510');
      bodyGrad.addColorStop(0.52, '#3d1007');
      bodyGrad.addColorStop(1, '#1c0603');
    } else if (skinId === 'frost') {
      bodyGrad.addColorStop(0, '#59a6d1');
      bodyGrad.addColorStop(0.52, '#24587d');
      bodyGrad.addColorStop(1, '#102942');
    } else if (skinId === 'gold') {
      bodyGrad.addColorStop(0, '#f7d87c');
      bodyGrad.addColorStop(0.5, '#b87d1e');
      bodyGrad.addColorStop(1, '#5e3a09');
    } else {
      bodyGrad.addColorStop(0, '#2A4A7F');
      bodyGrad.addColorStop(0.45, '#14274D');
      bodyGrad.addColorStop(1, '#08132B');
    }

    ctx.fillStyle = bodyGrad;
    roundRectPath(ctx, left, top + 1, w, h - 1, 7);
    ctx.fill();

    if (skinId === 'classic' && paddle.stunTimer <= 0) {
      ctx.save();
      const capGrad = ctx.createLinearGradient(left, top, left, top + h);
      capGrad.addColorStop(0, '#FFF4C2');
      capGrad.addColorStop(0.42, '#DFAC3C');
      capGrad.addColorStop(0.78, '#9A6B1C');
      capGrad.addColorStop(1, '#5E3B08');
      ctx.fillStyle = capGrad;
      roundRectPath(ctx, left - 1, top + 0.5, 14, h, 6);
      ctx.fill();
      roundRectPath(ctx, left + w - 13, top + 0.5, 14, h, 6);
      ctx.fill();

      ctx.strokeStyle = '#E5B94C';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(left + 12, top + h - 1.5);
      ctx.lineTo(cx - 10, top + h - 1.5);
      ctx.lineTo(cx, top + h + 3.5);
      ctx.lineTo(cx + 10, top + h - 1.5);
      ctx.lineTo(left + w - 12, top + h - 1.5);
      ctx.stroke();
      ctx.restore();
    }

    const rimGrad = ctx.createLinearGradient(left, top - 1, left, top + 7);
    if (skinId === 'thunder') {
      rimGrad.addColorStop(0, '#aef5ff');
      rimGrad.addColorStop(0.55, '#42a8e0');
      rimGrad.addColorStop(1, '#163a6e');
    } else if (skinId === 'fiery') {
      rimGrad.addColorStop(0, '#ffbf69');
      rimGrad.addColorStop(0.55, '#c44618');
      rimGrad.addColorStop(1, '#471508');
    } else if (skinId === 'frost') {
      rimGrad.addColorStop(0, '#e8fcff');
      rimGrad.addColorStop(0.55, '#7adfff');
      rimGrad.addColorStop(1, '#26648c');
    } else if (skinId === 'gold') {
      rimGrad.addColorStop(0, '#fff4c2');
      rimGrad.addColorStop(0.55, '#e0a938');
      rimGrad.addColorStop(1, '#7a4d0e');
    } else {
      rimGrad.addColorStop(0, '#FFF4C2');
      rimGrad.addColorStop(0.55, '#D4A138');
      rimGrad.addColorStop(1, '#1E3A6E');
    }
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.moveTo(left + 2, top + 5.5);
    ctx.quadraticCurveTo(cx, top - 2.5, left + w - 2, top + 5.5);
    ctx.lineTo(left + w - 2, top + 7.5);
    ctx.lineTo(left + 2, top + 7.5);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    const topGlowColor =
      paddle.stunTimer > 0
        ? '#00D4FF'
        : skinId === 'thunder' || skinId === 'frost'
          ? '#00D4FF'
          : skinId === 'fiery'
            ? '#FF3B30'
            : '#F5C542';
    ctx.strokeStyle = topGlowColor;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(left + 3, top + 4.8);
    ctx.quadraticCurveTo(cx, top - 3.0, left + w - 3, top + 4.8);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  // Custom elemental accents ONLY on fallback / non-sprite paddles (keeps classical Zeus & Marduk silhouettes crisp!)
  if (!classicalBossSprite && skinId === 'thunder') {
    // Twin crackling lightning coils at the ends
    ctx.strokeStyle = '#9cf5ff';
    ctx.lineWidth = 1.6;
    for (const side of [-1, 1]) {
      const tx = cx + side * (w * 0.44);
      ctx.beginPath();
      ctx.moveTo(tx, top + 3);
      ctx.lineTo(tx + side * 3 + Math.sin(time * 36 + side) * 2.2, top - 5);
      ctx.stroke();
    }
  } else if (skinId === 'fiery') {
    // Glowing molten magma vents & flickering flame tips on the edges
    const glow = 0.6 + 0.4 * Math.sin(time * 12);
    ctx.fillStyle = `rgba(255, 168, 56, ${glow})`;
    for (const side of [-1, 1]) {
      const fx = cx + side * (w * 0.43);
      ctx.beginPath();
      ctx.moveTo(fx, top - 4.5);
      ctx.lineTo(fx + 3.8, top + 5);
      ctx.lineTo(fx - 3.8, top + 5);
      ctx.closePath();
      ctx.fill();
    }
  } else if (skinId === 'frost') {
    // Faceted ice crystal spires on corners
    ctx.fillStyle = '#d9fbff';
    for (const side of [-1, 1]) {
      const ix = cx + side * (w * 0.43);
      ctx.beginPath();
      ctx.moveTo(ix, top - 5);
      ctx.lineTo(ix + 4, top + 5);
      ctx.lineTo(ix - 4, top + 5);
      ctx.closePath();
      ctx.fill();
    }
  } else if (skinId === 'gold') {
    // Royal sapphire center medallion + gilded laurel corner studs
    ctx.fillStyle = '#4ad2ff';
    ctx.beginPath();
    ctx.moveTo(cx, top - 0.5);
    ctx.lineTo(cx + 5.5, top + 4);
    ctx.lineTo(cx, top + 8.5);
    ctx.lineTo(cx - 5.5, top + 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff3b8';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (!classicalBossSprite) {
    // Classic warm brass rivets ONLY on procedural fallback while sprite loads
    ctx.fillStyle = '#e8c27a';
    for (const rx of [left + 6.5, left + w - 6.5]) {
      ctx.beginPath();
      ctx.arc(rx, top + 5, 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(rx, top + h - 5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // =========================================================
  // SEGMENTED "QUADRADINHOS" POWER CHARGE BAR INSIDE PADDLE
  // =========================================================
  if (hasPower) {
    const clamped = Math.max(0, Math.min(1, chargeRatio));
    const exactPerHit = chargeMax >= 4 && chargeMax <= 12;
    const numCells = exactPerHit ? chargeMax : 10;
    const barPadX = 14;
    const barX = left + barPadX;
    const barY = top + h - 5.5;
    const barW = Math.max(24, w - barPadX * 2);
    const barH = 4.5;
    const gap = numCells >= 10 ? 1.6 : 2.0;
    const cellW = (barW - gap * (numCells - 1)) / numCells;

    const exactProgress = exactPerHit ? charge : clamped * numCells;
    const litCells = powerReady ? numCells : Math.floor(exactProgress);
    const partialFrac = powerReady || exactPerHit ? 0 : exactProgress - litCells;
    // Pronounced rhythmic blink when the bar is 100% charged so the player notices immediately!
    const readyBlink = powerReady ? 0.5 + 0.5 * Math.sin(time * 13) : 1;

    for (let i = 0; i < numCells; i++) {
      const cxCell = barX + i * (cellW + gap);
      const isLit = i < litCells;
      const isChargingCell = !isLit && i === litCells && partialFrac > 0.05;

      // Dark recessed socket
      ctx.fillStyle = 'rgba(4, 6, 12, 0.92)';
      roundRectPath(ctx, cxCell, barY, cellW, barH, 1.2);
      ctx.fill();

      if (isLit) {
        const t = i / Math.max(1, numCells - 1);
        ctx.save();
        // Glowing under-light bleeding downward beneath each lit square (pulses strongly when ready!)
        const underG = ctx.createRadialGradient(
          cxCell + cellW / 2,
          barY + barH + 1,
          0.5,
          cxCell + cellW / 2,
          barY + barH + 3,
          powerReady ? 10 : 8
        );
        underG.addColorStop(0, powerReady && readyBlink > 0.65 ? '#FFFFFF' : skin.accent);
        underG.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = powerReady ? 0.1 + readyBlink * 0.78 : 0.35;
        ctx.fillStyle = underG;
        ctx.fillRect(cxCell - 5, barY + barH - 1, cellW + 10, 14);

        ctx.globalAlpha = powerReady ? 0.22 + readyBlink * 0.78 : 1;
        ctx.fillStyle =
          powerReady && readyBlink > 0.72
            ? '#FFFFFF'
            : t > 0.68
              ? skin.barEnd
              : skin.barStart;
        roundRectPath(ctx, cxCell + 0.4, barY + 0.4, cellW - 0.8, barH - 0.8, 1);
        ctx.fill();

        // Crisp bright center highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.fillRect(cxCell + 1, barY + 0.8, Math.max(1, cellW - 2), 1.3);
        ctx.restore();
      } else if (isChargingCell) {
        ctx.save();
        ctx.globalAlpha = 0.25 + partialFrac * 0.48;
        ctx.fillStyle = skin.barStart;
        roundRectPath(ctx, cxCell + 0.4, barY + 0.4, cellW - 0.8, barH - 0.8, 1);
        ctx.fill();
        ctx.restore();
      }

      // Crisp border around every single square cell (blinks brightly when ready!)
      ctx.strokeStyle = isLit
        ? powerReady
          ? `rgba(255, 255, 255, ${0.28 + readyBlink * 0.72})`
          : 'rgba(255, 255, 255, 0.78)'
        : 'rgba(255, 232, 184, 0.3)';
      ctx.lineWidth = isLit ? (powerReady ? 1.1 : 0.9) : 0.7;
      roundRectPath(ctx, cxCell, barY, cellW, barH, 1.2);
      ctx.stroke();
    }
  } else if (!classicalBossSprite || paddle.stunTimer > 0) {
    // Fallback gold chevron emblem while classic sprite loads
    ctx.save();
    ctx.fillStyle = '#E5B94C';
    ctx.beginPath();
    ctx.moveTo(cx - 8, top + 9.5);
    ctx.lineTo(cx, top + h - 3.5);
    ctx.lineTo(cx + 8, top + 9.5);
    ctx.lineTo(cx + 4.5, top + 9.5);
    ctx.lineTo(cx, top + h - 6.5);
    ctx.lineTo(cx - 4.5, top + 9.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Crackling electric arcs dancing across paddle while stunned
  if (paddle.stunTimer > 0) {
    ctx.strokeStyle = '#fff5b8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(left + 4, top + h / 2);
    for (let i = 1; i <= 6; i++) {
      const sx = left + 4 + ((w - 8) * i) / 6;
      const sy = top + h / 2 + Math.sin(time * 48 + i * 3.1) * 9;
      ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }

  if (paddle.laserActive) {
    const pulse = 0.7 + 0.3 * Math.sin(time * 16);
    ctx.fillStyle = `rgba(255, 232, 112, ${pulse})`;
    for (const tipX of [left + 10, left + w - 10]) {
      ctx.beginPath();
      ctx.moveTo(tipX, top - 8);
      ctx.lineTo(tipX - 5, top + 2);
      ctx.lineTo(tipX + 5, top + 2);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawBall(
  ctx: CanvasRenderingContext2D,
  ball: Ball,
  skinId: BallSkinId,
  showTapSelectRing: boolean,
  time: number
): void {
  const r = ball.radius;
  ctx.save();

  // Subtle pulsing tap ring ONLY before the phase begins so the player knows they can click the ball
  if (showTapSelectRing) {
    const ringPulse = 0.5 + 0.5 * Math.sin(time * 6);
    ctx.save();
    ctx.strokeStyle = '#F5C542';
    ctx.globalAlpha = 0.42 + ringPulse * 0.48;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, r + 5.5 + ringPulse * 2.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Clean 3D metallic sphere matching the exact selection/shop colors (ZERO tail, ZERO outer glow!)
  const grad = ctx.createRadialGradient(
    ball.x - r * 0.32,
    ball.y - r * 0.36,
    r * 0.08,
    ball.x,
    ball.y,
    r
  );

  let rimColor = '#9FB1C7';
  if (ball.fireball) {
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.28, '#FFE58F');
    grad.addColorStop(0.62, '#FF7B33');
    grad.addColorStop(0.88, '#B91C1C');
    grad.addColorStop(1, '#450A0A');
    rimColor = '#FF7B33';
  } else if (skinId === 'storm') {
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.28, '#B6F6FF');
    grad.addColorStop(0.62, '#2286E8');
    grad.addColorStop(0.88, '#0F3478');
    grad.addColorStop(1, '#071535');
    rimColor = '#38BDF8';
  } else if (skinId === 'marduk') {
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.28, '#FFEFBA');
    grad.addColorStop(0.62, '#D98719');
    grad.addColorStop(0.88, '#6E3210');
    grad.addColorStop(1, '#2B1205');
    rimColor = '#F5B942';
  } else if (skinId === 'aethel') {
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.28, '#C6F5FF');
    grad.addColorStop(0.6, '#3B5B9E');
    grad.addColorStop(0.86, '#19234D');
    grad.addColorStop(1, '#090E24');
    rimColor = '#7DE8FF';
  } else {
    // steel (AÃ§o)
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.28, '#DCE5F2');
    grad.addColorStop(0.62, '#7C8EA6');
    grad.addColorStop(0.88, '#334155');
    grad.addColorStop(1, '#141C29');
    rimColor = '#9FB1C7';
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Crisp studio upper-left specular highlight matching the selection icon
  ctx.save();
  ctx.translate(ball.x - r * 0.28, ball.y - r * 0.34);
  ctx.rotate(-0.45);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.28, r * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Matching internal emblem for TrovÃ£o & Marduk (clean, inside sphere â€” no outer effects!)
  if (!ball.fireball && skinId === 'storm') {
    ctx.save();
    ctx.strokeStyle = 'rgba(230, 252, 255, 0.9)';
    ctx.lineWidth = Math.max(1.2, r * 0.14);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ball.x + r * 0.08, ball.y - r * 0.52);
    ctx.lineTo(ball.x - r * 0.18, ball.y - r * 0.02);
    ctx.lineTo(ball.x + r * 0.14, ball.y - r * 0.02);
    ctx.lineTo(ball.x - r * 0.12, ball.y + r * 0.52);
    ctx.stroke();
    ctx.restore();
  } else if (!ball.fireball && skinId === 'marduk') {
    ctx.save();
    ctx.strokeStyle = 'rgba(105, 40, 8, 0.5)';
    ctx.lineWidth = Math.max(1.0, r * 0.11);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ball.x - r * 0.4, ball.y - r * 0.14);
    ctx.lineTo(ball.x + r * 0.4, ball.y - r * 0.14);
    ctx.moveTo(ball.x - r * 0.26, ball.y + r * 0.12);
    ctx.lineTo(ball.x + r * 0.26, ball.y + r * 0.12);
    ctx.moveTo(ball.x, ball.y - r * 0.42);
    ctx.lineTo(ball.x, ball.y + r * 0.4);
    ctx.stroke();
    ctx.restore();
  } else if (!ball.fireball && skinId === 'aethel') {
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 185, 66, 0.8)';
    ctx.lineWidth = Math.max(1.0, r * 0.11);
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, r * 0.36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#E6FCFF';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

let drachmaCoinSprite: HTMLCanvasElement | null = null;

function getCachedDrachmaSprite(): HTMLCanvasElement {
  if (drachmaCoinSprite) return drachmaCoinSprite;
  const size = 36;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const octx = c.getContext('2d');
  if (octx) {
    const cx = size / 2;
    const r = size / 2 - 2;
    const g = octx.createRadialGradient(cx - r * 0.3, cx - r * 0.3, 1, cx, cx, r);
    g.addColorStop(0, '#fff7cc');
    g.addColorStop(0.55, '#e8b338');
    g.addColorStop(1, '#8c5a10');
    octx.fillStyle = g;
    octx.beginPath();
    octx.arc(cx, cx, r, 0, Math.PI * 2);
    octx.fill();

    octx.strokeStyle = '#fff1b3';
    octx.lineWidth = 2;
    octx.stroke();

    octx.fillStyle = 'rgba(110, 68, 12, 0.7)';
    octx.beginPath();
    octx.arc(cx, cx, r * 0.36, 0, Math.PI * 2);
    octx.fill();
  }
  drachmaCoinSprite = c;
  return c;
}

function drawLootDrop(ctx: CanvasRenderingContext2D, drop: LootDrop): void {
  ctx.save();
  ctx.translate(drop.x, drop.y);

  if (drop.kind === 'drachma') {
    // 3D spinning antique Greek gold Drachma coin (pre-baked 2x sprite â€” zero per-coin gradients!)
    const spinW = Math.max(0.28, Math.abs(Math.cos(drop.spin)));
    const r = drop.radius;
    ctx.scale(spinW, 1);
    ctx.drawImage(getCachedDrachmaSprite(), -r - 1, -r - 1, (r + 1) * 2, (r + 1) * 2);
  } else if (drop.kind === 'abyss_amber') {
    // Common Exclusive Abyss Drop: Faceted Glowing Amber Shard (+6 base gold)
    const r = drop.radius;
    ctx.rotate(Math.sin(drop.spin * 0.9) * 0.32);
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.12);
    ctx.lineTo(r * 0.78, -r * 0.25);
    ctx.lineTo(r * 0.52, r * 0.95);
    ctx.lineTo(-r * 0.52, r * 0.95);
    ctx.lineTo(-r * 0.78, -r * 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.72);
    ctx.lineTo(r * 0.28, -r * 0.12);
    ctx.lineTo(0, r * 0.42);
    ctx.lineTo(-r * 0.28, -r * 0.12);
    ctx.closePath();
    ctx.fill();
  } else if (drop.kind === 'abyss_ingot') {
    // Uncommon Abyss Drop: 3D beveled Gold Bullion Ingot (+15 base gold)
    const r = drop.radius;
    const tilt = Math.sin(drop.spin * 0.75) * 0.22;
    ctx.rotate(tilt);

    // Trapezoid bullion base
    const g = ctx.createLinearGradient(-r, -r * 0.6, r, r * 0.6);
    g.addColorStop(0, '#FFF5BD');
    g.addColorStop(0.45, '#F5C542');
    g.addColorStop(1, '#9A630D');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, -r * 0.48);
    ctx.lineTo(r * 0.78, -r * 0.48);
    ctx.lineTo(r * 1.05, r * 0.48);
    ctx.lineTo(-r * 1.05, r * 0.48);
    ctx.closePath();
    ctx.fill();

    // Top flat specular bar
    ctx.fillStyle = '#FFF9D6';
    ctx.beginPath();
    ctx.moveTo(-r * 0.56, -r * 0.32);
    ctx.lineTo(r * 0.56, -r * 0.32);
    ctx.lineTo(r * 0.7, r * 0.14);
    ctx.lineTo(-r * 0.7, r * 0.14);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#FFE999';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, -r * 0.48);
    ctx.lineTo(r * 0.78, -r * 0.48);
    ctx.lineTo(r * 1.05, r * 0.48);
    ctx.lineTo(-r * 1.05, r * 0.48);
    ctx.closePath();
    ctx.stroke();
  } else if (drop.kind === 'abyss_chalice') {
    // Rare Abyss Drop: Golden Ritual Chalice with glowing Cyan Gem (+40 base gold)
    const r = drop.radius;
    const pulse = 1 + Math.sin(drop.spin * 1.1) * 0.06;
    ctx.scale(pulse, pulse);
    ctx.rotate(Math.sin(drop.spin * 0.6) * 0.14);

    // Subtle cyan-gold aura ring
    const aura = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.55);
    aura.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
    aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
    ctx.fill();


    const g = ctx.createLinearGradient(-r * 0.7, -r, r * 0.7, r);
    g.addColorStop(0, '#FFF6C4');
    g.addColorStop(0.5, '#F5C542');
    g.addColorStop(1, '#8C580C');
    ctx.fillStyle = g;

    // Chalice cup
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, -r * 0.78);
    ctx.lineTo(r * 0.78, -r * 0.78);
    ctx.quadraticCurveTo(r * 0.65, r * 0.08, 0, r * 0.18);
    ctx.quadraticCurveTo(-r * 0.65, r * 0.08, -r * 0.78, -r * 0.78);
    ctx.closePath();
    ctx.fill();

    // Stem + Pedestal
    ctx.fillRect(-r * 0.16, r * 0.12, r * 0.32, r * 0.56);
    ctx.beginPath();
    ctx.moveTo(-r * 0.56, r * 0.85);
    ctx.lineTo(r * 0.56, r * 0.85);
    ctx.lineTo(r * 0.36, r * 0.62);
    ctx.lineTo(-r * 0.36, r * 0.62);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#FFF1B3';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Glowing cyan center gem
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(r * 0.25, -r * 0.32);
    ctx.lineTo(0, -r * 0.08);
    ctx.lineTo(-r * 0.25, -r * 0.32);
    ctx.closePath();
    ctx.fill();
  } else if (drop.kind === 'abyss_crown') {
    // Ultra-Rare Legendary Abyss Drop: Divine Royal Crown with Radiant Starburst & Violet-Gold Halo (+100 base gold!)
    const r = drop.radius;
    const pulse = 1 + Math.sin(drop.spin * 1.6) * 0.09;
    ctx.scale(pulse, pulse);

    const aura = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.05);
    aura.addColorStop(0, 'rgba(255, 243, 176, 0.72)');
    aura.addColorStop(0.48, 'rgba(192, 132, 252, 0.42)');
    aura.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.05, 0, Math.PI * 2);
    ctx.fill();

    // Rotating 4-point legendary sparkle behind the ultra-rare Crown
    ctx.save();
    ctx.rotate(drop.spin * 0.45);
    ctx.fillStyle = 'rgba(255, 247, 194, 0.58)';
    for (let k = 0; k < 4; k++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.7);
      ctx.lineTo(r * 0.18, 0);
      ctx.lineTo(-r * 0.18, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();


    const g = ctx.createLinearGradient(-r, -r * 0.7, r, r * 0.7);
    g.addColorStop(0, '#FFF9CC');
    g.addColorStop(0.45, '#FFD954');
    g.addColorStop(1, '#B4690E');
    ctx.fillStyle = g;

    // 3-peak divine crown silhouette
    ctx.beginPath();
    ctx.moveTo(-r * 0.92, r * 0.52);
    ctx.lineTo(-r * 1.0, -r * 0.48);
    ctx.lineTo(-r * 0.42, -r * 0.02);
    ctx.lineTo(0, -r * 0.82);
    ctx.lineTo(r * 0.42, -r * 0.02);
    ctx.lineTo(r * 1.0, -r * 0.48);
    ctx.lineTo(r * 0.92, r * 0.52);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#FFF5C2';
    ctx.lineWidth = 1.35;
    ctx.stroke();

    // Crown headband jewels
    const jewels = [
      { x: -r * 0.46, y: r * 0.22, c: '#38BDF8' },
      { x: 0, y: r * 0.18, c: '#E879F9' },
      { x: r * 0.46, y: r * 0.22, c: '#38BDF8' },
    ];
    for (const j of jewels) {
      ctx.fillStyle = j.c;
      ctx.beginPath();
      ctx.arc(j.x, j.y, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Faceted glowing Olympian Ether Crystal Shard!
    const r = drop.radius;
    ctx.rotate(Math.sin(drop.spin * 0.7) * 0.35);

    // Outer crystal facet
    ctx.fillStyle = drop.color;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.25);
    ctx.lineTo(r * 0.72, 0);
    ctx.lineTo(0, r * 1.25);
    ctx.lineTo(-r * 0.72, 0);
    ctx.closePath();
    ctx.fill();

    // Bright specular left-top crystal plane
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.25);
    ctx.lineTo(0, 0);
    ctx.lineTo(-r * 0.72, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.25);
    ctx.lineTo(r * 0.72, 0);
    ctx.lineTo(0, r * 1.25);
    ctx.lineTo(-r * 0.72, 0);
    ctx.closePath();
    ctx.stroke();
  }

  ctx.restore();
}

function drawPowerUp(ctx: CanvasRenderingContext2D, item: PowerUpItem, time: number): void {
  const meta = POWERUP_META[item.type];
  const pulse = 1 + 0.08 * Math.sin(time * 8 + item.pulse);
  const r = item.radius * pulse;

  ctx.save();
  // Lightweight GPU-native outer glow ring (zero shadowBlur!)
  ctx.fillStyle = meta.color;
  ctx.globalAlpha = 0.2;
  ctx.beginPath();
  ctx.arc(item.x, item.y, r + 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#141024';
  ctx.beginPath();
  ctx.arc(item.x, item.y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = meta.color;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.globalAlpha = 0.25;
  ctx.fillStyle = meta.color;
  ctx.beginPath();
  ctx.arc(item.x, item.y, r - 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(meta.short, item.x, item.y + 0.5);

  ctx.restore();
}

function drawLaserBolt(ctx: CanvasRenderingContext2D, bolt: LaserBolt, time: number): void {
  ctx.save();
  if (bolt.kind === 'orb_lightning') {
    // Rich Zeus-style crackling ascending plasma bolt emitted by Storm Orb!
    if (bolt.trail.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(0, 145, 255, 0.35)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(bolt.trail[0].x, bolt.trail[0].y);
      for (let i = 1; i < bolt.trail.length; i++) {
        ctx.lineTo(bolt.trail[i].x + Math.sin(time * 42 + i * 3.1) * 3.5, bolt.trail[i].y);
      }
      ctx.lineTo(bolt.x, bolt.y);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(0, 212, 255, 0.75)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
    }

    const angle = Math.atan2(bolt.vy, bolt.vx) + Math.PI / 2;
    ctx.translate(bolt.x, bolt.y);
    ctx.rotate(angle);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const p1x = Math.sin(time * 46 + bolt.pulse) * 6;
    const p2x = -Math.cos(time * 40 + bolt.pulse) * 6;
    const p3x = Math.sin(time * 52 + bolt.pulse + 1.5) * 4;

    // 1. Wide outer electric blue plasma bloom (zero shadowBlur!)
    ctx.strokeStyle = 'rgba(0, 140, 255, 0.26)';
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(0, 20);
    ctx.lineTo(p1x, 8);
    ctx.lineTo(p2x, -4);
    ctx.lineTo(p3x, -14);
    ctx.lineTo(0, -24);
    ctx.stroke();

    // 2. Vivid cyan plasma ribbon
    ctx.strokeStyle = '#00D4FF';
    ctx.lineWidth = 5;
    ctx.stroke();

    // 3. Blinding white-hot lightning core
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.1;
    ctx.stroke();

    // 4. Crackling side forks
    ctx.strokeStyle = '#9EF6FF';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p1x, 8);
    ctx.lineTo(p1x - 11, 1);
    ctx.moveTo(p2x, -4);
    ctx.lineTo(p2x + 11, -11);
    ctx.stroke();

    // 5. Luminous spearhead flash at tip
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, -23, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const laserAngle = Math.atan2(bolt.vy, bolt.vx) + Math.PI / 2;
  ctx.translate(bolt.x, bolt.y);
  ctx.rotate(laserAngle);
  // Crisp soft halo rect (zero shadowBlur on rapid laser salvos!)
  ctx.fillStyle = bolt.reflected ? 'rgba(0, 212, 255, 0.32)' : 'rgba(255, 217, 74, 0.32)';
  roundRectPath(ctx, -bolt.width / 2 - 2.2, -bolt.height / 2 - 2, bolt.width + 4.4, bolt.height + 4, 3);
  ctx.fill();
  ctx.fillStyle = bolt.reflected ? '#e8fbff' : '#fff8c9';
  roundRectPath(ctx, -bolt.width / 2, -bolt.height / 2, bolt.width, bolt.height, 2);
  ctx.fill();
  ctx.strokeStyle = bolt.reflected ? '#38bdf8' : '#ffbf29';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function drawBoss(ctx: CanvasRenderingContext2D, boss: Boss, time: number): void {
  ctx.save();
  const cx = boss.x + boss.recoilX;
  const cy = boss.y;
  const hw = boss.width / 2;
  const hh = boss.height / 2;
  const isEnraged = boss.phase === 2;
  const isIris = boss.kind === 'iris';
  const isHades = boss.kind === 'hades';
  const isPoseidon = boss.kind === 'poseidon';
  const isAthena = boss.kind === 'athena';
  const isMesoSub =
    boss.kind === 'pazuzu' ||
    boss.kind === 'ishtar' ||
    boss.kind === 'gilgamesh' ||
    boss.kind === 'tiamat';
  const isMarduk = boss.kind === 'marduk';
  const charge = boss.chargeProgress;
  const bossSprite = getBossSpriteAsset(boss.kind);

  ctx.translate(cx, cy);

  // 1. Atmospheric Aura â€” GPU-fast translucent halos (ZERO per-frame RadialGradients on Zeus clouds/aura!)
  if (boss.kind === 'zeus') {
    const cloudDrift = Math.sin(time * 1.4) * 6;
    ctx.fillStyle = 'rgba(13, 24, 52, 0.36)';
    ctx.beginPath();
    ctx.arc(-60 + cloudDrift, 14, 46, 0, Math.PI * 2);
    ctx.arc(58 - cloudDrift, 16, 48, 0, Math.PI * 2);
    ctx.arc(0, 26, 62, 0, Math.PI * 2);
    ctx.fill();
  }

  const auraR =
    isIris || isHades || isPoseidon || isAthena || isMesoSub
      ? 78
      : Math.max(hw, hh) * (1.35 + charge * 0.25);
  const outerAuraColor = isIris
    ? 'rgba(232, 74, 255, 0.12)'
    : isHades
      ? 'rgba(168, 85, 247, 0.14)'
      : isPoseidon
        ? 'rgba(0, 212, 255, 0.14)'
        : isAthena
          ? 'rgba(245, 197, 66, 0.14)'
          : isMesoSub
            ? 'rgba(245, 158, 11, 0.14)'
            : isMarduk
              ? `rgba(245, 158, 11, ${(0.14 + charge * 0.12).toFixed(3)})`
              : `rgba(0, 212, 255, ${(0.14 + charge * 0.14).toFixed(3)})`;
  const innerAuraColor = isIris
    ? 'rgba(0, 212, 255, 0.16)'
    : isHades
      ? `rgba(168, 85, 247, ${(0.18 + charge * 0.12).toFixed(3)})`
      : isPoseidon
        ? 'rgba(56, 189, 248, 0.18)'
        : isAthena
          ? `rgba(245, 197, 66, ${(0.18 + charge * 0.12).toFixed(3)})`
          : isMarduk
            ? `rgba(20, 184, 166, ${(0.18 + charge * 0.12).toFixed(3)})`
            : `rgba(245, 197, 66, ${(0.14 + charge * 0.14).toFixed(3)})`;

  ctx.fillStyle = outerAuraColor;
  ctx.beginPath();
  ctx.arc(0, 0, auraR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = innerAuraColor;
  ctx.beginPath();
  ctx.arc(0, 0, auraR * 0.62, 0, Math.PI * 2);
  ctx.fill();

  // Final Boss Attack Telegraph (Zeus lightning OR Marduk Babylonian solar-fire)
  if ((boss.kind === 'zeus' || boss.kind === 'marduk') && charge > 0.08) {
    ctx.save();
    const telPulse = 0.6 + 0.4 * Math.sin(time * 32);
    const prim = boss.kind === 'marduk' ? '#F59E0B' : '#00D4FF';
    const hot = boss.kind === 'marduk' ? '#14B8A6' : '#F5C542';
    ctx.strokeStyle = charge > 0.65 ? hot : prim;
    ctx.globalAlpha = charge * 0.78 * telPulse;
    ctx.lineWidth = 1.6 + charge * 1.4;
    ctx.beginPath();
    ctx.arc(0, 8, 96 - charge * 26, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.3;
    for (const sx of [-48, 48]) {
      ctx.beginPath();
      ctx.moveTo(sx, 22);
      ctx.lineTo(sx, 118);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 2. Fluid Banking Tilt + Breathing Scale + Tactile Micro-Vibration on Hit (NO static block!)
  ctx.save();
  const isAethelEntity =
    boss.kind === 'vaelen' ||
    boss.kind === 'soryn' ||
    boss.kind === 'kaelor' ||
    boss.kind === 'nyra' ||
    boss.kind === 'archon_solis';
  if (isAethelEntity && boss.hitFlash > 0.02) {
    // Crisp high-frequency micro-vibration on impact instead of shoving the whole sprite awkwardly
    const vib = boss.hitFlash * 2.8;
    ctx.translate(Math.sin(time * 78) * vib, Math.cos(time * 92) * vib * 0.7);
  }
  ctx.rotate(boss.tilt);
  const breath = 1 + Math.sin(time * (isIris ? 3.8 : 2.51)) * 0.022 + charge * 0.032;
  const squashX = boss.hitFlash > 0 ? 1 + boss.hitFlash * 0.04 : 1;
  const squashY = boss.hitFlash > 0 ? 1 - boss.hitFlash * 0.032 : 1;
  ctx.scale(breath * squashX, breath * squashY);

  // Asynchronous Counter-Rotating External Astrolabe Rings behind Kaelor, Nyra, and Archon Solis!
  if (boss.kind === 'kaelor' || boss.kind === 'nyra' || boss.kind === 'archon_solis') {
    drawAethelCounterRotatingRings(ctx, boss.kind, time, charge, boss.hitFlash);
  }

  // GPU-fast additive flash helper (ZERO `ctx.filter` software pixel-shader fallback on mobile/tablet WebViews!)
  const drawBossSpriteFast = (
    sprite: HTMLCanvasElement | HTMLImageElement,
    drawSize: number,
    flashBoost: number
  ): void => {
    const half = drawSize / 2;
    ctx.drawImage(sprite, -half, -half, drawSize, drawSize);
    if (flashBoost > 0.04) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.68, flashBoost);
      ctx.drawImage(sprite, -half, -half, drawSize, drawSize);
      ctx.restore();
    }
  };

  if (bossSprite) {
    const drawSize =
      boss.kind === 'zeus' || boss.kind === 'marduk'
        ? 194
        : boss.kind === 'archon_solis'
          ? 192
          : boss.kind === 'kaelor' || boss.kind === 'nyra'
            ? 172
            : boss.kind === 'tiamat'
              ? 154
              : boss.kind === 'pazuzu' ||
                  boss.kind === 'gilgamesh' ||
                  boss.kind === 'vaelen' ||
                  boss.kind === 'soryn'
                ? 152
                : boss.kind === 'ishtar'
                  ? 150
                  : 148;
    const hitScale =
      boss.kind === 'zeus' || boss.kind === 'marduk'
        ? 0.72
        : boss.kind === 'archon_solis'
          ? 0.68
          : boss.kind === 'kaelor' || boss.kind === 'nyra'
            ? 0.62
            : 0.65;
    const chargeScale =
      boss.kind === 'poseidon'
        ? 0
        : boss.kind === 'zeus'
          ? 0.22
          : boss.kind === 'marduk' || boss.kind === 'archon_solis'
            ? 0.2
            : boss.kind === 'iris' ||
                boss.kind === 'tiamat' ||
                boss.kind === 'kaelor' ||
                boss.kind === 'nyra'
              ? 0.16
              : boss.kind === 'hades'
                ? 0.15
                : 0.14;
    drawBossSpriteFast(
      bossSprite,
      drawSize,
      boss.hitFlash * hitScale + (charge > 0.2 ? charge * chargeScale : 0)
    );
    if (boss.kind === 'kaelor' || boss.kind === 'nyra' || boss.kind === 'archon_solis') {
      drawAethelDissolveBaseEffect(ctx, boss.kind, time, charge);
    }
  } else {
    // Sculpted high-contrast Divine Sub-Boss Crest (Ares, Ãrtemis, Apolo, Atena, Poseidon)
    const accent = boss.accentColor || '#F5C542';
    ctx.save();

    // Outer hexagonal armored shield hull
    ctx.fillStyle = boss.hitFlash > 0 ? '#FFFFFF' : '#111A36';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const rx = Math.cos(a) * 52;
      const ry = Math.sin(a) * 46;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner glowing rune diamond core
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.25 + charge * 0.45;
    ctx.beginPath();
    ctx.moveTo(0, -32);
    ctx.lineTo(30, 0);
    ctx.lineTo(0, 32);
    ctx.lineTo(-30, 0);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Crisp guardian title initial & laurel crest
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(boss.name, 0, -2);
    ctx.fillStyle = accent;
    ctx.font = '800 9px system-ui, sans-serif';
    ctx.fillText('SUBCHEFE', 0, 18);
    ctx.restore();
  }
  ctx.restore();

  // 3. Attack Charge-Up & Crackling Plasma Arcs (strictly ONLY for Zeus / Marduk â€” never on Aethel or Sub-Bosses!)
  if (boss.kind === 'zeus' || boss.kind === 'marduk') {
    ctx.save();
    ctx.strokeStyle = isMarduk
      ? charge > 0.2
        ? '#FFF7D6'
        : '#F59E0B'
      : charge > 0.2
        ? '#ffffff'
        : isEnraged
          ? '#c9f8ff'
          : '#80ecff';
    ctx.lineWidth = 1.5 + charge * 1.4;
    for (const side of [-1, 1]) {
      if (charge > 0.1 || Math.sin(time * 14 + side * 2) > -0.25) {
        ctx.beginPath();
        const startX = side * 42;
        const startY = 10;
        ctx.moveTo(startX, startY);
        for (let i = 1; i <= 4; i++) {
          const px = startX + side * (i * 10) + Math.sin(time * 46 + i * 3 + side) * (5 + charge * 5);
          const py = startY - i * 8 + Math.cos(time * 38 + i * 2) * (5 + charge * 4);
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 4. Orbiting Storm Conduit Rune Shields
  for (const sh of boss.shields) {
    if (sh.hp <= 0) continue;
    const ox = Math.cos(sh.angle) * (hw + 18);
    const oy = Math.sin(sh.angle) * (hh * 0.78 + 14);

    ctx.save();
    ctx.strokeStyle = 'rgba(110, 232, 255, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ox * 0.45, oy * 0.45);
    ctx.lineTo(
      ox * 0.72 + Math.sin(time * 32 + sh.angle) * 5,
      oy * 0.72 + Math.cos(time * 28 + sh.angle) * 5
    );
    ctx.lineTo(ox, oy);
    ctx.stroke();

    ctx.translate(ox, oy);
    ctx.rotate(time * 2.2);
    ctx.fillStyle = sh.hp > 1 ? '#1a2744' : '#3d2a16';
    ctx.strokeStyle = sh.hp > 1 ? '#7ef3ff' : '#ffd966';
    ctx.lineWidth = 2;
    const r = sh.radius;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.85, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.85, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawConcaveRainbowArc(
  ctx: CanvasRenderingContext2D,
  arc: IrisConcaveArcGeometry,
  isTelegraph: boolean,
  progress: number,
  fadeOut: number,
  deflectDeg: number,
  lastCrossX: number | null,
  lastCrossY: number | null,
  lastCrossFlash: number,
  time: number
): void {
  const { centerX, centerY, radius, startAngle, endAngle, bandThickness } = arc;
  const halfT = bandThickness * 0.5;
  const dirSign = deflectDeg >= 0 ? 1 : -1;

  ctx.save();
  ctx.globalAlpha = fadeOut;

  const tipLeftX = centerX + Math.cos(startAngle) * radius;
  const tipLeftY = centerY + Math.sin(startAngle) * radius;
  const tipRightX = centerX + Math.cos(endAngle) * radius;
  const tipRightY = centerY + Math.sin(endAngle) * radius;
  const peakY = centerY - radius;

  if (isTelegraph) {
    // Crisp dotted concave arc telegraph tracing outer & inner curvature before activation
    const pulse = 0.5 + 0.5 * Math.sin(time * 20);
    ctx.strokeStyle = progress > 0.72 ? '#FFFFFF' : '#00D4FF';
    ctx.globalAlpha = (0.34 + progress * 0.54 * pulse) * fadeOut;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius - halfT, startAngle, endAngle);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius + halfT, startAngle, endAngle);
    ctx.stroke();
    ctx.setLineDash([]);

    // Subtle glowing tip anchors & center curve cue
    ctx.fillStyle = '#E2F8FF';
    ctx.globalAlpha = (0.55 + progress * 0.4) * fadeOut;
    for (const [ax, ay] of [
      [tipLeftX, tipLeftY],
      [tipRightX, tipRightY],
    ]) {
      ctx.beginPath();
      ctx.moveTo(ax, ay - 4.5);
      ctx.lineTo(ax + 4.5, ay);
      ctx.lineTo(ax, ay + 4.5);
      ctx.lineTo(ax - 4.5, ay);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const offset of [-10, 0, 10]) {
      const cx = centerX + offset;
      ctx.beginPath();
      ctx.moveTo(cx - 3.5 * dirSign, peakY - 4);
      ctx.lineTo(cx + 3 * dirSign, peakY);
      ctx.lineTo(cx - 3.5 * dirSign, peakY + 4);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Active Concave Rainbow Refraction Arc: thin discreet concentric rainbow layers on dark #0B132B!
  // Soft low-opacity dark-tinted backdrop arc for legibility without muting #FFFFFF orb
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 212, 255, 0.09)';
  ctx.lineWidth = bandThickness;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, startAngle, endAngle);
  ctx.stroke();
  ctx.restore();

  // 5 fine discreet concentric rainbow bands (outer -> inner)
  // ZERO `ctx.shadowBlur` on giant radius-376px arcs (major tablet/Android WebView Skia GPU lag fix!):
  // Instead, render a soft wider translucent glow stroke + sharp core stroke in one pass!
  const layers: Array<{ dr: number; color: string; alpha: number; width: number }> = [
    { dr: halfT - 1.5, color: '#FF4D6D', alpha: 0.42, width: 2.2 },
    { dr: halfT * 0.45, color: '#F5C542', alpha: 0.44, width: 2.1 },
    { dr: 0, color: '#38E8B0', alpha: 0.38, width: 2.0 },
    { dr: -halfT * 0.48, color: '#00D4FF', alpha: 0.54, width: 2.2 },
    { dr: -(halfT - 1.5), color: '#C084FC', alpha: 0.46, width: 2.1 },
  ];

  ctx.save();
  ctx.lineCap = 'round';
  for (const layer of layers) {
    const rBand = radius + layer.dr;
    ctx.strokeStyle = layer.color;
    // Soft bloom pass (zero blur allocation!)
    ctx.globalAlpha = layer.alpha * 0.26 * fadeOut;
    ctx.lineWidth = layer.width * 2.8;
    ctx.beginPath();
    ctx.arc(centerX, centerY, rBand, startAngle, endAngle);
    ctx.stroke();

    // Crisp core rainbow filament
    ctx.globalAlpha = layer.alpha * fadeOut;
    ctx.lineWidth = layer.width;
    ctx.beginPath();
    ctx.arc(centerX, centerY, rBand, startAngle, endAngle);
    ctx.stroke();
  }

  // Crisp outer top white specular filament along the upper crest of the `âˆ©` bridge
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.globalAlpha = 0.72 * fadeOut;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius + halfT, startAngle, endAngle);
  ctx.stroke();
  ctx.restore();

  // Subtle curved shimmer beads drifting cleanly along the concave arc
  const dotCount = 5;
  for (let i = 0; i < dotCount; i++) {
    const t = (((i / dotCount) + time * 0.14 * dirSign) % 1 + 1) % 1;
    const ang = startAngle + (endAngle - startAngle) * t;
    const px = centerX + Math.cos(ang) * radius;
    const py = centerY + Math.sin(ang) * radius;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(px, py, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Compact prismatic diamond end-anchors at both lifted tips of the concave arc (soft halo circle, zero shadowBlur!)
  for (const [ax, ay] of [
    [tipLeftX, tipLeftY],
    [tipRightX, tipRightY],
  ]) {
    ctx.fillStyle = 'rgba(0, 212, 255, 0.28)';
    ctx.beginPath();
    ctx.arc(ax, ay, 8.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(ax, ay - 5.5);
    ctx.lineTo(ax + 4, ay);
    ctx.lineTo(ax, ay + 5.5);
    ctx.lineTo(ax - 4, ay);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp refraction ripple at exact curved contact point when Orb deflects
  if (lastCrossFlash > 0 && lastCrossX !== null) {
    const cy = lastCrossY ?? peakY;
    const rr = 9 + (1 - lastCrossFlash) * 26;
    const ripple = ctx.createRadialGradient(lastCrossX, cy, 1, lastCrossX, cy, rr);
    ripple.addColorStop(0, `rgba(255, 255, 255, ${0.85 * lastCrossFlash})`);
    ripple.addColorStop(0.55, `rgba(0, 212, 255, ${0.42 * lastCrossFlash})`);
    ripple.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = ripple;
    ctx.beginPath();
    ctx.arc(lastCrossX, cy, rr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawIrisRefractionWall(
  ctx: CanvasRenderingContext2D,
  boss: Boss,
  time: number
): void {
  const iris = boss.irisState;
  if (!iris) return;
  const wall = iris.refractionWall;
  if (wall.phase === 'inactive') return;

  const isTelegraph = wall.phase === 'telegraph';
  const progress = Math.max(
    0,
    Math.min(1, 1 - wall.phaseTimer / Math.max(0.01, wall.phaseDuration))
  );
  const fadeOut = !isTelegraph && wall.phaseTimer < 0.45 ? Math.max(0, wall.phaseTimer / 0.45) : 1;

  drawConcaveRainbowArc(
    ctx,
    wall.arc,
    isTelegraph,
    progress,
    fadeOut,
    wall.deflectDeg,
    wall.lastCrossX,
    wall.lastCrossY,
    wall.lastCrossFlash,
    time
  );
}

function drawActivePoolPower(
  ctx: CanvasRenderingContext2D,
  p: ActivePoolPowerRuntime,
  _paddle: Paddle,
  time: number
): void {
  const isTelegraph = p.phase === 'telegraph';
  const progress = Math.max(0, Math.min(1, 1 - p.timer / Math.max(0.01, p.duration)));
  const fadeOut = !isTelegraph && p.timer < 0.45 ? Math.max(0, p.timer / 0.45) : 1;

  ctx.save();
  ctx.globalAlpha = fadeOut;

  if (p.id === 'iris_refraction_wall' && p.concaveArc) {
    drawConcaveRainbowArc(
      ctx,
      p.concaveArc,
      isTelegraph,
      progress,
      fadeOut,
      p.deflectDeg,
      p.lastCrossX,
      p.lastCrossY ?? null,
      p.lastCrossFlash,
      time
    );
    ctx.restore();
    return;
  }

  if (p.id === 'poseidon_tidal_surge') {
    // Rendered persistently by `state.persistentTide` so the water holds its plateau until bricks break!
    ctx.restore();
    return;
  }

  if (p.id === 'pazuzu_desert_gale' && p.desertGale) {
    drawDesertGale(ctx, p.desertGale, isTelegraph, progress, fadeOut, time);
    ctx.restore();
    return;
  }

  if (p.id === 'ishtar_star_gravity' && p.ishtarStar) {
    drawIshtarStar(ctx, p.ishtarStar, isTelegraph, progress, fadeOut, time);
    ctx.restore();
    return;
  }

  if (p.id === 'gilgamesh_uruk_chains' && p.urukChains) {
    drawUrukChains(ctx, p.urukChains, isTelegraph, progress, fadeOut, time);
    ctx.restore();
    return;
  }

  if (p.id === 'tiamat_chaos_walls') {
    // Rendered globally across the entire arena height by `state.arenaWalls` (`ArenaBoundsController`)!
    ctx.restore();
    return;
  }

  if (p.id === 'vaelen_orbital_narrow' && p.orbitalWindow) {
    drawVaelenOrbitalWindow(ctx, p.orbitalWindow, isTelegraph, progress, fadeOut, time);
    ctx.restore();
    return;
  }

  if (p.id === 'soryn_prism_lens' && p.stagedRefraction) {
    drawSorynStagedRefraction(ctx, p.stagedRefraction, isTelegraph, progress, fadeOut, time);
    ctx.restore();
    return;
  }

  if (p.id === 'kaelor_ether_pendulum' && p.magneticRail) {
    drawKaelorMagneticRail(ctx, p.magneticRail, isTelegraph, progress, fadeOut, time);
    ctx.restore();
    return;
  }

  if (p.id === 'nyra_ash_tide' && p.visibilityEclipse) {
    // Rendered in step 10b above balls/lasers for sharp, unmistakable Eclipse Zones
    ctx.restore();
    return;
  }

  if (p.id === 'apollo_solar_drift') {
    const left = 14;
    const right = WORLD_W - 14;
    const width = right - left;
    const halfT = p.thickness / 2;
    const top = p.y - halfT;
    const bottom = p.y + halfT;

    if (isTelegraph) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 20);
      ctx.fillStyle = `${p.accent}16`;
      ctx.fillRect(left, top, width, p.thickness);
      ctx.strokeStyle = progress > 0.72 ? '#FFFFFF' : p.accent;
      ctx.globalAlpha = 0.36 + progress * 0.5 * pulse;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(left, top);
      ctx.lineTo(right, top);
      ctx.moveTo(left, bottom);
      ctx.lineTo(right, bottom);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }

    // Low-opacity contained horizontal field so #FFFFFF ball stays 100% readable!
    const grad = ctx.createLinearGradient(left, p.y, right, p.y);
    grad.addColorStop(0, `${p.accent}1F`);
    grad.addColorStop(0.5, `${p.secondaryAccent}2A`);
    grad.addColorStop(1, `${p.accent}1F`);
    ctx.fillStyle = grad;
    roundRectPath(ctx, left, top, width, p.thickness, 4);
    ctx.fill();

    // Subtle directional flow chevrons
    ctx.save();
    roundRectPath(ctx, left + 2, top + 1, width - 4, p.thickness - 2, 3);
    ctx.clip();
    const spacing = 60;
    const shift = ((time * 28 * p.direction) % spacing + spacing) % spacing;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.3;
    for (let x = left - spacing + shift; x < right + spacing; x += spacing) {
      ctx.beginPath();
      ctx.moveTo(x - 4 * p.direction, p.y - 4.5);
      ctx.lineTo(x + 3 * p.direction, p.y);
      ctx.lineTo(x - 4 * p.direction, p.y + 4.5);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 1.4;
    roundRectPath(ctx, left, top, width, p.thickness, 4);
    ctx.stroke();

    if (p.lastCrossFlash > 0 && p.lastCrossX !== null) {
      const r = 10 + (1 - p.lastCrossFlash) * 24;
      const rip = ctx.createRadialGradient(p.lastCrossX, p.y, 1, p.lastCrossX, p.y, r);
      rip.addColorStop(0, `rgba(255, 255, 255, ${0.75 * p.lastCrossFlash})`);
      rip.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rip;
      ctx.beginPath();
      ctx.arc(p.lastCrossX, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (p.id === 'hades_styx_crossing' && p.rifts) {
    drawErebusRifts(ctx, p.rifts, isTelegraph, progress, fadeOut, time);
    ctx.restore();
    return;
  }

  if (p.id === 'athena_shield' && p.athenaShield) {
    drawAthenaShield(ctx, p.athenaShield, isTelegraph, progress, fadeOut, time);
    ctx.restore();
  }
}

/**
 * Domed Greek Aegis Shield ("Escudo de Atena" â€” `athena_shield_ref`):
 * Renders ONLY the pure solid silhouette of the 3D domed shield sprite (ZERO artificial floating outer ring/line!),
 * dynamically flipped between `ORIENTATION_CONVEX_UP` (dome up) and `ORIENTATION_CONVEX_DOWN` (dome down)!
 */
function drawAthenaShield(
  ctx: CanvasRenderingContext2D,
  shield: AthenaShieldRuntime,
  isTelegraph: boolean,
  progress: number,
  fadeOut: number,
  time: number
): void {
  const { x, y, width, height, hitFlash, orientation } = shield;
  const rx = width * 0.5;
  const ry = height * 0.5;
  const sprite = getAthenaShieldAsset();
  const flipY = orientation === 'ORIENTATION_CONVEX_DOWN' ? -1 : 1;

  ctx.save();
  ctx.globalAlpha = fadeOut;

  if (isTelegraph) {
    // Subtle pulsing translucent preview of the oriented shield sprite itself (zero artificial floating ellipse!)
    const pulse = 0.5 + 0.5 * Math.sin(time * 20);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, flipY);
    if (sprite) {
      ctx.globalAlpha = fadeOut * (0.14 + progress * 0.36) * (0.7 + 0.3 * pulse);
      ctx.drawImage(sprite, -rx, -ry, width, height);
    } else {
      ctx.fillStyle = `rgba(229, 185, 76, ${0.12 + progress * 0.16})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
    return;
  }

  // Pure solid silhouette of `athena_shield_ref` â€” ZERO floating outer line, ring, or artificial border!
  if (sprite) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, flipY);
    ctx.drawImage(sprite, -rx, -ry, width, height);
    if (hitFlash > 0.08) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.45, hitFlash * 0.45);
      ctx.drawImage(sprite, -rx, -ry, width, height);
    }
    ctx.restore();
  } else {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, flipY);
    const g = ctx.createLinearGradient(0, -ry, 0, ry);
    g.addColorStop(0, '#FFF4C2');
    g.addColorStop(0.32, '#1A3059');
    g.addColorStop(0.75, '#D4A138');
    g.addColorStop(1, '#7A4E10');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Radiant golden-white multi-ray impact starburst at exact contact point when Orb rebounds!
  if (hitFlash > 0 && shield.lastHitX !== null && shield.lastHitY !== null) {
    const hx = shield.lastHitX;
    const hy = shield.lastHitY;
    ctx.save();
    const rr = 10 + (1 - hitFlash) * 26;
    const flare = ctx.createRadialGradient(hx, hy, 1, hx, hy, rr);
    flare.addColorStop(0, `rgba(255, 255, 255, ${hitFlash})`);
    flare.addColorStop(0.42, `rgba(255, 232, 140, ${hitFlash * 0.78})`);
    flare.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = flare;
    ctx.beginPath();
    ctx.arc(hx, hy, rr, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(255, 250, 224, ${hitFlash * 0.95})`;
    ctx.lineWidth = 1.8;
    for (let k = 0; k < 8; k++) {
      const ang = (k * Math.PI) / 4 + 0.2;
      const len = (k % 2 === 0 ? 20 : 12) * (0.5 + hitFlash * 0.65);
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + Math.cos(ang) * len, hy + Math.sin(ang) * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawErebusRifts(
  ctx: CanvasRenderingContext2D,
  rifts: HadesRiftPair,
  isTelegraph: boolean,
  progress: number,
  fadeOut: number,
  time: number
): void {
  const { riftA, riftB } = rifts;
  ctx.save();
  ctx.globalAlpha = fadeOut;

  // Faint spectral violet tether connecting Rift A <-> Rift B so the pair relationship is unmistakable
  ctx.save();
  ctx.strokeStyle = isTelegraph ? 'rgba(226, 232, 240, 0.22)' : 'rgba(168, 85, 247, 0.22)';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([4, 7]);
  ctx.beginPath();
  ctx.moveTo(riftA.x, riftA.y);
  ctx.lineTo(riftB.x, riftB.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  const nodes: Array<{ node: typeof riftA; flash: number }> = [
    { node: riftA, flash: rifts.teleportFlashA },
    { node: riftB, flash: rifts.teleportFlashB },
  ];

  for (const { node, flash } of nodes) {
    const r = node.radius;

    if (isTelegraph) {
      // Mandatory 0.5s high-contrast violet/silver telegraph pulse at exact new coordinates
      const pulseR = r * (0.65 + progress * 0.45);
      const outerR = r * (1.55 - progress * 0.45);
      ctx.save();
      ctx.strokeStyle = '#A855F7';
      ctx.globalAlpha = 0.35 + progress * 0.55;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(node.x, node.y, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Converging silver outer warning ring
      ctx.strokeStyle = '#E2E8F0';
      ctx.globalAlpha = 0.25 + progress * 0.55;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(node.x, node.y, outerR, 0, Math.PI * 2);
      ctx.stroke();

      // Tiny crisp center anchor dot
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.arc(node.x, node.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }

    // Active Erebus Rift Portal: high-contrast violet (#A855F7) & silver (#E2E8F0) over #0B132B
    // Zero shadowBlur & zero per-frame RadialGradient allocations for locked 60 FPS on tablets!
    ctx.save();
    ctx.translate(node.x, node.y);

    // Subtle outer violet halo rings (zero blur / zero gradient upload!)
    ctx.fillStyle = 'rgba(168, 85, 247, 0.16)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(168, 85, 247, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
    ctx.fill();

    // Deep Erebus obsidian void core
    ctx.fillStyle = '#180A2E';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#05030C';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
    ctx.fill();

    // Rotating internal violet-silver vortex arcs
    ctx.save();
    ctx.rotate(time * (node.id === 'A' ? 2.6 : -2.6));
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const a0 = (k * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, a0, a0 + 0.95);
      ctx.stroke();
    }
    ctx.restore();

    // Crisp violet + silver double contour ring (soft bloom stroke instead of shadowBlur!)
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.36)';
    ctx.lineWidth = 6.0;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#A855F7';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.arc(0, 0, r - 2, 0, Math.PI * 2);
    ctx.stroke();

    // Teleport burst ripple flash when the Orb crosses
    if (flash > 0) {
      const br = r * (1.0 + (1 - flash) * 0.9);
      ctx.strokeStyle = `rgba(226, 232, 240, ${flash * 0.9})`;
      ctx.lineWidth = 2.4 * flash;
      ctx.beginPath();
      ctx.arc(0, 0, br, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  ctx.restore();
}

function drawRisingOceanWater(
  ctx: CanvasRenderingContext2D,
  waterY: number,
  baseWaterY: number,
  ceilingWaterY: number,
  paddle: Paddle,
  isTelegraph: boolean,
  progress: number,
  isPoolSurge: boolean,
  recedePulse: number,
  time: number,
  dampedWaveAmp = 2.6,
  waterVelocityY = 0
): void {
  ctx.save();

  const paddleBottom = paddle.y + paddle.height;

  if (isTelegraph) {
    // Indicative rising-tide telegraph beneath the Aegis in subsequent phases!
    const pulse = 0.45 + 0.55 * Math.sin(time * 18);
    const guideY = Math.max(paddleBottom + 10, baseWaterY - progress * 24);
    ctx.strokeStyle = '#00D4FF';
    ctx.globalAlpha = 0.35 + progress * 0.5 * pulse;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(10, guideY);
    ctx.lineTo(WORLD_W - 10, guideY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Upward rising-tide chevrons floating beneath the Aegis during telegraph
    const liftShift = (time * 36) % 18;
    ctx.strokeStyle = '#A5F3FC';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const cx of [WORLD_W * 0.22, paddle.x, WORLD_W * 0.78]) {
      const cy = guideY - liftShift;
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy + 4);
      ctx.lineTo(cx, cy - 3);
      ctx.lineTo(cx + 7, cy + 4);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  const riseRatio = Math.max(
    0,
    Math.min(1, (baseWaterY - waterY) / Math.max(1, baseWaterY - ceilingWaterY))
  );

  // Subtle safe ceiling marker line (faint dotted seafoam guide showing ceilingWaterY)
  if (riseRatio > 0.08 && !isPoolSurge) {
    ctx.save();
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.22)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.moveTo(12, ceilingWaterY);
    ctx.lineTo(WORLD_W - 12, ceilingWaterY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Fluid multi-harmonic organic wave sampler (quadratic Bezier curves for silky-smooth surface motion!)
  const sampleWaveY = (x: number, amp: number, freq: number, speed: number, yOff: number): number =>
    waterY +
    yOff +
    Math.sin(x * freq + time * speed) * amp +
    Math.cos(x * freq * 1.62 - time * speed * 0.68) * (amp * 0.42) +
    Math.sin(x * freq * 0.54 + time * speed * 0.42) * (amp * 0.25);

  const traceSmoothWaveCurve = (amp: number, freq: number, speed: number, yOff: number, closed: boolean) => {
    const step = 10;
    const pts: Array<{ x: number; y: number }> = [];
    for (let x = 0; x <= WORLD_W + step; x += step) {
      const clampedX = Math.min(WORLD_W, x);
      pts.push({ x: clampedX, y: sampleWaveY(clampedX, amp, freq, speed, yOff) });
    }
    ctx.beginPath();
    if (closed) {
      ctx.moveTo(0, WORLD_H + 10);
      ctx.lineTo(pts[0].x, pts[0].y);
    } else {
      ctx.moveTo(pts[0].x, pts[0].y);
    }
    for (let i = 1; i < pts.length - 1; i++) {
      const midX = (pts[i].x + pts[i + 1].x) * 0.5;
      const midY = (pts[i].y + pts[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
    if (closed) {
      ctx.lineTo(WORLD_W, WORLD_H + 10);
      ctx.closePath();
    }
  };

  const smoothAmp = Math.max(1.8, Math.min(5.2, dampedWaveAmp));
  const motionSheen = Math.min(0.18, Math.abs(waterVelocityY) / 900);

  // Back deep turquoise-sea swell layer (silky quadratic Bezier waves over #0B132B)
  traceSmoothWaveCurve(smoothAmp * 1.18, 0.02, 1.85, -3.5, true);
  ctx.fillStyle = 'rgba(13, 68, 82, 0.56)';
  ctx.fill();

  // Foreground dark turquoise-teal ocean water body (high contrast over #0B132B)
  traceSmoothWaveCurve(smoothAmp, 0.026, 2.45, 0, true);
  const waterGrad = ctx.createLinearGradient(0, waterY - 6, 0, WORLD_H);
  waterGrad.addColorStop(
    0,
    recedePulse > 0.1
      ? `rgba(153, 246, 228, ${Math.min(0.62, 0.48 + recedePulse * 0.14)})`
      : `rgba(45, 172, 168, ${Math.min(0.58, 0.44 + motionSheen)})`
  );
  waterGrad.addColorStop(0.24, 'rgba(14, 76, 92, 0.78)');
  waterGrad.addColorStop(1, 'rgba(5, 24, 38, 0.94)');
  ctx.fillStyle = waterGrad;
  ctx.fill();

  // Crisp luminous seafoam turquoise crest line along the smoothly damped water surface
  ctx.strokeStyle = recedePulse > 0.1 ? '#CCFBF1' : '#5EEAD4';
  ctx.lineWidth = 2.0;
  traceSmoothWaveCurve(smoothAmp, 0.026, 2.45, 0, false);
  ctx.stroke();

  // Thin white-cyan specular foam highlight
  ctx.strokeStyle = 'rgba(218, 250, 255, 0.78)';
  ctx.lineWidth = 1.0;
  ctx.stroke();

  // =========================================================================
  // INDICATIVE RISING-TIDE ANIMATION BENEATH THE AEGIS (proportional lift cue!)
  // Shows upward-drifting ocean currents & buoyant mist lifting the Aegis cleanly above the sea!
  // =========================================================================
  const gapToAegis = waterY - paddleBottom;
  if (gapToAegis > 4 && (riseRatio > 0.02 || isPoolSurge)) {
    ctx.save();
    // Soft buoyant cyan mist veil connecting the sea crest upward to the Aegis underside
    const mistGrad = ctx.createLinearGradient(0, paddleBottom, 0, waterY);
    mistGrad.addColorStop(0, `rgba(0, 212, 255, ${0.18 + riseRatio * 0.14})`);
    mistGrad.addColorStop(1, 'rgba(0, 212, 255, 0.03)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(paddle.x - paddle.width * 0.56, paddleBottom, paddle.width * 1.12, gapToAegis);

    // Subtle upward-drifting wave-current chevrons rising from the sea crest beneath the Aegis
    const chevColumns = isPoolSurge
      ? [WORLD_W * 0.18, paddle.x - 24, paddle.x + 24, WORLD_W * 0.82]
      : [paddle.x - 26, paddle.x, paddle.x + 26];
    const travelSpan = Math.max(14, Math.min(34, gapToAegis));
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.56)';
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    chevColumns.forEach((cx, idx) => {
      const phase = ((time * 1.35 + idx * 0.37) % 1 + 1) % 1;
      const cy = waterY - 3 - phase * travelSpan;
      const alpha = Math.sin(phase * Math.PI) * (isPoolSurge ? 0.72 : 0.45);
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(cx - 5.5, cy + 3);
      ctx.lineTo(cx, cy - 2.5);
      ctx.lineTo(cx + 5.5, cy + 3);
      ctx.stroke();
    });
    ctx.restore();
  }

  // Calm submerged bubbles rising gently inside the water body
  ctx.fillStyle = 'rgba(165, 243, 252, 0.28)';
  for (let i = 0; i < 8; i++) {
    const bx = ((i * 61 + 24) % (WORLD_W - 32)) + 16;
    const span = Math.max(18, WORLD_H - waterY - 12);
    const by = waterY + 12 + (((i * 37 - time * 18) % span + span) % span);
    const br = 1.3 + (i % 3) * 0.65;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawBossProjectile(
  ctx: CanvasRenderingContext2D,
  proj: BossProjectile,
  time: number
): void {
  ctx.save();

  // TÃ¡buas do Destino â€” Sculpted Babylonian Lapis & Gold Cuneiform Toggle Seal!
  if (proj.kind === 'destiny_tablet') {
    const pulse = 0.72 + 0.28 * Math.sin(time * 12 + proj.pulse);
    if (proj.trail.length > 1) {
      const grad = ctx.createLinearGradient(
        proj.trail[0].x,
        proj.trail[0].y,
        proj.x,
        proj.y
      );
      grad.addColorStop(0, 'rgba(0, 212, 255, 0)');
      grad.addColorStop(0.6, 'rgba(0, 212, 255, 0.38)');
      grad.addColorStop(1, 'rgba(245, 197, 66, 0.78)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(proj.trail[0].x, proj.trail[0].y);
      for (let i = 1; i < proj.trail.length; i++) {
        ctx.lineTo(proj.trail[i].x, proj.trail[i].y);
      }
      ctx.lineTo(proj.x, proj.y);
      ctx.stroke();
    }

    ctx.translate(proj.x, proj.y);
    const sway = Math.sin(time * 7 + proj.pulse) * 0.08;
    ctx.rotate(sway);

    // Outer arcane lapis-cyan decree halo
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
    aura.addColorStop(0, `rgba(0, 212, 255, ${0.42 * pulse})`);
    aura.addColorStop(0.55, `rgba(245, 197, 66, ${0.24 * pulse})`);
    aura.addColorStop(1, 'rgba(11, 19, 43, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted lapis-lazuli stone tablet body (22x28)
    const tw = 22;
    const th = 28;
    const bodyGrad = ctx.createLinearGradient(-tw / 2, -th / 2, tw / 2, th / 2);
    bodyGrad.addColorStop(0, '#0F2A4A');
    bodyGrad.addColorStop(0.5, '#193C66');
    bodyGrad.addColorStop(1, '#09182E');
    ctx.fillStyle = bodyGrad;
    roundRectPath(ctx, -tw / 2, -th / 2, tw, th, 4);
    ctx.fill();

    // Hammered Babylonian gold trim border
    ctx.strokeStyle = '#F5C542';
    ctx.lineWidth = 2.1;
    roundRectPath(ctx, -tw / 2, -th / 2, tw, th, 4);
    ctx.stroke();

    // Glowing cuneiform wedges + inversion glyph (`â‡„`) etched into the tablet
    ctx.strokeStyle = '#E0FAFF';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    // Top cuneiform wedge row
    ctx.moveTo(-6, -7);
    ctx.lineTo(6, -7);
    ctx.moveTo(-4, -9);
    ctx.lineTo(-4, -5);
    ctx.moveTo(4, -9);
    ctx.lineTo(4, -5);
    // Center opposing toggle arrows
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.moveTo(3, -3);
    ctx.lineTo(6, 0);
    ctx.lineTo(3, 3);
    ctx.moveTo(-3, -3);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-3, 3);
    // Bottom cuneiform wedge row
    ctx.moveTo(-5, 7);
    ctx.lineTo(5, 7);
    ctx.stroke();

    ctx.restore();
    return;
  }

  // Marduk Babylonian Solar-Ember & Cuneiform Flame Projectiles
  if (proj.kind === 'solar_ember' || proj.kind === 'cuneiform_flame') {
    const isFlame = proj.kind === 'cuneiform_flame';
    if (proj.trail.length > 1) {
      ctx.strokeStyle = isFlame ? 'rgba(20, 184, 166, 0.5)' : 'rgba(245, 158, 11, 0.52)';
      ctx.lineWidth = isFlame ? 4.2 : 3.2;
      ctx.beginPath();
      ctx.moveTo(proj.trail[0].x, proj.trail[0].y);
      for (let i = 1; i < proj.trail.length; i++) {
        ctx.lineTo(proj.trail[i].x, proj.trail[i].y);
      }
      ctx.lineTo(proj.x, proj.y);
      ctx.stroke();
    }
    ctx.translate(proj.x, proj.y);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, proj.radius + 4);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.45, isFlame ? '#5EEAD4' : '#FDE047');
    g.addColorStop(1, isFlame ? '#0D9488' : '#EA580C');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, proj.radius + 1, 0, Math.PI * 2);
    ctx.fill();
    // Glowing cuneiform diamond halo
    ctx.rotate(time * 5 + proj.pulse);
    ctx.strokeStyle = '#FFF3C4';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-proj.radius * 0.72, -proj.radius * 0.72, proj.radius * 1.44, proj.radius * 1.44);
    ctx.restore();
    return;
  }

  // Electric crackling wake trail
  if (proj.trail.length > 1) {
    ctx.strokeStyle = 'rgba(92, 225, 255, 0.45)';
    ctx.lineWidth = proj.kind === 'forked_bolt' ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(proj.trail[0].x, proj.trail[0].y);
    for (let i = 1; i < proj.trail.length; i++) {
      const jitter = Math.sin(time * 48 + i * 3 + proj.pulse) * 3;
      ctx.lineTo(proj.trail[i].x + jitter, proj.trail[i].y);
    }
    ctx.lineTo(proj.x, proj.y);
    ctx.stroke();
  }

  const angle = Math.atan2(proj.vy, proj.vx) - Math.PI / 2;
  ctx.translate(proj.x, proj.y);
  ctx.rotate(angle);

  if (proj.kind === 'forked_bolt') {
    // Heavy jagged Forked Storm Bolt (electric cyan + white plasma core + side forks)
    const len = 38;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const pts: Array<[number, number]> = [
      [0, -len * 0.55],
      [Math.sin(time * 52 + proj.pulse) * 6, -len * 0.25],
      [-Math.cos(time * 46 + proj.pulse) * 7, 0],
      [Math.sin(time * 58 + proj.pulse) * 5, len * 0.26],
      [0, len * 0.55],
    ];

    // Outer plasma glow
    ctx.strokeStyle = '#4ad8ff';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();

    // Inner white-hot core
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Twin crackling side forks
    ctx.strokeStyle = '#9cf4ff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(pts[1][0], pts[1][1]);
    ctx.lineTo(pts[1][0] - 11, pts[1][1] + 10);
    ctx.moveTo(pts[2][0], pts[2][1]);
    ctx.lineTo(pts[2][0] + 11, pts[2][1] + 10);
    ctx.stroke();

    // Leading electric spark tip
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, len * 0.55, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Razor-sharp Zeus Lightning Javelin (spearhead + crackling jagged shaft)
    const len = 34;

    // Jagged plasma shaft
    ctx.strokeStyle = '#4dd6ff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -len * 0.52);
    ctx.lineTo(Math.sin(time * 55 + proj.pulse) * 4.5, -len * 0.16);
    ctx.lineTo(-Math.sin(time * 50 + proj.pulse) * 4.5, len * 0.18);
    ctx.lineTo(0, len * 0.45);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Glowing barbed spearhead tip
    ctx.fillStyle = '#e8fbff';
    ctx.beginPath();
    ctx.moveTo(0, len * 0.62);
    ctx.lineTo(-5.5, len * 0.25);
    ctx.lineTo(0, len * 0.36);
    ctx.lineTo(5.5, len * 0.25);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawLightningArc(ctx: CanvasRenderingContext2D, arc: LightningArc, time: number): void {
  if (arc.points.length < 2) return;
  const lifeRatio = Math.max(0, arc.life / arc.maxLife);
  // Subtle organic flicker + smooth tail fade so the bolt feels alive and electrical!
  const flicker = 0.82 + 0.18 * Math.sin(time * 58 + arc.seed);
  const alpha = Math.min(1, Math.pow(lifeRatio, 0.72) * flicker);
  const progress = 1 - lifeRatio;

  // Compute live buzzing intermediate vertices so the lightning visibly crackles in mid-air
  const livePts = arc.points.map((pt, idx) => {
    if (idx === 0 || idx === arc.points.length - 1) return pt;
    const buzz = (1 - progress * 0.4) * 3.8;
    return {
      x: pt.x + Math.sin(time * 48 + idx * 4.1 + arc.seed) * buzz,
      y: pt.y + Math.cos(time * 44 + idx * 3.3 + arc.seed) * buzz,
    };
  });

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Wide atmospheric outer plasma aura
  ctx.globalAlpha = alpha * 0.36;
  ctx.strokeStyle = arc.glowColor;
  ctx.lineWidth = arc.width * 3.4;
  ctx.beginPath();
  ctx.moveTo(livePts[0].x, livePts[0].y);
  for (let i = 1; i < livePts.length; i++) {
    ctx.lineTo(livePts[i].x, livePts[i].y);
  }
  ctx.stroke();

  // 2. Secondary crackling Tesla filament weaving slightly around the main path
  ctx.globalAlpha = alpha * 0.55;
  ctx.strokeStyle = arc.color;
  ctx.lineWidth = Math.max(1.2, arc.width * 0.42);
  ctx.beginPath();
  ctx.moveTo(livePts[0].x, livePts[0].y);
  for (let i = 1; i < livePts.length - 1; i++) {
    const off = Math.sin(time * 62 + i * 5.2 + arc.seed) * 9;
    ctx.lineTo(livePts[i].x + off, livePts[i].y - off * 0.5);
  }
  ctx.lineTo(livePts[livePts.length - 1].x, livePts[livePts.length - 1].y);
  ctx.stroke();

  // 3. Vivid mid-core energy ribbon
  ctx.globalAlpha = alpha * 0.92;
  ctx.strokeStyle = arc.color;
  ctx.lineWidth = arc.width * 1.45;
  ctx.beginPath();
  ctx.moveTo(livePts[0].x, livePts[0].y);
  for (let i = 1; i < livePts.length; i++) {
    ctx.lineTo(livePts[i].x, livePts[i].y);
  }
  ctx.stroke();

  // 4. Blinding pure white-hot plasma core
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1.6, arc.width * 0.52);
  ctx.stroke();

  // 5. Forked crackling side branches
  for (let b = 0; b < arc.branches.length; b++) {
    const br = arc.branches[b];
    if (br.length < 2) continue;
    ctx.globalAlpha = alpha * 0.72;
    ctx.strokeStyle = arc.color;
    ctx.lineWidth = Math.max(1.4, arc.width * 0.5);
    ctx.beginPath();
    ctx.moveTo(br[0].x, br[0].y);
    for (let j = 1; j < br.length; j++) {
      const bj = Math.sin(time * 54 + b * 3 + j * 2.5 + arc.seed) * 2.4;
      ctx.lineTo(br[j].x + bj, br[j].y - bj);
    }
    ctx.stroke();

    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 0.95;
    ctx.stroke();
  }

  // 6. Expanding electric impact shockwave ring + 4-point star flare at the struck target
  const ringR = 7 + progress * 28;
  ctx.globalAlpha = alpha * 0.75;
  ctx.strokeStyle = arc.color;
  ctx.lineWidth = Math.max(1, 2.4 * lifeRatio);
  ctx.beginPath();
  ctx.arc(arc.endX, arc.endY, ringR, 0, Math.PI * 2);
  ctx.stroke();

  // Radiant core impact flash
  const flareR = 16 * Math.pow(lifeRatio, 0.55);
  const flare = ctx.createRadialGradient(arc.endX, arc.endY, 1, arc.endX, arc.endY, Math.max(2, flareR));
  flare.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
  flare.addColorStop(0.45, arc.color);
  flare.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.globalAlpha = alpha * 0.88;
  ctx.fillStyle = flare;
  ctx.beginPath();
  ctx.arc(arc.endX, arc.endY, Math.max(2, flareR), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
  const alpha = Math.max(0, (p.life / p.maxLife) * p.alpha);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rotation);
  ctx.fillStyle = p.color;

  if (p.shape === 'shard') {
    ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
  } else if (p.shape === 'spark') {
    ctx.fillRect(-p.size, -1.2, p.size * 2, 2.4);
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}


// =========================================================================
// MESOPOTAMIA PANTHEON SUPERPOWER RENDERERS (Pazuzu, Ishtar, Gilgamesh, Tiamat)
// High-contrast mobile readability over dark temple/ziggurat (#0B132B / #140F0A)
// =========================================================================

/**
 * 1. PAZUZU â€” TEMPESTADE DE AREIA PROLONGADA
 * 3 parallax layers of golden/amber sand fronts, swirling dust vortices & curved wind streamlines.
 */
function drawDesertGale(
  ctx: CanvasRenderingContext2D,
  gale: DesertGaleRuntime,
  isTelegraph: boolean,
  progress: number,
  fadeOut: number,
  time: number
): void {
  const halfH = gale.thickness * 0.5;
  const top = Math.max(198, gale.y - halfH);
  const bottom = Math.min(WORLD_H - 42, gale.y + halfH);
  const bandH = Math.max(40, bottom - top);
  const dir = gale.direction;
  ctx.save();

  if (isTelegraph) {
    const pulse = 0.45 + 0.55 * Math.sin(time * 20);
    const tg = ctx.createLinearGradient(0, top, 0, bottom);
    tg.addColorStop(0, 'rgba(245, 158, 11, 0)');
    tg.addColorStop(0.5, `rgba(245, 158, 11, ${(0.07 + progress * 0.08).toFixed(3)})`);
    tg.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = tg;
    ctx.fillRect(6, top, WORLD_W - 12, bandH);

    ctx.strokeStyle = progress > 0.7 ? '#FDE68A' : '#F59E0B';
    ctx.globalAlpha = (0.35 + progress * 0.5) * pulse;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(8, top);
    ctx.lineTo(WORLD_W - 8, top);
    ctx.moveTo(8, bottom);
    ctx.lineTo(WORLD_W - 8, bottom);
    ctx.stroke();
    ctx.setLineDash([]);

    // Preview wind direction chevrons
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 3; i++) {
      const cx = WORLD_W * (0.25 + i * 0.25);
      ctx.beginPath();
      ctx.moveTo(cx - 7 * dir, gale.y - 8);
      ctx.lineTo(cx + 5 * dir, gale.y);
      ctx.lineTo(cx - 7 * dir, gale.y + 8);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  ctx.globalAlpha = fadeOut;

  // Atmospheric translucent amber dust front (kept low-opacity so #FFFFFF ball stays 100% crisp!)
  const haze = ctx.createLinearGradient(0, top, 0, bottom);
  haze.addColorStop(0, 'rgba(217, 119, 6, 0.0)');
  haze.addColorStop(0.22, 'rgba(245, 158, 11, 0.11)');
  haze.addColorStop(0.5, 'rgba(251, 191, 36, 0.17)');
  haze.addColorStop(0.78, 'rgba(245, 158, 11, 0.11)');
  haze.addColorStop(1, 'rgba(217, 119, 6, 0.0)');
  ctx.fillStyle = haze;
  ctx.fillRect(2, top, WORLD_W - 4, bandH);

  // Layer 1 (Back Parallax): Wide slow-drifting golden sand billows (flat layered ellipses, ZERO per-frame radial gradients!)
  ctx.fillStyle = 'rgba(245, 158, 11, 0.11)';
  for (let i = 0; i < 4; i++) {
    const bx = (((time * 78 * dir + i * 145) % (WORLD_W + 180)) + (WORLD_W + 180)) % (WORLD_W + 180) - 90;
    const by = top + bandH * (0.24 + (i % 3) * 0.26);
    const rx = 74 + (i % 2) * 24;
    const ry = 28 + (i % 2) * 10;
    ctx.beginPath();
    ctx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Layer 2 (Mid Parallax): Swirling dust vortices rolling across the storm!
  for (let v = 0; v < 3; v++) {
    const vx = (((time * (135 + v * 18) * dir + v * 165) % (WORLD_W + 100)) + (WORLD_W + 100)) % (WORLD_W + 100) - 50;
    const vy = top + bandH * (0.28 + v * 0.22) + Math.sin(time * 3.8 + v * 2.1) * 10;
    ctx.save();
    ctx.translate(vx, vy);
    ctx.rotate(time * 5.2 * dir + v * 1.7);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 3.2; a += 0.45) {
      const r = 3 + a * 2.4;
      const sx = Math.cos(a) * r;
      const sy = Math.sin(a) * r * 0.72;
      if (a === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Layer 3 (Front Parallax): Fast aerodynamic curved wind streamlines (ZERO per-row LinearGradients!)
  ctx.lineCap = 'round';
  for (let row = 0; row < 7; row++) {
    const ry = top + 16 + row * ((bandH - 32) / 6);
    const spd = 215 + (row % 3) * 48;
    const shift = (((time * spd * dir + row * 94) % (WORLD_W + 150)) + (WORLD_W + 150)) % (WORLD_W + 150) - 75;
    const len = 72 + (row % 3) * 28;
    const wave = Math.sin(time * 7.5 + row) * 5;
    ctx.strokeStyle = row % 2 === 0 ? 'rgba(251, 191, 36, 0.52)' : 'rgba(254, 243, 199, 0.62)';
    ctx.lineWidth = row % 2 === 0 ? 2.0 : 1.35;
    ctx.beginPath();
    ctx.moveTo(shift - len * dir, ry + wave);
    ctx.quadraticCurveTo(shift - len * 0.5 * dir, ry - wave * 1.15, shift, ry);
    ctx.stroke();
  }

  // Fine drifting golden sand grains
  ctx.fillStyle = 'rgba(254, 243, 199, 0.65)';
  for (let g = 0; g < 18; g++) {
    const gx = (((time * (165 + (g % 5) * 32) * dir + g * 67) % WORLD_W) + WORLD_W) % WORLD_W;
    const gy = top + 10 + ((g * 41) % Math.max(20, Math.round(bandH - 20)));
    ctx.beginPath();
    ctx.arc(gx, gy, g % 3 === 0 ? 1.8 : 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp directional wind chevrons along the central wind axis
  ctx.strokeStyle = 'rgba(254, 243, 199, 0.78)';
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 4; i++) {
    const cx = (((time * 145 * dir + i * 114) % WORLD_W) + WORLD_W) % WORLD_W;
    ctx.beginPath();
    ctx.moveTo(cx - 6 * dir, gale.y - 7);
    ctx.lineTo(cx + 4 * dir, gale.y);
    ctx.lineTo(cx - 6 * dir, gale.y + 7);
    ctx.stroke();
  }

  // Soft boundary wind shear lines
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(8, top);
  ctx.lineTo(WORLD_W - 8, top);
  ctx.moveTo(8, bottom);
  ctx.lineTo(WORLD_W - 8, bottom);
  ctx.stroke();

  ctx.restore();
}

/**
 * 2. ISHTAR â€” ESTRELA COMO CAMPO GRAVITACIONAL (SEM COLISÃƒO RÃGIDA)
 * 8-pointed Mesopotamian Star in luminous gold/cyan + contracting distortion rings +
 * spiraling stardust + crisp pulsing dotted outer boundary at exact `gravityRadius`.
 */
function drawIshtarStar(
  ctx: CanvasRenderingContext2D,
  star: IshtarStarRuntime,
  isTelegraph: boolean,
  progress: number,
  fadeOut: number,
  time: number
): void {
  const gravR = star.gravityRadius || star.influenceRadius;
  const coreR = star.slingshotCoreRadius || star.coreRadius;
  ctx.save();
  ctx.translate(star.x, star.y);

  if (isTelegraph) {
    const pulse = 0.45 + 0.55 * Math.sin(time * 22);
    ctx.strokeStyle = '#00D4FF';
    ctx.globalAlpha = (0.3 + progress * 0.55) * pulse;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, gravR * (1.14 - progress * 0.14), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Preview star glyph fading in at center
    ctx.fillStyle = '#F5C542';
    ctx.globalAlpha = progress * 0.65;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? coreR * 0.9 : coreR * 0.4;
      const a = (Math.PI * i) / 8;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.globalAlpha = fadeOut;

  // 1. Deep translucent gravitational well gradient (keeps #FFFFFF orb crystal clear)
  const wellGrad = ctx.createRadialGradient(0, 0, coreR * 0.4, 0, 0, gravR);
  wellGrad.addColorStop(0, 'rgba(0, 212, 255, 0.28)');
  wellGrad.addColorStop(0.32, 'rgba(20, 184, 166, 0.15)');
  wellGrad.addColorStop(0.72, 'rgba(245, 197, 66, 0.06)');
  wellGrad.addColorStop(1, 'rgba(0, 212, 255, 0)');
  ctx.fillStyle = wellGrad;
  ctx.beginPath();
  ctx.arc(0, 0, gravR, 0, Math.PI * 2);
  ctx.fill();

  // 2. Concentric gravitational distortion rings pulsing INWARD toward the Star!
  for (let i = 0; i < 3; i++) {
    const phase = 1 - (((time * 0.58 + i / 3) % 1) + 1) % 1; // 1.0 -> 0.0 (contracting!)
    const ringR = coreR + phase * (gravR - coreR);
    const ringAlpha = Math.sin(phase * Math.PI) * 0.46;
    ctx.strokeStyle = i % 2 === 0 ? `rgba(0, 212, 255, ${ringAlpha.toFixed(3)})` : `rgba(245, 197, 66, ${(ringAlpha * 0.85).toFixed(3)})`;
    ctx.lineWidth = 1.4 + (1 - phase) * 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 3. Spiraling stardust streams & orbiting dust motes curving inward!
  ctx.save();
  ctx.rotate(time * 0.95 * star.swirlDir);
  for (let arm = 0; arm < 4; arm++) {
    const baseAngle = (Math.PI * 0.5) * arm;
    ctx.strokeStyle = arm % 2 === 0 ? 'rgba(0, 212, 255, 0.34)' : 'rgba(245, 197, 66, 0.32)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      const r = coreR * 0.95 + t * (gravR * 0.88 - coreR * 0.95);
      const a = baseAngle + t * 1.45 * star.swirlDir;
      const sx = Math.cos(a) * r;
      const sy = Math.sin(a) * r;
      if (s === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }

  // Orbiting stardust flecks pulled inward along spiral arms
  for (let d = 0; d < 14; d++) {
    const inward = 1 - (((time * 0.48 + d * 0.13) % 1) + 1) % 1;
    const dr = coreR + inward * (gravR * 0.92 - coreR);
    const da = d * 0.9 + (1 - inward) * 2.2 * star.swirlDir;
    ctx.fillStyle = d % 2 === 0 ? 'rgba(255, 245, 200, 0.82)' : 'rgba(126, 243, 255, 0.82)';
    ctx.beginPath();
    ctx.arc(Math.cos(da) * dr, Math.sin(da) * dr, 1.3 + (1 - inward) * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 4. Crisp pulsing dotted outer boundary delimiting EXACT `gravityRadius`!
  const rimPulse = 0.55 + 0.45 * Math.sin(time * 5.2);
  ctx.save();
  ctx.rotate(-time * 0.25 * star.swirlDir);
  ctx.strokeStyle = `rgba(0, 212, 255, ${(0.42 + rimPulse * 0.34).toFixed(3)})`;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, gravR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 5. Iconic 8-Pointed Mesopotamian Star of Ishtar (Gold & Luminous Cyan Slingshot Nucleus)
  ctx.save();
  ctx.rotate(time * 0.55 * star.swirlDir);
  const outerR = coreR + 8 + star.hitFlash * 6;
  const innerR = coreR * 0.44;

  const starGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, outerR);
  starGrad.addColorStop(0, '#FFFFFF');
  starGrad.addColorStop(0.35, '#00D4FF');
  starGrad.addColorStop(0.7, '#F5C542');
  starGrad.addColorStop(1, '#B45309');
  ctx.fillStyle = starGrad;
  ctx.strokeStyle = '#FFF3C4';
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (Math.PI * i) / 8;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Luminous cyan slingshot eye at center
  ctx.fillStyle = star.hitFlash > 0.2 ? '#FFFFFF' : '#7EF3FF';
  ctx.beginPath();
  ctx.arc(0, 0, coreR * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

/**
 * 3. GILGAMESH â€” CORRENTES MESOPOTÃ‚MICAS REAIS
 * Heavy articulated interlocking bronze/iron/gold chain links anchored to left & right Babylonian
 * wall mounts, with catenary sway physics, specular metallic glints, and central Sumerian Seal!
 */
function drawUrukChains(
  ctx: CanvasRenderingContext2D,
  chains: UrukChainsRuntime,
  isTelegraph: boolean,
  progress: number,
  fadeOut: number,
  time: number
): void {
  ctx.save();

  if (isTelegraph) {
    const pulse = 0.45 + 0.55 * Math.sin(time * 24);
    ctx.strokeStyle = '#F5C542';
    ctx.globalAlpha = (0.3 + progress * 0.55) * pulse;
    ctx.lineWidth = 2.0;
    ctx.setLineDash([7, 5]);
    for (const side of ['left', 'right'] as const) {
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) {
        const pt = sampleUrukChainPoint(chains, side, i / 10);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(chains.x, chains.y, chains.captureRadius * (1.2 - progress * 0.2), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  ctx.globalAlpha = fadeOut;
  const hasCapture = Object.keys(chains.capturedBalls).length > 0;
  const hotGlow = Math.max(chains.hitFlash, chains.tensionPulse, hasCapture ? 0.55 : 0);

  // 1. Sculpted Babylonian Bronze Wall Anchor Mounts on Left & Right Pillars
  for (const side of ['left', 'right'] as const) {
    const ax = side === 'left' ? 0 : WORLD_W;
    const ay = side === 'left' ? chains.leftAnchorY : chains.rightAnchorY;
    const sign = side === 'left' ? 1 : -1;

    ctx.save();
    ctx.translate(ax, ay);
    // Heavy hammered dark-bronze mounting plate
    ctx.fillStyle = '#2B2017';
    ctx.strokeStyle = '#D4A13B';
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, side === 'left' ? 0 : -14, -15, 14, 30, 3);
    ctx.fill();
    ctx.stroke();
    // Rivets
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.arc(sign * 6, -9, 1.8, 0, Math.PI * 2);
    ctx.arc(sign * 6, 9, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Anchor shackle ring
    ctx.strokeStyle = hotGlow > 0.3 ? '#FFF3C4' : '#E2AD42';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(sign * 13, 0, 6.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Heavy Articulated Interlocking Chain Links along BOTH Catenaries!
  const drawInterlockingChain = (side: 'left' | 'right') => {
    const totalLen = Math.hypot(
      chains.x - (side === 'left' ? 13 : WORLD_W - 13),
      chains.y - (side === 'left' ? chains.leftAnchorY : chains.rightAnchorY)
    );
    const linkCount = Math.max(8, Math.round(totalLen / 13.5));

    for (let i = 0; i < linkCount; i++) {
      const t0 = i / linkCount;
      const t1 = (i + 1) / linkCount;
      const p0 = sampleUrukChainPoint(chains, side, t0);
      const p1 = sampleUrukChainPoint(chains, side, t1);
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);

      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(ang);

      if (i % 2 === 0) {
        // Broad front-facing forged oval link (zero shadowBlur inside chain link loop!)
        ctx.strokeStyle = '#1B1612';
        ctx.lineWidth = 5.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 8.2, 4.4, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Burnished Sumerian bronze metallic body
        ctx.strokeStyle = hotGlow > 0.45 ? '#FDE047' : '#A6722E';
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.ellipse(0, 0, 8.2, 4.4, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp upper golden specular rim highlight
        ctx.strokeStyle = hotGlow > 0.3 ? '#FFFFFF' : '#FFF1B8';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(0, -0.7, 6.4, 2.7, 0, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      } else {
        // Perpendicular edge-on interlocking link (flat metallic fill â€” zero per-link gradient allocation!)
        ctx.fillStyle = '#1B1612';
        roundRectPath(ctx, -6.8, -2.5, 13.6, 5.0, 2.4);
        ctx.fill();

        ctx.fillStyle = hotGlow > 0.3 ? '#FFE680' : '#B98332';
        roundRectPath(ctx, -5.8, -1.6, 11.6, 3.2, 1.6);
        ctx.fill();
      }
      ctx.restore();
    }
  };

  drawInterlockingChain('left');
  drawInterlockingChain('right');

  // 3. Central Forged Sumerian Golden Lock Seal
  ctx.save();
  ctx.translate(chains.x, chains.y);

  // Dark bronze core disc with golden bevel ring
  ctx.fillStyle = hasCapture ? 'rgba(245, 197, 66, 0.28)' : 'rgba(28, 20, 14, 0.65)';
  ctx.beginPath();
  ctx.arc(0, 0, chains.captureRadius, 0, Math.PI * 2);
  ctx.fill();

  // Outer forged iron + gold double collar
  ctx.strokeStyle = '#1B1612';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.arc(0, 0, chains.captureRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = hotGlow > 0.35 ? '#FFF7D6' : '#E5B445';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, chains.captureRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Inner Sumerian cuneiform gear teeth around lock collar
  ctx.strokeStyle = 'rgba(255, 241, 184, 0.65)';
  ctx.lineWidth = 1.4;
  const collarRot = time * (hasCapture ? 2.2 : 0.45);
  for (let t = 0; t < 8; t++) {
    const a = collarRot + (Math.PI * t) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (chains.captureRadius - 6), Math.sin(a) * (chains.captureRadius - 6));
    ctx.lineTo(Math.cos(a) * (chains.captureRadius - 1), Math.sin(a) * (chains.captureRadius - 1));
    ctx.stroke();
  }

  // Launch preview vector when an Orb is locked in Gilgamesh's chains!
  for (const cap of Object.values(chains.capturedBalls)) {
    const mag = Math.hypot(cap.launchVx, cap.launchVy) || 1;
    const ux = cap.launchVx / mag;
    const uy = cap.launchVy / mag;
    const chargeRatio = 1 - Math.max(0, cap.remainingSec / Math.max(0.01, cap.holdDurationSec));
    const arrowLen = 44 + chargeRatio * 28;

    ctx.strokeStyle = '#FFF7D6';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ux * arrowLen, uy * arrowLen);
    ctx.stroke();
    ctx.setLineDash([]);

    const ang = Math.atan2(uy, ux);
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(ux * (arrowLen + 8), uy * (arrowLen + 8));
    ctx.lineTo(ux * arrowLen - Math.sin(ang) * 5.5, uy * arrowLen + Math.cos(ang) * 5.5);
    ctx.lineTo(ux * arrowLen + Math.sin(ang) * 5.5, uy * arrowLen - Math.cos(ang) * 5.5);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
  ctx.restore();
}

/**
 * 4. TIAMAT â€” MURALHAS PRIMORDIAIS BABILÃ”NICAS ESCULPIDAS (ESTREITAMENTO GLOBAL DA FASE)
 * Full-height sculpted lapis-lazuli/obsidian masonry, carved dragon-scale relief,
 * Sumerian hammered-gold friezes & luminous inner collision rim!
 */
function drawChaosWalls(
  ctx: CanvasRenderingContext2D,
  walls: ChaosWallsRuntime
): void {
  if (!walls.activeSolid) return;
  const upperW = walls.currentInsetPx;
  const lowerW = Math.max(upperW, walls.lowerInsetPx);
  if (upperW <= 0.12 && lowerW <= 0.12) {
    return;
  }

  ctx.save();
  ctx.globalAlpha = 1;
  const stepY = walls.stepTransitionY;
  const isStepped = lowerW - upperW > 4;

  const traceWallPolygon = (isLeft: boolean) => {
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(0, 0);
      ctx.lineTo(upperW, 0);
      if (isStepped) {
        ctx.lineTo(upperW, stepY - 12);
        ctx.lineTo(lowerW, stepY);
        ctx.lineTo(lowerW, WORLD_H);
      } else {
        ctx.lineTo(lowerW, WORLD_H);
      }
      ctx.lineTo(0, WORLD_H);
    } else {
      ctx.moveTo(WORLD_W, 0);
      ctx.lineTo(WORLD_W - upperW, 0);
      if (isStepped) {
        ctx.lineTo(WORLD_W - upperW, stepY - 12);
        ctx.lineTo(WORLD_W - lowerW, stepY);
        ctx.lineTo(WORLD_W - lowerW, WORLD_H);
      } else {
        ctx.lineTo(WORLD_W - lowerW, WORLD_H);
      }
      ctx.lineTo(WORLD_W, WORLD_H);
    }
    ctx.closePath();
  };

  const drawSculptedBabylonianWall = (isLeft: boolean, flash: number) => {
    ctx.save();
    traceWallPolygon(isLeft);

    // 1. Rich obsidian + glazed lapis-lazuli Babylonian stone base gradient
    const maxW = Math.max(upperW, lowerW);
    const baseGrad = ctx.createLinearGradient(
      isLeft ? 0 : WORLD_W,
      0,
      isLeft ? maxW : WORLD_W - maxW,
      0
    );
    baseGrad.addColorStop(0, '#09111E');
    baseGrad.addColorStop(0.55, '#10243D');
    baseGrad.addColorStop(0.86, '#183654');
    baseGrad.addColorStop(1, flash > 0.15 ? '#FFF3C4' : '#7C2D12');
    ctx.fillStyle = baseGrad;
    ctx.fill();

    // Clip masonry, dragon-scale reliefs & Sumerian gold friezes strictly inside wall silhouette!
    ctx.clip();

    const wallX = isLeft ? 0 : WORLD_W - maxW;

    // 2. Glazed lapis-lazuli Babylonian brick courses
    const brickH = 18;
    const brickW = 24;
    ctx.strokeStyle = 'rgba(20, 184, 166, 0.22)';
    ctx.lineWidth = 1;
    for (let row = 0; row * brickH < WORLD_H; row++) {
      const y = row * brickH;
      ctx.beginPath();
      ctx.moveTo(wallX, y);
      ctx.lineTo(wallX + maxW, y);
      ctx.stroke();

      const stagger = (row % 2) * (brickW * 0.5);
      for (let bx = wallX + stagger; bx < wallX + maxW; bx += brickW) {
        ctx.beginPath();
        ctx.moveTo(bx, y);
        ctx.lineTo(bx, y + brickH);
        ctx.stroke();
      }
    }

    // 3. Carved Draconic Scale Reliefs along the inner pillar face
    ctx.strokeStyle = 'rgba(245, 197, 66, 0.34)';
    ctx.lineWidth = 1.25;
    for (let sy = 26; sy < WORLD_H - 12; sy += 28) {
      const edgeX = isLeft
        ? (sy >= stepY ? lowerW : upperW)
        : WORLD_W - (sy >= stepY ? lowerW : upperW);
      const cx = edgeX + (isLeft ? -16 : 16);
      ctx.beginPath();
      ctx.arc(cx, sy, 11, isLeft ? -Math.PI * 0.45 : Math.PI * 0.55, isLeft ? Math.PI * 0.45 : Math.PI * 1.45);
      ctx.stroke();
    }

    // 4. Hammered Sumerian Gold Horizontal Cornice Friezes every 140px
    for (let fy = 96; fy < WORLD_H - 60; fy += 140) {
      const friezeGrad = ctx.createLinearGradient(0, fy, 0, fy + 10);
      friezeGrad.addColorStop(0, '#FFF1B8');
      friezeGrad.addColorStop(0.5, '#D49A2A');
      friezeGrad.addColorStop(1, '#5C3A0A');
      ctx.fillStyle = friezeGrad;
      ctx.fillRect(wallX, fy, maxW, 8);

      // Stepped Babylonian rosette accents inside frieze
      ctx.fillStyle = '#0B132B';
      for (let rx = wallX + 8; rx < wallX + maxW - 6; rx += 14) {
        ctx.fillRect(rx, fy + 2.5, 4, 3);
      }
    }

    ctx.restore();

    // 5. High-Contrast Luminous Inner Collision Rim (gold/crimson energy edge!)
    ctx.save();
    ctx.strokeStyle = flash > 0.15 ? '#FFFFFF' : '#F5C542';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(upperW, 0);
      if (isStepped) {
        ctx.lineTo(upperW, stepY - 12);
        ctx.lineTo(lowerW, stepY);
      }
      ctx.lineTo(lowerW, WORLD_H);
    } else {
      ctx.moveTo(WORLD_W - upperW, 0);
      if (isStepped) {
        ctx.lineTo(WORLD_W - upperW, stepY - 12);
        ctx.lineTo(WORLD_W - lowerW, stepY);
      }
      ctx.lineTo(WORLD_W - lowerW, WORLD_H);
    }
    ctx.stroke();

    // Crisp inner crimson energy vein right behind the golden edge
    ctx.strokeStyle = 'rgba(255, 59, 48, 0.72)';
    ctx.lineWidth = 1.3;
    const insetOff = isLeft ? -4 : 4;
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(upperW + insetOff, 0);
      if (isStepped) {
        ctx.lineTo(upperW + insetOff, stepY - 12);
        ctx.lineTo(lowerW + insetOff, stepY);
      }
      ctx.lineTo(lowerW + insetOff, WORLD_H);
    } else {
      ctx.moveTo(WORLD_W - upperW + insetOff, 0);
      if (isStepped) {
        ctx.lineTo(WORLD_W - upperW + insetOff, stepY - 12);
        ctx.lineTo(WORLD_W - lowerW + insetOff, stepY);
      }
      ctx.lineTo(WORLD_W - lowerW + insetOff, WORLD_H);
    }
    ctx.stroke();
    ctx.restore();
  };

  drawSculptedBabylonianWall(true, walls.hitFlashLeft);
  drawSculptedBabylonianWall(false, walls.hitFlashRight);

  ctx.restore();
}

/**
 * **DestinyProximityIndicator** â€” Purely visual progressive Mesopotamian resonance seals
 * along the flanking arena rails (no top text banner â€” keeps the arena clean and high-contrast!).
 */
function drawDestinyProximityIndicator(
  ctx: CanvasRenderingContext2D,
  prox: DestinyProximityState,
  time: number
): void {
  if (!prox.visible) return;
  ctx.save();

  const tremorX =
    prox.microTremorPx > 0 ? Math.sin(time * 24) * prox.microTremorPx : 0;
  const tremorY =
    prox.microTremorPx > 0 ? Math.cos(time * 19) * prox.microTremorPx * 0.6 : 0;

  // Flanking Grid Border Seals with subtle micro-tremor & pulse (purely visual anticipation, zero banner!)
  if (prox.progress >= 0.08) {
    const sealCount = Math.max(2, Math.min(6, Math.ceil(prox.progress * 6)));
    const railTop = 86;
    const railBottom = 468;
    const step = (railBottom - railTop) / Math.max(1, sealCount - 1);

    for (let i = 0; i < sealCount; i++) {
      const sy = railTop + i * step;
      const localPulse = 0.45 + 0.55 * Math.sin(time * prox.pulseSpeed + i * 0.9);
      const alpha = prox.glowAlpha * 0.62 * localPulse;

      for (const side of [-1, 1]) {
        const sx = side < 0 ? 5.5 : WORLD_W - 5.5;
        ctx.save();
        ctx.translate(sx + tremorX * side, sy + tremorY);
        ctx.strokeStyle =
          prox.tier === 'imminent'
            ? `rgba(0, 212, 255, ${alpha})`
            : `rgba(245, 197, 66, ${alpha})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(side * -3.2, 0);
        ctx.lineTo(0, 6);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  ctx.restore();
}

/**
 * **ArenaReorganizationDirector** Visual Decree Overlay:
 * - `'telegraph'`: luminous Babylonian golden/lapis decree beams + dotted destination ghost outlines
 * - `'transitioning'`: crisp cuneiform glide trails connecting each brick's start & destination
 */
function drawArenaReorganizationOverlay(
  ctx: CanvasRenderingContext2D,
  reorg: ArenaReorgRenderState,
  time: number
): void {
  ctx.save();
  const pulse = 0.65 + 0.35 * Math.sin(time * 14);

  if (reorg.phase === 'telegraph') {
    // Radiating Babylonian Decree Rays descending from the top cuneiform frieze over the brick grid
    const rayAlpha = Math.sin(reorg.progress * Math.PI) * 0.2;
    const rayGrad = ctx.createLinearGradient(0, 26, 0, 380);
    rayGrad.addColorStop(0, `rgba(245, 197, 66, ${rayAlpha * 1.4})`);
    rayGrad.addColorStop(0.55, `rgba(0, 212, 255, ${rayAlpha})`);
    rayGrad.addColorStop(1, 'rgba(11, 19, 43, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(WORLD_W * 0.5 - 110, 26);
    ctx.lineTo(WORLD_W * 0.5 + 110, 26);
    ctx.lineTo(WORLD_W - 10, 380);
    ctx.lineTo(10, 380);
    ctx.closePath();
    ctx.fill();

    // Dotted destination ghost slots + crisp vector shift previews
    ctx.setLineDash([4, 3]);
    for (const t of reorg.targets) {
      const moved = Math.hypot(t.toX - t.fromX, t.toY - t.fromY) > 4;
      if (!moved) continue;

      // Subtle glowing guide line from current brick center to target slot center
      ctx.strokeStyle = `rgba(0, 212, 255, ${0.26 * pulse})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(t.fromX + t.width * 0.5, t.fromY + t.height * 0.5);
      ctx.lineTo(t.toX + t.width * 0.5, t.toY + t.height * 0.5);
      ctx.stroke();

      // Target destination ghost slot
      ctx.strokeStyle = `rgba(245, 197, 66, ${(0.35 + 0.45 * reorg.progress) * pulse})`;
      ctx.lineWidth = 1.5;
      roundRectPath(ctx, t.toX + 1, t.toY + 1, t.width - 2, t.height - 2, 3);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  } else {
    // `'transitioning'`: crisp cuneiform motion trails behind smoothly gliding bricks
    const fade = Math.sin(reorg.progress * Math.PI);
    for (const t of reorg.targets) {
      const moved = Math.hypot(t.toX - t.fromX, t.toY - t.fromY) > 4;
      if (!moved) continue;
      const trailGrad = ctx.createLinearGradient(
        t.fromX + t.width * 0.5,
        t.fromY + t.height * 0.5,
        t.toX + t.width * 0.5,
        t.toY + t.height * 0.5
      );
      trailGrad.addColorStop(0, 'rgba(0, 212, 255, 0)');
      trailGrad.addColorStop(1, `rgba(245, 197, 66, ${0.42 * fade})`);
      ctx.strokeStyle = trailGrad;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(t.fromX + t.width * 0.5, t.fromY + t.height * 0.5);
      ctx.lineTo(t.toX + t.width * 0.5, t.toY + t.height * 0.5);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * **TÃ¡buas do Destino** â€” Unmistakable Paddle Inversion Seal & Flash Overlay:
 * - Expanding toggle seal burst when state flips (`NORMAL` vs `INVERTIDO`)
 * - Persistent lapis-cyan cuneiform halo + `â‡„ INVERTIDO` micro-badge while inverted
 *   so the player NEVER confuses inverted controls for a bug!
 */
function drawPaddleInversionOverlay(
  ctx: CanvasRenderingContext2D,
  paddle: Paddle,
  inv: PaddleInversionState,
  time: number
): void {
  ctx.save();
  const cx = paddle.x;
  const cy = paddle.y + paddle.height * 0.5;
  const halfW = paddle.width * 0.5;

  // 1. Expanding radial toggle seal flash (`flashTimer > 0`)
  if (inv.flashTimer > 0) {
    const ratio = inv.flashTimer / Math.max(0.01, inv.flashDuration);
    const expand = 1 - ratio;
    const accent = inv.inverted ? '#00D4FF' : '#F5C542';
    ctx.save();
    ctx.globalAlpha = ratio * 0.85;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.6 * ratio + 0.8;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy,
      halfW + 10 + expand * 38,
      paddle.height * 0.65 + 6 + expand * 18,
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();
    ctx.restore();
  }

  // 2. Persistent unmistakable cuneiform inversion indicator while `inv.inverted === true`
  if (inv.inverted) {
    const pulse = 0.68 + 0.32 * Math.sin(time * 9.5);
    ctx.strokeStyle = `rgba(0, 212, 255, ${0.75 * pulse})`;
    ctx.lineWidth = 2.0;
    roundRectPath(
      ctx,
      cx - halfW - 4,
      paddle.y - 4,
      paddle.width + 8,
      paddle.height + 8,
      10
    );
    ctx.stroke();

    // Opposing reversed arrows flanking left & right tips of the paddle
    ctx.fillStyle = '#00D4FF';
    ctx.font = '800 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('â‡„', cx - halfW - 14, cy);
    ctx.fillText('â‡„', cx + halfW + 14, cy);

    // Compact high-contrast `INVERTIDO` micro-pill tucked neatly below the paddle rail
    const pillW = 78;
    const pillH = 15;
    const pillX = Math.max(8, Math.min(WORLD_W - pillW - 8, cx - pillW * 0.5));
    const pillY = Math.min(WORLD_H - pillH - 6, paddle.y + paddle.height + 8);
    ctx.fillStyle = 'rgba(11, 19, 43, 0.88)';
    roundRectPath(ctx, pillX, pillY, pillW, pillH, 7.5);
    ctx.fill();
    ctx.strokeStyle = `rgba(0, 212, 255, ${0.82 * pulse})`;
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, pillX, pillY, pillW, pillH, 7.5);
    ctx.stroke();

    ctx.fillStyle = '#E0FAFF';
    ctx.font = '800 8.5px "Cinzel", sans-serif';
    ctx.fillText('â‡„ INVERTIDO', pillX + pillW * 0.5, pillY + pillH * 0.5 + 0.5);
  }

  ctx.restore();
}

/**
 * **Decreto de ConvergÃªncia** (`marduk_paddle_theme`):
 * Expanding bronze-gold cuneiform shockwave from the Marduk paddle + inward compaction trails!
 */
function drawMardukConvergenceOverlay(
  ctx: CanvasRenderingContext2D,
  conv: MardukConvergenceRenderState,
  time: number
): void {
  ctx.save();

  if (conv.flashRatio > 0) {
    const expand = 1 - conv.flashRatio;
    const radX = 54 + expand * 165;
    const radY = 20 + expand * 95;
    ctx.save();
    ctx.globalAlpha = conv.flashRatio * 0.8;
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.4 * conv.flashRatio + 0.8;
    ctx.beginPath();
    ctx.ellipse(conv.originX, conv.originY, radX, radY, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#14B8A6';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(conv.originX, conv.originY, radX * 0.82, radY * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  if (conv.active && conv.trails.length > 0) {
    const fade = Math.sin(conv.progress * Math.PI);
    const pulse = 0.7 + 0.3 * Math.sin(time * 16);
    for (const tr of conv.trails) {
      if (Math.hypot(tr.toX - tr.fromX, tr.toY - tr.fromY) < 4) continue;
      const grad = ctx.createLinearGradient(tr.fromX, tr.fromY, tr.toX, tr.toY);
      grad.addColorStop(0, 'rgba(20, 184, 166, 0)');
      grad.addColorStop(1, `rgba(245, 197, 66, ${(0.55 * fade * pulse).toFixed(3)})`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tr.fromX, tr.fromY);
      ctx.lineTo(tr.toX, tr.toY);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * **ReversÃ£o Punitiva na Linha do Paddle** (`marduk_orb_theme`):
 * Unmistakable Babylonian golden-crimson destiny seal flash at `paddleLineY` so the player
 * immediately understands the orb's punitive fate-bounce (never mistaken for a collision bug!).
 */
function drawBottomReversalFlashes(
  ctx: CanvasRenderingContext2D,
  flashes: BottomReversalFlash[],
  _time: number
): void {
  ctx.save();
  for (const f of flashes) {
    const ratio = Math.max(0, Math.min(1, f.timer / Math.max(0.01, f.duration)));
    const expand = 1 - ratio;

    // Horizontal golden-emerald save seal line along paddleLineY (triumphant life-save feedback!)
    ctx.save();
    ctx.globalAlpha = ratio * 0.92;
    const span = 48 + expand * 74;
    const grad = ctx.createLinearGradient(f.x - span, f.y, f.x + span, f.y);
    grad.addColorStop(0, 'rgba(77, 232, 150, 0)');
    grad.addColorStop(0.28, '#4DE896');
    grad.addColorStop(0.5, '#FFF8D6');
    grad.addColorStop(0.72, '#F5C542');
    grad.addColorStop(1, 'rgba(245, 197, 66, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 3.2 * ratio + 1;
    ctx.beginPath();
    ctx.moveTo(f.x - span, f.y);
    ctx.lineTo(f.x + span, f.y);
    ctx.stroke();

    // Upward chevron decree burst showing vertical reversal
    ctx.strokeStyle = '#FFF3C4';
    ctx.lineWidth = 2.2;
    const riseY = f.y - 6 - expand * 28;
    ctx.beginPath();
    ctx.moveTo(f.x - 14, riseY + 8);
    ctx.lineTo(f.x, riseY - 6);
    ctx.lineTo(f.x + 14, riseY + 8);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

// =========================================================================
// AETHEL PANTHEON â€” 5 BESPOKE OBSERVATORY MECHANIC RENDERERS
// =========================================================================

function drawVaelenOrbitalWindow(
  ctx: CanvasRenderingContext2D,
  win: OrbitalWindowRuntime,
  isTelegraph: boolean,
  progress: number,
  fade: number,
  time: number
): void {
  ctx.save();
  const top = win.y - win.halfHeight;
  const height = win.halfHeight * 2;
  const alpha = (isTelegraph ? 0.35 + 0.55 * progress : 0.92) * fade;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  const drawPortalEdge = (isLeft: boolean, flash: number) => {
    const edgeX = isLeft ? 0 : WORLD_W;
    const dir = isLeft ? 1 : -1;
    const w = win.thickness + flash * 8;

    const grad = ctx.createLinearGradient(edgeX, win.y, edgeX + dir * (w + 18), win.y);
    grad.addColorStop(0, isTelegraph ? 'rgba(245, 185, 66, 0.78)' : 'rgba(125, 232, 255, 0.92)');
    grad.addColorStop(0.55, 'rgba(139, 92, 246, 0.42)');
    grad.addColorStop(1, 'rgba(11, 19, 43, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(isLeft ? 0 : WORLD_W - (w + 18), top, w + 18, height);

    ctx.strokeStyle = isTelegraph ? '#F5B942' : '#7DE8FF';
    ctx.lineWidth = isTelegraph ? 2.0 : 3.2;
    if (isTelegraph) ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(edgeX + dir * 2, top);
    ctx.lineTo(edgeX + dir * (w * 0.72), top + 10);
    ctx.lineTo(edgeX + dir * (w * 0.72), top + height - 10);
    ctx.lineTo(edgeX + dir * 2, top + height);
    ctx.stroke();
    ctx.setLineDash([]);

    const chevPulse = 0.55 + 0.45 * Math.sin(time * 7 + (isLeft ? 0 : Math.PI));
    ctx.strokeStyle = `rgba(255, 245, 204, ${(0.5 + 0.45 * chevPulse).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    for (const dy of [-24, 0, 24]) {
      const cy = win.y + dy;
      ctx.beginPath();
      ctx.moveTo(edgeX + dir * 13, cy - 5);
      ctx.lineTo(edgeX + dir * 7, cy);
      ctx.lineTo(edgeX + dir * 13, cy + 5);
      ctx.stroke();
    }
  };

  drawPortalEdge(true, win.warpFlashLeft);
  drawPortalEdge(false, win.warpFlashRight);
  ctx.restore();
}

function drawSorynStagedRefraction(
  ctx: CanvasRenderingContext2D,
  sr: StagedRefractionRuntime,
  isTelegraph: boolean,
  progress: number,
  fade: number,
  time: number
): void {
  ctx.save();
  const baseAlpha = Math.max(0, Math.min(1, (isTelegraph ? 0.35 + 0.65 * progress : 1) * fade));
  ctx.globalAlpha = baseAlpha;

  // 1. Multi-layered Celestial Crystal Prisms
  for (let pi = 0; pi < sr.prisms.length; pi++) {
    const prism = sr.prisms[pi];
    const r = prism.radius;
    const pulse = 0.5 + 0.5 * Math.sin(time * 4.5 + pi * Math.PI);
    ctx.save();
    ctx.translate(prism.x, prism.y);

    // Outer ethereal cyan-violet nebula aura
    const auraR = r * 2.0 + prism.flash * 12;
    const aura = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, auraR);
    aura.addColorStop(0, prism.flash > 0.2 ? 'rgba(255, 245, 200, 0.52)' : 'rgba(125, 232, 255, 0.34)');
    aura.addColorStop(0.55, 'rgba(139, 92, 246, 0.14)');
    aura.addColorStop(1, 'rgba(11, 19, 43, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Outer rotating brass astrolabe ring with 8 cardinal degree ticks
    ctx.save();
    ctx.rotate(time * (pi % 2 === 0 ? 0.55 : -0.55));
    ctx.strokeStyle = isTelegraph ? 'rgba(245, 185, 66, 0.68)' : 'rgba(245, 185, 66, 0.55)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, r + 9 + prism.flash * 5, 0, Math.PI * 2);
    ctx.stroke();
    for (let t = 0; t < 8; t++) {
      const a = (Math.PI * 2 * t) / 8;
      const rIn = r + 5.5 + prism.flash * 4;
      const rOut = r + 11.5 + prism.flash * 5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
      ctx.stroke();
    }
    ctx.restore();

    // Counter-rotating refraction halo
    ctx.save();
    ctx.rotate(-time * 1.15);
    ctx.strokeStyle = 'rgba(125, 232, 255, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 4.5 + prism.flash * 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Sculpted 3D faceted crystal hexagon body
    ctx.save();
    ctx.rotate(time * 0.45 * (pi % 2 === 0 ? 1 : -1));
    const gemGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 2, 0, 0, r);
    gemGrad.addColorStop(0, '#FFFFFF');
    gemGrad.addColorStop(0.32, prism.flash > 0.2 ? '#FFF2B8' : '#9CF0FF');
    gemGrad.addColorStop(0.68, '#1E4A8F');
    gemGrad.addColorStop(1, '#0B132B');
    ctx.fillStyle = gemGrad;
    ctx.strokeStyle = prism.flash > 0.2 ? '#FFF7D6' : '#7DE8FF';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6 - Math.PI / 6;
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Internal crystalline facet cuts & inner diamond
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6 - Math.PI / 6;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    ctx.stroke();

    // Glowing golden crystal star core
    const cr = 5.5 + pulse * 1.8 + prism.flash * 3;
    ctx.fillStyle = '#F5B942';
    ctx.beginPath();
    ctx.moveTo(0, -cr);
    ctx.lineTo(cr * 0.42, -cr * 0.42);
    ctx.lineTo(cr, 0);
    ctx.lineTo(cr * 0.42, cr * 0.42);
    ctx.lineTo(0, cr);
    ctx.lineTo(-cr * 0.42, cr * 0.42);
    ctx.lineTo(-cr, 0);
    ctx.lineTo(-cr * 0.42, -cr * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  // 2. Charging Telegraph Lock-On (Converging Chromatic Sightlines + Spinning Crystal Reticle!)
  for (const p of sr.pendingPulses) {
    const t = 1 - Math.max(0, p.delayRemaining) / Math.max(0.01, p.totalDelay);
    const isBossTarget = p.targetKind === 'boss';
    const mainCol = isBossTarget ? '#F5B942' : '#7DE8FF';
    const secCol = isBossTarget ? '#7DE8FF' : '#F5B942';
    const dx = p.toX - p.fromX;
    const dy = p.toY - p.fromY;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;

    ctx.save();
    // Converging outer twin chromatic threads that pinch tightly as firing approaches
    const spread = (1 - t) * 14;
    for (const side of [-1, 1]) {
      ctx.strokeStyle = side === -1 ? mainCol : secCol;
      ctx.globalAlpha = baseAlpha * (0.28 + 0.55 * t);
      ctx.lineWidth = 1.2 + t * 0.8;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(p.fromX, p.fromY);
      ctx.quadraticCurveTo(
        (p.fromX + p.toX) * 0.5 + nx * spread * side,
        (p.fromY + p.toY) * 0.5 + ny * spread * side,
        p.toX,
        p.toY
      );
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Racing crystalline charge packet along the beam path
    const cx = p.fromX + dx * t;
    const cy = p.fromY + dy * t;
    ctx.globalAlpha = baseAlpha;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5 + t * 3.0, 0, Math.PI * 2);
    ctx.fill();

    // Rotating faceted diamond lock-on reticle contracting onto the target brick or boss!
    const retR = (isBossTarget ? 22 : 12) + (1 - t) * 18;
    ctx.save();
    ctx.translate(p.toX, p.toY);
    ctx.rotate(time * 3.6 + t * Math.PI);
    ctx.strokeStyle = mainCol;
    ctx.lineWidth = 1.8 + t * 0.9;
    ctx.beginPath();
    ctx.moveTo(0, -retR);
    ctx.lineTo(retR, 0);
    ctx.lineTo(0, retR);
    ctx.lineTo(-retR, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  // 3. Volumetric 4-Layer Prismatic Hardening Laser + Helix Ribbons + Crystal Impact Shockwave!
  for (const beam of sr.activeBeams) {
    const a = Math.max(0, beam.life / Math.max(0.01, beam.maxLife));
    const isBoss = beam.targetKind === 'boss';
    const primary = isBoss ? '#F5B942' : '#7DE8FF';
    const secondary = isBoss ? '#7DE8FF' : '#F5B942';
    const dx = beam.toX - beam.fromX;
    const dy = beam.toY - beam.fromY;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;

    ctx.save();
    ctx.lineCap = 'round';

    // Layer 1: Wide volumetric prismatic outer bloom
    ctx.globalAlpha = a * 0.34;
    ctx.strokeStyle = isBoss ? '#F5B942' : '#8B5CF6';
    ctx.lineWidth = 16 * a + 4;
    ctx.beginPath();
    ctx.moveTo(beam.fromX, beam.fromY);
    ctx.lineTo(beam.toX, beam.toY);
    ctx.stroke();

    // Layer 2: Saturated cyan/gold main shaft
    ctx.globalAlpha = a * 0.82;
    ctx.strokeStyle = primary;
    ctx.lineWidth = 7.2 * a + 1.8;
    ctx.beginPath();
    ctx.moveTo(beam.fromX, beam.fromY);
    ctx.lineTo(beam.toX, beam.toY);
    ctx.stroke();

    // Layer 3: Twin animated chromatic helix ribbons spiraling along the laser
    const segs = Math.max(12, Math.min(28, Math.round(len / 14)));
    for (const dir of [-1, 1]) {
      ctx.globalAlpha = a * 0.88;
      ctx.strokeStyle = dir === 1 ? secondary : '#E8FCFF';
      ctx.lineWidth = 1.9 * a + 0.6;
      ctx.beginPath();
      for (let s = 0; s <= segs; s++) {
        const u = s / segs;
        const env = Math.sin(u * Math.PI);
        const wave = Math.sin(u * 14 - time * 24) * (7.5 * a) * env * dir;
        const px = beam.fromX + dx * u + nx * wave;
        const py = beam.fromY + dy * u + ny * wave;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Layer 4: Razor-sharp pure white laser core
    ctx.globalAlpha = a;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.6 * a + 0.8;
    ctx.beginPath();
    ctx.moveTo(beam.fromX, beam.fromY);
    ctx.lineTo(beam.toX, beam.toY);
    ctx.stroke();

    // Impact crystal fortification shockwave hexagon + 4-point starburst at target!
    const impactProg = 1 - a;
    const hexR = (isBoss ? 18 : 11) + impactProg * (isBoss ? 34 : 20);
    ctx.save();
    ctx.translate(beam.toX, beam.toY);
    ctx.rotate(impactProg * 1.2);
    ctx.globalAlpha = a * 0.92;
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.4 * a + 0.8;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6;
      const hx = Math.cos(ang) * hexR;
      const hy = Math.sin(ang) * hexR;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.stroke();

    // Bright impact starburst core
    const starR = (isBoss ? 16 : 11) * a + 3;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(0, -starR);
    ctx.lineTo(starR * 0.3, -starR * 0.3);
    ctx.lineTo(starR, 0);
    ctx.lineTo(starR * 0.3, starR * 0.3);
    ctx.lineTo(0, starR);
    ctx.lineTo(-starR * 0.3, starR * 0.3);
    ctx.lineTo(-starR, 0);
    ctx.lineTo(-starR * 0.3, -starR * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  ctx.restore();
}

function drawKaelorMagneticRail(
  ctx: CanvasRenderingContext2D,
  rail: MagneticRailRuntime,
  isTelegraph: boolean,
  progress: number,
  fade: number,
  time: number
): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, (isTelegraph ? 0.35 + 0.55 * progress : 0.92) * fade));

  for (const node of rail.nodes) {
    const color = node.polarity === 'north' ? '#7DE8FF' : '#A78BFA';
    ctx.save();

    const fieldGrad = ctx.createRadialGradient(node.x, node.y, 8, node.x, node.y, node.radius);
    fieldGrad.addColorStop(0, `${color}36`);
    fieldGrad.addColorStop(0.55, `${color}12`);
    fieldGrad.addColorStop(1, 'rgba(11, 19, 43, 0)');
    ctx.fillStyle = fieldGrad;
    ctx.beginPath();
    ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
    ctx.fill();

    for (let k = 0; k < 2; k++) {
      const cycle = (time * 0.9 + k * 0.5) % 1;
      const r = node.radius * (1 - cycle * 0.78);
      ctx.strokeStyle = color;
      ctx.globalAlpha = Math.max(0, (1 - cycle) * 0.45 * fade);
      ctx.lineWidth = isTelegraph ? 1.1 : 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = Math.max(0, Math.min(1, (isTelegraph ? 0.5 + 0.45 * progress : 0.95) * fade));

    ctx.fillStyle = '#141D38';
    ctx.strokeStyle = '#F5B942';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(node.x, node.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(node.x, node.y, 5.5 + node.flash * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawNyraVisibilityEclipseOverlay(
  ctx: CanvasRenderingContext2D,
  vis: VisibilityEclipseRuntime,
  isTelegraph: boolean,
  progress: number,
  fade: number,
  time: number
): void {
  if (!vis.zones || vis.zones.length === 0) return;

  ctx.save();
  for (let zi = 0; zi < vis.zones.length; zi++) {
    const zone = vis.zones[zi];
    const r = zone.radius;
    const spin = time * (zi % 2 === 0 ? 0.42 : -0.38) + zone.phaseOffset;

    ctx.save();
    ctx.translate(zone.x, zone.y);

    if (isTelegraph) {
      // Crisp celestial lock-in telegraph before the dark lunar umbra opens!
      const p = Math.max(0, Math.min(1, progress));
      const outerR = r + (1 - p) * 26;
      ctx.globalAlpha = (0.28 + 0.68 * p) * fade;

      // Subtle darkening core preview
      const preGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, r * p);
      preGrad.addColorStop(0, 'rgba(5, 7, 18, 0.56)');
      preGrad.addColorStop(0.75, 'rgba(76, 29, 149, 0.24)');
      preGrad.addColorStop(1, 'rgba(11, 19, 43, 0)');
      ctx.fillStyle = preGrad;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, r * p), 0, Math.PI * 2);
      ctx.fill();

      // Contracting violet-cyan corona ring
      ctx.strokeStyle = '#A78BFA';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Target boundary ring + sweeping lunar crescent arc
      ctx.strokeStyle = 'rgba(125, 232, 255, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r, spin, spin + Math.PI * 1.15);
      ctx.stroke();

      ctx.restore();
      continue;
    }

    // Active Total Lunar Eclipse Zone â€” sharp, unmistakable dark void + luminous celestial corona!
    const open = Math.max(0, Math.min(1, zone.openFactor)) * fade;
    if (open <= 0.02) {
      ctx.restore();
      continue;
    }
    const curR = r * (0.72 + 0.28 * open);
    ctx.globalAlpha = open;

    // 1. Outer Nebula Corona Glow
    const coronaGrad = ctx.createRadialGradient(0, 0, curR * 0.86, 0, 0, curR + 22);
    coronaGrad.addColorStop(0, 'rgba(167, 139, 250, 0.44)');
    coronaGrad.addColorStop(0.45, 'rgba(125, 232, 255, 0.22)');
    coronaGrad.addColorStop(1, 'rgba(11, 19, 43, 0)');
    ctx.fillStyle = coronaGrad;
    ctx.beginPath();
    ctx.arc(0, 0, curR + 22, 0, Math.PI * 2);
    ctx.fill();

    // 2. Deep Velvety Obsidian-Void Lunar Umbra Disk (clearly swallows light & cloaks the ball!)
    const umbraGrad = ctx.createRadialGradient(0, 0, curR * 0.12, 0, 0, curR);
    umbraGrad.addColorStop(0, 'rgba(2, 4, 12, 0.96)');
    umbraGrad.addColorStop(0.74, 'rgba(6, 10, 26, 0.93)');
    umbraGrad.addColorStop(0.92, 'rgba(28, 18, 58, 0.86)');
    umbraGrad.addColorStop(1, 'rgba(125, 232, 255, 0.24)');
    ctx.fillStyle = umbraGrad;
    ctx.beginPath();
    ctx.arc(0, 0, curR, 0, Math.PI * 2);
    ctx.fill();

    // 3. Faint swirling cosmic eclipse wisps clipped inside the dark disk
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, curR - 1.5, 0, Math.PI * 2);
    ctx.clip();
    for (let w = 0; w < 2; w++) {
      ctx.save();
      ctx.rotate(spin * (w === 0 ? 1.1 : -0.85) + w * 2.3);
      ctx.strokeStyle = w === 0 ? 'rgba(139, 92, 246, 0.2)' : 'rgba(125, 232, 255, 0.15)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(curR * 0.22, 0, curR * 0.68, -0.7, 1.3);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // 4. Razor-Sharp Lunar Eclipse Corona Rim
    ctx.strokeStyle = '#C4B5FD';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, curR, 0, Math.PI * 2);
    ctx.stroke();

    // 5. Golden-Cyan "Diamond Ring" Lunar Crescent Sweep around the rim
    ctx.strokeStyle = '#7DE8FF';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, curR + 0.5, spin, spin + Math.PI * 0.62);
    ctx.stroke();

    ctx.strokeStyle = '#F5B942';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, curR + 0.5, spin + 0.14, spin + 0.72);
    ctx.stroke();

    // Sparkling "diamond ring" flare at the crescent crest
    const flareA = spin + 0.42;
    const fx = Math.cos(flareA) * (curR + 0.5);
    const fy = Math.sin(flareA) * (curR + 0.5);
    const fr = 6.5 + 2.0 * Math.sin(time * 6.5 + zi);
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.moveTo(fx, fy - fr);
    ctx.lineTo(fx + fr * 0.28, fy - fr * 0.28);
    ctx.lineTo(fx + fr, fy);
    ctx.lineTo(fx + fr * 0.28, fy + fr * 0.28);
    ctx.lineTo(fx, fy + fr);
    ctx.lineTo(fx - fr * 0.28, fy + fr * 0.28);
    ctx.lineTo(fx - fr, fy);
    ctx.lineTo(fx - fr * 0.28, fy - fr * 0.28);
    ctx.closePath();
    ctx.fill();

    // 6. Subtle rotating outer astrolabe tick marks (Aethel architectural signature)
    ctx.save();
    ctx.rotate(-spin * 0.55);
    ctx.strokeStyle = 'rgba(245, 185, 66, 0.42)';
    ctx.lineWidth = 1.1;
    for (let t = 0; t < 12; t++) {
      const a = (Math.PI * 2 * t) / 12;
      const tickLen = t % 3 === 0 ? 5.5 : 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (curR + 3), Math.sin(a) * (curR + 3));
      ctx.lineTo(Math.cos(a) * (curR + 3 + tickLen), Math.sin(a) * (curR + 3 + tickLen));
      ctx.stroke();
    }
    ctx.restore();

    // 7. Entry/Exit Lunar Corona Ripple when the ball slips into or emerges from the Eclipse!
    if (zone.rimRipple > 0.02) {
      const rr = zone.rimRipple;
      ctx.save();
      ctx.globalAlpha = open * rr;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.6 * rr + 1;
      const span = 0.32 + (1 - rr) * 0.55;
      ctx.beginPath();
      ctx.arc(0, 0, curR + (1 - rr) * 5, zone.rippleAngle - span, zone.rippleAngle + span);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }
  ctx.restore();
}

function drawArchonCrownClockRing(
  ctx: CanvasRenderingContext2D,
  clock: CrownClockRuntime,
  _time: number
): void {
  ctx.save();
  const cx = WORLD_W * 0.5;
  const cy = 376;
  const radius = 166;
  const isSolar = clock.phase === 'solar';
  const isTel = clock.fsmState === 'telegraph';
  const primary = isSolar ? '#F5B942' : '#8B5CF6';
  const secondary = isSolar ? '#FFF5CC' : '#7DE8FF';

  ctx.globalAlpha = isTel ? 0.42 : 0.28 + clock.shiftFlash * 0.35;
  ctx.strokeStyle = primary;
  ctx.lineWidth = isTel ? 2.4 : 1.8;
  ctx.setLineDash(isTel ? [10, 6] : []);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = secondary;
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * 2 * i) / 12;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (radius - 9), cy + Math.sin(a) * (radius - 9));
    ctx.lineTo(cx + Math.cos(a) * (radius + 3), cy + Math.sin(a) * (radius + 3));
    ctx.stroke();
  }

  ctx.strokeStyle = secondary;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(
    cx + Math.cos(clock.clockAngle) * (radius - 14),
    cy + Math.sin(clock.clockAngle) * (radius - 14)
  );
  ctx.stroke();
  ctx.restore();
}

function drawCrownClockBrickBadge(
  ctx: CanvasRenderingContext2D,
  brick: Brick,
  phase: 'solar' | 'umbra',
  umbraCracked: boolean,
  time: number
): void {
  ctx.save();
  const pulse = 0.65 + 0.35 * Math.sin(time * 5);
  if (phase === 'solar') {
    ctx.strokeStyle = `rgba(245, 185, 66, ${(0.72 + 0.25 * pulse).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(brick.x + 1, brick.y + 1, brick.width - 2, brick.height - 2);
  } else {
    ctx.fillStyle = umbraCracked ? 'rgba(139, 92, 246, 0.14)' : 'rgba(15, 12, 46, 0.48)';
    ctx.fillRect(brick.x + 1, brick.y + 1, brick.width - 2, brick.height - 2);
    ctx.strokeStyle = umbraCracked ? 'rgba(125, 232, 255, 0.6)' : 'rgba(167, 139, 250, 0.92)';
    ctx.lineWidth = umbraCracked ? 1.2 : 2.2;
    ctx.strokeRect(brick.x + 1, brick.y + 1, brick.width - 2, brick.height - 2);
  }
  ctx.restore();
}

/**
 * Asynchronous counter-rotating brass & astral astrolabe orbital rings behind
 * Kaelor, Nyra, and Archon Solis (gives organic living motion â€” zero static PNG feel!).
 */
function drawAethelCounterRotatingRings(
  ctx: CanvasRenderingContext2D,
  kind: 'kaelor' | 'nyra' | 'archon_solis',
  time: number,
  charge: number,
  hitFlash: number
): void {
  const isSolis = kind === 'archon_solis';
  const outerR = isSolis ? 78 : 66;
  const innerR = isSolis ? 62 : 52;
  const cy = -12;
  const primary = kind === 'kaelor' ? '#A78BFA' : kind === 'nyra' ? '#7DE8FF' : '#F5B942';
  const brass = '#D9A441';

  // Outer brass meridian ring rotating clockwise
  ctx.save();
  ctx.translate(0, cy);
  ctx.rotate(time * (0.32 + charge * 0.45));
  ctx.strokeStyle = brass;
  ctx.globalAlpha = 0.42 + charge * 0.32 + hitFlash * 0.25;
  ctx.lineWidth = isSolis ? 2.0 : 1.5;
  ctx.setLineDash([18, 9, 5, 9]);
  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // 4 Compass finial ticks
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI * 0.5) * i;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (outerR - 4), Math.sin(a) * (outerR - 4));
    ctx.lineTo(Math.cos(a) * (outerR + 6), Math.sin(a) * (outerR + 6));
    ctx.stroke();
  }
  ctx.restore();

  // Inner luminous astral ring rotating COUNTER-clockwise!
  ctx.save();
  ctx.translate(0, cy);
  ctx.rotate(-time * (0.54 + charge * 0.6));
  ctx.strokeStyle = primary;
  ctx.globalAlpha = 0.36 + charge * 0.38 + hitFlash * 0.25;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, innerR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/**
 * Entity-specific base dissolution shader & suspended orbital fragments beneath
 * Kaelor, Nyra, and Archon Solis â€” matching Soryn's floating pointed-energy silhouette!
 */
function drawAethelDissolveBaseEffect(
  ctx: CanvasRenderingContext2D,
  kind: 'kaelor' | 'nyra' | 'archon_solis',
  time: number,
  _charge: number
): void {
  ctx.save();

  if (kind === 'kaelor') {
    // Fragmented astral-iron diamond shards + crackling violet/cyan magnetic sparks at the tapered base
    const shardSpecs = [
      { bx: -34, by: 46, s: 5.5, ph: 0.4, spd: 2.8 },
      { bx: -18, by: 60, s: 4.2, ph: 1.9, spd: 3.1 },
      { bx: 0, by: 68, s: 5.0, ph: 3.2, spd: 2.5 },
      { bx: 20, by: 58, s: 4.5, ph: 4.4, spd: 3.0 },
      { bx: 35, by: 45, s: 5.2, ph: 5.6, spd: 2.7 },
    ];
    for (const sh of shardSpecs) {
      const yOff = Math.sin(time * sh.spd + sh.ph) * 4.5;
      const xOff = Math.cos(time * 1.4 + sh.ph) * 2.2;
      ctx.save();
      ctx.translate(sh.bx + xOff, sh.by + yOff);
      ctx.rotate(Math.sin(time * 1.8 + sh.ph) * 0.45);
      ctx.fillStyle = '#2A355A';
      ctx.strokeStyle = '#C4B5FD';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, -sh.s);
      ctx.lineTo(sh.s * 0.62, 0);
      ctx.lineTo(0, sh.s * 1.2);
      ctx.lineTo(-sh.s * 0.62, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    // Crisp crackling magnetic micro-sparks leaping beneath chest core
    ctx.strokeStyle = 'rgba(125, 232, 255, 0.72)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 2; i++) {
      const a = time * 4 + i * Math.PI;
      const x1 = Math.cos(a) * 22;
      const y1 = 50 + Math.sin(a * 1.5) * 6;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 * 0.45, y1 + 8);
      ctx.lineTo(x1 * 0.15, y1 + 14);
      ctx.stroke();
    }
  } else if (kind === 'nyra') {
    // Swirling dark stellar smoke wisps + drifting violet/cyan lunar dust & floating mini-crescents
    for (let i = 0; i < 5; i++) {
      const t = (time * 0.55 + i * 0.2) % 1;
      const px = Math.sin(time * 1.3 + i * 1.7) * (28 - t * 18);
      const py = 46 + t * 28;
      const r = 10 + (1 - t) * 8;
      const g = ctx.createRadialGradient(px, py, 1, px, py, r);
      g.addColorStop(0, `rgba(139, 92, 246, ${(0.34 * (1 - t)).toFixed(3)})`);
      g.addColorStop(0.6, `rgba(15, 23, 56, ${(0.28 * (1 - t)).toFixed(3)})`);
      g.addColorStop(1, 'rgba(11, 19, 43, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Twin hovering miniature golden-cyan crescents flanking her dissolved veil
    for (const side of [-1, 1]) {
      const cx = side * 38;
      const cy = 44 + Math.sin(time * 2.4 + side) * 4.5;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(side * 0.35 + Math.sin(time * 1.6) * 0.15);
      ctx.strokeStyle = '#7DE8FF';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0.4, Math.PI * 1.65);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Archon Solis: black-and-gold eclipse flames & suspended orbital fragments disintegrating below waist!
    for (let i = 0; i < 7; i++) {
      const t = (time * 0.72 + i * 0.143) % 1;
      const spread = (i - 3) * 11;
      const fx = spread * (1 - t * 0.5) + Math.sin(time * 3.5 + i * 2.1) * 4;
      const fy = 54 + t * 28;
      const fr = (1 - t) * 9 + 2;

      // Dark eclipse shadow flame core with molten golden corona edge
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - t) * 0.85);
      ctx.fillStyle = '#070A18';
      ctx.strokeStyle = i % 2 === 0 ? '#F5B942' : '#7DE8FF';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(fx, fy - fr * 1.3);
      ctx.quadraticCurveTo(fx + fr, fy, fx, fy + fr * 1.1);
      ctx.quadraticCurveTo(fx - fr, fy, fx, fy - fr * 1.3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    // Suspended golden-obsidian orbital shards flanking the lower taper
    for (const side of [-1, 1]) {
      const sx = side * 42;
      const sy = 52 + Math.cos(time * 2.5 + side * 1.4) * 5;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(time * 0.9 * side);
      ctx.fillStyle = '#F5B942';
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(3.2, 0);
      ctx.lineTo(0, 6);
      ctx.lineTo(-3.2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Fio de Átropos (Corte do Destino) — Minimalist, zero-GC mythological VFX:
 * - ZERO visible timer or countdown UI (completely silent until the celestial strike!).
 * - Telegraph (0..150ms): golden celestial beam + ethereal blue runes converging from sky + closing runic ring.
 * - Impact (150..350ms): crisp golden flash on block + diagonal cut slash + 10 pre-allocated geometric sparks.
 */
function drawAtroposThreadVfx(
  ctx: CanvasRenderingContext2D,
  atropos: AtroposThreadController,
  time: number
): void {
  const hasVfx = atropos.vfxActive;
  const hasSparks = atropos.particlePool.activeCount > 0;
  if (!hasVfx && !hasSparks) return;

  ctx.save();

  if (hasVfx) {
    const tx = atropos.targetX;
    const ty = atropos.targetY;
    const elapsed = atropos.vfxElapsedMs;

    if (elapsed < ATROPOS_TELEGRAPH_DURATION_MS) {
      // Phase 1: Telegraph (0..150ms) — celestial golden thread descending from top + closing runic ring
      const t = elapsed / ATROPOS_TELEGRAPH_DURATION_MS;
      const beamTipY = ty * Math.min(1, t * 1.18);

      // Outer golden celestial halo stroke (zero shadowBlur, zero gradients)
      ctx.globalAlpha = 0.28 + t * 0.34;
      ctx.strokeStyle = '#F5C542';
      ctx.lineWidth = 7.5 - t * 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, 0);
      ctx.lineTo(tx, beamTipY);
      ctx.stroke();

      // Razor-sharp white-gold thread core
      ctx.globalAlpha = 0.72 + t * 0.28;
      ctx.strokeStyle = '#FFF7D6';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(tx, 0);
      ctx.lineTo(tx, beamTipY);
      ctx.stroke();

      // Ethereal blue geometric rune chevrons descending along the golden thread
      ctx.strokeStyle = '#7DE8FF';
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.55 + t * 0.35;
      for (let r = 0; r < 4; r++) {
        const ry = ((r * 0.24 + t * 0.85) % 1) * beamTipY;
        const spread = 6 + (1 - t) * 4;
        ctx.beginPath();
        ctx.moveTo(tx - spread, ry - 4);
        ctx.lineTo(tx, ry + 3);
        ctx.lineTo(tx + spread, ry - 4);
        ctx.stroke();
      }

      // Translucent circular runic ring rapidly closing onto the chosen brick
      const ringR = 44 - t * 28;
      const rot = time * 6.5 + t * 2.2;
      ctx.globalAlpha = 0.35 + t * 0.55;
      ctx.strokeStyle = '#7DE8FF';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(tx, ty, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#F5C542';
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 4; k++) {
        const a = rot + (k * Math.PI) / 2;
        const cosA = Math.cos(a);
        const sinA = Math.sin(a);
        ctx.beginPath();
        ctx.moveTo(tx + cosA * (ringR - 4), ty + sinA * (ringR - 4));
        ctx.lineTo(tx + cosA * (ringR + 4), ty + sinA * (ringR + 4));
        ctx.stroke();
      }
    } else {
      // Phase 2: Impact (150..350ms) — golden flash on block + diagonal thread-cut slash + fading beam
      const decayMs = ATROPOS_VFX_DURATION_MS - ATROPOS_TELEGRAPH_DURATION_MS;
      const p = Math.max(0, Math.min(1, (elapsed - ATROPOS_TELEGRAPH_DURATION_MS) / decayMs));
      const inv = 1 - p;

      // Fading celestial beam trail
      ctx.globalAlpha = inv * 0.45;
      ctx.strokeStyle = '#F5C542';
      ctx.lineWidth = 4.5 * inv + 1;
      ctx.beginPath();
      ctx.moveTo(tx, 0);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      // Crisp golden flash directly over the struck block
      ctx.globalAlpha = inv * 0.85;
      ctx.fillStyle = '#FFE999';
      ctx.fillRect(
        tx - atropos.targetW * 0.54,
        ty - atropos.targetH * 0.56,
        atropos.targetW * 1.08,
        atropos.targetH * 1.12
      );

      // Diagonal divine "Fate Cut" slash expanding cleanly through the block
      const slashHalf = 18 + p * 18;
      ctx.globalAlpha = inv * 0.95;
      ctx.strokeStyle = '#FFFDF0';
      ctx.lineWidth = 2.6 * inv + 0.8;
      ctx.beginPath();
      ctx.moveTo(tx - slashHalf, ty - slashHalf * 0.6);
      ctx.lineTo(tx + slashHalf, ty + slashHalf * 0.6);
      ctx.stroke();

      ctx.globalAlpha = inv * 0.55;
      ctx.strokeStyle = '#7DE8FF';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(tx, ty, 14 + p * 22, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Static pre-allocated spark pool (max 10 geometric sparks drawn directly with fillRect / lineTo!)
  if (hasSparks) {
    const slots = atropos.particlePool.slots;
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s.active) continue;
      const alpha = Math.max(0, s.lifeMs / s.maxLifeMs);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.isGold ? '#F5C542' : '#7DE8FF';
      const half = s.size * 0.5;
      ctx.fillRect(s.x - half, s.y - half, s.size, s.size);

      // Short geometric speed streak
      ctx.strokeStyle = s.isGold ? '#FFF5C2' : '#C8F4FF';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.022, s.y - s.vy * 0.022);
      ctx.stroke();
    }
  }

  ctx.restore();
}
