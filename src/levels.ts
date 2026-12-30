import type { Brick, BrickKind, LevelDef, PowerUpType } from './types';

export const GRID_COLS = 12;

interface BrickStyle {
  kind: BrickKind;
  hp: number;
  color: string;
  accent: string;
  points: number;
  dropGuaranteed?: PowerUpType;
}

const CHAR_MAP: Record<string, BrickStyle> = {
  G: { kind: 'marble', hp: 1, color: '#e8b948', accent: '#fff2b8', points: 120 },
  A: { kind: 'marble', hp: 1, color: '#3ea6e8', accent: '#c4f0ff', points: 110 },
  W: { kind: 'marble', hp: 1, color: '#cfd9eb', accent: '#ffffff', points: 110 },
  C: { kind: 'marble', hp: 1, color: '#d94b62', accent: '#ffb8c4', points: 130 },
  V: { kind: 'marble', hp: 1, color: '#8f5de6', accent: '#dec4ff', points: 130 },
  B: { kind: 'bronze', hp: 2, color: '#c47c3e', accent: '#ffd39e', points: 220 },
  H: { kind: 'bronze', hp: 3, color: '#738299', accent: '#d8e3f2', points: 320 },
  D: { kind: 'bronze', hp: 4, color: '#4c5f8a', accent: '#9bc4ff', points: 440 },
  K: { kind: 'bronze', hp: 5, color: '#9c3e5a', accent: '#ffd6a5', points: 580 },
  O: { kind: 'obsidian', hp: 999, color: '#090a0e', accent: '#3a4050', points: 0 },
  X: { kind: 'explosive', hp: 1, color: '#ff6430', accent: '#ffe182', points: 250 },
  R: { kind: 'relic', hp: 2, color: '#f5c749', accent: '#ffffff', points: 300 },
  M: { kind: 'mirror', hp: 1, color: '#00d4ff', accent: '#ffffff', points: 260 },
};

export function isValidBrickChar(ch: string): boolean {
  return Object.prototype.hasOwnProperty.call(CHAR_MAP, ch);
}

export function buildLevelBricks(
  level: LevelDef,
  worldWidth: number,
  topOffset: number,
  maxRows?: number
): Brick[] {
  const marginX = 9;
  const gap = 2; // Crisp interlocking mortar seam so 3D stone bevels shine cleanly
  const usableWidth = worldWidth - marginX * 2;
  const brickWidth = (usableWidth - gap * (GRID_COLS - 1)) / GRID_COLS;
  const brickHeight = 22;

  const bricks: Brick[] = [];
  let nextId = 1;

  const rowsToBuild =
    typeof maxRows === 'number' ? level.layout.slice(0, Math.max(1, maxRows)) : level.layout;

  rowsToBuild.forEach((rowStr, rowIdx) => {
    const padded = rowStr.padEnd(GRID_COLS, '.').slice(0, GRID_COLS);
    for (let colIdx = 0; colIdx < GRID_COLS; colIdx++) {
      const ch = padded[colIdx];
      const spec = CHAR_MAP[ch];
      if (!spec) continue;

      bricks.push({
        id: nextId++,
        col: colIdx,
        row: rowIdx,
        x: marginX + colIdx * (brickWidth + gap),
        y: topOffset + rowIdx * (brickHeight + gap),
        width: brickWidth,
        height: brickHeight,
        kind: spec.kind,
        hp: spec.hp,
        maxHp: spec.hp,
        color: spec.color,
        accent: spec.accent,
        points: spec.points,
        hitFlash: 0,
        dropGuaranteed: spec.dropGuaranteed,
      });
    }
  });

  return bricks;
}
