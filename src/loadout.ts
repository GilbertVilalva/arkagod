import { getSolisPaddleParams } from './aethelBosses';
import { getMardukPaddleParams } from './mardukLoadout';
import { isDeveloperMode } from './storage';
import type { BallSkinId, PaddleSkinId, SaveData } from './types';

export const MAX_LOADOUT_LEVEL = 5;
export const FIXED_PADDLE_HEIGHT = 20;

/**
 * Returns true for any boss paddle (`thunder`/Zeus, `marduk`/Marduk, or future pantheon boss paddles).
 * Boss paddles NEVER receive width expansion (neither passive, nor by charge, nor via Barra Maior drop/fallback).
 */
export function isBossPaddle(id: PaddleSkinId): boolean {
  const def = PADDLE_SKINS.find((p) => p.id === id);
  return Boolean(def?.unlockBossStageId);
}

/**
 * Only non-boss base paddles (`classic`) may expand in width.
 */
export function canPaddleExpand(id: PaddleSkinId): boolean {
  return !isBossPaddle(id);
}

export interface EffectivePaddleGeometry {
  width: number;
  height: number;
  scaleY: 1;
  expanded: boolean;
}

/**
 * Authoritative geometry clamp for the paddle:
 * - `height` is ALWAYS locked to `FIXED_PADDLE_HEIGHT` (`scaleY === 1`) across every state.
 * - Boss paddles NEVER gain passive width (`extraWidth === 0`), while the temporary `Barra Maior`
 *   (`expand`) drop works horizontally on ALL paddles (including boss paddles) with fixed height.
 */
export function computeEffectivePaddleGeometry(
  baseWidth: number,
  _skinId: PaddleSkinId,
  hasExpand: boolean,
  expandExtraWidth: number,
  hasShrink: boolean,
  shrinkPenalty: number
): EffectivePaddleGeometry {
  if (hasExpand) {
    return {
      width: baseWidth + Math.max(0, expandExtraWidth),
      height: FIXED_PADDLE_HEIGHT,
      scaleY: 1,
      expanded: true,
    };
  }
  if (hasShrink) {
    return {
      width: Math.max(52, baseWidth - Math.max(0, shrinkPenalty)),
      height: FIXED_PADDLE_HEIGHT,
      scaleY: 1,
      expanded: false,
    };
  }
  return {
    width: baseWidth,
    height: FIXED_PADDLE_HEIGHT,
    scaleY: 1,
    expanded: false,
  };
}

export interface PaddleSkinDef {
  id: PaddleSkinId;
  name: string;
  shortName: string;
  powerName: string;
  description: string;
  image: string;
  assetId?: string;
  accent: string;
  barStart: string;
  barEnd: string;
  extraWidth: number;
  baseChargeMax: number;
  baseTargets: number;
  baseUpgradeCost: number;
  /** Explicit strategic cost curve for Lv.1 -> Lv.5 (empty for non-upgradeable starters) */
  upgradeCosts?: number[];
  hasInnatePower: boolean;
  /** False for base starter equipment (Clássica) that cannot be evolved */
  upgradeable: boolean;
  /** Boss stageId that unlocks this piece in campaign mode (undefined = starter) */
  unlockBossStageId?: string;
  unlockBossLabel?: string;
}

export interface BallSkinDef {
  id: BallSkinId;
  name: string;
  shortName: string;
  abilityName: string;
  description: string;
  image: string;
  assetId?: string;
  accent: string;
  trailColor: string;
  sparkColor: string;
  baseCritChance: number;
  baseAbilityChance: number;
  baseCooldown: number;
  baseUpgradeCost: number;
  /** Explicit strategic cost curve for Lv.1 -> Lv.5 (empty for non-upgradeable starters) */
  upgradeCosts?: number[];
  /** False for base starter equipment (Aço) that cannot be evolved */
  upgradeable: boolean;
  /** Boss stageId that unlocks this piece in campaign mode (undefined = starter) */
  unlockBossStageId?: string;
  unlockBossLabel?: string;
}

export interface PaddleScaledStats {
  level: number;
  extraWidth: number;
  hasPower: boolean;
  chargeRequired: number;
  targets: number;
  damage: number;
  efficiencyPct: number;
  nextUpgradeCost: number | null;
}

export interface OrbScaledStats {
  level: number;
  critChance: number;
  abilityChance: number;
  cooldown: number;
  bolts: number;
  boltDamage: number;
  boltSpeed: number;
  efficiencyPct: number;
  nextUpgradeCost: number | null;
}

export const PADDLE_SKINS: PaddleSkinDef[] = [
  {
    id: 'classic',
    name: 'Barra Clássica',
    shortName: 'Clássica',
    powerName: 'Equipamento Inicial',
    description:
      'Sua barra inicial de batalha. Equilibrada e confiável para rebater a bola com segurança em qualquer fase.',
    image: './assets/classic-paddle-ref.jpg',
    assetId: 'classic_paddle_ref',
    accent: '#F5C542',
    barStart: '#00D4FF',
    barEnd: '#FFFFFF',
    extraWidth: 0,
    baseChargeMax: 10,
    baseTargets: 0,
    baseUpgradeCost: 0,
    hasInnatePower: false,
    upgradeable: false,
  },
  {
    id: 'thunder',
    name: 'Barra do Trovão',
    shortName: 'Trovão',
    powerName: 'Raio em Cadeia',
    description:
      'Cada vez que a bola bate em um bloco, a barra enche um pouco de energia. Quando encher, solta raios que atingem vários blocos de uma vez.',
    image: './assets/zeus-paddle-ref.jpg',
    assetId: 'zeus_paddle_ref',
    accent: '#00D4FF',
    barStart: '#0095FF',
    barEnd: '#E6FCFF',
    extraWidth: 0,
    baseChargeMax: 14,
    baseTargets: 3,
    baseUpgradeCost: 6000,
    upgradeCosts: [6000, 15000, 35000, 75000, 150000],
    hasInnatePower: true,
    upgradeable: true,
    unlockBossStageId: 'gre_boss_final',
    unlockBossLabel: 'Zeus (Chefe Final)',
  },
  {
    id: 'marduk',
    name: 'Barra de Marduk',
    shortName: 'Marduk',
    powerName: 'Juntar Blocos',
    description:
      'Cada vez que a bola bate em um bloco, a barra enche de energia. Quando completar, puxa os blocos restantes para perto do centro, facilitando acertar vários em sequência.',
    image: './assets/marduk-paddle-ref.jpg',
    assetId: 'marduk_paddle_theme',
    accent: '#F59E0B',
    barStart: '#D97706',
    barEnd: '#FFF3C4',
    extraWidth: 0,
    baseChargeMax: 15,
    baseTargets: 0,
    baseUpgradeCost: 10000,
    upgradeCosts: [10000, 25000, 55000, 115000, 225000],
    hasInnatePower: true,
    upgradeable: true,
    unlockBossStageId: 'mes_boss_final',
    unlockBossLabel: 'Marduk (Chefe Final)',
  },
  {
    id: 'solis',
    name: 'Barra Solis',
    shortName: 'Solis',
    powerName: 'Pulso de Convergência',
    description:
      'Forjada no metal escuro do eclipse na silhueta clássica em V. Quando carrega com as batidas da bola, puxa os blocos restantes para o centro da arena.',
    image: './assets/solis-paddle-ref.svg',
    assetId: 'solis_paddle_theme',
    accent: '#F5B942',
    barStart: '#7DE8FF',
    barEnd: '#FFF2B8',
    extraWidth: 0,
    baseChargeMax: 15,
    baseTargets: 0,
    baseUpgradeCost: 15000,
    upgradeCosts: [15000, 38000, 85000, 175000, 340000],
    hasInnatePower: true,
    upgradeable: true,
    unlockBossStageId: 'aet_boss_final',
    unlockBossLabel: 'Archon Solis (Chefe Final)',
  },
];

export const BALL_SKINS: BallSkinDef[] = [
  {
    id: 'steel',
    name: 'Bola de Aço',
    shortName: 'Aço',
    abilityName: 'Equipamento Inicial',
    description:
      'Sua bola inicial de aço. De vez em quando acerta com força dobrada para quebrar blocos mais duros rápido.',
    image: './assets/shop/steel_orb.svg',
    accent: '#CBD5E1',
    trailColor: '#F5C542',
    sparkColor: '#FFFFFF',
    baseCritChance: 0.08,
    baseAbilityChance: 0,
    baseCooldown: 8.0,
    baseUpgradeCost: 0,
    upgradeable: false,
  },
  {
    id: 'storm',
    name: 'Bola do Trovão',
    shortName: 'Trovão',
    abilityName: 'Raios da Bola',
    description:
      'Quando bate na barra, a bola tem chance de disparar raios para cima e acertar blocos à distância.',
    image: './assets/shop/storm_orb.svg',
    accent: '#00D4FF',
    trailColor: '#F5C542',
    sparkColor: '#00D4FF',
    baseCritChance: 0.04,
    baseAbilityChance: 0.16,
    baseCooldown: 8.0,
    baseUpgradeCost: 6000,
    upgradeCosts: [6000, 15000, 35000, 75000, 150000],
    upgradeable: true,
    unlockBossStageId: 'gre_boss_final',
    unlockBossLabel: 'Zeus (Chefe Final)',
  },
  {
    id: 'marduk',
    name: 'Bola de Marduk',
    shortName: 'Marduk',
    abilityName: 'Segunda Chance',
    description:
      'Se a bola passar por baixo, ela tem chance de voltar para o jogo e salvar sua vida. Também pode acertar blocos com força dobrada.',
    image: './assets/marduk-paddle-ref.jpg',
    assetId: 'marduk_orb_theme',
    accent: '#F59E0B',
    trailColor: '#F59E0B',
    sparkColor: '#FDE68A',
    baseCritChance: 0.06,
    baseAbilityChance: 0,
    baseCooldown: 1.2,
    baseUpgradeCost: 10000,
    upgradeCosts: [10000, 25000, 55000, 115000, 225000],
    upgradeable: true,
    unlockBossStageId: 'mes_boss_final',
    unlockBossLabel: 'Marduk (Chefe Final)',
  },
  {
    id: 'aethel',
    name: 'Núcleo de Aethel',
    shortName: 'Aethel',
    abilityName: 'Eco de Órbita',
    description:
      'Esfera astral metálica de Aethel. Ao bater em blocos reforçados, tem chance de gerar um impacto extra que quebra a blindagem bem mais rápido.',
    image: './assets/solis-paddle-ref.svg',
    assetId: 'aethel_orb_theme',
    accent: '#7DE8FF',
    trailColor: '#7DE8FF',
    sparkColor: '#F5B942',
    baseCritChance: 0.06,
    baseAbilityChance: 0,
    baseCooldown: 2.2,
    baseUpgradeCost: 15000,
    upgradeCosts: [15000, 38000, 85000, 175000, 340000],
    upgradeable: true,
    unlockBossStageId: 'aet_boss_final',
    unlockBossLabel: 'Archon Solis (Chefe Final)',
  },
];

export function getPaddleSkin(id: PaddleSkinId): PaddleSkinDef {
  return PADDLE_SKINS.find((p) => p.id === id) ?? PADDLE_SKINS[0];
}

export function getBallSkin(id: BallSkinId): BallSkinDef {
  return BALL_SKINS.find((b) => b.id === id) ?? BALL_SKINS[0];
}

export function isPaddleUnlocked(save: SaveData, id: PaddleSkinId): boolean {
  if (isDeveloperMode(save)) return true;
  const def = getPaddleSkin(id);
  if (!def.unlockBossStageId) return true;
  return Boolean(save.stages[def.unlockBossStageId]?.completed);
}

export function isOrbUnlocked(save: SaveData, id: BallSkinId): boolean {
  if (isDeveloperMode(save)) return true;
  const def = getBallSkin(id);
  if (!def.unlockBossStageId) return true;
  return Boolean(save.stages[def.unlockBossStageId]?.completed);
}

export function getPaddleLevel(save: SaveData, id: PaddleSkinId): number {
  return Math.max(0, Math.min(MAX_LOADOUT_LEVEL, save.paddleLevels?.[id] ?? 0));
}

export function getOrbLevel(save: SaveData, id: BallSkinId): number {
  return Math.max(0, Math.min(MAX_LOADOUT_LEVEL, save.orbLevels?.[id] ?? 0));
}

export function getPaddleScaledStats(id: PaddleSkinId, level: number): PaddleScaledStats {
  const def = getPaddleSkin(id);
  const lvl = def.upgradeable ? Math.max(0, Math.min(MAX_LOADOUT_LEVEL, level)) : 0;
  // Boss paddles NEVER expand in width (neither passively nor via upgrades!)
  const extraWidth = canPaddleExpand(id) ? def.extraWidth : 0;
  const chargeRequired =
    id === 'marduk'
      ? getMardukPaddleParams(lvl).chargeRequired
      : id === 'solis'
        ? getSolisPaddleParams(lvl).chargeRequired
        : def.hasInnatePower
          ? Math.max(9, Math.round(def.baseChargeMax - lvl * 1.0))
          : 14;
  const targets = def.hasInnatePower ? def.baseTargets + lvl * 1 : 0;
  const damage = def.hasInnatePower && lvl >= 4 ? 2 : 1;
  const efficiencyPct = Math.round((1 + lvl * 0.28) * 100);
  const nextUpgradeCost =
    !def.upgradeable || lvl >= MAX_LOADOUT_LEVEL
      ? null
      : def.upgradeCosts?.[lvl] ?? Math.round(def.baseUpgradeCost * Math.pow(1.85, lvl));

  return {
    level: lvl,
    extraWidth,
    hasPower: def.hasInnatePower,
    chargeRequired,
    targets,
    damage,
    efficiencyPct,
    nextUpgradeCost,
  };
}

export function getOrbScaledStats(id: BallSkinId, level: number): OrbScaledStats {
  const def = getBallSkin(id);
  const lvl = def.upgradeable ? Math.max(0, Math.min(MAX_LOADOUT_LEVEL, level)) : 0;
  const critChance = Math.min(0.28, Number((def.baseCritChance + lvl * 0.04).toFixed(3)));
  const abilityChance =
    def.baseAbilityChance > 0
      ? Math.min(0.46, Number((def.baseAbilityChance + lvl * 0.06).toFixed(3)))
      : 0;
  const cooldown = Number(
    Math.max(4.5, def.baseCooldown - lvl * 0.7).toFixed(2)
  );
  const bolts = def.baseAbilityChance > 0 ? (lvl >= 3 ? 2 : 1) : 0;
  const boltDamage = lvl >= 4 ? 2 : 1;
  const boltSpeed = Math.round(350 + lvl * 14);
  const efficiencyPct = Math.round((1 + lvl * 0.28) * 100);
  const nextUpgradeCost =
    !def.upgradeable || lvl >= MAX_LOADOUT_LEVEL
      ? null
      : def.upgradeCosts?.[lvl] ?? Math.round(def.baseUpgradeCost * Math.pow(1.85, lvl));

  return {
    level: lvl,
    critChance,
    abilityChance,
    cooldown,
    bolts,
    boltDamage,
    boltSpeed,
    efficiencyPct,
    nextUpgradeCost,
  };
}

export function cyclePaddleSkin(
  current: PaddleSkinId,
  dir: -1 | 1,
  allowedIds?: PaddleSkinId[]
): PaddleSkinDef {
  const list =
    allowedIds && allowedIds.length > 0
      ? PADDLE_SKINS.filter((p) => allowedIds.includes(p.id))
      : PADDLE_SKINS;
  const idx = Math.max(
    0,
    list.findIndex((p) => p.id === current)
  );
  const nextIdx = (idx + dir + list.length) % list.length;
  return list[nextIdx] ?? PADDLE_SKINS[0];
}

export function cycleBallSkin(
  current: BallSkinId,
  dir: -1 | 1,
  allowedIds?: BallSkinId[]
): BallSkinDef {
  const list =
    allowedIds && allowedIds.length > 0
      ? BALL_SKINS.filter((b) => allowedIds.includes(b.id))
      : BALL_SKINS;
  const idx = Math.max(
    0,
    list.findIndex((b) => b.id === current)
  );
  const nextIdx = (idx + dir + list.length) % list.length;
  return list[nextIdx] ?? BALL_SKINS[0];
}
