import { getStageProgress, isStageReachableByPath, isWorldUnlocked } from './storage';
import type { GodThemeId, MapNodeDef, SaveData, WorldDef } from './types';

export type BlockVisibilityState = 'visible' | 'veiled';

export type BossRevealState = 'hidden' | 'revealed' | 'classified' | 'defeated';

export interface CloudLayerPalette {
  rearColor: string;
  midColor: string;
  highColor: string;
  rimColor: string;
  mistGlow: string;
  particleColor: string;
  veilTint: string;
}

export interface CloudTransitionConfig {
  pantheonId: GodThemeId;
  palette: CloudLayerPalette;
  driftSpeed: number;
  breatheAmplitude: number;
  transitionDurationMs: number;
  particleCount: number;
  easing: 'easeOutCubic';
}

export interface BlockProgressionState {
  blockIndex: number;
  visibilityState: BlockVisibilityState;
  subBossStageId: string | null;
  subBossRevealState: BossRevealState;
  subBossDefeated: boolean;
}

export interface CloudGateModel {
  gateIndex: number;
  afterSubBossStageId: string;
  nextStageId: string;
  y: number;
  parted: boolean;
  isSummitGate: boolean;
  /** Strictly neutral/regional label — never exposes final boss identity! */
  label: string;
}

export interface PantheonMapModel {
  blocks: BlockProgressionState[];
  finalEncounterVisibility: BlockVisibilityState;
  finalBossRevealState: BossRevealState;
  cloudTransitionConfig: CloudTransitionConfig;
  cloudGates: CloudGateModel[];
}

const PANTHEON_CLOUD_PALETTES: Record<GodThemeId, CloudLayerPalette> = {
  greece: {
    rearColor: '#0A1226',
    midColor: '#182848',
    highColor: '#2B406A',
    rimColor: 'rgba(176, 218, 248, 0.52)',
    mistGlow: 'rgba(116, 184, 232, 0.22)',
    particleColor: '#C8ECFF',
    veilTint: 'rgba(8, 13, 26, 0.56)',
  },
  mesopotamia: {
    rearColor: '#130D08',
    midColor: '#2B1F14',
    highColor: '#453220',
    rimColor: 'rgba(218, 174, 114, 0.46)',
    mistGlow: 'rgba(184, 132, 72, 0.20)',
    particleColor: '#E8C594',
    veilTint: 'rgba(14, 10, 6, 0.58)',
  },
  aethel: {
    rearColor: '#080D20',
    midColor: '#162145',
    highColor: '#2A3768',
    rimColor: 'rgba(125, 232, 255, 0.52)',
    mistGlow: 'rgba(139, 92, 246, 0.24)',
    particleColor: '#F5B942',
    veilTint: 'rgba(11, 19, 43, 0.58)',
  },
  egypt: {
    rearColor: '#141008',
    midColor: '#2E2514',
    highColor: '#483B20',
    rimColor: 'rgba(226, 198, 130, 0.48)',
    mistGlow: 'rgba(196, 162, 88, 0.20)',
    particleColor: '#F2DDA2',
    veilTint: 'rgba(15, 11, 5, 0.58)',
  },
  mesoamerica: {
    rearColor: '#081310',
    midColor: '#142B24',
    highColor: '#24463C',
    rimColor: 'rgba(142, 218, 196, 0.46)',
    mistGlow: 'rgba(86, 174, 148, 0.20)',
    particleColor: '#B8F2E0',
    veilTint: 'rgba(6, 16, 13, 0.58)',
  },
  norse: {
    rearColor: '#08121E',
    midColor: '#16293E',
    highColor: '#29435E',
    rimColor: 'rgba(184, 224, 244, 0.54)',
    mistGlow: 'rgba(130, 196, 230, 0.22)',
    particleColor: '#D8F3FF',
    veilTint: 'rgba(6, 14, 24, 0.56)',
  },
  yoruba: {
    rearColor: '#0E091A',
    midColor: '#24193B',
    highColor: '#3B2B5C',
    rimColor: 'rgba(208, 158, 118, 0.46)',
    mistGlow: 'rgba(158, 112, 92, 0.20)',
    particleColor: '#E8C4A8',
    veilTint: 'rgba(10, 7, 20, 0.58)',
  },
};

export function getPantheonCloudConfig(pantheonId: GodThemeId): CloudTransitionConfig {
  return {
    pantheonId,
    palette: PANTHEON_CLOUD_PALETTES[pantheonId] ?? PANTHEON_CLOUD_PALETTES.greece,
    driftSpeed: 0.28,
    breatheAmplitude: 3.2,
    transitionDurationMs: 1450,
    particleCount: 44,
    easing: 'easeOutCubic',
  };
}

/**
 * Progressive Sub-Boss Visibility Rule:
 * - Block 1 is always visible.
 * - Block k (k >= 2) stays 'veiled' (partially obscured & locked) until Block (k - 1)'s Sub-Boss is defeated!
 */
export function getBlockVisibilityState(
  save: SaveData,
  world: WorldDef,
  blockIndex: number
): BlockVisibilityState {
  if (blockIndex <= 1) return 'visible';
  const prevBlock = world.blocks.find((b) => b.blockIndex === blockIndex - 1);
  if (!prevBlock) return 'visible';
  if (!prevBlock.subBoss) {
    return getBlockVisibilityState(save, world, blockIndex - 1);
  }
  return getStageProgress(save, prevBlock.subBoss.stageId)?.completed ? 'visible' : 'veiled';
}

export function getFinalEncounterVisibilityState(
  save: SaveData,
  world: WorldDef
): BlockVisibilityState {
  const lastBlock = world.blocks[world.blocks.length - 1];
  if (!lastBlock) return 'veiled';
  if (lastBlock.subBoss) {
    return getStageProgress(save, lastBlock.subBoss.stageId)?.completed ? 'visible' : 'veiled';
  }
  // When the final block has NO preceding sub-boss (level N-1 is regular phases):
  // visible once the final block itself is visible AND (Phase 100 is cleared or unlockAllLevels is active)!
  const lastBlockVis = getBlockVisibilityState(save, world, lastBlock.blockIndex);
  if (lastBlockVis !== 'visible') return 'veiled';
  if (save.settings.unlockAllLevels) return 'visible';
  const lastRegularPhaseId = lastBlock.stageIds
    .filter((id) => id !== world.finalBossId)
    .slice(-1)[0];
  if (!lastRegularPhaseId) return 'visible';
  return getStageProgress(save, lastRegularPhaseId)?.completed ? 'visible' : 'veiled';
}

/**
 * Sub-Boss Identity & Portrait Reveal Rule:
 * - Stays `'hidden'` while not yet reached on the Saga Map.
 * - Becomes `'revealed'` the moment the player reaches that Sub-Boss stage (showing portrait + name!).
 * - Becomes `'defeated'` once beaten (showing portrait + name + earned stars!).
 */
export function getSubBossRevealState(
  save: SaveData,
  world: WorldDef,
  blockIndex: number
): BossRevealState {
  const block = world.blocks.find((b) => b.blockIndex === blockIndex);
  if (!block || !block.subBoss) return 'hidden';
  if (getStageProgress(save, block.subBoss.stageId)?.completed) {
    return 'defeated';
  }
  const blockVis = getBlockVisibilityState(save, world, blockIndex);
  if (blockVis !== 'visible') return 'hidden';
  const reached =
    save.settings.unlockAllLevels ||
    isStageReachableByPath(save, world, block.subBoss.stageId);
  return reached ? 'revealed' : 'hidden';
}

/**
 * Final Boss Reveal Rule:
 * - Remains strictly `'classified'` while locked/veiled behind earlier blocks or phases.
 * - Becomes `'revealed'` when it's time to face him (summit unlocked/reachable), revealing his name!
 * - Becomes `'defeated'` after defeating him, displaying BOTH his real name AND portrait thumbnail on the map!
 */
export function getFinalBossRevealState(save: SaveData, world: WorldDef): BossRevealState {
  if (getStageProgress(save, world.finalBossId)?.completed) {
    return 'defeated';
  }
  const summitVis = getFinalEncounterVisibilityState(save, world);
  if (summitVis === 'visible') {
    const summitNode = world.mapNodes.find((n) => n.stageId === world.finalBossId);
    if (
      summitNode &&
      (save.settings.unlockAllLevels || isStageReachableByPath(save, world, summitNode.stageId))
    ) {
      return 'revealed';
    }
  }
  return 'classified';
}

/**
 * Interactive Node Playability Enforcing Progressive Sub-Boss Gate:
 * - Any node inside a 'veiled' block (or veiled summit) is strictly non-interactive & locked.
 * - Inside a 'visible' block, test mode (`unlockAllLevels`) unlocks all phases in that block
 *   up to its Sub-Boss; campaign mode follows linear path reachability.
 */
export function isMapNodeInteractive(
  save: SaveData,
  world: WorldDef,
  node: MapNodeDef
): boolean {
  if (node.encounterKind === 'final_boss') {
    const summitVis = getFinalEncounterVisibilityState(save, world);
    if (summitVis !== 'visible') return false;
    return save.settings.unlockAllLevels || isStageReachableByPath(save, world, node.stageId);
  }

  const blockVis = getBlockVisibilityState(save, world, node.blockIndex);
  if (blockVis !== 'visible') return false;
  return save.settings.unlockAllLevels || isStageReachableByPath(save, world, node.stageId);
}

/**
 * Masks locked loadout unlock hints in the Shop so neither future Sub-Bosses nor the
 * Final Boss ever leak their name before being revealed!
 */
export function getMaskedLoadoutUnlockLabel(
  save: SaveData,
  world: WorldDef,
  unlockBossStageId?: string
): string {
  if (!unlockBossStageId) return '';
  if (unlockBossStageId === world.finalBossId) {
    const finalReveal = getFinalBossRevealState(save, world);
    if (finalReveal === 'classified') {
      return 'Encontro Final (Classificado)';
    }
    return `${world.finalBossName} (Chefe Final)`;
  }
  const block = world.blocks.find((b) => b.subBoss?.stageId === unlockBossStageId);
  if (!block || !block.subBoss) return 'Guardião Desconhecido';
  const reveal = getSubBossRevealState(save, world, block.blockIndex);
  if (reveal === 'hidden') {
    return 'Subchefe Desconhecido';
  }
  return `${block.subBoss.name} (Subchefe)`;
}

export function buildPantheonMapModel(save: SaveData, world: WorldDef): PantheonMapModel {
  const blocks: BlockProgressionState[] = world.blocks.map((blk) => ({
    blockIndex: blk.blockIndex,
    visibilityState: getBlockVisibilityState(save, world, blk.blockIndex),
    subBossStageId: blk.subBoss?.stageId ?? null,
    subBossRevealState: getSubBossRevealState(save, world, blk.blockIndex),
    subBossDefeated: blk.subBoss
      ? Boolean(getStageProgress(save, blk.subBoss.stageId)?.completed)
      : false,
  }));

  const nodeById = new Map<string, MapNodeDef>();
  for (const n of world.mapNodes) nodeById.set(n.stageId, n);

  const cloudGates: CloudGateModel[] = world.mapNodes
    .filter((n) => n.encounterKind === 'sub_boss' && n.next.length > 0)
    .map((subNode) => {
      const nextNode = nodeById.get(subNode.next[0]);
      const midY = nextNode ? Math.round((subNode.y + nextNode.y) / 2) : subNode.y - 110;
      const subCleared = Boolean(getStageProgress(save, subNode.stageId)?.completed);
      const nextBlock = world.blocks.find((b) => b.blockIndex === subNode.blockIndex + 1);
      const isSummitGate = !nextBlock;
      return {
        gateIndex: subNode.blockIndex,
        afterSubBossStageId: subNode.stageId,
        nextStageId: subNode.next[0],
        y: midY,
        parted: subCleared,
        isSummitGate,
        label: isSummitGate
          ? 'CUME OCULTO'
          : subCleared
            ? nextBlock.name.toUpperCase()
            : 'ARCO ENCOBERTO',
      };
    });

  // When the final block has NO preceding sub-boss, add the celestial summit cloud gate
  // directly between Phase 100 and the Final Boss Encounter!
  const lastBlock = world.blocks[world.blocks.length - 1];
  if (lastBlock && !lastBlock.subBoss) {
    const lastPhaseNode = world.mapNodes.find(
      (n) =>
        n.blockIndex === lastBlock.blockIndex &&
        n.encounterKind === 'phase' &&
        n.next.includes(world.finalBossId)
    );
    const summitNode = nodeById.get(world.finalBossId);
    if (lastPhaseNode && summitNode) {
      const midY = Math.round((lastPhaseNode.y + summitNode.y) / 2);
      const parted = getFinalEncounterVisibilityState(save, world) === 'visible';
      cloudGates.push({
        gateIndex: lastBlock.blockIndex,
        afterSubBossStageId: lastPhaseNode.stageId,
        nextStageId: world.finalBossId,
        y: midY,
        parted,
        isSummitGate: true,
        label: 'CUME OCULTO',
      });
    }
  }

  return {
    blocks,
    finalEncounterVisibility: getFinalEncounterVisibilityState(save, world),
    finalBossRevealState: getFinalBossRevealState(save, world),
    cloudTransitionConfig: getPantheonCloudConfig(world.id),
    cloudGates,
  };
}

/**
 * Returns the index of the most advanced unlocked playable Pantheon so initial launch
 * and Battle quick-entry always start at the player's highest unlocked domain.
 */
export function getMostAdvancedUnlockedPantheonIndex(save: SaveData, worlds: WorldDef[]): number {
  let bestIdx = 0;
  for (let i = 0; i < worlds.length; i++) {
    const w = worlds[i];
    if (w.playable && isWorldUnlocked(save, w, worlds)) {
      bestIdx = i;
    }
  }
  return bestIdx;
}

/**
 * Returns the stageId of the most advanced next playable stage in `world`:
 * 1) Highest-levelId uncompleted stage on the campaign progression frontier (`isStageReachableByPath` & interactive).
 * 2) If all frontier stages are already completed, falls back to the highest interactive stage (e.g. final boss).
 */
export function getMostAdvancedPlayableStageId(save: SaveData, world: WorldDef): string {
  if (!world.mapNodes.length) {
    return world.levels[0]?.stageId ?? 'gre_b1_01';
  }

  let bestFrontier: MapNodeDef | null = null;
  let bestInteractive: MapNodeDef | null = null;

  for (const node of world.mapNodes) {
    if (!isMapNodeInteractive(save, world, node)) continue;
    if (!bestInteractive || node.levelId > bestInteractive.levelId) {
      bestInteractive = node;
    }

    const prog = getStageProgress(save, node.stageId);
    const reachable = isStageReachableByPath(save, world, node.stageId);
    if (!prog?.completed && reachable) {
      if (!bestFrontier || node.levelId > bestFrontier.levelId) {
        bestFrontier = node;
      }
    }
  }

  if (bestFrontier) return bestFrontier.stageId;
  if (bestInteractive) return bestInteractive.stageId;
  return world.levels[0]?.stageId ?? 'gre_b1_01';
}
