import { AETHEL_BOSSES_CONFIG } from './aethelBosses';
import { ATHENA_SUB_BOSS_CONFIG } from './athenaBoss';
import { getPantheonBossBallSpeed } from './ballSpeed';
import { HADES_SUB_BOSS_CONFIG } from './hadesBoss';
import { IRIS_SUB_BOSS_CONFIG } from './irisBoss';
import { MESO_FINAL_BOSS_CONFIG } from './mardukBoss';
import { MESOPOTAMIA_BOSSES_CONFIG } from './mesopotamiaBosses';
import { POSEIDON_SUB_BOSS_CONFIG } from './poseidonBoss';
import { isStagePlayable, isWorldUnlocked } from './storage';
import type {
  BossConfig,
  Brick,
  BrickKind,
  DirectionalShieldSide,
  LevelDef,
  LootKind,
  PowerUpType,
  SaveData,
  WorldDef,
} from './types';

export type PantheonId = 'greece' | 'mesopotamia' | 'aethel';

// =========================================================================
// CORE CONSTANTS (FREE ENTRY • ZERO STAR LOCKS • ZERO FIXED TIERS)
// =========================================================================

/** Global record slot inside `save.abyssBestWaveByTier` (single unified Abyss mode, no locked tiers) */
export const ABYSS_GLOBAL_RECORD_KEY = 1;
export const ABYSS_DEPTH_PX_PER_METER = 8;
export const ABYSS_ROW_STEP_PX = 25;
export const ABYSS_BRICK_HEIGHT_PX = 22;
export const ABYSS_UNIT_COLS = 11;
export const ABYSS_INITIAL_ROWS = 7;
export const ABYSS_BOSS_CLEAR_TOP_Y = 216;
export const ABYSS_DANGER_PROXIMITY_PX = 65;

/** Asymmetric Encounter Deck Milestones */
export const ABYSS_FIRST_BOSS_DEPTH_M = 25;
export const ABYSS_ENCOUNTER_GAP_MIN_M = 30;
export const ABYSS_ENCOUNTER_GAP_MAX_M = 44;
export const ABYSS_DUAL_EVENT_MIN_DEPTH_M = 150;
export const ABYSS_DUAL_EVENT_EVERY_N = 4;
export const ABYSS_SUB_BOSS_WEIGHT = 0.65;
export const ABYSS_FINAL_BOSS_WEIGHT = 0.35;
export const ABYSS_BOSS_GOLD_BONUS_STEP = 0.15;

/** Special Relic & Clean Rush Constants */
export const ABYSS_GOLDEN_FEVER_DURATION_SEC = 8;
export const ABYSS_GOLDEN_FEVER_GOLD_MULTIPLIER = 2.0;
export const ABYSS_CHALICE_COOLDOWN_REDUCTION = 0.25;
export const ABYSS_CLEAN_RUSH_MULTIPLIER = 1.55;
export const ABYSS_ANTI_STALL_BRICK_THRESHOLD = 12;
export const ABYSS_ANTI_STALL_SPEED_BONUS = 1.15;
export const ABYSS_SEISMIC_PULSE_PX = 18;
export const ABYSS_RESONANCE_BLAST_RADIUS_PX = 82;

/**
 * Telemetry-calibrated anti-snowball drop guardrails for Endless Abyss:
 * Fixes the 22.7 drops/min +3/Fireball snowball discovered in live playtesting
 * (`539m / 110 positive drops in 4m50s`) while keeping Abyss exciting & fair.
 */
export const ABYSS_DROP_BALANCE = {
  /** Global minimum seconds between ANY Abyss power-up spawn (including Relic `R` bricks!) */
  globalCooldownSec: 4.8,
  /** Maximum falling power-up capsules allowed simultaneously on screen */
  maxActivePowerUpItems: 2,
  /** Strict maximum active balls in Abyss (prevents 9->27 multiball snowball!) */
  maxActiveBalls: 6,
  /** Weight multiplier for +3 (multiball) in Abyss */
  multiballWeightScale: 0.35,
  /** Minimum dedicated seconds between +3 spawns in Abyss */
  multiballCooldownSec: 18,
  /** Max +3 spawns within any sliding 60-second window */
  multiballMaxPerMin: 2,
  /** Block new +3 drop if active balls already >= threshold */
  multiballBlockAtBalls: 3,
  /** Weight multiplier for Fireball in Abyss */
  fireballWeightScale: 0.45,
  /** Minimum dedicated seconds between Fireball spawns in Abyss */
  fireballCooldownSec: 16,
  /** Max Fireball spawns within any sliding 60-second window */
  fireballMaxPerMin: 2,
  /** Base chance for a Relic `R` brick in Abyss to trigger a power-up (instead of 100%!) */
  relicPowerUpChance: 0.35,
} as const;

export interface AbyssDropRateLimiterState {
  lastAnyDropSec: number;
  lastMultiballSec: number;
  lastFireballSec: number;
  multiballTimestampsSec: number[];
  fireballTimestampsSec: number[];
}

export function createAbyssDropRateLimiterState(): AbyssDropRateLimiterState {
  return {
    lastAnyDropSec: -999,
    lastMultiballSec: -999,
    lastFireballSec: -999,
    multiballTimestampsSec: [],
    fireballTimestampsSec: [],
  };
}

export function canSpawnAbyssPowerUp(
  limiter: AbyssDropRateLimiterState,
  elapsedSec: number,
  activeFallingPowerUps: number
): boolean {
  if (activeFallingPowerUps >= ABYSS_DROP_BALANCE.maxActivePowerUpItems) {
    return false;
  }
  return elapsedSec - limiter.lastAnyDropSec >= ABYSS_DROP_BALANCE.globalCooldownSec;
}

export function filterAndWeightAbyssPowerUpPool(
  baseWeighted: Array<{ type: PowerUpType; weight: number }>,
  limiter: AbyssDropRateLimiterState,
  elapsedSec: number,
  activeBalls: number,
  fireballActive: boolean,
  fallingTypes: PowerUpType[]
): Array<{ type: PowerUpType; weight: number }> {
  const windowStart = elapsedSec - 60;
  const recentMulti = limiter.multiballTimestampsSec.filter((t) => t >= windowStart).length;
  const recentFire = limiter.fireballTimestampsSec.filter((t) => t >= windowStart).length;

  const multiballBlocked =
    activeBalls >= ABYSS_DROP_BALANCE.multiballBlockAtBalls ||
    fallingTypes.includes('multiball') ||
    elapsedSec - limiter.lastMultiballSec < ABYSS_DROP_BALANCE.multiballCooldownSec ||
    recentMulti >= ABYSS_DROP_BALANCE.multiballMaxPerMin;

  const fireballBlocked =
    fireballActive ||
    fallingTypes.includes('fireball') ||
    elapsedSec - limiter.lastFireballSec < ABYSS_DROP_BALANCE.fireballCooldownSec ||
    recentFire >= ABYSS_DROP_BALANCE.fireballMaxPerMin;

  return baseWeighted
    .map((entry) => {
      if (entry.type === 'multiball') {
        if (multiballBlocked) return { type: entry.type, weight: 0 };
        return {
          type: entry.type,
          weight: Math.max(1, entry.weight * ABYSS_DROP_BALANCE.multiballWeightScale),
        };
      }
      if (entry.type === 'fireball') {
        if (fireballBlocked) return { type: entry.type, weight: 0 };
        return {
          type: entry.type,
          weight: Math.max(1, entry.weight * ABYSS_DROP_BALANCE.fireballWeightScale),
        };
      }
      return entry;
    })
    .filter((entry) => entry.weight > 0);
}

export function recordAbyssPowerUpSpawn(
  limiter: AbyssDropRateLimiterState,
  type: PowerUpType,
  elapsedSec: number
): void {
  limiter.lastAnyDropSec = elapsedSec;
  const windowStart = elapsedSec - 60;
  if (type === 'multiball') {
    limiter.lastMultiballSec = elapsedSec;
    limiter.multiballTimestampsSec = [
      ...limiter.multiballTimestampsSec.filter((t) => t >= windowStart),
      elapsedSec,
    ];
  } else if (type === 'fireball') {
    limiter.lastFireballSec = elapsedSec;
    limiter.fireballTimestampsSec = [
      ...limiter.fireballTimestampsSec.filter((t) => t >= windowStart),
      elapsedSec,
    ];
  }
}

// =========================================================================
// TYPES & SNAPSHOT INTERFACES
// =========================================================================

export interface AbyssBossEntry {
  id: string;
  pantheonId: PantheonId;
  isFinalBoss: boolean;
  boss: BossConfig;
}

export interface AbyssCampaignBossPool {
  subBosses: AbyssBossEntry[];
  finalBosses: AbyssBossEntry[];
  allUnlocked: AbyssBossEntry[];
  totalPossible: number;
}

export interface AbyssProgressSummary {
  /** Always true: free entry into Abyss with zero star gates */
  unlocked: boolean;
  bestDepthMeters: number;
  bossPool: AbyssCampaignBossPool;
}

export type AbyssEncounterKind = 'sub_boss' | 'final_boss' | 'dual_sub_boss';

export interface AbyssEncounterDeckState {
  encounterCount: number;
  post150EncounterCount: number;
  lastBossIds: string[];
}

export interface AbyssEncounterSelection {
  kind: AbyssEncounterKind;
  bosses: AbyssBossEntry[];
  nextState: AbyssEncounterDeckState;
}

export interface AbyssPacingSnapshot {
  tierBracket: '0_3m' | '3m_6m' | '6m_9m' | '9m_12m' | '12m_plus';
  baseSpeedPx: number;
  effectiveSpeedPx: number;
  microBreatherSec: number;
  microBreatherIntervalSec: number;
  seismicIntervalSec: number | null;
  seismicDropPx: number;
  directionalShieldsEnabled: boolean;
  hpMultiplier: number;
  timeGoldMultiplier: number;
  antiStallActive: boolean;
  cleanRushActive: boolean;
}

export type AbyssTreasureKind =
  | 'abyss_amber'
  | 'abyss_ingot'
  | 'abyss_chalice'
  | 'abyss_crown';

export interface AbyssExclusiveDropDef {
  kind: AbyssTreasureKind;
  name: string;
  rarity: 'comum' | 'incomum' | 'raro' | 'lendario';
  baseGold: number;
  dropChance: number;
  color: string;
  accent: string;
  radius: number;
  specialEffect?: 'cooldown_minus_25' | 'golden_fever_8s';
}

export interface AbyssEmbeddedLootSpawn {
  x: number;
  y: number;
  kind: LootKind;
  amount: number;
  color: string;
}

export interface AbyssRowGeneratorState {
  /** Columns reserved vertically by a `2x2` Resonance Core spawned on the immediately lower row */
  reservedUpperCols: Set<number>;
  /** Cached transformation per 8-row sculpture block */
  sculptureSeed: number;
  currentSculptureBlock: number;
  flipX: boolean;
  shiftCols: number;
  diagonalCutDir: -1 | 0 | 1;
  voidCol: number;
}

export interface AbyssGeneratedRow {
  bricks: Brick[];
  embeddedLoot: AbyssEmbeddedLootSpawn[];
  patternId: string;
}

export interface AbyssAtmospherePalette {
  biomeName: string;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  glow: string;
  particleColor: string;
  cloud: string;
  pillar: string;
}

// =========================================================================
// COMPLETE CAMPAIGN BOSS ROSTER (FILTERED AT RUNTIME BY REAL SAVE PROGRESS)
// =========================================================================

export const ABYSS_SUB_BOSS_ROSTER: AbyssBossEntry[] = [
  // Pantheon I — Greece
  {
    id: 'gre_sub_iris',
    pantheonId: 'greece',
    isFinalBoss: false,
    boss: {
      kind: 'iris',
      name: 'ÍRIS',
      subtitle: 'Mensageira do Arco-Íris',
      hp: IRIS_SUB_BOSS_CONFIG.segments.reduce((a, s) => a + s.hp, 0),
      accentColor: '#00D4FF',
      isFinalBoss: false,
      portraitImage: './assets/iris-portrait.jpg',
      cinematicTheme: 'iris',
    },
  },
  {
    id: 'gre_sub_hades',
    pantheonId: 'greece',
    isFinalBoss: false,
    boss: {
      kind: 'hades',
      name: 'HADES',
      subtitle: 'Senhor do Submundo',
      hp: HADES_SUB_BOSS_CONFIG.segments.reduce((a, s) => a + s.hp, 0),
      accentColor: '#A855F7',
      isFinalBoss: false,
      portraitImage: './assets/hades-portrait.jpg',
      cinematicTheme: 'hades',
    },
  },
  {
    id: 'gre_sub_poseidon',
    pantheonId: 'greece',
    isFinalBoss: false,
    boss: {
      kind: 'poseidon',
      name: 'POSEIDON',
      subtitle: 'Senhor dos Mares',
      hp: POSEIDON_SUB_BOSS_CONFIG.segments.reduce((a, s) => a + s.hp, 0),
      accentColor: '#00D4FF',
      isFinalBoss: false,
      portraitImage: './assets/poseidon-portrait.jpg',
      cinematicTheme: 'poseidon',
    },
  },
  {
    id: 'gre_sub_athena',
    pantheonId: 'greece',
    isFinalBoss: false,
    boss: {
      kind: 'athena',
      name: 'ATENA',
      subtitle: 'Deusa da Sabedoria',
      hp: ATHENA_SUB_BOSS_CONFIG.segments.reduce((a, s) => a + s.hp, 0),
      accentColor: '#F5C542',
      isFinalBoss: false,
      portraitImage: './assets/athena-portrait.jpg',
      cinematicTheme: 'athena',
    },
  },
  // Pantheon II — Mesopotamia
  {
    id: 'mes_sub_pazuzu',
    pantheonId: 'mesopotamia',
    isFinalBoss: false,
    boss: {
      kind: 'pazuzu',
      name: 'PAZUZU',
      subtitle: 'Vento do Deserto',
      hp: MESOPOTAMIA_BOSSES_CONFIG.subBosses.pazuzu.segments.reduce((a, s) => a + s.hp, 0),
      accentColor: '#F59E0B',
      isFinalBoss: false,
      portraitImage: './assets/pazuzu-boss.jpg',
      cinematicTheme: 'pazuzu',
    },
  },
  {
    id: 'mes_sub_ishtar',
    pantheonId: 'mesopotamia',
    isFinalBoss: false,
    boss: {
      kind: 'ishtar',
      name: 'ISHTAR',
      subtitle: 'Estrela da Guerra',
      hp: MESOPOTAMIA_BOSSES_CONFIG.subBosses.ishtar.segments.reduce((a, s) => a + s.hp, 0),
      accentColor: '#14B8A6',
      isFinalBoss: false,
      portraitImage: './assets/ishtar-boss.jpg',
      cinematicTheme: 'ishtar',
    },
  },
  {
    id: 'mes_sub_gilgamesh',
    pantheonId: 'mesopotamia',
    isFinalBoss: false,
    boss: {
      kind: 'gilgamesh',
      name: 'GILGAMESH',
      subtitle: 'Rei Herói de Uruk',
      hp: MESOPOTAMIA_BOSSES_CONFIG.subBosses.gilgamesh.segments.reduce((a, s) => a + s.hp, 0),
      accentColor: '#F5C542',
      isFinalBoss: false,
      portraitImage: './assets/gilgamesh-boss.jpg',
      cinematicTheme: 'gilgamesh',
    },
  },
  {
    id: 'mes_sub_tiamat',
    pantheonId: 'mesopotamia',
    isFinalBoss: false,
    boss: {
      kind: 'tiamat',
      name: 'TIAMAT',
      subtitle: 'Mãe do Caos',
      hp: MESOPOTAMIA_BOSSES_CONFIG.subBosses.tiamat.segments.reduce((a, s) => a + s.hp, 0),
      accentColor: '#FF3B30',
      isFinalBoss: false,
      portraitImage: './assets/tiamat-boss.jpg',
      cinematicTheme: 'tiamat',
    },
  },
  // Pantheon III — Aethel
  {
    id: 'aet_sub_vaelen',
    pantheonId: 'aethel',
    isFinalBoss: false,
    boss: {
      kind: 'vaelen',
      name: 'VAELEN',
      subtitle: 'O Compasso do Horizonte',
      hp: AETHEL_BOSSES_CONFIG.subBosses.vaelen.hp,
      accentColor: '#F5B942',
      isFinalBoss: false,
      portraitImage: './assets/vaelen-boss.jpg',
      cinematicTheme: 'vaelen',
    },
  },
  {
    id: 'aet_sub_soryn',
    pantheonId: 'aethel',
    isFinalBoss: false,
    boss: {
      kind: 'soryn',
      name: 'SORYN',
      subtitle: 'O Poço de Prisma',
      hp: AETHEL_BOSSES_CONFIG.subBosses.soryn.hp,
      accentColor: '#7DE8FF',
      isFinalBoss: false,
      portraitImage: './assets/soryn-boss.jpg',
      cinematicTheme: 'soryn',
    },
  },
  {
    id: 'aet_sub_kaelor',
    pantheonId: 'aethel',
    isFinalBoss: false,
    boss: {
      kind: 'kaelor',
      name: 'KAELOR',
      subtitle: 'O Trilho Magnético',
      hp: AETHEL_BOSSES_CONFIG.subBosses.kaelor.hp,
      accentColor: '#8B5CF6',
      isFinalBoss: false,
      portraitImage: './assets/kaelor-boss.jpg',
      cinematicTheme: 'kaelor',
    },
  },
  {
    id: 'aet_sub_nyra',
    pantheonId: 'aethel',
    isFinalBoss: false,
    boss: {
      kind: 'nyra',
      name: 'NYRA',
      subtitle: 'A Oráculo do Eclipse',
      hp: AETHEL_BOSSES_CONFIG.subBosses.nyra.hp,
      accentColor: '#A78BFA',
      isFinalBoss: false,
      portraitImage: './assets/nyra-boss.jpg',
      cinematicTheme: 'nyra',
    },
  },
];

export const ABYSS_FINAL_BOSS_ROSTER: AbyssBossEntry[] = [
  {
    id: 'gre_boss_final',
    pantheonId: 'greece',
    isFinalBoss: true,
    boss: {
      kind: 'zeus',
      name: 'ZEUS',
      subtitle: 'DEUS DO TROVÃO',
      hp: 36,
      accentColor: '#00D4FF',
      isFinalBoss: true,
      portraitImage: './assets/zeus-portrait.jpg',
      cinematicTheme: 'zeus',
    },
  },
  {
    id: 'mes_boss_final',
    pantheonId: 'mesopotamia',
    isFinalBoss: true,
    boss: {
      kind: 'marduk',
      name: 'MARDUK',
      subtitle: 'REI DA BABILÔNIA',
      hp: MESO_FINAL_BOSS_CONFIG.hp,
      accentColor: '#F59E0B',
      isFinalBoss: true,
      portraitImage: './assets/marduk-boss.jpg',
      cinematicTheme: 'marduk',
    },
  },
  {
    id: 'aet_boss_final',
    pantheonId: 'aethel',
    isFinalBoss: true,
    boss: {
      kind: 'archon_solis',
      name: 'ARCHON SOLIS',
      subtitle: 'O SOBERANO DO ECLIPSE',
      hp: AETHEL_BOSSES_CONFIG.finalBoss.hp,
      accentColor: '#F5B942',
      isFinalBoss: true,
      portraitImage: './assets/archon-solis-boss.jpg',
      cinematicTheme: 'archon_solis',
    },
  },
];

// =========================================================================
// 1. DYNAMIC ANTI-BYPASS CAMPAIGN BOSS POOL & FREE-ENTRY HUB LABELS
// =========================================================================

export function getBestAbyssDepthMeters(save: SaveData): number {
  const rec = save.abyssBestWaveByTier;
  if (!rec) return 0;
  let best = 0;
  for (const val of Object.values(rec)) {
    if (typeof val === 'number' && Number.isFinite(val) && val > best) {
      best = Math.floor(val);
    }
  }
  return best;
}

/**
 * Reads live campaign save progress and returns ONLY the sub-bosses and final bosses
 * that the player has already REACHED or DEFEATED in the campaign (strict anti-bypass!).
 */
export function buildCampaignBossPool(
  save: SaveData,
  allWorlds: WorldDef[]
): AbyssCampaignBossPool {
  const worldMap = new Map<string, WorldDef>();
  for (const w of allWorlds) {
    worldMap.set(w.id, w);
  }

  const isBossEligible = (entry: AbyssBossEntry): boolean => {
    const world = worldMap.get(entry.pantheonId);
    if (!world) return false;
    // Defeated boss in save always counts
    if (save.stages?.[entry.id]?.completed) return true;
    // Reached boss in an unlocked pantheon (playable node along the map path)
    if (!isWorldUnlocked(save, world, allWorlds)) return false;
    return isStagePlayable(save, world, entry.id);
  };

  const subBosses = ABYSS_SUB_BOSS_ROSTER.filter(isBossEligible);
  const finalBosses = ABYSS_FINAL_BOSS_ROSTER.filter(isBossEligible);

  return {
    subBosses,
    finalBosses,
    allUnlocked: [...subBosses, ...finalBosses],
    totalPossible: ABYSS_SUB_BOSS_ROSTER.length + ABYSS_FINAL_BOSS_ROSTER.length,
  };
}

export function getAbyssHubLabel(
  save: SaveData,
  allWorlds: WorldDef[]
): {
  unlocked: boolean;
  title: string;
  subtitle: string;
  bestDepthMeters: number;
  unlockedBossCount: number;
} {
  const bestDepthMeters = getBestAbyssDepthMeters(save);
  const pool = buildCampaignBossPool(save, allWorlds);
  const bossCount = pool.allUnlocked.length;

  const parts: string[] = [];
  if (bestDepthMeters > 0) {
    parts.push(`Recorde ${bestDepthMeters}m`);
  }
  if (bossCount > 0) {
    parts.push(`${bossCount} mestre${bossCount > 1 ? 's' : ''}`);
  }

  return {
    unlocked: true,
    title: 'ABISMO INFINITO',
    subtitle: parts.join(' • '),
    bestDepthMeters,
    unlockedBossCount: bossCount,
  };
}

// =========================================================================
// 2. WEIGHTED ENCOUNTER DECK (NO FIXED 2+1 CYCLE, NO CONSECUTIVE REPEATS)
// =========================================================================

export function createInitialEncounterDeckState(): AbyssEncounterDeckState {
  return {
    encounterCount: 0,
    post150EncounterCount: 0,
    lastBossIds: [],
  };
}

/** Rolls next asymmetric boss encounter interval between 30m and 44m (inclusive) */
export function rollNextEncounterDepthGapM(rng: () => number = Math.random): number {
  const span = ABYSS_ENCOUNTER_GAP_MAX_M - ABYSS_ENCOUNTER_GAP_MIN_M + 1;
  return ABYSS_ENCOUNTER_GAP_MIN_M + Math.min(span - 1, Math.floor(rng() * span));
}

function pickExcludingRecent(
  candidates: AbyssBossEntry[],
  lastIds: string[],
  rng: () => number
): AbyssBossEntry | null {
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];
  const lastSet = new Set(lastIds);
  const fresh = candidates.filter((b) => !lastSet.has(b.id));
  const pool = fresh.length > 0 ? fresh : candidates;
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

function pickDualSubBossPair(
  subBosses: AbyssBossEntry[],
  lastIds: string[],
  rng: () => number
): [AbyssBossEntry, AbyssBossEntry] | null {
  if (subBosses.length < 2) return null;
  const first = pickExcludingRecent(subBosses, lastIds, rng);
  if (!first) return null;

  const remaining = subBosses.filter((b) => b.id !== first.id);
  const lastSet = new Set(lastIds);

  // Strongly prefer a second sub-boss from a DIFFERENT pantheon (and not just seen!)
  const crossPantheonFresh = remaining.filter(
    (b) => b.pantheonId !== first.pantheonId && !lastSet.has(b.id)
  );
  const crossPantheonAny = remaining.filter((b) => b.pantheonId !== first.pantheonId);
  const samePantheonFresh = remaining.filter((b) => !lastSet.has(b.id));

  const secondPool =
    crossPantheonFresh.length > 0
      ? crossPantheonFresh
      : crossPantheonAny.length > 0
        ? crossPantheonAny
        : samePantheonFresh.length > 0
          ? samePantheonFresh
          : remaining;

  const second = secondPool[Math.floor(rng() * secondPool.length) % secondPool.length];
  return [first, second];
}

/**
 * Weighted Abyss Encounter Deck:
 * - At 25m (encounter #1): guaranteed Sub-Boss from unlocked campaign pool.
 * - After 150m: every 4th post-150m encounter summons a Dual Sub-Boss event if >= 2 sub-bosses are unlocked
 *   (preferring distinct pantheons).
 * - Otherwise: 65% Sub-Boss / 35% Final Boss (strictly from campaign-unlocked bosses; never repeats consecutively).
 */
export function pickNextAbyssEncounter(
  pool: AbyssCampaignBossPool,
  state: AbyssEncounterDeckState,
  depthMeters: number,
  rng: () => number = Math.random
): AbyssEncounterSelection | null {
  if (pool.allUnlocked.length === 0) return null;

  const nextEncounterNum = state.encounterCount + 1;
  const nextPost150 =
    depthMeters >= ABYSS_DUAL_EVENT_MIN_DEPTH_M
      ? state.post150EncounterCount + 1
      : state.post150EncounterCount;

  // 1) First encounter at 25m: guaranteed Sub-Boss (fallback to Final Boss only if sub-boss pool is empty)
  if (state.encounterCount === 0) {
    const first =
      pickExcludingRecent(pool.subBosses, state.lastBossIds, rng) ??
      pickExcludingRecent(pool.finalBosses, state.lastBossIds, rng);
    if (!first) return null;
    return {
      kind: first.isFinalBoss ? 'final_boss' : 'sub_boss',
      bosses: [first],
      nextState: {
        encounterCount: nextEncounterNum,
        post150EncounterCount: nextPost150,
        lastBossIds: [first.id],
      },
    };
  }

  // 2) Dual Sub-Boss event after 150m (every 4th encounter past 150m, if >= 2 sub-bosses unlocked)
  if (
    depthMeters >= ABYSS_DUAL_EVENT_MIN_DEPTH_M &&
    nextPost150 % ABYSS_DUAL_EVENT_EVERY_N === 0 &&
    pool.subBosses.length >= 2
  ) {
    const pair = pickDualSubBossPair(pool.subBosses, state.lastBossIds, rng);
    if (pair) {
      return {
        kind: 'dual_sub_boss',
        bosses: [pair[0], pair[1]],
        nextState: {
          encounterCount: nextEncounterNum,
          post150EncounterCount: nextPost150,
          lastBossIds: [pair[0].id, pair[1].id],
        },
      };
    }
  }

  // 3) Weighted deck: 65% Sub-Boss / 35% Final Boss
  const wantSub = rng() < ABYSS_SUB_BOSS_WEIGHT;
  let chosen: AbyssBossEntry | null = null;
  if (wantSub) {
    chosen =
      pickExcludingRecent(pool.subBosses, state.lastBossIds, rng) ??
      pickExcludingRecent(pool.finalBosses, state.lastBossIds, rng);
  } else {
    chosen =
      pickExcludingRecent(pool.finalBosses, state.lastBossIds, rng) ??
      pickExcludingRecent(pool.subBosses, state.lastBossIds, rng);
  }

  if (!chosen) return null;

  return {
    kind: chosen.isFinalBoss ? 'final_boss' : 'sub_boss',
    bosses: [chosen],
    nextState: {
      encounterCount: nextEncounterNum,
      post150EncounterCount: nextPost150,
      lastBossIds: [chosen.id],
    },
  };
}

// =========================================================================
// 3. CONTINUOUS TIME & DEPTH PACING + SEISMIC PULSES + CLEAN RUSH
// =========================================================================

/**
 * Fun, hypnotic, 10+ minute survivor descent curve (starts very slow & ramps smoothly):
 * - 0:00->3:00:  1.8 -> 2.6 px/s, micro-breathers 3.2s, HP 1.00x, Gold 1.00x (mostly 1-hit bricks!)
 * - 3:00->6:00:  2.6 -> 3.8 px/s, micro-breathers 2.0s, HP 1.00->1.25x, Gold 1.25x
 * - 6:00->9:00:  3.8 -> 5.4 px/s, no fixed pause (+15% anti-stall if <12 bricks), seismic 12px/35s, HP 1.25->1.65x, Gold 1.65x
 * - 9:00->12:00: 5.4 -> 7.4 px/s, seismic 16px/26s + directional shields, HP 1.65->2.20x, Gold 2.20x
 * - 12:00+:      infinite gradual scaling (+0.70 px/s, +0.30x HP & Gold per extra minute)
 * - Clean Rush:  gentle x1.55 repopulation when >80% of arena is cleared
 */
export function computeAbyssPacing(
  elapsedSec: number,
  activeBrickCount = 30,
  cleanRushActive = false
): AbyssPacingSnapshot {
  const sec = Math.max(0, Number.isFinite(elapsedSec) ? elapsedSec : 0);

  let tierBracket: AbyssPacingSnapshot['tierBracket'];
  let baseSpeedPx: number;
  let microBreatherSec = 0;
  let microBreatherIntervalSec = 0;
  let seismicIntervalSec: number | null = null;
  let seismicDropPx = 0;
  let directionalShieldsEnabled = false;
  let hpMultiplier: number;
  let timeGoldMultiplier: number;

  if (sec < 180) {
    tierBracket = '0_3m';
    const u = sec / 180;
    baseSpeedPx = Number((1.8 + u * 0.8).toFixed(2));
    microBreatherSec = 3.2;
    microBreatherIntervalSec = 8.5;
    hpMultiplier = 1.0;
    timeGoldMultiplier = 1.0;
  } else if (sec < 360) {
    tierBracket = '3m_6m';
    const u = (sec - 180) / 180;
    baseSpeedPx = Number((2.6 + u * 1.2).toFixed(2));
    microBreatherSec = 2.0;
    microBreatherIntervalSec = 11.0;
    hpMultiplier = Number((1.0 + u * 0.25).toFixed(2));
    timeGoldMultiplier = 1.25;
  } else if (sec < 540) {
    tierBracket = '6m_9m';
    const u = (sec - 360) / 180;
    baseSpeedPx = Number((3.8 + u * 1.6).toFixed(2));
    seismicIntervalSec = 35;
    seismicDropPx = 12;
    hpMultiplier = Number((1.25 + u * 0.4).toFixed(2));
    timeGoldMultiplier = 1.65;
  } else if (sec < 720) {
    tierBracket = '9m_12m';
    const u = (sec - 540) / 180;
    baseSpeedPx = Number((5.4 + u * 2.0).toFixed(2));
    seismicIntervalSec = 26;
    seismicDropPx = 16;
    directionalShieldsEnabled = true;
    hpMultiplier = Number((1.65 + u * 0.55).toFixed(2));
    timeGoldMultiplier = 2.2;
  } else {
    tierBracket = '12m_plus';
    const extraMinutes = (sec - 720) / 60;
    baseSpeedPx = Number((7.4 + extraMinutes * 0.7).toFixed(2));
    seismicIntervalSec = Math.max(12, Number((22 - Math.floor(extraMinutes) * 0.8).toFixed(1)));
    seismicDropPx = ABYSS_SEISMIC_PULSE_PX;
    directionalShieldsEnabled = true;
    hpMultiplier = Number((2.2 + extraMinutes * 0.3).toFixed(2));
    timeGoldMultiplier = Number((2.2 + extraMinutes * 0.3).toFixed(2));
  }

  const antiStallActive = sec >= 360 && activeBrickCount < ABYSS_ANTI_STALL_BRICK_THRESHOLD;
  let effectiveSpeedPx = baseSpeedPx;
  if (antiStallActive) {
    effectiveSpeedPx *= ABYSS_ANTI_STALL_SPEED_BONUS;
  }
  if (cleanRushActive) {
    effectiveSpeedPx *= ABYSS_CLEAN_RUSH_MULTIPLIER;
  }

  return {
    tierBracket,
    baseSpeedPx,
    effectiveSpeedPx: Number(effectiveSpeedPx.toFixed(2)),
    microBreatherSec,
    microBreatherIntervalSec,
    seismicIntervalSec,
    seismicDropPx,
    directionalShieldsEnabled,
    hpMultiplier,
    timeGoldMultiplier,
    antiStallActive,
    cleanRushActive,
  };
}

// =========================================================================
// 4. SCALABLE GOLD ECONOMY & 4 EXCLUSIVE ABYSS RELICS
// =========================================================================

/**
 * Combined Abyss Gold Multiplier:
 * `timeGoldMultiplier(elapsedSec) * (1 + 0.15 * bossesDefeated) * (goldenFever ? 2.0 : 1.0)`
 */
export function computeAbyssGoldMultiplier(
  elapsedSec: number,
  bossesDefeated: number,
  goldenFeverActive = false
): number {
  const pacing = computeAbyssPacing(elapsedSec);
  const bossBonus = 1 + Math.max(0, Math.floor(bossesDefeated)) * ABYSS_BOSS_GOLD_BONUS_STEP;
  const feverMult = goldenFeverActive ? ABYSS_GOLDEN_FEVER_GOLD_MULTIPLIER : 1.0;
  return Number((pacing.timeGoldMultiplier * bossBonus * feverMult).toFixed(3));
}

export const ABYSS_EXCLUSIVE_DROPS: AbyssExclusiveDropDef[] = [
  {
    kind: 'abyss_amber',
    name: 'Fragmento de Âmbar',
    rarity: 'comum',
    baseGold: 6,
    dropChance: 0.032,
    color: '#F59E0B',
    accent: '#FEF08A',
    radius: 8.5,
  },
  {
    kind: 'abyss_ingot',
    name: 'Lingote Dourado',
    rarity: 'incomum',
    baseGold: 18,
    dropChance: 0.016,
    color: '#F5C542',
    accent: '#FFF3B0',
    radius: 10,
  },
  {
    kind: 'abyss_chalice',
    name: 'Cálice do Abismo',
    rarity: 'raro',
    baseGold: 45,
    dropChance: 0.0045,
    color: '#38BDF8',
    accent: '#F5C542',
    radius: 11,
    specialEffect: 'cooldown_minus_25',
  },
  {
    kind: 'abyss_crown',
    name: 'Coroa Divina',
    rarity: 'lendario',
    baseGold: 120,
    dropChance: 0.0008,
    color: '#A855F7',
    accent: '#FFD954',
    radius: 12.5,
    specialEffect: 'golden_fever_8s',
  },
];

export function getAbyssDropDef(kind: string): AbyssExclusiveDropDef | undefined {
  return ABYSS_EXCLUSIVE_DROPS.find((d) => d.kind === kind);
}

/**
 * Rolls for an exclusive Abyss treasure drop when breaking a brick.
 * Evaluated rarest -> most common so cumulative bands never overlap.
 */
export function rollAbyssExclusiveDrop(
  rng: () => number = Math.random
): AbyssExclusiveDropDef | null {
  const r = rng();
  let acc = 0;
  for (let i = ABYSS_EXCLUSIVE_DROPS.length - 1; i >= 0; i--) {
    const def = ABYSS_EXCLUSIVE_DROPS[i];
    acc += def.dropChance;
    if (r < acc) {
      return def;
    }
  }
  return null;
}

// =========================================================================
// 5. ASYMMETRIC BRICK-BOND ARCHITECTURE & TRANSFORMED SCULPTURES
// =========================================================================

export interface AbyssSculptedPattern {
  id: string;
  name: string;
  /** Top-to-bottom 11-column rows: M=Marble, B=Bronze, R=Relic, E=Explosive, .=void */
  rows: string[];
}

export const ABYSS_SCULPTED_PATTERNS: AbyssSculptedPattern[] = [
  {
    id: 'olympus_temple',
    name: 'Templo do Olimpo',
    rows: [
      '....BBB....',
      '..BBBRBBB..',
      '.BBBBBBBBB.',
      '.BM.M.M.MB.',
      '.BM.MEM.MB.',
      '.BM.M.M.MB.',
      'BBBBBBBBBBB',
      'MM.BB.BB.MM',
    ],
  },
  {
    id: 'astral_hourglass',
    name: 'Ampulheta Astral',
    rows: [
      'BBBBBBBBBBB',
      'BMMMMMMMMMB',
      '.BMMMRMMMB.',
      '..BMMEMMB..',
      '...BMRMB...',
      '..BMMEMMB..',
      '.BMMMRMMMB.',
      'BBBBBBBBBBB',
    ],
  },
  {
    id: 'aegis_shield',
    name: 'Escudo da Égide',
    rows: [
      '..BBBBBBB..',
      '.BMMMMMMMB.',
      'BMMMBBBMMMB',
      'BMMBRERBMMB',
      'BMMMBBBMMMB',
      '.BMMMMMMMB.',
      '..BBMRMBB..',
      'MM.BB.BB.MM',
    ],
  },
  {
    id: 'oracle_eye',
    name: 'Olho do Oráculo',
    rows: [
      '...BBBBB...',
      '.BBMMMMMBB.',
      'BMMBBBBBMMB',
      'BMBRMEMBRMB',
      'BMMBBBBBMMB',
      '.BBMMMMMBB.',
      '...BBBBB...',
      'M.MM.B.MM.M',
    ],
  },
  {
    id: 'poseidon_trident',
    name: 'Tridente dos Mares',
    rows: [
      '.B..BBB..B.',
      '.B.BMRMB.B.',
      '.BMMBMBMMB.',
      '.BBBBBBBBB.',
      'MMMMBEBMMMM',
      'MM.MMBMM.MM',
      'MMMMMBMMMMM',
      'BB.MM.MM.BB',
    ],
  },
  {
    id: 'iris_wings',
    name: 'Asas da Mensageira',
    rows: [
      'BB..MMM..BB',
      'BMB.MRM.BMB',
      'BMMBMBMBMMB',
      '.BMMBEBMMB.',
      '..BMMMMMB..',
      '.BBMMBMMBB.',
      'BMM..R..MMB',
      'MM.BBBBB.MM',
    ],
  },
  {
    id: 'babylon_ziggurat',
    name: 'Zigurate Dourado',
    rows: [
      '....RRR....',
      '...BMMMB...',
      '..BBMEMBB..',
      '.BMMMRMMMB.',
      'BBMMMBMMMBB',
      'BMMBBBBMMMB',
      'BBBBBBBBBBB',
      'MM.M.R.M.MM',
    ],
  },
  {
    id: 'aethel_star',
    name: 'Estrela de Aethel',
    rows: [
      'MM..BBB..MM',
      'M..BMRMB..M',
      'B.BMMBMMB.B',
      'BBMMBEBMMBB',
      'B.BMMBMMB.B',
      'M..BMRMB..M',
      'MM..BBB..MM',
      'BB.MM.MM.BB',
    ],
  },
];

export function createAbyssRowGeneratorState(seed = Math.floor(Math.random() * 100000)): AbyssRowGeneratorState {
  return {
    reservedUpperCols: new Set<number>(),
    sculptureSeed: seed,
    currentSculptureBlock: -1,
    flipX: false,
    shiftCols: 0,
    diagonalCutDir: 0,
    voidCol: 5,
  };
}

function refreshSculptureTransform(
  state: AbyssRowGeneratorState,
  sculptureBlock: number,
  rng: () => number
): void {
  if (state.currentSculptureBlock === sculptureBlock) return;
  state.currentSculptureBlock = sculptureBlock;
  state.flipX = rng() < 0.5;
  state.shiftCols = Math.floor(rng() * 5) - 2; // -2..+2 asymmetric lateral shift
  const cutRoll = rng();
  state.diagonalCutDir = cutRoll < 0.34 ? -1 : cutRoll < 0.68 ? 1 : 0;
  state.voidCol = 2 + Math.floor(rng() * (ABYSS_UNIT_COLS - 4));
}

export function getTransformedSculptedRow(
  rowIndex: number,
  state: AbyssRowGeneratorState,
  rng: () => number = Math.random
): { patternId: string; chars: string[]; hasTacticalVoidAt: number | null } {
  const safeIdx = Math.max(0, Math.floor(rowIndex));
  const blockH = 8;
  const sculptureBlock = Math.floor(safeIdx / blockH);
  const offsetInBlock = safeIdx % blockH;

  refreshSculptureTransform(state, sculptureBlock, rng);

  const patternIdx =
    (sculptureBlock + (state.sculptureSeed % ABYSS_SCULPTED_PATTERNS.length)) %
    ABYSS_SCULPTED_PATTERNS.length;
  const pattern = ABYSS_SCULPTED_PATTERNS[patternIdx];
  const rowFromBottom = pattern.rows.length - 1 - (offsetInBlock % pattern.rows.length);
  const raw = (pattern.rows[rowFromBottom] ?? 'BBBBBBBBBBB').padEnd(ABYSS_UNIT_COLS, '.');

  let chars = raw.slice(0, ABYSS_UNIT_COLS).split('');

  // 1) Horizontal mirror
  if (state.flipX) {
    chars = chars.reverse();
  }

  // 2) Asymmetric circular lateral shift
  if (state.shiftCols !== 0) {
    const shifted = new Array<string>(ABYSS_UNIT_COLS);
    for (let c = 0; c < ABYSS_UNIT_COLS; c++) {
      const dst = ((c + state.shiftCols) % ABYSS_UNIT_COLS + ABYSS_UNIT_COLS) % ABYSS_UNIT_COLS;
      shifted[dst] = chars[c];
    }
    chars = shifted;
  }

  // 3) Diagonal shear / slash cutout across the sculpture for crisp bank-shot lanes
  if (state.diagonalCutDir !== 0) {
    const slashCol =
      state.diagonalCutDir > 0
        ? (offsetInBlock + 2) % ABYSS_UNIT_COLS
        : (ABYSS_UNIT_COLS - 2 - offsetInBlock + ABYSS_UNIT_COLS) % ABYSS_UNIT_COLS;
    chars[slashCol] = '.';
  }

  // 4) Tactical internal void pocket (rows 3..4 of each sculpture) holding internal coins/relics!
  let hasTacticalVoidAt: number | null = null;
  if (offsetInBlock === 3 || offsetInBlock === 4) {
    const vc = state.voidCol;
    chars[vc] = '.';
    if (vc + 1 < ABYSS_UNIT_COLS) chars[vc + 1] = '.';
    if (offsetInBlock === 3) {
      hasTacticalVoidAt = vc;
    }
  }

  return { patternId: pattern.id, chars, hasTacticalVoidAt };
}

/**
 * Generates one asymmetric Brick-Bond row for the Abyss:
 * - Odd rows staggered horizontally by `+0.5 * unitWidth` (breaking the rigid 11-col grid!).
 * - Mixed brick footprints: `1x1` normal, `2x1` Runic Monolith (~2.4x HP), `2x2` Resonance Core (rare, explodes neighbors!).
 * - Transformed sculpted patterns with tactical internal voids containing Drachmas / relics.
 * - Directional shield faces enabled from `6:00+` (`elapsedSec >= 360`).
 * - ZERO unbreakable obsidian (`O`) bricks!
 */
export function buildAsymmetricAbyssRow(
  rowIndex: number,
  elapsedSec: number,
  depthMeters: number,
  y: number,
  arenaWidth: number,
  genState: AbyssRowGeneratorState,
  nextId: () => number,
  rng: () => number = Math.random
): AbyssGeneratedRow {
  const sidePad = 14;
  const gap = 3;
  const usableW = arenaWidth - sidePad * 2;
  const unitW = (usableW - gap * (ABYSS_UNIT_COLS - 1)) / ABYSS_UNIT_COLS;
  const brickH = ABYSS_BRICK_HEIGHT_PX;
  const isOddRow = rowIndex % 2 === 1;
  const halfOffsetX = isOddRow ? unitW * 0.5 : 0;
  const colLimit = isOddRow ? ABYSS_UNIT_COLS - 1 : ABYSS_UNIT_COLS;

  const pacing = computeAbyssPacing(elapsedSec);
  const safeSec = Math.max(0, Number.isFinite(elapsedSec) ? elapsedSec : 0);
  // Gradual hardness curve (0.0 at 0:00 -> 1.0 at 9:00): opening minutes are predominantly crisp 1-hit bricks!
  const armorRamp = Math.min(1, safeSec / 540);
  const depthFactor = 1 + Math.min(0.65, Math.floor(depthMeters / 150) * 0.08);
  const hpMult = pacing.hpMultiplier * depthFactor;

  const { patternId, chars, hasTacticalVoidAt } = getTransformedSculptedRow(rowIndex, genState, rng);

  // Columns already occupied by a `2x2` brick extending upward from the previous row
  const blockedCols = genState.reservedUpperCols;
  const nextReservedUpper = new Set<number>();

  const bricks: Brick[] = [];
  const embeddedLoot: AbyssEmbeddedLootSpawn[] = [];

  // Spawn embedded coins/relic inside the sculpture's tactical void pocket
  if (hasTacticalVoidAt !== null && hasTacticalVoidAt < colLimit) {
    const vx = sidePad + halfOffsetX + hasTacticalVoidAt * (unitW + gap) + unitW;
    const isRelicPocket = rng() < 0.28;
    embeddedLoot.push({
      x: Math.min(arenaWidth - sidePad - 12, Math.max(sidePad + 12, vx)),
      y: y + brickH * 0.5,
      kind: isRelicPocket ? 'ether' : 'drachma',
      amount: isRelicPocket ? 10 : 5,
      color: isRelicPocket ? '#7DE8FF' : '#F5C542',
    });
  }

  let c = 0;
  while (c < colLimit) {
    const ch = chars[c] ?? '.';
    if (ch === '.' || ch === ' ' || blockedCols.has(c)) {
      c += 1;
      continue;
    }

    const bx = sidePad + halfOffsetX + c * (unitW + gap);
    const canSpan2 =
      c + 1 < colLimit &&
      (chars[c + 1] ?? '.') !== '.' &&
      !blockedCols.has(c + 1);

    // Gradual multi-cell footprint chances: rare in the first minutes so opening rows feel crisp & fun!
    const sizeRoll = rng();
    const chance2x2 = 0.03 + armorRamp * 0.025; // 3.0% -> 5.5%
    const chance2x1 = 0.05 + armorRamp * 0.12; // 5.0% -> 17.0%
    let brickSize: '1x1' | '2x1' | '2x2' = '1x1';
    if (canSpan2 && rowIndex >= 2 && sizeRoll < chance2x2) {
      brickSize = '2x2';
    } else if (canSpan2 && sizeRoll < chance2x2 + chance2x1) {
      brickSize = '2x1';
    }

    let kind: BrickKind = 'marble';
    let baseHp = 1;
    let color = '#1E3156';
    let accent = '#7DE8FF';
    let points = 130;

    // Probability that a sculpted `B` cell becomes a 2-HP armored bronze brick:
    // 10% at 0:00 -> ~38% at 3:00 -> ~68% at 6:00 -> 100% at 9:00+ (so opening 3 min is ~85%+ 1-hit!)
    const bronzeArmorChance = 0.1 + armorRamp * 0.9;

    if (brickSize === '2x2') {
      // 2x2 Resonance Core: explodes adjacent bricks & yields bonus Drachmas on shatter!
      kind = 'relic';
      baseHp = 1.8 + armorRamp * 1.0; // starts at easy 2 HP, scales to 2.8x late-game
      color = '#3B1E6B';
      accent = '#F5C542';
      points = 420;
    } else if (brickSize === '2x1') {
      // 2x1 Runic Monolith (2 HP early -> 2.4x HP late-game)
      kind = 'bronze';
      baseHp = 1.8 + armorRamp * 0.6;
      color = '#4F3518';
      accent = '#FFD97A';
      points = 290;
    } else if (ch === 'E') {
      kind = 'explosive';
      baseHp = 1;
      color = '#581522';
      accent = '#FF3B30';
      points = 240;
    } else if (ch === 'R') {
      kind = 'relic';
      baseHp = safeSec < 180 ? 1 : 2;
      color = '#634A12';
      accent = '#F5C542';
      points = 280;
    } else if (ch === 'B' && rng() < bronzeArmorChance) {
      kind = 'bronze';
      baseHp = 2;
      color = '#523A18';
      accent = '#F5C542';
      points = 180;
    }

    const scaledHp =
      kind === 'explosive'
        ? 1
        : baseHp === 1 && safeSec < 240
          ? 1
          : Math.max(1, Math.min(14, Math.round(baseHp * hpMult)));

    const width = brickSize === '1x1' ? unitW : unitW * 2 + gap;
    const height = brickSize === '2x2' ? brickH * 2 + gap : brickH;
    const by = brickSize === '2x2' ? y - (brickH + gap) : y;

    // Directional energy shield face (active from 6:00+ on ~15% of non-explosive 1x1/2x1 bricks!)
    let directionalShield: DirectionalShieldSide | undefined;
    if (
      pacing.directionalShieldsEnabled &&
      kind !== 'explosive' &&
      brickSize !== '2x2' &&
      rng() < 0.15
    ) {
      const sides: DirectionalShieldSide[] = ['bottom', 'left', 'right'];
      directionalShield = sides[Math.floor(rng() * sides.length)];
    }

    bricks.push({
      id: nextId(),
      col: c,
      row: rowIndex,
      x: bx,
      y: by,
      width,
      height,
      kind,
      hp: scaledHp,
      maxHp: scaledHp,
      color,
      accent,
      points,
      hitFlash: 0,
      brickSize,
      directionalShield,
    });

    if (brickSize === '2x2') {
      nextReservedUpper.add(c);
      nextReservedUpper.add(c + 1);
      c += 2;
    } else if (brickSize === '2x1') {
      c += 2;
    } else {
      c += 1;
    }
  }

  genState.reservedUpperCols = nextReservedUpper;

  return { bricks, embeddedLoot, patternId };
}

// =========================================================================
// 6. DEPTH-REACTIVE ATMOSPHERE (0m -> 100m -> 250m -> 500m+)
// =========================================================================

export function getAbyssAtmosphere(depthMeters: number): AbyssAtmospherePalette {
  const m = Math.max(0, depthMeters);
  if (m < 100) {
    return {
      biomeName: 'Fosso das Estrelas',
      skyTop: '#060C1D',
      skyMid: '#0B132B',
      skyBottom: '#142447',
      glow: 'rgba(125, 232, 255, 0.24)',
      particleColor: '#7DE8FF',
      cloud: '#1A2D54',
      pillar: '#355085',
    };
  }
  if (m < 250) {
    return {
      biomeName: 'Abismo de Obsidiana',
      skyTop: '#090720',
      skyMid: '#130F38',
      skyBottom: '#241852',
      glow: 'rgba(167, 139, 250, 0.28)',
      particleColor: '#C084FC',
      cloud: '#241B52',
      pillar: '#543D8A',
    };
  }
  if (m < 500) {
    return {
      biomeName: 'Fenda do Tártaro',
      skyTop: '#14060D',
      skyMid: '#210A16',
      skyBottom: '#3A1320',
      glow: 'rgba(245, 158, 11, 0.30)',
      particleColor: '#F59E0B',
      cloud: '#381523',
      pillar: '#7A352A',
    };
  }
  return {
    biomeName: 'Singularidade Primordial',
    skyTop: '#0D0414',
    skyMid: '#1E0924',
    skyBottom: '#3E1C14',
    glow: 'rgba(255, 215, 84, 0.34)',
    particleColor: '#FFD954',
    cloud: '#381A28',
    pillar: '#8F5B24',
  };
}

export function buildAbyssBaseLevelDef(): LevelDef {
  const atmo = getAbyssAtmosphere(0);
  return {
    stageId: 'abyss_infinite',
    id: 9001,
    blockIndex: 1,
    encounterKind: 'phase',
    worldId: 'greece',
    name: 'Abismo Infinito',
    subtitle: 'Descida Contínua • Entrada Livre',
    palette: {
      skyTop: atmo.skyTop,
      skyMid: atmo.skyMid,
      skyBottom: atmo.skyBottom,
      glow: atmo.glow,
      cloud: atmo.cloud,
      pillar: atmo.pillar,
    },
    ballSpeed: getPantheonBossBallSpeed(),
    dropChance: 0.14,
    maxDrops: 12,
    starThresholds: [2500, 6000, 12000],
    zeusHazard: null,
    layout: ['...........'],
  };
}
