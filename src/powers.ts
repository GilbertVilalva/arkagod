import type { GodThemeId, PowerId, PowerUpType, SaveData, ShopCategory } from './types';

export interface PowerLevelStats {
  level: number;
  cost: number;
  summary: string;
}

export interface DivinePowerDef {
  id: PowerId;
  category: ShopCategory;
  /** Associated in-stage block drop type for Upgrades section */
  dropType?: PowerUpType;
  /** True for negative drops whose upgrades reduce duration/penalty */
  isNegativeDrop?: boolean;
  name: string;
  shortName: string;
  subtitle: string;
  icon: string;
  image: string;
  accent: string;
  kind: 'active' | 'passive';
  unlockBossWorldId?: GodThemeId;
  unlockBossName?: string;
  description: string;
  levels: PowerLevelStats[];
}

export interface ShopTeaserCard {
  id: string;
  category: ShopCategory;
  shortName: string;
  name: string;
  subtitle: string;
  icon: string;
  accent: string;
  unlockBossName: string;
  description: string;
}

// =========================================================
// ECONOMY-CALIBRATED DROP UPGRADES (Lv.0 -> Lv.5)
// Real audited stage income (~70% catch + 10 orb clear):
//   - Grécia: ~85–130 Dracmas/fase (~11.900 total no 1º panteão)
//   - Mesopotâmia: ~60 Dracmas/fase (~6.800 total no 2º panteão)
// Strategic Pricing Tiers:
//   - Tier 1 (Utilitários/Defesa/Negativos): 220 -> 480 -> 920 -> 1.650 -> 2.800 (6.070 total)
//   - Tier 2 (Ofensivos/Vida Extra):         340 -> 720 -> 1.380 -> 2.450 -> 4.100 (8.990 total)
// =========================================================
export const DROP_UPGRADES: DivinePowerDef[] = [
  // ---------- POSITIVE DROPS ----------
  {
    id: 'upg_multiball',
    category: 'casual',
    dropType: 'multiball',
    isNegativeDrop: false,
    shortName: 'Bola Tripla',
    name: 'Bola Tripla',
    subtitle: 'Bônus Positivo',
    icon: 'x3',
    image: './assets/shop/upgrades/upg_multiball.jpg',
    accent: '#5ce1ff',
    kind: 'passive',
    description:
      'Solta até 3 bolas ao mesmo tempo na fase. Evoluir aumenta a chance de esse bônus cair dos blocos.',
    levels: [
      { level: 1, cost: 340, summary: 'Aparece um pouco mais fácil (+7% chance)' },
      { level: 2, cost: 720, summary: 'Aparece mais fácil (+14% chance)' },
      { level: 3, cost: 1380, summary: 'Aparece bem mais fácil (+21% chance)' },
      { level: 4, cost: 2450, summary: 'Chance alta de aparecer (+28% chance)' },
      { level: 5, cost: 4100, summary: 'Frequência máxima (+42% chance)' },
    ],
  },
  {
    id: 'upg_expand',
    category: 'casual',
    dropType: 'expand',
    isNegativeDrop: false,
    shortName: 'Barra Maior',
    name: 'Barra Maior',
    subtitle: 'Bônus Positivo',
    icon: '◄►',
    image: './assets/shop/upgrades/upg_expand.jpg',
    accent: '#4de896',
    kind: 'passive',
    description:
      'Aumenta a largura da sua barra por alguns segundos (padrão: 6s). Evoluir faz durar mais e ficar um pouco mais larga.',
    levels: [
      { level: 1, cost: 220, summary: 'Dura 7s e aumenta um pouco mais a barra' },
      { level: 2, cost: 480, summary: 'Dura 8s com ganho maior de largura' },
      { level: 3, cost: 920, summary: 'Dura 9,5s com barra bem mais ampla' },
      { level: 4, cost: 1650, summary: 'Dura 11s com barra muito ampla' },
      { level: 5, cost: 2800, summary: 'Dura 12,5s com largura máxima do bônus' },
    ],
  },
  {
    id: 'upg_laser',
    category: 'casual',
    dropType: 'laser',
    isNegativeDrop: false,
    shortName: 'Tiros',
    name: 'Tiros',
    subtitle: 'Bônus Positivo',
    icon: '⚡',
    image: './assets/shop/upgrades/upg_laser.jpg',
    accent: '#ffd94a',
    kind: 'passive',
    description:
      'A barra dispara projéteis para cima por 4s em fases comuns (duração reduzida em 40% contra chefes e subchefes). Evoluir aumenta a duração em % e acelera os disparos.',
    levels: [
      { level: 1, cost: 340, summary: '+10% de duração nos tiros e disparos um pouco mais rápidos' },
      { level: 2, cost: 720, summary: '+20% de duração nos tiros com cadência mais rápida' },
      { level: 3, cost: 1380, summary: '+32% de duração nos tiros com boa sequência' },
      { level: 4, cost: 2450, summary: '+45% de duração nos tiros e disparos rápidos' },
      { level: 5, cost: 4100, summary: '+60% de duração nos tiros e cadência máxima' },
    ],
  },
  {
    id: 'upg_fireball',
    category: 'casual',
    dropType: 'fireball',
    isNegativeDrop: false,
    shortName: 'Bola de Fogo',
    name: 'Bola de Fogo',
    subtitle: 'Bônus Positivo',
    icon: '🔥',
    image: './assets/shop/upgrades/upg_fireball.jpg',
    accent: '#ff7b33',
    kind: 'passive',
    description:
      'Transforma a bola em fogo para atravessar blocos comuns por alguns segundos (padrão: 4,5s). Evoluir prolonga o efeito e fortalece o impacto.',
    levels: [
      { level: 1, cost: 340, summary: 'Dura 5,2s atravessando blocos comuns' },
      { level: 2, cost: 720, summary: 'Dura 6s atravessando blocos comuns' },
      { level: 3, cost: 1380, summary: 'Dura 6,8s atravessando blocos comuns' },
      { level: 4, cost: 2450, summary: 'Dura 7,6s e bate mais forte em blocos duros' },
      { level: 5, cost: 4100, summary: 'Dura 8,5s com impacto máximo de fogo' },
    ],
  },
  {
    id: 'upg_shield',
    category: 'casual',
    dropType: 'shield',
    isNegativeDrop: false,
    shortName: 'Barreira',
    name: 'Barreira',
    subtitle: 'Bônus Positivo',
    icon: '🛡',
    image: './assets/shop/upgrades/upg_shield.jpg',
    accent: '#7aa8ff',
    kind: 'passive',
    description:
      'Cria uma linha brilhante abaixo da barra que rebate a bola se ela escapar (padrão: 5s). Evoluir faz a barreira durar mais tempo.',
    levels: [
      { level: 1, cost: 220, summary: 'A barreira dura 6s na arena' },
      { level: 2, cost: 480, summary: 'A barreira dura 7s na arena' },
      { level: 3, cost: 920, summary: 'A barreira dura 8,5s na arena' },
      { level: 4, cost: 1650, summary: 'A barreira dura 10s na arena' },
      { level: 5, cost: 2800, summary: 'A barreira dura 11,5s na arena' },
    ],
  },
  {
    id: 'upg_extralife',
    category: 'casual',
    dropType: 'extralife',
    isNegativeDrop: false,
    shortName: 'Vida Extra',
    name: 'Vida Extra',
    subtitle: 'Bônus Positivo',
    icon: '♥',
    image: './assets/shop/upgrades/upg_extralife.jpg',
    accent: '#ff5277',
    kind: 'passive',
    description:
      'Drop raro que dá +1 vida na fase. Evoluir melhora a chance de aparecer e dá um pequeno bônus de moedas se suas vidas já estiverem cheias.',
    levels: [
      { level: 1, cost: 340, summary: 'Cai um pouco mais fácil (+15%) • +15 moedas se cheia' },
      { level: 2, cost: 720, summary: 'Cai mais fácil (+30%) • +20 moedas se cheia' },
      { level: 3, cost: 1380, summary: 'Cai mais fácil (+45%) • +30 moedas se cheia' },
      { level: 4, cost: 2450, summary: 'Chance elevada (+62%) • +40 moedas se cheia' },
      { level: 5, cost: 4100, summary: 'Chance máxima (+88%) • +55 moedas se cheia' },
    ],
  },

  // ---------- NEGATIVE DROPS (Upgrades REDUCE duration & penalty!) ----------
  {
    id: 'upg_shrink',
    category: 'casual',
    dropType: 'shrink',
    isNegativeDrop: true,
    shortName: 'Barra Menor',
    name: 'Barra Menor',
    subtitle: 'Reduz Efeito Negativo',
    icon: '►◄',
    image: './assets/shop/upgrades/upg_shrink.jpg',
    accent: '#c95bff',
    kind: 'passive',
    description:
      'Encolhe bastante a barra por 9s. Evoluir faz esse efeito ruim passar mais rápido e reduzir menos a largura da barra.',
    levels: [
      { level: 1, cost: 220, summary: 'Dura 8,2s e encolhe um pouco menos a barra' },
      { level: 2, cost: 480, summary: 'Dura 7,4s e reduz menos a largura' },
      { level: 3, cost: 920, summary: 'Dura 6,6s com redução moderada' },
      { level: 4, cost: 1650, summary: 'Dura 5,8s com redução menor' },
      { level: 5, cost: 2800, summary: 'Dura só 5s e encolhe bem menos a barra' },
    ],
  },
  {
    id: 'upg_speedup',
    category: 'casual',
    dropType: 'speedup',
    isNegativeDrop: true,
    shortName: 'Bola Rápida',
    name: 'Bola Rápida',
    subtitle: 'Reduz Efeito Negativo',
    icon: '»',
    image: './assets/shop/upgrades/upg_speedup.jpg',
    accent: '#ff5252',
    kind: 'passive',
    description:
      'Acelera bastante a bola por 8,5s (+30%), dificultando o controle. Evoluir reduz o tempo e deixa a aceleração mais suave.',
    levels: [
      { level: 1, cost: 220, summary: 'Dura 7,8s com aceleração menor (+26%)' },
      { level: 2, cost: 480, summary: 'Dura 7,1s com aceleração menor (+22%)' },
      { level: 3, cost: 920, summary: 'Dura 6,4s com aceleração moderada (+18%)' },
      { level: 4, cost: 1650, summary: 'Dura 5,7s com aceleração leve (+15%)' },
      { level: 5, cost: 2800, summary: 'Dura só 5s com aceleração suave (+12%)' },
    ],
  },
  {
    id: 'upg_slow_paddle',
    category: 'casual',
    dropType: 'slow_paddle',
    isNegativeDrop: true,
    shortName: 'Barra Pesada',
    name: 'Barra Pesada',
    subtitle: 'Reduz Efeito Negativo',
    icon: '⚓',
    image: './assets/shop/upgrades/upg_slow_paddle.jpg',
    accent: '#b57cff',
    kind: 'passive',
    description:
      'Deixa a barra pesada e lenta por 8s. Evoluir reduz o tempo do efeito e faz a barra responder melhor ao seu toque.',
    levels: [
      { level: 1, cost: 220, summary: 'Dura 7,2s e a barra fica menos pesada' },
      { level: 2, cost: 480, summary: 'Dura 6,5s com resposta melhor' },
      { level: 3, cost: 920, summary: 'Dura 5,8s com peso moderado' },
      { level: 4, cost: 1650, summary: 'Dura 5,1s acompanhando bem o dedo' },
      { level: 5, cost: 2800, summary: 'Dura só 4,5s com resposta quase normal' },
    ],
  },
  {
    id: 'upg_mini_ball',
    category: 'casual',
    dropType: 'mini_ball',
    isNegativeDrop: true,
    shortName: 'Bola Pequena',
    name: 'Bola Pequena',
    subtitle: 'Reduz Efeito Negativo',
    icon: '◦',
    image: './assets/shop/upgrades/upg_mini_ball.jpg',
    accent: '#e066ff',
    kind: 'passive',
    description:
      'Diminui bastante o tamanho da bola por 9,5s, deixando difícil acompanhar. Evoluir faz voltar ao normal mais rápido e encolher menos.',
    levels: [
      { level: 1, cost: 220, summary: 'Dura 8,6s e encolhe um pouco menos' },
      { level: 2, cost: 480, summary: 'Dura 7,7s mais fácil de acompanhar' },
      { level: 3, cost: 920, summary: 'Dura 6,8s com redução moderada' },
      { level: 4, cost: 1650, summary: 'Dura 5,9s com redução pequena' },
      { level: 5, cost: 2800, summary: 'Dura só 5s quase no tamanho normal' },
    ],
  },
];

// Keep DIVINE_POWERS exporting DROP_UPGRADES first for Shop & backward compatibility
export const DIVINE_POWERS: DivinePowerDef[] = [...DROP_UPGRADES];

export const BLESSING_TEASERS: ShopTeaserCard[] = [];

export function getPowerDef(id: PowerId): DivinePowerDef {
  return DIVINE_POWERS.find((p) => p.id === id) ?? DIVINE_POWERS[0];
}

export function getPowerLevel(save: SaveData, id: PowerId): number {
  return Math.max(0, Math.min(5, save.powerLevels[id] ?? 0));
}

export function isPowerUnlocked(
  _save: SaveData,
  def: DivinePowerDef,
  bossDefeated: boolean
): boolean {
  if (!def.unlockBossWorldId) return true;
  return bossDefeated;
}

// =========================================================
// TIGHTENED DROP-SPECIFIC UPGRADE SCALING (Lv. 0 .. 5)
// Designed so Lv.0 is tense arcade skill & Lv.5 never trivializes stages!
// =========================================================

export function getMultiballUpgradeParams(level: number) {
  const idx = Math.max(0, Math.min(5, level));
  const weightBonus = [0, 1, 2, 3, 4, 6][idx];
  const bonusFirstHitDamage = 1;
  return { weightBonus, bonusFirstHitDamage };
}

export function getExpandUpgradeParams(level: number) {
  const idx = Math.max(0, Math.min(5, level));
  const duration = [6.0, 7.0, 8.0, 9.5, 11.0, 12.5][idx];
  const extraWidth = [20, 24, 28, 32, 36, 42][idx];
  return { duration, extraWidth };
}

export const LASER_BALANCE_CONFIG = {
  baseDurationSec: 4.0,
  bossEncounterMultiplier: 0.6,
  minDurationSec: 1.8,
  maxDurationSec: 6.4,
  bonusPercentByLevel: [0, 10, 20, 32, 45, 60] as readonly number[],
  fireIntervalByLevel: [0.72, 0.65, 0.58, 0.52, 0.46, 0.4] as readonly number[],
} as const;

export function getLaserUpgradeParams(
  level: number,
  encounterKind: 'phase' | 'sub_boss' | 'final_boss' = 'phase'
) {
  const idx = Math.max(0, Math.min(5, Math.round(level)));
  const bonusPercent = LASER_BALANCE_CONFIG.bonusPercentByLevel[idx];
  const isBossContext = encounterKind === 'sub_boss' || encounterKind === 'final_boss';
  const contextMultiplier = isBossContext ? LASER_BALANCE_CONFIG.bossEncounterMultiplier : 1.0;
  const contextBaseDuration = LASER_BALANCE_CONFIG.baseDurationSec * contextMultiplier;
  const rawDuration = contextBaseDuration * (1 + bonusPercent / 100);
  const duration = Number(
    Math.max(
      LASER_BALANCE_CONFIG.minDurationSec,
      Math.min(LASER_BALANCE_CONFIG.maxDurationSec, rawDuration)
    ).toFixed(2)
  );
  const fireInterval = LASER_BALANCE_CONFIG.fireIntervalByLevel[idx];
  return {
    duration,
    fireInterval,
    bonusPercent,
    contextMultiplier,
    baseDuration: LASER_BALANCE_CONFIG.baseDurationSec,
  };
}

export function getFireballUpgradeParams(level: number) {
  const idx = Math.max(0, Math.min(5, level));
  const duration = [4.5, 5.2, 6.0, 6.8, 7.6, 8.5][idx];
  const heavyDamage = [2, 2, 2, 2, 3, 3][idx];
  return { duration, heavyDamage };
}

export function getShieldUpgradeParams(level: number) {
  const idx = Math.max(0, Math.min(5, level));
  const duration = [5.0, 6.0, 7.0, 8.5, 10.0, 11.5][idx];
  return { duration };
}

export function getExtraLifeUpgradeParams(level: number) {
  const idx = Math.max(0, Math.min(5, level));
  const weightBonus = [0, 0.6, 1.2, 1.8, 2.5, 3.5][idx];
  const fullLivesLootBonus = [10, 15, 20, 30, 40, 55][idx];
  return { weightBonus, fullLivesLootBonus };
}

export function getShrinkUpgradeParams(level: number) {
  const idx = Math.max(0, Math.min(5, level));
  const duration = [9.0, 8.2, 7.4, 6.6, 5.8, 5.0][idx];
  const widthPenalty = [28, 25, 22, 19, 16, 13][idx];
  return { duration, widthPenalty };
}

export function getSpeedupUpgradeParams(level: number) {
  const idx = Math.max(0, Math.min(5, level));
  const duration = [8.5, 7.8, 7.1, 6.4, 5.7, 5.0][idx];
  const speedMultiplier = [1.3, 1.26, 1.22, 1.18, 1.15, 1.12][idx];
  return { duration, speedMultiplier };
}

export function getSlowPaddleUpgradeParams(level: number) {
  const idx = Math.max(0, Math.min(5, level));
  const duration = [8.0, 7.2, 6.5, 5.8, 5.1, 4.5][idx];
  /** Smooth lerp speed factor (higher = less sluggish) */
  const followFactor = [0.38, 0.46, 0.54, 0.62, 0.7, 0.78][idx];
  return { duration, followFactor };
}

export function getMiniBallUpgradeParams(level: number) {
  const idx = Math.max(0, Math.min(5, level));
  const duration = [9.5, 8.6, 7.7, 6.8, 5.9, 5.0][idx];
  /** Scale factor applied to base ball radius (closer to 1.0 = less tiny) */
  const radiusScale = [0.66, 0.71, 0.76, 0.8, 0.84, 0.88][idx];
  return { duration, radiusScale };
}

// =========================================================
// LEGACY HELPERS (Kept safe for backward compatibility)
// =========================================================
export function getThunderBlessingParams(level: number) {
  const table = [
    { chargeMax: 999, targets: 0, damage: 0 },
    { chargeMax: 20, targets: 5, damage: 1 },
    { chargeMax: 17, targets: 7, damage: 1 },
    { chargeMax: 15, targets: 9, damage: 1 },
    { chargeMax: 13, targets: 12, damage: 2 },
    { chargeMax: 10, targets: 15, damage: 2 },
  ];
  return table[Math.max(0, Math.min(5, level))];
}

export function getStormOrbParams(level: number) {
  const table = [
    { chance: 0, cooldown: 99, bolts: 0, speed: 340, damage: 1 },
    { chance: 0.25, cooldown: 6.5, bolts: 1, speed: 350, damage: 1 },
    { chance: 0.34, cooldown: 5.5, bolts: 1, speed: 375, damage: 1 },
    { chance: 0.44, cooldown: 4.5, bolts: 2, speed: 390, damage: 1 },
    { chance: 0.55, cooldown: 3.8, bolts: 2, speed: 405, damage: 2 },
    { chance: 0.68, cooldown: 3.0, bolts: 3, speed: 425, damage: 2 },
  ];
  return table[Math.max(0, Math.min(5, level))];
}

export function getAegisTemperParams(level: number) {
  const widths = [0, 5, 10, 15, 20, 26];
  return { extraWidth: widths[Math.max(0, Math.min(5, level))] };
}

export function getSteelOrbParams(level: number) {
  const critChances = [0, 0.1, 0.16, 0.22, 0.28, 0.35];
  return { critChance: critChances[Math.max(0, Math.min(5, level))] };
}

export function getStormWardParams(level: number) {
  const scales = [1.0, 0.88, 0.78, 0.68, 0.58, 0.48];
  return { stunScale: scales[Math.max(0, Math.min(5, level))] };
}

export function getMidasMagnetParams(level: number) {
  const bonus = [0, 22, 44, 68, 95, 125];
  return { magnetBonus: bonus[Math.max(0, Math.min(5, level))] };
}

export function getMidasCrystalsParams(level: number) {
  const bonus = [0, 0.02, 0.04, 0.06, 0.09, 0.12];
  return { crystalBonus: bonus[Math.max(0, Math.min(5, level))] };
}

export function getRelicDurationParams(level: number) {
  const extraSeconds = [0, 1.0, 2.0, 3.0, 4.0, 5.5];
  return { extraSeconds: extraSeconds[Math.max(0, Math.min(5, level))] };
}

export function getStartShieldParams(level: number) {
  const seconds = [0, 4, 6, 8, 10, 13];
  return { duration: seconds[Math.max(0, Math.min(5, level))] };
}
