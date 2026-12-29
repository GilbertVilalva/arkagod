import type {
  DestinyProximityState,
  DestinyProximityTier,
  GodThemeId,
  StageEncounterKind,
} from './types';

const TOTAL_PROXIMITY_RUNES = 8;

/**
 * Pure model for **`DestinyProximityIndicator`**:
 * Computes a progressive visual-only Mesopotamian resonance/reorganization indicator
 * across the 100 phases leading up to the final boss (`mes_boss_final`).
 *
 * - Strictly visual tension & anticipation (NEVER modifies superpower RNG or brick physics!).
 * - Strictly preserves final boss secrecy (zero name leaks!).
 * - Scales smoothly from `0.0` (early Block 1) to `1.0` (Stage 100 right before the climax).
 */
export function computeDestinyProximityState(
  worldId: GodThemeId,
  encounterKind: StageEncounterKind,
  levelNumber: number,
  totalStagesBeforeBoss = 104
): DestinyProximityState {
  if ((worldId !== 'mesopotamia' && worldId !== 'aethel') || encounterKind !== 'phase') {
    return {
      visible: false,
      progress: 0,
      tier: 'dormant',
      activeRunes: 0,
      totalRunes: TOTAL_PROXIMITY_RUNES,
      pulseSpeed: 1.0,
      glowAlpha: 0,
      microTremorPx: 0,
      label: '',
    };
  }

  const safeDenom = Math.max(1, totalStagesBeforeBoss);
  const clampedProgress = Math.max(0.02, Math.min(1, levelNumber / safeDenom));
  // Smooth slight ease-in curve so early stages stay calm while Blocks 4–5 build unmistakable tension
  const intensity = Math.pow(clampedProgress, 0.92);

  const isAethel = worldId === 'aethel';
  let tier: DestinyProximityTier = 'dormant';
  let label = isAethel ? 'ECOS DE AETHEL' : 'ECOS DO ZIGURATE';
  if (intensity >= 0.82) {
    tier = 'imminent';
    label = isAethel ? 'ECLIPSE IMINENTE' : 'DECRETO IMINENTE';
  } else if (intensity >= 0.6) {
    tier = 'converging';
    label = isAethel ? 'ÓRBITAS EM ALINHAMENTO' : 'SELOS EM CONVERGÊNCIA';
  } else if (intensity >= 0.35) {
    tier = 'stirring';
    label = isAethel ? 'RESSONÂNCIA ASTRAL' : 'RESSONÂNCIA CUNEIFORME';
  } else if (intensity >= 0.14) {
    tier = 'whisper';
    label = isAethel ? 'DERIVA DOS PÊNDULOS' : 'DERIVA DAS TÁBUAS';
  }

  const activeRunes = Math.max(
    1,
    Math.min(TOTAL_PROXIMITY_RUNES, Math.ceil(intensity * TOTAL_PROXIMITY_RUNES))
  );
  const pulseSpeed = Number((1.15 + intensity * 3.15).toFixed(3));
  const glowAlpha = Number((0.16 + intensity * 0.72).toFixed(3));
  const microTremorPx = Number((intensity < 0.2 ? 0 : (intensity - 0.2) * 1.9).toFixed(3));

  return {
    visible: true,
    progress: Number(clampedProgress.toFixed(4)),
    tier,
    activeRunes,
    totalRunes: TOTAL_PROXIMITY_RUNES,
    pulseSpeed,
    glowAlpha,
    microTremorPx,
    label,
  };
}
