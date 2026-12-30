import type { BrickKind } from './types';

export type BrickVisualVariant =
  | 'stone_ochre'
  | 'stone_slate'
  | 'stone_marble'
  | 'stone_crimson'
  | 'stone_basalt'
  | 'bronze_carved'
  | 'granite_heavy'
  | 'obsidian_iron'
  | 'explosive_amber'
  | 'relic_gold';

export function resolveBrickVariant(
  kind: BrickKind,
  color: string,
  maxHp: number
): BrickVisualVariant {
  if (kind === 'obsidian') return 'obsidian_iron';
  if (kind === 'explosive') return 'explosive_amber';
  if (kind === 'relic') return 'relic_gold';
  if (kind === 'mirror') return 'stone_slate';
  if (kind === 'bronze') return maxHp >= 3 ? 'granite_heavy' : 'bronze_carved';

  if (color === '#e8b948') return 'stone_ochre';
  if (color === '#3ea6e8') return 'stone_slate';
  if (color === '#cfd9eb') return 'stone_marble';
  if (color === '#d94b62') return 'stone_crimson';
  return 'stone_basalt';
}
