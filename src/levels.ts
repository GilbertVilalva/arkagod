import type { Brick, BrickKind, LevelDef, PowerUpType } from './types';

export const GRID_COLS = 12;

export const ALL_GEOMETRIC_ARCHETYPES = [
  'l_corridor_core',
  'diagonal_ramp',
  'three_pillars',
  'organic_silhouette',
  'offset_zigzag',
  'vault_core',
  'hourglass_funnel',
  'chamber_maze',
  'honeycomb_lattice',
  'arch_bridge',
  'deflector_lanes',
  'orbital_islands',
  'broken_curtain',
] as const;

export type GeometricArchetypeId = (typeof ALL_GEOMETRIC_ARCHETYPES)[number];

export interface GeometricTemplateDef {
  id: string;
  name: string;
  archetype: GeometricArchetypeId;
  /** True when the template primarily challenges via corridors, asymmetry, or O-brick shielding */
  geometryDriven: boolean;
  /** Preferred pacing tags (wide multi-archetype compatibility avoids pool funneling!) */
  compatiblePacing: ReadonlyArray<'swarm' | 'funnel' | 'fortress' | 'breather'>;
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
 * Curated 56-template 12-column brick-breaker catalog spanning ALL 13 classic archetypes:
 * 1-5: L-Corridor Core, Diagonal Ramp, Three Pillars, Organic Silhouette (8 symbols), Offset Zigzag
 * 6-13: Vault Core, Hourglass Funnel, Chamber Maze, Honeycomb Lattice, Arch Bridge,
 *       Deflector Lanes, Orbital Islands, Broken Curtain (Arkanoid / DX-Ball / BreakQuest / Ricochet / Shatter).
 */
export const GEOMETRIC_LAYOUT_LIBRARY: readonly GeometricTemplateDef[] = [
  // =========================================================
  // 1) l_corridor_core — Corredor em L + Núcleo Flutuante
  // =========================================================
  {
    id: 'geo_l_diamond',
    name: 'Cofre do Diamante',
    archetype: 'l_corridor_core',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'fortress'],
    layout: [
      'B.....G.....',
      'O....GWG....',
      'O...GWXWG...',
      'O..GWARAWG..',
      'O...GWWWG...',
      'O....GGG....',
      '.O.O.O.B....',
    ],
  },
  {
    id: 'geo_l_star_right',
    name: 'Santuário em L',
    archetype: 'l_corridor_core',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'fortress'],
    layout: [
      '....G......B',
      '...GWG.....O',
      '..GAAXG....O',
      '...GWG.....O',
      '..G.R.G....O',
      '....G......O',
      '....B.O.O.O.',
    ],
  },
  {
    id: 'geo_l_twin_vault',
    name: 'Câmara Isolada',
    archetype: 'l_corridor_core',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'fortress'],
    layout: [
      'O...AA.AA...',
      'O..AWWGWWA..',
      'O..AWX.XWA..',
      'O...AARAA...',
      'O....GGG....',
      'B.O.O.O.B...',
    ],
  },
  {
    id: 'geo_l_prism_right',
    name: 'Núcleo Flutuante',
    archetype: 'l_corridor_core',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'fortress'],
    layout: [
      '.....AA....O',
      '....AMMA...O',
      '...AMXXMA..O',
      '....ARRA...O',
      '.....AA....O',
      '...B.O.O.O.B',
    ],
  },

  // =========================================================
  // 2) diagonal_ramp — Escada / Rampa Diagonal
  // =========================================================
  {
    id: 'geo_ramp_ltr',
    name: 'Escada do Olimpo',
    archetype: 'diagonal_ramp',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'swarm', 'fortress'],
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
    compatiblePacing: ['funnel', 'swarm', 'fortress'],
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
    compatiblePacing: ['funnel', 'swarm'],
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
    id: 'geo_ramp_wedge',
    name: 'Cunha Inclinada',
    archetype: 'diagonal_ramp',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'fortress'],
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
  // 3) three_pillars — Três Pilares com Fendas
  // =========================================================
  {
    id: 'geo_pillars_notched',
    name: 'Três Pilares',
    archetype: 'three_pillars',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'fortress', 'swarm'],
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
    compatiblePacing: ['funnel', 'fortress'],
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
    compatiblePacing: ['funnel', 'fortress', 'swarm'],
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
    compatiblePacing: ['funnel', 'fortress', 'swarm'],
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
  // 4) organic_silhouette — Silhuetas Orgânicas / Simbólicas (8 símbolos)
  // =========================================================
  {
    id: 'geo_org_heart',
    name: 'Coração Divino',
    archetype: 'organic_silhouette',
    geometryDriven: false,
    compatiblePacing: ['breather'],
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
    compatiblePacing: ['breather'],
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
    compatiblePacing: ['breather'],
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
    compatiblePacing: ['breather'],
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
    compatiblePacing: ['breather'],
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
    compatiblePacing: ['breather'],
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
    compatiblePacing: ['breather'],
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
    compatiblePacing: ['breather'],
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
  // 5) offset_zigzag — Fendas Deslocadas / Zigue-Zague
  // =========================================================
  {
    id: 'geo_zigzag_sluice',
    name: 'Fendas Deslocadas',
    archetype: 'offset_zigzag',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'fortress', 'swarm'],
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
    compatiblePacing: ['funnel', 'fortress', 'swarm'],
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
    compatiblePacing: ['funnel', 'fortress'],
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
    compatiblePacing: ['funnel', 'swarm'],
    layout: [
      'AA..AAAA..AA',
      'WWWWWWWW..WW',
      '..GGGGGGGGGG',
      'O..BBBBBB..O',
      'AAA..XX..AAA',
    ],
  },

  // =========================================================
  // 6) vault_core — Cofre / Fortaleza Interna (Arkanoid / DX-Ball)
  // =========================================================
  {
    id: 'geo_vault_citadel',
    name: 'Cofre da Cidadela',
    archetype: 'vault_core',
    geometryDriven: true,
    compatiblePacing: ['fortress', 'funnel'],
    layout: [
      '..BBBBBBBB..',
      '.BO......OB.',
      '.B..GXXG..B.',
      '.B..GRRG..B.',
      '.BO......OB.',
      '..BB....BB..',
    ],
  },
  {
    id: 'geo_vault_sidegate',
    name: 'Bastião Lateral',
    archetype: 'vault_core',
    geometryDriven: true,
    compatiblePacing: ['fortress', 'funnel'],
    layout: [
      '.O.BBBBBB...',
      '.B.GWWWWG.B.',
      '.B.GWXXWG.B.',
      '.B.GGRRGG.B.',
      '...BBBBBB.O.',
      '..OO....OO..',
    ],
  },
  {
    id: 'geo_vault_reliquary',
    name: 'Relicário Selado',
    archetype: 'vault_core',
    geometryDriven: true,
    compatiblePacing: ['fortress', 'funnel'],
    layout: [
      '...BBBBBB...',
      '..BA....AB..',
      '.BO.RXXR.OB.',
      '..BA.GG.AB..',
      '...BO..OB...',
      '....BBBB....',
    ],
  },
  {
    id: 'geo_vault_twin_core',
    name: 'Cofres Gêmeos',
    archetype: 'vault_core',
    geometryDriven: true,
    compatiblePacing: ['fortress', 'funnel'],
    layout: [
      'BBBB....BBBB',
      'B.RB....BR.B',
      'BX.B.GG.B.XB',
      'BO.B.WW.B.OB',
      '....O..O....',
    ],
  },

  // =========================================================
  // 7) hourglass_funnel — Funil / Gargalo (BreakQuest / Ricochet)
  // =========================================================
  {
    id: 'geo_funnel_neck',
    name: 'Gargalo de Obsidiana',
    archetype: 'hourglass_funnel',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'fortress'],
    layout: [
      'GGGGGGGGGGGG',
      '.O.AAAAAA.O.',
      '..O.WWWW.O..',
      '...O.XX.O...',
      '..GG.RR.GG..',
      '.GGG....GGG.',
    ],
  },
  {
    id: 'geo_funnel_choke',
    name: 'Estreito das Sombras',
    archetype: 'hourglass_funnel',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'fortress'],
    layout: [
      '.AAAAAAAAAA.',
      '..GGWWWWGG..',
      'O..G.XX.G..O',
      '.O..GRRG..O.',
      '..O..AA..O..',
      '.GGG....GGG.',
    ],
  },
  {
    id: 'geo_funnel_twin_throat',
    name: 'Funil Duplo',
    archetype: 'hourglass_funnel',
    geometryDriven: true,
    compatiblePacing: ['funnel'],
    layout: [
      'GGGG....GGGG',
      '.O.AA..AA.O.',
      '..O.WXXW.O..',
      '...O.RR.O...',
      '..AA....AA..',
    ],
  },
  {
    id: 'geo_funnel_vortex',
    name: 'Vórtice Convergente',
    archetype: 'hourglass_funnel',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'fortress'],
    layout: [
      'GG.AAAAAA.GG',
      '.O..WWWW..O.',
      '..O.GRRG.O..',
      '...B.XX.B...',
      '..O.AAAA.O..',
      '.GG......GG.',
    ],
  },

  // =========================================================
  // 8) chamber_maze — Câmara / Labirinto (Salas de Ricochete)
  // =========================================================
  {
    id: 'geo_maze_tricameral',
    name: 'Câmaras Conectadas',
    archetype: 'chamber_maze',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'fortress'],
    layout: [
      'AAA..GG..AAA',
      'A.O.GXXG.O.A',
      'AAA.GWWG.AAA',
      '..O..RR..O..',
      'GG..O..O..GG',
      'GW........WG',
    ],
  },
  {
    id: 'geo_maze_pinball',
    name: 'Labirinto de Ricochete',
    archetype: 'chamber_maze',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'fortress'],
    layout: [
      'GG.O.AA.O.GG',
      'GW...XX...WG',
      'GG.O.RR.O.GG',
      '...WW..WW...',
      'O..AA..AA..O',
      '..GG....GG..',
    ],
  },
  {
    id: 'geo_maze_cloister',
    name: 'Claustro Partido',
    archetype: 'chamber_maze',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'fortress'],
    layout: [
      '.GGGG..GGGG.',
      '.G.O....O.G.',
      '.G..AXXA..G.',
      '.O..ARRA..O.',
      '..WW....WW..',
      '...O....O...',
    ],
  },
  {
    id: 'geo_maze_sunken_halls',
    name: 'Salões Submersos',
    archetype: 'chamber_maze',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'fortress'],
    layout: [
      'AA.O....O.AA',
      'AW.O.GG.O.WA',
      'AA...XX...AA',
      '..O.GRRG.O..',
      'WW........WW',
      'W..AA..AA..W',
    ],
  },

  // =========================================================
  // 9) honeycomb_lattice — Mosaico Vazado / Colmeia (DX-Ball / Shatter)
  // =========================================================
  {
    id: 'geo_honeycomb_classic',
    name: 'Colmeia Dourada',
    archetype: 'honeycomb_lattice',
    geometryDriven: false,
    compatiblePacing: ['swarm', 'breather'],
    layout: [
      '.G.G.G.G.G..',
      'A.A.A.A.A.A.',
      '.W.W.XX.W.W.',
      'G.G.G.G.G.G.',
      '.A.A.RR.A.A.',
      'W.W.W.W.W.W.',
    ],
  },
  {
    id: 'geo_honeycomb_diamonds',
    name: 'Mosaico de Losangos',
    archetype: 'honeycomb_lattice',
    geometryDriven: false,
    compatiblePacing: ['swarm', 'breather'],
    layout: [
      '..G..AA..G..',
      '.GWG.AA.GWG.',
      'G.X.GWWG.X.G',
      '.GWG.RR.GWG.',
      '..G..AA..G..',
      '.A.A....A.A.',
    ],
  },
  {
    id: 'geo_honeycomb_checker',
    name: 'Xadrez Celeste',
    archetype: 'honeycomb_lattice',
    geometryDriven: false,
    compatiblePacing: ['swarm', 'fortress'],
    layout: [
      'G.A.G.A.G.A.',
      '.W.W.XX.W.W.',
      'A.G.A.G.A.G.',
      '.W.R.W.R.W..',
      'G.A.G.A.G.A.',
      '.A.W.A.W.A..',
    ],
  },
  {
    id: 'geo_honeycomb_hexgrid',
    name: 'Rede Estelar',
    archetype: 'honeycomb_lattice',
    geometryDriven: false,
    compatiblePacing: ['swarm', 'breather'],
    layout: [
      '.AA..AA..AA.',
      'G..GG..GG..G',
      '.WW..XX..WW.',
      'A..AA..AA..A',
      '.GG..RR..GG.',
      'W..WW..WW..W',
    ],
  },

  // =========================================================
  // 10) arch_bridge — Arco / Ponte Suspensa (Templos & Portões)
  // =========================================================
  {
    id: 'geo_arch_aqueduct',
    name: 'Aqueduto Antigo',
    archetype: 'arch_bridge',
    geometryDriven: true,
    compatiblePacing: ['fortress', 'swarm', 'funnel'],
    layout: [
      'GGGGGGGGGGGG',
      'GWWAAXXAAWWG',
      'GG.AA..AA.GG',
      'GG........GG',
      'GO........OG',
      'BB........BB',
    ],
  },
  {
    id: 'geo_arch_viaduct',
    name: 'Ponte de Três Vãos',
    archetype: 'arch_bridge',
    geometryDriven: true,
    compatiblePacing: ['fortress', 'funnel'],
    layout: [
      '.AAAAAAAAAA.',
      'AGGWWXXWWGGA',
      'AG..G..G..GA',
      'AG..O..O..GA',
      'AO........OA',
    ],
  },
  {
    id: 'geo_arch_triumph',
    name: 'Arco do Triunfo',
    archetype: 'arch_bridge',
    geometryDriven: true,
    compatiblePacing: ['fortress', 'breather'],
    layout: [
      '..GGGGGGGG..',
      '.GWWWRRWWWG.',
      'GGA......AGG',
      'GGA..XX..AGG',
      'GGO......OGG',
      'GG........GG',
    ],
  },
  {
    id: 'geo_arch_observatory',
    name: 'Cúpula Suspensa',
    archetype: 'arch_bridge',
    geometryDriven: true,
    compatiblePacing: ['fortress', 'funnel'],
    layout: [
      '...AAAAAA...',
      '.AAWWXXWWAA.',
      'AGW......WGA',
      'AG........GA',
      'OO..B..B..OO',
    ],
  },

  // =========================================================
  // 11) deflector_lanes — Faixas Defletoras / Pista (Ricochet / Shatter)
  // =========================================================
  {
    id: 'geo_lanes_wing_funnel',
    name: 'Pistas Convergentes',
    archetype: 'deflector_lanes',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'swarm'],
    layout: [
      'O..GGGGGG..O',
      '.O.GWWWWG.O.',
      '..O.AXXA.O..',
      '.AA..RR..AA.',
      'AAA......AAA',
    ],
  },
  {
    id: 'geo_lanes_outward',
    name: 'Defletores Laterais',
    archetype: 'deflector_lanes',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'fortress'],
    layout: [
      'GGG..OO..GGG',
      'GWG.O..O.GWG',
      'GXG......GXG',
      'GWG..RR..GWG',
      'AAA.O..O.AAA',
    ],
  },
  {
    id: 'geo_lanes_slalom',
    name: 'Corredor Slalom',
    archetype: 'deflector_lanes',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'swarm'],
    layout: [
      'O.O..GGGGGG.',
      '....GWWWWWWG',
      '.AAAAAA..O.O',
      'GWWXXWWG....',
      'O.O..AARRAA.',
    ],
  },
  {
    id: 'geo_lanes_chevrons',
    name: 'Setas de Desvio',
    archetype: 'deflector_lanes',
    geometryDriven: true,
    compatiblePacing: ['funnel', 'fortress'],
    layout: [
      'GG........GG',
      '.GG..OO..GG.',
      '..GG.XX.GG..',
      '...AARRA....',
      '..O..AA..O..',
      '.GG......GG.',
    ],
  },

  // =========================================================
  // 12) orbital_islands — Ilhas Satélites (3–5 agrupamentos isolados)
  // =========================================================
  {
    id: 'geo_islands_triad',
    name: 'Tríade Flutuante',
    archetype: 'orbital_islands',
    geometryDriven: false,
    compatiblePacing: ['breather', 'swarm'],
    layout: [
      '.GGG....GGG.',
      '.GWG....GWG.',
      '....AAAA....',
      '....AXXA....',
      '.GG......GG.',
      '.GR......RG.',
    ],
  },
  {
    id: 'geo_islands_quincunx',
    name: 'Arquipélago Astral',
    archetype: 'orbital_islands',
    geometryDriven: false,
    compatiblePacing: ['breather', 'swarm', 'fortress'],
    layout: [
      'AAA......AAA',
      'AWA..GG..AWA',
      '....GXXG....',
      '....GRRG....',
      'WW........WW',
      'WGG......GGW',
    ],
  },
  {
    id: 'geo_islands_satellites',
    name: 'Luas em Órbita',
    archetype: 'orbital_islands',
    geometryDriven: true,
    compatiblePacing: ['breather', 'funnel'],
    layout: [
      '..GG........',
      '.GWG.....AA.',
      '..O.....AWA.',
      '....GXXG.O..',
      '.AA.GRRG....',
      '.AW......GG.',
    ],
  },
  {
    id: 'geo_islands_constellation',
    name: 'Constelação Partida',
    archetype: 'orbital_islands',
    geometryDriven: false,
    compatiblePacing: ['breather', 'swarm'],
    layout: [
      '....GGGG....',
      '....GWWG....',
      'AA........AA',
      'AXA..RR..AXA',
      'AA........AA',
      '...WW..WW...',
    ],
  },

  // =========================================================
  // 13) broken_curtain — Cortina Fraturada (Janelas de Tiro Assimétricas)
  // =========================================================
  {
    id: 'geo_curtain_snipers',
    name: 'Cortina Fraturada',
    archetype: 'broken_curtain',
    geometryDriven: true,
    compatiblePacing: ['swarm', 'fortress'],
    layout: [
      'GGGG.GGGGGGG',
      'WWWWWWWWW.WW',
      'AA.AAAAXXAAA',
      'GGGGGGG.GGGG',
      'WW.WWWRRWWWW',
    ],
  },
  {
    id: 'geo_curtain_fissures',
    name: 'Fissuras da Muralha',
    archetype: 'broken_curtain',
    geometryDriven: true,
    compatiblePacing: ['swarm', 'fortress', 'funnel'],
    layout: [
      'AAAA..AAAAAA',
      'GGGGGGG..GGG',
      'WW..WWXXWWWW',
      'O.AAAAAAAA.O',
      'GGGG..RRGGGG',
    ],
  },
  {
    id: 'geo_curtain_shattered',
    name: 'Manto Estilhaçado',
    archetype: 'broken_curtain',
    geometryDriven: true,
    compatiblePacing: ['swarm', 'fortress'],
    layout: [
      'GGG.GGG.GGGG',
      'WW.WWWW.WWWW',
      'AAAA.XX.AAAA',
      'GGGG.GG.GGGG',
      'AA.AARRAA.AA',
    ],
  },
  {
    id: 'geo_curtain_embrasures',
    name: 'Seteiras da Fortaleza',
    archetype: 'broken_curtain',
    geometryDriven: true,
    compatiblePacing: ['fortress', 'funnel'],
    layout: [
      'GGGGGGGGGGGG',
      'W.WWW..WWW.W',
      'AAAA.XX.AAAA',
      'O.GG.RR.GG.O',
      'WW..WWWW..WW',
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
