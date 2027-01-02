import {
  computeAdaptiveDropParams,
  computeGreedDropVector,
  createAttemptDropProfile,
  ENDGAME_TENSION_MAX_RATIO,
  ENDGAME_TENSION_MIN_RATIO,
} from './adaptiveDrops';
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
  createDefaultSaveData,
  evaluateCampaignLifeGoal,
  getMaxLivesCapForWorld,
  LIFE_GOAL_COMBO_TARGET,
  MIN_ENTRY_LIVES,
  persistCampaignLives,
  resolveCampaignEntryLives,
  STARTING_CAMPAIGN_LIVES,
  syncCampaignLivesRegen,
} from './storage';
import { ABYSS_FIRST_BOSS_DEPTH_M } from './abyssMode';

function assert(cond: boolean, message: string): void {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function testAbsoluteMaxLivesAndRegen(): void {
  assert(MAX_LIVES === 3, `Absolute MAX_LIVES must be 3, got ${MAX_LIVES}`);
  assert(clampCampaignLives(9) === 3, 'Clamp upper bound must be 3');
  assert(clampCampaignLives(-4) === 0, 'Clamp lower bound must be 0');
  assert(getMaxLivesCapForWorld('greece') === 3, 'Greece cap must be 3');
  assert(getMaxLivesCapForWorld('mesopotamia') === 3, 'Mesopotamia cap must be 3');
  assert(getMaxLivesCapForWorld('aethel') === 3, 'Aethel cap must be 3');

  const t0 = 1_700_000_000_000;
  const interval = LIFE_REGEN_INTERVAL_MS; // 20 min

  // 1. At 3/3 lives -> timer paused, countdown cleared, no timer in Hub markup
  const fullSnap = reconcileLivesRegen({ currentLives: 3, lastLifeRegenAt: t0 }, t0 + 5000, interval);
  assert(fullSnap.currentLives === 3, 'Full lives stays 3');
  assert(fullSnap.isRegenerating === false, 'Timer must pause at 3/3');
  assert(fullSnap.lastLifeRegenAt === null, 'Anchor must be cleared at 3/3');
  assert(fullSnap.formattedCountdown === '', 'Countdown must be empty at 3/3');
  const fullHubHtml = renderHubLivesWidgetMarkup(fullSnap);
  assert(!fullHubHtml.includes('gb-lives-timer'), 'Hub widget must hide timer at 3/3');

  // 2. Partial cycle: 1/3 lives, 5m40s elapsed -> still 1/3, 14:20 remaining, progress > 0
  const partialElapsed = (5 * 60 + 40) * 1000;
  const partialSnap = reconcileLivesRegen(
    { currentLives: 1, lastLifeRegenAt: t0 },
    t0 + partialElapsed,
    interval
  );
  assert(partialSnap.currentLives === 1, 'Partial cycle stays at 1 life');
  assert(partialSnap.isRegenerating === true, 'Regen active below 3');
  assert(partialSnap.formattedCountdown === '14:20', `Expected 14:20, got ${partialSnap.formattedCountdown}`);
  assert(partialSnap.progressRatio > 0.25 && partialSnap.progressRatio < 0.32, 'Micro-progress ratio matches elapsed');
  const partialHubHtml = renderHubLivesWidgetMarkup(partialSnap);
  assert(partialHubHtml.includes('14:20'), 'Hub widget must display MM:SS countdown when < 3');
  assert(partialHubHtml.includes('gb-life-micro-fill'), 'Hub widget must render micro-progress bar on recharging slot');

  // 3. Offline recovery preserving remainder: 1/3 + 1.25 intervals -> 2/3 with 15:00 remaining!
  const oneAndQuarter = reconcileLivesRegen(
    { currentLives: 1, lastLifeRegenAt: t0 },
    t0 + Math.floor(interval * 1.25),
    interval
  );
  assert(oneAndQuarter.currentLives === 2 && oneAndQuarter.livesGained === 1, '1 -> 2 after 1.25 intervals');
  assert(
    oneAndQuarter.formattedCountdown === '15:00',
    `Cycle remainder must be preserved (15:00), got ${oneAndQuarter.formattedCountdown}`
  );

  // 4. Transition 2 -> 3 stops timer cleanly & never exceeds 3 even after 10 hours offline!
  const longOffline = reconcileLivesRegen(
    { currentLives: 2, lastLifeRegenAt: t0 },
    t0 + 10 * 60 * 60 * 1000,
    interval
  );
  assert(longOffline.currentLives === 3, 'Long offline recovery must clamp strictly at 3');
  assert(longOffline.isRegenerating === false, '2 -> 3 transition must pause timer');
  assert(longOffline.lastLifeRegenAt === null, '2 -> 3 transition must clear anchor');
  assert(longOffline.formattedCountdown === '', '2 -> 3 transition must clear countdown');

  // 5. Clock rollback protection (now < lastLifeRegenAt) NEVER subtracts lives!
  const clockRollback = reconcileLivesRegen(
    { currentLives: 2, lastLifeRegenAt: t0 + 60_000 },
    t0,
    interval
  );
  assert(clockRollback.currentLives === 2, 'Backward clock must NEVER subtract lives');
  assert(clockRollback.lastLifeRegenAt === t0, 'Backward clock re-anchors safely at now');

  // 6. Preserves existing regen anchor when updating lives below 3
  const keptAnchor = updateCampaignLivesWithRegen(
    { currentLives: 1, lastLifeRegenAt: t0 },
    2,
    t0 + 5000
  );
  assert(keptAnchor.lastLifeRegenAt === t0, 'In-flight regen anchor preserved while staying < 3');
  const clearedAtThree = updateCampaignLivesWithRegen(
    { currentLives: 2, lastLifeRegenAt: t0 },
    3,
    t0 + 5000
  );
  assert(clearedAtThree.currentLives === 3 && clearedAtThree.lastLifeRegenAt === null, 'Anchor cleared upon reaching 3');
  assert(formatLifeCountdown(0) === '00:00', 'Zero ms formats as 00:00');

  console.log('✓ MAX_LIVES=3, offline regen, remainder preservation, 2->3 timer stop, clock-rollback guard & Hub widget verified');
}

function testPersistentLivesAndGuardrail(): void {
  const save = createDefaultSaveData();
  assert(
    save.persistentLives === STARTING_CAMPAIGN_LIVES && save.persistentLives === 3,
    `Default persistentLives should start at 3, got ${save.persistentLives}`
  );
  assert(save.lastLifeRegenAt === null, 'Default lastLifeRegenAt must be null at 3/3');

  // Guardrail: starting after Game Over (0 lives persisted) clamps entry to MIN_ENTRY_LIVES = 1
  const now = 1_700_000_000_000;
  const afterGameOver = persistCampaignLives(save, 0, 'greece', now);
  assert(afterGameOver.persistentLives === 0, 'Game Over persists 0 remaining lives');
  assert(afterGameOver.lastLifeRegenAt === now, 'Dropping below 3 starts regen anchor');
  const entryFromZero = resolveCampaignEntryLives(afterGameOver, 'greece', now + 1000);
  assert(
    entryFromZero === MIN_ENTRY_LIVES && entryFromZero === 1,
    `Entry guardrail must clamp 0 -> ${MIN_ENTRY_LIVES}, got ${entryFromZero}`
  );

  // Persist 2 remaining lives -> next stage starts with 2 (NO automatic reset to 3!)
  const keptTwo = persistCampaignLives(save, 2, 'greece', now);
  assert(
    resolveCampaignEntryLives(keptTwo, 'greece', now + 1000) === 2,
    'Campaign must carry remaining lives (2) without resetting to 3'
  );

  // Sync offline regen after 1 interval: 2 -> 3 and stops timer!
  const synced = syncCampaignLivesRegen(keptTwo, now + LIFE_REGEN_INTERVAL_MS);
  assert(synced.snapshot.currentLives === 3 && !synced.snapshot.isRegenerating, 'Sync upgrades 2 -> 3 and pauses timer');
  assert(synced.save.persistentLives === 3 && synced.save.lastLifeRegenAt === null, 'Save updated cleanly on 2 -> 3');

  // Even a legacy save with persistentLives: 5 is strictly clamped to MAX_LIVES = 3!
  const legacyHigh = { ...save, persistentLives: 5 };
  assert(resolveCampaignEntryLives(legacyHigh, 'greece', now) === 3, 'Legacy >3 lives strictly clamped to 3');

  console.log('✓ Persistent lives carry-over, MIN_ENTRY_LIVES=1 guardrail, and MAX_LIVES=3 sync verified');
}

function testCampaignLifeGoals(): void {
  const baseSave = createDefaultSaveData();

  // 1. Primary goal: 0 drops grants +1 life (2 -> 3, max +1 per stage)
  const flawless = evaluateCampaignLifeGoal({
    worldId: 'greece',
    remainingLives: 2,
    livesLostInStage: 0,
    earnedStars: 3,
    wasFirstCompletion: true,
    relicDestroyed: true,
    maxComboReached: 12,
    hadLastBallDrop: false,
  });
  assert(flawless.lifeGoalEarned === true, 'Flawless clear at 2 lives must earn +1 life');
  assert(flawless.pendingBonusLife === 1, 'Max bonus is strictly +1 per stage');
  assert(flawless.nextPersistentLives === 3, '2 kept + 1 bonus = 3 persistent lives');

  const savedAfterFlawless = applyCampaignStageLifeGoal(baseSave, flawless);
  assert(savedAfterFlawless.persistentLives === 3, 'Saved persistentLives should be 3');
  assert(savedAfterFlawless.lastLifeRegenAt === null, 'Reaching 3 clears regen timer');

  // 2. Secondary goal: Combo >= 8 without last-ball drop (1 -> 2)
  const comboGoal = evaluateCampaignLifeGoal({
    worldId: 'aethel',
    remainingLives: 1,
    livesLostInStage: 1,
    earnedStars: 2,
    wasFirstCompletion: false,
    relicDestroyed: false,
    maxComboReached: LIFE_GOAL_COMBO_TARGET,
    hadLastBallDrop: false,
  });
  assert(comboGoal.lifeGoalEarned === true && comboGoal.nextPersistentLives === 2, 'Combo 8x grants 1 -> 2');

  // 3. No post-stage bonus life when already at 3 lives!
  const atThreeLives = evaluateCampaignLifeGoal({
    worldId: 'greece',
    remainingLives: 3,
    livesLostInStage: 0,
    earnedStars: 3,
    wasFirstCompletion: true,
    relicDestroyed: true,
    maxComboReached: 12,
    hadLastBallDrop: false,
  });
  assert(
    atThreeLives.lifeGoalEarned === false && atThreeLives.pendingBonusLife === 0,
    'Must NOT grant bonus life when already at 3/3 lives'
  );
  assert(atThreeLives.nextPersistentLives === 3, 'Persistent lives remain strictly 3');

  console.log('✓ Post-stage life goals and absolute 3/3 ceiling verified');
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

  assert(
    ENDGAME_TENSION_MIN_RATIO === 0.75 && ENDGAME_TENSION_MAX_RATIO === 0.9,
    'Endgame tension window must be 75%–90%'
  );
  assert(tensionStage.inEndgameTensionWindow === true, '82% destruction is inside tension window');
  assert(
    tensionStage.effectiveDropChance < midStage.effectiveDropChance * 0.6,
    'Expected sharp drop brake in 75%-90%'
  );
  assert(tensionStage.pityBonusChance <= 0.041, 'Pity bonus curbed (<=0.04) in 75%-90%');

  const abyssParams = computeAdaptiveDropParams({
    baseDropChance: 0.2,
    baseMaxDrops: 5,
    stageElapsedSec: 55,
    secSinceLastPositiveDrop: 32,
    bricksSinceLastDrop: 10,
    destructionRatio: 0.82,
    attemptProfile,
    isBossStage: false,
    isAbyss: true,
  });
  assert(abyssParams.inEndgameTensionWindow === false, 'Abyss stays strictly isolated');
  assert(ABYSS_FIRST_BOSS_DEPTH_M === 25, 'Abyss constants intact');

  const leftPaddle = computeGreedDropVector(200, 110, 480, true, false, () => 0.5);
  assert(leftPaddle.isGreedDrop && leftPaddle.vx >= 58, 'Greed drop pushes away from paddle');

  console.log('✓ 75%–90% drop brake, greed vectors & Abyss isolation verified');
}

testAbsoluteMaxLivesAndRegen();
testPersistentLivesAndGuardrail();
testCampaignLifeGoals();
testEndgameTensionDropBrake();
console.log('ALL CAMPAIGN LIVES, REGEN & ENDGAME TENSION TESTS PASSED!');
