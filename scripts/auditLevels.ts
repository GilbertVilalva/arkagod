import {
  ALL_GEOMETRIC_ARCHETYPES,
  buildLevelBricks,
  GEOMETRIC_LAYOUT_LIBRARY,
  GRID_COLS,
  isValidBrickChar,
  type GeometricArchetypeId,
} from '../src/levels';
import {
  analyzeLayoutDifficulty,
  buildPantheonPhasePlan,
  computeGridHashes,
  STAGE_BUILD_VERSION,
  validateLayoutReachability,
  type StagePacingArchetype,
} from '../src/stageDifficulty';
import type { WorldDef } from '../src/types';
import { AETHEL_WORLD } from '../src/worlds/aethel';
import { MESOPOTAMIA_WORLD } from '../src/worlds/mesopotamia';
import { ZEUS_WORLD } from '../src/worlds/zeus';

const MIN_TEMPLATE_REPEAT_GAP = 12;
const MAX_CONSECUTIVE_ARCHETYPE = 2;
const MAX_OBSIDIAN_PER_STAGE = 8;
const MAX_OBSIDIAN_PER_ROW = 6;
const MIN_GEOMETRY_DRIVEN_PCT = 35;

interface AuditFailure {
  worldId: string;
  stage: string;
  reason: string;
}

const failures: AuditFailure[] = [];

function fail(worldId: string, stage: string, reason: string): void {
  failures.push({ worldId, stage, reason });
}

// 1. Validate base 13-archetype catalog
{
  const catalogArchetypes = new Set(GEOMETRIC_LAYOUT_LIBRARY.map((t) => t.archetype));
  for (const arch of ALL_GEOMETRIC_ARCHETYPES) {
    if (!catalogArchetypes.has(arch)) {
      fail('catalog', arch, `Archetype '${arch}' has 0 templates in GEOMETRIC_LAYOUT_LIBRARY`);
    }
  }
  for (const tpl of GEOMETRIC_LAYOUT_LIBRARY) {
    const reach = validateLayoutReachability(tpl.layout);
    if (!reach.valid) {
      fail(
        'catalog',
        tpl.id,
        `Template failed BFS/O check (unreachable=${reach.unreachableCount}, obs=${reach.obsidianCount}, rowO=${reach.maxObsidianInRow})`
      );
    }
  }
}

const WORLDS: Array<{ world: WorldDef; expectedTotal: number }> = [
  { world: ZEUS_WORLD, expectedTotal: 100 },
  { world: MESOPOTAMIA_WORLD, expectedTotal: 110 },
  { world: AETHEL_WORLD, expectedTotal: 121 },
];

const coverageByWorld: Record<string, Record<GeometricArchetypeId, number>> = {};
const pacingByWorld: Record<string, Record<StagePacingArchetype, number>> = {};
let totalStagesAudited = 0;
let totalCanonicalCollisions = 0;
let totalMaterialCollisions = 0;
let totalWindowViolations = 0;
let totalStreakViolations = 0;
let totalSoftlocks = 0;
let totalObsidianViolations = 0;

for (const { world, expectedTotal } of WORLDS) {
  const phases = world.levels.filter((l) => l.encounterKind === 'phase');
  if (phases.length !== expectedTotal) {
    fail(world.id, 'count', `Expected ${expectedTotal} regular phases, got ${phases.length}`);
  }

  const plan = buildPantheonPhasePlan(world.id, expectedTotal);
  const seenCanonical = new Map<string, number>();
  const seenMaterial = new Map<string, number>();
  const lastSeenTemplateAt = new Map<string, number>();

  const archCounts = {} as Record<GeometricArchetypeId, number>;
  for (const a of ALL_GEOMETRIC_ARCHETYPES) archCounts[a] = 0;
  const paceCounts: Record<StagePacingArchetype, number> = {
    swarm: 0,
    funnel: 0,
    fortress: 0,
    breather: 0,
  };

  let prevArch1: GeometricArchetypeId | null = null;
  let prevArch2: GeometricArchetypeId | null = null;
  let geometryDrivenCount = 0;

  for (let idx = 0; idx < phases.length; idx++) {
    totalStagesAudited++;
    const lvl = phases[idx];
    const phaseNumber = lvl.phaseNumber ?? idx + 1;
    const planned = plan[phaseNumber - 1];

    // Grid integrity
    if (lvl.layout.length < 5 || lvl.layout.length > 10) {
      fail(world.id, lvl.stageId, `Row count out of range: ${lvl.layout.length}`);
    }
    for (const row of lvl.layout) {
      if (row.length !== GRID_COLS) {
        fail(world.id, lvl.stageId, `Row width !== ${GRID_COLS}: ${row.length}`);
      }
      for (const ch of row) {
        if (ch !== '.' && !isValidBrickChar(ch)) {
          fail(world.id, lvl.stageId, `Invalid brick char '${ch}'`);
        }
      }
    }

    // Canonical hash collision audit (includes flipX, flipY, flipXY on trimmed bounding box!)
    const hashes = computeGridHashes(lvl.layout);
    const prevCanonPhase = seenCanonical.get(hashes.canonicalSymmetryHash);
    if (prevCanonPhase !== undefined) {
      totalCanonicalCollisions++;
      fail(
        world.id,
        lvl.stageId,
        `Canonical symmetry collision: Phase ${phaseNumber} === Phase ${prevCanonPhase} (hash=${hashes.canonicalSymmetryHash})`
      );
    } else {
      seenCanonical.set(hashes.canonicalSymmetryHash, phaseNumber);
    }

    const prevMatPhase = seenMaterial.get(hashes.materialHash);
    if (prevMatPhase !== undefined) {
      totalMaterialCollisions++;
      fail(
        world.id,
        lvl.stageId,
        `Material hash collision: Phase ${phaseNumber} === Phase ${prevMatPhase} (hash=${hashes.materialHash})`
      );
    } else {
      seenMaterial.set(hashes.materialHash, phaseNumber);
    }

    // Sliding window anti-repetition check (templateId gap >= 12)
    const lastTplPhase = lastSeenTemplateAt.get(planned.templateId);
    if (lastTplPhase !== undefined && phaseNumber - lastTplPhase <= MIN_TEMPLATE_REPEAT_GAP) {
      totalWindowViolations++;
      fail(
        world.id,
        lvl.stageId,
        `Template '${planned.templateId}' repeated too soon: Phase ${lastTplPhase} -> Phase ${phaseNumber} (gap=${phaseNumber - lastTplPhase})`
      );
    }
    lastSeenTemplateAt.set(planned.templateId, phaseNumber);

    // Consecutive archetype check (< 3 consecutive)
    if (prevArch1 === planned.archetype && prevArch2 === planned.archetype) {
      totalStreakViolations++;
      fail(
        world.id,
        lvl.stageId,
        `Archetype '${planned.archetype}' repeated 3+ consecutive times at Phase ${phaseNumber}`
      );
    }
    prevArch2 = prevArch1;
    prevArch1 = planned.archetype;

    archCounts[planned.archetype]++;
    paceCounts[planned.pacing]++;
    if (planned.geometryDriven) geometryDrivenCount++;

    // Reachability (Zero Softlock) & Obsidian Cap check
    const m = analyzeLayoutDifficulty(lvl.layout);
    if (!m.isReachable || m.unreachableCount > 0) {
      totalSoftlocks++;
      fail(world.id, lvl.stageId, `Softlock detected (${m.unreachableCount} unreachable bricks)`);
    }
    if (m.obsidianCount > MAX_OBSIDIAN_PER_STAGE || m.maxObsidianInRow > MAX_OBSIDIAN_PER_ROW) {
      totalObsidianViolations++;
      fail(
        world.id,
        lvl.stageId,
        `Obsidian cap exceeded (total=${m.obsidianCount}, maxRow=${m.maxObsidianInRow})`
      );
    }

    // Vertical clearance check
    const built = buildLevelBricks(lvl, 450, 76);
    const maxBottom = Math.max(...built.map((b) => b.y + b.height));
    if (maxBottom > 360) {
      fail(world.id, lvl.stageId, `Bricks extend below safe zone (${maxBottom}px > 360px)`);
    }
  }

  // Explicit Phase 1 vs Phase 68 non-collision assertion
  const p1 = phases[0];
  const p68 = phases[67];
  const h1 = computeGridHashes(p1.layout);
  const h68 = computeGridHashes(p68.layout);
  if (h1.canonicalSymmetryHash === h68.canonicalSymmetryHash || h1.materialHash === h68.materialHash) {
    fail(world.id, 'p1_vs_p68', `Regression: Phase 1 collides with Phase 68!`);
  }

  // Verify all 13 archetypes are covered in this pantheon
  for (const a of ALL_GEOMETRIC_ARCHETYPES) {
    if (archCounts[a] === 0) {
      fail(world.id, a, `Missing coverage for archetype '${a}' in pantheon ${world.id}`);
    }
  }

  const geoPct = Math.round((geometryDrivenCount / phases.length) * 100);
  if (geoPct < MIN_GEOMETRY_DRIVEN_PCT) {
    fail(world.id, 'geometry_pct', `Geometry-driven stages below ${MIN_GEOMETRY_DRIVEN_PCT}% (${geoPct}%)`);
  }

  coverageByWorld[world.id] = archCounts;
  pacingByWorld[world.id] = paceCounts;
}

// =========================================================
// PRINT AUDIT TABLES
// =========================================================
console.log(`\n=== GODBREAKER LEVEL AUDIT (buildVersion=${STAGE_BUILD_VERSION}) ===`);
console.log(`Catalog: ${GEOMETRIC_LAYOUT_LIBRARY.length} templates across ${ALL_GEOMETRIC_ARCHETYPES.length} archetypes`);

console.log('\n--- 13-ARCHETYPE COVERAGE TABLE ---');
console.log('Archetype            | Grecia (100) | Mesopotamia (110) | Aethel (121) | Total');
console.log('---------------------+--------------+-------------------+--------------+------');
for (const arch of ALL_GEOMETRIC_ARCHETYPES) {
  const g = coverageByWorld.greece?.[arch] ?? 0;
  const m = coverageByWorld.mesopotamia?.[arch] ?? 0;
  const a = coverageByWorld.aethel?.[arch] ?? 0;
  console.log(
    `${arch.padEnd(20)} | ${String(g).padStart(12)} | ${String(m).padStart(17)} | ${String(a).padStart(12)} | ${String(g + m + a).padStart(5)}`
  );
}

console.log('\n--- SAWTOOTH PACING DISTRIBUTION ---');
for (const wId of ['greece', 'mesopotamia', 'aethel']) {
  const p = pacingByWorld[wId];
  console.log(
    `${wId.toUpperCase().padEnd(12)} -> Swarm=${p.swarm} | Funnel=${p.funnel} | Fortress=${p.fortress} | Breather=${p.breather}`
  );
}

console.log('\n--- SAMPLE COMPARISON (GRECIA: Phases 1, 17, 34, 68, 100) ---');
console.log('Phase | Pacing   | Archetype          | Template                 | Bricks | AvgHP | O | CanonicalSymHash');
console.log('------+----------+--------------------+--------------------------+--------+-------+---+-----------------');
const greecePlan = buildPantheonPhasePlan('greece', 100);
for (const pNum of [1, 17, 34, 68, 100]) {
  const rec = greecePlan[pNum - 1];
  console.log(
    `${String(rec.phaseNumber).padStart(5)} | ${rec.pacing.padEnd(8)} | ${rec.archetype.padEnd(18)} | ${rec.templateId.padEnd(24)} | ${String(rec.metrics.destructibleCount).padStart(6)} | ${rec.metrics.avgHp.toFixed(2).padStart(5)} | ${rec.metrics.obsidianCount} | ${rec.hashes.canonicalSymmetryHash}`
  );
}

console.log('\n--- PHASE 1 vs PHASE 68 CHECK ACROSS ALL PANTHEONS ---');
for (const { world, expectedTotal } of WORLDS) {
  const plan = buildPantheonPhasePlan(world.id, expectedTotal);
  const r1 = plan[0];
  const r68 = plan[67];
  console.log(
    `${world.id.toUpperCase().padEnd(12)} | P1=${r1.archetype}/${r1.templateId} (${r1.hashes.canonicalSymmetryHash}) vs P68=${r68.archetype}/${r68.templateId} (${r68.hashes.canonicalSymmetryHash}) => DISTINCT=${r1.hashes.canonicalSymmetryHash !== r68.hashes.canonicalSymmetryHash}`
  );
}

console.log(
  `\nSUMMARY: Stages=${totalStagesAudited} | CanonicalCollisions=${totalCanonicalCollisions} | MaterialCollisions=${totalMaterialCollisions} | WindowViolations=${totalWindowViolations} | StreakViolations=${totalStreakViolations} | Softlocks=${totalSoftlocks} | ObsidianViolations=${totalObsidianViolations}`
);

if (failures.length > 0) {
  console.error(`\nAUDIT FAILED WITH ${failures.length} ERROR(S):`);
  for (const f of failures.slice(0, 30)) {
    console.error(`  [${f.worldId}] ${f.stage}: ${f.reason}`);
  }
  process.exit(1);
}

console.log('AUDIT PASSED: 0 COLLISIONS, 0 SOFTLOCKS, 0 OBSIDIAN VIOLATIONS, 13/13 ARCHETYPES COVERED.');
