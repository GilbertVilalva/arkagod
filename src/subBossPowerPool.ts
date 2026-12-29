import subBossPowersJson from './data/subBossPowers.json';
import type {
  GodThemeId,
  LevelProgress,
  OccasionalTriggerConfig,
  PantheonPowerPoolState,
  StageEncounterKind,
  SubBossPowerDef,
  SubBossPowerId,
} from './types';

export const SUB_BOSS_POWERS_CONFIG = subBossPowersJson;

export type PowerCadenceEntityType = 'sub_boss' | 'zeus';

export interface PowerCadenceProfile {
  entityType: PowerCadenceEntityType;
  hpRatio: number;
  /** Smoothly eased progression intensity: 0.0 at 100% HP -> 1.0 at 0% HP */
  intensity: number;
  /** Computed cooldown in milliseconds (strictly clamped >= minCooldownMs) */
  cooldownMs: number;
  /** Computed cooldown in seconds */
  cooldownSec: number;
  /** Trigger probability per cycle check (0..1) */
  triggerChance: number;
  /** Mandatory anti-spam floor in milliseconds */
  minCooldownMs: number;
  /** Mandatory anti-chaos concurrency cap (always 1) */
  maxConcurrentPowers: number;
  /** Short wait before re-evaluating when an occasional roll skips */
  recheckOnSkipSec: number;
}

/**
 * Computes smooth HP-driven superpower recurrence exclusively from remaining `hpRatio`
 * (`currentHp / maxHp`, 1.0 -> 0.0) and `entityType` (`'sub_boss'` | `'zeus'`),
 * NEVER from phase number! Enforces strict anti-chaos guardrails (`minCooldownMs`, `maxConcurrentPowers`).
 */
export function computePowerCadence(
  hpRatio: number,
  entityType: PowerCadenceEntityType
): PowerCadenceProfile {
  const clampedHp = Math.max(0, Math.min(1, Number.isFinite(hpRatio) ? hpRatio : 1));
  const rawProfile =
    entityType === 'zeus'
      ? subBossPowersJson.hpCadenceProfiles.zeus
      : subBossPowersJson.hpCadenceProfiles.sub_boss;

  const missingHp = 1 - clampedHp; // 0.0 at full HP -> 1.0 at 0% HP
  const intensity = Math.pow(missingHp, rawProfile.curveExponent);

  const rawCooldownMs =
    rawProfile.startCooldownMs -
    (rawProfile.startCooldownMs - rawProfile.endCooldownMs) * intensity;
  const cooldownMs = Math.max(rawProfile.minCooldownMs, Math.round(rawCooldownMs));

  const rawChance =
    rawProfile.startTriggerChance +
    (rawProfile.endTriggerChance - rawProfile.startTriggerChance) * intensity;
  const triggerChance = Number(Math.max(0.1, Math.min(0.95, rawChance)).toFixed(4));

  return {
    entityType,
    hpRatio: clampedHp,
    intensity: Number(intensity.toFixed(4)),
    cooldownMs,
    cooldownSec: Number((cooldownMs / 1000).toFixed(3)),
    triggerChance,
    minCooldownMs: rawProfile.minCooldownMs,
    maxConcurrentPowers: rawProfile.maxConcurrentPowers,
    recheckOnSkipSec: rawProfile.recheckOnSkipSec,
  };
}

/**
 * Pure helper for `onBossHpChanged`: tightens a pending idle cooldown timer to never exceed
 * the newly accelerated `cooldownSec`, WITHOUT resetting active arena states or dropping below 0!
 */
export function computeTightenedIdleTimer(
  currentIdleTimerSec: number,
  hpRatio: number,
  entityType: PowerCadenceEntityType
): number {
  const cadence = computePowerCadence(hpRatio, entityType);
  if (currentIdleTimerSec <= 0) return currentIdleTimerSec;
  return Math.min(currentIdleTimerSec, cadence.cooldownSec);
}

export interface SubBossPowerSessionState {
  usedInMatchIds: SubBossPowerId[];
  recentHistory: SubBossPowerId[];
  cooldowns: Partial<Record<SubBossPowerId, number>>;
  lastTriggeredAt: Partial<Record<SubBossPowerId, number>>;
}

/**
 * Strictly constant occasional trigger settings for regular phases — ZERO scaling by phase number!
 */
export function getOccasionalTriggerConfig(): OccasionalTriggerConfig {
  return {
    ...subBossPowersJson.occasionalTriggerConfig,
    selectionMode: 'uniform_random_anti_back_to_back',
  };
}

/**
 * Returns effective trigger timing/probability for a stage encounter:
 * - Regular phases: constant `occasionalTriggerConfig` (ZERO scaling by phase number!)
 * - Zeus Final Battle (`final_boss`): regular & perceptible `14s–18s` cooldown cadence across
 *   all 4 pantheon sub-boss powers (Escudo de Atena, Fendas do Érebo, Arco da Íris, Água Estática)
 *   with `maxSimultaneousPowers: 1` (never overlapping multiple effects at once)!
 */
export function getEffectivePoolTriggerConfig(
  encounterKind: StageEncounterKind
): OccasionalTriggerConfig {
  if (encounterKind === 'final_boss' && subBossPowersJson.finalBossTriggerConfig) {
    return {
      ...subBossPowersJson.finalBossTriggerConfig,
      selectionMode: 'uniform_random_anti_back_to_back',
    };
  }
  return getOccasionalTriggerConfig();
}

export function getPantheonPowerCatalog(pantheonId: GodThemeId): SubBossPowerDef[] {
  const list = subBossPowersJson.pantheons[pantheonId] ?? [];
  return list as SubBossPowerDef[];
}

export function getSubBossPowerDef(
  pantheonId: GodThemeId,
  powerId: SubBossPowerId
): SubBossPowerDef | undefined {
  return getPantheonPowerCatalog(pantheonId).find((p) => p.id === powerId);
}

export function createEmptyPantheonPowerPool(pantheonId: GodThemeId): PantheonPowerPoolState {
  return {
    pantheonId,
    unlockedPowerIds: [],
    recentHistory: [],
    cooldowns: {},
    occasionalTriggerConfig: getOccasionalTriggerConfig(),
  };
}

export function createInitialSessionPoolState(
  persistedPool?: PantheonPowerPoolState
): SubBossPowerSessionState {
  return {
    usedInMatchIds: [],
    recentHistory: persistedPool ? [...persistedPool.recentHistory] : [],
    cooldowns: {},
    lastTriggeredAt: {},
  };
}

/**
 * Unlocks the defeated Sub-Boss's superpower into its own Pantheon's cumulative pool.
 * Does NOT affect any other pantheon (pools reset cleanly when changing pantheon!).
 */
export function unlockSubBossPowerForStage(
  pools: Partial<Record<GodThemeId, PantheonPowerPoolState>>,
  pantheonId: GodThemeId,
  clearedStageId: string
): Partial<Record<GodThemeId, PantheonPowerPoolState>> {
  const catalog = getPantheonPowerCatalog(pantheonId);
  const matching = catalog.find((p) => p.sourceSubBossStageId === clearedStageId);
  const current = pools[pantheonId] ?? createEmptyPantheonPowerPool(pantheonId);

  if (!matching || current.unlockedPowerIds.includes(matching.id)) {
    return {
      ...pools,
      [pantheonId]: current,
    };
  }

  return {
    ...pools,
    [pantheonId]: {
      ...current,
      unlockedPowerIds: [...current.unlockedPowerIds, matching.id],
    },
  };
}

/**
 * Keeps per-pantheon pools cleanly synchronized with completed Sub-Boss stages in SaveData.
 */
export function syncPantheonPowerPoolsFromStages(
  existing: Partial<Record<GodThemeId, PantheonPowerPoolState>> | undefined,
  stages: Record<string, LevelProgress>
): Partial<Record<GodThemeId, PantheonPowerPoolState>> {
  const pantheonIds: GodThemeId[] = [
    'greece',
    'mesopotamia',
    'aethel',
    'egypt',
    'mesoamerica',
    'norse',
    'yoruba',
  ];

  const out: Partial<Record<GodThemeId, PantheonPowerPoolState>> = {};
  for (const pid of pantheonIds) {
    const prev = existing?.[pid] ?? createEmptyPantheonPowerPool(pid);
    const catalog = getPantheonPowerCatalog(pid);
    const unlockedIds: SubBossPowerId[] = [];
    for (const def of catalog) {
      if (stages[def.sourceSubBossStageId]?.completed) {
        unlockedIds.push(def.id);
      }
    }
    out[pid] = {
      pantheonId: pid,
      unlockedPowerIds: unlockedIds,
      recentHistory: Array.isArray(prev.recentHistory)
        ? prev.recentHistory.filter((id) => unlockedIds.includes(id)).slice(-12)
        : [],
      cooldowns: {},
      occasionalTriggerConfig: getOccasionalTriggerConfig(),
    };
  }
  return out;
}

/**
 * Returns the cumulative `activeSubBossPowerPool` eligible for a specific stage within the same pantheon:
 * - Sub-Boss encounters use their own dedicated fight mechanic.
 * - Regular phases in Block k inherit all defeated Sub-Boss superpowers from Blocks 1..(k - 1).
 * - Zeus Final Battle (`final_boss`) includes ALL 4 pantheon Sub-Boss superpowers
 *   (Escudo de Atena, Fendas do Érebo, Arco da Íris e Água Estática) at `14s–18s` cadence!
 */
export function getEligibleSubBossPowersForStage(
  pool: PantheonPowerPoolState | undefined,
  stageBlockIndex: number,
  encounterKind: StageEncounterKind
): SubBossPowerDef[] {
  if (!pool || encounterKind === 'sub_boss') return [];
  const catalog = getPantheonPowerCatalog(pool.pantheonId);

  return catalog.filter((def) => {
    if (encounterKind === 'final_boss') {
      // Final Battle draws randomly across all pantheon sub-boss powers (even in direct dev preview!)
      return pool.unlockedPowerIds.length === 0 || pool.unlockedPowerIds.includes(def.id);
    }
    if (!pool.unlockedPowerIds.includes(def.id)) return false;
    return def.unlockAfterBlockIndex < stageBlockIndex;
  });
}

/**
 * Truly Random Superpower Selector (ZERO predictable cycle / ZERO fixed permutation):
 * - Filters out powers currently on individual cooldown (falling back to all eligible if all cooling down).
 * - Applies uniform random weights (`1.0`) across all eligible candidates so no sequence or order can be memorized.
 * - Applies ONLY a minimal anti-back-to-back weight (`backToBackPenaltyWeight`, default `0.12`)
 *   to the immediately last-triggered power when >= 2 candidates exist, preventing repetitive streaks
 *   while keeping genuine unpredictability!
 */
export function selectNextSubBossPower(
  eligibleIds: SubBossPowerId[],
  session: SubBossPowerSessionState,
  nowSec: number,
  rng: () => number = Math.random
): SubBossPowerId | null {
  if (eligibleIds.length === 0) return null;
  if (eligibleIds.length === 1) return eligibleIds[0];

  const offCooldown = eligibleIds.filter((id) => (session.cooldowns[id] ?? 0) <= nowSec);
  const candidates = offCooldown.length > 0 ? offCooldown : eligibleIds;
  if (candidates.length === 1) return candidates[0];

  const lastId = session.recentHistory[session.recentHistory.length - 1];
  const penalty = Math.max(
    0,
    Math.min(0.5, getOccasionalTriggerConfig().backToBackPenaltyWeight ?? 0.12)
  );

  const weighted = candidates.map((id) => ({
    id,
    weight: id === lastId ? penalty : 1.0,
  }));

  const totalWeight = weighted.reduce((sum, item) => sum + item.weight, 0);
  if (totalWeight <= 0) {
    return candidates[Math.floor(rng() * candidates.length) % candidates.length];
  }

  let roll = rng() * totalWeight;
  for (const item of weighted) {
    roll -= item.weight;
    if (roll <= 0) return item.id;
  }
  return weighted[weighted.length - 1].id;
}

export function recordSubBossPowerTriggered(
  session: SubBossPowerSessionState,
  powerId: SubBossPowerId,
  nowSec: number,
  perPowerCooldownSec = getOccasionalTriggerConfig().perPowerCooldownSec
): void {
  if (!session.usedInMatchIds.includes(powerId)) {
    session.usedInMatchIds.push(powerId);
  }
  session.recentHistory.push(powerId);
  if (session.recentHistory.length > 16) {
    session.recentHistory.shift();
  }
  session.lastTriggeredAt[powerId] = nowSec;
  session.cooldowns[powerId] = nowSec + perPowerCooldownSec;
}
