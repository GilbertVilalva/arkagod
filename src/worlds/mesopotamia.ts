import { getPantheonBossBallSpeed, getPantheonPhaseBallSpeed } from '../ballSpeed';
import pantheonsData from '../data/pantheons.json';
import { MESOPOTAMIA_BOSSES_CONFIG } from '../mesopotamiaBosses';
import { escalatePhaseLayout } from '../stageDifficulty';
import type {
  BossConfig,
  BossDialogueLine,
  LevelDef,
  MapNodeDef,
  MesopotamiaSubBossKind,
  PantheonBlockDef,
  PantheonThemeConfig,
  WorldDef,
} from '../types';

interface RawMesoStage {
  name: string;
  subtitle: string;
  layout: string[];
}

function getMesopotamiaPalette(phaseNumber: number, isBoss: boolean): LevelDef['palette'] {
  if (isBoss) {
    return {
      skyTop: '#0B0705',
      skyMid: '#140F0A',
      skyBottom: '#26180C',
      glow: 'rgba(245, 158, 11, 0.34)',
      cloud: '#2E1E12',
      pillar: '#6E4A24',
    };
  }
  if (phaseNumber <= 40) {
    return {
      skyTop: '#0A0806',
      skyMid: '#140F0A',
      skyBottom: '#1B1D26',
      glow: 'rgba(20, 184, 166, 0.24)',
      cloud: '#23201E',
      pillar: '#4F3C26',
    };
  }
  if (phaseNumber <= 80) {
    return {
      skyTop: '#0B0805',
      skyMid: '#140F0A',
      skyBottom: '#23160D',
      glow: 'rgba(245, 158, 11, 0.24)',
      cloud: '#2B1B10',
      pillar: '#634321',
    };
  }
  return {
    skyTop: '#0C0606',
    skyMid: '#140F0A',
    skyBottom: '#2B120F',
    glow: 'rgba(255, 59, 48, 0.24)',
    cloud: '#331512',
    pillar: '#703526',
  };
}

function getMesoBallSpeed(phaseNumber: number, totalPhases: number): number {
  return getPantheonPhaseBallSpeed(phaseNumber, totalPhases);
}

const MESO_TEMPLATES: RawMesoStage[] = [
  {
    name: 'Portas de Ishtar',
    subtitle: 'Arco de Lápis-Lazúli',
    layout: [
      '..AAAAAAAA..',
      '.AAGGGGGGGAA',
      '.AAW.XX.WAA.',
      '.AAGWWWWGAA.',
      '..O..AA..O..',
    ],
  },
  {
    name: 'Degraus do Zigurate',
    subtitle: 'Terraços de Argila',
    layout: [
      '....GGGG....',
      '...GWWWWG...',
      '..GWAAXAWG..',
      '.GWAABBAWAG.',
      'GG..GGGG..GG',
    ],
  },
  {
    name: 'Jardins Suspensos',
    subtitle: 'Cascatas da Babilônia',
    layout: [
      'AA..GGGG..AA',
      'AAW.GWWG.WAA',
      '.AWXRRRRXWA.',
      '..GWWAAWWG..',
      '...GGGGGG...',
    ],
  },
  {
    name: 'Leões de Bronze',
    subtitle: 'Alameda Real',
    layout: [
      '.GG..GG..GG.',
      '.GBA.WW.ABG.',
      '.O.AXGGXA.O.',
      '..GBWWWWBG..',
      '...AAAAAA...',
    ],
  },
  {
    name: 'Estela de Hamurabi',
    subtitle: 'Código Gravado',
    layout: [
      '....GGGG....',
      '...GBWWBG...',
      '..GBAXXABG..',
      '..GBAWWABG..',
      '...GGGGGG...',
      '....AAAA....',
    ],
  },
  {
    name: 'Touro Alado Lamassu',
    subtitle: 'Guardião dos Portais',
    layout: [
      'GG........GG',
      'GBA......ABG',
      '.BWWXGGXWWB.',
      '..OAWGGWAO..',
      '...GGGGGG...',
    ],
  },
  {
    name: 'Tábuas Cuneiformes',
    subtitle: 'Escritura Antiga',
    layout: [
      '.GGGGGGGGGG.',
      '.W.AA..AA.W.',
      '.GB.XXXX.BG.',
      '.W.AA..AA.W.',
      '..BBBBBBBB..',
    ],
  },
  {
    name: 'Ponte do Eufrates',
    subtitle: 'Arcos das Águas',
    layout: [
      '.AAAA..AAAA.',
      '.AGBG..GBGA.',
      '.A.WWXXWW.A.',
      '.OBB.RR.BBO.',
      '..GGGGGGGG..',
    ],
  },
  {
    name: 'Muralhas de Uruk',
    subtitle: 'Fortaleza de Gilgamesh',
    layout: [
      'BB.GGGGGG.BB',
      'BG.AWWWWA.GB',
      '.G.AXBBXA.G.',
      '.O.GWWWWG.O.',
      '..BBBBBBBB..',
    ],
  },
  {
    name: 'Torre de Babel',
    subtitle: 'Pináculo das Brasas',
    layout: [
      '....GGGG....',
      '...GBWWBG...',
      '..GBARXABG..',
      '.GBAWWWWABG.',
      '.O.BBBBBB.O.',
      '..GGGGGGGG..',
    ],
  },
];

const MESO_SUB_BOSS_DIALOGUES: Record<
  string,
  {
    portraitImage: string;
    cinematicTheme: MesopotamiaSubBossKind;
    intro: BossDialogueLine[];
    defeat: BossDialogueLine[];
  }
> = {
  mes_sub_pazuzu: {
    portraitImage: './assets/pazuzu-boss.jpg',
    cinematicTheme: 'pazuzu',
    intro: [
      {
        speaker: 'PAZUZU',
        title: 'Subchefe I • Vento do Deserto',
        text: 'As areias escaldantes do sudoeste varrem os intrusos dos portões da Babilônia!',
      },
      {
        speaker: 'PAZUZU',
        title: 'Subchefe I • Vento do Deserto',
        text: 'Minhas rajadas vão envergar teu orbe antes que toque um único tijolo sagrado!',
      },
    ],
    defeat: [
      {
        speaker: 'PAZUZU',
        title: 'Vento do Deserto • Derrotado',
        text: 'Tua égide cortou minha tempestade... Mas a Rajada do Deserto agora te perseguirá nas próximas câmaras!',
      },
    ],
  },
  mes_sub_ishtar: {
    portraitImage: './assets/ishtar-boss.jpg',
    cinematicTheme: 'ishtar',
    intro: [
      {
        speaker: 'ISHTAR',
        title: 'Subchefe II • Estrela da Guerra',
        text: 'Atravessaste meu portal de lápis-lazúli, mortal. Agora enfrenta o brilho da Estrela da Manhã!',
      },
      {
        speaker: 'ISHTAR',
        title: 'Subchefe II • Estrela da Guerra',
        text: 'Minha estrela de oito pontas dobra a gravidade do combate. Tenta acertar o que orbita sob meu comando!',
      },
    ],
    defeat: [
      {
        speaker: 'ISHTAR',
        title: 'Estrela da Guerra • Derrotada',
        text: 'Coragem digna de um conquistador... A Estrela de Ishtar continuará curvando o destino nas fases adiante!',
      },
    ],
  },
  mes_sub_gilgamesh: {
    portraitImage: './assets/gilgamesh-boss.jpg',
    cinematicTheme: 'gilgamesh',
    intro: [
      {
        speaker: 'GILGAMESH',
        title: 'Subchefe III • Rei Herói de Uruk',
        text: 'Sou dois terços deus e soberano das muralhas de Uruk! Nenhuma arma atravessa meu domínio sem minha licença.',
      },
      {
        speaker: 'GILGAMESH',
        title: 'Subchefe III • Rei Herói de Uruk',
        text: 'Minhas Correntes de Uruk prenderão teu orbe em pleno ar e o devolverão com fúria real!',
      },
    ],
    defeat: [
      {
        speaker: 'GILGAMESH',
        title: 'Rei Herói de Uruk • Derrotado',
        text: 'Hahaha! Um adversário à altura das lendas! As Correntes de Uruk agora testam teu reflexo até o zigurate!',
      },
    ],
  },
  mes_sub_tiamat: {
    portraitImage: './assets/tiamat-boss.jpg',
    cinematicTheme: 'tiamat',
    intro: [
      {
        speaker: 'TIAMAT',
        title: 'Subchefe IV • Mãe do Caos',
        text: 'Antes dos deuses e antes dos homens, apenas o caos primordial respirava no abismo...',
      },
      {
        speaker: 'TIAMAT',
        title: 'Subchefe IV • Mãe do Caos',
        text: 'Minhas Muralhas do Caos fecharão os flancos da arena até que não te reste espaço para respirar!',
      },
    ],
    defeat: [
      {
        speaker: 'TIAMAT',
        title: 'Mãe do Caos • Derrotada',
        text: 'O caos recua, mas nunca adormece... Sobe ao Zigurate Supremo e encara quem usurpou meu trono!',
      },
    ],
  },
};

const MARDUK_FINAL_LAYOUT = [
  'HHHHBHHBHHHH',
  'BGOBGGGGBOGB',
  'HAAHBHHBHAAH',
  'OBBGBRRBGBBO',
  'HGGHBBBBHGGH',
  'BAAOBHHBOAAB',
  'GGBBWWWWBBGG',
  'BHHAGGGGAHHB',
  '.GGBBHHBBGG.',
];

const MESO_BLOCK_TITLES = [
  'Portas de Ishtar',
  'Jardins Suspensos',
  'Muralhas de Uruk',
  'Abismo Primordial',
  'Zigurate Supremo',
];

function adaptMesoLayout(
  baseLayout: string[],
  blockIndex: number,
  inBlockIndex: number,
  globalPhase: number,
  totalPhases: number
): string[] {
  return escalatePhaseLayout(baseLayout, 'mesopotamia', globalPhase, blockIndex, inBlockIndex, totalPhases);
}

const mesoJson = pantheonsData.pantheons.find((p) => p.id === 'mesopotamia')!;
const TOTAL_MESO_PHASES = mesoJson.blocks.reduce(
  (sum, blk) => sum + (blk.phaseRange[1] - blk.phaseRange[0] + 1),
  0
);

const MESO_LEVELS: LevelDef[] = [];
const MESO_MAP_NODES: MapNodeDef[] = [];
const MESO_BLOCKS: PantheonBlockDef[] = [];

const PHASE_STEP_Y = 76;
const SUB_BOSS_GAP_Y = 112;
const CLOUD_PASSAGE_GAP_Y = 218;
const TOP_SUMMIT_Y = 148;
const BOTTOM_PAD_Y = 108;

const TOTAL_BLOCK_SPAN_Y = mesoJson.blocks.reduce((acc, blk) => {
  const count = blk.phaseRange[1] - blk.phaseRange[0] + 1;
  return acc + (count - 1) * PHASE_STEP_Y + (blk.subBoss ? SUB_BOSS_GAP_Y : 0) + CLOUD_PASSAGE_GAP_Y;
}, 0);
const TOTAL_MAP_HEIGHT = TOP_SUMMIT_Y + TOTAL_BLOCK_SPAN_Y + BOTTOM_PAD_Y;

let sequentialNumericId = 1;
let cursorY = TOTAL_MAP_HEIGHT - BOTTOM_PAD_Y;

for (const rawBlock of mesoJson.blocks) {
  const bIdx = rawBlock.blockIndex;
  const stageIdsInBlock: string[] = [];
  const sub = rawBlock.subBoss ?? null;
  const isLastBlock = bIdx === mesoJson.blocks.length;
  const phasesInBlock = rawBlock.phaseRange[1] - rawBlock.phaseRange[0] + 1;

  const phaseStageIds: string[] = [];
  for (let p = 1; p <= phasesInBlock; p++) {
    const globalPhase = rawBlock.phaseRange[0] + p - 1;
    const pad = String(p).padStart(2, '0');
    const stageId = `${rawBlock.blockId}_${pad}`;
    const tpl = MESO_TEMPLATES[(globalPhase - 1) % MESO_TEMPLATES.length];
    const phaseName =
      bIdx === 1 ? tpl.name : `${tpl.name} ${['I', 'II', 'III', 'IV', 'V'][bIdx - 1]}`;
    const baseStar = 3000 + globalPhase * 120;
    const lvlId = sequentialNumericId++;

    MESO_LEVELS.push({
      stageId,
      id: lvlId,
      blockIndex: bIdx,
      phaseNumber: globalPhase,
      encounterKind: 'phase',
      worldId: 'mesopotamia',
      name: phaseName,
      subtitle: `Fase ${globalPhase} • ${MESO_BLOCK_TITLES[bIdx - 1] ?? rawBlock.name}`,
      palette: getMesopotamiaPalette(globalPhase, false),
      ballSpeed: getMesoBallSpeed(globalPhase, TOTAL_MESO_PHASES),
      dropChance: globalPhase <= 10 ? 0.14 : 0.12,
      maxDrops: 6,
      starThresholds: [baseStar, Math.round(baseStar * 1.55), Math.round(baseStar * 2.2)],
      zeusHazard: null,
      layout: adaptMesoLayout(tpl.layout, bIdx, p, globalPhase, TOTAL_MESO_PHASES),
    });

    phaseStageIds.push(stageId);
    stageIdsInBlock.push(stageId);
  }

  for (let i = 0; i < phasesInBlock; i++) {
    const sId = phaseStageIds[i];
    const lvlObj = MESO_LEVELS.find((l) => l.stageId === sId)!;
    const globalIdx = rawBlock.phaseRange[0] - 1 + i;
    const nextStageId =
      i < phasesInBlock - 1
        ? phaseStageIds[i + 1]
        : sub
          ? sub.stageId
          : isLastBlock
            ? mesoJson.finalBossId
            : `mes_b${bIdx + 1}_01`;
    const waveX = Math.round(50 + Math.sin(globalIdx * 0.62) * 25);

    MESO_MAP_NODES.push({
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

    if (i < phasesInBlock - 1) {
      cursorY -= PHASE_STEP_Y;
    }
  }

  if (sub) {
    cursorY -= SUB_BOSS_GAP_Y;
    const subKind: MesopotamiaSubBossKind =
      sub.stageId === 'mes_sub_pazuzu'
        ? 'pazuzu'
        : sub.stageId === 'mes_sub_ishtar'
          ? 'ishtar'
          : sub.stageId === 'mes_sub_gilgamesh'
            ? 'gilgamesh'
            : 'tiamat';
    const subCfg = MESOPOTAMIA_BOSSES_CONFIG.subBosses[subKind];
    const subDialogue = MESO_SUB_BOSS_DIALOGUES[sub.stageId];

    const subBossConfig: BossConfig = {
      kind: subKind,
      name: sub.name,
      subtitle: sub.title,
      hp: sub.hp,
      accentColor: sub.accent,
      isFinalBoss: false,
      portraitImage: subDialogue?.portraitImage,
      cinematicTheme: subDialogue?.cinematicTheme ?? subKind,
      introDialogues: subDialogue?.intro,
      defeatDialogues: subDialogue?.defeat,
    };

    const subLvlId = sequentialNumericId++;
    MESO_LEVELS.push({
      stageId: sub.stageId,
      id: subLvlId,
      blockIndex: bIdx,
      encounterKind: 'sub_boss',
      worldId: 'mesopotamia',
      name: `Subchefe: ${sub.name}`,
      subtitle: sub.title,
      palette: getMesopotamiaPalette(bIdx * 20, true),
      ballSpeed: getPantheonBossBallSpeed(),
      dropChance: 0.15,
      maxDrops: 6,
      starThresholds: [5200, 7800, 10800],
      zeusHazard: null,
      boss: subBossConfig,
      layout: subCfg.vanguardLayout,
    });
    stageIdsInBlock.push(sub.stageId);

    const subNextIds = isLastBlock ? [mesoJson.finalBossId] : [`mes_b${bIdx + 1}_01`];
    MESO_MAP_NODES.push({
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

  cursorY -= CLOUD_PASSAGE_GAP_Y;

  if (isLastBlock) {
    stageIdsInBlock.push(mesoJson.finalBossId);
  }

  MESO_BLOCKS.push({
    blockIndex: bIdx,
    blockId: rawBlock.blockId,
    name: rawBlock.name,
    phaseRange: rawBlock.phaseRange as [number, number],
    subBoss: rawBlock.subBoss ?? null,
    stageIds: stageIdsInBlock,
  });
}

const MESO_SUB_BOSS_MAX_HP = mesoJson.blocks.reduce(
  (maxHp, b) => Math.max(maxHp, b.subBoss?.hp ?? 0),
  0
);
const MARDUK_HP = Math.max(MESOPOTAMIA_BOSSES_CONFIG.finalBoss.hp, MESO_SUB_BOSS_MAX_HP * 2);

const MARDUK_STAGE: LevelDef = {
  stageId: mesoJson.finalBossId,
  id: sequentialNumericId++,
  blockIndex: mesoJson.blocks.length,
  encounterKind: 'final_boss',
  worldId: 'mesopotamia',
  name: 'BATALHA FINAL',
  subtitle: `Fase ${TOTAL_MESO_PHASES} • Zigurate Supremo`,
  palette: getMesopotamiaPalette(101, true),
  ballSpeed: getPantheonBossBallSpeed(),
  dropChance: 0.16,
  maxDrops: 7,
  starThresholds: [9000, 12800, 17000],
  zeusHazard: null,
  boss: {
    kind: 'marduk',
    name: MESOPOTAMIA_BOSSES_CONFIG.finalBoss.name,
    subtitle: MESOPOTAMIA_BOSSES_CONFIG.finalBoss.subtitle,
    hp: MARDUK_HP,
    accentColor: MESOPOTAMIA_BOSSES_CONFIG.finalBoss.accentColor,
    isFinalBoss: true,
    portraitImage: './assets/marduk-boss.jpg',
    cinematicTheme: 'marduk',
    introDialogues: [
      {
        speaker: 'MARDUK',
        title: 'Rei da Babilônia • Soberano das Tábuas do Destino',
        text: 'Superaste os quatro guardiões e as câmaras mutáveis da Babilônia... Eu sou Marduk, dono das Tábuas do Destino!',
      },
      {
        speaker: 'MARDUK',
        title: 'Rei da Babilônia • Soberano das Tábuas do Destino',
        text: 'Cada Tábua do Destino que tocar tua égide inverterá teu comando. Domina o caos ou cai do Zigurate!',
      },
    ],
  },
  layout: MARDUK_FINAL_LAYOUT,
};

MESO_LEVELS.push(MARDUK_STAGE);
MESO_MAP_NODES.push({
  stageId: mesoJson.finalBossId,
  levelId: MARDUK_STAGE.id,
  blockIndex: mesoJson.blocks.length,
  encounterKind: 'final_boss',
  tier: 106,
  branch: 'boss',
  x: 50,
  y: TOP_SUMMIT_Y,
  next: [],
});

export const MESOPOTAMIA_WORLD: WorldDef = {
  id: 'mesopotamia',
  order: mesoJson.order,
  waveType: 'niche_discovery',
  fameTier: mesoJson.fameTier,
  role: mesoJson.role,
  name: mesoJson.name,
  shortName: mesoJson.shortName,
  godName: 'MARDUK',
  finalBossId: mesoJson.finalBossId,
  finalBossName: 'MARDUK',
  finalBossTitle: 'Rei da Babilônia',
  title: 'Panteão II — Mesopotâmia (Babilônia)',
  description:
    'Zigurates em pedra escura, chamas âmbar e lápis-lazúli: 4 subchefes exclusivos e um encontro final oculto no cume.',
  hazardSummary:
    'Decretos Cuneiformes reorganizam os blocos nas fases do panteão (escalando até o cume).',
  accentColor: mesoJson.theme.accent,
  playable: true,
  unlockAfterWorldId: 'greece',
  arenaImage: './assets/arena-mesopotamia.png',
  portraitImage: './assets/marduk-boss.jpg',
  mapBgImage: './assets/mesopotamia-bg.jpg',
  backdropImage: './assets/mesopotamia-bg.jpg',
  theme: mesoJson.theme as PantheonThemeConfig,
  blocks: MESO_BLOCKS,
  mapHeight: TOTAL_MAP_HEIGHT,
  introDialogues: [],
  defeatDialogues: [
    {
      speaker: 'MARDUK',
      title: 'Rei da Babilônia • Derrotado',
      text: 'As Tábuas do Destino se estilhaçaram diante de ti... A Babilônia curva-se ao Destruidor de Deuses!',
    },
    {
      speaker: 'MARDUK',
      title: 'Rei da Babilônia • Derrotado',
      text: 'O portal dourado do Egito aguarda no horizonte. Conquista todas as câmaras para dominar a Mesopotâmia!',
    },
  ],
  mapNodes: MESO_MAP_NODES,
  levels: MESO_LEVELS,
};
