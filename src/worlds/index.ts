import pantheonsData from '../data/pantheons.json';
import type { GodThemeId, PantheonBlockDef, PantheonThemeConfig, WorldDef } from '../types';
import { AETHEL_WORLD } from './aethel';
import { MESOPOTAMIA_WORLD } from './mesopotamia';
import { ZEUS_WORLD } from './zeus';

function buildPreviewPantheon(raw: (typeof pantheonsData.pantheons)[number]): WorldDef {
  const blocks: PantheonBlockDef[] = raw.blocks.map((b) => {
    const count = Math.max(1, b.phaseRange[1] - b.phaseRange[0] + 1);
    return {
      blockIndex: b.blockIndex,
      blockId: b.blockId,
      name: b.name,
      phaseRange: b.phaseRange as [number, number],
      subBoss: b.subBoss ?? null,
      stageIds: [
        ...Array.from({ length: count }, (_, i) => `${b.blockId}_${String(i + 1).padStart(2, '0')}`),
        ...(b.subBoss ? [b.subBoss.stageId] : []),
        ...(b.blockIndex === raw.blocks.length ? [raw.finalBossId] : []),
      ],
    };
  });
  const totalPhases = blocks.reduce((sum, b) => sum + (b.phaseRange[1] - b.phaseRange[0] + 1), 0);

  return {
    id: raw.id as GodThemeId,
    order: raw.order,
    waveType: raw.waveType as 'high_fame' | 'niche_discovery',
    fameTier: raw.fameTier,
    role: raw.role,
    name: raw.name,
    shortName: raw.shortName,
    godName: '???',
    finalBossId: raw.finalBossId,
    finalBossName: '???',
    finalBossTitle: 'Encontro Final • Classificado',
    title: `Panteão ${raw.order} — ${raw.name}`,
    description: `${raw.role}. ${totalPhases} fases em 5 blocos + 4 Subchefes e Encontro Final (Classificado).`,
    hazardSummary: 'Portal selado • Em breve.',
    accentColor: raw.theme.accent,
    playable: false,
    unlockAfterWorldId: raw.unlockAfterPantheonId as GodThemeId | undefined,
    arenaImage: raw.arenaImage,
    portraitImage: raw.portraitImage,
    mapBgImage: raw.mapBgImage,
    theme: raw.theme as PantheonThemeConfig,
    blocks,
    mapHeight: 900,
    introDialogues: [],
    defeatDialogues: [],
    mapNodes: [],
    levels: [],
  };
}

export const WORLDS: WorldDef[] = pantheonsData.pantheons.map((p) =>
  p.id === 'greece'
    ? ZEUS_WORLD
    : p.id === 'mesopotamia'
      ? MESOPOTAMIA_WORLD
      : p.id === 'aethel'
        ? AETHEL_WORLD
        : buildPreviewPantheon(p)
);

export function getWorld(worldId: GodThemeId): WorldDef {
  return WORLDS.find((w) => w.id === worldId) ?? ZEUS_WORLD;
}

export function getPantheonTheme(worldId: GodThemeId): PantheonThemeConfig {
  return getWorld(worldId).theme;
}

export const PROGRESSION_RULES = pantheonsData.progressionRule;
