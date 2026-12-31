import type { GodThemeId, StageEncounterKind } from './types';

export type StageTelemetryOutcome = 'win' | 'loss' | 'quit';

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
  abyssTier?: number;
  abyssDepthMeters?: number;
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

  try {
    const body = JSON.stringify(event);
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      if (navigator.sendBeacon('/api/telemetry', blob)) {
        return;
      }
    }
    fetch('/api/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Ignore telemetry transport errors
  }
}
