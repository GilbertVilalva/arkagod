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

export const ABYSS_DEPTH_PX_PER_METER = 12;
export const ABYSS_ROW_STEP_PX = 25;
export const ABYSS_BRICK_HEIGHT_PX = 22;
export const ABYSS_COLS = 11;
export const ABYSS_INITIAL_ROWS = 9;
export const ABYSS_FIRST_BOSS_DEPTH_M = 60;
export const ABYSS_BOSS_INTERVAL_DEPTH_M = 75;
export const ABYSS_BOSS_CLEAR_TOP_Y = 232;

/**
 * Fórmula de progressão (100 fases/panteão = 300 estrelas por ciclo):
 * - Tier 1: 180 ★ (60% do Panteão I)
 * - Tier 2: 300 ★ (nunca menor que o teto do Panteão I) + Panteão II liberado
 * - Tier N (N >= 3): 300 * (N - 2) + 240 ★ + Panteão N liberado
 */
export const ABYSS_TIERS: AbyssTierConfig[] = [
  {
    tier: 1,
    id: 'abyss_olympus',
    name: 'Abismo Olimpiano',
    pantheonId: 'greece',
    requiredStars: 180,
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
    requiredStars: 300,
    allowedPantheons: ['greece', 'mesopotamia'],
    blockHpMultiplier: 1.35,
    descentSpeedMultiplier: 1.15,
    goldMultiplier: 1.5,
  },
  {
    tier: 3,
    id: 'abyss_astral',
    name: 'Abismo Astral',
    pantheonId: 'aethel',
    requiredStars: 540,
    allowedPantheons: ['greece', 'mesopotamia', 'aethel'],
    blockHpMultiplier: 1.8,
    descentSpeedMultiplier: 1.3,
    goldMultiplier: 2.2,
  },
];

/**
 * Calcula o requisito de estrelas para futuros panteões (N >= 3):
 * Tier 1 = 180, Tier 2 = 300, Tier 3 = 540, Tier 4 = 840, Tier N = 300 * (N - 2) + 240.
 */
export function getRequiredStarsForTier(tier: number): number {
  if (tier <= 1) return 180;
  if (tier === 2) return 300;
  return 300 * (tier - 2) + 240;
}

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

/**
 * Velocidade contínua de descida (px/s):
 * Começa lenta e vai acelerando gradualmente com o tempo de descida (com teto justo).
 */
export function computeAbyssContinuousSpeedPx(
  tierConfig: AbyssTierConfig,
  elapsedDescentSec: number
): number {
  const sec = Math.max(0, Number.isFinite(elapsedDescentSec) ? elapsedDescentSec : 0);
  const raw = (7.2 + sec * 0.085) * tierConfig.descentSpeedMultiplier;
  const maxCap = 26.5 * tierConfig.descentSpeedMultiplier;
  return Number(Math.min(maxCap, raw).toFixed(2));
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

/**
 * Gera uma fileira densa de blocos para a descida contínua do Abismo.
 * Nunca insere blocos `obsidian` inquebráveis para evitar derrota inevitável ao atingir o paddle.
 */
export function buildAbyssContinuousRow(
  tierConfig: AbyssTierConfig,
  rowIndex: number,
  depthMeters: number,
  y: number,
  arenaWidth: number,
  nextId: () => number,
  rng: () => number = Math.random
): Brick[] {
  const sidePad = 14;
  const gap = 3;
  const cols = ABYSS_COLS;
  const brickW = (arenaWidth - sidePad * 2 - gap * (cols - 1)) / cols;
  const brickH = ABYSS_BRICK_HEIGHT_PX;

  // Keep screen packed (9 to 11 bricks per row out of 11 cols), leaving 0..2 shifting micro-gaps for fun rebounds
  const gapColA = rowIndex % 2 === 0 ? -1 : (rowIndex * 3 + Math.floor(rng() * 3)) % cols;
  const gapColB = rowIndex % 3 === 1 ? (gapColA + 5) % cols : -1;

  const depthFactor = 1 + Math.min(1.1, Math.floor(depthMeters / 80) * 0.14);
  const hpMult = tierConfig.blockHpMultiplier * depthFactor;

  const bricks: Brick[] = [];
  for (let c = 0; c < cols; c++) {
    if (c === gapColA || c === gapColB) continue;

    const roll = rng();
    let kind: BrickKind = 'marble';
    let baseHp = 1;
    let color = '#1F3A68';
    let accent = '#00D4FF';
    let points = 120;

    if (roll < 0.055) {
      kind = 'explosive';
      baseHp = 1;
      color = '#581522';
      accent = '#FF3B30';
      points = 220;
    } else if (roll < 0.13) {
      kind = 'relic';
      baseHp = 2;
      color = '#634A12';
      accent = '#F5C542';
      points = 260;
    } else if (roll < 0.42) {
      kind = 'bronze';
      baseHp = 2;
      color = '#523A18';
      accent = '#F5C542';
      points = 180;
    } else if (roll < 0.72) {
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
