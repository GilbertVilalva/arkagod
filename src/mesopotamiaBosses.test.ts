import {
  ArenaBoundsController,
  applyIshtarGravityField,
  applyPazuzuSandstormDrag,
  createDesertGaleRuntime,
  createInitialMesopotamiaSubBossState,
  createIshtarStarRuntime,
  createUrukChainsRuntime,
  getMesopotamiaSubBossTotalHp,
  interceptProjectileWithUrukChains,
  IshtarWallController,
  sampleUrukChainPoint,
  stepIshtarStarTimers,
  stepPazuzuSandstormTimers,
  stepUrukChainsTimers,
  updateUrukChainsForBall,
  validateMesopotamiaLayoutZones,
} from './mesopotamiaBosses';
import { resolveProjectileHazardInteractions } from './projectileHazards';
import {
  getEligibleSubBossPowersForStage,
  syncPantheonPowerPoolsFromStages,
  unlockSubBossPowerForStage,
} from './subBossPowerPool';
import { MESOPOTAMIA_WORLD } from './worlds/mesopotamia';

function assert(cond: boolean, message: string): void {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

export function runMesopotamiaBossesTests(): { passed: number; summary: string[] } {
  const summary: string[] = [];

  // 1) Pantheon II structure: 105 stages, 4 sub-bosses (Pazuzu 12, Ishtar 14, Gilgamesh 16, Tiamat 18), no Block 5 sub-boss, Marduk 36 HP
  {
    assert(MESOPOTAMIA_WORLD.playable === true, 'Mesopotamia world must be playable');
    assert(MESOPOTAMIA_WORLD.levels.length === 105, `Expected 105 Mesopotamia stages, got ${MESOPOTAMIA_WORLD.levels.length}`);
    const block5 = MESOPOTAMIA_WORLD.blocks.find((b) => b.blockIndex === 5);
    assert(Boolean(block5 && !block5.subBoss), 'Mesopotamia Block 5 (N-1) must NOT have a sub-boss');

    const names = MESOPOTAMIA_WORLD.blocks.map((b) => b.subBoss?.name).filter(Boolean);
    assert(
      names.join(',') === 'PAZUZU,ISHTAR,GILGAMESH,TIAMAT',
      `Expected PAZUZU,ISHTAR,GILGAMESH,TIAMAT, got ${names.join(',')}`
    );

    const hpCheck = (['pazuzu', 'ishtar', 'gilgamesh', 'tiamat'] as const).map(
      (k) => getMesopotamiaSubBossTotalHp(createInitialMesopotamiaSubBossState(k, 450, 800)).maxHp
    );
    assert(hpCheck.join(',') === '12,14,16,18', `Expected casual HPs 12,14,16,18, got ${hpCheck.join(',')}`);

    const marduk = MESOPOTAMIA_WORLD.levels.find((l) => l.stageId === 'mes_boss_final');
    assert(
      marduk?.boss?.kind === 'marduk' && marduk.boss.name === 'MARDUK' && marduk.boss.hp === 36,
      'Final boss encounter must reveal MARDUK with 36 HP (2x max sub-boss)'
    );

    const layoutOk = validateMesopotamiaLayoutZones(800, { top: 20, bottom: 172 }, { top: 246, bottom: 371 }, 25);
    assert(layoutOk.valid, `Mesopotamia anti-overlap layout failed: ${layoutOk.reason}`);
    summary.push('1. Panteão II Mesopotâmia: 105 fases, Pazuzu(12)/Ishtar(14)/Gilgamesh(16)/Tiamat(18) + Marduk(36) + anti-sobreposição: OK');
  }

  // 2) Pazuzu — Prolonged Sandstorm Drag (`applyPazuzuSandstormDrag`) + lingering carry momentum + speed/vertical guardrails
  {
    const gale = createDesertGaleRuntime(800, 1);
    assert(gale.thickness >= 200 && gale.carryDurationSec > 0.4, 'Pazuzu sandstorm must have wide band and prolonged carry duration');

    const orb = { id: 101, x: 225, y: gale.y, vx: 0, vy: -440, radius: 10, speed: 440 };
    for (let i = 0; i < 20; i++) {
      applyPazuzuSandstormDrag(orb, gale, 0.016);
      stepPazuzuSandstormTimers(gale, 0.016);
    }
    const vxAfterBand = orb.vx;
    assert(vxAfterBand > 90, `Pazuzu prolonged sandstorm must strongly drag orb rightward, got vx=${vxAfterBand.toFixed(1)}`);
    assert((gale.bodyCarryTimers[101] ?? 0) > 0, 'Orb must acquire lingering carry momentum inside sandstorm');

    // Move orb outside the core sandstorm band — lingering carry must still push it smoothly
    orb.y = gale.y - gale.thickness;
    const stillCarried = applyPazuzuSandstormDrag(orb, gale, 0.016);
    assert(stillCarried && orb.vx > vxAfterBand, 'Lingering sandstorm carry must keep bending trajectory briefly after leaving core');

    const finalSpeed = Math.hypot(orb.vx, orb.vy);
    assert(
      finalSpeed >= 439.5 && finalSpeed <= 440 * gale.maxSpeedScale + 0.5,
      `Sandstorm speed must respect clamp [base..maxScale], got ${finalSpeed.toFixed(1)}`
    );
    assert(Math.abs(orb.vy) >= finalSpeed * gale.minVerticalVelocityRatio - 0.5, 'Sandstorm must never trap orb in horizontal loop');
    summary.push('2. Pazuzu (Tempestade de Areia Prolongada): faixa larga, arrasto residual, clamp de velocidade e proteção anti-loop: OK');
  }

  // 3) Ishtar — Pure Continuous Gravitational Field (`applyIshtarGravityField`, ZERO rigid collision) + Slingshot Core
  {
    const star = createIshtarStarRuntime(450, 800, 0, 1);
    assert(star.rigidCollision === false, 'Ishtar Star MUST NOT have rigid obstacle collision');
    assert(star.gravityRadius >= 120 && star.slingshotCoreRadius <= 28, 'Ishtar must have wide gravity radius and compact slingshot core');

    // Radial + orbital pull inside gravityRadius
    const orb = { id: 201, x: star.x - 85, y: star.y + 45, vx: 0, vy: -440, radius: 10, speed: 440 };
    for (let i = 0; i < 15; i++) {
      const r = applyIshtarGravityField(orb, star, 0.016);
      assert(r.affected && !r.slingshotted, 'Orb in outer gravity field must be pulled continuously without slingshot');
      stepIshtarStarTimers(star, 0.016);
    }
    assert(orb.vx > 25, `Ishtar gravity field must curve orb toward star, got vx=${orb.vx.toFixed(1)}`);

    // Slingshot through compact core (smooth boost, NO rigid reversal!)
    const coreOrb = { id: 202, x: star.x + 8, y: star.y + 8, vx: 120, vy: -420, radius: 10, speed: 440 };
    const coreRes = applyIshtarGravityField(coreOrb, star, 0.016);
    assert(coreRes.affected && coreRes.slingshotted, 'Core transit must trigger smooth gravitational slingshot');
    assert(coreOrb.vy < 0, `Ishtar core must slingshot forward (no rigid bounce reversal), got vy=${coreOrb.vy.toFixed(1)}`);
    const slingSpeed = Math.hypot(coreOrb.vx, coreOrb.vy);
    assert(
      Math.abs(slingSpeed - 440 * star.slingshotBoostScale) < 1.5,
      `Slingshot speed must match slingshotBoostScale, got ${slingSpeed.toFixed(1)}`
    );
    // Second tick inside core must respect cooldown (no repeated slingshot spam)
    const repeatRes = applyIshtarGravityField(coreOrb, star, 0.016);
    assert(!repeatRes.slingshotted, 'Slingshot core must respect cooldown and never trap/spam orb');
    summary.push('3. Ishtar (Campo Gravitacional Contínuo): atração radial/orbital + estilingue no núcleo sem colisão rígida: OK');
  }

  // 4) Gilgamesh — Articulated Catenary Chains (sway + swept CCD deflection + central lock + projectile interception)
  {
    const chains = createUrukChainsRuntime(450, 800, 0);
    const leftAnchor = sampleUrukChainPoint(chains, 'left', 0);
    const leftMid = sampleUrukChainPoint(chains, 'left', 0.5);
    assert(leftAnchor.x === 0 && leftMid.y > leftAnchor.y + 8, 'Left articulated chain must anchor on wall and sag naturally');

    // Swept CCD deflection off left articulated chain span + 1-hit contact debounce + physical spring sway
    const spanOrb = { id: 76, x: leftMid.x, y: leftMid.y + 2, vx: 60, vy: -430, radius: 10, speed: 440 };
    const deflect = updateUrukChainsForBall(spanOrb, chains, 0.016, leftMid.x, leftMid.y + 28);
    assert(deflect === 'chain_deflected', `Expected chain_deflected off left catenary chain, got ${deflect}`);
    assert(spanOrb.vy > 0, `Chain deflection must bounce upward orb cleanly downward, got vy=${spanOrb.vy.toFixed(1)}`);
    assert((chains.contactDebounceByBody[76] ?? 0) > 0, 'Chain hit must register 1-hit contact debounce');
    assert(Math.abs(chains.swayVelocity) > 50, 'Chain hit must impart physical sway velocity');

    // Verify debounce blocks immediate duplicate hit on next frame & spring moves swayOffset
    stepUrukChainsTimers(chains, 0.016);
    assert(Math.abs(chains.swayOffset) > 0.5, 'Damped spring must animate chain swayOffset after impact');
    const duplicate = updateUrukChainsForBall(spanOrb, chains, 0.016, spanOrb.x, spanOrb.y);
    assert(duplicate === 'none', 'Contact debounce must prevent multiple hits on consecutive frames');

    // Central Golden Seal lock capture & timed release
    const sealOrb = { id: 77, x: chains.x + 8, y: chains.y + 6, vx: 120, vy: -420, radius: 10, speed: 440 };
    const cap = updateUrukChainsForBall(sealOrb, chains, 0.016, chains.x + 8, chains.y + 30);
    assert(cap === 'captured_now', `Expected captured_now on Golden Seal, got ${cap}`);
    let released = false;
    for (let i = 0; i < 45; i++) {
      const r = updateUrukChainsForBall(sealOrb, chains, 0.016);
      if (r === 'released_now') {
        released = true;
        break;
      }
    }
    assert(released && (chains.ballCooldowns[77] ?? 0) > 0, 'Golden Seal must release orb after holdDurationSec with reentry cooldown');

    // Swept projectile interception across BOTH central seal and articulated right chain span
    const rightMid = sampleUrukChainPoint(chains, 'right', 0.5);
    assert(
      interceptProjectileWithUrukChains(chains.x, chains.y + 45, chains.x, chains.y - 45, 5, chains),
      'Golden Seal must intercept fast player projectiles via swept segment check'
    );
    assert(
      interceptProjectileWithUrukChains(rightMid.x, rightMid.y + 30, rightMid.x, rightMid.y - 30, 5, chains),
      'Articulated bronze chain links must also intercept fast player projectiles via swept CCD'
    );
    summary.push('4. Gilgamesh (Correntes Mesopotâmicas Reais): elos em catenária com sway físico, CCD 1-hit, selo central e interceptação: OK');
  }

  // 5) Tiamat — Global `ArenaBoundsController` (smoothDamp narrowing, safe brick clearance, paddle clamp, projectile pipeline, retract)
  {
    const controller = new ArenaBoundsController(450, 800);
    const indentedBricks = [
      { x: 84, y: 260, width: 34, height: 18, kind: 'normal' },
      { x: 332, y: 260, width: 34, height: 18, kind: 'normal' },
    ];
    controller.activateNarrowing();

    let prevInset = 0;
    let maxFrameStep = 0;
    for (let i = 0; i < 120; i++) {
      controller.step(1 / 60, indentedBricks, 96);
      const cur = controller.getLeftWallX(200);
      maxFrameStep = Math.max(maxFrameStep, Math.abs(cur - prevInset));
      prevInset = cur;
    }
    assert(maxFrameStep < 4.5, `ArenaBoundsController must narrow smoothly via smoothDamp (no snap), maxStep=${maxFrameStep.toFixed(2)}`);
    assert(
      Math.abs(controller.getLeftWallX(150) - 68) < 1.5 && Math.abs(controller.getLeftWallX(700) - 68) < 1.5,
      `Tiamat walls must narrow full arena height to 68px when bricks are indented, got upper=${controller.getLeftWallX(150).toFixed(1)}`
    );

    // Responsive paddle clamp keeps paddle strictly inside narrowed corridor
    const clampedLeft = controller.clampPaddleX(20, 96, 720);
    const clampedRight = controller.clampPaddleX(430, 96, 720);
    assert(clampedLeft >= controller.getLeftWallX(720) + 48, `Paddle left clamp failed: ${clampedLeft}`);
    assert(clampedRight <= controller.getRightWallX(720) - 48, `Paddle right clamp failed: ${clampedRight}`);

    // Dynamic safe margin when outer bricks exist in regular stages (never overlaps bricks!)
    const outerBricks = [
      { x: 10, y: 260, width: 34, height: 18, kind: 'normal' },
      { x: 406, y: 260, width: 34, height: 18, kind: 'normal' },
    ];
    const safeTargets = controller.computeSafeTargets(outerBricks, 96);
    assert(
      safeTargets.upperInset <= 6 && safeTargets.lowerInset === 68,
      `Outer bricks must protect upper corridor without blocking lower narrowing (upper=${safeTargets.upperInset}, lower=${safeTargets.lowerInset})`
    );

    // Solid ball & projectile wall reflections against narrowed arena walls
    const orb = { x: 65, y: 400, vx: -360, vy: -260, radius: 10 };
    const wRes = controller.resolveBodyWallCollision(orb);
    assert(wRes.collided && wRes.side === 'left' && wRes.isNarrowedWall && orb.vx > 0, 'Left narrowed wall must solidly bounce orb rightward');

    const snapshot = controller.getWallsSnapshot();
    assert(snapshot !== null, 'Active ArenaBoundsController must emit ChaosWallsRuntime snapshot');
    const proj = {
      id: 88,
      x: 450 - 65,
      y: 500,
      vx: 400,
      vy: -600,
      radius: 5,
      speed: 721,
      bouncesRemaining: 2,
      waterDamped: false,
      reflected: false,
    };
    const pRes = resolveProjectileHazardInteractions(
      proj,
      450 - 95,
      520,
      { chaosWalls: { walls: snapshot!, arenaWidth: 450 } },
      5.0
    );
    assert(
      pRes.events.some((e) => e.type === 'chaos_walls') && proj.vx < 0,
      'Right narrowed wall must solidly reflect player projectiles via unified pipeline'
    );

    // Smooth retraction back to full arena width
    controller.beginRetract();
    for (let i = 0; i < 160; i++) {
      controller.step(1 / 60, indentedBricks, 96);
    }
    assert(!controller.isVisuallyActive() && controller.getLeftWallX(400) === 0, 'ArenaBoundsController must retract cleanly to 0');
    summary.push('5. Tiamat (ArenaBoundsController): estreitamento global smoothDamp, margem segura de blocos, clamp de paddle e retração: OK');
  }

  // 6) Cumulative Mesopotamia Power Pool isolation (zero cross-contamination with Greece)
  {
    let pools = syncPantheonPowerPoolsFromStages(undefined, {});
    for (const sId of ['mes_sub_pazuzu', 'mes_sub_ishtar', 'mes_sub_gilgamesh', 'mes_sub_tiamat']) {
      pools = unlockSubBossPowerForStage(pools, 'mesopotamia', sId);
    }
    assert(pools.mesopotamia!.unlockedPowerIds.length === 4, 'All 4 Mesopotamia sub-boss powers must accumulate');
    assert(pools.greece!.unlockedPowerIds.length === 0, 'Mesopotamia unlocks must NEVER leak into Greece pool');
    const mardukEligible = getEligibleSubBossPowersForStage(pools.mesopotamia, 5, 'final_boss');
    assert(mardukEligible.length === 4, 'Marduk Final Battle must inherit all 4 Mesopotamia sub-boss powers');
    summary.push('6. Pool cumulativo isolado da Mesopotâmia (4/4 poderes herdados por Marduk, zero vazamento para Grécia): OK');
  }

  // 7) IshtarWallController — Always Material (Frame 1 Entry -> Hold -> Full Retract), Fast Ball & Edge-Resting Paddle Anti-Throw
  {
    const ctrl = new IshtarWallController(450, 800);
    const bricks = [
      { x: 84, y: 260, width: 34, height: 18, kind: 'normal' },
      { x: 332, y: 260, width: 34, height: 18, kind: 'normal' },
    ];
    // Activate: MUST be immediately solid (`activeSolid === true`, `entering`) with ZERO non-collidable ghost phase!
    ctrl.activate();
    assert(
      ctrl.isSolidActive() && ctrl.getWallState() === 'entering',
      'IshtarWallController must be immediately material & solid from Frame 1 (no ghost phase)'
    );

    // Paddle resting flush against the far-left edge while wall narrows smoothly
    const edgePaddle = { x: 52, targetX: 52, width: 96, y: 720 };
    let prevPadX = edgePaddle.x;
    let maxPadStep = 0;
    let simT = 0;
    for (let f = 0; f < 100; f++) {
      simT += 1 / 60;
      ctrl.step(1 / 60, bricks, edgePaddle.width);
      ctrl.enforcePaddleAndBallsBounds(edgePaddle, [], simT);
      const stepDelta = Math.abs(edgePaddle.x - prevPadX);
      maxPadStep = Math.max(maxPadStep, stepDelta);
      prevPadX = edgePaddle.x;
      assert(
        edgePaddle.x - edgePaddle.width * 0.5 >= ctrl.getLeftWallX(edgePaddle.y) + 3.5,
        `Edge-resting paddle clipped left wall on frame ${f}`
      );
      assert(ctrl.isSolidActive(), 'Wall must remain solid throughout narrowing');
    }
    assert(
      maxPadStep < 4.5,
      `Paddle pushed by closing wall must glide smoothly with zero explosive throw (maxStep=${maxPadStep.toFixed(2)})`
    );

    // Fast ball (1600 px/s) hitting wall during gradual retraction — MUST still collide solidly with exact speed & anti-spam!
    ctrl.beginRetract();
    assert(ctrl.isSolidActive() && ctrl.getWallState() === 'retracting', 'Retracting wall must stay solid');
    for (let f = 0; f < 20; f++) {
      simT += 1 / 60;
      ctrl.step(1 / 60, bricks, edgePaddle.width);
    }
    const retractInset = ctrl.getLeftWallX(500);
    assert(retractInset > 5 && ctrl.isSolidActive(), 'Mid-retraction wall must still be solid and collidable');

    const fastBall = {
      id: 901,
      x: retractInset - 6,
      y: 500,
      vx: -1580,
      vy: -252, // shallow vertical angle to also verify anti-horizontal-loop floor!
      radius: 10,
      speed: 1600,
    };
    const hit1 = ctrl.resolveBodyWallCollision(fastBall, retractInset + 24, 504, simT);
    assert(
      hit1.collided && hit1.isNarrowedWall && hit1.shouldEmitAudio && fastBall.vx > 0,
      'Fast ball hitting retracting wall must bounce solidly with audio on first contact'
    );
    const speedAfter = Math.hypot(fastBall.vx, fastBall.vy);
    assert(
      Math.abs(speedAfter - 1600) < 1.0,
      `Wall collision must preserve exact base speed (no anomalous throw), got ${speedAfter.toFixed(1)}`
    );
    assert(
      Math.abs(fastBall.vy) >= 1600 * 0.34 - 0.5,
      'Wall collision must enforce vertical floor to prevent horizontal loops'
    );

    // Immediate next-frame brush within debounce window must suppress audio spam!
    fastBall.x = retractInset - 1;
    const hit2 = ctrl.resolveBodyWallCollision(fastBall, fastBall.x, fastBall.y, simT + 0.016);
    assert(
      hit2.collided && !hit2.shouldEmitAudio,
      'Immediate consecutive slide brush must depenetrate without SoundDirector spam'
    );

    // Finish full retraction -> only dismantles (`activeSolid === false`) when returned cleanly to 0px!
    for (let f = 0; f < 180; f++) {
      simT += 1 / 60;
      ctrl.step(1 / 60, bricks, edgePaddle.width);
    }
    assert(
      !ctrl.isSolidActive() && ctrl.getWallState() === 'inactive' && ctrl.getLeftWallX(500) === 0,
      'Wall must dismantle cleanly only once fully returned to 0px'
    );
    summary.push('7. IshtarWallController (sempre material entrada→recuo, bola 1600px/s anti-arremesso, paddle na borda e anti-spam): OK');
  }

  return { passed: summary.length, summary };
}
