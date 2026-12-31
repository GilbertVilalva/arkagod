import { AETHEL_BOSSES_CONFIG } from './aethelBosses';
import { ATHENA_SUB_BOSS_CONFIG } from './athenaBoss';
import { getPantheonBossBallSpeed } from './ballSpeed';
import { HADES_SUB_BOSS_CONFIG } from './hadesBoss';
import { IRIS_SUB_BOSS_CONFIG } from './irisBoss';
import { MESO_FINAL_BOSS_CONFIG } from './mardukBoss';
import { MESOPOTAMIA_BOSSES_CONFIG } from './mesopotamiaBosses';
import { POSEIDON_SUB_BOSS_CONFIG } from './poseidonBoss';
import type { BossConfig, Brick, BrickKind, LevelDef } from './types';

export type PantheonId = 'greece' | 'mesopotamia' | 'aethel';

export interface AbyssTierConfig {
  tier: number;
  id: string;
  name: string;
  pantheonId: PantheonId;
  requiredStars: number;
  /** Panteões permitidos na rotação de chefes e subchefes deste Tier */
  allowedPantheons: PantheonId[];
  /** Multiplicadores base para a descida contínua de blocos */
  blockHpMultiplier: number;
  descentSpeedMultiplier: number;
  goldMultiplier: number;
}

export interface PlayerProgressSnapshot {
  totalStars: number;
  unlockedPantheons: PantheonId[];
  /** Recorde de profundidade (em metros) alcançado no Abismo por Tier */
  abyssBestWaveByTier: Record<number, number>;
}

export interface AbyssTierStatus {
  config: AbyssTierConfig;
  isUnlocked: boolean;
  missingStars: number;
  missingPantheon: boolean;
  bestWave: number;
}

export const ABYSS_DEPTH_PX_PER_METER = 8;
export const ABYSS_ROW_STEP_PX = 25;
export const ABYSS_BRICK_HEIGHT_PX = 22;
export const ABYSS_COLS = 11;
export const ABYSS_INITIAL_ROWS = 7;
export const ABYSS_FIRST_BOSS_DEPTH_M = 28;
export const ABYSS_BOSS_INTERVAL_DEPTH_M = 36;
export const ABYSS_BOSS_CLEAR_TOP_Y = 216;

/**
 * Calcula o teto máximo de estrelas do Panteão N (com crescimento de +10% de fases por panteão):
 * - P1 (Grécia):      100 fases + 4 subchefes + 1 chefe = 105 encontros -> 315 ★
 * - P2 (Mesopotâmia): 110 fases + 4 subchefes + 1 chefe = 115 encontros -> 345 ★
 * - P3 (Aethel):      121 fases + 4 subchefes + 1 chefe = 126 encontros -> 378 ★
 * - P4 (Egito):       133 fases + 4 subchefes + 1 chefe = 138 encontros -> 414 ★
 */
export function getPantheonMaxStarsByOrder(pantheonOrder: number): number {
  const ord = Math.max(1, Math.round(pantheonOrder));
  let phases = 100;
  for (let i = 2; i <= ord; i++) {
    phases = Math.round(phases * 1.1);
  }
  return (phases + 5) * 3;
}

/**
 * Fórmula de progressão do Abismo Infinito sincronizada ao crescimento +10% por panteão:
 * - Tier 1 (Grécia):      60% de P1 (315 ★) = 189 ★
 * - Tier 2 (Mesopotâmia): 100% do teto de P1 = 315 ★ + Panteão II liberado
 * - Tier 3 (Aethel):      teto(P1) + 80% de P2 (345 ★) = 315 + 276 = 591 ★ + Panteão III liberado
 * - Tier N (N >= 3):      sum(P1..P_{N-2}) + 80% de P_{N-1} + Panteão N liberado
 */
export function getRequiredStarsForTier(tier: number): number {
  if (tier <= 1) return Math.round(getPantheonMaxStarsByOrder(1) * 0.6); // 189 ★
  if (tier === 2) return getPantheonMaxStarsByOrder(1); // 315 ★
  let baseSum = 0;
  for (let k = 1; k <= tier - 2; k++) {
    baseSum += getPantheonMaxStarsByOrder(k);
  }
  return baseSum + Math.round(getPantheonMaxStarsByOrder(tier - 1) * 0.8);
}

export const ABYSS_TIERS: AbyssTierConfig[] = [
  {
    tier: 1,
    id: 'abyss_olympus',
    name: 'Abismo Olimpiano',
    pantheonId: 'greece',
    requiredStars: getRequiredStarsForTier(1), // 189 ★
    allowedPantheons: ['greece'],
    blockHpMultiplier: 1.0,
    descentSpeedMultiplier: 1.0,
    goldMultiplier: 1.0,
  },
  {
    tier: 2,
    id: 'abyss_babylon',
    name: 'Abismo de Babilônia',
    pantheonId: 'mesopotamia',
    requiredStars: getRequiredStarsForTier(2), // 315 ★
    allowedPantheons: ['greece', 'mesopotamia'],
    blockHpMultiplier: 1.35,
    descentSpeedMultiplier: 1.1,
    goldMultiplier: 1.2,
  },
  {
    tier: 3,
    id: 'abyss_astral',
    name: 'Abismo Astral',
    pantheonId: 'aethel',
    requiredStars: getRequiredStarsForTier(3), // 591 ★
    allowedPantheons: ['greece', 'mesopotamia', 'aethel'],
    blockHpMultiplier: 1.8,
    descentSpeedMultiplier: 1.2,
    goldMultiplier: 1.45,
  },
];

export function getAbyssTierConfig(tierNumber: number): AbyssTierConfig {
  return ABYSS_TIERS.find((t) => t.tier === tierNumber) ?? ABYSS_TIERS[0];
}

/**
 * Avalia cada Tier com trava dupla anti-bypass:
 * precisa atingir as estrelas E ter o panteão correspondente desbloqueado.
 */
export function evaluateAbyssTiers(progress: PlayerProgressSnapshot): AbyssTierStatus[] {
  return ABYSS_TIERS.map((config) => {
    const missingStars = Math.max(0, config.requiredStars - progress.totalStars);
    const missingPantheon = !progress.unlockedPantheons.includes(config.pantheonId);
    const isUnlocked = missingStars === 0 && !missingPantheon;

    return {
      config,
      isUnlocked,
      missingStars,
      missingPantheon,
      bestWave: progress.abyssBestWaveByTier[config.tier] ?? 0,
    };
  });
}

/**
 * Retorna o próximo Tier bloqueado para alimentar a barra de expectativa na aba ABISMO do Hub.
 */
export function getNextAbyssMilestone(progress: PlayerProgressSnapshot): AbyssTierStatus | null {
  const statuses = evaluateAbyssTiers(progress);
  return statuses.find((s) => !s.isUnlocked) ?? null;
}

/**
 * Gera a piscina fechada de chefes/subchefes permitida para o Tier selecionado.
 * Impede que chefes de um panteão não alcançado apareçam na run.
 */
export function buildBossPoolForTier<T extends { pantheonId: PantheonId }>(
  tierNumber: number,
  allBosses: T[]
): T[] {
  const config = ABYSS_TIERS.find((t) => t.tier === tierNumber);
  if (!config) return [];

  const allowedSet = new Set<PantheonId>(config.allowedPantheons);
  return allBosses.filter((boss) => allowedSet.has(boss.pantheonId));
}

/**
 * Texto curto pronto para o botão/tooltip na aba ABISMO do Hub.
 */
export function getAbyssHubLabel(progress: PlayerProgressSnapshot): {
  unlocked: boolean;
  title: string;
  subtitle: string;
} {
  const statuses = evaluateAbyssTiers(progress);
  const highestUnlocked = [...statuses].reverse().find((s) => s.isUnlocked);
  const nextMilestone = statuses.find((s) => !s.isUnlocked);

  if (!highestUnlocked) {
    const first = statuses[0];
    return {
      unlocked: false,
      title: 'ABISMO INFINITO',
      subtitle: `Faltam ${first.missingStars} ★ para liberar`,
    };
  }

  const bestLabel = `TIER ${highestUnlocked.config.tier} • ${highestUnlocked.bestWave}m`;

  if (nextMilestone) {
    if (nextMilestone.missingStars > 0) {
      return {
        unlocked: true,
        title: bestLabel,
        subtitle: `Faltam ${nextMilestone.missingStars} ★ para Tier ${nextMilestone.config.tier}`,
      };
    }

    return {
      unlocked: true,
      title: bestLabel,
      subtitle: `Libere o Panteão ${nextMilestone.config.tier} para Tier ${nextMilestone.config.tier}`,
    };
  }

  return {
    unlocked: true,
    title: bestLabel,
    subtitle: 'Todos os Tiers liberados',
  };
}

// =========================================================================
// CONTINUOUS ABYSS DESCENT & CLOSED-POOL BOSS ROSTER (ZERO WAVES!)
// =========================================================================

export interface AbyssBossEntry {
  id: string;
  pantheonId: PantheonId;
  isFinalBoss: boolean;
  boss: BossConfig;
}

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

export interface AbyssCadenceParams {
  moveSpeedPx: number;
  moveDurationSec: number;
  pauseDurationSec: number;
  difficultyProgress: number;
}

/**
 * Cadência Survivor lenta com pausas generosas e aumento bem gradual de dificuldade:
 * - Início (0s): pausa ampla (5.2s) e descida lenta (4.8 px/s * tier) — confortável para chegar aos chefes!
 * - Evolução gradual ao longo de ~8 minutos (0s -> 480s): pausas encurtam suavemente até 1.7s
 *   e a velocidade sobe aos poucos até 16.5 px/s (* tier).
 */
export function computeAbyssCadenceParams(
  tierConfig: AbyssTierConfig,
  elapsedSec: number
): AbyssCadenceParams {
  const sec = Math.max(0, Number.isFinite(elapsedSec) ? elapsedSec : 0);
  // Slow, satisfying survivor difficulty curve over 480 seconds (8 minutes)
  const t = Math.min(1, sec / 480);
  const eased = Math.pow(t, 1.15);

  const baseSpeed = 4.8 + (16.5 - 4.8) * eased;
  const moveSpeedPx = Number((baseSpeed * tierConfig.descentSpeedMultiplier).toFixed(2));
  const moveDurationSec = Number((1.9 + 0.85 * eased).toFixed(2));
  const pauseDurationSec = Number(
    Math.max(1.7, (5.2 - 3.5 * eased) / Math.sqrt(tierConfig.descentSpeedMultiplier)).toFixed(2)
  );

  return {
    moveSpeedPx,
    moveDurationSec,
    pauseDurationSec,
    difficultyProgress: Number(eased.toFixed(3)),
  };
}

// =========================================================================
// EXCLUSIVE ABYSS TREASURE DROPS (Higher Gold = Higher Rarity!)
// =========================================================================

export type AbyssTreasureKind = 'abyss_ingot' | 'abyss_chalice' | 'abyss_crown';

export interface AbyssExclusiveDropDef {
  kind: AbyssTreasureKind;
  name: string;
  rarity: 'incomum' | 'raro' | 'lendario';
  baseGold: number;
  /** Per-brick drop probability (strictly decreases as baseGold increases!) */
  dropChance: number;
  color: string;
  accent: string;
  radius: number;
}

export const ABYSS_EXCLUSIVE_DROPS: AbyssExclusiveDropDef[] = [
  {
    kind: 'abyss_ingot',
    name: 'Lingote Dourado',
    rarity: 'incomum',
    baseGold: 15,
    dropChance: 0.018,
    color: '#F5C542',
    accent: '#FFF3B0',
    radius: 10,
  },
  {
    kind: 'abyss_chalice',
    name: 'Cálice do Abismo',
    rarity: 'raro',
    baseGold: 40,
    dropChance: 0.0045,
    color: '#38BDF8',
    accent: '#F5C542',
    radius: 11,
  },
  {
    kind: 'abyss_crown',
    name: 'Coroa Divina',
    rarity: 'lendario',
    baseGold: 100,
    dropChance: 0.0006,
    color: '#A855F7',
    accent: '#FFD954',
    radius: 12.5,
  },
];

export function getAbyssDropDef(kind: string): AbyssExclusiveDropDef | undefined {
  return ABYSS_EXCLUSIVE_DROPS.find((d) => d.kind === kind);
}

/**
 * Rolls for an exclusive Abyss gold treasure drop when breaking a brick in Abyss mode.
 * Rarest highest-value treasures are evaluated first in cumulative probability bands.
 */
export function rollAbyssExclusiveDrop(
  rng: () => number = Math.random
): AbyssExclusiveDropDef | null {
  const r = rng();
  let acc = 0;
  // Ordered rarest -> most common so cumulative buckets never overlap
  for (let i = ABYSS_EXCLUSIVE_DROPS.length - 1; i >= 0; i--) {
    const def = ABYSS_EXCLUSIVE_DROPS[i];
    acc += def.dropChance;
    if (r < acc) {
      return def;
    }
  }
  return null;
}

/**
 * Velocidade contínua de descida durante cada janela ativa (px/s):
 * Começa lenta e vai acelerando gradualmente com o tempo de descida.
 */
export function computeAbyssContinuousSpeedPx(
  tierConfig: AbyssTierConfig,
  elapsedDescentSec: number
): number {
  return computeAbyssCadenceParams(tierConfig, elapsedDescentSec).moveSpeedPx;
}

export function pickAbyssBossForTier(
  tierConfig: AbyssTierConfig,
  encounterIndex: number,
  rng: () => number = Math.random
): AbyssBossEntry {
  const isFinal = encounterIndex > 0 && encounterIndex % 3 === 0;
  const roster = isFinal ? ABYSS_FINAL_BOSS_ROSTER : ABYSS_SUB_BOSS_ROSTER;
  const pool = buildBossPoolForTier(tierConfig.tier, roster);
  return pool[Math.floor(rng() * pool.length)] ?? pool[0];
}

export interface AbyssSculptedPattern {
  id: string;
  name: string;
  /** Top-to-bottom 11-column rows: M=Marble(blue), B=Bronze(gold), R=Relic(bright gold), E=Explosive(crimson), .=sculpted cutout */
  rows: string[];
}

/**
 * 8 figuras mitológicas e geométricas esculpidas em blocos (11 colunas, alta densidade sem monotonia, ZERO obsidian!).
 * Cada padrão é separado por uma faixa ornamental para formar uma muralha esculpida contínua.
 */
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

/**
 * Resolve qual linha esculpida corresponde ao índice `rowIndex` (0 = fileira mais baixa da figura,
 * entrando de baixo para cima no topo da tela para que cada figura desça na orientação correta!).
 */
export function getSculptedRowSpec(rowIndex: number): {
  patternId: string;
  patternRow: string;
} {
  const safeIdx = Math.max(0, Math.floor(rowIndex));
  const patternBlockHeight = 8;
  const patternNumber = Math.floor(safeIdx / patternBlockHeight);
  const offsetInPattern = safeIdx % patternBlockHeight;
  const pattern = ABYSS_SCULPTED_PATTERNS[patternNumber % ABYSS_SCULPTED_PATTERNS.length];
  // Feed rows from bottom of the artwork to top so the sculpture emerges right-side up from the top edge!
  const rowFromBottom = pattern.rows.length - 1 - (offsetInPattern % pattern.rows.length);
  return {
    patternId: pattern.id,
    patternRow: pattern.rows[rowFromBottom] ?? 'BBBBBBBBBBB',
  };
}

/**
 * Gera uma fileira esculpida de blocos para a descida contínua do Abismo.
 * Nunca insere blocos `obsidian` inquebráveis para evitar derrota inevitável ao atingir o paddle.
 */
export function buildAbyssContinuousRow(
  tierConfig: AbyssTierConfig,
  rowIndex: number,
  depthMeters: number,
  y: number,
  arenaWidth: number,
  nextId: () => number,
  _rng: () => number = Math.random
): Brick[] {
  const sidePad = 14;
  const gap = 3;
  const cols = ABYSS_COLS;
  const brickW = (arenaWidth - sidePad * 2 - gap * (cols - 1)) / cols;
  const brickH = ABYSS_BRICK_HEIGHT_PX;

  const { patternRow } = getSculptedRowSpec(rowIndex);
  const depthFactor = 1 + Math.min(1.25, Math.floor(depthMeters / 70) * 0.14);
  const hpMult = tierConfig.blockHpMultiplier * depthFactor;

  const bricks: Brick[] = [];
  for (let c = 0; c < cols; c++) {
    const ch = patternRow[c] ?? '.';
    if (ch === '.' || ch === ' ') continue;

    let kind: BrickKind = 'marble';
    let baseHp = 1;
    let color = '#1E3A68';
    let accent = '#7DE8FF';
    let points = 130;

    if (ch === 'E') {
      kind = 'explosive';
      baseHp = 1;
      color = '#581522';
      accent = '#FF3B30';
      points = 240;
    } else if (ch === 'R') {
      kind = 'relic';
      baseHp = 2;
      color = '#634A12';
      accent = '#F5C542';
      points = 280;
    } else if (ch === 'B') {
      kind = 'bronze';
      baseHp = 2;
      color = '#523A18';
      accent = '#F5C542';
      points = 180;
    } else {
      // 'M' — Ice-sapphire sculpted marble
      kind = 'marble';
      baseHp = 1;
      color = '#1E3156';
      accent = '#7DE8FF';
      points = 130;
    }

    const scaledHp =
      kind === 'explosive' ? 1 : Math.max(1, Math.min(5, Math.round(baseHp * hpMult)));

    bricks.push({
      id: nextId(),
      col: c,
      row: rowIndex,
      x: sidePad + c * (brickW + gap),
      y,
      width: brickW,
      height: brickH,
      kind,
      hp: scaledHp,
      maxHp: scaledHp,
      color,
      accent,
      points,
      hitFlash: 0,
    });
  }

  return bricks;
}

export function buildAbyssBaseLevelDef(tierConfig: AbyssTierConfig): LevelDef {
  const palette: LevelDef['palette'] =
    tierConfig.tier === 3
      ? {
          skyTop: '#060A18',
          skyMid: '#0B132B',
          skyBottom: '#171C3B',
          glow: 'rgba(139, 92, 246, 0.22)',
          cloud: 'rgba(125, 232, 255, 0.12)',
          pillar: '#18213D',
        }
      : tierConfig.tier === 2
        ? {
            skyTop: '#0E0A06',
            skyMid: '#18110B',
            skyBottom: '#26190E',
            glow: 'rgba(245, 158, 11, 0.2)',
            cloud: 'rgba(20, 184, 166, 0.1)',
            pillar: '#24180F',
          }
        : {
            skyTop: '#060B1A',
            skyMid: '#0B132B',
            skyBottom: '#132042',
            glow: 'rgba(0, 212, 255, 0.18)',
            cloud: 'rgba(245, 197, 66, 0.1)',
            pillar: '#16213F',
          };

  return {
    stageId: `${tierConfig.id}_endless`,
    id: 1,
    blockIndex: tierConfig.tier,
    phaseNumber: 1,
    encounterKind: 'phase',
    worldId: tierConfig.pantheonId,
    name: tierConfig.name,
    subtitle: 'Descida Contínua',
    palette,
    ballSpeed: getPantheonBossBallSpeed() + (tierConfig.tier - 1) * 18,
    dropChance: 0.15,
    maxDrops: 999,
    starThresholds: [2000, 4000, 6000],
    zeusHazard: null,
    layout: [],
  };
}
