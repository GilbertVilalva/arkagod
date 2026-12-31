import { AETHEL_BOSSES_CONFIG, type AethelSubBossKind } from '../aethelBosses';
import { getPantheonBossBallSpeed, getPantheonPhaseBallSpeed } from '../ballSpeed';
import pantheonsData from '../data/pantheons.json';
import { escalatePhaseLayout } from '../stageDifficulty';
import type {
  BossConfig,
  BossDialogueLine,
  LevelDef,
  MapNodeDef,
  PantheonBlockDef,
  PantheonThemeConfig,
  WorldDef,
} from '../types';

const aethelJson = pantheonsData.pantheons.find((p) => p.id === 'aethel')!;

// 12-column valid astral architectures (100% valid CHAR_MAP tokens — ZERO invalid S/E chars!)
const AETHEL_BASE_TEMPLATES: Array<{ name: string; layout: string[] }> = [
  {
    name: 'Anéis do Horizonte',
    layout: [
      '..BBBBBBBB..',
      '.AAVMWRMVAA.',
      '.BV.A..A.VB.',
      '.AAVMVVMVAA.',
      '..BBBBBBBB..',
    ],
  },
  {
    name: 'Compasso de Bronze',
    layout: [
      '.BAVWWWWVAB.',
      '.AM.BBBB.MA.',
      '.VABMRRMABV.',
      '.AM.BBBB.MA.',
      '.BAVWWWWVAB.',
    ],
  },
  {
    name: 'Lente do Vácuo',
    layout: [
      '.O.BBBBBB.O.',
      '.AVMAAAAMVA.',
      '.AMVBXXBVMA.',
      '.AVMAAAAMVA.',
      '..BBVMMVBB..',
    ],
  },
  {
    name: 'Pêndulo de Ouro',
    layout: [
      '.BBBB..BBBB.',
      '.AAVMBRMVAA.',
      '..VAMVVMAV..',
      '.BBVXAAVXB..',
      '.AVMBBBBMVA.',
    ],
  },
  {
    name: 'Prisma de Aethel',
    layout: [
      '...BVMMVB...',
      '..AARVVRAA..',
      '.VMABXXBAMV.',
      '.AVMAAAAMVA.',
      '.O.BBBBBB.O.',
    ],
  },
  {
    name: 'Coroa Partida',
    layout: [
      '.BOVMMMMVOB.',
      '.AVBMRRMBVA.',
      '.AMVAXVAVMA.',
      '.BVMABBMVMB.',
      '..AVVMMVVA..',
    ],
  },
  {
    name: 'Maré de Cinzas',
    layout: [
      '.AAAAAAAAAA.',
      '.BVMABBMVMB.',
      '.AVRMVVMRVA.',
      '.BBXAVVAXBB.',
      '..VMBBBBMV..',
    ],
  },
  {
    name: 'Órbita Silenciosa',
    layout: [
      '.AVBBMMBBVA.',
      '.MO.VRRV.OM.',
      '.AVBBXXBBVA.',
      '.MVBAVVABVM.',
      '..AVBBBBVA..',
    ],
  },
];

const AETHEL_BLOCK_TITLES = [
  'Janelas do Horizonte',
  'Poço de Prisma',
  'Trilhos Magnéticos',
  'Eclipse de Visibilidade',
  'Relógio de Coroa',
];

const AETHEL_SUB_BOSS_DIALOGUES: Record<
  string,
  { portraitImage: string; intro: BossDialogueLine[]; defeat: BossDialogueLine[] }
> = {
  aet_sub_vaelen: {
    portraitImage: './assets/vaelen-boss.jpg',
    intro: [
      {
        speaker: 'VAELEN',
        title: 'O Compasso do Horizonte',
        text: 'As bordas do espaço dobram sob o meu compasso. Atravesse minhas Janelas de Órbita sem perder o rumo.',
      },
    ],
    defeat: [
      {
        speaker: 'VAELEN',
        title: 'O Compasso do Horizonte',
        text: 'Seus ângulos atravessaram minhas dobras... siga adiante, mas os prismas de Soryn já o aguardam.',
      },
    ],
  },
  aet_sub_soryn: {
    portraitImage: './assets/soryn-boss.jpg',
    intro: [
      {
        speaker: 'SORYN',
        title: 'O Poço de Prisma',
        text: 'Meus lasers prismáticos cristalizam tudo o que tocam: endurecem os blocos e fortalecem minha própria armadura.',
      },
    ],
    defeat: [
      {
        speaker: 'SORYN',
        title: 'O Poço de Prisma',
        text: 'Meu cristal se estilhaçou... mas o Trilho Magnético de Kaelor já carrega suas bobinas.',
      },
    ],
  },
  aet_sub_kaelor: {
    portraitImage: './assets/kaelor-boss.jpg',
    intro: [
      {
        speaker: 'KAELOR',
        title: 'O Trilho Magnético',
        text: 'Os nós do observatório atraem o aço em janelas precisas. Domine o campo magnético ou perca o ângulo.',
      },
    ],
    defeat: [
      {
        speaker: 'KAELOR',
        title: 'O Trilho Magnético',
        text: 'Bobinas descarregadas... apenas o Eclipse de Visibilidade de Nyra o separa da Coroa.',
      },
    ],
  },
  aet_sub_nyra: {
    portraitImage: './assets/nyra-boss.jpg',
    intro: [
      {
        speaker: 'NYRA',
        title: 'A Oráculo do Eclipse',
        text: 'Minhas zonas de eclipse devoram a luz por todo o mapa. Quando sua bola cruzar a penumbra, ela ficará invisível.',
      },
    ],
    defeat: [
      {
        speaker: 'NYRA',
        title: 'A Oráculo do Eclipse',
        text: 'Os eclipses se desfazem... Archon Solis já gira o Relógio de Coroa à sua espera.',
      },
    ],
  },
};

function getAethelPalette(phaseNum: number, isBoss: boolean): LevelDef['palette'] {
  if (isBoss) {
    return {
      skyTop: '#060A18',
      skyMid: '#0B132B',
      skyBottom: '#181F44',
      glow: 'rgba(245, 185, 66, 0.22)',
      cloud: 'rgba(139, 92, 246, 0.16)',
      pillar: '#192242',
    };
  }
  const variants: LevelDef['palette'][] = [
    {
      skyTop: '#070B1A',
      skyMid: '#0B132B',
      skyBottom: '#141E3E',
      glow: 'rgba(125, 232, 255, 0.16)',
      cloud: 'rgba(139, 92, 246, 0.12)',
      pillar: '#18213D',
    },
    {
      skyTop: '#080C1D',
      skyMid: '#0C142E',
      skyBottom: '#181D42',
      glow: 'rgba(245, 185, 66, 0.16)',
      cloud: 'rgba(125, 232, 255, 0.10)',
      pillar: '#1B2240',
    },
    {
      skyTop: '#060A18',
      skyMid: '#0B132B',
      skyBottom: '#171C3B',
      glow: 'rgba(139, 92, 246, 0.18)',
      cloud: 'rgba(245, 185, 66, 0.10)',
      pillar: '#161F3B',
    },
  ];
  return variants[(phaseNum - 1) % variants.length];
}

function getAethelBallSpeed(phaseNum: number, totalPhases: number): number {
  return getPantheonPhaseBallSpeed(phaseNum, totalPhases);
}

function adaptAethelLayout(
  base: string[],
  blockIdx: number,
  phaseInBlock: number,
  globalPhase: number,
  totalPhases: number
): string[] {
  return escalatePhaseLayout(base, 'aethel', globalPhase, blockIdx, phaseInBlock, totalPhases);
}

const PHASE_STEP_Y = 76;
const SUB_BOSS_GAP_Y = 122;
const CLOUD_PASSAGE_GAP_Y = 186;
const SUMMIT_GAP_Y = 165;

const AETHEL_LEVELS: LevelDef[] = [];
const AETHEL_MAP_NODES: MapNodeDef[] = [];
const AETHEL_BLOCKS: PantheonBlockDef[] = [];

const totalBlocks = aethelJson.blocks.length;
const TOTAL_AETHEL_PHASES = aethelJson.blocks.reduce(
  (sum, blk) => sum + (blk.phaseRange[1] - blk.phaseRange[0] + 1),
  0
);
const totalSubBosses = aethelJson.blocks.filter((b) => Boolean(b.subBoss)).length;
const totalPhaseStepsY = aethelJson.blocks.reduce((sum, blk) => {
  const count = blk.phaseRange[1] - blk.phaseRange[0] + 1;
  return sum + (count - 1) * PHASE_STEP_Y + CLOUD_PASSAGE_GAP_Y;
}, 0);
const AETHEL_MAP_HEIGHT =
  260 + totalPhaseStepsY + totalSubBosses * SUB_BOSS_GAP_Y + SUMMIT_GAP_Y + 180;

let cursorY = AETHEL_MAP_HEIGHT - 125;
let sequentialNumericId = 1;

for (let bIdx = 1; bIdx <= totalBlocks; bIdx++) {
  const rawBlock = aethelJson.blocks[bIdx - 1];
  const sub = rawBlock.subBoss;
  const isLastBlock = bIdx === totalBlocks;
  const phasesInBlock = rawBlock.phaseRange[1] - rawBlock.phaseRange[0] + 1;
  const phaseStageIds: string[] = [];
  const stageIdsInBlock: string[] = [];

  for (let p = 1; p <= phasesInBlock; p++) {
    const globalPhase = rawBlock.phaseRange[0] + p - 1;
    const stageId = `aet_b${bIdx}_${String(p).padStart(2, '0')}`;
    const tpl = AETHEL_BASE_TEMPLATES[(globalPhase - 1) % AETHEL_BASE_TEMPLATES.length];
    const baseStar = 2500 + globalPhase * 80;

    AETHEL_LEVELS.push({
      stageId,
      id: sequentialNumericId++,
      blockIndex: bIdx,
      phaseNumber: globalPhase,
      encounterKind: 'phase',
      worldId: 'aethel',
      name: tpl.name,
      subtitle: `Fase ${globalPhase} • ${AETHEL_BLOCK_TITLES[bIdx - 1] ?? rawBlock.name}`,
      palette: getAethelPalette(globalPhase, false),
      ballSpeed: getAethelBallSpeed(globalPhase, TOTAL_AETHEL_PHASES),
      dropChance: globalPhase <= 10 ? 0.14 : 0.12,
      maxDrops: 6,
      starThresholds: [baseStar, Math.round(baseStar * 1.55), Math.round(baseStar * 2.2)],
      zeusHazard: null,
      layout: adaptAethelLayout(tpl.layout, bIdx, p, globalPhase, TOTAL_AETHEL_PHASES),
    });

    phaseStageIds.push(stageId);
    stageIdsInBlock.push(stageId);
  }

  for (let i = 0; i < phasesInBlock; i++) {
    const sId = phaseStageIds[i];
    const lvlObj = AETHEL_LEVELS.find((l) => l.stageId === sId)!;
    const globalIdx = rawBlock.phaseRange[0] - 1 + i;
    const nextStageId =
      i < phasesInBlock - 1
        ? phaseStageIds[i + 1]
        : sub
          ? sub.stageId
          : isLastBlock
            ? aethelJson.finalBossId
            : `aet_b${bIdx + 1}_01`;
    const waveX = Math.round(50 + Math.sin(globalIdx * 0.62) * 25);

    AETHEL_MAP_NODES.push({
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
    const subKind: AethelSubBossKind =
      sub.stageId === 'aet_sub_vaelen'
        ? 'vaelen'
        : sub.stageId === 'aet_sub_soryn'
          ? 'soryn'
          : sub.stageId === 'aet_sub_kaelor'
            ? 'kaelor'
            : 'nyra';
    const subCfg = AETHEL_BOSSES_CONFIG.subBosses[subKind];
    const subDialogue = AETHEL_SUB_BOSS_DIALOGUES[sub.stageId];

    const subBossConfig: BossConfig = {
      kind: subKind,
      name: sub.name,
      subtitle: sub.title,
      hp: sub.hp,
      accentColor: sub.accent,
      isFinalBoss: false,
      portraitImage: subDialogue?.portraitImage,
      cinematicTheme: subKind,
      introDialogues: subDialogue?.intro,
      defeatDialogues: subDialogue?.defeat,
    };

    const subLvlId = sequentialNumericId++;
    AETHEL_LEVELS.push({
      stageId: sub.stageId,
      id: subLvlId,
      blockIndex: bIdx,
      encounterKind: 'sub_boss',
      worldId: 'aethel',
      name: `Subchefe: ${sub.name}`,
      subtitle: sub.title,
      palette: getAethelPalette(bIdx * 20, true),
      ballSpeed: getPantheonBossBallSpeed(),
      dropChance: 0.15,
      maxDrops: 6,
      starThresholds: [5400, 8000, 11200],
      zeusHazard: null,
      boss: subBossConfig,
      layout: subCfg.vanguardLayout,
    });
    stageIdsInBlock.push(sub.stageId);

    const subNextIds = isLastBlock ? [aethelJson.finalBossId] : [`aet_b${bIdx + 1}_01`];
    AETHEL_MAP_NODES.push({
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
    stageIdsInBlock.push(aethelJson.finalBossId);
  }

  AETHEL_BLOCKS.push({
    blockIndex: bIdx,
    blockId: rawBlock.blockId,
    name: rawBlock.name,
    phaseRange: rawBlock.phaseRange as [number, number],
    subBoss: rawBlock.subBoss ?? null,
    stageIds: stageIdsInBlock,
  });
}

// Final Boss — Archon Solis (HP >= 2x max sub-boss HP; NO sub-boss in Block 5 N-1!)
const AETHEL_SUB_BOSS_MAX_HP = aethelJson.blocks.reduce(
  (maxHp, b) => Math.max(maxHp, b.subBoss?.hp ?? 0),
  0
);
const ARCHON_SOLIS_HP = Math.max(
  AETHEL_BOSSES_CONFIG.finalBoss.hp,
  AETHEL_SUB_BOSS_MAX_HP * 2
);

const ARCHON_SOLIS_STAGE: LevelDef = {
  stageId: aethelJson.finalBossId,
  id: sequentialNumericId++,
  blockIndex: totalBlocks,
  encounterKind: 'final_boss',
  worldId: 'aethel',
  name: 'BATALHA FINAL',
  subtitle: `Fase ${TOTAL_AETHEL_PHASES} • Coroa do Eclipse`,
  palette: getAethelPalette(101, true),
  ballSpeed: getPantheonBossBallSpeed(),
  dropChance: 0.16,
  maxDrops: 7,
  starThresholds: [9200, 13000, 17500],
  zeusHazard: null,
  boss: {
    kind: 'archon_solis',
    name: AETHEL_BOSSES_CONFIG.finalBoss.name,
    subtitle: AETHEL_BOSSES_CONFIG.finalBoss.title,
    hp: ARCHON_SOLIS_HP,
    accentColor: AETHEL_BOSSES_CONFIG.finalBoss.accent,
    isFinalBoss: true,
    portraitImage: AETHEL_BOSSES_CONFIG.finalBoss.portraitImage,
    cinematicTheme: 'archon_solis',
    introDialogues: [
      {
        speaker: 'ARCHON SOLIS',
        title: 'O Soberano do Eclipse',
        text: 'Você atravessou o compasso, o prisma, as correntes e a névoa. Agora enfrente o Alinhamento do Eclipse!',
      },
    ],
    defeatDialogues: [
      {
        speaker: 'ARCHON SOLIS',
        title: 'O Soberano do Eclipse',
        text: 'A coroa partida se curva... a Barra Solis e o Núcleo de Aethel agora pertencem ao seu ritmo!',
      },
    ],
  },
  layout: AETHEL_BOSSES_CONFIG.finalBoss.vanguardLayout,
};

AETHEL_LEVELS.push(ARCHON_SOLIS_STAGE);

AETHEL_MAP_NODES.push({
  stageId: ARCHON_SOLIS_STAGE.stageId,
  levelId: ARCHON_SOLIS_STAGE.id,
  blockIndex: totalBlocks,
  encounterKind: 'final_boss',
  tier: 105,
  branch: 'boss',
  x: 50,
  y: Math.max(96, cursorY - SUMMIT_GAP_Y + CLOUD_PASSAGE_GAP_Y * 0.45),
  next: [],
});

export const AETHEL_WORLD: WorldDef = {
  id: 'aethel',
  order: 3,
  waveType: 'niche_discovery',
  fameTier: 'Original ArkaGod',
  role: 'Domínio cósmico autoral de arquitetos estelares, órbitas e eclipses',
  name: 'Aethel — O Panteão Astral',
  shortName: 'Aethel',
  godName: 'ARCHON SOLIS',
  finalBossId: aethelJson.finalBossId,
  finalBossName: 'ARCHON SOLIS',
  finalBossTitle: 'O Soberano do Eclipse',
  title: 'Panteão III — Aethel',
  description: AETHEL_BOSSES_CONFIG.lore,
  hazardSummary: 'Órbitas de bronze, prismas refratores, pêndulos de éter e o Alinhamento de Eclipse.',
  accentColor: aethelJson.theme.accent,
  playable: true,
  unlockAfterWorldId: 'mesopotamia',
  arenaImage: './assets/arena-aethel.png',
  portraitImage: './assets/archon-solis-boss.jpg',
  mapBgImage: './assets/aethel-map-bg.jpg',
  backdropImage: './assets/aethel-map-bg.jpg',
  theme: aethelJson.theme as PantheonThemeConfig,
  blocks: AETHEL_BLOCKS,
  mapHeight: AETHEL_MAP_HEIGHT,
  introDialogues: [
    {
      speaker: 'ARQUITETOS DE AETHEL',
      title: 'O Panteão Astral',
      text: AETHEL_BOSSES_CONFIG.lore,
    },
  ],
  defeatDialogues: ARCHON_SOLIS_STAGE.boss!.defeatDialogues!,
  mapNodes: AETHEL_MAP_NODES,
  levels: AETHEL_LEVELS,
};
