import { AETHEL_BOSSES_CONFIG } from './aethelBosses';
import { ATHENA_SUB_BOSS_CONFIG } from './athenaBoss';
import { getPantheonBossBallSpeed, getPantheonPhaseBallSpeed } from './ballSpeed';
import { HADES_SUB_BOSS_CONFIG } from './hadesBoss';
import { IRIS_SUB_BOSS_CONFIG } from './irisBoss';
import { MESO_FINAL_BOSS_CONFIG } from './mardukBoss';
import { MESOPOTAMIA_BOSSES_CONFIG } from './mesopotamiaBosses';
import { POSEIDON_SUB_BOSS_CONFIG } from './poseidonBoss';
import type { BossConfig, LevelDef } from './types';

export type PantheonId = 'greece' | 'mesopotamia' | 'aethel';

export interface AbyssTierConfig {
  tier: number;
  id: string;
  name: string;
  pantheonId: PantheonId;
  requiredStars: number;
  /** Panteões permitidos na rotação de chefes e subchefes deste Tier */
  allowedPantheons: PantheonId[];
  /** Multiplicadores base para o loop de ondas descendentes */
  blockHpMultiplier: number;
  descentSpeedMultiplier: number;
  goldMultiplier: number;
}

export interface PlayerProgressSnapshot {
  totalStars: number;
  unlockedPantheons: PantheonId[];
  abyssBestWaveByTier: Record<number, number>;
}

export interface AbyssTierStatus {
  config: AbyssTierConfig;
  isUnlocked: boolean;
  missingStars: number;
  missingPantheon: boolean;
  bestWave: number;
}

/**
 * Fórmula de progressão (100 fases/panteão = 300 estrelas por ciclo):
 * - Tier 1: 180 ★ (60% do Panteão I)
 * - Tier 2: 300 ★ (nunca menor que o teto do Panteão I) + Panteão II liberado
 * - Tier N (N >= 3): 300 * (N - 1) + 240 ★ + Panteão N liberado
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

  if (nextMilestone) {
    if (nextMilestone.missingStars > 0) {
      return {
        unlocked: true,
        title: `TIER ${highestUnlocked.config.tier} • ONDA ${highestUnlocked.bestWave}`,
        subtitle: `Faltam ${nextMilestone.missingStars} ★ para Tier ${nextMilestone.config.tier}`,
      };
    }

    return {
      unlocked: true,
      title: `TIER ${highestUnlocked.config.tier} • ONDA ${highestUnlocked.bestWave}`,
      subtitle: `Libere o Panteão ${nextMilestone.config.tier} para Tier ${nextMilestone.config.tier}`,
    };
  }

  return {
    unlocked: true,
    title: `TIER ${highestUnlocked.config.tier} • ONDA ${highestUnlocked.bestWave}`,
    subtitle: 'Todos os Tiers liberados',
  };
}

// =========================================================================
// ABYSS WAVE & BOSS RUSH GENERATOR (Strictly Closed Per-Tier Boss Pool!)
// =========================================================================

export interface AbyssBossEntry {
  id: string;
  pantheonId: PantheonId;
  isFinalBoss: boolean;
  boss: BossConfig;
  vanguardLayout: string[];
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
      hp: 12,
      accentColor: '#00D4FF',
      isFinalBoss: false,
      portraitImage: './assets/iris-portrait.jpg',
      cinematicTheme: 'iris',
    },
    vanguardLayout: IRIS_SUB_BOSS_CONFIG.vanguardLayout,
  },
  {
    id: 'gre_sub_hades',
    pantheonId: 'greece',
    isFinalBoss: false,
    boss: {
      kind: 'hades',
      name: 'HADES',
      subtitle: 'Senhor do Submundo',
      hp: 14,
      accentColor: '#A855F7',
      isFinalBoss: false,
      portraitImage: './assets/hades-portrait.jpg',
      cinematicTheme: 'hades',
    },
    vanguardLayout: HADES_SUB_BOSS_CONFIG.vanguardLayout,
  },
  {
    id: 'gre_sub_poseidon',
    pantheonId: 'greece',
    isFinalBoss: false,
    boss: {
      kind: 'poseidon',
      name: 'POSEIDON',
      subtitle: 'Senhor dos Mares',
      hp: 16,
      accentColor: '#00D4FF',
      isFinalBoss: false,
      portraitImage: './assets/poseidon-portrait.jpg',
      cinematicTheme: 'poseidon',
    },
    vanguardLayout: POSEIDON_SUB_BOSS_CONFIG.vanguardLayout,
  },
  {
    id: 'gre_sub_athena',
    pantheonId: 'greece',
    isFinalBoss: false,
    boss: {
      kind: 'athena',
      name: 'ATENA',
      subtitle: 'Deusa da Sabedoria',
      hp: 18,
      accentColor: '#F5C542',
      isFinalBoss: false,
      portraitImage: './assets/athena-portrait.jpg',
      cinematicTheme: 'athena',
    },
    vanguardLayout: ATHENA_SUB_BOSS_CONFIG.vanguardLayout,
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
      hp: 12,
      accentColor: '#F59E0B',
      isFinalBoss: false,
      portraitImage: './assets/pazuzu-boss.jpg',
      cinematicTheme: 'pazuzu',
    },
    vanguardLayout: MESOPOTAMIA_BOSSES_CONFIG.subBosses.pazuzu.vanguardLayout,
  },
  {
    id: 'mes_sub_ishtar',
    pantheonId: 'mesopotamia',
    isFinalBoss: false,
    boss: {
      kind: 'ishtar',
      name: 'ISHTAR',
      subtitle: 'Estrela da Guerra',
      hp: 14,
      accentColor: '#14B8A6',
      isFinalBoss: false,
      portraitImage: './assets/ishtar-boss.jpg',
      cinematicTheme: 'ishtar',
    },
    vanguardLayout: MESOPOTAMIA_BOSSES_CONFIG.subBosses.ishtar.vanguardLayout,
  },
  {
    id: 'mes_sub_gilgamesh',
    pantheonId: 'mesopotamia',
    isFinalBoss: false,
    boss: {
      kind: 'gilgamesh',
      name: 'GILGAMESH',
      subtitle: 'Rei Herói de Uruk',
      hp: 16,
      accentColor: '#F5C542',
      isFinalBoss: false,
      portraitImage: './assets/gilgamesh-boss.jpg',
      cinematicTheme: 'gilgamesh',
    },
    vanguardLayout: MESOPOTAMIA_BOSSES_CONFIG.subBosses.gilgamesh.vanguardLayout,
  },
  {
    id: 'mes_sub_tiamat',
    pantheonId: 'mesopotamia',
    isFinalBoss: false,
    boss: {
      kind: 'tiamat',
      name: 'TIAMAT',
      subtitle: 'Mãe do Caos',
      hp: 18,
      accentColor: '#FF3B30',
      isFinalBoss: false,
      portraitImage: './assets/tiamat-boss.jpg',
      cinematicTheme: 'tiamat',
    },
    vanguardLayout: MESOPOTAMIA_BOSSES_CONFIG.subBosses.tiamat.vanguardLayout,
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
      hp: 14,
      accentColor: '#F5B942',
      isFinalBoss: false,
      portraitImage: './assets/vaelen-boss.jpg',
      cinematicTheme: 'vaelen',
    },
    vanguardLayout: AETHEL_BOSSES_CONFIG.subBosses.vaelen.vanguardLayout,
  },
  {
    id: 'aet_sub_soryn',
    pantheonId: 'aethel',
    isFinalBoss: false,
    boss: {
      kind: 'soryn',
      name: 'SORYN',
      subtitle: 'O Poço de Prisma',
      hp: 16,
      accentColor: '#7DE8FF',
      isFinalBoss: false,
      portraitImage: './assets/soryn-boss.jpg',
      cinematicTheme: 'soryn',
    },
    vanguardLayout: AETHEL_BOSSES_CONFIG.subBosses.soryn.vanguardLayout,
  },
  {
    id: 'aet_sub_kaelor',
    pantheonId: 'aethel',
    isFinalBoss: false,
    boss: {
      kind: 'kaelor',
      name: 'KAELOR',
      subtitle: 'O Trilho Magnético',
      hp: 18,
      accentColor: '#8B5CF6',
      isFinalBoss: false,
      portraitImage: './assets/kaelor-boss.jpg',
      cinematicTheme: 'kaelor',
    },
    vanguardLayout: AETHEL_BOSSES_CONFIG.subBosses.kaelor.vanguardLayout,
  },
  {
    id: 'aet_sub_nyra',
    pantheonId: 'aethel',
    isFinalBoss: false,
    boss: {
      kind: 'nyra',
      name: 'NYRA',
      subtitle: 'A Oráculo do Eclipse',
      hp: 20,
      accentColor: '#A78BFA',
      isFinalBoss: false,
      portraitImage: './assets/nyra-boss.jpg',
      cinematicTheme: 'nyra',
    },
    vanguardLayout: AETHEL_BOSSES_CONFIG.subBosses.nyra.vanguardLayout,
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
    vanguardLayout: [
      '..B.M.R.M.B..',
      '.S.B.M.M.B.S.',
      '..M.S.E.S.M..',
      '.B..M...M..B.',
    ],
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
    vanguardLayout: [
      '.B.O.M.M.O.B.',
      '.S.B.R.R.B.S.',
      '..M.S.E.S.M..',
      '.B..M...M..B.',
    ],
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
    vanguardLayout: AETHEL_BOSSES_CONFIG.finalBoss.vanguardLayout,
  },
];

const ABYSS_WAVE_LAYOUTS: string[][] = [
  [
    '.B.M.S.S.M.B.',
    '..S.M.R.M.S..',
    '.M.B.M.M.B.M.',
    '..S..E.E..S..',
  ],
  [
    '.S.B.M.M.B.S.',
    '.M.S.R.R.S.M.',
    '..B.M.E.M.B..',
    '.S.M..B..M.S.',
  ],
  [
    '..BBBB.BBBB..',
    '.S.M.R.R.M.S.',
    '.M.S.M.M.S.M.',
    '..B.E...E.B..',
  ],
  [
    '.M.B.S.S.B.M.',
    '.S.M.B.B.M.S.',
    '..B.R.E.R.B..',
    '.S.M.S.S.M.S.',
  ],
  [
    '.B.S.MMM.S.B.',
    '..M.B.R.B.M..',
    '.S.B.E.E.B.S.',
    '..M.S.B.S.M..',
  ],
];

export function computeAbyssDescentSpeedPx(tierConfig: AbyssTierConfig, waveNumber: number): number {
  const waveRamp = 1 + Math.min(0.65, Math.max(0, waveNumber - 1) * 0.035);
  return Number((6.2 * tierConfig.descentSpeedMultiplier * waveRamp).toFixed(2));
}

export function buildAbyssWaveLevel(
  tierConfig: AbyssTierConfig,
  waveNumber: number,
  rng: () => number = Math.random
): LevelDef {
  const wave = Math.max(1, Math.round(waveNumber));
  const isFinalBossWave = wave % 10 === 0;
  const isSubBossWave = !isFinalBossWave && wave % 5 === 0;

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

  if (isFinalBossWave || isSubBossWave) {
    const roster = isFinalBossWave ? ABYSS_FINAL_BOSS_ROSTER : ABYSS_SUB_BOSS_ROSTER;
    const pool = buildBossPoolForTier(tierConfig.tier, roster);
    const picked = pool[Math.floor(rng() * pool.length)] ?? pool[0];
    const hpBoost = Math.max(1, Math.round(picked.boss.hp * (0.9 + tierConfig.blockHpMultiplier * 0.15)));
    return {
      stageId: `${tierConfig.id}_w${wave}`,
      id: wave,
      blockIndex: tierConfig.tier,
      phaseNumber: wave,
      encounterKind: isFinalBossWave ? 'final_boss' : 'sub_boss',
      worldId: tierConfig.pantheonId,
      name: `ONDA ${wave} • ${picked.boss.name}`,
      subtitle: `${tierConfig.name} • ${isFinalBossWave ? 'Chefe do Abismo' : 'Subchefe do Abismo'}`,
      palette,
      ballSpeed: getPantheonBossBallSpeed(),
      dropChance: 0.16,
      maxDrops: 7,
      starThresholds: [4000, 7000, 10000],
      zeusHazard: null,
      boss: {
        ...picked.boss,
        hp: hpBoost,
      },
      layout: picked.vanguardLayout,
    };
  }

  const layout = ABYSS_WAVE_LAYOUTS[(wave - 1) % ABYSS_WAVE_LAYOUTS.length];
  const virtualPhase = Math.min(100, 10 + wave * 3);
  return {
    stageId: `${tierConfig.id}_w${wave}`,
    id: wave,
    blockIndex: tierConfig.tier,
    phaseNumber: wave,
    encounterKind: 'phase',
    worldId: tierConfig.pantheonId,
    name: `ONDA ${wave}`,
    subtitle: `${tierConfig.name} • Descida Contínua`,
    palette,
    ballSpeed: getPantheonPhaseBallSpeed(virtualPhase),
    dropChance: 0.15,
    maxDrops: 6,
    starThresholds: [2000, 3500, 5000],
    zeusHazard: null,
    layout,
  };
}
