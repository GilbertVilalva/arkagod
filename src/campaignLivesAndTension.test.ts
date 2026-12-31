import {
  computeAdaptiveDropParams,
  computeGreedDropVector,
  createAttemptDropProfile,
  ENDGAME_TENSION_MAX_RATIO,
  ENDGAME_TENSION_MIN_RATIO,
} from './adaptiveDrops';
import {
  applyCampaignStageLifeGoal,
  createDefaultSaveData,
  evaluateCampaignLifeGoal,
  getMaxLivesCapForWorld,
  LIFE_GOAL_COMBO_TARGET,
  MAX_LIVES_CAP_ADVANCED,
  MAX_LIVES_CAP_STANDARD,
  MIN_ENTRY_LIVES,
  persistCampaignLives,
  resolveCampaignEntryLives,
  STARTING_CAMPAIGN_LIVES,
} from './storage';
import { ABYSS_FIRST_BOSS_DEPTH_M } from './abyssMode';

function assert(cond: boolean, message: string): void {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function testPersistentLivesAndGuardrail(): void {
  const save = createDefaultSaveData();
  assert(
    save.persistentLives === STARTING_CAMPAIGN_LIVES,
    `Default persistentLives should start at ${STARTING_CAMPAIGN_LIVES}, got ${save.persistentLives}`
  );
  assert(save.pendingBonusLife === 0, 'Default pendingBonusLife must be 0');
  assert(save.lifeGoalEarned === false, 'Default lifeGoalEarned must be false');

  // Guardrail: starting after Game Over (0 lives persisted) or negative/invalid value must never softlock!
  const afterGameOver = persistCampaignLives(save, 0, 'greece');
  assert(afterGameOver.persistentLives === 0, 'Game Over persists 0 remaining lives');
  const entryFromZero = resolveCampaignEntryLives(afterGameOver, 'greece');
  assert(
    entryFromZero === MIN_ENTRY_LIVES && entryFromZero === 1,
    `Entry guardrail must clamp 0 -> ${MIN_ENTRY_LIVES}, got ${entryFromZero}`
  );

  // Persist 2 remaining lives -> next stage starts with 2 (NO automatic reset to 3!)
  const keptTwo = persistCampaignLives(save, 2, 'greece');
  assert(
    resolveCampaignEntryLives(keptTwo, 'greece') === 2,
    'Campaign must carry remaining lives (2) without resetting to 3'
  );

  // Cap checks: Greece = 5, Mesopotamia / Aethel = 4
  assert(getMaxLivesCapForWorld('greece') === MAX_LIVES_CAP_STANDARD, 'Greece cap should be 5');
  assert(
    getMaxLivesCapForWorld('mesopotamia') === MAX_LIVES_CAP_ADVANCED,
    'Mesopotamia cap should be 4'
  );
  assert(getMaxLivesCapForWorld('aethel') === MAX_LIVES_CAP_ADVANCED, 'Aethel cap should be 4');

  const highSave = { ...save, persistentLives: 5 };
  assert(
    resolveCampaignEntryLives(highSave, 'greece') === 5,
    'Greece allows up to 5 persistent lives'
  );
  assert(
    resolveCampaignEntryLives(highSave, 'mesopotamia') === 4,
    'Mesopotamia caps entry lives at 4'
  );
  assert(resolveCampaignEntryLives(highSave, 'aethel') === 4, 'Aethel caps entry lives at 4');

  console.log('✓ Persistent lives carry-over, MIN_ENTRY_LIVES=1 guardrail, and caps verified');
}

function testCampaignLifeGoals(): void {
  const baseSave = createDefaultSaveData();

  // 1. Primary goal: 0 drops grants +1 life (max +1 per stage even if multiple goals met!)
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
  assert(flawless.lifeGoalEarned === true, 'Flawless clear must earn life goal');
  assert(flawless.pendingBonusLife === 1, 'Max bonus is strictly +1 per stage');
  assert(flawless.nextPersistentLives === 3, '2 kept + 1 bonus = 3 persistent lives');

  const savedAfterFlawless = applyCampaignStageLifeGoal(baseSave, flawless);
  assert(savedAfterFlawless.persistentLives === 3, 'Saved persistentLives should be 3');
  assert(savedAfterFlawless.lifeGoalEarned === true, 'Saved lifeGoalEarned should be true');
  assert(savedAfterFlawless.pendingBonusLife === 1, 'Saved pendingBonusLife should be 1');

  // 2. Primary goal: first-time 3★ even if 1 life lost
  const firstThreeStars = evaluateCampaignLifeGoal({
    worldId: 'greece',
    remainingLives: 1,
    livesLostInStage: 1,
    earnedStars: 3,
    wasFirstCompletion: true,
    relicDestroyed: false,
    maxComboReached: 3,
    hadLastBallDrop: false,
  });
  assert(firstThreeStars.lifeGoalEarned === true, 'First-time 3★ must earn +1 life');
  assert(firstThreeStars.nextPersistentLives === 2, '1 kept + 1 bonus = 2');

  // 3. Secondary goal: Relic (R) destroyed
  const relicGoal = evaluateCampaignLifeGoal({
    worldId: 'mesopotamia',
    remainingLives: 2,
    livesLostInStage: 1,
    earnedStars: 2,
    wasFirstCompletion: false,
    relicDestroyed: true,
    maxComboReached: 2,
    hadLastBallDrop: false,
  });
  assert(relicGoal.lifeGoalEarned === true, 'Relic brick clear must grant +1 life');
  assert(relicGoal.nextPersistentLives === 3, '2 kept + 1 bonus = 3');

  // 4. Secondary goal: Combo >= 8 without last-ball drop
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
  assert(comboGoal.lifeGoalEarned === true, 'Combo 8x without last-ball drop earns +1 life');

  // Same combo WITH last-ball drop should NOT earn secondary combo goal
  const comboWithLastDrop = evaluateCampaignLifeGoal({
    worldId: 'aethel',
    remainingLives: 1,
    livesLostInStage: 1,
    earnedStars: 2,
    wasFirstCompletion: false,
    relicDestroyed: false,
    maxComboReached: LIFE_GOAL_COMBO_TARGET + 4,
    hadLastBallDrop: true,
  });
  assert(
    comboWithLastDrop.lifeGoalEarned === false,
    'Combo goal must NOT trigger if player lost last ball'
  );
  assert(comboWithLastDrop.nextPersistentLives === 1, 'Lives kept at 1');

  // 5. No post-stage bonus life when already at 3 or more lives!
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
    'Must NOT grant bonus life when player already has 3 lives'
  );
  assert(atThreeLives.nextPersistentLives === 3, 'Persistent lives stay at 3');

  // Also at cap (4/4 in Mesopotamia), bonus cannot exceed cap
  const atCap = evaluateCampaignLifeGoal({
    worldId: 'mesopotamia',
    remainingLives: 4,
    livesLostInStage: 0,
    earnedStars: 3,
    wasFirstCompletion: true,
    relicDestroyed: true,
    maxComboReached: 10,
    hadLastBallDrop: false,
  });
  assert(atCap.lifeGoalEarned === false, 'Cannot earn bonus life when already at cap');
  assert(atCap.nextPersistentLives === 4, 'Persistent lives remain clamped at cap 4');

  console.log('✓ Primary & secondary post-stage life goals and cap rules verified');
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
  assert(midStage.inEndgameTensionWindow === false, '50% destruction is outside tension window');
  assert(tensionStage.inEndgameTensionWindow === true, '82% destruction is inside tension window');
  assert(tensionStage.greedTrajectoryBias === true, 'Greed trajectory bias must be active in 75%–90%');

  // Verify real drop brake in 75%-90%
  assert(
    tensionStage.effectiveDropChance < midStage.effectiveDropChance * 0.6,
    `Expected sharp drop brake in 75%-90%: tension=${tensionStage.effectiveDropChance.toFixed(3)} vs mid=${midStage.effectiveDropChance.toFixed(3)}`
  );
  assert(
    tensionStage.pityBonusChance <= 0.041,
    `Pity bonus must be strictly curbed (<=0.04) in 75%-90%, got ${tensionStage.pityBonusChance}`
  );
  assert(
    tensionStage.positiveShare < midStage.positiveShare,
    `Positive share must drop in 75%-90%: tension=${tensionStage.positiveShare.toFixed(3)} vs mid=${midStage.positiveShare.toFixed(3)}`
  );
  assert(
    tensionStage.dropCooldownSec > midStage.dropCooldownSec,
    'Cooldown between drops must stretch during 75%-90% tension window'
  );
  assert(
    tensionStage.effectiveMaxPositiveDrops <= midStage.effectiveMaxPositiveDrops,
    'Positive drop budget must tighten in 75%-90%'
  );

  // Verify Abyss is strictly isolated from campaign 75%-90% brake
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
  assert(
    abyssParams.inEndgameTensionWindow === false && abyssParams.greedTrajectoryBias === false,
    'Endless Abyss must stay isolated from campaign 75%–90% drop brake'
  );
  assert(ABYSS_FIRST_BOSS_DEPTH_M === 25, 'Abyss constants remain intact and isolated');

  console.log(
    `✓ 75%–90% drop brake verified (chance ${(midStage.effectiveDropChance * 100).toFixed(1)}% -> ${(tensionStage.effectiveDropChance * 100).toFixed(1)}%, positive ${(midStage.positiveShare * 100).toFixed(0)}% -> ${(tensionStage.positiveShare * 100).toFixed(0)}%)`
  );
}

function testGreedDropTrajectories(): void {
  // Normal drop outside tension and without risky state falls vertically
  const safe = computeGreedDropVector(220, 220, 480, false, false, () => 0.5);
  assert(safe.isGreedDrop === false && safe.vx === 0, 'Normal drop falls straight down');

  // Drop in 75%–90% when paddle is on the LEFT half -> steers toward RIGHT flank!
  const leftPaddle = computeGreedDropVector(200, 110, 480, true, false, () => 0.5);
  assert(leftPaddle.isGreedDrop === true, 'Tension window drop must activate greed vector');
  assert(leftPaddle.vx >= 58, `Paddle on left should push drop right (+vx >= 58), got ${leftPaddle.vx}`);
  assert(leftPaddle.vy >= 185, `Greed drop falls briskly (vy >= 185), got ${leftPaddle.vy}`);

  // Drop in 75%–90% when paddle is on the RIGHT half -> steers toward LEFT flank!
  const rightPaddle = computeGreedDropVector(280, 380, 480, true, false, () => 0.5);
  assert(rightPaddle.isGreedDrop === true, 'Tension window drop must activate greed vector');
  assert(rightPaddle.vx <= -58, `Paddle on right should push drop left (vx <= -58), got ${rightPaddle.vx}`);

  console.log('✓ Greed-dilemma lateral/flank drop trajectories verified');
}

testPersistentLivesAndGuardrail();
testCampaignLifeGoals();
testEndgameTensionDropBrake();
testGreedDropTrajectories();
console.log('ALL CAMPAIGN LIVES & ENDGAME TENSION TESTS PASSED!');
