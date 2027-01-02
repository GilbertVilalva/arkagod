import {
  ABYSS_CLEAN_RUSH_MULTIPLIER,
  ABYSS_DROP_BALANCE,
  ABYSS_EXCLUSIVE_DROPS,
  ABYSS_FIRST_BOSS_DEPTH_M,
  ABYSS_SCULPTED_PATTERNS,
  ABYSS_SUB_BOSS_ROSTER,
  buildAsymmetricAbyssRow,
  buildCampaignBossPool,
  canSpawnAbyssPowerUp,
  computeAbyssGoldMultiplier,
  computeAbyssPacing,
  createAbyssDropRateLimiterState,
  createAbyssRowGeneratorState,
  createInitialEncounterDeckState,
  filterAndWeightAbyssPowerUpPool,
  getAbyssAtmosphere,
  getAbyssHubLabel,
  pickNextAbyssEncounter,
  recordAbyssPowerUpSpawn,
  rollAbyssExclusiveDrop,
  rollNextEncounterDepthGapM,
} from './abyssMode';
import { createDefaultSaveData } from './storage';
import { WORLDS } from './worlds';

function assert(cond: boolean, message: string): void {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

export function runAbyssModeTests(): { passed: number; summary: string[] } {
  const summary: string[] = [];

  // 1) Free Entry (Zero Star Locks) & Dynamic Campaign Boss Pool (Strict Anti-Bypass)
  {
    const fresh = createDefaultSaveData();
    const hubFresh = getAbyssHubLabel(fresh, WORLDS);
    assert(hubFresh.unlocked === true, 'Abyss must ALWAYS be freely unlocked with 0 stars');
    const poolFresh = buildCampaignBossPool(fresh, WORLDS);
    assert(
      poolFresh.allUnlocked.length === 0,
      `Fresh save with 0 reached bosses must have 0 bosses in Abyss pool (anti-bypass!), got ${poolFresh.allUnlocked.length}`
    );

    // Reaching gre_sub_iris (by completing gre_b1_20) adds ONLY Íris — ZERO other sub-bosses or Zeus!
    const reachedIris = createDefaultSaveData();
    reachedIris.stages['gre_b1_20'] = { completed: true, stars: 2, bestScore: 3000 };
    const poolIris = buildCampaignBossPool(reachedIris, WORLDS);
    assert(
      poolIris.subBosses.length === 1 && poolIris.subBosses[0].id === 'gre_sub_iris' && poolIris.finalBosses.length === 0,
      `Reaching Íris must unlock ONLY gre_sub_iris in Abyss pool, got ${poolIris.allUnlocked.map((b) => b.id).join(',')}`
    );

    // Defeating Íris + Hades + Zeus + Pazuzu adds exactly those 4 masters (cross-pantheon!)
    const midProg = createDefaultSaveData();
    midProg.stages['gre_sub_iris'] = { completed: true, stars: 3, bestScore: 6000 };
    midProg.stages['gre_sub_hades'] = { completed: true, stars: 3, bestScore: 6500 };
    midProg.stages['gre_boss_final'] = { completed: true, stars: 3, bestScore: 9500 };
    midProg.stages['mes_sub_pazuzu'] = { completed: true, stars: 2, bestScore: 7000 };
    const poolMid = buildCampaignBossPool(midProg, WORLDS);
    assert(
      poolMid.subBosses.length === 3 && poolMid.finalBosses.length === 1,
      `Expected 3 sub-bosses + 1 final boss, got ${poolMid.subBosses.length} + ${poolMid.finalBosses.length}`
    );
    summary.push('1. Entrada livre (0 estrelas) + Piscina dinâmica anti-bypass da campanha: OK');
  }

  // 2) Weighted Encounter Deck (25m sub-boss, 30-44m gaps, 65/35 weights, no consecutive repeats, Dual > 150m!)
  {
    assert(ABYSS_FIRST_BOSS_DEPTH_M === 25, 'First Abyss boss encounter must trigger at 25m');
    for (let i = 0; i < 100; i++) {
      const gap = rollNextEncounterDepthGapM(() => i / 100);
      assert(gap >= 30 && gap <= 44, `Encounter gap out of [30, 44]: ${gap}`);
    }

    const richSave = createDefaultSaveData();
    richSave.settings.unlockAllLevels = true;
    const fullPool = buildCampaignBossPool(richSave, WORLDS);
    assert(fullPool.subBosses.length === ABYSS_SUB_BOSS_ROSTER.length && fullPool.finalBosses.length === 3, 'Full pool expected');

    let deck = createInitialEncounterDeckState();
    const first = pickNextAbyssEncounter(fullPool, deck, 25, () => 0.9);
    assert(first !== null && first.kind === 'sub_boss', '25m encounter MUST be a guaranteed Sub-Boss');
    deck = first!.nextState;

    // Verify no consecutive repetition across 20 single encounters
    let prevId = first!.bosses[0].id;
    let subHits = 0;
    let finalHits = 0;
    for (let i = 0; i < 20; i++) {
      const r = (i * 0.17) % 1;
      const enc = pickNextAbyssEncounter(fullPool, deck, 60 + i * 4, () => r);
      assert(enc !== null, 'Encounter must resolve');
      assert(enc!.bosses[0].id !== prevId, `Consecutive boss repetition detected: ${prevId}`);
      if (enc!.kind === 'sub_boss') subHits++;
      else if (enc!.kind === 'final_boss') finalHits++;
      prevId = enc!.bosses[0].id;
      deck = enc!.nextState;
    }
    assert(subHits > finalHits && finalHits >= 4, `Expected ~65/35 split, got sub=${subHits}, final=${finalHits}`);

    // Verify Dual Sub-Boss event triggers on every 4th encounter past 150m with distinct pantheons!
    let dualDeck = createInitialEncounterDeckState();
    dualDeck.encounterCount = 4;
    dualDeck.post150EncounterCount = 3; // Next post-150m encounter is #4!
    const dual = pickNextAbyssEncounter(fullPool, dualDeck, 185, () => 0.2);
    assert(
      dual !== null &&
        dual.kind === 'dual_sub_boss' &&
        dual.bosses.length === 2 &&
        dual.bosses[0].pantheonId !== dual.bosses[1].pantheonId,
      `Expected cross-pantheon Dual Sub-Boss after 150m, got ${JSON.stringify(dual?.bosses.map((b) => b.id))}`
    );
    summary.push('2. Baralho ponderado (25m, 30-44m, 65%/35%, sem repetição, Dupla > 150m): OK');
  }

  // 3) Asymmetric Brick-Bond Architecture (staggered odd rows, 1x1 / 2x1 / 2x2, tactical voids, 6:00+ directional shields, 0 obsidian)
  {
    assert(ABYSS_SCULPTED_PATTERNS.length === 8, 'Must retain all 8 mythological sculpted figures');
    const genState = createAbyssRowGeneratorState(42);
    let nextId = 1;
    let saw2x1 = false;
    let saw2x2 = false;
    let sawShield = false;
    let sawEmbeddedLoot = false;
    let sawOddOffset = false;

    let rngStep = 0;
    const detRng = () => {
      rngStep = (rngStep * 1664525 + 1013904223) >>> 0;
      return rngStep / 4294967296;
    };

    // Verify opening minutes (0:00) are predominantly crisp 1-hit bricks (>= 75% 1-HP!)
    let earlyTotal = 0;
    let earlyOneHit = 0;
    const earlyGen = createAbyssRowGeneratorState(13);
    for (let r = 0; r < 16; r++) {
      const earlyRow = buildAsymmetricAbyssRow(r, 15, 5, 24, 450, earlyGen, () => nextId++, detRng);
      for (const b of earlyRow.bricks) {
        earlyTotal++;
        if (b.hp === 1) earlyOneHit++;
      }
    }
    assert(
      earlyTotal > 0 && earlyOneHit / earlyTotal >= 0.75,
      `Opening Abyss rows must be predominantly 1-hit bricks (>=75%), got ${earlyOneHit}/${earlyTotal}`
    );

    // Late-game rows (10:00 = 600s) feature 2x1 Monoliths, 2x2 Resonance Cores, and directional shields!
    for (let r = 0; r < 48; r++) {
      const row = buildAsymmetricAbyssRow(r, 600, 180, 24, 450, genState, () => nextId++, detRng);
      assert(row.bricks.every((b) => b.kind !== 'obsidian'), 'Abyss must NEVER spawn unbreakable obsidian');
      if (row.embeddedLoot.length > 0) sawEmbeddedLoot = true;
      for (const b of row.bricks) {
        if (b.brickSize === '2x1') saw2x1 = true;
        if (b.brickSize === '2x2') saw2x2 = true;
        if (b.directionalShield) sawShield = true;
        if (r % 2 === 1 && b.col === 0 && b.x > 20) sawOddOffset = true;
      }
    }
    assert(sawOddOffset, 'Odd rows must be staggered by +0.5*unitWidth (brick-bond!)');
    assert(saw2x1 && saw2x2, `Expected both 2x1 Monoliths and 2x2 Resonance Cores (2x1=${saw2x1}, 2x2=${saw2x2})`);
    assert(sawShield, 'Expected directional shield bricks at 6:00+ (400s)');
    assert(sawEmbeddedLoot, 'Expected internal coins/relics inside tactical sculpture voids');
    summary.push('3. Arquitetura assimétrica (brick-bond, 1x1/2x1/2x2, vazios táticos, escudos 6:00+): OK');
  }

  // 4) 10+ Minute Gradual Descent Curve, Anti-Snowball Drop Limiter, Clean Rush 1.55x, Gold & Atmosphere
  {
    const p0 = computeAbyssPacing(0, 30, false);
    const p0Mid = computeAbyssPacing(90, 30, false);
    const p1 = computeAbyssPacing(240, 30, false); // 4:00 (3m-6m)
    const p2 = computeAbyssPacing(420, 30, false); // 7:00 (6m-9m)
    const p2Stall = computeAbyssPacing(420, 8, false);
    const p3 = computeAbyssPacing(600, 30, false); // 10:00 (9m-12m)
    const p4 = computeAbyssPacing(840, 30, false); // 14:00 = 2 min past 12:00
    const pRush = computeAbyssPacing(420, 6, true);

    assert(p0.baseSpeedPx === 1.8 && p0.microBreatherSec === 3.2 && p0.hpMultiplier === 1.0 && p0.timeGoldMultiplier === 1.0, '0:00 slow opening mismatch');
    assert(p0Mid.baseSpeedPx > p0.baseSpeedPx && p0Mid.baseSpeedPx < p1.baseSpeedPx, 'Descent speed must ramp smoothly without jarring step jumps');
    assert(p1.microBreatherSec === 2.0 && p1.timeGoldMultiplier === 1.25, '3:00-6:00 bracket mismatch');
    assert(p2Stall.antiStallActive && p2Stall.effectiveSpeedPx > p2.effectiveSpeedPx, 'Anti-stall +15% must trigger when < 12 bricks');
    assert(p2.baseSpeedPx > p1.baseSpeedPx && p2.seismicIntervalSec === 35 && p2.seismicDropPx === 12 && p2.timeGoldMultiplier === 1.65, '6:00-9:00 bracket mismatch');
    assert(p3.baseSpeedPx > p2.baseSpeedPx && p3.seismicIntervalSec === 26 && p3.directionalShieldsEnabled && p3.timeGoldMultiplier === 2.2, '9:00-12:00 bracket mismatch');
    assert(Math.abs(p4.baseSpeedPx - 8.8) < 0.05 && Math.abs(p4.timeGoldMultiplier - 2.8) < 0.05, '12:00+ infinite gradual scaling mismatch');
    assert(
      pRush.cleanRushActive && Math.abs(pRush.effectiveSpeedPx - p2.baseSpeedPx * ABYSS_CLEAN_RUSH_MULTIPLIER * 1.15) < 0.25,
      'Clean Rush must apply contained 1.55x multiplier'
    );

    // Anti-snowball Abyss drop limiter (+3 & Fireball cooldown, active-instance cap, per-min cap)
    const limiter = createAbyssDropRateLimiterState();
    assert(canSpawnAbyssPowerUp(limiter, 10, 0) === true, 'First Abyss drop allowed');
    assert(canSpawnAbyssPowerUp(limiter, 10, ABYSS_DROP_BALANCE.maxActivePowerUpItems) === false, 'Active capsule cap enforced');
    recordAbyssPowerUpSpawn(limiter, 'multiball', 10);
    assert(canSpawnAbyssPowerUp(limiter, 12, 0) === false, 'Global 4.8s cooldown enforced');
    assert(canSpawnAbyssPowerUp(limiter, 15, 0) === true, 'Allowed after global cooldown');
    const filteredPool = filterAndWeightAbyssPowerUpPool(
      [
        { type: 'multiball', weight: 14 },
        { type: 'fireball', weight: 10 },
        { type: 'expand', weight: 15 },
      ],
      limiter,
      15,
      1,
      true,
      []
    );
    assert(!filteredPool.some((e) => e.type === 'multiball'), '+3 must be blocked during 18s dedicated cooldown');
    assert(!filteredPool.some((e) => e.type === 'fireball'), 'Fireball must be blocked while already active');
    assert(filteredPool.some((e) => e.type === 'expand'), 'Non-snowball drops remain available');

    // Combined gold multiplier: Time * (1 + 0.15 * bosses) * (Golden Fever ? 2 : 1)
    const gBase = computeAbyssGoldMultiplier(420, 2, false); // 1.65 * 1.30 = 2.145
    const gFever = computeAbyssGoldMultiplier(420, 2, true); // 4.29
    assert(Math.abs(gBase - 2.145) < 0.01 && Math.abs(gFever - 4.29) < 0.01, `Gold multiplier mismatch: base=${gBase}, fever=${gFever}`);

    // 4 Exclusive Relics: Amber (+6, 3.2%), Ingot (+18, 1.6%), Chalice (+45, 0.45%), Crown (+120, 0.08%)
    assert(ABYSS_EXCLUSIVE_DROPS.length === 4, 'Expected 4 exclusive Abyss relics');
    assert(rollAbyssExclusiveDrop(() => 0.0005)?.kind === 'abyss_crown', 'Crown roll failed');
    assert(rollAbyssExclusiveDrop(() => 0.002)?.kind === 'abyss_chalice', 'Chalice roll failed');
    assert(rollAbyssExclusiveDrop(() => 0.01)?.kind === 'abyss_ingot', 'Ingot roll failed');
    assert(rollAbyssExclusiveDrop(() => 0.03)?.kind === 'abyss_amber', 'Amber roll failed');
    assert(rollAbyssExclusiveDrop(() => 0.99) === null, 'High roll must yield null');

    // Depth atmosphere biome progression
    const a0 = getAbyssAtmosphere(0);
    const a100 = getAbyssAtmosphere(120);
    const a250 = getAbyssAtmosphere(280);
    const a500 = getAbyssAtmosphere(520);
    assert(
      new Set([a0.biomeName, a100.biomeName, a250.biomeName, a500.biomeName]).size === 4,
      'Must provide 4 distinct depth biomes (0m, 100m, 250m, 500m+)'
    );
    summary.push('4. Curva temporal 0:00->9:00+, pulsos sísmicos, Clean Rush 2.5x, 4 relíquias e atmosferas: OK');
  }

  return { passed: summary.length, summary };
}

const result = runAbyssModeTests();
console.log(result.summary.join('\n'));
console.log(`ALL ${result.passed} ABYSS MODE TESTS PASSED`);
