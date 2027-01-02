import {
  AbyssRunRecord,
  AbyssStatsSummary,
  BallSkinId,
  GameSettings,
  GodThemeId,
  LevelProgress,
  PaddleSkinId,
  PowerId,
  SaveData,
  StageEncounterKind,
  SubBossPowerId,
  WorldDef,
} from './types';
import {
  LIFE_REGEN_INTERVAL_MS,
  MAX_LIVES,
  reconcileLivesRegen,
  updateCampaignLivesWithRegen,
  type LivesRegenSnapshot,
} from './livesRegen';
import {
  syncPantheonPowerPoolsFromStages,
  unlockSubBossPowerForStage,
} from './subBossPowerPool';
import { scheduleLocalSaveBackup } from './telemetry';

export const STORAGE_KEY = 'arkagod_save_v5';
export const SCHEMA_VERSION = '2.0.0';
export const ECONOMY_RESET_VERSION = 'real_economy_v1';
export const STARTING_DRACHMAS = 0;
export const DEV_INFINITE_DRACHMAS = 999_999_999;

export function isDeveloperMode(data: SaveData): boolean {
  return Boolean(data.settings?.developerMode || data.settings?.unlockAllLevels);
}

export function getEffectiveDrachmas(data: SaveData): number {
  return isDeveloperMode(data) ? DEV_INFINITE_DRACHMAS : data.drachmas;
}

/** Persistent campaign life economy guardrails (absolute cap MAX_LIVES = 3, isolated from Endless Abyss!) */
export const MIN_ENTRY_LIVES = 2;
export const NORMAL_STAGE_MIN_ENTRY_LIVES = 2;
export const BOSS_STAGE_ENTRY_LIVES = MAX_LIVES;
export const STARTING_CAMPAIGN_LIVES = MAX_LIVES;
export const LIFE_GOAL_MAX_LIVES = MAX_LIVES;
export const MAX_LIVES_CAP_STANDARD = MAX_LIVES;
export const MAX_LIVES_CAP_ADVANCED = MAX_LIVES;
export const LIFE_GOAL_COMBO_TARGET = 8;

export function getMaxLivesCapForWorld(_worldId: GodThemeId): number {
  return MAX_LIVES;
}

export interface CampaignLifeGoalInput {
  worldId: GodThemeId;
  encounterKind?: StageEncounterKind;
  remainingLives: number;
  livesLostInStage: number;
  earnedStars: number;
  wasFirstCompletion: boolean;
  relicDestroyed: boolean;
  maxComboReached: number;
  hadLastBallDrop: boolean;
}

export interface CampaignLifeGoalEvaluation {
  lifeGoalEarned: boolean;
  pendingBonusLife: number;
  reason: string | null;
  keptLives: number;
  nextPersistentLives: number;
  maxCap: number;
}

/**
 * Evaluates post-stage life progression (absolute ceiling `MAX_LIVES = 3`):
 * - Boss/Sub-boss clear (`sub_boss` / `final_boss`): always refills next stage to `3/3`.
 * - Normal stage (`phase`): grants `+1` base completion life + optional goal bonus, strictly clamped to `3/3`.
 *   (Never exceeds `3`, and never awards bonus life when already at `3/3`.)
 */
export function evaluateCampaignLifeGoal(
  input: CampaignLifeGoalInput
): CampaignLifeGoalEvaluation {
  const maxCap = MAX_LIVES;
  const keptLives = Math.max(0, Math.min(maxCap, Math.floor(input.remainingLives)));
  const isBossEncounter =
    input.encounterKind === 'sub_boss' || input.encounterKind === 'final_boss';

  if (isBossEncounter) {
    const gained = Math.max(0, maxCap - keptLives);
    return {
      lifeGoalEarned: gained > 0,
      pendingBonusLife: gained > 0 ? 1 : 0,
      reason: gained > 0 ? 'Chefe derrotado' : null,
      keptLives,
      nextPersistentLives: maxCap,
      maxCap,
    };
  }

  let goalMet = false;
  let reason: string | null = null;

  if (input.livesLostInStage === 0) {
    goalMet = true;
    reason = 'Sem perder bola';
  } else if (input.wasFirstCompletion && input.earnedStars >= 3) {
    goalMet = true;
    reason = '3 ★ inéditas';
  } else if (input.relicDestroyed) {
    goalMet = true;
    reason = 'Relíquia destruída';
  } else if (input.maxComboReached >= LIFE_GOAL_COMBO_TARGET && !input.hadLastBallDrop) {
    goalMet = true;
    reason = `Combo ${LIFE_GOAL_COMBO_TARGET}x`;
  }

  // Normal stage clear: +1 base life + +1 goal bonus (if met), strictly clamped to MAX_LIVES = 3!
  const baseGain = keptLives < maxCap ? 1 : 0;
  const goalBonus = goalMet ? 1 : 0;
  const nextPersistentLives = Math.min(maxCap, Math.max(NORMAL_STAGE_MIN_ENTRY_LIVES, keptLives + baseGain + goalBonus));
  const totalAdded = Math.max(0, nextPersistentLives - keptLives);
  const lifeGoalEarned = totalAdded > 0;

  return {
    lifeGoalEarned,
    pendingBonusLife: lifeGoalEarned ? 1 : 0,
    reason: lifeGoalEarned ? (reason ?? 'Fase concluída') : null,
    keptLives,
    nextPersistentLives,
    maxCap,
  };
}

const LEGACY_SAVE_KEYS = [
  'arkagod_save_v1',
  'arkagod_save_v2',
  'arkagod_save_v3',
  'arkagod_save_v4',
];

export interface WorldStats {
  totalLevels: number;
  completedCount: number;
  phasesCompleted: number;
  subBossesDefeated: number;
  totalStars: number;
  bossDefeated: boolean;
  fullyCompleted: boolean;
}

const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  musicEnabled: true,
  hapticsEnabled: true,
  controlMode: 'direct',
  unlockAllLevels: false,
  developerMode: false,
};

const DEFAULT_POWER_LEVELS: Record<PowerId, number> = {
  upg_multiball: 0,
  upg_expand: 0,
  upg_laser: 0,
  upg_fireball: 0,
  upg_shield: 0,
  upg_extralife: 0,
  upg_shrink: 0,
  upg_speedup: 0,
  upg_slow_paddle: 0,
  upg_mini_ball: 0,
  thunder_blessing: 0,
  storm_orb: 0,
  aegis_temper: 0,
  steel_orb: 0,
  storm_ward: 0,
  midas_magnet: 0,
  midas_crystals: 0,
  relic_duration: 0,
  start_shield: 0,
};

const DEFAULT_PADDLE_LEVELS: Record<PaddleSkinId, number> = {
  classic: 0,
  thunder: 0,
  marduk: 0,
  solis: 0,
  fiery: 0,
  frost: 0,
  gold: 0,
};

const DEFAULT_ORB_LEVELS: Record<BallSkinId, number> = {
  steel: 0,
  storm: 0,
  marduk: 0,
  aethel: 0,
  fiery: 0,
  frost: 0,
  solar: 0,
};

const VALID_PADDLES: PaddleSkinId[] = ['classic', 'thunder', 'marduk', 'solis'];
const VALID_BALLS: BallSkinId[] = ['steel', 'storm', 'marduk', 'aethel'];

export function createDefaultSaveData(): SaveData {
  const stages: Record<string, LevelProgress> = {};
  return {
    schemaVersion: SCHEMA_VERSION,
    economyResetVersion: ECONOMY_RESET_VERSION,
    unlockedByWorld: {
      greece: 1,
      mesopotamia: 1,
      aethel: 1,
      egypt: 1,
      mesoamerica: 1,
      norse: 1,
      yoruba: 1,
    },
    stages,
    levels: {},
    pantheonPowerPools: syncPantheonPowerPoolsFromStages(undefined, stages),
    seenDomainIntros: {},
    drachmas: STARTING_DRACHMAS,
    powerLevels: { ...DEFAULT_POWER_LEVELS },
    paddleLevels: { ...DEFAULT_PADDLE_LEVELS },
    orbLevels: { ...DEFAULT_ORB_LEVELS },
    selectedPaddle: 'classic',
    selectedBall: 'steel',
    highScores: [],
    abyssBestWaveByTier: {},
    persistentLives: STARTING_CAMPAIGN_LIVES,
    lastLifeRegenAt: null,
    pendingBonusLife: 0,
    lifeGoalEarned: false,
    lifeGoalReason: null,
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function levelKey(worldId: GodThemeId, levelId: number): string {
  return `${worldId}:${levelId}`;
}

export function getStageProgress(data: SaveData, stageId: string): LevelProgress | undefined {
  return data.stages?.[stageId];
}

export function getLevelProgress(
  data: SaveData,
  worldId: GodThemeId,
  levelIdOrStageId: number | string
): LevelProgress | undefined {
  if (typeof levelIdOrStageId === 'string') {
    return data.stages?.[levelIdOrStageId];
  }
  return data.levels?.[levelKey(worldId, levelIdOrStageId)];
}

export function getWorldStats(data: SaveData, world: WorldDef): WorldStats {
  const totalLevels = world.levels.length;
  let completedCount = 0;
  let phasesCompleted = 0;
  let subBossesDefeated = 0;
  let totalStars = 0;

  for (const lvl of world.levels) {
    const prog = data.stages?.[lvl.stageId] ?? data.levels?.[levelKey(world.id, lvl.id)];
    if (prog?.completed) {
      completedCount += 1;
      totalStars += prog.stars ?? 0;
      if (lvl.encounterKind === 'phase') {
        phasesCompleted += 1;
      } else if (lvl.encounterKind === 'sub_boss') {
        subBossesDefeated += 1;
      }
    }
  }

  const finalBossProg = data.stages?.[world.finalBossId];
  const bossDefeated = Boolean(finalBossProg?.completed);
  const fullyCompleted = totalLevels > 0 && completedCount >= totalLevels;

  return {
    totalLevels,
    completedCount,
    phasesCompleted,
    subBossesDefeated,
    totalStars,
    bossDefeated,
    fullyCompleted,
  };
}

export function isStageReachableByPath(
  data: SaveData,
  world: WorldDef,
  stageId: string
): boolean {
  if (!world.mapNodes.length) return false;
  if (world.mapNodes[0].stageId === stageId) return true;
  if (getStageProgress(data, stageId)?.completed) return true;

  for (const node of world.mapNodes) {
    if (node.next.includes(stageId)) {
      if (getStageProgress(data, node.stageId)?.completed) {
        return true;
      }
    }
  }
  return false;
}

export function isStagePlayable(data: SaveData, world: WorldDef, stageId: string): boolean {
  if (!world.playable) return false;
  if (isDeveloperMode(data)) return true;
  return isStageReachableByPath(data, world, stageId);
}

/** Casual pantheon unlock threshold: 70% of max cumulative stars across all prior pantheons */
export const PANTHEON_UNLOCK_STAR_RATIO = 0.7;

export interface PantheonUnlockStatus {
  unlocked: boolean;
  requiredStars: number;
  currentStars: number;
  missingStars: number;
  maxPriorStars: number;
  prevBossDefeated: boolean;
  ratio: number;
}

export function getWorldPhaseCount(world: WorldDef): number {
  const fromLevels = world.levels.filter((l) => l.encounterKind === 'phase').length;
  if (fromLevels > 0) return fromLevels;
  const fromBlocks = world.blocks.reduce(
    (sum, b) => sum + Math.max(0, b.phaseRange[1] - b.phaseRange[0] + 1),
    0
  );
  return fromBlocks > 0 ? fromBlocks : 100;
}

export function getWorldMaxStars(world: WorldDef): number {
  if (world.levels.length > 0) {
    return world.levels.length * 3;
  }
  const phaseCount = getWorldPhaseCount(world);
  const subBossCount = world.blocks.filter((b) => Boolean(b.subBoss)).length;
  return (phaseCount + subBossCount + 1) * 3;
}

export function getGlobalEarnedStars(data: SaveData, allWorlds: WorldDef[]): number {
  let total = 0;
  for (const w of allWorlds) {
    total += getWorldStats(data, w).totalStars;
  }
  return total;
}

/**
 * Evaluates casual Pantheon unlocking via EITHER path:
 * 1) Reaching 70% of the cumulative max stars across all preceding Pantheons
 *    (Grécia: 0 ★ | Mesopotâmia: 221 ★ | Aethel: 441 ★), OR
 * 2) Defeating the Final Boss of the previous Pantheon (even with fewer stars!).
 */
export function getPantheonUnlockStatus(
  data: SaveData,
  world: WorldDef,
  allWorlds: WorldDef[]
): PantheonUnlockStatus {
  const currentStars = getGlobalEarnedStars(data, allWorlds);
  const priorWorlds = allWorlds.filter((w) => w.order < world.order);
  const maxPriorStars = priorWorlds.reduce((sum, w) => sum + getWorldMaxStars(w), 0);
  const requiredStars =
    world.order <= 1 || !world.unlockAfterWorldId
      ? 0
      : Math.ceil(maxPriorStars * PANTHEON_UNLOCK_STAR_RATIO);
  const missingStars = Math.max(0, requiredStars - currentStars);

  const prevWorld = world.unlockAfterWorldId
    ? allWorlds.find((w) => w.id === world.unlockAfterWorldId)
    : undefined;
  const prevBossDefeated = Boolean(prevWorld && data.stages?.[prevWorld.finalBossId]?.completed);

  const unlocked =
    world.playable &&
    (isDeveloperMode(data) ||
      requiredStars === 0 ||
      currentStars >= requiredStars ||
      prevBossDefeated);

  return {
    unlocked,
    requiredStars,
    currentStars,
    missingStars,
    maxPriorStars,
    prevBossDefeated,
    ratio: PANTHEON_UNLOCK_STAR_RATIO,
  };
}

export function isWorldUnlocked(
  data: SaveData,
  world: WorldDef,
  allWorlds: WorldDef[]
): boolean {
  return getPantheonUnlockStatus(data, world, allWorlds).unlocked;
}

function sweepLegacyProfileBalances(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    for (const key of LEGACY_SAVE_KEYS) {
      const legacyRaw = localStorage.getItem(key);
      if (!legacyRaw) continue;
      try {
        const legacyParsed = JSON.parse(legacyRaw) as Record<string, unknown>;
        if (legacyParsed && typeof legacyParsed === 'object' && legacyParsed.drachmas !== 0) {
          legacyParsed.drachmas = 0;
          legacyParsed.economyResetVersion = ECONOMY_RESET_VERSION;
          localStorage.setItem(key, JSON.stringify(legacyParsed));
        }
      } catch {
        localStorage.removeItem(key);
      }
    }
    // Also zero any additional custom/multi-profile keys matching `arkagod_save*` or `godbreaker_save*`
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || k === STORAGE_KEY) continue;
      if (!/^(arkagod|godbreaker)_save/i.test(k)) continue;
      const otherRaw = localStorage.getItem(k);
      if (!otherRaw) continue;
      try {
        const otherParsed = JSON.parse(otherRaw) as Record<string, unknown>;
        if (
          otherParsed &&
          typeof otherParsed === 'object' &&
          otherParsed.economyResetVersion !== ECONOMY_RESET_VERSION
        ) {
          otherParsed.drachmas = 0;
          otherParsed.economyResetVersion = ECONOMY_RESET_VERSION;
          localStorage.setItem(k, JSON.stringify(otherParsed));
        }
      } catch {
        // Ignore unparseable legacy entries
      }
    }
  } catch {
    // Ignore storage access restrictions
  }
}

export function loadSaveData(): SaveData {
  const fallback = createDefaultSaveData();
  try {
    if (typeof localStorage === 'undefined') return fallback;
    sweepLegacyProfileBalances();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveData>;

    const stages: Record<string, LevelProgress> =
      parsed.stages && typeof parsed.stages === 'object' ? { ...parsed.stages } : {};
    const levels: Record<string, LevelProgress> =
      parsed.levels && typeof parsed.levels === 'object' ? { ...parsed.levels } : {};

    const selectedPaddle: PaddleSkinId =
      parsed.selectedPaddle && VALID_PADDLES.includes(parsed.selectedPaddle)
        ? parsed.selectedPaddle
        : 'classic';
    const selectedBall: BallSkinId =
      parsed.selectedBall && VALID_BALLS.includes(parsed.selectedBall)
        ? parsed.selectedBall
        : 'steel';

    const needsEconomyReset = parsed.economyResetVersion !== ECONOMY_RESET_VERSION;
    const resolvedDrachmas = needsEconomyReset
      ? STARTING_DRACHMAS
      : typeof parsed.drachmas === 'number' && Number.isFinite(parsed.drachmas)
        ? Math.max(0, Math.floor(parsed.drachmas))
        : STARTING_DRACHMAS;

    const merged: SaveData = {
      schemaVersion: SCHEMA_VERSION,
      economyResetVersion: ECONOMY_RESET_VERSION,
      unlockedByWorld: {
        ...fallback.unlockedByWorld,
        ...(parsed.unlockedByWorld ?? {}),
      },
      stages,
      levels,
      pantheonPowerPools: syncPantheonPowerPoolsFromStages(parsed.pantheonPowerPools, stages),
      seenDomainIntros: { ...(parsed.seenDomainIntros ?? {}) },
      drachmas: resolvedDrachmas,
      powerLevels: {
        ...DEFAULT_POWER_LEVELS,
        ...(parsed.powerLevels ?? {}),
      },
      paddleLevels: Object.fromEntries(
        Object.entries({
          ...DEFAULT_PADDLE_LEVELS,
          ...(parsed.paddleLevels ?? {}),
        }).map(([k, v]) => [k, Math.max(0, Math.min(5, Number.isFinite(v) ? Math.round(v) : 0))])
      ) as Record<PaddleSkinId, number>,
      orbLevels: Object.fromEntries(
        Object.entries({
          ...DEFAULT_ORB_LEVELS,
          ...(parsed.orbLevels ?? {}),
        }).map(([k, v]) => [k, Math.max(0, Math.min(5, Number.isFinite(v) ? Math.round(v) : 0))])
      ) as Record<BallSkinId, number>,
      selectedPaddle,
      selectedBall,
      highScores: Array.isArray(parsed.highScores) ? parsed.highScores : [],
      abyssBestWaveByTier:
        parsed.abyssBestWaveByTier && typeof parsed.abyssBestWaveByTier === 'object'
          ? { ...parsed.abyssBestWaveByTier }
          : {},
      abyssStats:
        parsed.abyssStats && typeof parsed.abyssStats === 'object'
          ? {
              totalRuns: Math.max(0, Number(parsed.abyssStats.totalRuns) || 0),
              bestDepthMeters: Math.max(0, Number(parsed.abyssStats.bestDepthMeters) || 0),
              totalDepthMeters: Math.max(0, Number(parsed.abyssStats.totalDepthMeters) || 0),
              bestDurationSec: Math.max(0, Number(parsed.abyssStats.bestDurationSec) || 0),
              totalDurationSec: Math.max(0, Number(parsed.abyssStats.totalDurationSec) || 0),
              bestBossesInRun: Math.max(0, Number(parsed.abyssStats.bestBossesInRun) || 0),
              totalBossesDefeated: Math.max(0, Number(parsed.abyssStats.totalBossesDefeated) || 0),
              bestDrachmasInRun: Math.max(0, Number(parsed.abyssStats.bestDrachmasInRun) || 0),
              totalDrachmasEarned: Math.max(0, Number(parsed.abyssStats.totalDrachmasEarned) || 0),
              recentRuns: Array.isArray(parsed.abyssStats.recentRuns)
                ? parsed.abyssStats.recentRuns.slice(0, 5)
                : [],
            }
          : undefined,
      persistentLives:
        typeof parsed.persistentLives === 'number' && Number.isFinite(parsed.persistentLives)
          ? Math.max(0, Math.min(MAX_LIVES, Math.floor(parsed.persistentLives)))
          : STARTING_CAMPAIGN_LIVES,
      lastLifeRegenAt:
        typeof parsed.lastLifeRegenAt === 'number' && Number.isFinite(parsed.lastLifeRegenAt)
          ? Math.floor(parsed.lastLifeRegenAt)
          : null,
      pendingBonusLife:
        typeof parsed.pendingBonusLife === 'number' && parsed.pendingBonusLife > 0 ? 1 : 0,
      lifeGoalEarned: Boolean(parsed.lifeGoalEarned),
      lifeGoalReason: typeof parsed.lifeGoalReason === 'string' ? parsed.lifeGoalReason : null,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
        developerMode: Boolean(
          parsed.settings?.developerMode || parsed.settings?.unlockAllLevels
        ),
        unlockAllLevels: Boolean(
          parsed.settings?.developerMode || parsed.settings?.unlockAllLevels
        ),
      },
    };
    const regenSnap = reconcileLivesRegen(
      {
        currentLives: merged.persistentLives ?? STARTING_CAMPAIGN_LIVES,
        lastLifeRegenAt: merged.lastLifeRegenAt ?? null,
      },
      Date.now(),
      LIFE_REGEN_INTERVAL_MS
    );
    const reconciled: SaveData = {
      ...merged,
      persistentLives: regenSnap.currentLives,
      lastLifeRegenAt: regenSnap.lastLifeRegenAt,
    };
    if (needsEconomyReset || regenSnap.stateChanged) {
      saveSaveData(reconciled);
    }
    return reconciled;
  } catch {
    return fallback;
  }
}

export function saveSaveData(data: SaveData): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    scheduleLocalSaveBackup(data);
  } catch {
    // Ignore quota/storage errors in private browsing or test environments
  }
}

export function addTreasuryLoot(data: SaveData, amount: number): SaveData {
  const delta = Math.max(0, Math.floor(amount));
  if (delta <= 0) return data;
  const next: SaveData = {
    ...data,
    drachmas: Math.max(0, data.drachmas + delta),
  };
  saveSaveData(next);
  return next;
}

export function spendDrachmas(data: SaveData, amount: number): SaveData | null {
  if (isDeveloperMode(data)) {
    return data;
  }
  const cost = Math.max(0, Math.floor(amount));
  if (data.drachmas < cost) return null;
  const next: SaveData = {
    ...data,
    drachmas: Math.max(0, data.drachmas - cost),
  };
  saveSaveData(next);
  return next;
}

export function buyPowerUpgrade(
  data: SaveData,
  powerId: PowerId,
  cost: number,
  maxLevel = 5
): SaveData {
  const devMode = isDeveloperMode(data);
  const currentLevel = data.powerLevels[powerId] ?? 0;
  if (currentLevel >= maxLevel || (!devMode && data.drachmas < cost)) return data;
  const next: SaveData = {
    ...data,
    drachmas: devMode ? data.drachmas : Math.max(0, data.drachmas - cost),
    powerLevels: {
      ...data.powerLevels,
      [powerId]: currentLevel + 1,
    },
  };
  saveSaveData(next);
  return next;
}

export function upgradePaddleLevel(
  data: SaveData,
  paddleId: PaddleSkinId,
  cost: number,
  maxLevel = 5
): SaveData {
  // Base starter paddle (Clássica) cannot be upgraded
  if (paddleId === 'classic') return data;
  const devMode = isDeveloperMode(data);
  const currentLevel = data.paddleLevels[paddleId] ?? 0;
  if (currentLevel >= maxLevel || (!devMode && data.drachmas < cost)) return data;
  const next: SaveData = {
    ...data,
    drachmas: devMode ? data.drachmas : Math.max(0, data.drachmas - cost),
    paddleLevels: {
      ...data.paddleLevels,
      [paddleId]: currentLevel + 1,
    },
  };
  saveSaveData(next);
  return next;
}

export function upgradeOrbLevel(
  data: SaveData,
  orbId: BallSkinId,
  cost: number,
  maxLevel = 5
): SaveData {
  // Base starter ball (Aço) cannot be upgraded
  if (orbId === 'steel') return data;
  const devMode = isDeveloperMode(data);
  const currentLevel = data.orbLevels[orbId] ?? 0;
  if (currentLevel >= maxLevel || (!devMode && data.drachmas < cost)) return data;
  const next: SaveData = {
    ...data,
    drachmas: devMode ? data.drachmas : Math.max(0, data.drachmas - cost),
    orbLevels: {
      ...data.orbLevels,
      [orbId]: currentLevel + 1,
    },
  };
  saveSaveData(next);
  return next;
}

export function updateLoadout(
  data: SaveData,
  partial: { selectedPaddle?: PaddleSkinId; selectedBall?: BallSkinId }
): SaveData {
  const next: SaveData = {
    ...data,
    selectedPaddle: partial.selectedPaddle ?? data.selectedPaddle,
    selectedBall: partial.selectedBall ?? data.selectedBall,
  };
  saveSaveData(next);
  return next;
}

export function updateSettings(data: SaveData, partial: Partial<GameSettings>): SaveData {
  const next: SaveData = {
    ...data,
    settings: {
      ...data.settings,
      ...partial,
    },
  };
  saveSaveData(next);
  return next;
}

export function updatePantheonPoolHistory(
  data: SaveData,
  pantheonId: GodThemeId,
  recentHistory: SubBossPowerId[]
): SaveData {
  const currentPool = data.pantheonPowerPools[pantheonId];
  if (!currentPool) return data;
  const next: SaveData = {
    ...data,
    pantheonPowerPools: {
      ...data.pantheonPowerPools,
      [pantheonId]: {
        ...currentPool,
        recentHistory: recentHistory.slice(-12),
      },
    },
  };
  saveSaveData(next);
  return next;
}

export function markDomainIntroSeen(data: SaveData, worldId: GodThemeId): SaveData {
  if (data.seenDomainIntros[worldId]) return data;
  const next: SaveData = {
    ...data,
    seenDomainIntros: {
      ...data.seenDomainIntros,
      [worldId]: true,
    },
  };
  saveSaveData(next);
  return next;
}

export function recordStageCompletion(
  data: SaveData,
  worldId: GodThemeId,
  stageId: string,
  levelId: number,
  score: number,
  stars: number,
  totalLevelsInWorld: number
): SaveData {
  const prevStage = data.stages[stageId];
  const mergedProgress: LevelProgress = {
    completed: true,
    stars: Math.max(prevStage?.stars ?? 0, Math.max(1, Math.min(3, stars))),
    bestScore: Math.max(prevStage?.bestScore ?? 0, Math.max(0, Math.floor(score))),
  };

  const nextStages: Record<string, LevelProgress> = {
    ...data.stages,
    [stageId]: mergedProgress,
  };
  const nextLevels: Record<string, LevelProgress> = {
    ...data.levels,
    [levelKey(worldId, levelId)]: mergedProgress,
  };

  const prevUnlocked = data.unlockedByWorld[worldId] ?? 1;
  const nextUnlocked = Math.min(totalLevelsInWorld, Math.max(prevUnlocked, levelId + 1));

  const nextPools = unlockSubBossPowerForStage(
    syncPantheonPowerPoolsFromStages(data.pantheonPowerPools, nextStages),
    worldId,
    stageId
  );

  const next: SaveData = {
    ...data,
    unlockedByWorld: {
      ...data.unlockedByWorld,
      [worldId]: nextUnlocked,
    },
    stages: nextStages,
    levels: nextLevels,
    pantheonPowerPools: nextPools,
  };
  saveSaveData(next);
  return next;
}

export function syncCampaignLivesRegen(
  data: SaveData,
  nowMs: number = Date.now(),
  intervalMs: number = LIFE_REGEN_INTERVAL_MS
): { save: SaveData; snapshot: LivesRegenSnapshot } {
  const snapshot = reconcileLivesRegen(
    {
      currentLives:
        typeof data.persistentLives === 'number' && Number.isFinite(data.persistentLives)
          ? data.persistentLives
          : STARTING_CAMPAIGN_LIVES,
      lastLifeRegenAt: data.lastLifeRegenAt ?? null,
    },
    nowMs,
    intervalMs
  );

  if (!snapshot.stateChanged) {
    return { save: data, snapshot };
  }

  const next: SaveData = {
    ...data,
    persistentLives: snapshot.currentLives,
    lastLifeRegenAt: snapshot.lastLifeRegenAt,
  };
  saveSaveData(next);
  return { save: next, snapshot };
}

export function resolveCampaignEntryLives(
  data: SaveData,
  _worldId: GodThemeId,
  encounterKind: StageEncounterKind = 'phase',
  nowMs: number = Date.now()
): number {
  if (encounterKind === 'sub_boss' || encounterKind === 'final_boss') {
    return BOSS_STAGE_ENTRY_LIVES;
  }
  const snap = reconcileLivesRegen(
    {
      currentLives:
        typeof data.persistentLives === 'number' && Number.isFinite(data.persistentLives)
          ? data.persistentLives
          : STARTING_CAMPAIGN_LIVES,
      lastLifeRegenAt: data.lastLifeRegenAt ?? null,
    },
    nowMs,
    LIFE_REGEN_INTERVAL_MS
  );
  // Normal stage floor: ALWAYS start with at least 2 lives (clamped strictly to MAX_LIVES = 3)!
  return Math.max(NORMAL_STAGE_MIN_ENTRY_LIVES, Math.min(MAX_LIVES, snap.currentLives));
}

export function persistCampaignLives(
  data: SaveData,
  remainingLives: number,
  _worldId: GodThemeId,
  nowMs: number = Date.now()
): SaveData {
  const updated = updateCampaignLivesWithRegen(
    {
      currentLives: data.persistentLives ?? STARTING_CAMPAIGN_LIVES,
      lastLifeRegenAt: data.lastLifeRegenAt ?? null,
    },
    remainingLives,
    nowMs
  );
  const next: SaveData = {
    ...data,
    persistentLives: updated.currentLives,
    lastLifeRegenAt: updated.lastLifeRegenAt,
    pendingBonusLife: 0,
    lifeGoalEarned: false,
    lifeGoalReason: null,
  };
  saveSaveData(next);
  return next;
}

export function applyCampaignStageLifeGoal(
  data: SaveData,
  goalEval: CampaignLifeGoalEvaluation,
  nowMs: number = Date.now()
): SaveData {
  const updated = updateCampaignLivesWithRegen(
    {
      currentLives: data.persistentLives ?? STARTING_CAMPAIGN_LIVES,
      lastLifeRegenAt: data.lastLifeRegenAt ?? null,
    },
    goalEval.nextPersistentLives,
    nowMs
  );
  const next: SaveData = {
    ...data,
    persistentLives: updated.currentLives,
    lastLifeRegenAt: updated.lastLifeRegenAt,
    pendingBonusLife: goalEval.pendingBonusLife,
    lifeGoalEarned: goalEval.lifeGoalEarned,
    lifeGoalReason: goalEval.reason,
  };
  saveSaveData(next);
  return next;
}

export function recordAbyssBestWave(data: SaveData, tier: number, wave: number): SaveData {
  const prevBest = data.abyssBestWaveByTier?.[tier] ?? 0;
  const nextWave = Math.max(0, Math.floor(wave));
  if (nextWave <= prevBest) return data;
  const next: SaveData = {
    ...data,
    abyssBestWaveByTier: {
      ...(data.abyssBestWaveByTier ?? {}),
      [tier]: nextWave,
    },
  };
  saveSaveData(next);
  return next;
}

export function recordAbyssRunSummary(
  data: SaveData,
  run: Omit<AbyssRunRecord, 'timestamp'>
): SaveData {
  const depth = Math.max(0, Math.floor(run.depthMeters));
  const dur = Math.max(0, Math.floor(run.durationSec));
  const bosses = Math.max(0, Math.floor(run.bossesDefeated));
  const drachmas = Math.max(0, Math.floor(run.drachmasEarned));
  const mult = Number.isFinite(run.goldMultiplier) ? Number(run.goldMultiplier.toFixed(2)) : 1;

  const prev = data.abyssStats;
  const prevBestDepth = Math.max(
    prev?.bestDepthMeters ?? 0,
    data.abyssBestWaveByTier?.[1] ?? 0
  );

  const entry: AbyssRunRecord = {
    depthMeters: depth,
    durationSec: dur,
    bossesDefeated: bosses,
    drachmasEarned: drachmas,
    goldMultiplier: mult,
    timestamp: new Date().toISOString(),
  };

  const nextStats: AbyssStatsSummary = {
    totalRuns: (prev?.totalRuns ?? 0) + 1,
    bestDepthMeters: Math.max(prevBestDepth, depth),
    totalDepthMeters: (prev?.totalDepthMeters ?? 0) + depth,
    bestDurationSec: Math.max(prev?.bestDurationSec ?? 0, dur),
    totalDurationSec: (prev?.totalDurationSec ?? 0) + dur,
    bestBossesInRun: Math.max(prev?.bestBossesInRun ?? 0, bosses),
    totalBossesDefeated: (prev?.totalBossesDefeated ?? 0) + bosses,
    bestDrachmasInRun: Math.max(prev?.bestDrachmasInRun ?? 0, drachmas),
    totalDrachmasEarned: (prev?.totalDrachmasEarned ?? 0) + drachmas,
    recentRuns: [entry, ...(prev?.recentRuns ?? [])].slice(0, 5),
  };

  const next: SaveData = {
    ...data,
    abyssBestWaveByTier: {
      ...(data.abyssBestWaveByTier ?? {}),
      1: nextStats.bestDepthMeters,
    },
    abyssStats: nextStats,
  };
  saveSaveData(next);
  return next;
}

export function resetProgress(current?: SaveData): SaveData {
  const fresh = createDefaultSaveData();
  if (current) {
    fresh.settings = {
      ...fresh.settings,
      soundEnabled: current.settings.soundEnabled,
      musicEnabled: current.settings.musicEnabled,
      hapticsEnabled: current.settings.hapticsEnabled,
      controlMode: current.settings.controlMode,
    };
  }
  saveSaveData(fresh);
  return fresh;
}
