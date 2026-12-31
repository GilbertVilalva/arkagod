import {
  computeAdaptiveDropParams,
  createAttemptDropProfile,
  isPositivePowerUp,
  rollAdaptivePowerUpType,
} from './adaptiveDrops';
import { buildLevelBricks, GEOMETRIC_LAYOUT_LIBRARY, GRID_COLS, isValidBrickChar } from './levels';
import {
  analyzeLayoutDifficulty,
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
  const tableRows: string[] = [];
  for (const s of sampleSeeds) {
    let call = 0;
    const detRng = () => ((s + call++ * 0.13) % 1);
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

    tableRows.push(
      `bias=${prof.attemptLuckBias >= 0 ? '+' : ''}${(prof.attemptLuckBias * 100).toFixed(1)}% | cap=${Math.round(prof.regularChanceCap * 100)}% | pos=${Math.round(prof.initialPositiveShare * 100)}%->${Math.round(prof.maxPositiveShare * 100)}% | pity=${prof.pityWindowSec}s(${Math.round(prof.pityPositiveBoost * 100)}%) | cd=${prof.initialCooldownSec}s->${prof.minCooldownSec}s`
    );
  }
  console.log('=== DROP VARIANCE TABLE ===\n' + tableRows.join('\n'));

  // Negative drops must remain genuinely rollable even in late runs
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
// 2. AUDIT ALL 5 GEOMETRIC ARCHETYPES IN GEOMETRIC_LAYOUT_LIBRARY
// =========================================================
{
  const families = new Set(GEOMETRIC_LAYOUT_LIBRARY.map((t) => t.archetype));
  for (const req of [
    'l_corridor_core',
    'diagonal_ramp',
    'three_pillars',
    'organic_silhouette',
    'offset_zigzag',
  ] as const) {
    assert(families.has(req), `Missing required geometric archetype: ${req}`);
  }
  for (const tpl of GEOMETRIC_LAYOUT_LIBRARY) {
    const reach = validateLayoutReachability(tpl.layout);
    assert(
      reach.valid,
      `Template ${tpl.id} failed BFS reachability (unreachable=${reach.unreachableCount}, maxRowO=${reach.maxObsidianInRow})`
    );
  }
  console.log(`=== GEOMETRIC LIBRARY: ${GEOMETRIC_LAYOUT_LIBRARY.length} templates across 5 archetypes (100% BFS reachable) ===`);
}

// =========================================================
// 3. AUDIT ALL 331 STAGES (GRÉCIA 100, MESOPOTÂMIA 110, AETHEL 121)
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

  const archCounts: Record<StagePacingArchetype, number> = {
    swarm: 0,
    funnel: 0,
    fortress: 0,
    breather: 0,
  };
  let geometryDrivenCount = 0;
  let sawtoothDrops = 0;
  let prevTotalHp = -1;

  for (const lvl of phases) {
    grandTotalStages++;
    const pNum = lvl.phaseNumber ?? 1;
    const arch = resolvePhaseArchetype(world.id, pNum, lvl.blockIndex);
    const prof = getPhaseDifficultyProfile(world.id, pNum, expected.total, lvl.blockIndex);
    archCounts[arch]++;
    if (prof.geometryDriven) geometryDrivenCount++;

    assert(lvl.layout.length >= 5 && lvl.layout.length <= 11, `${lvl.stageId}: rows out of range (${lvl.layout.length})`);
    for (const row of lvl.layout) {
      assert(row.length === GRID_COLS, `${lvl.stageId}: row width must be 12, got ${row.length}`);
      for (const ch of row) {
        assert(ch === '.' || isValidBrickChar(ch), `${lvl.stageId}: invalid brick char '${ch}'`);
      }
    }

    const m = analyzeLayoutDifficulty(lvl.layout);
    grandTotalUnreachable += m.unreachableCount;
    if (m.obsidianCount > grandMaxObsidian) grandMaxObsidian = m.obsidianCount;

    assert(
      m.isReachable && m.unreachableCount === 0,
      `${lvl.stageId}: SOFTLOCK DETECTED (${m.unreachableCount} unreachable bricks)`
    );
    assert(m.obsidianCount <= 8 && m.maxObsidianInRow <= 6, `${lvl.stageId}: obsidian guardrail exceeded (total=${m.obsidianCount}, row=${m.maxObsidianInRow})`);

    const built = buildLevelBricks(lvl, 450, 76);
    const maxBottom = Math.max(...built.map((br) => br.y + br.height));
    assert(maxBottom <= 360, `${lvl.stageId}: bricks extend too low (${maxBottom}px)`);

    // Archetype fidelity assertions
    if (arch === 'funnel') {
      assert(
        m.destructibleCount >= 22 && m.destructibleCount <= 44,
        `${lvl.stageId} (funnel): expected ~24–42 destructible bricks, got ${m.destructibleCount}`
      );
      assert(
        m.obsidianCount >= 2,
        `${lvl.stageId} (funnel): expected O-brick funnel shielding, got ${m.obsidianCount}`
      );
    } else if (arch === 'swarm') {
      assert(
        m.hp4Count === 0 && m.hp5Count === 0,
        `${lvl.stageId} (swarm): swarm must not contain 4–5 HP armor sponges`
      );
      assert(
        m.hp1Count / Math.max(1, m.destructibleCount) >= 0.65,
        `${lvl.stageId} (swarm): expected dominant 1-HP ratio, got ${m.hp1Count}/${m.destructibleCount}`
      );
    } else if (arch === 'breather') {
      assert(m.obsidianCount === 0, `${lvl.stageId} (breather): breathers must stay open (0 obsidian)`);
      assert(m.destructibleCount <= 48, `${lvl.stageId} (breather): breathers must stay open (<=48 bricks), got ${m.destructibleCount}`);
    }

    if (prevTotalHp > 0 && m.totalHp < prevTotalHp) {
      sawtoothDrops++;
    }
    prevTotalHp = m.totalHp;
  }

  const geoPct = Math.round((geometryDrivenCount / phases.length) * 100);
  assert(
    geoPct >= 35,
    `${world.id}: expected >=35% geometry/angle-driven stages, got ${geoPct}%`
  );
  assert(
    sawtoothDrops >= Math.floor(phases.length * 0.35),
    `${world.id}: expected true sawtooth rhythm (frequent dips after peaks), got only ${sawtoothDrops} dips`
  );

  console.log(
    `[${world.id.toUpperCase()} (${phases.length})] Swarm=${archCounts.swarm} | Funnel=${archCounts.funnel} | Fortress=${archCounts.fortress} | Breather=${archCounts.breather} | GeometryDriven=${geoPct}% | SawtoothDips=${sawtoothDrops}`
  );
}

assert(
  grandTotalStages === 331 && grandTotalUnreachable === 0,
  `Expected 331 reachable stages with 0 softlocks, got ${grandTotalStages} stages, ${grandTotalUnreachable} unreachable`
);

console.log(
  `ALL 331 STAGES AUDITED: 0 SOFTLOCKS (0 UNREACHABLE BRICKS), MAX OBSIDIAN=${grandMaxObsidian}/STAGE`
);
