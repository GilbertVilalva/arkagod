import {
  ABYSS_FINAL_BOSS_ROSTER,
  ABYSS_SUB_BOSS_ROSTER,
  ABYSS_TIERS,
  buildAbyssWaveLevel,
  buildBossPoolForTier,
  computeAbyssDescentSpeedPx,
  evaluateAbyssTiers,
  getAbyssHubLabel,
  getNextAbyssMilestone,
  getRequiredStarsForTier,
  type PlayerProgressSnapshot,
} from './abyssMode';

function assert(cond: boolean, message: string): void {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

export function runAbyssModeTests(): { passed: number; summary: string[] } {
  const summary: string[] = [];

  // 1) Star milestone formula (180, 300, 540, 840, 1140...)
  {
    assert(getRequiredStarsForTier(1) === 180, 'Tier 1 must require 180 stars');
    assert(getRequiredStarsForTier(2) === 300, 'Tier 2 must require 300 stars');
    assert(getRequiredStarsForTier(3) === 540, 'Tier 3 must require 540 stars');
    assert(getRequiredStarsForTier(4) === 840, 'Tier 4 must require 300*(4-1)+240 = 840 stars');
    assert(getRequiredStarsForTier(5) === 1140, 'Tier 5 must require 300*(5-1)+240 = 1140 stars');
    summary.push('1. Fórmula de estrelas por Tier (180 / 300 / 540 / 840 / 1140): OK');
  }

  // 2) Double-lock anti-bypass evaluation (stars + pantheon required!)
  {
    const early: PlayerProgressSnapshot = {
      totalStars: 120,
      unlockedPantheons: ['greece'],
      abyssBestWaveByTier: {},
    };
    const earlyEval = evaluateAbyssTiers(early);
    assert(!earlyEval[0].isUnlocked && earlyEval[0].missingStars === 60 && !earlyEval[0].missingPantheon, 'Tier 1 locked at 120 stars');
    assert(getAbyssHubLabel(early).unlocked === false && getAbyssHubLabel(early).subtitle === 'Faltam 60 ★ para liberar', 'Hub label must show missing stars before Tier 1');

    // Anti-bypass: 350 stars WITHOUT Mesopotamia unlocked MUST keep Tier 2 LOCKED!
    const highStarsNoPantheon2: PlayerProgressSnapshot = {
      totalStars: 350,
      unlockedPantheons: ['greece'],
      abyssBestWaveByTier: { 1: 12 },
    };
    const antiBypassEval = evaluateAbyssTiers(highStarsNoPantheon2);
    assert(antiBypassEval[0].isUnlocked && antiBypassEval[0].bestWave === 12, 'Tier 1 unlocked');
    assert(
      !antiBypassEval[1].isUnlocked && antiBypassEval[1].missingStars === 0 && antiBypassEval[1].missingPantheon === true,
      'Tier 2 MUST stay locked if Pantheon II is not unlocked (anti-bypass!)'
    );
    const hubNoPantheon2 = getAbyssHubLabel(highStarsNoPantheon2);
    assert(
      hubNoPantheon2.unlocked &&
        hubNoPantheon2.title === 'TIER 1 • ONDA 12' &&
        hubNoPantheon2.subtitle === 'Libere o Panteão 2 para Tier 2',
      `Unexpected Hub label: ${JSON.stringify(hubNoPantheon2)}`
    );

    const nextM = getNextAbyssMilestone(highStarsNoPantheon2);
    assert(nextM?.config.tier === 2, 'Next milestone must be Tier 2');

    // All 3 tiers unlocked
    const fullMastery: PlayerProgressSnapshot = {
      totalStars: 600,
      unlockedPantheons: ['greece', 'mesopotamia', 'aethel'],
      abyssBestWaveByTier: { 1: 15, 2: 20, 3: 8 },
    };
    const fullHub = getAbyssHubLabel(fullMastery);
    assert(
      fullHub.unlocked && fullHub.title === 'TIER 3 • ONDA 8' && fullHub.subtitle === 'Todos os Tiers liberados',
      'Full mastery hub label must show Tier 3 record and all unlocked'
    );
    summary.push('2. Trava dupla anti-bypass (estrelas + panteão) e rótulos do Hub: OK');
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

  // 4) Descending Waves + Wave 5 Sub-Boss & Wave 10 Final Boss Rush
  {
    const t1 = ABYSS_TIERS[0];
    const t3 = ABYSS_TIERS[2];
    const w1 = buildAbyssWaveLevel(t1, 1, () => 0.2);
    const w5 = buildAbyssWaveLevel(t1, 5, () => 0.5);
    const w10 = buildAbyssWaveLevel(t1, 10, () => 0.5);
    assert(w1.encounterKind === 'phase' && !w1.boss, 'Wave 1 must be a descending brick phase');
    assert(w5.encounterKind === 'sub_boss' && Boolean(w5.boss) && !w5.boss!.isFinalBoss, 'Wave 5 must spawn a Sub-Boss');
    assert(w10.encounterKind === 'final_boss' && w10.boss?.kind === 'zeus', 'Tier 1 Wave 10 must spawn Zeus');
    assert(
      computeAbyssDescentSpeedPx(t3, 1) > computeAbyssDescentSpeedPx(t1, 1) &&
        computeAbyssDescentSpeedPx(t1, 12) > computeAbyssDescentSpeedPx(t1, 1),
      'Descent speed must scale smoothly by Tier and wave'
    );
    summary.push('4. Ondas descendentes + marcos Boss Rush (Onda 5 Subchefe / Onda 10 Chefe Final): OK');
  }

  return { passed: summary.length, summary };
}

const result = runAbyssModeTests();
console.log(result.summary.join('\n'));
console.log(`ALL ${result.passed} ABYSS MODE TESTS PASSED`);
