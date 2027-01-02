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
  runId?: string;
  sessionId?: string;
  platform?: string;
  developerMode?: boolean;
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
  sessionId?: string;
  platform?: string;
  developerMode?: boolean;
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
let cachedSessionId: string | null = null;
let telemetryDeveloperMode = false;

export function setTelemetryDeveloperMode(enabled: boolean): void {
  telemetryDeveloperMode = Boolean(enabled);
}

export function isTelemetryDeveloperMode(): boolean {
  return telemetryDeveloperMode;
}

export function setTelemetryDeviceId(deviceId: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const clean = deviceId.trim();
    if (clean) {
      localStorage.setItem(DEVICE_ID_KEY, clean);
    }
  } catch {
    // Ignore storage restrictions
  }
}

let backupTimer: number | null = null;
let pendingBackupSave: unknown = null;

/**
 * Debounced local-server save backup (dev/LAN only, zero impact on native APK).
 * Prevents testers from ever losing progress again if the Wi-Fi DHCP IP changes!
 */
export function scheduleLocalSaveBackup(saveData: unknown): void {
  if (!isLocalTelemetryEnabled()) return;
  pendingBackupSave = saveData;
  if (backupTimer !== null) return;
  backupTimer = window.setTimeout(() => {
    backupTimer = null;
    const snapshot = pendingBackupSave;
    pendingBackupSave = null;
    if (!snapshot) return;
    postTelemetryJson('/api/telemetry/save-backup', {
      deviceId: getOrCreateDeviceId(),
      savedAt: new Date().toISOString(),
      save: snapshot,
    });
  }, 1500);
}

export function getOrCreateDeviceId(): string {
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

function getSessionId(): string {
  if (!cachedSessionId) {
    cachedSessionId = `ses_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }
  return cachedSessionId;
}

function detectShortPlatform(): string {
  if (typeof navigator === 'undefined') return 'Web';
  const ua = navigator.userAgent || '';
  if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad';
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Mac OS X/i.test(ua)) return 'macOS';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Web';
}

function isLocalTelemetryEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  // Strictly active on HTTP(S) web/dev/LAN hosts (never fires in capacitor:// or file:// native APKs)
  const proto = window.location.protocol;
  if (proto !== 'http:' && proto !== 'https:') {
    return false;
  }
  const metaEnv = (import.meta as unknown as { env?: { DEV?: boolean } }).env;
  if (metaEnv?.DEV) return true;
  const host = window.location.hostname;
  const port = window.location.port;
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.startsWith('192.168.') ||
    host.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    port === '5173' ||
    port === '4173'
  );
}

/**
 * Reliable fire-and-forget JSON POST across Chrome, Safari iOS, Android WebView, and LAN Wi-Fi.
 * Uses `fetch(..., { keepalive: true })` as primary transport (avoids iOS Safari `sendBeacon`
 * JSON-Blob silent drops), falling back to `sendBeacon` only on transport failure.
 */
function postTelemetryJson(endpoint: string, payload: unknown): void {
  try {
    const body = JSON.stringify(payload);
    if (typeof fetch === 'function') {
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
        cache: 'no-store',
      }).catch(() => {
        try {
          if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
            navigator.sendBeacon(endpoint, new Blob([body], { type: 'text/plain;charset=UTF-8' }));
          }
        } catch {
          // Ignore fallback errors
        }
      });
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      navigator.sendBeacon(endpoint, new Blob([body], { type: 'text/plain;charset=UTF-8' }));
    }
  } catch {
    // Ignore telemetry transport errors
  }
}

/**
 * Fire-and-forget stage run telemetry for local playtesting (`localhost` / LAN Wi-Fi).
 * Never blocks the main loop and silently ignores network errors.
 */
export function reportStageTelemetry(
  payload: Omit<StageTelemetryEvent, 'deviceId' | 'timestamp' | 'sessionId' | 'platform' | 'developerMode'>
): void {
  if (!isLocalTelemetryEnabled()) return;
  if (!Number.isFinite(payload.durationSec) || payload.durationSec < 0.5) return;

  const event: StageTelemetryEvent = {
    ...payload,
    runId: payload.runId ?? `run_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    sessionId: getSessionId(),
    platform: detectShortPlatform(),
    developerMode: telemetryDeveloperMode,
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
  payload: Omit<ReviveTelemetryEvent, 'deviceId' | 'timestamp' | 'sessionId' | 'platform' | 'developerMode'>
): void {
  if (!isLocalTelemetryEnabled()) return;

  const event: ReviveTelemetryEvent = {
    ...payload,
    sessionId: getSessionId(),
    platform: detectShortPlatform(),
    developerMode: telemetryDeveloperMode,
    watchedSec:
      typeof payload.watchedSec === 'number' && Number.isFinite(payload.watchedSec)
        ? Number(payload.watchedSec.toFixed(1))
        : undefined,
    deviceId: getOrCreateDeviceId(),
    timestamp: new Date().toISOString(),
  };

  postTelemetryJson('/api/telemetry/revive', event);
}
