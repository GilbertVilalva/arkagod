export interface BossHpSquareModel {
  remainingHits: number;
  maxHits: number;
  compact: boolean;
}

/**
 * Computes exact-square boss HUD state (`1 quadrado = 1 hit restante`).
 */
export function computeBossHpSquareModel(currentHp: number, maxHp: number): BossHpSquareModel {
  const safeMax = Math.max(1, Math.round(maxHp));
  const remainingHits = Math.max(0, Math.min(safeMax, Math.ceil(currentHp)));
  return {
    remainingHits,
    maxHits: safeMax,
    compact: safeMax > 22,
  };
}

/**
 * Generates exact HTML markup containing strictly `currentHp` square tiles inside the top boss bar.
 * Every single square equals 1 valid hit remaining to defeat the sub-boss or final boss!
 */
export function buildBossHpSquaresMarkup(currentHp: number, maxHp: number): string {
  const { remainingHits, maxHits } = computeBossHpSquareModel(currentHp, maxHp);
  if (remainingHits <= 0) return '';

  const parts: string[] = [];
  for (let i = 0; i < remainingHits; i++) {
    const ratio = maxHits > 1 ? i / (maxHits - 1) : 1;
    const isLeading = i === remainingHits - 1;
    const tier = ratio < 0.34 ? 't1' : ratio < 0.68 ? 't2' : 't3';
    parts.push(
      `<span class="boss-hp-square ${tier}${isLeading ? ' leading' : ''}" data-hit-index="${i + 1}"></span>`
    );
  }
  return parts.join('');
}
