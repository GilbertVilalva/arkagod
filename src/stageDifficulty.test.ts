import { buildLevelBricks, GRID_COLS, isValidBrickChar } from './levels';
import { analyzeLayoutDifficulty } from './stageDifficulty';
import { AETHEL_WORLD } from './worlds/aethel';
import { MESOPOTAMIA_WORLD } from './worlds/mesopotamia';
import { ZEUS_WORLD } from './worlds/zeus';
import type { WorldDef } from './types';

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

const WORLDS_TO_CHECK: WorldDef[] = [ZEUS_WORLD, MESOPOTAMIA_WORLD, AETHEL_WORLD];

const EXPECTED_PHASE_COUNTS: Record<string, { total: number; perBlock: number[] }> = {
  greece: { total: 100, perBlock: [20, 20, 20, 20, 20] },
  mesopotamia: { total: 110, perBlock: [22, 22, 22, 22, 22] },
  aethel: { total: 121, perBlock: [24, 24, 24, 24, 25] },
};

for (const world of WORLDS_TO_CHECK) {
  const phases = world.levels.filter((l) => l.encounterKind === 'phase');
  const expected = EXPECTED_PHASE_COUNTS[world.id];
  assert(
    phases.length === expected.total,
    `${world.id}: expected ${expected.total} regular phases (+10%/pantheon), got ${phases.length}`
  );
  const actualPerBlock = [1, 2, 3, 4, 5].map((b) => phases.filter((p) => p.blockIndex === b).length);
  assert(
    actualPerBlock.join(',') === expected.perBlock.join(','),
    `${world.id}: expected equitable block split [${expected.perBlock.join(',')}], got [${actualPerBlock.join(',')}]`
  );

  const blockStats = [1, 2, 3, 4, 5].map((b) => {
    const inBlock = phases.filter((p) => p.blockIndex === b);
    let sumBricks = 0;
    let sumHp = 0;
    let sumRows = 0;

    for (const lvl of inBlock) {
      assert(lvl.layout.length >= 5 && lvl.layout.length <= 11, `${lvl.stageId}: row count out of range (${lvl.layout.length})`);
      let obsidianTotal = 0;
      for (const row of lvl.layout) {
        assert(row.length === GRID_COLS, `${lvl.stageId}: row width must be 12, got ${row.length}`);
        let rowObs = 0;
        for (const ch of row) {
          assert(ch === '.' || isValidBrickChar(ch), `${lvl.stageId}: invalid brick char '${ch}'`);
          if (ch === 'O') {
            rowObs++;
            obsidianTotal++;
          }
        }
        assert(rowObs <= 4, `${lvl.stageId}: obsidian row wall risk (${rowObs})`);
      }
      assert(obsidianTotal <= 6, `${lvl.stageId}: too many obsidian bricks (${obsidianTotal})`);

      const metrics = analyzeLayoutDifficulty(lvl.layout);
      const built = buildLevelBricks(lvl, 450, 76);
      const maxBottom = Math.max(...built.map((br) => br.y + br.height));
      assert(maxBottom <= 360, `${lvl.stageId}: bricks extend too low (${maxBottom}px)`);

      sumBricks += metrics.destructibleCount;
      sumHp += metrics.totalHp;
      sumRows += metrics.rows;
    }

    return {
      block: b,
      avgRows: Number((sumRows / inBlock.length).toFixed(1)),
      avgBricks: Number((sumBricks / inBlock.length).toFixed(1)),
      avgTotalHp: Number((sumHp / inBlock.length).toFixed(1)),
      avgBrickHp: Number((sumHp / Math.max(1, sumBricks)).toFixed(2)),
    };
  });

  // Strict monotonic growth across Blocks 1 -> 5 in rows, brick count, total HP, and average brick HP!
  for (let i = 1; i < blockStats.length; i++) {
    assert(
      blockStats[i].avgBricks > blockStats[i - 1].avgBricks,
      `${world.id}: Block ${i + 1} avgBricks (${blockStats[i].avgBricks}) must exceed Block ${i} (${blockStats[i - 1].avgBricks})`
    );
    assert(
      blockStats[i].avgTotalHp > blockStats[i - 1].avgTotalHp,
      `${world.id}: Block ${i + 1} avgTotalHp (${blockStats[i].avgTotalHp}) must exceed Block ${i} (${blockStats[i - 1].avgTotalHp})`
    );
    assert(
      blockStats[i].avgBrickHp > blockStats[i - 1].avgBrickHp,
      `${world.id}: Block ${i + 1} avgBrickHp (${blockStats[i].avgBrickHp}) must exceed Block ${i} (${blockStats[i - 1].avgBrickHp})`
    );
  }

  console.log(
    `[${world.id.toUpperCase()}] ` +
      blockStats
        .map(
          (s) =>
            `B${s.block}(rows=${s.avgRows}, bricks=${s.avgBricks}, avgHP=${s.avgBrickHp}, totalHP=${s.avgTotalHp})`
        )
        .join(' -> ')
  );
}

// Explicit regression check for Aethel Phases 81 & 82 (previously had only 22–23 bricks!)
for (const stageId of ['aet_b5_01', 'aet_b5_02']) {
  const lvl = AETHEL_WORLD.levels.find((l) => l.stageId === stageId);
  assert(lvl, `Missing ${stageId}`);
  const m = analyzeLayoutDifficulty(lvl!.layout);
  assert(m.rows >= 10, `${stageId}: expected >= 10 rows, got ${m.rows}`);
  assert(m.destructibleCount >= 90, `${stageId}: expected >= 90 destructible bricks, got ${m.destructibleCount}`);
  assert(m.avgHp >= 2.2, `${stageId}: expected avgHp >= 2.2, got ${m.avgHp}`);
  assert(m.hp4Count + m.hp5Count >= 12, `${stageId}: expected fortified 4/5-HP bricks, got ${m.hp4Count + m.hp5Count}`);
  console.log(
    `[AETHEL ${stageId}] rows=${m.rows}, bricks=${m.destructibleCount}, avgHP=${m.avgHp}, totalHP=${m.totalHp} (1HP:${m.hp1Count} 2HP:${m.hp2Count} 3HP:${m.hp3Count} 4HP:${m.hp4Count} 5HP:${m.hp5Count})`
  );
}

// Verify Greece Phase 1 remains approachable for onboarding
const greeceP1 = ZEUS_WORLD.levels.find((l) => l.stageId === 'gre_b1_01')!;
const g1m = analyzeLayoutDifficulty(greeceP1.layout);
assert(g1m.rows === 5, `Greece P1 should start at 5 rows, got ${g1m.rows}`);
assert(g1m.avgHp <= 1.2, `Greece P1 should stay light on armor, got avgHp=${g1m.avgHp}`);

console.log('ALL STAGE DIFFICULTY PROGRESSION TESTS PASSED');
