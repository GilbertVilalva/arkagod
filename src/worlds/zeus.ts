import { ATHENA_SUB_BOSS_CONFIG } from '../athenaBoss';
import { getPantheonBossBallSpeed, getPantheonPhaseBallSpeed } from '../ballSpeed';
import pantheonsData from '../data/pantheons.json';
import { HADES_SUB_BOSS_CONFIG } from '../hadesBoss';
import { IRIS_SUB_BOSS_CONFIG } from '../irisBoss';
import { POSEIDON_SUB_BOSS_CONFIG } from '../poseidonBoss';
import type {
  BossConfig,
  LevelDef,
  MapNodeDef,
  PantheonBlockDef,
  PantheonThemeConfig,
  WorldDef,
  ZeusHazardConfig,
} from '../types';

interface RawZeusStage {
  name: string;
  subtitle: string;
  layout: string[];
  boss?: 'zeus';
}

function getZeusPalette(phaseNumber: number, isBoss: boolean): LevelDef['palette'] {
  if (isBoss) {
    return {
      skyTop: '#070D1F',
      skyMid: '#0B132B',
      skyBottom: '#182447',
      glow: 'rgba(245, 197, 66, 0.34)',
      cloud: '#24345E',
      pillar: '#465D94',
    };
  }
  if (phaseNumber <= 40) {
    return {
      skyTop: '#070D1F',
      skyMid: '#0B132B',
      skyBottom: '#132042',
      glow: 'rgba(0, 212, 255, 0.22)',
      cloud: '#1D2D57',
      pillar: '#344A7E',
    };
  }
  if (phaseNumber <= 80) {
    return {
      skyTop: '#070C1D',
      skyMid: '#0B132B',
      skyBottom: '#171E45',
      glow: 'rgba(245, 197, 66, 0.22)',
      cloud: '#222B5B',
      pillar: '#3B4480',
    };
  }
  return {
    skyTop: '#080A1D',
    skyMid: '#0B132B',
    skyBottom: '#1E1A44',
    glow: 'rgba(255, 59, 48, 0.22)',
    cloud: '#2A2357',
    pillar: '#4A3F80',
  };
}

function getZeusHazard(phaseNumber: number, isBoss: boolean): ZeusHazardConfig | null {
  if (isBoss) return null; // Sub-bosses NEVER receive Final Boss sky lightning; Zeus (final_boss) defines its own balanced zeusHazard

  // Phases 1–3: pure core-loop onboarding (no sky lightning yet!)
  if (phaseNumber <= 3) return null;

  // Phases 4–6: ultra-gentle introduction to Zeus's storm mechanic
  if (phaseNumber <= 6) {
    const t = (phaseNumber - 4) / 2; // 0..1
    return {
      intervalMin: Number((26.0 - t * 3.0).toFixed(2)), // 26s -> 23s
      intervalMax: Number((32.0 - t * 4.0).toFixed(2)), // 32s -> 28s
      warningDuration: Number((2.3 - t * 0.12).toFixed(2)), // 2.30s -> 2.18s
      boltWidth: 20,
      stunDuration: Number((0.5 + t * 0.08).toFixed(2)), // 0.50s -> 0.58s
      doubleChance: 0,
      aimBias: Number((0.05 + t * 0.04).toFixed(2)),
    };
  }

  // Phases 7–10: still easy & forgiving while player adapts to dodging bolts
  if (phaseNumber <= 10) {
    const t = (phaseNumber - 7) / 3; // 0..1
    return {
      intervalMin: Number((20.5 - t * 3.5).toFixed(2)), // 20.5s -> 17.0s
      intervalMax: Number((26.0 - t * 4.0).toFixed(2)), // 26.0s -> 22.0s
      warningDuration: Number((2.1 - t * 0.15).toFixed(2)), // 2.10s -> 1.95s
      boltWidth: Math.round(21 + t * 2), // 21px -> 23px
      stunDuration: Number((0.6 + t * 0.1).toFixed(2)), // 0.60s -> 0.70s
      doubleChance: 0,
      aimBias: Number((0.1 + t * 0.06).toFixed(2)), // 10% -> 16%
    };
  }

  // Phases 11–100: progressive escalation across all 5 blocks up to the Summit of Storms!
  const t = Math.max(0, Math.min(1, (phaseNumber - 11) / 89)); // 0.0 -> 1.0
  const curve = Math.pow(t, 0.92);
  const intervalMin = Number((16.0 - curve * 11.2).toFixed(2)); // 16.0s -> 4.8s
  const intervalMax = Number((21.0 - curve * 14.0).toFixed(2)); // 21.0s -> 7.0s
  const warningDuration = Number((1.85 - curve * 0.87).toFixed(2)); // 1.85s -> 0.98s
  const boltWidth = Math.round(24 + curve * 14); // 24px -> 38px
  const stunDuration = Number((0.72 + curve * 0.63).toFixed(2)); // 0.72s -> 1.35s
  const doubleChance =
    phaseNumber < 25 ? 0 : Number(Math.min(0.45, 0.08 + (phaseNumber - 25) * 0.005).toFixed(2));
  const aimBias = Number((0.18 + curve * 0.44).toFixed(2)); // 18% -> 62%

  return {
    intervalMin,
    intervalMax,
    warningDuration,
    boltWidth,
    stunDuration,
    doubleChance,
    aimBias,
  };
}

function getPhaseBallSpeed(phaseNumber: number): number {
  return getPantheonPhaseBallSpeed(phaseNumber);
}

const RAW_ZEUS_STAGES: RawZeusStage[] = [
  // 1 — Very easy, fast & gratifying opener (mostly 1-HP marble + 2 explosives + 2 edge obsidian pillars)
  {
    name: 'Portões do Olimpo',
    subtitle: 'Entrada das Nuvens',
    layout: [
      '...GGGGGG...',
      '..GWWWWWWG..',
      '.GAAXGGXAAG.',
      '..GAAWWAGG..',
      '.O..GGGG..O.',
    ],
  },
  // 2 — Open twin marble stairs with explosive center
  {
    name: 'Escadaria Celeste',
    subtitle: 'Degraus de Mármore',
    layout: [
      'GG........GG',
      'GWW......WWG',
      '.WAA....AAW.',
      '..AAXGGXAA..',
      '...GGGGGG...',
    ],
  },
  // 3 — Eagle Wings with rewarding relic + explosive chain
  {
    name: 'Asas da Águia',
    subtitle: 'Símbolo Celeste',
    layout: [
      'GG........GG',
      'GAA......AAG',
      '.AAW....WAA.',
      '..AWXRRXWA..',
      '...WWGGWW...',
      '....GGGG....',
    ],
  },
  // 4 — Open Doric pillars (introduces gentle lightning & obsidian pillars)
  {
    name: 'Pilares de Mármore',
    subtitle: 'Colunata Dórica',
    layout: [
      '.GGGGGGGGGG.',
      '.WW..WW..WW.',
      '.AA..AA..AA.',
      '.O..AX.XA..O',
      '..WW.GG.WW..',
    ],
  },
  // 5 — Lightning bolt motif (introduces 2 light bronze 2-HP bricks)
  {
    name: 'Raio Partido',
    subtitle: 'Fenda Elétrica',
    layout: [
      '.....GGGG...',
      '....GAAAG...',
      '...GBWWBG...',
      '..GGXGGXGG..',
      '...GAAAG....',
      '....GGGG....',
    ],
  },
  // 6 — Cloud Altar (breezy arch + explosive core)
  {
    name: 'Altar das Nuvens',
    subtitle: 'Bancos do Éter',
    layout: [
      '..WWW..WWW..',
      '.WWAAWWAAWW.',
      '.AABXGGXBAA.',
      '..OAWGGWAO..',
      '...GGGGGG...',
    ],
  },
  // 7 — Crown of Olympus (friendly crown with 4 bronze studs)
  {
    name: 'Coroa do Olimpo',
    subtitle: 'Diadema Real',
    layout: [
      'G...GGGG...G',
      'GG..GWWG..GG',
      '.WAGXGGXGAW.',
      '.GBBAWWABBG.',
      '..GGGGGGGG..',
    ],
  },
  // 8 — Sanctuary of Dodona (clean diamond with explosive heart)
  {
    name: 'Santuário de Dodona',
    subtitle: 'Oráculo dos Ventos',
    layout: [
      '....GGGG....',
      '...GWAAWG...',
      '..GWABBAWG..',
      '..GBAXXABG..',
      '...GWWWWG...',
      '....GGGG....',
    ],
  },
  // 9 — Sky Arches (twin arches with relic & explosives)
  {
    name: 'Arcos do Céu',
    subtitle: 'Pontes de Luz',
    layout: [
      '.GGGG..GGGG.',
      '.GAAAG.GAAG.',
      '.GA..XX..AG.',
      '.GBB.RR.BBG.',
      '..WWGGGGWW..',
    ],
  },
  // 10 — Golden Aegis (graduation stage of easy onboarding, 6 rows, light bronze)
  {
    name: 'Égide Dourada',
    subtitle: 'Escudo do Trovão',
    layout: [
      '..GGGGGGGG..',
      '.GBAAWWAABG.',
      '.GBAXRRXABG.',
      '.GBAWWWWABG.',
      '..GBBGGGBB..',
      '...GGGGGG...',
    ],
  },
  // 11
  {
    name: 'Vórtice de Vento',
    subtitle: 'Rajadas do Norte',
    layout: [
      'AAA...BBB...',
      '.AAA...BBB..',
      '..AAA...BBB.',
      'GG.AAA...BBB',
      'XGG.AAA...BB',
      'BBGG.AAA...B',
      '.BBGG.AAA..X',
      '..BBGG.AAA..',
      '...BBGG.AAA.',
      '....BBGG.AA.',
    ],
  },
  // 12
  {
    name: 'Bastião de Bronze',
    subtitle: 'Torres Gêmeas',
    layout: [
      'BBBB....BBBB',
      'BGGH....HGGB',
      'BAAB.GG.BAAB',
      'BAABGWWGBAAB',
      'BXABWAAWBAXB',
      'BHBBWAAWBBHB',
      'BGGHBBBBHGGB',
      'BBBB.XX.BBBB',
      '..AAWWWWAA..',
    ],
  },
  // 13
  {
    name: 'Pórtico do Trovão',
    subtitle: 'Colunas de Obsidiana',
    layout: [
      'GGGGGGGGGGGG',
      'O.AAWWWWAA.O',
      'O.ABBBBBBA.O',
      'O.ABXGGXBA.O',
      'O.ABGHHGBA.O',
      '..ABWWWWBA..',
      'AA.BBBBBB.AA',
      'WW..GXXG..WW',
      'BB..AAAA..BB',
    ],
  },
  // 14
  {
    name: 'Xadrez dos Deuses',
    subtitle: 'Tabuleiro Olímpico',
    layout: [
      'G.A.G.A.G.A.',
      '.B.W.B.W.B.W',
      'A.G.A.G.A.G.',
      '.W.H.X.H.W.B',
      'G.A.G.A.G.A.',
      '.B.W.B.W.B.W',
      'A.X.H.H.X.G.',
      '.W.B.G.B.W.B',
      'G.A.W.W.A.G.',
      '.B.G.A.G.B..',
    ],
  },
  // 15
  {
    name: 'Estrela do Éter',
    subtitle: 'Fulgor Astral',
    layout: [
      '.....GG.....',
      '....GHHG....',
      'AA..GWWG..AA',
      '.AAGBBBBGAA.',
      '..GBXGGXBG..',
      '..GBGRRGBG..',
      '.AAGBBBBGAA.',
      'AA..GWWG..AA',
      '....GHHG....',
      '.....GG.....',
    ],
  },
  // 16
  {
    name: 'Muralha das Nuvens',
    subtitle: 'Barreira Celeste',
    layout: [
      'HHHHHHHHHHHH',
      'WWXWWGGWWXWW',
      'BBBBBBBBBBBB',
      'AAWWGGGGWWAA',
      'VVVVVVVVVVVV',
      'BB.O.XX.O.BB',
      'AA.G.BB.G.AA',
      'WW.A.WW.A.WW',
      'GG...GG...GG',
    ],
  },
  // 17
  {
    name: 'Corredor da Tempestade',
    subtitle: 'Desfiladeiro Elétrico',
    layout: [
      'HHBB....BBHH',
      'HGBB.GG.BBGH',
      'HAAB.WW.BAAH',
      'HXAB.AA.BAXH',
      'HVVBO..OBVVH',
      'HGBB.XX.BBGH',
      'HAAB.GG.BAAH',
      'HHBB.WW.BBHH',
      'BB...AA...BB',
      'GG...BB...GG',
    ],
  },
  // 18
  {
    name: 'Lira de Ouro',
    subtitle: 'Harmonia Divina',
    layout: [
      '.GG......GG.',
      'GHHG....GHHG',
      'GB.A.GG.A.BG',
      'GB.A.WW.A.BG',
      'GB.A.XX.A.BG',
      'GB.A.WW.A.BG',
      'GBAABBBBAABG',
      '.GHHHHHHHHG.',
      '..GGAAAAGG..',
      '...GGGGGG...',
    ],
  },
  // 19
  {
    name: 'Templo Suspenso',
    subtitle: 'Acrópole no Céu',
    layout: [
      '....GGGG....',
      '..GGHHHHGG..',
      'GGAAWWWWAAAG',
      'BBBBXGGXBBBB',
      'O.VV.HH.VV.O',
      'O.AA.WW.AA.O',
      '..BB.GG.BB..',
      'GG.O.XX.O.GG',
      'WW.B.AA.B.WW',
      'AA.G.BB.G.AA',
    ],
  },
  // 20
  {
    name: 'Espiral do Ciclone',
    subtitle: 'Olho Giratório',
    layout: [
      'BBBBBBBBBBBB',
      'B..........A',
      'B.GGGGGGGG.A',
      'B.G......G.A',
      'B.G.HHXX.G.A',
      'B.G.H..H.G.A',
      'B.G.GWWG.G.A',
      'B.G......G.A',
      'B.VVVVVVVV.A',
      'B..........A',
      'HHHHHHHHHHHA',
    ],
  },
  // 21
  {
    name: 'Tridente dos Ventos',
    subtitle: 'Três Torres do Ar',
    layout: [
      '.GG..HH..GG.',
      '.AA..WW..AA.',
      '.BB..GG..BB.',
      '.HX..AA..XH.',
      '.VV..BB..VV.',
      '.GBBBHHBBBG.',
      '..O.GXXG.O..',
      '..AA.HH.AA..',
      '..WW.BB.WW..',
      '..GG.AA.GG..',
    ],
  },
  // 22
  {
    name: 'Cidadela do Raio',
    subtitle: 'Bastião dos Céus',
    layout: [
      'H.H.GGGG.H.H',
      'HHHGBBBBGH HH'.replace(' ', ''),
      'VVVAXGGXAVVV',
      'BBBAWGGWABBB',
      'O.B.HHHH.B.O',
      'G.B.AAAA.B.G',
      'W.B.VVVV.B.W',
      'A.B.XXXX.B.A',
      'H.BBBBBBBB.H',
      '..GGWWWWGG..',
    ],
  },
  // 23
  {
    name: 'Labirinto Celeste',
    subtitle: 'Caminhos do Éter',
    layout: [
      'O.GGHHHHGG.O',
      'O.AA.XX.AA.O',
      'O.BB.VV.BB.O',
      '..O..GG..O..',
      'VVH.BBBB.HVV',
      'AAX.GWWG.XAA',
      'BBH.OOOO.HBB',
      '..AA.XX.AA..',
      'GGWWBBBBWWGG',
      '.HHAAAAAAHH.',
    ],
  },
  // 24
  {
    name: 'Bigorna do Trovão',
    subtitle: 'Forja das Nuvens',
    layout: [
      'HHHHHHHHHHHH',
      'GGBBBBBBBBGG',
      '.GAAXHHXAAG.',
      '..GVVGGVVG..',
      '...OHHHHO...',
      '...BBBBBB...',
      '..GGXAAXGG..',
      '.GWWBBBBWWG.',
      'HHHHHHHHHHHH',
      '..VVGGGGVV..',
    ],
  },
  // 25
  {
    name: 'Chamas do Éter',
    subtitle: 'Crisol de Relâmpagos',
    layout: [
      '.CC..GG..CC.',
      'CBBCCWWCCBBC',
      'CBXCBHHBCXBC',
      'CBBCCGGCCBBC',
      '.CC.BBBB.CC.',
      'O.VVXGGXVV.O',
      'AA.HBBBBH.AA',
      'WW.GAAAAG.WW',
      'BB.CVVVVC.BB',
      '.GGHHHHHHGG.',
    ],
  },
  // 26
  {
    name: 'Coliseu das Nuvens',
    subtitle: 'Arena Olímpica',
    layout: [
      '..HHHHHHHH..',
      '.HGGAAAAGGH.',
      'HGABBBBBBA GH'.replace(' ', ''),
      'HGA.XGGX.AGH',
      'HGA.GWWG.AGH',
      'HGA.VVVV.AGH',
      'HGABBBBBBA GH'.replace(' ', ''),
      '.HGGXAAXGGH.',
      '..HHBBBBHH..',
      '...GGGGGG...',
    ],
  },
  // 27
  {
    name: 'Guarda do Olimpo',
    subtitle: 'Falange de Bronze',
    layout: [
      'CCHHGGGGHHCC',
      'CCBBBBBBBBCC',
      'O.VVXHHXVV.O',
      'HHAAWWWWAAHH',
      'BBBBGGGG BBBB'.replace(' ', ''),
      'AA.O.XX.O.AA',
      'VV.H.BB.H.VV',
      'GG.C.AA.C.GG',
      'HHBBBBBBBBHH',
      '.CCVVGGVVCC.',
    ],
  },
  // 28
  {
    name: 'Relâmpago Duplo',
    subtitle: 'Raios Cruzados',
    layout: [
      'GG........GG',
      '.GGH....HGG.',
      '..GGH..HGG..',
      '...GGBBGG...',
      'VV..GXXG..VV',
      'BB..GHHG..BB',
      '...GGBBGG...',
      '..GGH..HGG..',
      '.GGH.CC.HGG.',
      'GG..AAAA..GG',
      'HH..BBBB..HH',
    ],
  },
  // 29
  {
    name: 'Fortaleza de Granito',
    subtitle: 'Muralha Suprema',
    layout: [
      'HH.HH..HH.HH',
      'HHXHHGGHHXHH',
      'BBBBBBBBBBBB',
      'O.CCWWWWCC.O',
      'H.C.HXXH.C.H',
      'H.C.GGGG.C.H',
      'O.VVBBBBVV.O',
      'HH.AAAAAA.HH',
      'BBBBXGGXBBBB',
      '.HHCCCCCCHH.',
    ],
  },
  // 30
  {
    name: 'Panteão Supremo',
    subtitle: 'Templo dos Doze',
    layout: [
      '....GGGG....',
      '..GGHHHHGG..',
      'GGCCWWWWCCGG',
      'O.B.A..A.B.O',
      'O.B.GXXG.B.O',
      'O.B.VHHV.B.O',
      'H.B.A..A.B.H',
      'H.BBBBBBBB.H',
      'CCVVXGGXVVCC',
      'HHAAWWWWAAHH',
      '.GGGGGGGGGG.',
    ],
  },
  // 31
  {
    name: 'Olho da Tempestade',
    subtitle: 'Epicentro Celeste',
    layout: [
      'VVVVHHHHVVVV',
      'VBBGGGGGG BBV'.replace(' ', ''),
      'VB.O.CC.O.BV',
      'VG.C.XX.C.GV',
      'VH.C.RR.C.HV',
      'VH.C.XX.C.HV',
      'VG.C.BB.C.GV',
      'VB.O.GG.O.BV',
      'VBBAAAAAA BBV'.replace(' ', ''),
      'HHHHCCCC HHHH'.replace(' ', ''),
      '..VVGGGGVV..',
    ],
  },
  // 32
  {
    name: 'Portão do Trono',
    subtitle: 'Última Prova do Olimpo',
    layout: [
      'HHCCHGGHCCHH',
      'HBBXBBBBXBBH',
      'O.VVHHHHVV.O',
      'G.A.CGGC.A.G',
      'H.B.XHHX.B.H',
      'O.V.GWWG.V.O',
      'H.B.CCCC.B.H',
      'CCBBBBBBBBCC',
      'HHVVXGGXVVHH',
      'BBAAWWWWAA BB'.replace(' ', ''),
      '.HHHHHHHHHH.',
    ],
  },
  // 33 — FINAL ENCOUNTER LAYOUT (Dense 9-row Olympian fortress blocking early boss hits!)
  {
    name: 'Santuário do Cume',
    subtitle: 'Encontro Final • Pós-Fase 100',
    boss: 'zeus',
    layout: [
      'HHHHBHHBHHHH',
      'BGOHGGGGHOGB',
      'HVVHBHHBHVVH',
      'OBBGBRRBGBBO',
      'HAAHBBBBHAAH',
      'BGGOBWWBOGGB',
      'VVBBGHHGBBVV',
      'BWWABBBBAWWB',
      '.GGBBHHBBGG.',
    ],
  },
];

const PHASE_TEMPLATES = RAW_ZEUS_STAGES.filter((s) => !s.boss);
const FINAL_BOSS_LAYOUT = RAW_ZEUS_STAGES.find((s) => s.boss)?.layout ?? [
  'O.B.B..B.B.O',
  '.G.X.GG.X.G.',
  '..B.RRRR.B..',
];

const SUB_BOSS_LAYOUTS: string[][] = [
  // Subchefe 1 — Íris (Ponte Prismática do Arco-Íris)
  ['O.AC.GG.CA.O', '.G.X.WW.X.G.', '..AW.RR.WA..'],
  // Subchefe 2 — Ártemis (Lunar Twin Crescents)
  ['O.AA.WW.AA.O', '.W.B.AA.B.W.', '..AX.RR.XA..'],
  // Subchefe 3 — Apolo (Solar Citadel)
  ['O.GG.HH.GG.O', '.G.X.GG.X.G.', '..BB.RR.BB..'],
  // Subchefe 4 — Atena (Aegis Shield Wall)
  ['O.HH.GG.HH.O', '.B.X.BB.X.B.', '..GH.RR.HG..'],
  // Subchefe 5 — Poseidon (Abyssal Trident)
  ['O.AH.AA.HA.O', '.V.X.HH.X.V.', '..BH.RR.HB..'],
];

const SUB_BOSS_DIALOGUES: Record<
  string,
  {
    intro: Array<{ speaker: string; title: string; text: string }>;
    defeat: Array<{ speaker: string; title: string; text: string }>;
    portraitImage?: string;
    cinematicTheme?: 'iris' | 'hades' | 'poseidon' | 'athena' | 'sub_boss';
  }
> = {
  gre_sub_iris: {
    portraitImage: './assets/iris-portrait.jpg',
    cinematicTheme: 'iris',
    intro: [
      {
        speaker: 'ÍRIS',
        title: 'Deusa do Arco-Íris • Mensageira do Olimpo',
        text: 'Mortal ousado... Eu sou Íris, mensageira alada do Olimpo e guardiã da ponte do arco-íris.',
      },
      {
        speaker: 'ÍRIS',
        title: 'Deusa do Arco-Íris • Mensageira do Olimpo',
        text: 'Ninguém cruza os Portões sem provar que suporta a velocidade e o brilho da minha luz prismática!',
      },
      {
        speaker: 'ÍRIS',
        title: 'Deusa do Arco-Íris • Mensageira do Olimpo',
        text: 'Ergue tua Égide... pois minhas asas cortam os céus mais rápido do que teus olhos podem seguir!',
      },
    ],
    defeat: [
      {
        speaker: 'ÍRIS',
        title: 'Deusa do Arco-Íris • Derrotada',
        text: 'Admirável... Poucos mortais conseguiram acompanhar o clarão das minhas asas e romper meus escudos prismáticos.',
      },
      {
        speaker: 'ÍRIS',
        title: 'Deusa do Arco-Íris • Derrotada',
        text: 'As nuvens acima se dissipam diante da tua força. A passagem para o próximo arco está aberta!',
      },
    ],
  },
  gre_sub_hades: {
    portraitImage: './assets/hades-portrait.jpg',
    cinematicTheme: 'hades',
    intro: [
      {
        speaker: 'HADES',
        title: 'Senhor do Submundo • Guardião do Érebo',
        text: 'Cruzas as nuvens de prata como se o destino pertencesse aos vivos... Eu sou Hades, soberano das almas e das fendas do Érebo.',
      },
      {
        speaker: 'HADES',
        title: 'Senhor do Submundo • Guardião do Érebo',
        text: 'Onde tua esfera tocar minhas fendas violetas, o espaço se dobrará — o que entra nas sombras retorna de onde menos esperas.',
      },
      {
        speaker: 'HADES',
        title: 'Senhor do Submundo • Guardião do Érebo',
        text: 'Mostra-me se teus reflexos sobrevivem à travessia do Estige!',
      },
    ],
    defeat: [
      {
        speaker: 'HADES',
        title: 'Senhor do Submundo • Derrotado',
        text: 'Notável... Nem as fendas do Érebo conseguiram desviar tua determinação, mortal.',
      },
      {
        speaker: 'HADES',
        title: 'Senhor do Submundo • Derrotado',
        text: 'A marca da Travessia do Estige agora ecoará nas tuas próximas batalhas. Segue adiante pelas nuvens!',
      },
    ],
  },
  gre_sub_poseidon: {
    portraitImage: './assets/poseidon-portrait.jpg',
    cinematicTheme: 'poseidon',
    intro: [
      {
        speaker: 'POSEIDON',
        title: 'Senhor dos Mares • Guardião das Profundezas',
        text: 'Sobreviveste ao arco prismático e às sombras do Érebo... mas nenhum mortal contém o peso implacável do oceano.',
      },
      {
        speaker: 'POSEIDON',
        title: 'Senhor dos Mares • Guardião das Profundezas',
        text: 'A cada instante, a maré subirá sob tua Égide, encurtando teu espaço de reação. Só rompendo meus selos as águas recuarão!',
      },
      {
        speaker: 'POSEIDON',
        title: 'Senhor dos Mares • Guardião das Profundezas',
        text: 'Mantém o equilíbrio sobre as ondas... pois o mar jamais perdoa quem hesita!',
      },
    ],
    defeat: [
      {
        speaker: 'POSEIDON',
        title: 'Senhor dos Mares • Derrotado',
        text: 'Impressionante... As águas recuam diante da tua firmeza, mortal.',
      },
      {
        speaker: 'POSEIDON',
        title: 'Senhor dos Mares • Derrotado',
        text: 'O Surto da Maré agora ecoará nas fases adiante. Segue pelas nuvens rumo ao próximo arco!',
      },
    ],
  },
  gre_sub_athena: {
    portraitImage: './assets/athena-portrait.jpg',
    cinematicTheme: 'athena',
    intro: [
      {
        speaker: 'ATENA',
        title: 'Subchefe IV • Deusa da Sabedoria',
        text: 'Chegaste longe com força bruta, mortal... mas diante do meu bastião só a estratégia sobrevive.',
      },
      {
        speaker: 'ATENA',
        title: 'Subchefe IV • Deusa da Sabedoria',
        text: 'O Escudo de Atena é inquebrável e devolve cada impacto sem ceder um milímetro. Calcula teus ângulos com precisão!',
      },
      {
        speaker: 'ATENA',
        title: 'Subchefe IV • Deusa da Sabedoria',
        text: 'Ergue tua Égide e prova que mereces cruzar a névoa rumo ao último arco!',
      },
    ],
    defeat: [
      {
        speaker: 'ATENA',
        title: 'Deusa da Sabedoria • Derrotada',
        text: 'Sábio e preciso... Leste cada ângulo do meu escudo com maestria.',
      },
      {
        speaker: 'ATENA',
        title: 'Deusa da Sabedoria • Derrotada',
        text: 'O Escudo de Atena agora se junta às provações das fases adiante. Segue pelas nuvens rumo ao último arco!',
      },
    ],
  },
  gre_sub_05: {
    cinematicTheme: 'sub_boss',
    intro: [
      {
        speaker: 'APOLO',
        title: 'Subchefe V • Arauto do Sol',
        text: 'A luz dourada revela cada falha antes da última névoa. Veremos se tua Égide resiste ao fulgor solar!',
      },
    ],
    defeat: [
      {
        speaker: 'APOLO',
        title: 'Subchefe V • Derrotado',
        text: 'Tua chama superou até o último guardião... Atravessa a última nuvem e descobre quem aguarda no cume!',
      },
    ],
  },
};

const BLOCK_TITLES = [
  'Portões do Olimpo',
  'Bosques de Prata',
  'Cidadela Solar',
  'Bastião da Sabedoria',
  'Cume das Tempestades',
];

/**
 * Escalates brick hardness slightly on higher blocks (2..5) while preserving
 * each handcrafted Greek architectural silhouette.
 */
function adaptLayoutForBlock(baseLayout: string[], blockIndex: number, inBlockIndex: number): string[] {
  if (blockIndex === 1) return baseLayout;
  return baseLayout.map((row, rIdx) => {
    let out = '';
    for (let c = 0; c < row.length; c++) {
      let ch = row[c];
      if (blockIndex >= 3 && (ch === 'W' || ch === 'G') && (rIdx + c + inBlockIndex) % 9 === 0) {
        ch = 'B';
      } else if (blockIndex >= 4 && ch === 'B' && (rIdx + c + blockIndex) % 7 === 0) {
        ch = 'H';
      } else if (blockIndex === 5 && ch === 'A' && (rIdx + c) % 10 === 0) {
        ch = 'C';
      }
      out += ch;
    }
    return out;
  });
}

const greeceJson = pantheonsData.pantheons.find((p) => p.id === 'greece')!;

// Build all 106 save-safe modular stages in ONE continuous linear ascending Saga path:
// 5 blocks × (20 numbered phases + 1 Sub-Boss + Celestial Cloud Passage) + Post-100 Final Boss (ZEUS)
const GREECE_LEVELS: LevelDef[] = [];
const GREECE_MAP_NODES: MapNodeDef[] = [];
const GREECE_BLOCKS: PantheonBlockDef[] = [];

const PHASE_STEP_Y = 76;
const SUB_BOSS_GAP_Y = 112;
const CLOUD_PASSAGE_GAP_Y = 218;
const TOP_SUMMIT_Y = 148;
const BOTTOM_PAD_Y = 108;

// Precompute exact total height accounting for blocks with or without a Sub-Boss (Block 5 has no Sub-Boss!)
const TOTAL_BLOCK_SPAN_Y = greeceJson.blocks.reduce(
  (acc, blk) =>
    acc + 19 * PHASE_STEP_Y + (blk.subBoss ? SUB_BOSS_GAP_Y : 0) + CLOUD_PASSAGE_GAP_Y,
  0
);
const TOTAL_MAP_HEIGHT = TOP_SUMMIT_Y + TOTAL_BLOCK_SPAN_Y + BOTTOM_PAD_Y;

let sequentialNumericId = 1;
let cursorY = TOTAL_MAP_HEIGHT - BOTTOM_PAD_Y;

for (const rawBlock of greeceJson.blocks) {
  const bIdx = rawBlock.blockIndex; // 1..5
  const stageIdsInBlock: string[] = [];
  const sub = rawBlock.subBoss ?? null;
  const isLastBlock = bIdx === greeceJson.blocks.length;

  // 1) 20 linear numbered phases in this block: gre_b{bIdx}_01 .. gre_b{bIdx}_20
  const phaseStageIds: string[] = [];
  for (let p = 1; p <= 20; p++) {
    const globalPhase = (bIdx - 1) * 20 + p; // 1..100
    const pad = String(p).padStart(2, '0');
    const stageId = `${rawBlock.blockId}_${pad}`;
    const tpl = PHASE_TEMPLATES[(globalPhase - 1) % PHASE_TEMPLATES.length];

    const phaseName =
      bIdx === 1
        ? tpl.name
        : `${tpl.name} ${['I', 'II', 'III', 'IV', 'V'][bIdx - 1]}`;

    const baseStar = 2800 + globalPhase * 110;
    const lvlId = sequentialNumericId++;
    GREECE_LEVELS.push({
      stageId,
      id: lvlId,
      blockIndex: bIdx,
      phaseNumber: globalPhase,
      encounterKind: 'phase',
      worldId: 'greece',
      name: phaseName,
      subtitle: `Fase ${globalPhase} • ${BLOCK_TITLES[bIdx - 1] ?? rawBlock.name}`,
      palette: getZeusPalette(globalPhase, false),
      ballSpeed: getPhaseBallSpeed(globalPhase),
      dropChance: globalPhase <= 10 ? 0.14 : 0.12,
      maxDrops: 6,
      starThresholds: [baseStar, Math.round(baseStar * 1.55), Math.round(baseStar * 2.2)],
      zeusHazard: getZeusHazard(globalPhase, false),
      layout: adaptLayoutForBlock(tpl.layout, bIdx, p),
    });

    phaseStageIds.push(stageId);
    stageIdsInBlock.push(stageId);
  }

  // Push linear S-curve map nodes for phases 1..20 of this block
  for (let i = 0; i < 20; i++) {
    const sId = phaseStageIds[i];
    const lvlObj = GREECE_LEVELS.find((l) => l.stageId === sId)!;
    const globalIdx = (bIdx - 1) * 20 + i;
    const nextStageId =
      i < 19
        ? phaseStageIds[i + 1]
        : sub
          ? sub.stageId
          : isLastBlock
            ? greeceJson.finalBossId
            : `gre_b${bIdx + 1}_01`;
    const waveX = Math.round(50 + Math.sin(globalIdx * 0.62) * 25);

    GREECE_MAP_NODES.push({
      stageId: sId,
      levelId: lvlObj.id,
      blockIndex: bIdx,
      encounterKind: 'phase',
      tier: globalIdx + 1,
      branch: 'main',
      x: waveX,
      y: cursorY,
      next: [nextStageId],
    });

    if (i < 19) {
      cursorY -= PHASE_STEP_Y;
    }
  }

  // 2) Sub-Boss after the 20 phases (Blocks 1..4 only — Block 5 leads straight from Phase 100 to the Final Battle!)
  if (sub) {
    cursorY -= SUB_BOSS_GAP_Y;
    const isIrisSubBoss = sub.stageId === IRIS_SUB_BOSS_CONFIG.stageId;
    const isHadesSubBoss = sub.stageId === HADES_SUB_BOSS_CONFIG.stageId;
    const isPoseidonSubBoss = sub.stageId === POSEIDON_SUB_BOSS_CONFIG.stageId;
    const isAthenaSubBoss = sub.stageId === ATHENA_SUB_BOSS_CONFIG.stageId;
    const subDialogue = SUB_BOSS_DIALOGUES[sub.stageId];
    const subBossConfig: BossConfig = {
      kind: isIrisSubBoss
        ? 'iris'
        : isHadesSubBoss
          ? 'hades'
          : isPoseidonSubBoss
            ? 'poseidon'
            : isAthenaSubBoss
              ? 'athena'
              : 'sub_boss',
      name: sub.name,
      subtitle: sub.title,
      hp: sub.hp,
      accentColor: sub.accent,
      isFinalBoss: false,
      portraitImage: subDialogue?.portraitImage,
      cinematicTheme: subDialogue?.cinematicTheme ?? 'sub_boss',
      introDialogues: subDialogue?.intro,
      defeatDialogues: subDialogue?.defeat,
    };

    const subLvlId = sequentialNumericId++;
    GREECE_LEVELS.push({
      stageId: sub.stageId,
      id: subLvlId,
      blockIndex: bIdx,
      encounterKind: 'sub_boss',
      worldId: 'greece',
      name: `Subchefe: ${sub.name}`,
      subtitle: sub.title,
      palette: getZeusPalette(bIdx * 20, true),
      ballSpeed: getPantheonBossBallSpeed(),
      dropChance: 0.15,
      maxDrops: 6,
      starThresholds: [5000, 7500, 10500],
      zeusHazard: null,
      boss: subBossConfig,
      layout: isIrisSubBoss
        ? IRIS_SUB_BOSS_CONFIG.vanguardLayout
        : isHadesSubBoss
          ? HADES_SUB_BOSS_CONFIG.vanguardLayout
          : isPoseidonSubBoss
            ? POSEIDON_SUB_BOSS_CONFIG.vanguardLayout
            : isAthenaSubBoss
              ? ATHENA_SUB_BOSS_CONFIG.vanguardLayout
              : SUB_BOSS_LAYOUTS[(bIdx - 1) % SUB_BOSS_LAYOUTS.length],
    });
    stageIdsInBlock.push(sub.stageId);

    const subNextIds = isLastBlock
      ? [greeceJson.finalBossId]
      : [`gre_b${bIdx + 1}_01`];

    GREECE_MAP_NODES.push({
      stageId: sub.stageId,
      levelId: subLvlId,
      blockIndex: bIdx,
      encounterKind: 'sub_boss',
      tier: bIdx * 21,
      branch: 'sub_boss',
      x: 50,
      y: cursorY,
      next: subNextIds,
    });
  }

  // Leave generous celestial Cloud Passage ("nuvem") above every Sub-Boss / Phase 100 before the next arc/Summit!
  cursorY -= CLOUD_PASSAGE_GAP_Y;

  if (isLastBlock) {
    stageIdsInBlock.push(greeceJson.finalBossId);
  }

  GREECE_BLOCKS.push({
    blockIndex: bIdx,
    blockId: rawBlock.blockId,
    name: rawBlock.name,
    phaseRange: rawBlock.phaseRange as [number, number],
    subBoss: rawBlock.subBoss ?? null,
    stageIds: stageIdsInBlock,
  });
}

// 3) Post-100 Final Encounter of the Greece Pantheon — Casual Anti-Abandonment HP Calibration:
// Sub-bosses sit cleanly in 12..18 hits (Íris 12, Hades 14, Poseidon 16, Atena 18),
// and Zeus holds at least 2x the max sub-boss HP (`finalBossHp >= 2 * maxSubBossHp` -> 36 hits)!
const GREECE_SUB_BOSS_MAX_HP = greeceJson.blocks.reduce(
  (maxHp, b) => Math.max(maxHp, b.subBoss?.hp ?? 0),
  0
);
const FINAL_BOSS_HP = Math.max(
  greeceJson.finalBossConfig?.hp ?? 36,
  GREECE_SUB_BOSS_MAX_HP * 2
);

const FINAL_BOSS_STAGE: LevelDef = {
  stageId: greeceJson.finalBossId,
  id: sequentialNumericId++,
  blockIndex: greeceJson.blocks.length,
  encounterKind: 'final_boss',
  worldId: 'greece',
  name: 'BATALHA FINAL',
  subtitle: 'Fase 100 • Encontro Final',
  palette: getZeusPalette(101, true),
  ballSpeed: getPantheonBossBallSpeed(),
  dropChance: 0.16,
  maxDrops: 7,
  starThresholds: [8500, 12000, 16000],
  // Regra de paridade: o superpoder de domínio do chefe final (Raios de Zeus) aparece nas fases e no próprio Zeus, nunca nos subchefes
  zeusHazard: {
    intervalMin: 7.2,
    intervalMax: 10.6,
    warningDuration: 1.35,
    boltWidth: 26,
    stunDuration: 0.9,
    doubleChance: 0.18,
    aimBias: 0.42,
  },
  boss: {
    kind: 'zeus',
    name: 'ZEUS',
    subtitle: 'DEUS DO TROVÃO',
    hp: FINAL_BOSS_HP,
    accentColor: '#00D4FF',
    isFinalBoss: true,
    portraitImage: './assets/zeus-portrait.jpg',
    cinematicTheme: 'zeus',
    introDialogues: [
      {
        speaker: 'ZEUS',
        title: 'Deus do Trovão • Soberano do Olimpo',
        text: 'Chegaste finalmente ao trono das tempestades, mortal... Eu sou Zeus, Senhor dos Céus e do Trovão!',
      },
      {
        speaker: 'ZEUS',
        title: 'Deus do Trovão • Soberano do Olimpo',
        text: 'Meus raios partiram titãs e impérios. Ergue tua Égide e prova se sobrevives à fúria absoluta do Olimpo!',
      },
    ],
  },
  layout: FINAL_BOSS_LAYOUT,
};

GREECE_LEVELS.push(FINAL_BOSS_STAGE);
GREECE_MAP_NODES.push({
  stageId: greeceJson.finalBossId,
  levelId: FINAL_BOSS_STAGE.id,
  blockIndex: greeceJson.blocks.length,
  encounterKind: 'final_boss',
  tier: 106,
  branch: 'boss',
  x: 50,
  y: TOP_SUMMIT_Y,
  next: [],
});

export const ZEUS_WORLD: WorldDef = {
  id: 'greece',
  order: greeceJson.order,
  waveType: 'high_fame',
  fameTier: greeceJson.fameTier,
  role: greeceJson.role,
  name: greeceJson.name,
  shortName: greeceJson.shortName,
  godName: 'ZEUS',
  finalBossId: greeceJson.finalBossId,
  finalBossName: 'ZEUS',
  finalBossTitle: 'Deus do Trovão',
  title: 'Panteão I — Grécia (Olimpo)',
  description:
    '5 blocos modulares de 20 fases com 1 Subchefe a cada 20 fases — culminando no Encontro Final oculto após a 100ª fase.',
  hazardSummary: 'Descargas celestes caem das nuvens e atordoam a Égide temporariamente ao acertar.',
  accentColor: greeceJson.theme.accent,
  playable: true,
  arenaImage: greeceJson.arenaImage,
  portraitImage: greeceJson.portraitImage,
  mapBgImage: greeceJson.mapBgImage,
  backdropImage: greeceJson.backdropImage,
  theme: greeceJson.theme as PantheonThemeConfig,
  blocks: GREECE_BLOCKS,
  mapHeight: TOTAL_MAP_HEIGHT,
  introDialogues: [],
  defeatDialogues: [
    {
      speaker: 'ZEUS',
      title: 'Deus do Trovão • Derrotado',
      text: 'Impossível... Um mortal suportou minhas tempestades e dobrou o trono do Olimpo!',
    },
    {
      speaker: 'ZEUS',
      title: 'Deus do Trovão • Derrotado',
      text: 'Tua vitória abre o portal para o próximo panteão: os Zigurates sombrios da Mesopotâmia.',
    },
    {
      speaker: 'ZEUS',
      title: 'Deus do Trovão • Derrotado',
      text: 'Conquista todos os santuários restantes para alcançar 100% de domínio sobre a Grécia!',
    },
  ],
  mapNodes: GREECE_MAP_NODES,
  levels: GREECE_LEVELS,
};
