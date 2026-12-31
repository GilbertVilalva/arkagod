import type { Brick, BrickKind, LevelDef, PowerUpType } from './types';

export const GRID_COLS = 12;

export type GeometricArchetypeId =
  | 'l_corridor_core'
  | 'diagonal_ramp'
  | 'three_pillars'
  | 'organic_silhouette'
  | 'offset_zigzag';

export interface GeometricTemplateDef {
  id: string;
  name: string;
  archetype: GeometricArchetypeId;
  /** True when the template primarily challenges via corridors, asymmetry, or O-brick shielding */
  geometryDriven: boolean;
  /** 12-column non-rectangular layout */
  layout: string[];
}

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

/**
 * Curated 12-column non-rectangular geometric layout library covering all 5 structural archetypes:
 * 1. Corredor em L + Núcleo Flutuante (`l_corridor_core`)
 * 2. Escada / Rampa Diagonal (`diagonal_ramp`)
 * 3. Três Pilares com Fendas (`three_pillars`)
 * 4. Silhuetas Orgânicas / Simbólicas (`organic_silhouette`: coração, ampulheta, olho, tridente, asas, lua, arco, cálice)
 * 5. Fendas Deslocadas / Zigue-Zague (`offset_zigzag`)
 *
 * Every template guarantees >= 2-column open entry channels and zero obsidian soft-locks.
 */
export const GEOMETRIC_LAYOUT_LIBRARY: readonly GeometricTemplateDef[] = [
  // =========================================================
  // 1) CORREDOR EM L + NÚCLEO FLUTUANTE
  // =========================================================
  {
    id: 'geo_l_diamond',
    name: 'Cofre do Diamante',
    archetype: 'l_corridor_core',
    geometryDriven: true,
    layout: [
      'O.....G.....',
      'O....GWG....',
      'O...GWXWG...',
      'O..GWARAWG..',
      'O...GWWWG...',
      'O....GGG....',
      '.O.O.O.O....',
    ],
  },
  {
    id: 'geo_l_star_right',
    name: 'Santuário em L',
    archetype: 'l_corridor_core',
    geometryDriven: true,
    layout: [
      '....G......O',
      '...GWG.....O',
      '..GAAXG....O',
      '...GWG.....O',
      '..G.R.G....O',
      '....G......O',
      '....O.O.O.O.',
    ],
  },
  {
    id: 'geo_l_twin_vault',
    name: 'Câmara Isolada',
    archetype: 'l_corridor_core',
    geometryDriven: true,
    layout: [
      'O...AA.AA...',
      'O..AWWGWWA..',
      'O..AWX.XWA..',
      'O...AARAA...',
      'O....GGG....',
      'D.O.O.O.D...',
    ],
  },
  {
    id: 'geo_l_prism_right',
    name: 'Núcleo Flutuante',
    archetype: 'l_corridor_core',
    geometryDriven: true,
    layout: [
      '.....AA....O',
      '....AMMA...O',
      '...AMXXMA..O',
      '....ARRA...O',
      '.....AA....O',
      '...D.O.O.O.D',
    ],
  },

  // =========================================================
  // 2) ESCADA / RAMPA DIAGONAL
  // =========================================================
  {
    id: 'geo_ramp_ltr',
    name: 'Escada do Olimpo',
    archetype: 'diagonal_ramp',
    geometryDriven: true,
    layout: [
      'GGGG........',
      'GGWWAA......',
      'GWWAAXG.....',
      '.WWAAWGGG...',
      '..AAWGGWWA..',
      '...O.O.O.BB.',
    ],
  },
  {
    id: 'geo_ramp_rtl',
    name: 'Rampa Celeste',
    archetype: 'diagonal_ramp',
    geometryDriven: true,
    layout: [
      '........GGGG',
      '......AAWWGG',
      '.....GXAAWWG',
      '...GGGWAAWW.',
      '..AWWGGWAA..',
      '.BB.O.O.O...',
    ],
  },
  {
    id: 'geo_ramp_cascade',
    name: 'Degraus Suspensos',
    archetype: 'diagonal_ramp',
    geometryDriven: true,
    layout: [
      'AAA.........',
      '.AAWW.......',
      '..WWGG......',
      '...GGXAA....',
      '....AAWWGG..',
      '.....GGRGWW.',
      '..O.O..O.O..',
    ],
  },
  {
    id: 'geo_ramp_shelf',
    name: 'Terraço Inclinado',
    archetype: 'diagonal_ramp',
    geometryDriven: true,
    layout: [
      '.........AAA',
      '.......WWAA.',
      '......GGWW..',
      '....AAXGG...',
      '..GGWWAA....',
      '.WWGRGG.....',
      '..O.O..O.O..',
    ],
  },

  // =========================================================
  // 3) TRÊS PILARES COM FENDAS
  // =========================================================
  {
    id: 'geo_pillars_notched',
    name: 'Três Pilares',
    archetype: 'three_pillars',
    geometryDriven: true,
    layout: [
      'GG..AAAA..GG',
      'GW..AWWA..WG',
      'G...AXXA...G',
      'GW..AWWA..WG',
      'GG..AARA..GG',
      '.O...BB...O.',
    ],
  },
  {
    id: 'geo_pillars_spires',
    name: 'Torres da Fenda',
    archetype: 'three_pillars',
    geometryDriven: true,
    layout: [
      'AA...GG...AA',
      'AW..GWWG..WA',
      'AA..GXRG..AA',
      '.W..GWWG..W.',
      'AA..GGGG..AA',
      'O....OO....O',
    ],
  },
  {
    id: 'geo_pillars_alcoves',
    name: 'Colunas Assimétricas',
    archetype: 'three_pillars',
    geometryDriven: true,
    layout: [
      'GG..WWW...AA',
      'G...W.W..AAA',
      'GG..WXW..AA.',
      'GW..WWW...AA',
      'GG..W.W..ARA',
      '.O..O.O...O.',
    ],
  },
  {
    id: 'geo_pillars_monoliths',
    name: 'Monólitos Gêmeos',
    archetype: 'three_pillars',
    geometryDriven: true,
    layout: [
      '.GG..AA..GG.',
      'GWG..AA..GWG',
      'G.G.AXXA.G.G',
      'GWG..AA..GWG',
      '.GG..RR..GG.',
      '.O...OO...O.',
    ],
  },

  // =========================================================
  // 4) SILHUETAS ORGÂNICAS / SIMBÓLICAS (Respiro & Estética)
  // =========================================================
  {
    id: 'geo_org_heart',
    name: 'Coração Divino',
    archetype: 'organic_silhouette',
    geometryDriven: false,
    layout: [
      '..CC....CC..',
      '.CCCC..CCCC.',
      '.CCWCCCCWCC.',
      '..CCCRXCCC..',
      '...CCCCCC...',
      '....CCCC....',
      '.....CC.....',
    ],
  },
  {
    id: 'geo_org_hourglass',
    name: 'Ampulheta do Tempo',
    archetype: 'organic_silhouette',
    geometryDriven: false,
    layout: [
      '..GGGGGGGG..',
      '...GWWWWG...',
      '....GXXG....',
      '.....RR.....',
      '....GAAW....',
      '...GAAAAG...',
      '..GGGGGGGG..',
    ],
  },
  {
    id: 'geo_org_eye',
    name: 'Olho do Oráculo',
    archetype: 'organic_silhouette',
    geometryDriven: false,
    layout: [
      '....AAAA....',
      '..AAWWWWAA..',
      '.AWWAGGGWWA.',
      '.AWWGRXGWWA.',
      '..AAWWWWAA..',
      '....AAAA....',
    ],
  },
  {
    id: 'geo_org_trident',
    name: 'Tridente Sagrado',
    archetype: 'organic_silhouette',
    geometryDriven: true,
    layout: [
      '..A..GG..A..',
      '..A..GG..A..',
      '..A..GW..A..',
      '..AAAGXAAA..',
      '.....GG.....',
      '....GWWG....',
      '.....GG.....',
    ],
  },
  {
    id: 'geo_org_wings',
    name: 'Asas Abertas',
    archetype: 'organic_silhouette',
    geometryDriven: false,
    layout: [
      'GG........GG',
      'GWW......WWG',
      '.WAA....AAW.',
      '..AAR..RAA..',
      '.WAA....AAW.',
      '..GG....GG..',
    ],
  },
  {
    id: 'geo_org_crescent',
    name: 'Lua Crescente',
    archetype: 'organic_silhouette',
    geometryDriven: true,
    layout: [
      '....VVVV....',
      '..VVVWW.....',
      '.VVWAA......',
      '.VVWXR......',
      '.VVWAA......',
      '..VVVWW.....',
      '....VVVV....',
    ],
  },
  {
    id: 'geo_org_bow',
    name: 'Arco Celeste',
    archetype: 'organic_silhouette',
    geometryDriven: false,
    layout: [
      '....GGGG....',
      '..GG....GG..',
      '.G..AAAA..G.',
      'G...AWWA...G',
      '.G..AXXA..G.',
      '..GG....GG..',
    ],
  },
  {
    id: 'geo_org_chalice',
    name: 'Cálice dos Deuses',
    archetype: 'organic_silhouette',
    geometryDriven: false,
    layout: [
      '..GGGGGGGG..',
      '..GWWWWWWG..',
      '...GWRXWG...',
      '....GGGG....',
      '.....GG.....',
      '....GWWG....',
      '...GGGGGG...',
    ],
  },

  // =========================================================
  // 5) FENDAS DESLOCADAS (ZIGUE-ZAGUE EM DOIS ESTÁGIOS)
  // =========================================================
  {
    id: 'geo_zigzag_sluice',
    name: 'Fendas Deslocadas',
    archetype: 'offset_zigzag',
    geometryDriven: true,
    layout: [
      'GGGGGGGG..GG',
      'WW..WWWWWWWW',
      'AAAAAAAA..AA',
      'O.O..BBR.O.O',
      'GG..GGGGGGGG',
    ],
  },
  {
    id: 'geo_zigzag_switchback',
    name: 'Labirinto em Zigue',
    archetype: 'offset_zigzag',
    geometryDriven: true,
    layout: [
      '..GGGGGGGGGG',
      'AAAAXXAAAA..',
      '..WWWWWWWWWW',
      'O.O.B..B.O.O',
      'GGGGGGGG..GG',
    ],
  },
  {
    id: 'geo_zigzag_chimney',
    name: 'Chaminé de Ângulo',
    archetype: 'offset_zigzag',
    geometryDriven: true,
    layout: [
      'GGGGG..GGGGG',
      'O.O..AA..O.O',
      'WWWWWWWW..WW',
      'AA..AAAAAAAA',
      '....BXXB....',
      'O.O......O.O',
    ],
  },
  {
    id: 'geo_zigzag_decks',
    name: 'Comportas Alternadas',
    archetype: 'offset_zigzag',
    geometryDriven: true,
    layout: [
      'AA..AAAA..AA',
      'WWWWWWWW..WW',
      '..GGGGGGGGGG',
      'O..BBBBBB..O',
      'AAA..XX..AAA',
    ],
  },
];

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
