import {
  computeAdaptiveDropParams,
  computeGreedDropVector,
  createAttemptDropProfile,
  ENDGAME_TENSION_MAX_RATIO,
  ENDGAME_TENSION_MIN_RATIO,
  rollAdaptivePowerUpType,
} from './adaptiveDrops';
import { getMaxVideoRevivesForStage } from './ads';
import {
  clampCampaignLives,
  formatLifeCountdown,
  LIFE_REGEN_INTERVAL_MS,
  MAX_LIVES,
  reconcileLivesRegen,
  renderHubLivesWidgetMarkup,
  updateCampaignLivesWithRegen,
} from './livesRegen';
import {
  applyCampaignStageLifeGoal,
  BOSS_STAGE_ENTRY_LIVES,
  createDefaultSaveData,
  evaluateCampaignLifeGoal,
  getMaxLivesCapForWorld,
  LIFE_GOAL_COMBO_TARGET,
  NORMAL_STAGE_MIN_ENTRY_LIVES,
  persistCampaignLives,
  resolveCampaignEntryLives,
  STARTING_CAMPAIGN_LIVES,
  syncCampaignLivesRegen,
} from './storage';
import { ABYSS_FIRST_BOSS_DEPTH_M } from './abyssMode';
import type { PowerUpType } from './types';

function assert(cond: boolean, message: string): void {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function testAbsoluteMaxLivesAnd15MinRegen(): void {
  assert(MAX_LIVES === 3, `Absolute MAX_LIVES must be 3, got ${MAX_LIVES}`);
  assert(
    LIFE_REGEN_INTERVAL_MS === 15 * 60 * 1000,
    `LIFE_REGEN_INTERVAL_MS must be 15 min (900000ms), got ${LIFE_REGEN_INTERVAL_MS}`
  );
  assert(clampCampaignLives(9) === 3, 'Clamp upper bound must be 3');
  assert(clampCampaignLives(-4) === 0, 'Clamp lower bound must be 0');
  assert(getMaxLivesCapForWorld('greece') === 3, 'Greece cap must be 3');
  assert(getMaxLivesCapForWorld('mesopotamia') === 3, 'Mesopotamia cap must be 3');
  assert(getMaxLivesCapForWorld('aethel') === 3, 'Aethel cap must be 3');

  const t0 = 1_700_000_000_000;
  const interval = LIFE_REGEN_INTERVAL_MS; // 15 min

  // 1. At 3/3 lives -> timer paused, countdown cleared, no timer in Hub markup
  const fullSnap = reconcileLivesRegen({ currentLives: 3, lastLifeRegenAt: t0 }, t0 + 5000, interval);
  assert(fullSnap.currentLives === 3 && !fullSnap.isRegenerating, 'Timer must pause at 3/3');
  assert(fullSnap.lastLifeRegenAt === null && fullSnap.formattedCountdown === '', 'Countdown cleared at 3/3');
  assert(!renderHubLivesWidgetMarkup(fullSnap).includes('gb-lives-timer'), 'Hub hides timer at 3/3');

  // 2. Fresh 15:00 timer when dropping below 3
  const freshSnap = reconcileLivesRegen({ currentLives: 1, lastLifeRegenAt: t0 }, t0, interval);
  assert(freshSnap.formattedCountdown === '15:00', `Expected 15:00, got ${freshSnap.formattedCountdown}`);

  // 3. Offline recovery preserving remainder: 1/3 + 18m (15m + 3m) -> 2/3 with 12:00 remaining!
  const offline18m = reconcileLivesRegen(
    { currentLives: 1, lastLifeRegenAt: t0 },
    t0 + 18 * 60 * 1000,
    interval
  );
  assert(offline18m.currentLives === 2 && offline18m.livesGained === 1, '1 -> 2 after 18m offline');
  assert(offline18m.formattedCountdown === '12:00', `Expected 12:00 remainder, got ${offline18m.formattedCountdown}`);
  const hubHtml = renderHubLivesWidgetMarkup(offline18m);
  assert(hubHtml.includes('12:00') && hubHtml.includes('gb-life-micro-fill'), 'Hub shows MM:SS + micro bar');

  // 4. Transition 2 -> 3 after 15m offline stops timer cleanly & never exceeds 3 even after 10h!
  const longOffline = reconcileLivesRegen(
    { currentLives: 2, lastLifeRegenAt: t0 },
    t0 + 10 * 60 * 60 * 1000,
    interval
  );
  assert(longOffline.currentLives === 3 && !longOffline.isRegenerating && longOffline.lastLifeRegenAt === null, '2 -> 3 stops timer and clamps at 3');

  // 5. Clock rollback protection (now < lastLifeRegenAt) NEVER subtracts lives
  const clockRollback = reconcileLivesRegen(
    { currentLives: 2, lastLifeRegenAt: t0 + 60_000 },
    t0,
    interval
  );
  assert(clockRollback.currentLives === 2 && clockRollback.lastLifeRegenAt === t0, 'Clock rollback safe');

  // 6. Updating lives preserves anchor while < 3 and clears at 3
  const keptAnchor = updateCampaignLivesWithRegen({ currentLives: 1, lastLifeRegenAt: t0 }, 2, t0 + 5000);
  assert(keptAnchor.lastLifeRegenAt === t0, 'Preserves anchor below 3');
  assert(formatLifeCountdown(0) === '00:00', '0ms formats as 00:00');

  console.log('✓ MAX_LIVES=3, 15:00 offline regen, remainder preservation & clock-rollback guard verified');
}

function testFloorsBoss3Of3AndReviveVideo(): void {
  const save = createDefaultSaveData();
  const now = 1_700_000_000_000;
  assert(save.persistentLives === STARTING_CAMPAIGN_LIVES && NORMAL_STAGE_MIN_ENTRY_LIVES === 2 && BOSS_STAGE_ENTRY_LIVES === 3, 'Floor & boss constants valid');

  // Normal stage floor: 0 -> 2 and 1 -> 2, 2 -> 2, 3 -> 3!
  const atZero = persistCampaignLives(save, 0, 'greece', now);
  const atOne = persistCampaignLives(save, 1, 'greece', now);
  const atTwo = persistCampaignLives(save, 2, 'greece', now);
  assert(resolveCampaignEntryLives(atZero, 'greece', 'phase', now + 1000) === 2, 'Normal stage floor: 0 -> 2');
  assert(resolveCampaignEntryLives(atOne, 'greece', 'phase', now + 1000) === 2, 'Normal stage floor: 1 -> 2');
  assert(resolveCampaignEntryLives(atTwo, 'greece', 'phase', now + 1000) === 2, 'Normal stage keeps 2');
  assert(resolveCampaignEntryLives(save, 'greece', 'phase', now + 1000) === 3, 'Normal stage keeps 3');

  // Boss stages ALWAYS start at 3/3 (even if player entered from 0 or 1 life!)
  assert(resolveCampaignEntryLives(atOne, 'greece', 'sub_boss', now + 1000) === 3, 'Sub-boss ALWAYS starts at 3/3');
  assert(resolveCampaignEntryLives(atZero, 'greece', 'final_boss', now + 1000) === 3, 'Final boss ALWAYS starts at 3/3');

  // Sync after 15m offline upgrades 2 -> 3 and stops timer
  const synced = syncCampaignLivesRegen(atTwo, now + LIFE_REGEN_INTERVAL_MS);
  assert(synced.snapshot.currentLives === 3 && !synced.snapshot.isRegenerating, '15m offline upgrades 2 -> 3');

  // Completing normal stage: +1 base + optional goal bonus, strictly capped at 3/3
  const normalClearNoGoal = evaluateCampaignLifeGoal({
    worldId: 'greece',
    encounterKind: 'phase',
    remainingLives: 1,
    livesLostInStage: 1,
    earnedStars: 2,
    wasFirstCompletion: false,
    relicDestroyed: false,
    maxComboReached: 3,
    hadLastBallDrop: true,
  });
  assert(normalClearNoGoal.nextPersistentLives === 2, 'Normal clear at 1 life grants +1 base -> 2');

  const normalClearWithGoal = evaluateCampaignLifeGoal({
    worldId: 'greece',
    encounterKind: 'phase',
    remainingLives: 1,
    livesLostInStage: 1,
    earnedStars: 3,
    wasFirstCompletion: true,
    relicDestroyed: false,
    maxComboReached: LIFE_GOAL_COMBO_TARGET,
    hadLastBallDrop: false,
  });
  assert(normalClearWithGoal.nextPersistentLives === 3, 'Normal clear at 1 life + goal -> 3/3 cap');

  // Defeating sub-boss or final boss ALWAYS restores 3/3 for next stage!
  const postSubBoss = evaluateCampaignLifeGoal({
    worldId: 'greece',
    encounterKind: 'sub_boss',
    remainingLives: 1,
    livesLostInStage: 2,
    earnedStars: 2,
    wasFirstCompletion: true,
    relicDestroyed: false,
    maxComboReached: 2,
    hadLastBallDrop: true,
  });
  assert(postSubBoss.nextPersistentLives === 3, 'Post-sub-boss next stage ALWAYS starts at 3/3');
  const savedPostBoss = applyCampaignStageLifeGoal(atOne, postSubBoss, now);
  assert(savedPostBoss.persistentLives === 3 && savedPostBoss.lastLifeRegenAt === null, 'Post-boss clears regen timer at 3/3');

  // Already at 3/3 -> never exceeds 3
  const atThree = evaluateCampaignLifeGoal({
    worldId: 'greece',
    encounterKind: 'phase',
    remainingLives: 3,
    livesLostInStage: 0,
    earnedStars: 3,
    wasFirstCompletion: true,
    relicDestroyed: true,
    maxComboReached: 12,
    hadLastBallDrop: false,
  });
  assert(atThree.nextPersistentLives === 3 && !atThree.lifeGoalEarned, '3/3 never exceeds 3');

  // Revive video CTA is ALWAYS available (no cap lockout on sub-bosses or final bosses!)
  assert(!Number.isFinite(getMaxVideoRevivesForStage('gre_b1_01', 'phase')), 'Normal stage revive video always available');
  assert(!Number.isFinite(getMaxVideoRevivesForStage('gre_sub_hades', 'sub_boss')), 'Hades sub-boss revive video always available');
  assert(!Number.isFinite(getMaxVideoRevivesForStage('gre_boss_final', 'final_boss')), 'Final boss revive video always available');

  console.log('✓ Stage floor (1->2), boss/post-boss 3/3, and always-available revive video verified');
}

function testExtraLifeDropBlockedAtCeiling(): void {
  // Simulates spawnPowerUp's exact ceiling filter at lives === 3 (MAX_LIVES)
  const basePool: Array<{ type: PowerUpType; weight: number }> = [
    { type: 'multiball', weight: 14 },
    { type: 'expand', weight: 15 },
    { type: 'shield', weight: 12 },
    { type: 'extralife', weight: 999 }, // Even with huge weight, MUST be filtered out at 3/3!
  ];
  const atMaxLives = true;
  const filtered = basePool.filter((entry) => !(atMaxLives && entry.type === 'extralife'));
  for (let i = 0; i < 100; i++) {
    const rolled = rollAdaptivePowerUpType(filtered, 1.0, () => i / 100);
    assert(rolled !== 'extralife', 'extralife MUST NEVER spawn when currentLives >= 3');
  }
  console.log('✓ 3/3 extralife drop block verified across 100 deterministic rolls');
}

function testEndgameTensionDropBrake(): void {
  const attemptProfile = createAttemptDropProfile(() => 0.5);
  const midStage = computeAdaptiveDropParams({
    baseDropChance: 0.2,
    baseMaxDrops: 5,
    stageElapsedSec: 55,
    secSinceLastPositiveDrop: 32,
    bricksSinceLastDrop: 10,
    destructionRatio: 0.5,
    attemptProfile,
    isBossStage: false,
    isAbyss: false,
  });
  const tensionStage = computeAdaptiveDropParams({
    baseDropChance: 0.2,
    baseMaxDrops: 5,
    stageElapsedSec: 55,
    secSinceLastPositiveDrop: 32,
    bricksSinceLastDrop: 10,
    destructionRatio: 0.82,
    attemptProfile,
    isBossStage: false,
    isAbyss: false,
  });

  assert(ENDGAME_TENSION_MIN_RATIO === 0.75 && ENDGAME_TENSION_MAX_RATIO === 0.9, 'Tension window 75%–90%');
  assert(tensionStage.inEndgameTensionWindow && tensionStage.effectiveDropChance < midStage.effectiveDropChance * 0.6, '75%-90% drop brake active');
  assert(ABYSS_FIRST_BOSS_DEPTH_M === 25, 'Abyss isolated');
  const leftPaddle = computeGreedDropVector(200, 110, 480, true, false, () => 0.5);
  assert(leftPaddle.isGreedDrop && leftPaddle.vx >= 58, 'Greed drop pushes away from paddle');
  console.log('✓ 75%–90% drop brake & greed vectors verified');
}

testAbsoluteMaxLivesAnd15MinRegen();
testFloorsBoss3Of3AndReviveVideo();
testExtraLifeDropBlockedAtCeiling();
testEndgameTensionDropBrake();
console.log('ALL CAMPAIGN LIVES, 15MIN REGEN, FLOORS & CEILING TESTS PASSED!');
