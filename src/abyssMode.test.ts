import {
  ABYSS_EXCLUSIVE_DROPS,
  ABYSS_FINAL_BOSS_ROSTER,
  ABYSS_SCULPTED_PATTERNS,
  ABYSS_SUB_BOSS_ROSTER,
  ABYSS_TIERS,
  buildAbyssContinuousRow,
  buildBossPoolForTier,
  computeAbyssCadenceParams,
  computeAbyssContinuousSpeedPx,
  evaluateAbyssTiers,
  getAbyssHubLabel,
  getNextAbyssMilestone,
  getRequiredStarsForTier,
  getSculptedRowSpec,
  pickAbyssBossForTier,
  rollAbyssExclusiveDrop,
  type PlayerProgressSnapshot,
} from './abyssMode';

function assert(cond: boolean, message: string): void {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

export function runAbyssModeTests(): { passed: number; summary: string[] } {
  const summary: string[] = [];

  // 1) Star milestone formula synchronized with +10% growing pantheons (189, 315, 591, 962, 1369...)
  {
    assert(getRequiredStarsForTier(1) === 189, `Tier 1 must require 189 stars, got ${getRequiredStarsForTier(1)}`);
    assert(getRequiredStarsForTier(2) === 315, `Tier 2 must require 315 stars, got ${getRequiredStarsForTier(2)}`);
    assert(getRequiredStarsForTier(3) === 591, `Tier 3 must require 591 stars, got ${getRequiredStarsForTier(3)}`);
    assert(getRequiredStarsForTier(4) === 962, `Tier 4 must require 962 stars, got ${getRequiredStarsForTier(4)}`);
    assert(getRequiredStarsForTier(5) === 1369, `Tier 5 must require 1369 stars, got ${getRequiredStarsForTier(5)}`);
    summary.push('1. Fórmula de estrelas por Tier (+10% fases/panteão: 189 / 315 / 591 / 962 / 1369): OK');
  }

  // 2) Double-lock anti-bypass evaluation (stars + pantheon required!)
  {
    const early: PlayerProgressSnapshot = {
      totalStars: 120,
      unlockedPantheons: ['greece'],
      abyssBestWaveByTier: {},
    };
    const earlyEval = evaluateAbyssTiers(early);
    assert(!earlyEval[0].isUnlocked && earlyEval[0].missingStars === 69 && !earlyEval[0].missingPantheon, 'Tier 1 locked at 120 stars');
    assert(getAbyssHubLabel(early).unlocked === false && getAbyssHubLabel(early).subtitle === 'Faltam 69 ★ para liberar', 'Hub label must show missing stars before Tier 1');

    // Anti-bypass: 350 stars WITHOUT Mesopotamia unlocked MUST keep Tier 2 LOCKED!
    const highStarsNoPantheon2: PlayerProgressSnapshot = {
      totalStars: 350,
      unlockedPantheons: ['greece'],
      abyssBestWaveByTier: { 1: 145 },
    };
    const antiBypassEval = evaluateAbyssTiers(highStarsNoPantheon2);
    assert(antiBypassEval[0].isUnlocked && antiBypassEval[0].bestWave === 145, 'Tier 1 unlocked');
    assert(
      !antiBypassEval[1].isUnlocked && antiBypassEval[1].missingStars === 0 && antiBypassEval[1].missingPantheon === true,
      'Tier 2 MUST stay locked if Pantheon II is not unlocked (anti-bypass!)'
    );
    const hubNoPantheon2 = getAbyssHubLabel(highStarsNoPantheon2);
    assert(
      hubNoPantheon2.unlocked &&
        hubNoPantheon2.title === 'TIER 1 • 145m' &&
        hubNoPantheon2.subtitle === 'Libere o Panteão 2 para Tier 2',
      `Unexpected Hub label: ${JSON.stringify(hubNoPantheon2)}`
    );

    const nextM = getNextAbyssMilestone(highStarsNoPantheon2);
    assert(nextM?.config.tier === 2, 'Next milestone must be Tier 2');

    // All 3 tiers unlocked
    const fullMastery: PlayerProgressSnapshot = {
      totalStars: 600,
      unlockedPantheons: ['greece', 'mesopotamia', 'aethel'],
      abyssBestWaveByTier: { 1: 120, 2: 240, 3: 310 },
    };
    const fullHub = getAbyssHubLabel(fullMastery);
    assert(
      fullHub.unlocked && fullHub.title === 'TIER 3 • 310m' && fullHub.subtitle === 'Todos os Tiers liberados',
      'Full mastery hub label must show Tier 3 depth record and all unlocked'
    );
    summary.push('2. Trava dupla anti-bypass (estrelas + panteão) e rótulos de profundidade no Hub: OK');
  }

  // 3) Closed per-Tier Boss Pools (zero spoilers / zero cross-pantheon leak!)
  {
    const t1Subs = buildBossPoolForTier(1, ABYSS_SUB_BOSS_ROSTER);
    const t1Finals = buildBossPoolForTier(1, ABYSS_FINAL_BOSS_ROSTER);
    assert(
      t1Subs.length === 4 && t1Subs.every((b) => b.pantheonId === 'greece'),
      'Tier 1 sub-boss pool must contain ONLY Greece sub-bosses'
    );
    assert(
      t1Finals.length === 1 && t1Finals[0].pantheonId === 'greece',
      'Tier 1 final boss pool must contain ONLY Zeus'
    );

    const t2Subs = buildBossPoolForTier(2, ABYSS_SUB_BOSS_ROSTER);
    assert(
      t2Subs.length === 8 && t2Subs.every((b) => b.pantheonId === 'greece' || b.pantheonId === 'mesopotamia'),
      'Tier 2 sub-boss pool must contain ONLY Greece + Mesopotamia (NO Aethel!)'
    );

    const t3Finals = buildBossPoolForTier(3, ABYSS_FINAL_BOSS_ROSTER);
    assert(t3Finals.length === 3, 'Tier 3 final boss pool must contain Greece + Mesopotamia + Aethel');
    summary.push('3. Piscina fechada de chefes/subchefes por Tier (zero vazamento de panteão): OK');
  }

    // 4) Slow Survivor Pacing (generous pauses & gradual scaling over 480s) + Sculpted Figures + Exclusive Rarity-Scaled Gold Drops
  {
    const t1 = ABYSS_TIERS[0];
    const t3 = ABYSS_TIERS[2];
    const cStart = computeAbyssCadenceParams(t1, 0);
    const cMid = computeAbyssCadenceParams(t1, 200);
    const cLate = computeAbyssCadenceParams(t1, 480);
    assert(
      cStart.moveSpeedPx <= 5.5 && cStart.pauseDurationSec >= 4.8,
      `Survivor start must be slow & breathable (got ${cStart.moveSpeedPx}px/s, pause ${cStart.pauseDurationSec}s)`
    );
    assert(
      cStart.pauseDurationSec > cMid.pauseDurationSec &&
        cMid.pauseDurationSec > cLate.pauseDurationSec &&
        cLate.pauseDurationSec >= 1.7,
      `Pause duration must tighten gradually (${cStart.pauseDurationSec} -> ${cMid.pauseDurationSec} -> ${cLate.pauseDurationSec})`
    );
    assert(
      cStart.moveSpeedPx < cMid.moveSpeedPx && cMid.moveSpeedPx < cLate.moveSpeedPx,
      `Descent speed must increase gradually (${cStart.moveSpeedPx} -> ${cMid.moveSpeedPx} -> ${cLate.moveSpeedPx})`
    );
    assert(
      computeAbyssContinuousSpeedPx(t3, 30) > computeAbyssContinuousSpeedPx(t1, 30),
      'Higher Tier must descend faster than Tier 1'
    );

    // Exclusive Abyss Gold Drops: strictly higher gold => strictly rarer dropChance, capped at ultra-rare Crown (+100)!
    assert(ABYSS_EXCLUSIVE_DROPS.length === 3, 'Expected 3 balanced exclusive Abyss treasure drops');
    for (let i = 1; i < ABYSS_EXCLUSIVE_DROPS.length; i++) {
      const prev = ABYSS_EXCLUSIVE_DROPS[i - 1];
      const cur = ABYSS_EXCLUSIVE_DROPS[i];
      assert(
        cur.baseGold > prev.baseGold && cur.dropChance < prev.dropChance,
        `Exclusive drop ${cur.kind} (${cur.baseGold}g, ${cur.dropChance}) must give more gold and be rarer than ${prev.kind}`
      );
    }
    const rarest = ABYSS_EXCLUSIVE_DROPS[ABYSS_EXCLUSIVE_DROPS.length - 1];
    assert(
      rarest.kind === 'abyss_crown' && rarest.baseGold === 100 && rarest.dropChance <= 0.001,
      `Coroa Divina (+100) must be the rarest drop (<= 0.1%), got ${rarest.kind} (${rarest.baseGold}g, ${rarest.dropChance})`
    );
    const evBonusPerBrick = ABYSS_EXCLUSIVE_DROPS.reduce(
      (sum, d) => sum + d.baseGold * d.dropChance,
      0
    );
    assert(
      evBonusPerBrick < 0.7,
      `Abyss exclusive drops must stay restrained (<0.7 gold/brick EV), got ${evBonusPerBrick.toFixed(3)}`
    );
    assert(rollAbyssExclusiveDrop(() => 0.0001)?.kind === 'abyss_crown', 'Ultra-low roll must drop legendary abyss_crown');
    assert(rollAbyssExclusiveDrop(() => 0.002)?.kind === 'abyss_chalice', 'Mid-rare roll must drop abyss_chalice');
    assert(rollAbyssExclusiveDrop(() => 0.99) === null, 'High roll must yield no exclusive treasure');

    assert(ABYSS_SCULPTED_PATTERNS.length === 8, 'Must provide 8 distinct sculpted block patterns');
    let idSeq = 1;
    const seenPatterns = new Set<string>();
    for (let r = 0; r < 64; r++) {
      const spec = getSculptedRowSpec(r);
      seenPatterns.add(spec.patternId);
      const row = buildAbyssContinuousRow(t1, r, 50, 24, 450, () => idSeq++);
      assert(row.length >= 3, `Sculpted row ${r} (${spec.patternId}) must have carved bricks`);
      assert(row.every((b) => b.kind !== 'obsidian'), 'Sculpted Abyss rows must NEVER contain unbreakable obsidian bricks');
    }
    assert(seenPatterns.size === 8, `Expected all 8 sculpted patterns across 64 rows, got ${seenPatterns.size}`);

    const enc1 = pickAbyssBossForTier(t1, 1, () => 0.2);
    const enc3 = pickAbyssBossForTier(t1, 3, () => 0.2);
    assert(!enc1.isFinalBoss && enc1.pantheonId === 'greece', '1st encounter in Tier 1 must be a Greece Sub-Boss');
    assert(enc3.isFinalBoss && enc3.boss.kind === 'zeus', '3rd encounter in Tier 1 must be Zeus (Final Boss)');
    summary.push('4. Ritmo Survivor lento/gradual, 8 figuras esculpidas e 3 drops exclusivos contidos (Coroa +100 raríssima): OK');
  }

  return { passed: summary.length, summary };
}

const result = runAbyssModeTests();
console.log(result.summary.join('\n'));
console.log(`ALL ${result.passed} ABYSS MODE TESTS PASSED`);
