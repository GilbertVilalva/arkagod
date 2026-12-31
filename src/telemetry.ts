import type { GodThemeId, StageEncounterKind } from './types';

export type StageTelemetryOutcome = 'win' | 'loss' | 'quit';

export type ReviveTelemetryAction =
  | 'video_started'
  | 'video_completed'
  | 'video_cancelled'
  | 'double_gold_video_started'
  | 'double_gold_video_completed'
  | 'double_gold_video_cancelled'
  | 'life_bought'
  | 'revive_declined';

export type RewardedVideoPlacement = 'extra_life' | 'double_gold';

export interface StageTelemetryEvent {
  stageId: string;
  worldId: GodThemeId;
  levelName: string;
  encounterKind: StageEncounterKind;
  outcome: StageTelemetryOutcome;
  durationSec: number;
  stars: number;
  livesLeft: number;
  positiveDropsSpawned: number;
  atroposHits: number;
  videoRevivesUsed?: number;
  boughtLivesUsed?: number;
  drachmasSpentOnLives?: number;
  drachmasEarned?: number;
  abyssTier?: number;
  abyssDepthMeters?: number;
  deviceId: string;
  timestamp: string;
}

export interface ReviveTelemetryEvent {
  action: ReviveTelemetryAction;
  rewardPlacement?: RewardedVideoPlacement;
  stageId: string;
  worldId: GodThemeId;
  levelName: string;
  encounterKind: StageEncounterKind;
  drachmasCost: number;
  /** Extra Drachmas awarded when completing a 2x gold rewarded video */
  drachmasBonus?: number;
  drachmasBefore: number;
  drachmasAfter: number;
  watchedSec?: number;
  adSpotId?: string;
  videoRevivesUsedInRun: number;
  boughtLivesUsedInRun: number;
  gameOverVisit: number;
  deviceId: string;
  timestamp: string;
}

const DEVICE_ID_KEY = 'godbreaker_telemetry_device_v1';

function getOrCreateDeviceId(): string {
  try {
    if (typeof localStorage === 'undefined') return 'anon';
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = `dev_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return 'anon';
  }
}

function isLocalTelemetryEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  // Strictly active on Vite dev server / local HTTP hosts (zero noise in native Android APK!)
  if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') {
    return false;
  }
  const metaEnv = (import.meta as unknown as { env?: { DEV?: boolean } }).env;
  if (metaEnv?.DEV) return true;
  const host = window.location.hostname;
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.startsWith('192.168.') ||
    host.startsWith('10.')
  );
}

function postTelemetryJson(endpoint: string, payload: unknown): void {
  try {
    const body = JSON.stringify(payload);
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      if (navigator.sendBeacon(endpoint, blob)) {
        return;
      }
    }
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Ignore telemetry transport errors
  }
}

/**
 * Fire-and-forget stage run telemetry for local playtesting (`localhost` / LAN Wi-Fi).
 * Never blocks the main loop and silently ignores network errors.
 */
export function reportStageTelemetry(
  payload: Omit<StageTelemetryEvent, 'deviceId' | 'timestamp'>
): void {
  if (!isLocalTelemetryEnabled()) return;
  if (!Number.isFinite(payload.durationSec) || payload.durationSec < 0.5) return;

  const event: StageTelemetryEvent = {
    ...payload,
    durationSec: Number(payload.durationSec.toFixed(1)),
    deviceId: getOrCreateDeviceId(),
    timestamp: new Date().toISOString(),
  };

  postTelemetryJson('/api/telemetry', event);
}

/**
 * Fire-and-forget monetization / revive telemetry for the 30s Rewarded Video POC
 * and paid Drachma extra-life economy testing.
 */
export function reportReviveTelemetry(
  payload: Omit<ReviveTelemetryEvent, 'deviceId' | 'timestamp'>
): void {
  if (!isLocalTelemetryEnabled()) return;

  const event: ReviveTelemetryEvent = {
    ...payload,
    watchedSec:
      typeof payload.watchedSec === 'number' && Number.isFinite(payload.watchedSec)
        ? Number(payload.watchedSec.toFixed(1))
        : undefined,
    deviceId: getOrCreateDeviceId(),
    timestamp: new Date().toISOString(),
  };

  postTelemetryJson('/api/telemetry/revive', event);
}
