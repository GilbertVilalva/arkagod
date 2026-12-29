import {
  BALL_SKINS,
  getOrbLevel,
  getPaddleLevel,
  isOrbUnlocked,
  isPaddleUnlocked,
  MAX_LOADOUT_LEVEL,
  PADDLE_SKINS,
} from './loadout';
import { DIVINE_POWERS, getPowerLevel } from './powers';
import type { WorldStats } from './storage';
import type { SaveData } from './types';

/**
 * Design tokens shared between TypeScript Hub logic and CSS custom properties
 * (--bg-abyss, --gold-rim, --gold-bright, --panel-dark, --badge-crimson).
 */
export const HUB_STYLE_TOKENS = {
  bgAbyss: '#0B132B',
  bgAbyssDeep: '#050916',
  panelDark: '#0D1932',
  panelMid: '#16294D',
  panelElevated: '#223E70',
  goldRim: '#C9A24D',
  goldBright: '#F3D58D',
  goldDeep: '#7B5416',
  badgeCrimson: '#E02424',
} as const;

export const PERIODIC_CHEST_STORAGE_KEY = 'godbreaker_periodic_chest_next_v1';
export const PERIODIC_CHEST_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24h cycle
export const PERIODIC_CHEST_REWARD_DRACHMAS = 75;

export interface PeriodicChestState {
  ready: boolean;
  label: string;
  remainingMs: number;
  rewardDrachmas: number;
  nextClaimAt: number;
}

export function formatPeriodicCountdown(remainingMs: number): string {
  const clamped = Math.max(0, Math.floor(remainingMs / 1000));
  if (clamped <= 0) return 'PRONTO';

  const days = Math.floor(clamped / 86400);
  const hours = Math.floor((clamped % 86400) / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export function getPeriodicChestState(nowMs: number = Date.now()): PeriodicChestState {
  let nextClaimAt = 0;
  try {
    const raw = window.localStorage.getItem(PERIODIC_CHEST_STORAGE_KEY);
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > 0) {
        nextClaimAt = parsed;
      }
    }
  } catch {
    // Ignore storage read restrictions
  }

  const remainingMs = Math.max(0, nextClaimAt - nowMs);
  const ready = remainingMs <= 0;
  return {
    ready,
    label: ready ? 'PRONTO' : formatPeriodicCountdown(remainingMs),
    remainingMs,
    rewardDrachmas: PERIODIC_CHEST_REWARD_DRACHMAS,
    nextClaimAt,
  };
}

export function claimPeriodicChest(nowMs: number = Date.now()): PeriodicChestState {
  const nextClaimAt = nowMs + PERIODIC_CHEST_COOLDOWN_MS;
  try {
    window.localStorage.setItem(PERIODIC_CHEST_STORAGE_KEY, String(nextClaimAt));
  } catch {
    // Ignore storage write restrictions
  }
  return {
    ready: false,
    label: formatPeriodicCountdown(PERIODIC_CHEST_COOLDOWN_MS),
    remainingMs: PERIODIC_CHEST_COOLDOWN_MS,
    rewardDrachmas: PERIODIC_CHEST_REWARD_DRACHMAS,
    nextClaimAt,
  };
}

export interface HubNotificationBadges {
  shop: number;
  heroes: number;
  missions: number;
}

/**
 * Computes live red notification badge counters from SaveData & current pantheon progress:
 * - heroes: unlocked boss paddles/orbs with an affordable upgrade ready
 * - shop: affordable drop upgrades available
 * - missions: completed pantheon milestones + claimable periodic chest indicator
 */
export function computeHubNotificationBadges(
  save: SaveData,
  worldStats: WorldStats,
  totalSubsInPantheon: number,
  chestReady: boolean
): HubNotificationBadges {
  let affordableHeroUpgrades = 0;
  for (const p of PADDLE_SKINS) {
    if (!p.upgradeable || !isPaddleUnlocked(save, p.id)) continue;
    const lvl = getPaddleLevel(save, p.id);
    if (lvl < MAX_LOADOUT_LEVEL) {
      const cost = p.upgradeCosts?.[lvl] ?? Infinity;
      if (save.drachmas >= cost) affordableHeroUpgrades += 1;
    }
  }
  for (const b of BALL_SKINS) {
    if (!b.upgradeable || !isOrbUnlocked(save, b.id)) continue;
    const lvl = getOrbLevel(save, b.id);
    if (lvl < MAX_LOADOUT_LEVEL) {
      const cost = b.upgradeCosts?.[lvl] ?? Infinity;
      if (save.drachmas >= cost) affordableHeroUpgrades += 1;
    }
  }

  let affordableShopUpgrades = 0;
  for (const def of DIVINE_POWERS) {
    const lvl = getPowerLevel(save, def.id);
    if (lvl < def.levels.length) {
      const cost = def.levels[lvl]?.cost ?? Infinity;
      if (save.drachmas >= cost) affordableShopUpgrades += 1;
    }
  }

  let missionSignals = chestReady ? 1 : 0;
  if (worldStats.bossDefeated) missionSignals += 1;
  if (totalSubsInPantheon > 0 && worldStats.subBossesDefeated >= totalSubsInPantheon) {
    missionSignals += 1;
  }

  return {
    shop: affordableShopUpgrades,
    heroes: affordableHeroUpgrades,
    missions: missionSignals,
  };
}

export function formatBadgeCount(count: number): string {
  if (count <= 0) return '';
  return count > 99 ? '99+' : String(count);
}
