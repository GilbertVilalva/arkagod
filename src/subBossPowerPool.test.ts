import {
  ATHENA_REF_ASSETS,
  ATHENA_SHIELD_REF_ASSET,
  calculateShieldReflection,
  CLASSIC_PADDLE_REF_ASSET,
  createAthenaShieldRuntime,
  getAthenaTotalHp,
  createInitialAthenaState,
  solveAthenaShieldSolidCollision,
  validateAthenaLayoutZones,
} from './athenaBoss';
import { SoundDirectorCore } from './audio';
import { buildBossHpSquaresMarkup, computeBossHpSquareModel } from './bossHud';
import {
  computeHadesLayoutZones,
  createInitialHadesState,
  getHadesTotalHp,
  HADES_SUB_BOSS_CONFIG,
  spawnRandomRiftPair,
  validateHadesLayoutZones,
} from './hadesBoss';
import {
  computeConcaveArcGeometry,
  createInitialIrisState,
  getIrisTotalHp,
} from './irisBoss';
import {
  applyHitReductionToPersistentTide,
  applySubsequentTideStep,
  computeCoupledPaddleY,
  computePoseidonLayoutZones,
  createInitialPersistentPoolTideState,
  createInitialPoseidonState,
  getPoseidonTotalHp,
  POSEIDON_SUB_BOSS_CONFIG,
  preserveTideOnLifeLost,
  reducePoseidonWaterByHit,
  stepPersistentPoolTide,
  stepPoseidonBossWater,
  validatePoseidonLayoutZones,
} from './poseidonBoss';
import { resolveProjectileHazardInteractions } from './projectileHazards';
import {
  computePowerCadence,
  computeTightenedIdleTimer,
  createInitialSessionPoolState,
  getEffectivePoolTriggerConfig,
  getEligibleSubBossPowersForStage,
  getOccasionalTriggerConfig,
  recordSubBossPowerTriggered,
  selectNextSubBossPower,
  syncPantheonPowerPoolsFromStages,
  unlockSubBossPowerForStage,
} from './subBossPowerPool';
import type { GodThemeId, PantheonPowerPoolState, SubBossPowerId } from './types';
import { ZEUS_WORLD } from './worlds/zeus';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

export function runSubBossPowerPoolTests(): { passed: number; summary: string[] } {
  const summary: string[] = [];

  // 1) Cumulative unlock per defeated Sub-Boss within Greece + Pantheon isolation
  let pools: Partial<Record<GodThemeId, PantheonPowerPoolState>> =
    syncPantheonPowerPoolsFromStages(undefined, {});
  assert(pools.greece!.unlockedPowerIds.length === 0, 'Fresh Greece pool should be empty');

  pools = unlockSubBossPowerForStage(pools, 'greece', 'gre_sub_iris');
  assert(
    pools.greece!.unlockedPowerIds.length === 1 &&
      pools.greece!.unlockedPowerIds[0] === 'iris_refraction_wall',
    'Defeating Subchefe 1 should unlock iris_refraction_wall'
  );
  assert(
    pools.mesopotamia!.unlockedPowerIds.length === 0,
    'Switching to Mesopotamia must keep its own fresh empty pool'
  );

  // Unlock all 5 Greece Sub-Bosses cumulatively (Íris, Hades, Poseidon -> poseidon_tidal_surge, Atena, Apolo)
  pools = unlockSubBossPowerForStage(pools, 'greece', 'gre_sub_hades');
  assert(
    pools.greece!.unlockedPowerIds.includes('hades_styx_crossing'),
    'Defeating Subchefe II Hades should register hades_styx_crossing in Greece pool'
  );
  pools = unlockSubBossPowerForStage(pools, 'greece', 'gre_sub_poseidon');
  assert(
    pools.greece!.unlockedPowerIds.includes('poseidon_tidal_surge'),
    'Defeating Subchefe III Poseidon should register poseidon_tidal_surge (Surto da Maré) in Greece pool'
  );
  pools = unlockSubBossPowerForStage(pools, 'greece', 'gre_sub_athena');
  assert(
    pools.greece!.unlockedPowerIds.includes('athena_shield'),
    'Defeating Subchefe IV Athena should register athena_shield (Escudo de Atena) in Greece pool'
  );
  assert(
    pools.greece!.unlockedPowerIds.length === 4,
    'All 4 Greece sub-boss powers (Íris, Hades, Poseidon, Atena) should accumulate — Block 5 has no preceding sub-boss'
  );
  summary.push('1. Acúmulo dos 4 subchefes + ausência de subchefe no Bloco 5 (N-1) + reinício por panteão: OK');

  // 2) Eligibility across Blocks 1..5, Final Boss HP >= 2x sub-boss sum, secrecy & lower power frequency
  const b1Eligible = getEligibleSubBossPowersForStage(pools.greece, 1, 'phase');
  const b2Eligible = getEligibleSubBossPowersForStage(pools.greece, 2, 'phase');
  const b5Eligible = getEligibleSubBossPowersForStage(pools.greece, 5, 'phase');
  const subBossEligible = getEligibleSubBossPowersForStage(pools.greece, 3, 'sub_boss');
  const finalLevelEligible = getEligibleSubBossPowersForStage(pools.greece, 5, 'final_boss');

  assert(b1Eligible.length === 0, 'Block 1 has 0 prior sub-bosses');
  assert(b2Eligible.length === 1, 'Block 2 inherits Subchefe 1 power');
  assert(b5Eligible.length === 4, 'Block 5 phases inherit Subchefes 1..4 powers');
  assert(subBossEligible.length === 0, 'Sub-boss fights use their own dedicated mechanic');
  assert(
    finalLevelEligible.length === 4,
    'Zeus Final Battle must include ALL 4 pantheon sub-boss powers (Escudo, Fendas, Arco, Água)'
  );

  // Verify Block 5 has NO sub-boss, Casual Sub-Boss HP in [12..18], Final Boss ZEUS >= 2x max sub-boss HP (36 hits)!
  const block5 = ZEUS_WORLD.blocks.find((b) => b.blockIndex === 5);
  assert(Boolean(block5 && !block5.subBoss), 'Block 5 (immediately before Final Boss) must NOT have a sub-boss');
  const subBossHps = ZEUS_WORLD.blocks.map((b) => b.subBoss?.hp).filter((v): v is number => typeof v === 'number');
  for (const hp of subBossHps) {
    assert(hp >= 12 && hp <= 18, `Casual sub-boss HP (${hp}) must sit in [12..18] hits`);
  }
  const maxSubBossHp = Math.max(...subBossHps);
  const finalStage = ZEUS_WORLD.levels.find((l) => l.stageId === ZEUS_WORLD.finalBossId);
  assert(finalStage?.boss !== undefined, 'Final Boss stage must exist');
  assert(
    finalStage!.boss!.hp >= maxSubBossHp * 2 && finalStage!.boss!.hp <= 36,
    `Final Boss HP (${finalStage!.boss!.hp}) must be >= 2x max sub-boss HP (${maxSubBossHp * 2}) and casual (<=36)`
  );
  assert(
    finalStage!.boss!.name === 'ZEUS' && finalStage!.boss!.subtitle === 'DEUS DO TROVÃO',
    'Final Boss of Greece must be explicitly ZEUS — DEUS DO TROVÃO'
  );
  const zeusPoolCfg = getEffectivePoolTriggerConfig('final_boss');
  assert(
    zeusPoolCfg.maxSimultaneousPowers === 1 && zeusPoolCfg.globalCooldownSec >= 7.5,
    `Zeus pool config must enforce maxConcurrent=1 & safe floor cooldown`
  );
  summary.push(
    `2. Balanceamento casual: Subchefes [${subBossHps.join('/')}] hits | ZEUS ${finalStage!.boss!.hp} hits (>= 2x) + maxConcurrent=1: OK`
  );

  // 3) Truly Random Superpower Selection test on Block 5 (4/4 powers, ZERO predictable cycle across 600 draws!)
  const all4Ids: SubBossPowerId[] = b5Eligible.map((p) => p.id);
  let seed = 1337;
  const seededRng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const session = createInitialSessionPoolState();
  const counts: Record<string, number> = {};
  let backToBackCount = 0;
  let prevPick: SubBossPowerId | null = null;
  let now = 10;
  const sequence: SubBossPowerId[] = [];
  for (let draw = 0; draw < 600; draw++) {
    const picked = selectNextSubBossPower(all4Ids, session, now, seededRng);
    assert(picked !== null, 'Selector must always return an eligible power');
    counts[picked!] = (counts[picked!] ?? 0) + 1;
    if (prevPick === picked) backToBackCount++;
    sequence.push(picked!);
    recordSubBossPowerTriggered(session, picked!, now, 0); // cooldown=0 isolates pure RNG distribution
    prevPick = picked!;
    now += 20;
  }
  // Every power appears uniformly (~25% each -> within 18%..32% across 600 draws)
  for (const id of all4Ids) {
    const share = (counts[id] ?? 0) / 600;
    assert(share >= 0.18 && share <= 0.32, `Power ${id} share (${share.toFixed(3)}) skewed outside uniform range`);
  }
  // Minimal back-to-back penalty keeps immediate repeats rare (< 10%)
  assert(backToBackCount / 600 < 0.1, `Back-to-back rate too high: ${(backToBackCount / 600).toFixed(3)}`);
  // Non-predictability check: confirm NOT a forced deterministic 4-cycle permutation
  let nonCycleWindows = 0;
  for (let i = 0; i <= sequence.length - 4; i += 4) {
    const uniqueInWindow = new Set(sequence.slice(i, i + 4)).size;
    if (uniqueInWindow < 4) nonCycleWindows++;
  }
  assert(
    nonCycleWindows > 40,
    `Selection looks like a deterministic 4-cycle permutation (only ${nonCycleWindows}/150 non-permutation windows)`
  );
  summary.push('3. RNG verdadeiramente aleatório (600 sorteios: distribuição uniforme, sem ciclo previsível, <10% back-to-back): OK');

  // 4) Zero difficulty/frequency scaling by phase index
  const cfgPhase21 = getOccasionalTriggerConfig();
  const cfgPhase100 = getOccasionalTriggerConfig();
  assert(cfgPhase21.scaleByPhaseNumber === false, 'scaleByPhaseNumber must be false');
  assert(
    JSON.stringify(cfgPhase21) === JSON.stringify(cfgPhase100),
    'Occasional trigger config must be invariant regardless of phase number'
  );
  summary.push('4. Zero escalonamento por número de fase (frequência/intensidade constantes): OK');

  // 5) Hades layout validator + spawnRandomRiftPair zero-overlap & minDistance test (200 trials)
  const zones = computeHadesLayoutZones(800);
  const layoutOk = validateHadesLayoutZones(
    800,
    { top: 20, bottom: 172 },
    { top: 246, bottom: 371 },
    25
  );
  assert(layoutOk.valid, 'Hades valid layout must pass anti-overlap check');
  const layoutOverlap = validateHadesLayoutZones(
    800,
    { top: 20, bottom: 210 },
    { top: 230, bottom: 350 },
    25
  );
  assert(!layoutOverlap.valid, 'Overlapping Hades layout must fail validator');

  const cfg = HADES_SUB_BOSS_CONFIG.erebusRifts;
  for (let i = 0; i < 200; i++) {
    const pair = spawnRandomRiftPair(450, 800, { rng: seededRng });
    const dist = Math.hypot(pair.riftB.x - pair.riftA.x, pair.riftB.y - pair.riftA.y);
    assert(
      dist >= cfg.minDistanceBetweenRifts,
      `Rift distance ${dist} < min ${cfg.minDistanceBetweenRifts}`
    );
    for (const r of [pair.riftA, pair.riftB]) {
      assert(r.x - r.radius >= 16 && r.x + r.radius <= 450 - 16, 'Rift must stay inside side margins');
      assert(r.y - r.radius > zones.hadesBottom, 'Rift must not overlap hadesZone');
      assert(r.y - r.radius > zones.blocksBottom, 'Rift must not overlap blocksZone');
      assert(r.y + r.radius < zones.paddleTop, 'Rift must not overlap paddleZone');
    }
  }
  summary.push('5. Hades layoutZones + spawnRandomRiftPair (200 sorteios sem sobreposição e distância mínima): OK');

  // 6) Fixed-level Water Power (ZERO continuous rise) + eliminable by valid hits on bricks, sub-boss & boss!
  const pZones = computePoseidonLayoutZones(800);
  const pCfg = POSEIDON_SUB_BOSS_CONFIG.waterLevelConfig;
  const pState = createInitialPoseidonState(450, 800, 20);
  const basePadY = pZones.paddleBottom - 20;
  const minSafePadY = pZones.blocksBottom + pCfg.minClearanceBelowBlocks;
  const pCheck = validatePoseidonLayoutZones(
    800,
    { top: 20, bottom: 172 },
    { top: 246, bottom: 371 },
    25,
    20
  );
  assert(pCheck.valid, `Poseidon layout validation failed: ${pCheck.reason}`);
  assert(pCfg.continuousRise === false && pCfg.constantRiseSpeed === 0, 'Water power must NOT continuously rise');
  assert(pCfg.resetOnLifeLost === false, 'resetOnLifeLost must be false');
  assert(pState.targetWaterY === pState.baseWaterY - pCfg.establishedRisePx, 'Poseidon must establish a fixed water level');

  // Proportional Aegis elevation stays strictly ABOVE water surface and safely BELOW blocksZone
  const highPadY = computeCoupledPaddleY(
    basePadY,
    pState.maxWaterY,
    pState.baseWaterY,
    pState.maxWaterY,
    pState.shieldCouplingRatio,
    minSafePadY
  );
  assert(highPadY >= minSafePadY && highPadY + 20 < pState.maxWaterY, 'Coupled Aegis stays safe & above water');

  // Valid hits on bricks & Poseidon reduce & completely eliminate Poseidon's fixed water level!
  pState.currentWaterY = pState.targetWaterY;
  const preHitTarget = pState.targetWaterY;
  reducePoseidonWaterByHit(pState, 'brick');
  assert(pState.targetWaterY === preHitTarget + pCfg.brickHitReducePx, 'Brick hit must reduce Poseidon water');
  reducePoseidonWaterByHit(pState, 'boss');
  assert(
    pState.targetWaterY === preHitTarget + pCfg.brickHitReducePx + pCfg.bossHitReducePx,
    'Boss hit must reduce Poseidon water'
  );
  for (let i = 0; i < 10; i++) reducePoseidonWaterByHit(pState, 'boss');
  assert(pState.targetWaterY === pState.baseWaterY, 'Repeated hits must completely eliminate water to baseWaterY');

  // Subsequent-phase water power: establishes fixed height, ZERO continuous rise across 10s, eliminated by brick/boss hits!
  const subTide = createInitialPersistentPoolTideState(800, 732, 20, 420);
  const fixedTarget = applySubsequentTideStep(subTide);
  assert(
    fixedTarget === subTide.baseWaterY - subTide.establishedRisePx,
    'Subsequent water power must establish fixed level'
  );
  for (let i = 0; i < 100; i++) stepPersistentPoolTide(subTide, 0.1);
  assert(
    Math.abs(subTide.currentWaterY - fixedTarget) < 0.01,
    'Established water must hold steady with ZERO continuous rise'
  );
  const preservedSubY = preserveTideOnLifeLost(
    subTide.currentWaterY,
    subTide.baseWaterY,
    subTide.maxWaterY,
    subTide.resetOnLifeLost
  );
  assert(preservedSubY === subTide.currentWaterY, 'Life loss must preserve established water level');
  assert(
    pCfg.brickHitReducePx === 8 && pCfg.bossHitReducePx === 13,
    `Poseidon sea recede per hit must be halved (expected 8/13, got ${pCfg.brickHitReducePx}/${pCfg.bossHitReducePx})`
  );
  // Eliminate water via mix of brick hits (8px) & boss hits (13px): 6*8 + 4*13 = 100 >= 96
  for (let i = 0; i < 6; i++) applyHitReductionToPersistentTide(subTide, 'brick');
  for (let i = 0; i < 4; i++) applyHitReductionToPersistentTide(subTide, 'boss');
  assert(subTide.targetWaterY === subTide.baseWaterY, 'Valid brick/boss hits must fully eliminate water layer');
  for (let i = 0; i < 60; i++) stepPersistentPoolTide(subTide, 0.1);
  assert(subTide.currentWaterY === subTide.baseWaterY, 'Water must smoothly clear to baseWaterY');
  summary.push('6. Poder de Água: nível fixo sem subida contínua, preservado na perda de vida e eliminável por hits: OK');

  // 7) classic_paddle_ref & athena_shield_ref assets + domed ellipse Swept CCD (0 pass-through at 2400 px/s)
  const aCheck = validateAthenaLayoutZones(
    800,
    { top: 20, bottom: 172 },
    { top: 246, bottom: 368 },
    25
  );
  assert(aCheck.valid, `Athena layout validation failed: ${aCheck.reason}`);
  assert(CLASSIC_PADDLE_REF_ASSET.assetId === 'classic_paddle_ref', 'classic_paddle_ref must be bound');
  assert(ATHENA_SHIELD_REF_ASSET.assetId === 'athena_shield_ref', 'athena_shield_ref must be bound');
  assert(ATHENA_REF_ASSETS.slotId === 'athena_ref_assets', 'Typed athena_ref_assets slot must be defined');
  const topSymmetryGap = aCheck.shieldTop - 368;
  const bottomSymmetryGap = 716 - aCheck.shieldBottom;
  assert(
    Math.abs(topSymmetryGap - bottomSymmetryGap) <= 2,
    `Athena shield must be vertically symmetric between bricks and paddle (topGap=${topSymmetryGap}, bottomGap=${bottomSymmetryGap})`
  );
  const shieldUp = createAthenaShieldRuntime(450, 800, 0, undefined, 368, 716, 'ORIENTATION_CONVEX_UP');
  const shieldDown = createAthenaShieldRuntime(450, 800, 0, undefined, 368, 716, 'ORIENTATION_CONVEX_DOWN');
  assert(
    shieldUp.orientation === 'ORIENTATION_CONVEX_UP' &&
      shieldDown.orientation === 'ORIENTATION_CONVEX_DOWN',
    'Shield must support both ORIENTATION_CONVEX_UP and ORIENTATION_CONVEX_DOWN'
  );
  // Verify random orientation spawns both orientations across 40 trials
  const seenOrientations = new Set<string>();
  for (let i = 0; i < 40; i++) {
    seenOrientations.add(createAthenaShieldRuntime(450, 800, 0, undefined, 368, 716, undefined, seededRng).orientation);
  }
  assert(seenOrientations.size === 2, 'Random orientation must alternate between CONVEX_UP and CONVEX_DOWN');

  // Swept CCD high-speed collision (2400 px/s) from below against ORIENTATION_CONVEX_DOWN dome -> ZERO pass-through!
  const sweptBottom = solveAthenaShieldSolidCollision(
    {
      ballId: 42,
      prevX: shieldDown.x + 55,
      prevY: shieldDown.y + shieldDown.height / 2 + 36,
      nextX: shieldDown.x + 55,
      nextY: shieldDown.y - 36,
      vx: 0,
      vy: -2400,
      radius: 10,
      speed: 2400,
    },
    shieldDown,
    10.0
  );
  assert(sweptBottom.collided && sweptBottom.triggeredImpact, 'High-speed orb must collide solidly with CONVEX_DOWN dome');
  assert(sweptBottom.resolvedVy > 0 && sweptBottom.resolvedVx > 100, 'Right flank of CONVEX_DOWN dome must disperse down-right');
  assert(Math.abs(Math.hypot(sweptBottom.resolvedVx, sweptBottom.resolvedVy) - 2400) < 1e-2, 'Speed must be preserved');

  // Swept CCD descending ball hitting right dome of ORIENTATION_CONVEX_UP -> reflects cleanly UP-RIGHT!
  const sweptTop = solveAthenaShieldSolidCollision(
    {
      ballId: 43,
      prevX: shieldUp.x + 55,
      prevY: shieldUp.y - shieldUp.height / 2 - 30,
      nextX: shieldUp.x + 55,
      nextY: shieldUp.y + 10,
      vx: 0,
      vy: 1800,
      radius: 10,
      speed: 1800,
    },
    shieldUp,
    10.0
  );
  assert(
    sweptTop.collided && sweptTop.resolvedVy < 0 && sweptTop.resolvedVx > 100,
    'Descending ball hitting right dome of CONVEX_UP must rebound cleanly up-right'
  );

  const debouncedRes = solveAthenaShieldSolidCollision(
    {
      ballId: 42,
      prevX: shieldDown.x + 55,
      prevY: shieldDown.y + shieldDown.height / 2 + 12,
      nextX: shieldDown.x + 55,
      nextY: shieldDown.y,
      vx: 0,
      vy: -2400,
      radius: 10,
      speed: 2400,
    },
    shieldDown,
    10.03
  );
  assert(debouncedRes.collided && !debouncedRes.triggeredImpact, 'Debounce must block duplicate impact within 0.08s');
  // Direct verification of `calculateShieldReflection`:
  // 1) `ORIENTATION_CONVEX_UP` right extremity deflects descending ball sharply diagonally downward/sideways!
  const edgeReflectUp = calculateShieldReflection(
    { vx: 0, vy: 1200, speed: 1200 },
    shieldUp,
    { x: shieldUp.x + 115, y: shieldUp.y - 16 }
  );
  assert(
    edgeReflectUp.vx > 650 && edgeReflectUp.vy > 0,
    `CONVEX_UP extremity must deflect diagonally downward/sideways, got (${edgeReflectUp.vx.toFixed(1)}, ${edgeReflectUp.vy.toFixed(1)})`
  );
  // 2) `ORIENTATION_CONVEX_DOWN` right extremity disperses ascending ball sharply diagonally upward/sideways!
  const edgeReflectDown = calculateShieldReflection(
    { vx: 0, vy: -1200, speed: 1200 },
    shieldDown,
    { x: shieldDown.x + 115, y: shieldDown.y + 16 }
  );
  assert(
    edgeReflectDown.vx > 650 && edgeReflectDown.vy < 0,
    `CONVEX_DOWN extremity must disperse diagonally upward/sideways, got (${edgeReflectDown.vx.toFixed(1)}, ${edgeReflectDown.vy.toFixed(1)})`
  );

  assert(b5Eligible.some((p) => p.id === 'athena_shield'), 'Escudo de Atena continues in regular phases (Block 5)');
  summary.push('7. Escudo de Atena: sem linha externa, CONVEX_UP/DOWN, calculateShieldReflection diagonal e Swept CCD: OK');

  // 8) HP-driven superpower recurrence simulation across hpRatio = [1.0, 0.75, 0.50, 0.25, 0.05] for sub_boss & zeus!
  const sampleRatios = [1.0, 0.75, 0.5, 0.25, 0.05];
  for (const entityType of ['sub_boss', 'zeus'] as const) {
    const samples = sampleRatios.map((r) => computePowerCadence(r, entityType));
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      assert(
        s.cooldownMs >= s.minCooldownMs,
        `${entityType} at hpRatio=${s.hpRatio} violated minCooldownMs (${s.cooldownMs} < ${s.minCooldownMs})`
      );
      assert(s.maxConcurrentPowers === 1, `${entityType} must enforce maxConcurrentPowers === 1`);
      if (i > 0) {
        assert(
          s.cooldownMs < samples[i - 1].cooldownMs,
          `${entityType} cooldown must decrease monotonically as HP drops (${samples[i - 1].cooldownMs} -> ${s.cooldownMs})`
        );
        assert(
          s.triggerChance > samples[i - 1].triggerChance,
          `${entityType} triggerChance must increase monotonically as HP drops (${samples[i - 1].triggerChance} -> ${s.triggerChance})`
        );
      }
    }
    // Extreme critical HP (0.0) still obeys strict minCooldownMs clamp
    const criticalZero = computePowerCadence(0.0, entityType);
    assert(
      criticalZero.cooldownMs >= criticalZero.minCooldownMs,
      `${entityType} at 0% HP must still clamp >= minCooldownMs`
    );
  }
  const subStart = computePowerCadence(1.0, 'sub_boss');
  const zeusStart = computePowerCadence(1.0, 'zeus');
  const zeusCritical = computePowerCadence(0.05, 'zeus');
  assert(
    zeusStart.cooldownMs > subStart.cooldownMs,
    'Zeus must start more spaced out at 100% HP than sub-bosses'
  );
  assert(
    zeusStart.cooldownMs - zeusCritical.cooldownMs > 10000,
    'Zeus must accelerate significantly between 100% HP and 5% HP'
  );
  // Reactive onBossHpChanged tightening preserves short remaining timers and tightens overlong idle timers
  assert(
    computeTightenedIdleTimer(18.0, 0.25, 'zeus') === computePowerCadence(0.25, 'zeus').cooldownSec,
    'Overlong Zeus idle timer must tighten to new HP cadence without resetting active state'
  );
  assert(
    computeTightenedIdleTimer(2.5, 0.25, 'zeus') === 2.5,
    'Already-short pending idle timer must not be inflated on HP change'
  );
  summary.push(
    `8. Cadência por HP restante (1.0→0.05): Subchefe [${subStart.cooldownMs}ms→${computePowerCadence(0.05, 'sub_boss').cooldownMs}ms] | Zeus [${zeusStart.cooldownMs}ms→${zeusCritical.cooldownMs}ms] + minCooldownMs: OK`
  );

  // 9) SmoothDamp Water Animation No-Snap Test (Poseidon Boss & Persistent Pool Tide)
  {
    const smoothBoss = createInitialPoseidonState(450, 800, 20);
    const dt = 1 / 60;
    const stepDeltas: number[] = [];
    let minY = smoothBoss.currentWaterY;
    for (let f = 0; f < 180; f++) {
      const prevY = smoothBoss.currentWaterY;
      stepPoseidonBossWater(smoothBoss, dt);
      const delta = Math.abs(smoothBoss.currentWaterY - prevY);
      stepDeltas.push(delta);
      minY = Math.min(minY, smoothBoss.currentWaterY);
    }
    const maxStep = Math.max(...stepDeltas);
    const maxAllowedStep = smoothBoss.riseSmoothSpeed * dt + 0.35;
    assert(
      maxStep <= maxAllowedStep,
      `Water smoothDamp snapped! maxStep=${maxStep.toFixed(2)} > ${maxAllowedStep.toFixed(2)}`
    );
    assert(
      stepDeltas[0] < maxStep * 0.5,
      `SmoothDamp must ease in organically instead of jumping at full speed on frame 0 (${stepDeltas[0].toFixed(3)} vs peak ${maxStep.toFixed(3)})`
    );
    assert(
      minY >= smoothBoss.targetWaterY - 0.01,
      `SmoothDamp must never overshoot targetWaterY (${minY} < ${smoothBoss.targetWaterY})`
    );
    assert(
      Math.abs(smoothBoss.currentWaterY - smoothBoss.targetWaterY) < 0.2,
      `SmoothDamp must converge smoothly to targetWaterY (got ${smoothBoss.currentWaterY} vs ${smoothBoss.targetWaterY})`
    );
    summary.push(
      `9. Água smoothDamp sem snap (frame0=${stepDeltas[0].toFixed(2)}px, pico=${maxStep.toFixed(2)}px <= ${maxAllowedStep.toFixed(2)}px, zero overshoot): OK`
    );
  }

  // 10) Unified Projectile-Hazard Interaction Pipeline (Athena Shield, Íris Arc, Hades Rifts, Poseidon Water + Audio Anti-Spam)
  {
    // 10a. Escudo de Atena blocks/repels fast projectile via Swept CCD (NEVER penetrates!)
    const pShield = createAthenaShieldRuntime(450, 800, 0, undefined, 368, 716, 'ORIENTATION_CONVEX_DOWN');
    const boltAthena = {
      id: 9001,
      x: pShield.x + 48,
      y: pShield.y - 24,
      vx: 0,
      vy: -900,
      radius: 5,
      speed: 900,
      bouncesRemaining: 2,
      waterDamped: false,
      reflected: false,
    };
    const resAthena = resolveProjectileHazardInteractions(
      boltAthena,
      pShield.x + 48,
      pShield.y + pShield.height / 2 + 26,
      { athenaShield: pShield },
      5.0
    );
    assert(
      resAthena.events.some((e) => e.type === 'athena_shield') && boltAthena.reflected && boltAthena.vy > 0,
      'Projectile aimed upward at Athena shield must be totally repelled and NEVER pass through'
    );

    // 10b. Arco Côncavo da Íris refracts projectile coherently along curve normal
    const arc = computeConcaveArcGeometry(450, 800);
    const irisCooldowns: Record<number, number> = {};
    const boltIris = {
      id: 9002,
      x: 265,
      y: arc.topY - 4,
      vx: 0,
      vy: -760,
      radius: 5,
      speed: 760,
      bouncesRemaining: 2,
      waterDamped: false,
      reflected: false,
    };
    const resIris = resolveProjectileHazardInteractions(
      boltIris,
      265,
      arc.bottomY + 12,
      {
        irisArc: {
          arc,
          deflectDeg: 16,
          minDeflectDeg: 12,
          maxDeflectDeg: 18,
          minVerticalVelocityRatio: 0.42,
          cooldownMap: irisCooldowns,
          cooldownSec: 0.42,
        },
      },
      5.0
    );
    assert(
      resIris.events.some((e) => e.type === 'iris_refract') && Math.abs(boltIris.vx) > 60,
      'Projectile crossing Íris concave arc must refract angularly'
    );
    assert(irisCooldowns[9002] > 0, 'Refracted projectile must receive per-projectile cooldown');

    // 10c. Fendas do Érebo teleports projectile from Rift A -> Rift B preserving velocity & setting reentryCooldown
    const rifts = spawnRandomRiftPair(450, 800, { rng: seededRng });
    const boltHades = {
      id: 9003,
      x: rifts.riftA.x,
      y: rifts.riftA.y - 6,
      vx: 0,
      vy: -760,
      radius: 5,
      speed: 760,
      bouncesRemaining: 2,
      waterDamped: false,
      reflected: false,
    };
    const resHades = resolveProjectileHazardInteractions(
      boltHades,
      rifts.riftA.x,
      rifts.riftA.y + 24,
      {
        erebusRifts: {
          rifts,
          arenaWidth: 450,
          arenaHeight: 800,
          reentryCooldownSec: 0.15,
        },
      },
      5.0
    );
    assert(
      resHades.teleported &&
        resHades.events.some((e) => e.type === 'hades_rift') &&
        Math.hypot(boltHades.x - rifts.riftB.x, boltHades.y - rifts.riftB.y) < rifts.riftB.radius + 12,
      'Projectile intersecting Rift A must teleport cleanly out of Rift B'
    );
    assert(rifts.ballCooldowns[9003] === 0.15, 'Teleported projectile must receive 0.15s reentryCooldown');

    // 10d. Água de Poseidon absorbs descending reflected projectile & damps ascending water-crossing projectile
    const boltWaterDown = {
      id: 9004,
      x: 225,
      y: 660,
      vx: 140,
      vy: 600,
      radius: 5,
      speed: 616,
      bouncesRemaining: 1,
      waterDamped: false,
      reflected: true,
    };
    const resWaterDown = resolveProjectileHazardInteractions(
      boltWaterDown,
      220,
      630,
      { waterSurface: { currentWaterY: 650, baseWaterY: 774 } },
      5.0
    );
    assert(
      resWaterDown.consumed &&
        resWaterDown.events.some((e) => e.type === 'poseidon_water' && e.absorbed),
      'Descending reflected projectile hitting active Poseidon water must be absorbed cleanly'
    );

    // 10e. Twin-salvo SoundDirector anti-spam: 2 laser hits within 10ms emit strictly 1 voice!
    const audioCore = new SoundDirectorCore();
    const s1 = audioCore.acquireCue('athena_shield_reflect', 1000);
    const s2 = audioCore.acquireCue('athena_shield_reflect', 1010);
    const b1 = audioCore.acquireCue('boss_hit', 1000);
    const b2 = audioCore.acquireCue('boss_hit', 1010);
    assert(s1.allowed && !s2.allowed, 'Twin projectile salvo on shield must be anti-spammed to 1 sound');
    assert(b1.allowed && !b2.allowed, 'Twin projectile salvo on boss must be anti-spammed to 1 sound');

    summary.push(
      '10. Pipeline unificado de projéteis (Escudo Atena, Arco Íris, Fendas Hades, Água Poseidon + anti-spam): OK'
    );
  }

  // 11) Exact-Square Top Boss Bar (`1 quadrado = 1 hit restante`) & Segment-to-Pantheon HP Sync
  {
    const irisTotal = getIrisTotalHp(createInitialIrisState(450, 800)).maxHp;
    const hadesTotal = getHadesTotalHp(createInitialHadesState(450, 800)).maxHp;
    const poseidonTotal = getPoseidonTotalHp(createInitialPoseidonState(450, 800, 20)).maxHp;
    const athenaTotal = getAthenaTotalHp(createInitialAthenaState(450, 800)).maxHp;
    assert(
      irisTotal === 12 && hadesTotal === 14 && poseidonTotal === 16 && athenaTotal === 18,
      `Sub-boss segment totals must equal casual 12/14/16/18, got ${irisTotal}/${hadesTotal}/${poseidonTotal}/${athenaTotal}`
    );

    const cases: Array<[number, number, boolean]> = [
      [12, 12, false],
      [7, 12, false],
      [1, 12, false],
      [0, 12, false],
      [18, 18, false],
      [36, 36, true],
      [29, 36, true],
    ];
    for (const [hp, maxHp, expectedCompact] of cases) {
      const model = computeBossHpSquareModel(hp, maxHp);
      const html = buildBossHpSquaresMarkup(hp, maxHp);
      const renderedSquares = (html.match(/class="boss-hp-square /g) ?? []).length;
      assert(
        model.remainingHits === hp && renderedSquares === hp,
        `Boss HP bar for ${hp}/${maxHp} must render EXACTLY ${hp} squares, got ${renderedSquares}`
      );
      assert(
        model.compact === expectedCompact,
        `Compact flag mismatch for maxHp=${maxHp}: expected ${expectedCompact}, got ${model.compact}`
      );
    }
    summary.push(
      `11. Barra superior exata (1 quadrado = 1 hit restante) + subchefes ${irisTotal}/${hadesTotal}/${poseidonTotal}/${athenaTotal} e Zeus 36: OK`
    );
  }

  return { passed: summary.length, summary };
}
