/**
 * Rewarded Video Ad Service — 30-Second Extra Life Placement (AdSense H5 Games Ads / AdMob ready).
 *
 * Economy protection:
 * - Each rewarded ad runs for 30 seconds (`REWARDED_AD_DURATION_SECONDS = 30`).
 * - Capped at `MAX_VIDEO_REVIVES_PER_MATCH = 2` per phase attempt to preserve Dracma economy.
 *
 * How to connect Google AdSense H5 Games Ads later:
 * 1. Include the AdSense script in `index.html` and initialize `window.adsbygoogle` / `window.adBreak`.
 * 2. This module automatically detects `window.adBreak` when present and invokes a `reward` placement.
 * 3. For native Android builds (Capacitor), swap `showRewardedExtraLifeAd` to call
 *    `@capacitor-community/admob` (`AdMob.prepareRewardVideoAd` / `AdMob.showRewardVideoAd`).
 */

import { HADES_SUB_BOSS_CONFIG } from './hadesBoss';
import { IRIS_SUB_BOSS_CONFIG } from './irisBoss';
import { POSEIDON_SUB_BOSS_CONFIG } from './poseidonBoss';
import type { StageEncounterKind } from './types';

export const REWARDED_AD_DURATION_SECONDS = 30;
export const MAX_VIDEO_REVIVES_PER_MATCH = 2;

/**
 * Returns the maximum number of 30s rewarded video revives allowed in a match.
 * Sub-bosses (`gre_sub_iris`, `gre_sub_hades`, `gre_sub_poseidon`) strictly allow 1 rewarded ad before Game Over.
 */
export function getMaxVideoRevivesForStage(
  stageId: string,
  encounterKind?: StageEncounterKind
): number {
  if (stageId === IRIS_SUB_BOSS_CONFIG.stageId) {
    return IRIS_SUB_BOSS_CONFIG.monetization.maxVideoRevivesPerMatch;
  }
  if (stageId === HADES_SUB_BOSS_CONFIG.stageId) {
    return HADES_SUB_BOSS_CONFIG.monetization.maxVideoRevivesPerMatch;
  }
  if (stageId === POSEIDON_SUB_BOSS_CONFIG.stageId) {
    return POSEIDON_SUB_BOSS_CONFIG.monetization.maxVideoRevivesPerMatch;
  }
  if (encounterKind === 'sub_boss' || encounterKind === 'final_boss') {
    return 1;
  }
  return MAX_VIDEO_REVIVES_PER_MATCH;
}

export type RewardedAdResult =
  | { rewarded: true; provider: 'adsense' | 'simulated'; watchedSec?: number; adSpotId?: string }
  | {
      rewarded: false;
      reason: 'dismissed' | 'unavailable' | 'limit_reached';
      provider: 'adsense' | 'simulated';
      watchedSec?: number;
      adSpotId?: string;
    };

interface AdSenseBreakConfig {
  type: 'reward';
  name: string;
  beforeAd?: () => void;
  afterAd?: () => void;
  beforeReward?: (showAdFn: () => void) => void;
  adDismissed?: () => void;
  adViewed?: () => void;
  adBreakDone?: (placementInfo: { breakStatus: string }) => void;
}

declare global {
  interface Window {
    adBreak?: (config: AdSenseBreakConfig) => void;
  }
}

export interface RewardedAdHooks {
  onBeforeAd?: () => void;
  onAfterAd?: () => void;
  /** Mounts the simulated 30s ad player when AdSense/AdMob is not yet configured */
  mountSimulatedOverlay: (callbacks: {
    durationSeconds: number;
    onComplete: (meta?: { watchedSec?: number; adSpotId?: string }) => void;
    onCancel: (meta?: { watchedSec?: number; adSpotId?: string }) => void;
  }) => void;
}

export function isAdSenseConfigured(): boolean {
  return typeof window !== 'undefined' && typeof window.adBreak === 'function';
}

export function showRewardedExtraLifeAd(
  hooks: RewardedAdHooks,
  videoRevivesUsedInMatch = 0,
  maxVideoRevives = MAX_VIDEO_REVIVES_PER_MATCH
): Promise<RewardedAdResult> {
  if (videoRevivesUsedInMatch >= maxVideoRevives) {
    return Promise.resolve({
      rewarded: false,
      reason: 'limit_reached',
      provider: isAdSenseConfigured() ? 'adsense' : 'simulated',
    });
  }

  // 1) Production path: Google AdSense H5 Games Ads (`window.adBreak`)
  if (isAdSenseConfigured() && window.adBreak) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (result: RewardedAdResult) => {
        if (settled) return;
        settled = true;
        hooks.onAfterAd?.();
        resolve(result);
      };

      try {
        window.adBreak!({
          type: 'reward',
          name: 'extra_life_30s_revive',
          beforeAd: () => hooks.onBeforeAd?.(),
          afterAd: () => hooks.onAfterAd?.(),
          beforeReward: (showAdFn) => {
            showAdFn();
          },
          adViewed: () => {
            finish({ rewarded: true, provider: 'adsense' });
          },
          adDismissed: () => {
            finish({ rewarded: false, reason: 'dismissed', provider: 'adsense' });
          },
          adBreakDone: (info) => {
            if (!settled && info.breakStatus !== 'viewed') {
              finish({ rewarded: false, reason: 'unavailable', provider: 'adsense' });
            }
          },
        });
      } catch {
        finish({ rewarded: false, reason: 'unavailable', provider: 'adsense' });
      }
    });
  }

  // 2) Simulated 30-second Rewarded Video Ad flow (ready to swap with AdSense/AdMob)
  return new Promise((resolve) => {
    let settled = false;
    hooks.onBeforeAd?.();

    hooks.mountSimulatedOverlay({
      durationSeconds: REWARDED_AD_DURATION_SECONDS,
      onComplete: (meta) => {
        if (settled) return;
        settled = true;
        hooks.onAfterAd?.();
        resolve({
          rewarded: true,
          provider: 'simulated',
          watchedSec: meta?.watchedSec ?? REWARDED_AD_DURATION_SECONDS,
          adSpotId: meta?.adSpotId,
        });
      },
      onCancel: (meta) => {
        if (settled) return;
        settled = true;
        hooks.onAfterAd?.();
        resolve({
          rewarded: false,
          reason: 'dismissed',
          provider: 'simulated',
          watchedSec: meta?.watchedSec,
          adSpotId: meta?.adSpotId,
        });
      },
    });
  });
}

/**
 * Rewarded 30-second video ad placement to double stage Drachmas collected on victory.
 */
export function showRewardedDoubleLootAd(hooks: RewardedAdHooks): Promise<RewardedAdResult> {
  if (isAdSenseConfigured() && window.adBreak) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (result: RewardedAdResult) => {
        if (settled) return;
        settled = true;
        hooks.onAfterAd?.();
        resolve(result);
      };

      try {
        window.adBreak!({
          type: 'reward',
          name: 'double_stage_loot_30s',
          beforeAd: () => hooks.onBeforeAd?.(),
          afterAd: () => hooks.onAfterAd?.(),
          beforeReward: (showAdFn) => {
            showAdFn();
          },
          adViewed: () => {
            finish({ rewarded: true, provider: 'adsense' });
          },
          adDismissed: () => {
            finish({ rewarded: false, reason: 'dismissed', provider: 'adsense' });
          },
          adBreakDone: (info) => {
            if (!settled && info.breakStatus !== 'viewed') {
              finish({ rewarded: false, reason: 'unavailable', provider: 'adsense' });
            }
          },
        });
      } catch {
        finish({ rewarded: false, reason: 'unavailable', provider: 'adsense' });
      }
    });
  }

  return new Promise((resolve) => {
    let settled = false;
    hooks.onBeforeAd?.();

    hooks.mountSimulatedOverlay({
      durationSeconds: REWARDED_AD_DURATION_SECONDS,
      onComplete: (meta) => {
        if (settled) return;
        settled = true;
        hooks.onAfterAd?.();
        resolve({
          rewarded: true,
          provider: 'simulated',
          watchedSec: meta?.watchedSec ?? REWARDED_AD_DURATION_SECONDS,
          adSpotId: meta?.adSpotId,
        });
      },
      onCancel: (meta) => {
        if (settled) return;
        settled = true;
        hooks.onAfterAd?.();
        resolve({
          rewarded: false,
          reason: 'dismissed',
          provider: 'simulated',
          watchedSec: meta?.watchedSec,
          adSpotId: meta?.adSpotId,
        });
      },
    });
  });
}
