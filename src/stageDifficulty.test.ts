import {
  computeAdaptiveDropParams,
  createAttemptDropProfile,
  isPositivePowerUp,
  rollAdaptivePowerUpType,
} from './adaptiveDrops';
import {
  ALL_GEOMETRIC_ARCHETYPES,
  buildLevelBricks,
  GEOMETRIC_LAYOUT_LIBRARY,
  GRID_COLS,
  isValidBrickChar,
  type GeometricArchetypeId,
} from './levels';
import {
  analyzeLayoutDifficulty,
  buildPantheonPhasePlan,
  computeGridHashes,
  getPhaseDifficultyProfile,
  resolvePhaseArchetype,
  validateLayoutReachability,
  type StagePacingArchetype,
} from './stageDifficulty';
import type { WorldDef } from './types';
import { AETHEL_WORLD } from './worlds/aethel';
import { MESOPOTAMIA_WORLD } from './worlds/mesopotamia';
import { ZEUS_WORLD } from './worlds/zeus';

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

// =========================================================
// 1. AUDIT ADAPTIVE DROPS (Attempt Luck Seed, Caps & Cooldowns)
// =========================================================
{
  const sampleSeeds = [0.02, 0.25, 0.5, 0.78, 0.98];
  for (const s of sampleSeeds) {
    let call = 0;
    const detRng = () => (s + call++ * 0.13) % 1;
    const prof = createAttemptDropProfile(detRng);

    assert(
      prof.attemptLuckBias >= -0.08 && prof.attemptLuckBias <= 0.06,
      `attemptLuckBias out of [-0.08, +0.06]: ${prof.attemptLuckBias}`
    );
    assert(
      prof.regularChanceCap >= 0.38 && prof.regularChanceCap <= 0.46,
      `regularChanceCap out of [0.38, 0.46]: ${prof.regularChanceCap}`
    );
    assert(
      prof.pityWindowSec >= 22 && prof.pityWindowSec <= 36,
      `pityWindowSec out of [22, 36]: ${prof.pityWindowSec}`
    );
    assert(
      prof.initialCooldownSec >= 1.8 && prof.initialCooldownSec <= 3.2,
      `initialCooldownSec out of [1.8, 3.2]: ${prof.initialCooldownSec}`
    );
    assert(
      prof.minCooldownSec >= 1.4 && prof.minCooldownSec <= 2.2,
      `minCooldownSec out of [1.4, 2.2]: ${prof.minCooldownSec}`
    );
    assert(
      prof.initialPositiveShare >= 0.6 && prof.initialPositiveShare <= 0.72,
      `initialPositiveShare out of [0.60, 0.72]: ${prof.initialPositiveShare}`
    );
    assert(
      prof.maxPositiveShare >= 0.82 && prof.maxPositiveShare <= 0.86,
      `maxPositiveShare out of [0.82, 0.86]: ${prof.maxPositiveShare}`
    );

    const early = computeAdaptiveDropParams({
      baseDropChance: 0.12,
      baseMaxDrops: 6,
      stageElapsedSec: 10,
      secSinceLastPositiveDrop: 6,
      bricksSinceLastDrop: 3,
      attemptProfile: prof,
    });
    const late = computeAdaptiveDropParams({
      baseDropChance: 0.12,
      baseMaxDrops: 6,
      stageElapsedSec: 160,
      secSinceLastPositiveDrop: prof.pityWindowSec + 2,
      bricksSinceLastDrop: 12,
      attemptProfile: prof,
    });
    assert(late.effectiveDropChance <= prof.regularChanceCap, 'Regular drop chance must respect attempt cap');
    assert(early.positiveShare >= 0.6 && early.positiveShare <= 0.72, 'Early positive share must stay in 60%..72%');
    assert(late.positiveShare <= 0.92, 'Late pity positive share must never lock at 100%');
  }

  let negSeen = 0;
  for (let i = 0; i < 100; i++) {
    const pick = rollAdaptivePowerUpType(
      [
        { type: 'multiball', weight: 50 },
        { type: 'shrink', weight: 50 },
      ],
      0.84,
      () => i / 100
    );
    if (!isPositivePowerUp(pick)) negSeen++;
  }
  assert(negSeen === 16, `Expected 16% negative drops at 0.84 share, got ${negSeen}%`);
}

// =========================================================
// 2. AUDIT CANONICAL SYMMETRY HASH (Detects flipX, flipY, flipXY!)
// =========================================================
{
  const a = [
    'G...........',
    'GG..........',
    'GGG.........',
    '....AAA.....',
    '.....AA.....',
  ];
  const aFlipX = a.map((r) => r.split('').reverse().join(''));
  const aFlipY = [...a].reverse();
  const aFlipXY = [...aFlipX].reverse();
  const hA = computeGridHashes(a);
  const hX = computeGridHashes(aFlipX);
  const hY = computeGridHashes(aFlipY);
  const hXY = computeGridHashes(aFlipXY);
  assert(
    hA.canonicalSymmetryHash === hX.canonicalSymmetryHash &&
      hA.canonicalSymmetryHash === hY.canonicalSymmetryHash &&
      hA.canonicalSymmetryHash === hXY.canonicalSymmetryHash,
    'canonicalSymmetryHash must equate norm, flipX, flipY, and flipXY'
  );
}

// =========================================================
// 3. AUDIT ALL 13 GEOMETRIC ARCHETYPES IN GEOMETRIC_LAYOUT_LIBRARY
// =========================================================
{
  assert(ALL_GEOMETRIC_ARCHETYPES.length === 13, `Expected 13 archetypes, got ${ALL_GEOMETRIC_ARCHETYPES.length}`);
  const families = new Set(GEOMETRIC_LAYOUT_LIBRARY.map((t) => t.archetype));
  for (const req of ALL_GEOMETRIC_ARCHETYPES) {
    assert(families.has(req), `Missing required geometric archetype: ${req}`);
  }
  for (const tpl of GEOMETRIC_LAYOUT_LIBRARY) {
    const reach = validateLayoutReachability(tpl.layout);
    assert(
      reach.valid,
      `Template ${tpl.id} failed BFS reachability (unreachable=${reach.unreachableCount}, obs=${reach.obsidianCount}, rowO=${reach.maxObsidianInRow})`
    );
  }
}

// =========================================================
// 4. AUDIT ALL 331 STAGES (GRÉCIA 100, MESOPOTÂMIA 110, AETHEL 121)
//    - 0 canonicalSymmetryHash & 0 materialHash collisions
//    - Explicit Phase 1 !== Phase 68 check
//    - >= 12-phase templateId repeat window
//    - < 3 consecutive identical archetypes
//    - All 13 archetypes covered per pantheon
//    - 0 BFS softlocks & obsidian caps
// =========================================================
const EXPECTED_PHASE_COUNTS: Record<string, { total: number; perBlock: number[] }> = {
  greece: { total: 100, perBlock: [20, 20, 20, 20, 20] },
  mesopotamia: { total: 110, perBlock: [22, 22, 22, 22, 22] },
  aethel: { total: 121, perBlock: [24, 24, 24, 24, 25] },
};

const WORLDS_TO_CHECK: WorldDef[] = [ZEUS_WORLD, MESOPOTAMIA_WORLD, AETHEL_WORLD];
let grandTotalStages = 0;
let grandTotalUnreachable = 0;
let grandMaxObsidian = 0;

for (const world of WORLDS_TO_CHECK) {
  const phases = world.levels.filter((l) => l.encounterKind === 'phase');
  const expected = EXPECTED_PHASE_COUNTS[world.id];
  assert(
    phases.length === expected.total,
    `${world.id}: expected ${expected.total} regular phases, got ${phases.length}`
  );
  const actualPerBlock = [1, 2, 3, 4, 5].map((b) => phases.filter((p) => p.blockIndex === b).length);
  assert(
    actualPerBlock.join(',') === expected.perBlock.join(','),
    `${world.id}: expected equitable block split [${expected.perBlock.join(',')}], got [${actualPerBlock.join(',')}]`
  );

  const plan = buildPantheonPhasePlan(world.id, expected.total);
  const seenCanon = new Map<string, number>();
  const seenMat = new Map<string, number>();
  const lastTplAt = new Map<string, number>();
  const seenArchetypes = new Set<GeometricArchetypeId>();

  const paceCounts: Record<StagePacingArchetype, number> = {
    swarm: 0,
    funnel: 0,
    fortress: 0,
    breather: 0,
  };
  let geometryDrivenCount = 0;
  let sawtoothDrops = 0;
  let prevTotalHp = -1;
  let prevA1: GeometricArchetypeId | null = null;
  let prevA2: GeometricArchetypeId | null = null;

  for (const lvl of phases) {
    grandTotalStages++;
    const pNum = lvl.phaseNumber ?? 1;
    const rec = plan[pNum - 1];
    const pacing = resolvePhaseArchetype(world.id, pNum, lvl.blockIndex);
    const prof = getPhaseDifficultyProfile(world.id, pNum, expected.total, lvl.blockIndex);
    paceCounts[pacing]++;
    seenArchetypes.add(rec.archetype);
    if (prof.geometryDriven) geometryDrivenCount++;

    assert(lvl.layout.length >= 5 && lvl.layout.length <= 10, `${lvl.stageId}: rows out of range (${lvl.layout.length})`);
    for (const row of lvl.layout) {
      assert(row.length === GRID_COLS, `${lvl.stageId}: row width must be 12, got ${row.length}`);
      for (const ch of row) {
        assert(ch === '.' || isValidBrickChar(ch), `${lvl.stageId}: invalid brick char '${ch}'`);
      }
    }

    // Strict anti-collision (symmetry + material)
    const hashes = computeGridHashes(lvl.layout);
    assert(
      !seenCanon.has(hashes.canonicalSymmetryHash),
      `${world.id} Phase ${pNum} collided with Phase ${seenCanon.get(hashes.canonicalSymmetryHash)} on canonicalSymmetryHash=${hashes.canonicalSymmetryHash}`
    );
    seenCanon.set(hashes.canonicalSymmetryHash, pNum);

    assert(
      !seenMat.has(hashes.materialHash),
      `${world.id} Phase ${pNum} collided with Phase ${seenMat.get(hashes.materialHash)} on materialHash=${hashes.materialHash}`
    );
    seenMat.set(hashes.materialHash, pNum);

    // Sliding window template repeat guard (>= 12)
    const lastSeen = lastTplAt.get(rec.templateId);
    if (lastSeen !== undefined) {
      assert(
        pNum - lastSeen > 12,
        `${world.id}: template '${rec.templateId}' repeated within window (Phase ${lastSeen} -> ${pNum})`
      );
    }
    lastTplAt.set(rec.templateId, pNum);

    // Consecutive archetype guard (< 3)
    assert(
      !(prevA1 === rec.archetype && prevA2 === rec.archetype),
      `${world.id}: archetype '${rec.archetype}' repeated 3 times in a row at Phase ${pNum}`
    );
    prevA2 = prevA1;
    prevA1 = rec.archetype;

    const m = analyzeLayoutDifficulty(lvl.layout);
    grandTotalUnreachable += m.unreachableCount;
    if (m.obsidianCount > grandMaxObsidian) grandMaxObsidian = m.obsidianCount;

    assert(
      m.isReachable && m.unreachableCount === 0,
      `${lvl.stageId}: SOFTLOCK DETECTED (${m.unreachableCount} unreachable bricks)`
    );
    assert(
      m.obsidianCount <= 8 && m.maxObsidianInRow <= 6,
      `${lvl.stageId}: obsidian guardrail exceeded (total=${m.obsidianCount}, row=${m.maxObsidianInRow})`
    );

    const built = buildLevelBricks(lvl, 450, 76);
    const maxBottom = Math.max(...built.map((br) => br.y + br.height));
    assert(maxBottom <= 360, `${lvl.stageId}: bricks extend too low (${maxBottom}px)`);

    if (pacing === 'funnel') {
      assert(
        m.destructibleCount >= 22 && m.destructibleCount <= 44 && m.obsidianCount >= 2,
        `${lvl.stageId} (funnel): expected 22–44 bricks & >=2 O, got ${m.destructibleCount} bricks, ${m.obsidianCount} O`
      );
    } else if (pacing === 'swarm') {
      assert(m.hp4Count === 0 && m.hp5Count === 0, `${lvl.stageId} (swarm): no 4-5 HP sponges`);
      assert(m.hp1Count / Math.max(1, m.destructibleCount) >= 0.65, `${lvl.stageId} (swarm): dominant 1-HP ratio`);
    } else if (pacing === 'breather') {
      assert(m.obsidianCount === 0 && m.destructibleCount <= 48, `${lvl.stageId} (breather): open layout violated`);
    }

    if (prevTotalHp > 0 && m.totalHp < prevTotalHp) sawtoothDrops++;
    prevTotalHp = m.totalHp;
  }

  // Explicit Phase 1 vs Phase 68 check
  const h1 = computeGridHashes(phases[0].layout);
  const h68 = computeGridHashes(phases[67].layout);
  assert(
    h1.canonicalSymmetryHash !== h68.canonicalSymmetryHash && h1.materialHash !== h68.materialHash,
    `${world.id}: Phase 1 must NEVER equal Phase 68`
  );

  // All 13 archetypes covered
  for (const a of ALL_GEOMETRIC_ARCHETYPES) {
    assert(seenArchetypes.has(a), `${world.id}: missing archetype '${a}'`);
  }

  const geoPct = Math.round((geometryDrivenCount / phases.length) * 100);
  assert(geoPct >= 35, `${world.id}: expected >=35% geometry-driven stages, got ${geoPct}%`);
  assert(sawtoothDrops >= Math.floor(phases.length * 0.35), `${world.id}: expected true sawtooth dips`);
}

assert(
  grandTotalStages === 331 && grandTotalUnreachable === 0,
  `Expected 331 reachable stages with 0 softlocks, got ${grandTotalStages} stages, ${grandTotalUnreachable} unreachable`
);

console.log(
  `stageDifficulty.test.ts PASSED: 331 stages, 13/13 archetypes, 0 collisions (incl. Phase 1 vs 68), 0 softlocks, maxO=${grandMaxObsidian}`
);
