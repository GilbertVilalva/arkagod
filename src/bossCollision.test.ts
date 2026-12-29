import { BOSS_CONTACT_DEBOUNCE_SEC, solveBossSolidCollision } from './bossCollision';
import {
  computeConcaveArcGeometry,
  computeIrisLayoutZones,
  deflectBallByConcaveArc,
  validateIrisLayoutZones,
} from './irisBoss';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

export function runBossCollisionAndConcaveArcTests(): { passed: number; summary: string[] } {
  const summary: string[] = [];

  // 1) Extreme High-Speed Swept CCD Test (1800 px/s & 2400 px/s — ZERO pass-through, strictly 1 hit!)
  const bossRect = { left: 164, right: 286, top: 47, bottom: 145 };
  for (const extremeSpeed of [1800, 2400]) {
    const debounceMap: Record<number, number> = {};
    let segmentInvuln = 0;
    let ballX = 225;
    let ballY = 210;
    let ballVx = 0;
    let ballVy = -extremeSpeed;
    const radius = 10;
    const dt = 0.04; // worst-case frame delta (72px–96px jump per frame!)
    let totalDamageHits = 0;
    let nowSec = 1.0;

    // Simulate 15 frames of a full pass into the boss and rebound away
    for (let frame = 0; frame < 15; frame++) {
      const prevX = ballX;
      const prevY = ballY;
      const nextX = ballX + ballVx * dt;
      const nextY = ballY + ballVy * dt;

      const res = solveBossSolidCollision(
        {
          ballId: 1,
          prevX,
          prevY,
          nextX,
          nextY,
          vx: ballVx,
          vy: ballVy,
          radius,
          speed: extremeSpeed,
        },
        bossRect,
        debounceMap,
        segmentInvuln,
        nowSec,
        BOSS_CONTACT_DEBOUNCE_SEC
      );

      ballX = res.resolvedX;
      ballY = res.resolvedY;
      ballVx = res.resolvedVx;
      ballVy = res.resolvedVy;

      if (res.collided) {
        // Ball MUST NEVER pass above/through the boss or sit trapped inside!
        assert(
          ballY >= bossRect.bottom + radius,
          `Ball tunneled/stuck inside boss at speed ${extremeSpeed}: ballY=${ballY}`
        );
        assert(ballVy > 0, `Velocity must reflect outward downward, got vy=${ballVy}`);
        assert(
          Math.abs(Math.hypot(ballVx, ballVy) - extremeSpeed) < 1e-3,
          'Exact ball speed must be preserved on solid bounce'
        );
      }
      if (res.shouldApplyDamage) {
        totalDamageHits += 1;
        segmentInvuln = BOSS_CONTACT_DEBOUNCE_SEC;
      }

      segmentInvuln = Math.max(0, segmentInvuln - dt);
      nowSec += dt;
    }

    assert(
      totalDamageHits === 1,
      `Expected strictly 1 hit on single extreme-speed (${extremeSpeed}px/s) pass, got ${totalDamageHits}`
    );
  }
  summary.push('1. Swept CCD em velocidade extrema (1800 e 2400 px/s): 0 pass-through e exatamente 1 hit: OK');

  // 2) Contact Debounce / Segment Invulnerability Frame (0.10s) blocks double hits within window
  const debounceMap2: Record<number, number> = {};
  const firstHit = solveBossSolidCollision(
    {
      ballId: 7,
      prevX: 225,
      prevY: 162,
      nextX: 225,
      nextY: 138,
      vx: 0,
      vy: -600,
      radius: 10,
      speed: 600,
    },
    bossRect,
    debounceMap2,
    0,
    2.0,
    BOSS_CONTACT_DEBOUNCE_SEC
  );
  assert(firstHit.collided && firstHit.shouldApplyDamage, 'First valid contact must apply damage');

  // Immediate second contact 0.04s later (inside 0.10s debounce window) -> reflects solidly, ZERO extra damage!
  const secondHitInsideWindow = solveBossSolidCollision(
    {
      ballId: 7,
      prevX: 225,
      prevY: 160,
      nextX: 225,
      nextY: 140,
      vx: 0,
      vy: -600,
      radius: 10,
      speed: 600,
    },
    bossRect,
    debounceMap2,
    0.06,
    2.04,
    BOSS_CONTACT_DEBOUNCE_SEC
  );
  assert(
    secondHitInsideWindow.collided && !secondHitInsideWindow.shouldApplyDamage,
    'Second contact inside 0.10s i-frame must reflect solidly with 0 extra damage'
  );

  // Fresh contact after 0.12s -> permitted!
  const thirdHitAfterWindow = solveBossSolidCollision(
    {
      ballId: 7,
      prevX: 225,
      prevY: 160,
      nextX: 225,
      nextY: 140,
      vx: 0,
      vy: -600,
      radius: 10,
      speed: 600,
    },
    bossRect,
    debounceMap2,
    0,
    2.12,
    BOSS_CONTACT_DEBOUNCE_SEC
  );
  assert(
    thirdHitAfterWindow.collided && thirdHitAfterWindow.shouldApplyDamage,
    'Contact after debounce expires must register 1 fresh hit'
  );
  summary.push('2. Debounce / i-frame de contato (0.10s) impede multi-hit e libera novo contato após janela: OK');

  // 3) Concave Rainbow Refraction Arc layout clearance & normal-guided deflection tests
  const zones = computeIrisLayoutZones(800);
  const arc = computeConcaveArcGeometry(450, 800);
  assert(
    arc.topY > zones.blocksBottom,
    `Concave arc topY (${arc.topY}) must stay below blocksZone.bottom (${zones.blocksBottom})`
  );
  assert(
    arc.bottomY < zones.paddleTop,
    `Concave arc bottomY (${arc.bottomY}) must stay above paddleZone.top (${zones.paddleTop})`
  );
  const layoutCheck = validateIrisLayoutZones(
    800,
    { top: 20, bottom: 172 },
    { top: 246, bottom: 371 },
    25,
    { top: arc.topY, bottom: arc.bottomY }
  );
  assert(layoutCheck.valid, `Concave arc layout validation failed: ${layoutCheck.reason}`);

  // Verify upward dome / bridge orientation (`∩`: center peak Y is HIGHER/SMALLER than flank tip Y!)
  const peakY = arc.centerY - arc.radius;
  const tipY = arc.centerY - arc.radius * Math.cos(arc.halfSpanRad);
  assert(
    peakY < tipY - 25,
    `Rainbow bridge must arch upward (∩): peakY(${peakY}) must be above tipY(${tipY})`
  );

  // Test left flank, center peak (-π/2), and right flank deflections
  const testAngles = [
    arc.startAngle + 0.08,
    -Math.PI / 2,
    arc.endAngle - 0.08,
  ];
  for (const ang of testAngles) {
    const px = arc.centerX + Math.cos(ang) * arc.radius;
    const py = arc.centerY + Math.sin(ang) * arc.radius;
    const speed = 430;
    const defl = deflectBallByConcaveArc(px, py, 0, -speed, 10, speed, arc, 16, 12, 18, 0.42);
    assert(defl.refracted, `Ball on rainbow bridge angle ${ang.toFixed(2)} must refract`);
    assert(defl.normalY < 0, `Dome outward normal must point upward (normalY=${defl.normalY})`);
    assert(
      Math.abs(Math.hypot(defl.vx, defl.vy) - speed) < 1e-3,
      'Rainbow bridge deflection must preserve exact ball speed'
    );
    assert(defl.vy < 0 && Math.abs(defl.vy) >= speed * 0.42, 'Zero horizontal loop guarantee failed');
    assert(Math.abs(defl.vx) > 40, 'Rainbow bridge must visibly deflect ball angle');
  }
  summary.push('3. Arco em Cúpula (∩) de Íris: pico no centro, extremidades baixas e normal invertida OK');

  return { passed: summary.length, summary };
}
