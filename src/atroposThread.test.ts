import {
  ATROPOS_SPARK_LIFE_MS,
  ATROPOS_SPARK_POOL_SIZE,
  ATROPOS_TELEGRAPH_DURATION_MS,
  ATROPOS_TIMER_DURATION_MS,
  ATROPOS_VFX_DURATION_MS,
  AtroposThreadController,
} from './atroposThread';
import type { Brick } from './types';

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

function makeBrick(id: number, hp: number, kind: Brick['kind'] = 'bronze'): Brick {
  return {
    id,
    col: id % 12,
    row: 0,
    x: 40 + id * 45,
    y: 120,
    width: 34,
    height: 22,
    kind,
    hp,
    maxHp: hp,
    color: '#c47c3e',
    accent: '#ffd39e',
    points: 200,
    hitFlash: 0,
  };
}

const ctrl = new AtroposThreadController();
const initialSlotRefs = ctrl.particlePool.slots.map((s) => s);

// 1) Inactive when 3 destructible bricks exist (+ obsidian ignored)
{
  const bricks = [makeBrick(1, 2), makeBrick(2, 2), makeBrick(3, 1), makeBrick(99, 999, 'obsidian')];
  ctrl.step(5000, 5000, bricks, true, () => {
    throw new Error('Must not fire when 3 destructible bricks remain');
  });
  assert(!ctrl.atroposActive, 'Must stay inactive with 3 destructible bricks');
}

// 2) Activates at 2 destructible bricks (+ obsidian ignored), strikes exactly ONCE at 150ms telegraph,
//    reuses static 10-slot spark pool, and recharges 20s if 2 bricks still survive!
{
  const b1 = makeBrick(1, 2);
  const b2 = makeBrick(2, 2);
  const bricks = [b1, b2, makeBrick(99, 999, 'obsidian')];

  let hits = 0;
  let lastStruckId = -1;
  const onStrike = (target: Brick) => {
    hits++;
    lastStruckId = target.id;
    target.hp -= 1;
  };

  // Advance 19.9s -> still counting, no hit yet
  ctrl.step(19900, 19900, bricks, true, onStrike, () => 0.1);
  assert(ctrl.atroposActive && !ctrl.vfxActive && hits === 0, 'Must still be counting at 19.9s');

  // Complete 20.0s -> enters 0..150ms telegraph (still 0 hits until 150ms!)
  ctrl.step(150, 20050, bricks, true, onStrike, () => 0.1);
  assert(ctrl.vfxActive && !ctrl.hitApplied && hits === 0, 'Telegraph phase must precede strike');

  // Step through 150ms -> single-frame exact strike!
  ctrl.step(160, 20210, bricks, true, onStrike, () => 0.1);
  assert(hits === 1 && lastStruckId === 1 && b1.hp === 1, `Expected single hit on b1, got hits=${hits}, id=${lastStruckId}`);
  assert(ctrl.particlePool.activeCount === ATROPOS_SPARK_POOL_SIZE, 'Must emit 10 pooled sparks');
  assert(
    ctrl.particlePool.slots.every((s, idx) => s === initialSlotRefs[idx]),
    'Particle pool must reuse exact pre-allocated slot references (zero GC)'
  );
  // Both bricks still survive (hp=1, hp=2) -> 20s recharge timer restarted!
  assert(
    ctrl.atroposActive && ctrl.atroposRemainingMs === ATROPOS_TIMER_DURATION_MS,
    'Must recharge immediately to 20s when 2 bricks still survive'
  );

  // Finish remaining VFX + spark decay (no double-hit!)
  ctrl.step(ATROPOS_VFX_DURATION_MS, 20560, bricks, true, onStrike, () => 0.1);
  ctrl.step(ATROPOS_SPARK_LIFE_MS, 20810, bricks, true, onStrike, () => 0.1);
  assert(hits === 1 && !ctrl.vfxActive && ctrl.particlePool.activeCount === 0, 'No double-hit and sparks must expire cleanly');
}

// 3) Seamless continuation from 2 bricks -> 1 brick (timer must NOT reset!), then strikes the last 1 brick!
{
  ctrl.reset();
  const b1 = makeBrick(10, 1);
  const b2 = makeBrick(11, 2);
  const bricks = [b1, b2];
  let hits = 0;

  // Count 12s with 2 bricks
  ctrl.step(12000, 12000, bricks, true, () => hits++);
  assert(ctrl.atroposActive && Math.abs(ctrl.atroposRemainingMs - 8000) < 1, 'Expected 8s remaining after 12s');

  // Player destroys b1 manually -> drops from 2 bricks to 1 brick; timer MUST continue seamlessly from 8s!
  bricks.splice(0, 1);
  ctrl.step(7500, 19500, bricks, true, () => hits++);
  assert(ctrl.atroposActive && Math.abs(ctrl.atroposRemainingMs - 500) < 1, 'Timer must continue seamlessly at 1 brick');

  // Final 500ms triggers telegraph on the last surviving brick (b2)
  ctrl.step(600, 20100, bricks, true, () => hits++);
  assert(ctrl.vfxActive && ctrl.targetBrickId === 11, 'Must target the single remaining brick');

  // Strike at 150ms -> b2 drops from 2 HP -> 1 HP -> still 1 brick left -> recharges 20s!
  ctrl.step(ATROPOS_TELEGRAPH_DURATION_MS + 10, 20260, bricks, true, (b) => {
    hits++;
    b.hp -= 1;
  });
  assert(hits === 1 && b2.hp === 1, 'Single remaining brick must take 1 hit');
  assert(ctrl.atroposActive && ctrl.atroposRemainingMs === ATROPOS_TIMER_DURATION_MS, 'Must recharge 20s while 1 brick still survives');

  // Finish VFX, wait 20s, strike fatal blow -> 0 bricks left -> timer clears immediately!
  ctrl.step(ATROPOS_VFX_DURATION_MS, 20610, bricks, true, () => hits++);
  ctrl.step(ATROPOS_TIMER_DURATION_MS, 40610, bricks, true, () => hits++);
  ctrl.step(ATROPOS_TELEGRAPH_DURATION_MS + 10, 40770, bricks, true, (b) => {
    hits++;
    b.hp -= 1;
    bricks.splice(0, 1);
  });
  assert(hits === 2 && bricks.length === 0 && !ctrl.atroposActive, 'Must clear & stop once 0 destructible bricks remain');

  // Simulate STAGE_ENDING calling stepVisualDecay (instead of step) -> beam/flash & sparks MUST vanish cleanly!
  assert(ctrl.vfxActive, 'Impact fade should still be running right after fatal strike');
  ctrl.stepVisualDecay(ATROPOS_VFX_DURATION_MS);
  ctrl.stepVisualDecay(ATROPOS_SPARK_LIFE_MS);
  assert(
    !ctrl.vfxActive && ctrl.particlePool.activeCount === 0,
    'stepVisualDecay during STAGE_ENDING must completely clear beam, flash, and sparks'
  );
}

console.log('ALL ATROPOS THREAD (ZERO-GC, 1-2 BRICKS, 20S RECHARGE) TESTS PASSED');
