import {
  computeUnlockedPantheonsStarsSummary,
  getActiveBottomNavTab,
  renderPersistentBottomNavMarkup,
  renderPersistentHeaderMarkup,
  renderPlayerProfileCardMarkup,
  renderPlayerProfileModalMarkup,
} from './hubShell';
import { LIFE_REGEN_INTERVAL_MS, reconcileLivesRegen } from './livesRegen';
import { isOrbUnlocked, isPaddleUnlocked } from './loadout';
import {
  getBlockVisibilityState,
  getFinalBossRevealState,
  getSubBossRevealState,
  isMapNodeInteractive,
} from './mapProgression';
import {
  buyPowerUpgrade,
  createDefaultSaveData,
  DEV_INFINITE_DRACHMAS,
  getEffectiveDrachmas,
  getWorldMaxStars,
  isDeveloperMode,
  isWorldUnlocked,
  recordStageCompletion,
  spendDrachmas,
  updateSettings,
} from './storage';
import { isTelemetryDeveloperMode, setTelemetryDeveloperMode } from './telemetry';
import { WORLDS } from './worlds';

function assert(cond: boolean, message: string): void {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function testCleanPersistentHeader(): void {
  const t0 = 1_700_000_000_000;
  const fullLives = reconcileLivesRegen({ currentLives: 3, lastLifeRegenAt: null }, t0, LIFE_REGEN_INTERVAL_MS);
  const regenLives = reconcileLivesRegen({ currentLives: 2, lastLifeRegenAt: t0 }, t0 + 40_000, LIFE_REGEN_INTERVAL_MS);

  const fullHeader = renderPersistentHeaderMarkup(fullLives, 1042);
  assert(fullHeader.includes('gb-hub-lives-widget'), 'Header must contain lives widget');
  assert(!fullHeader.includes('gb-lives-timer'), 'Header must hide timer at 3/3 lives');
  assert(fullHeader.includes('1.042') || fullHeader.includes('1,042') || fullHeader.includes('1042'), 'Header must display Drachmas balance');
  assert(!fullHeader.includes('1/315') && !fullHeader.includes('Estrelas'), 'Header must NOT display star counter (1/xxx)');
  assert(!fullHeader.includes('data-action="back"') && !fullHeader.includes('←'), 'Header must NOT include back-to-Hub button');

  const regenHeader = renderPersistentHeaderMarkup(regenLives, 500);
  assert(regenHeader.includes('14:20'), `Header must display live MM:SS countdown (14:20), got: ${regenHeader}`);
  console.log('✓ Clean persistent header verified (no star badge, no back-to-Hub button, lives + Drachmas intact)');
}

function testPersistentBottomNavActiveStates(): void {
  assert(getActiveBottomNavTab('menu', false) === 'battle', 'Hub -> battle');
  assert(getActiveBottomNavTab('levels', false) === 'battle', 'Map -> battle');
  assert(getActiveBottomNavTab('shop', false) === 'shop', 'Shop -> shop');
  assert(getActiveBottomNavTab('ranking', false) === 'ranking', 'Heroes -> ranking');
  assert(getActiveBottomNavTab('abyss', false) === 'abyss', 'Abyss -> abyss');
  assert(getActiveBottomNavTab('shop', true) === 'missions', 'Missions modal overrides active tab to missions');

  const navShopHtml = renderPersistentBottomNavMarkup('shop', { shop: 0, heroes: 2, missions: 1 });
  assert(navShopHtml.includes('LOJA') && navShopHtml.includes('HERÓIS') && navShopHtml.includes('BATALHA') && navShopHtml.includes('ABISMO') && navShopHtml.includes('MISSÕES'), 'All 5 tabs must render');
  assert(navShopHtml.includes('data-shell-tab="shop"') && navShopHtml.includes('gb-nav-tab active'), 'Active tab class applied on shop');
  assert(navShopHtml.includes('gb-nav-badge-heroes') && navShopHtml.includes('>2<'), 'Heroes badge rendered');
  console.log('✓ Persistent 5-tab bottom navigation active states & badges verified');
}

function testUnlockedPantheonsStarsInProfile(): void {
  const greece = WORLDS.find((w) => w.id === 'greece')!;
  const mesopotamia = WORLDS.find((w) => w.id === 'mesopotamia')!;
  const aethel = WORLDS.find((w) => w.id === 'aethel')!;

  const greeceMax = getWorldMaxStars(greece);
  const mesoMax = getWorldMaxStars(mesopotamia);
  const aethelMax = getWorldMaxStars(aethel);

  // 1. Fresh save: ONLY Greece is unlocked
  let save = createDefaultSaveData();
  const initialSummary = computeUnlockedPantheonsStarsSummary(save, WORLDS);
  assert(initialSummary.unlockedPantheonCount === 1, `Expected 1 unlocked pantheon, got ${initialSummary.unlockedPantheonCount}`);
  assert(
    initialSummary.unlockedPantheonsMaxStars === greeceMax,
    `Fresh save max stars must equal Greece only (${greeceMax}), got ${initialSummary.unlockedPantheonsMaxStars}`
  );
  assert(initialSummary.earnedStars === 0, 'Fresh save earned stars must be 0');

  // 2. Earn stars in Greece -> reactively updates within Greece ceiling
  save = recordStageCompletion(save, 'greece', greece.levels[0].stageId, greece.levels[0].id, 50, 3, greece.levels.length);
  save = recordStageCompletion(save, 'greece', greece.levels[1].stageId, greece.levels[1].id, 60, 2, greece.levels.length);

  // Inject stray stars into locked Mesopotamia (must be ignored & never exceed unlocked ceiling!)
  save = {
    ...save,
    stages: {
      ...save.stages,
      [mesopotamia.levels[0].stageId]: { completed: true, stars: 3, bestScore: 100 },
    },
  };

  const afterGreeceProgress = computeUnlockedPantheonsStarsSummary(save, WORLDS);
  assert(afterGreeceProgress.unlockedPantheonsMaxStars === greeceMax, 'Locked Mesopotamia max stars must stay excluded');
  assert(afterGreeceProgress.earnedStars === 5, `Expected 5 stars from unlocked Greece only, got ${afterGreeceProgress.earnedStars}`);
  assert(afterGreeceProgress.earnedStars <= afterGreeceProgress.unlockedPantheonsMaxStars, 'earnedStars clamped <= unlockedPantheonsMaxStars');

  const cardHtml = renderPlayerProfileCardMarkup(afterGreeceProgress);
  assert(cardHtml.includes('GODBREAKER') && cardHtml.includes(`5/${greeceMax}`), 'Profile card shows GODBREAKER and earned/unlockedMax');
  const modalHtml = renderPlayerProfileModalMarkup(afterGreeceProgress, 1200);
  assert(modalHtml.includes(`★ 5 / ${greeceMax}`), 'Profile modal shows ★ earned / unlockedMax');
  assert(modalHtml.includes(greece.shortName) && !modalHtml.includes(mesopotamia.shortName), 'Modal lists ONLY unlocked pantheons');

  // 3. Defeat Zeus (Greece final boss) -> Mesopotamia unlocks -> ceiling grows reactively to Greece + Mesopotamia!
  const zeusLevel = greece.levels.find((l) => l.stageId === greece.finalBossId)!;
  save = recordStageCompletion(save, 'greece', zeusLevel.stageId, zeusLevel.id, 300, 3, greece.levels.length);
  const afterMesoUnlock = computeUnlockedPantheonsStarsSummary(save, WORLDS);
  assert(afterMesoUnlock.unlockedPantheonCount === 2, `Expected 2 unlocked pantheons, got ${afterMesoUnlock.unlockedPantheonCount}`);
  assert(
    afterMesoUnlock.unlockedPantheonsMaxStars === greeceMax + mesoMax,
    `Unlocked max stars must expand to Greece+Mesopotamia (${greeceMax + mesoMax}), got ${afterMesoUnlock.unlockedPantheonsMaxStars}`
  );
  assert(afterMesoUnlock.earnedStars === 11, `Expected 5 + 3 (Zeus) + 3 (Mesopotamia) = 11 stars, got ${afterMesoUnlock.earnedStars}`);

  const modal2Html = renderPlayerProfileModalMarkup(afterMesoUnlock, 1500);
  assert(modal2Html.includes(greece.shortName) && modal2Html.includes(mesopotamia.shortName) && !modal2Html.includes(aethel.shortName), 'Modal includes newly unlocked Mesopotamia and still excludes locked Aethel');

  // 4. Defeat Marduk -> Aethel unlocks -> ceiling expands to all 3 playable pantheons
  const mardukLevel = mesopotamia.levels.find((l) => l.stageId === mesopotamia.finalBossId)!;
  save = recordStageCompletion(save, 'mesopotamia', mardukLevel.stageId, mardukLevel.id, 400, 3, mesopotamia.levels.length);
  const afterAethelUnlock = computeUnlockedPantheonsStarsSummary(save, WORLDS);
  assert(afterAethelUnlock.unlockedPantheonCount === 3, 'All 3 playable pantheons unlocked');
  assert(
    afterAethelUnlock.unlockedPantheonsMaxStars === greeceMax + mesoMax + aethelMax,
    `All 3 unlocked max stars must equal ${greeceMax + mesoMax + aethelMax}`
  );

  console.log('✓ Player profile modal & card stars strictly capped to unlocked pantheons and reactive on unlock!');
}

function testDeveloperModeFullUnlockInfiniteGoldAndFlag(): void {
  let save = createDefaultSaveData();
  assert(!isDeveloperMode(save), 'Developer mode must be OFF by default');

  save = updateSettings(save, { developerMode: true, unlockAllLevels: true });
  assert(isDeveloperMode(save), 'Developer mode active');
  assert(getEffectiveDrachmas(save) === DEV_INFINITE_DRACHMAS, 'Infinite drachmas active in Dev Mode');

  // All playable pantheons, blocks, sub-bosses, final bosses, and boss loadouts unlocked!
  for (const w of WORLDS.filter((world) => world.playable)) {
    assert(isWorldUnlocked(save, w, WORLDS), `Dev mode unlocks pantheon ${w.id}`);
    for (const blk of w.blocks) {
      assert(getBlockVisibilityState(save, w, blk.blockIndex) === 'visible', `Block ${blk.blockId} visible`);
      if (blk.subBoss) {
        assert(getSubBossRevealState(save, w, blk.blockIndex) === 'revealed', `Sub-boss ${blk.subBoss.stageId} revealed`);
      }
    }
    assert(getFinalBossRevealState(save, w) === 'revealed', `Final boss ${w.finalBossId} revealed`);
    const finalNode = w.mapNodes.find((n) => n.stageId === w.finalBossId)!;
    assert(isMapNodeInteractive(save, w, finalNode), `Final boss ${w.finalBossId} interactive`);
  }

  assert(isPaddleUnlocked(save, 'solis') && isOrbUnlocked(save, 'aethel'), 'Boss loadouts unlocked in Dev Mode');

  // Infinite spending works with 0 real drachmas and does NOT corrupt real drachmas balance!
  const afterBuy = buyPowerUpgrade(save, 'upg_laser', 110000);
  assert(afterBuy.powerLevels.upg_laser === 1 && afterBuy.drachmas === 0, 'Dev upgrade succeeds without corrupting real balance');
  assert(spendDrachmas(afterBuy, 50000) !== null, 'Dev spendDrachmas never fails');

  // Header shows DEV badge and ∞
  const fullLives = reconcileLivesRegen({ currentLives: 3, lastLifeRegenAt: null }, Date.now(), LIFE_REGEN_INTERVAL_MS);
  const devHeader = renderPersistentHeaderMarkup(fullLives, 0, true);
  assert(devHeader.includes('DEV') && devHeader.includes('∞'), 'Header displays DEV badge and ∞');

  // Telemetry developerMode flag toggles cleanly
  setTelemetryDeveloperMode(true);
  assert(isTelemetryDeveloperMode() === true, 'Telemetry dev flag ON');
  setTelemetryDeveloperMode(false);
  assert(isTelemetryDeveloperMode() === false, 'Telemetry dev flag OFF');

  console.log('✓ Developer Mode full unlock, infinite Drachmas, DEV badge & telemetry isolation flag verified!');
}

testCleanPersistentHeader();
testPersistentBottomNavActiveStates();
testUnlockedPantheonsStarsInProfile();
testDeveloperModeFullUnlockInfiniteGoldAndFlag();
console.log('ALL HUB SHELL, HEADER, DEV MODE & PLAYER PROFILE TESTS PASSED!');
