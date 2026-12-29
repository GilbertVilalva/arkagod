import {
  AETHEL_BOSSES_CONFIG,
  applyKaelorMagneticRail,
  applySorynBrickHardening,
  applyVaelenOrbitalWindow,
  assignCrownClockBrickPhases,
  checkSorynPrismPass,
  computeAethelLayoutZones,
  computeAethelPowerCadence,
  computeBallEclipseVisibility,
  createInitialAethelSubBossState,
  createInitialCrownClockRuntime,
  createKaelorMagneticRailRuntime,
  createNyraVisibilityEclipseRuntime,
  createSorynStagedRefractionRuntime,
  createVaelenOrbitalWindowRuntime,
  evaluateAethelOrbitEcho,
  evaluateCrownClockBrickHit,
  getAethelOrbParams,
  getAethelSubBossTotalHp,
  getSolisPaddleParams,
  SOLIS_LOADOUT_PRESETS,
  stepNyraVisibilityEclipse,
  stepSorynStagedRefraction,
  validateAethelLayoutZones,
} from './aethelBosses';
import { SoundDirector, SoundDirectorCore } from './audio';
import { BALL_SPEED_CONFIG, getPantheonBossBallSpeed, getPantheonPhaseBallSpeed } from './ballSpeed';
import { computeDestinyProximityState } from './destinyProximity';
import {
  canPaddleExpand,
  computeEffectivePaddleGeometry,
  FIXED_PADDLE_HEIGHT,
  getBallSkin,
  getOrbScaledStats,
  getPaddleScaledStats,
  getPaddleSkin,
  isBossPaddle,
  isOrbUnlocked,
  isPaddleUnlocked,
} from './loadout';
import {
  getMostAdvancedPlayableStageId,
  getMostAdvancedUnlockedPantheonIndex,
} from './mapProgression';
import { DROP_UPGRADES, getLaserUpgradeParams, LASER_BALANCE_CONFIG } from './powers';
import { resolveProjectileHazardInteractions } from './projectileHazards';
import { StageClearSequence } from './stageClearSequence';
import type { Brick, SaveData } from './types';
import { AETHEL_WORLD } from './worlds/aethel';
import { MESOPOTAMIA_WORLD } from './worlds/mesopotamia';
import { WORLDS } from './worlds';
import { ZEUS_WORLD } from './worlds/zeus';

function assert(cond: boolean, message: string): void {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function makeSave(completedStages: string[]): SaveData {
  const stages: SaveData['stages'] = {};
  for (const id of completedStages) {
    stages[id] = { completed: true, stars: 3, bestScore: 6000 };
  }
  return {
    schemaVersion: '3.0.0',
    unlockedByWorld: {},
    stages,
    levels: {},
    pantheonPowerPools: {},
    seenDomainIntros: {},
    drachmas: 99999,
    powerLevels: {} as SaveData['powerLevels'],
    paddleLevels: { classic: 0, thunder: 0, marduk: 0, solis: 0, fiery: 0, frost: 0, gold: 0 },
    orbLevels: { steel: 0, storm: 0, marduk: 0, aethel: 0, fiery: 0, frost: 0, solar: 0 },
    selectedPaddle: 'classic',
    selectedBall: 'steel',
    highScores: [],
    abyssBestWaveByTier: {},
    settings: {
      soundEnabled: true,
      musicEnabled: true,
      hapticsEnabled: true,
      controlMode: 'direct',
      unlockAllLevels: false,
    },
  };
}

function makeBrick(id: number, col: number, row: number): Brick {
  return {
    id,
    col,
    row,
    x: 20 + col * 36,
    y: 250 + row * 24,
    width: 34,
    height: 22,
    kind: 'marble',
    hp: 2,
    maxHp: 2,
    color: '#F5B942',
    accent: '#FFF5CC',
    points: 100,
    hitFlash: 0,
  };
}

export function runAethelBossesTests(): { passed: number; summary: string[] } {
  const summary: string[] = [];

  // 1) Aethel Pantheon structure: 105 stages, 4 sub-bosses, NO sub-boss in Block 5 (N-1), Archon Solis HP >= 2x max sub-boss
  {
    assert(AETHEL_WORLD.id === 'aethel', 'World id must be aethel');
    assert(AETHEL_WORLD.playable === true, 'Aethel must be playable');
    assert(AETHEL_WORLD.levels.length === 105, `Expected 105 stages in Aethel, got ${AETHEL_WORLD.levels.length}`);

    const subBossStages = AETHEL_WORLD.levels.filter((l) => l.encounterKind === 'sub_boss');
    assert(
      subBossStages.map((s) => s.stageId).join(',') ===
        'aet_sub_vaelen,aet_sub_soryn,aet_sub_kaelor,aet_sub_nyra',
      'Aethel must have exactly 4 sub-bosses (Vaelen, Soryn, Kaelor, Nyra) and NO sub-boss in Block 5 (N-1)'
    );
    const block5Stages = AETHEL_WORLD.levels.filter((l) => l.blockIndex === 5);
    assert(
      block5Stages.every((l) => l.encounterKind !== 'sub_boss') &&
        block5Stages.filter((l) => l.encounterKind === 'phase').length === 20,
      'Block 5 (N-1 before Archon Solis) must contain 20 regular phases + final_boss and NO sub-boss'
    );

    const maxSubHp = Math.max(
      getAethelSubBossTotalHp('vaelen'),
      getAethelSubBossTotalHp('soryn'),
      getAethelSubBossTotalHp('kaelor'),
      getAethelSubBossTotalHp('nyra')
    );
    const finalBossStage = AETHEL_WORLD.levels.find((l) => l.encounterKind === 'final_boss');
    assert(Boolean(finalBossStage?.boss), 'Final boss Archon Solis stage must exist');
    assert(
      finalBossStage!.boss!.kind === 'archon_solis' && finalBossStage!.boss!.hp >= maxSubHp * 2,
      `Archon Solis HP (${finalBossStage!.boss!.hp}) must be >= 2x max sub-boss HP (${maxSubHp * 2})`
    );
    assert(
      AETHEL_BOSSES_CONFIG.finalBoss.crownClock.usesMesopotamiaReorganization === false &&
        AETHEL_BOSSES_CONFIG.finalBoss.crownClock.paddleControlInversionAllowed === false,
      'Archon Solis MUST NOT use Mesopotamia arena reorganization or Marduk paddle inversion'
    );

    const proxEarly = computeDestinyProximityState('aethel', 'phase', 10, 100);
    const proxLate = computeDestinyProximityState('aethel', 'phase', 98, 100);
    assert(
      proxEarly.visible && proxLate.visible && proxLate.progress > proxEarly.progress,
      'Aethel proximity resonance indicator must scale up smoothly toward Archon Solis'
    );

    summary.push('1. Estrutura Aethel (105 fases, 4 subchefes, N-1 sem subchefe, Archon Solis HP 40 >= 2x): OK');
  }

  // 2) Strict Layout Zones & Pure hpRatio Cadence (1.0 -> 0.05) + minCooldownMs + maxConcurrentPowers === 1
  {
    const zones = computeAethelLayoutZones(800);
    assert(
      zones.bossTop === 0 &&
        zones.bossBottom === 192 &&
        zones.gapTop === 192 &&
        zones.gapBottom === 240 &&
        zones.blocksTop === 240 &&
        zones.blocksBottom === 512 &&
        zones.paddleTop === 672 &&
        zones.paddleBottom === 736,
      'Aethel layout zones must strictly match 0%-24%, 24%-30%, 30%-64%, 84%-92%'
    );
    assert(validateAethelLayoutZones(zones, 176, 246).valid, 'Valid layout must pass zone validation');
    assert(!validateAethelLayoutZones(zones, 210, 246).valid, 'Boss invading gapZone must fail validation');

    const vState = createInitialAethelSubBossState('vaelen', 450, 800);
    assert(vState.aethelKind === 'vaelen' && vState.segments.length === 3, 'Initial Vaelen sub-boss state must be valid');

    const ratios = [1.0, 0.75, 0.5, 0.25, 0.05];
    for (const entityType of ['sub_boss', 'archon_solis'] as const) {
      const profiles = ratios.map((r) => computeAethelPowerCadence(r, entityType));
      for (let i = 1; i < profiles.length; i++) {
        assert(profiles[i].cooldownMs <= profiles[i - 1].cooldownMs, `${entityType} cooldown must decrease with hpRatio`);
        assert(profiles[i].triggerChance >= profiles[i - 1].triggerChance, `${entityType} triggerChance must increase with hpRatio`);
      }
      for (const p of profiles) {
        assert(p.cooldownMs >= p.minCooldownMs && p.maxConcurrentPowers === 1, `${entityType} guardrails respected`);
      }
    }
    summary.push('2. Zonas rígidas (0–24%, 24–30%, 30–64%, 84–92%) e cadência pura por hpRatio (1.0→0.05): OK');
  }

  // 3) All 5 Brand-New Original Aethel Mechanics (100% Distinct from Mesopotamia!)
  {
    // 3a) Vaelen — Janela de Órbita (Lateral warp preserving vertical velocity, ZERO wall narrowing!)
    assert(AETHEL_BOSSES_CONFIG.subBosses.vaelen.orbitalWindow.usesWallNarrowing === false, 'Vaelen must NOT narrow walls');
    const win = createVaelenOrbitalWindowRuntime(800);
    const warpBall = { id: 10, x: 6, y: win.y, vx: -300, vy: -320, radius: 10 };
    const wRes = applyVaelenOrbitalWindow(warpBall, win, 450);
    assert(
      wRes.warped && warpBall.x > 400 && warpBall.vy === -320 && warpBall.vx === -300,
      'Vaelen Janela de Órbita must warp ball to opposite side preserving exact vy & vx'
    );
    // Cooldown prevents immediate double-warp
    warpBall.x = 6;
    assert(!applyVaelenOrbitalWindow(warpBall, win, 450).warped, 'Vaelen warp must enforce reentryCooldownSec');

    // 3b) Soryn — Endurecimento Prismático (ONLY activates when ball touches a prism — ZERO auto-fire!)
    assert(
      AETHEL_BOSSES_CONFIG.subBosses.soryn.stagedRefraction.preventsBallLoop === true &&
        AETHEL_BOSSES_CONFIG.subBosses.soryn.stagedRefraction.autoFireEnabled === false,
      'Soryn must prevent ball loops and NEVER auto-fire without ball contact'
    );
    const sr = createSorynStagedRefractionRuntime(450, 800);
    const b1 = makeBrick(1, 2, 1);
    const b2 = makeBrick(2, 3, 1);
    const bossTarget = { x: 225, y: 110, hp: 14, maxHp: 16 };

    // Stepping for 5 seconds with NO ball contact MUST fire ZERO lasers!
    for (let step = 0; step < 10; step++) {
      const noTouchHits = stepSorynStagedRefraction(sr, 0.5, [b1, b2], bossTarget);
      assert(
        noTouchHits.length === 0 && sr.pendingPulses.length === 0,
        'Soryn laser MUST NOT activate automatically when ball has not touched any prism'
      );
    }

    // Ball touching prism 0 activates hardening laser onto a brick (+1 hit)
    const touchedBrick = checkSorynPrismPass(
      { x: sr.prisms[0].x, y: sr.prisms[0].y, radius: 10 },
      sr,
      [b1, b2],
      null,
      { forceTargetKind: 'brick', rng: () => 0 }
    );
    assert(touchedBrick && sr.pendingPulses.length === 1 && sr.pendingPulses[0].targetKind === 'brick', 'Ball touching Soryn prism must lock hardening laser onto brick');
    const earlyHits = stepSorynStagedRefraction(sr, 0.2, [b1, b2], null);
    assert(earlyHits.length === 0, 'Soryn hardening laser must remain in telegraph before pulseDelaySec');
    const brickHits = stepSorynStagedRefraction(sr, 0.4, [b1, b2], null);
    const firstBrickHit = brickHits[0];
    assert(
      brickHits.length === 1 &&
        firstBrickHit.targetKind === 'brick' &&
        firstBrickHit.bonusHits === 1,
      'Soryn laser must deliver +1 hardening hit to target brick'
    );
    const hpBefore = firstBrickHit.targetKind === 'brick' ? firstBrickHit.brick.hp : 0;
    assert(
      firstBrickHit.targetKind === 'brick' &&
        applySorynBrickHardening(firstBrickHit.brick, firstBrickHit.bonusHits) &&
        firstBrickHit.brick.hp === hpBefore + 1 &&
        firstBrickHit.brick.maxHp === hpBefore + 1 &&
        firstBrickHit.brick.hardenedCount === 1,
      'Hardening brick must add +1 hit required to destroy it'
    );

    // Ball touching prism 1 activates hardening laser onto Sub-Boss / Final Boss (+1 HP block!)
    const touchedBoss = checkSorynPrismPass(
      { x: sr.prisms[1].x, y: sr.prisms[1].y, radius: 10 },
      sr,
      [b1, b2],
      bossTarget,
      { forceTargetKind: 'boss' }
    );
    assert(touchedBoss && sr.pendingPulses[0].targetKind === 'boss', 'Ball touching prism must lock hardening laser onto Sub-Boss/Boss');
    const bossHits = stepSorynStagedRefraction(sr, 0.6, [b1, b2], bossTarget);
    assert(bossHits.length === 1 && bossHits[0].targetKind === 'boss' && bossHits[0].bonusHp === 1, 'Soryn laser hitting Sub-Boss/Boss must add +1 HP block');

    // Player projectile touching Soryn prism via unified pipeline ALSO activates prism hardening laser!
    const srProj = createSorynStagedRefractionRuntime(450, 800);
    const p0 = srProj.prisms[0];
    const prismBolt = {
      id: 91,
      x: p0.x,
      y: p0.y - 4,
      vx: 0,
      vy: -680,
      radius: 5,
      speed: 680,
      bouncesRemaining: 2,
      waterDamped: false,
      reflected: false,
    };
    const prismProjRes = resolveProjectileHazardInteractions(
      prismBolt,
      p0.x,
      p0.y + 18,
      { stagedRefraction: { runtime: srProj, bricks: [b1, b2], bossTarget } },
      4.0
    );
    assert(
      prismProjRes.events.some((e) => e.type === 'soryn_prism') && srProj.pendingPulses.length === 1,
      'Player projectile crossing Soryn prism must also activate hardening laser'
    );

    // 3c) Kaelor — Trilho Magnético (Short-window gentle magnetic nodes on ball & projectiles, ZERO paddle inversion!)
    assert(AETHEL_BOSSES_CONFIG.subBosses.kaelor.magneticRail.paddleControlInversionAllowed === false, 'Kaelor must NEVER invert paddle');
    const rail = createKaelorMagneticRailRuntime(450, 800, 0);
    const magBall = { x: 80, y: rail.nodes[0].y + 20, vx: 120, vy: -420, speed: Math.hypot(120, -420) };
    const origVx = magBall.vx;
    assert(applyKaelorMagneticRail(magBall, rail, 0.08) && magBall.vx < origVx, 'Kaelor magnetic node must gently attract ball toward left rail');
    assert(Math.abs(Math.hypot(magBall.vx, magBall.vy) - magBall.speed) < 1.0, 'Kaelor magnetic pull preserves base speed');
    // Unified projectile pipeline covers Vaelen window & Kaelor magnetic rail!
    const proj = { id: 55, x: 444, y: win.y, vx: 260, vy: -600, radius: 5, speed: Math.hypot(260, -600), bouncesRemaining: 2, waterDamped: false, reflected: false };
    const pRes = resolveProjectileHazardInteractions(proj, 430, win.y + 8, { orbitalWindow: { win, arenaWidth: 450 } }, 3.0);
    assert(pRes.teleported && proj.x < 30 && proj.vy === -600, 'Player projectiles must warp through Vaelen Janela de Órbita preserving vy');
    const magProj = { id: 56, x: 80, y: rail.nodes[0].y + 18, vx: 60, vy: -600, radius: 5, speed: Math.hypot(60, -600), bouncesRemaining: 2, waterDamped: false, reflected: false };
    resolveProjectileHazardInteractions(magProj, 78, rail.nodes[0].y + 24, { magneticRail: { rail, subDt: 0.08 } }, 3.0);
    assert(magProj.vx < 60, 'Player projectiles must curve gently toward Kaelor Trilho Magnético node');

    // 3d) Nyra — Zonas de Eclipse (Multi-point well-defined eclipse zones making ball INVISIBLE when passing through!)
    assert(AETHEL_BOSSES_CONFIG.subBosses.nyra.visibilityEclipse.usesTidalDrag === false, 'Nyra must NOT use tidal drag');
    assert(AETHEL_BOSSES_CONFIG.subBosses.nyra.visibilityEclipse.hidesBallCompletely === true, 'Nyra eclipse must cloak ball completely');
    const vis = createNyraVisibilityEclipseRuntime(450, 800, 1, () => 0.4);
    assert(vis.zones.length === 3, `Expected 3 distinct eclipse zones across map, got ${vis.zones.length}`);
    for (const z of vis.zones) {
      assert(z.y <= 800 * 0.76 && z.y >= 800 * 0.3, `Eclipse zone y (${z.y}) must stay clear of boss & paddle`);
    }
    vis.eclipseIntensity = 1.0;
    for (const z of vis.zones) z.openFactor = 1.0;
    const z0 = vis.zones[0];
    const ballInside = { id: 77, x: z0.x, y: z0.y, stuckToPaddle: false };
    const ballOutside = { id: 78, x: 10, y: 780, stuckToPaddle: false };
    const ballOnPaddle = { id: 79, x: z0.x, y: z0.y, stuckToPaddle: true };
    assert(computeBallEclipseVisibility(ballInside, vis) === 0, 'Ball inside active Eclipse Zone MUST be 100% invisible (alpha === 0)');
    assert(computeBallEclipseVisibility(ballOutside, vis) === 1, 'Ball outside Eclipse Zones must stay 100% visible');
    assert(computeBallEclipseVisibility(ballOnPaddle, vis) === 1, 'Pre-launch ball resting on paddle must stay visible');
    const crossed = stepNyraVisibilityEclipse(vis, 0.05, [ballInside]);
    assert(crossed && z0.rimRipple > 0.5, 'Ball entering Eclipse Zone must trigger lunar rim ripple');

    // 3e) Archon Solis — Relógio de Coroa (Alternating Solar vs Umbra bricks, ZERO Mesopotamia arena reorganization!)
    const clock = createInitialCrownClockRuntime();
    clock.fsmState = 'active';
    const assigned = assignCrownClockBrickPhases(clock, [b1, b2], 'solar');
    assert(assigned.solarCount === 1 && assigned.umbraCount === 1, 'Crown Clock must alternate bricks between Solar & Umbra');
    const umbraBrick = clock.brickStates[b1.id] === 'umbra' ? b1 : b2;
    const solarBrick = umbraBrick.id === b1.id ? b2 : b1;
    const solarHit = evaluateCrownClockBrickHit(solarBrick, 1, clock);
    assert(solarHit.phase === 'solar' && solarHit.effectiveDamage === 1 && solarHit.solarBonusSpark, 'Solar brick takes normal damage + bonus spark');
    const umbraFirst = evaluateCrownClockBrickHit(umbraBrick, 1, clock);
    assert(umbraFirst.phase === 'umbra' && umbraFirst.umbraAbsorbed && umbraFirst.effectiveDamage === 0, 'Umbra brick absorbs 1st normal hit');
    const umbraSecond = evaluateCrownClockBrickHit(umbraBrick, 1, clock);
    assert(!umbraSecond.umbraAbsorbed && umbraSecond.effectiveDamage === 1, 'Umbra brick takes damage on 2nd hit once veil is cracked');

    summary.push('3. 5 mecânicas inéditas de Aethel (Vaelen/Soryn/Kaelor/Nyra/Archon Solis) + pipeline unificado: OK');
  }

  // 4) Global Laser (`Tiros`) Rebalance + Boss 0.60x Containment + Percentage Upgrade (`+X%`)
  {
    assert(LASER_BALANCE_CONFIG.baseDurationSec === 4.0, 'Global Tiros base duration must be 4.0s');
    assert(LASER_BALANCE_CONFIG.bossEncounterMultiplier === 0.6, 'Boss/sub-boss Tiros multiplier must be 0.60x');

    const phase0 = getLaserUpgradeParams(0, 'phase');
    const phase5 = getLaserUpgradeParams(5, 'phase');
    const sub0 = getLaserUpgradeParams(0, 'sub_boss');
    const sub5 = getLaserUpgradeParams(5, 'sub_boss');
    const boss0 = getLaserUpgradeParams(0, 'final_boss');
    const boss5 = getLaserUpgradeParams(5, 'final_boss');

    assert(phase0.duration === 4.0 && phase0.bonusPercent === 0, `Expected Lv.0 phase Tiros = 4.0s, got ${phase0.duration}`);
    assert(phase5.bonusPercent === 60 && phase5.duration === 6.4, `Expected Lv.5 phase Tiros (+60%) = 6.4s, got ${phase5.duration}`);
    assert(sub0.duration === 2.4 && boss0.duration === 2.4, `Expected Lv.0 boss/sub-boss Tiros (0.60x) = 2.4s, got ${sub0.duration}`);
    assert(sub5.duration === 3.84 && boss5.duration === 3.84, `Expected Lv.5 boss/sub-boss Tiros (+60% over 2.4s) = 3.84s, got ${sub5.duration}`);

    const laserDef = DROP_UPGRADES.find((u) => u.id === 'upg_laser')!;
    assert(
      laserDef.levels.every((l) => l.summary.includes('%') && !l.summary.includes('Dura ')),
      'Shop/Modal Tiros upgrade summaries must show percentage (+X%), NEVER fixed seconds (+Xs)'
    );
    summary.push('4. Rebalanceamento global Tiros (4.0s base, 0.60x chefe/subchefe, upgrade em % +10%..+60% na Loja): OK');
  }

  // 5) Solis Paddle (Fixed Height, Zero Passive Expansion, Classical Silhouette) & Aethel Core Orb (Eco de Órbita)
  {
    assert(isBossPaddle('solis') && !canPaddleExpand('solis'), 'Solis boss paddle must have zero passive expansion');
    assert(getPaddleScaledStats('solis', 5).extraWidth === 0, 'Solis paddle Lv.5 extraWidth must be 0');
    assert(getPaddleSkin('solis').assetId === 'solis_paddle_theme', 'Solis paddle must use solis_paddle_theme');
    assert(SOLIS_LOADOUT_PRESETS.solis_paddle_theme.silhouette === 'classical_v_notch', 'Solis paddle must share classical V-notch silhouette');
    const solisGeom = computeEffectivePaddleGeometry(94, 'solis', true, 42, false, 0);
    assert(
      solisGeom.height === FIXED_PADDLE_HEIGHT && solisGeom.scaleY === 1 && solisGeom.width === 136,
      'Solis paddle keeps fixed height/scaleY=1 while allowing temporary Barra Maior horizontal drop'
    );
    assert(getSolisPaddleParams(5).convergencePull > getSolisPaddleParams(0).convergencePull, 'Solis convergence scales 0..5');

    const lockedSave = makeSave(['mes_boss_final']);
    assert(!isPaddleUnlocked(lockedSave, 'solis') && !isOrbUnlocked(lockedSave, 'aethel'), 'Solis & Aethel loadout locked before aet_boss_final');
    const unlockedSave = makeSave(['aet_boss_final']);
    assert(isPaddleUnlocked(unlockedSave, 'solis') && isOrbUnlocked(unlockedSave, 'aethel'), 'Solis & Aethel loadout unlocked after aet_boss_final');

    const orb0 = getAethelOrbParams(0);
    const orb5 = getAethelOrbParams(5);
    assert(
      orb5.orbitEchoChance > orb0.orbitEchoChance &&
        orb5.cooldownMs < orb0.cooldownMs &&
        orb0.duplicatesMardukBottomSave === false &&
        getBallSkin('aethel').assetId === 'aethel_orb_theme' &&
        getOrbScaledStats('aethel', 5).nextUpgradeCost === null,
      'Núcleo de Aethel must scale 0..5 cleanly and NEVER duplicate Marduk bottom-line save'
    );

    const cds: Record<number, number> = {};
    const echoArmored = evaluateAethelOrbitEcho(
      { id: 1 },
      { kind: 'bronze', maxHp: 3 },
      { selectedBall: 'aethel', orbLevel: 5, nowMs: 5000, cooldownByBallMs: cds, rng: () => 0.01 }
    );
    assert(echoArmored.triggered && echoArmored.bonusDamage === 2, 'Eco de Órbita must deal +2 bonus damage on armored bricks');
    summary.push('5. Paddle de Solis (silhueta clássica, altura fixa) & Núcleo de Aethel (Eco de Órbita): OK');
  }

  // 6) STAGE_ENDING delays & SoundDirector Aethel cues
  {
    const seq = new StageClearSequence();
    assert(seq.trigger('final_boss', { x: 225, y: 110, name: 'ARCHON SOLIS', accentColor: '#F5B942', bossKind: 'archon_solis' }), 'StageClearSequence must trigger for Archon Solis');
    assert(seq.blocksLifeLoss() && seq.blocksPowerScheduler() && seq.blocksCombatInput(), 'STAGE_ENDING must lock out life-loss, power scheduling & combat input');
    const audioCore = new SoundDirectorCore();
    const eclipseCue = audioCore.acquireCue('aethel_eclipse_alignment', 1000);
    const echoCue = audioCore.acquireCue('aethel_orbit_echo', 1600);
    const powerCue = audioCore.acquireCue('aethel_subboss_power', 2200);
    assert(eclipseCue.allowed && Boolean(eclipseCue.ducking) && echoCue.allowed && powerCue.allowed, 'Aethel audio cues must be registered');
    assert(typeof SoundDirector.onAethelEclipseAlignment === 'function', 'SoundDirector must expose Aethel hooks');
    summary.push('6. STAGE_ENDING com delay + cues SoundDirector Aethel: OK');
  }

  // 7) Per-Pantheon Ball Speed Progression (resets per Pantheon; all Sub-Bosses & Final Bosses = Initial Speed!)
  {
    const initSpeed = BALL_SPEED_CONFIG.initialSpeedPxPerSec;
    assert(initSpeed === 325 && getPantheonBossBallSpeed() === initSpeed, 'Initial & boss ball speed must be 325 px/s');
    assert(
      getPantheonPhaseBallSpeed(1) === initSpeed &&
        getPantheonPhaseBallSpeed(10) > getPantheonPhaseBallSpeed(1) &&
        getPantheonPhaseBallSpeed(50) > getPantheonPhaseBallSpeed(10) &&
        getPantheonPhaseBallSpeed(100) === BALL_SPEED_CONFIG.phase100SpeedPxPerSec,
      'Ball speed must smoothly increment from Phase 1 to Phase 100 inside each Pantheon'
    );

    for (const world of [ZEUS_WORLD, MESOPOTAMIA_WORLD, AETHEL_WORLD]) {
      const p1 = world.levels.find((l) => l.encounterKind === 'phase' && l.phaseNumber === 1)!;
      const p50 = world.levels.find((l) => l.encounterKind === 'phase' && l.phaseNumber === 50)!;
      const p100 = world.levels.find((l) => l.encounterKind === 'phase' && l.phaseNumber === 100)!;
      assert(
        p1.ballSpeed === initSpeed,
        `${world.id} Phase 1 must start at exact initial speed ${initSpeed} (got ${p1.ballSpeed}) — zero cross-pantheon carryover!`
      );
      assert(
        p50.ballSpeed > p1.ballSpeed && p100.ballSpeed > p50.ballSpeed,
        `${world.id} ball speed must scale up across phases (${p1.ballSpeed} -> ${p50.ballSpeed} -> ${p100.ballSpeed})`
      );
      const bossStages = world.levels.filter(
        (l) => l.encounterKind === 'sub_boss' || l.encounterKind === 'final_boss'
      );
      for (const b of bossStages) {
        assert(
          b.ballSpeed === initSpeed,
          `${world.id} ${b.stageId} (${b.encounterKind}) must use exact initial ball speed ${initSpeed}, got ${b.ballSpeed}`
        );
      }
    }
    summary.push('7. Velocidade da bola por panteão (325→435 px/s, reinicia em cada panteão; subchefes e chefes = 325 px/s): OK');
  }

  // 8) Smart Initial Pantheon & Frontier Stage Routing (GodBreaker)
  {
    const freshSave = makeSave([]);
    assert(
      getMostAdvancedUnlockedPantheonIndex(freshSave, WORLDS) === 0,
      'Fresh save must boot on Pantheon I (Greece, index 0)'
    );
    assert(
      getMostAdvancedPlayableStageId(freshSave, ZEUS_WORLD) === 'gre_b1_01',
      'Fresh save must direct Greece Battle/Pantheon click to gre_b1_01'
    );

    const midGreeceSave = makeSave(['gre_b1_01', 'gre_b1_02', 'gre_b1_03']);
    assert(
      getMostAdvancedPlayableStageId(midGreeceSave, ZEUS_WORLD) === 'gre_b1_04',
      'Clicking Battle/Pantheon must target next most advanced playable stage (gre_b1_04)'
    );

    const postZeusSave = makeSave(['gre_boss_final']);
    assert(
      getMostAdvancedUnlockedPantheonIndex(postZeusSave, WORLDS) === 1,
      'Defeating Zeus must boot on Pantheon II (Mesopotamia, index 1)'
    );

    const postMardukSave = makeSave(['gre_boss_final', 'mes_boss_final']);
    assert(
      getMostAdvancedUnlockedPantheonIndex(postMardukSave, WORLDS) === 2,
      'Defeating Marduk must boot on Pantheon III (Aethel, index 2)'
    );
    summary.push('8. Carregamento no panteão mais avançado e redirecionamento para próxima fase disponível: OK');
  }

  return { passed: summary.length, summary };
}
