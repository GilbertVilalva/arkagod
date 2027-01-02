import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Connect, Plugin } from 'vite';

interface TelemetryRunEvent {
  runId?: string;
  sessionId?: string;
  platform?: string;
  developerMode: boolean;
  stageId: string;
  worldId: string;
  levelName: string;
  encounterKind: string;
  outcome: 'win' | 'loss' | 'quit';
  durationSec: number;
  stars: number;
  livesLeft: number;
  positiveDropsSpawned: number;
  atroposHits: number;
  videoRevivesUsed: number;
  boughtLivesUsed: number;
  drachmasSpentOnLives: number;
  drachmasEarned: number;
  abyssTier?: number;
  abyssDepthMeters?: number;
  deviceId: string;
  timestamp: string;
}

type ReviveAction =
  | 'video_started'
  | 'video_completed'
  | 'video_cancelled'
  | 'double_gold_video_started'
  | 'double_gold_video_completed'
  | 'double_gold_video_cancelled'
  | 'life_bought'
  | 'revive_declined';

type RewardPlacement = 'extra_life' | 'double_gold';

interface ReviveTelemetryRow {
  sessionId?: string;
  platform?: string;
  developerMode: boolean;
  action: ReviveAction;
  rewardPlacement: RewardPlacement;
  stageId: string;
  worldId: string;
  levelName: string;
  encounterKind: string;
  drachmasCost: number;
  drachmasBonus: number;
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

interface StageAggregateRow {
  stageId: string;
  worldId: string;
  levelName: string;
  encounterKind: string;
  attempts: number;
  wins: number;
  losses: number;
  quits: number;
  winRatePct: number;
  avgSec: number;
  avgWinSec: number | null;
  minSec: number;
  medianSec: number;
  maxSec: number;
  avgStars: number;
  avgPositiveDrops: number;
  avgAtroposHits: number;
  totalVideoRevives: number;
  totalLivesBought: number;
  avgDrachmasEarned: number;
  uniqueDevices: number;
  lastPlayedAt: string;
}

interface TelemetryInsight {
  severity: 'good' | 'warn' | 'alert' | 'info';
  icon: string;
  title: string;
  detail: string;
}

interface AbyssSummaryBlock {
  runs: number;
  avgSec: number;
  bestSec: number;
  avgDepthMeters: number;
  bestDepthMeters: number;
  totalDrachmasEarned: number;
  avgDrachmasEarned: number;
  recentRuns: Array<{
    timestamp: string;
    deviceId: string;
    durationSec: number;
    depthMeters: number;
    drachmasEarned: number;
    outcome: string;
  }>;
}

interface MonetizationBlock {
  uniquePlayers: number;
  videosStarted: number;
  videosCompleted: number;
  videosCancelled: number;
  videoCompletionRatePct: number;
  avgVideosPerPlayer: number;
  avgVideosPerRun: number;
  avgWatchedSecOnCancel: number;
  doubleGoldVideosStarted: number;
  doubleGoldVideosCompleted: number;
  doubleGoldVideosCancelled: number;
  doubleGoldCompletionRatePct: number;
  doubleGoldWinAdoptionPct: number;
  avgDoubleGoldVideosPerPlayer: number;
  totalDoubleGoldDrachmas: number;
  avgDoubleGoldWatchedSecOnCancel: number;
  livesBought: number;
  avgLivesBoughtPerPlayer: number;
  avgLivesBoughtPerRun: number;
  totalDrachmasSpentOnLives: number;
  avgDrachmasSpentPerPlayer: number;
  revivesDeclined: number;
  reviveDecisionTotal: number;
  reviveConversionPct: number;
  topVideoStages: Array<{
    stageId: string;
    levelName: string;
    worldId: string;
    extraLifeVideos: number;
    doubleGoldVideos: number;
    livesBought: number;
    declined: number;
  }>;
  recentReviveEvents: ReviveTelemetryRow[];
}

interface TimelineItem {
  kind: 'run' | 'revive';
  developerMode: boolean;
  timestamp: string;
  deviceId: string;
  stageId: string;
  levelName: string;
  worldId: string;
  summary: string;
  badge: string;
  badgeTone: 'ok' | 'warn' | 'bad' | 'info' | 'gold';
  meta: string;
}

interface ScopedScopeAnalytics {
  scopeId: string;
  label: string;
  platform: string;
  firstSeenAt: string;
  lastActiveAt: string;
  sessionCount: number;
  totalPlayTimeSec: number;
  summary: {
    totalRuns: number;
    campaignRuns: number;
    abyssRuns: number;
    wins: number;
    losses: number;
    quits: number;
    winRatePct: number;
    uniqueDevices: number;
    totalStagesPlayed: number;
    overallAvgSec: number;
    campaignAvgSec: number;
    campaignAvgWinSec: number | null;
    campaignMedianSec: number;
    avgStarsOnWin: number;
    totalDrachmasEarned: number;
    avgDrachmasPerRun: number;
    furthestStageId: string | null;
    furthestStageName: string | null;
    hardestStageId: string | null;
    hardestStageName: string | null;
    longestStageId: string | null;
    longestStageName: string | null;
    longestStageAvgSec: number;
    totalAtroposHits: number;
    avgPositiveDrops: number;
  };
  monetization: MonetizationBlock;
  abyss: AbyssSummaryBlock;
  stages: StageAggregateRow[];
  insights: TelemetryInsight[];
  timeline: TimelineItem[];
}

const VALID_REVIVE_ACTIONS = new Set<ReviveAction>([
  'video_started',
  'video_completed',
  'video_cancelled',
  'double_gold_video_started',
  'double_gold_video_completed',
  'double_gold_video_cancelled',
  'life_bought',
  'revive_declined',
]);

/** Repairs legacy UTF-8-as-Latin1 mojibake (e.g. "MÃ¡rmore" -> "Mármore"). */
function fixMojibake(input: string): string {
  if (!input || !/[ÃÂâ]/.test(input)) return input;
  try {
    const repaired = Buffer.from(input, 'latin1').toString('utf8');
    if (repaired && !repaired.includes('\uFFFD')) {
      return repaired;
    }
  } catch {
    // Keep original if conversion fails
  }
  return input;
}

function isAbyssRun(ev: { stageId: string; abyssTier?: number; abyssDepthMeters?: number }): boolean {
  return (
    ev.stageId === 'abyss_infinite' ||
    ev.stageId.startsWith('abyss_') ||
    typeof ev.abyssDepthMeters === 'number'
  );
}

function normalizeReviveRow(parsed: Partial<ReviveTelemetryRow>): ReviveTelemetryRow | null {
  if (
    !parsed.action ||
    !VALID_REVIVE_ACTIONS.has(parsed.action) ||
    typeof parsed.stageId !== 'string'
  ) {
    return null;
  }
  let action = parsed.action;
  const isLegacyDoubleGold =
    parsed.rewardPlacement === 'double_gold' ||
    (Number(parsed.gameOverVisit ?? 1) === 0 &&
      (action === 'video_started' || action === 'video_completed' || action === 'video_cancelled'));
  if (isLegacyDoubleGold) {
    if (action === 'video_started') action = 'double_gold_video_started';
    else if (action === 'video_completed') action = 'double_gold_video_completed';
    else if (action === 'video_cancelled') action = 'double_gold_video_cancelled';
  }
  const rewardPlacement: RewardPlacement = action.startsWith('double_gold_')
    ? 'double_gold'
    : 'extra_life';
  const before = Number(parsed.drachmasBefore ?? 0);
  const after = Number(parsed.drachmasAfter ?? 0);
  const inferredBonus =
    rewardPlacement === 'double_gold'
      ? Number(parsed.drachmasBonus ?? Math.max(0, after - before))
      : 0;

  return {
    sessionId: typeof parsed.sessionId === 'string' ? parsed.sessionId : undefined,
    platform: typeof parsed.platform === 'string' ? parsed.platform : undefined,
    developerMode: Boolean(parsed.developerMode),
    action,
    rewardPlacement,
    stageId: parsed.stageId,
    worldId: String(parsed.worldId ?? 'greece'),
    levelName: fixMojibake(String(parsed.levelName ?? parsed.stageId)),
    encounterKind: String(parsed.encounterKind ?? 'phase'),
    drachmasCost: Number(parsed.drachmasCost ?? 0),
    drachmasBonus: Math.max(0, inferredBonus),
    drachmasBefore: before,
    drachmasAfter: after,
    watchedSec:
      typeof parsed.watchedSec === 'number' && Number.isFinite(parsed.watchedSec)
        ? parsed.watchedSec
        : undefined,
    adSpotId: typeof parsed.adSpotId === 'string' ? parsed.adSpotId : undefined,
    videoRevivesUsedInRun: Number(parsed.videoRevivesUsedInRun ?? 0),
    boughtLivesUsedInRun: Number(parsed.boughtLivesUsedInRun ?? 0),
    gameOverVisit: Number(parsed.gameOverVisit ?? 1),
    deviceId: String(parsed.deviceId ?? 'anon'),
    timestamp: String(parsed.timestamp ?? ''),
  };
}

function getTelemetryFilePath(rootDir: string): string {
  return path.join(rootDir, 'telemetry', 'stage-runs.jsonl');
}

function getReviveFilePath(rootDir: string): string {
  return path.join(rootDir, 'telemetry', 'revive-events.jsonl');
}

function getLabelsFilePath(rootDir: string): string {
  return path.join(rootDir, 'telemetry', 'player-labels.json');
}

function getSavesDirPath(rootDir: string): string {
  return path.join(rootDir, 'telemetry', 'saves');
}

function sanitizeDeviceIdForFile(deviceId: string): string {
  return deviceId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
}

/**
 * Reconstructs a full SaveData payload for a given `deviceId`:
 * 1) Uses exact full JSON backup in `telemetry/saves/<deviceId>.json` if available.
 * 2) Otherwise reconstructs every cleared stage, star count, boss defeat, Abyss records,
 *    and last known Drachma balance directly from `stage-runs.jsonl` + `revive-events.jsonl`!
 */
function buildRestorableSaveForDevice(
  rootDir: string,
  deviceId: string
): {
  source: 'backup' | 'telemetry';
  deviceId: string;
  save: Record<string, unknown>;
  summary: { stagesWon: number; stars: number; drachmas: number; abyssBestM: number };
} | null {
  const safeId = sanitizeDeviceIdForFile(deviceId);
  if (!safeId) return null;

  const backupPath = path.join(getSavesDirPath(rootDir), `${safeId}.json`);
  if (fs.existsSync(backupPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(backupPath, 'utf8')) as {
        save?: Record<string, unknown>;
      };
      if (parsed.save && typeof parsed.save === 'object') {
        const stagesObj = (parsed.save.stages as Record<string, { completed?: boolean; stars?: number }>) ?? {};
        const wonVals = Object.values(stagesObj).filter((v) => v?.completed);
        const stars = wonVals.reduce((s, v) => s + Number(v?.stars ?? 0), 0);
        const drachmas = Number(parsed.save.drachmas ?? 0);
        const abyssStats = parsed.save.abyssStats as { bestDepthMeters?: number } | undefined;
        return {
          source: 'backup',
          deviceId: safeId,
          save: parsed.save,
          summary: {
            stagesWon: wonVals.length,
            stars,
            drachmas,
            abyssBestM: Number(abyssStats?.bestDepthMeters ?? 0),
          },
        };
      }
    } catch {
      // Fall through to telemetry reconstruction
    }
  }

  const allRuns = readAllEvents(getTelemetryFilePath(rootDir)).filter((e) => e.deviceId === safeId);
  const allRevs = readAllReviveEvents(getReviveFilePath(rootDir)).filter((r) => r.deviceId === safeId);
  if (allRuns.length === 0 && allRevs.length === 0) return null;

  const stages: Record<string, { completed: boolean; stars: number; bestScore: number }> = {};
  const seenDomainIntros: Record<string, boolean> = {};
  let maxBlockInWorld: Record<string, number> = {};

  for (const run of allRuns) {
    seenDomainIntros[run.worldId] = true;
    if (isAbyssRun(run)) continue;
    if (run.outcome === 'win') {
      const prev = stages[run.stageId];
      stages[run.stageId] = {
        completed: true,
        stars: Math.max(prev?.stars ?? 0, Math.max(1, Math.min(3, Math.round(run.stars || 1)))),
        bestScore: Math.max(prev?.bestScore ?? 0, Math.round(run.drachmasEarned || 0)),
      };
      const bMatch = run.stageId.match(/^([a-z]+)_b(\d+)_(\d+)$/);
      if (bMatch) {
        const key = bMatch[1];
        const blockNum = Number(bMatch[2]);
        maxBlockInWorld[key] = Math.max(maxBlockInWorld[key] ?? 0, blockNum);
      }
    }
  }

  // Last known Drachma balance: take latest revive-event `drachmasAfter` + any runs after it
  const lastRev = allRevs[allRevs.length - 1];
  let drachmas = 0;
  if (lastRev) {
    const baseBal = Number(lastRev.drachmasAfter ?? lastRev.drachmasBefore ?? 0);
    const earnedAfter = allRuns
      .filter((r) => r.timestamp > lastRev.timestamp)
      .reduce((s, r) => s + Math.max(0, r.drachmasEarned || 0), 0);
    drachmas = Math.max(0, Math.round(baseBal + earnedAfter));
  } else {
    drachmas = Math.max(
      0,
      Math.round(
        allRuns.reduce(
          (s, r) => s + Math.max(0, r.drachmasEarned || 0) - Math.max(0, r.drachmasSpentOnLives || 0),
          0
        )
      )
    );
  }

  // Abyss records
  const abyssRuns = allRuns.filter((r) => isAbyssRun(r));
  const bestDepthMeters =
    abyssRuns.length > 0 ? Math.max(...abyssRuns.map((r) => r.abyssDepthMeters ?? 0)) : 0;
  const totalDepthMeters = abyssRuns.reduce((s, r) => s + (r.abyssDepthMeters ?? 0), 0);
  const bestDurationSec =
    abyssRuns.length > 0 ? Math.max(...abyssRuns.map((r) => r.durationSec)) : 0;
  const totalDurationSec = abyssRuns.reduce((s, r) => s + r.durationSec, 0);
  const bestDrachmasInRun =
    abyssRuns.length > 0 ? Math.max(...abyssRuns.map((r) => r.drachmasEarned ?? 0)) : 0;
  const totalDrachmasEarned = abyssRuns.reduce((s, r) => s + (r.drachmasEarned ?? 0), 0);

  const stageVals = Object.values(stages);
  const totalStars = stageVals.reduce((s, v) => s + v.stars, 0);

  const savePayload: Record<string, unknown> = {
    schemaVersion: '2.0.0',
    economyResetVersion: 'real_economy_v1',
    stages,
    seenDomainIntros,
    drachmas,
    persistentLives: 3,
    lastLifeRegenAt: null,
    abyssBestWaveByTier: bestDepthMeters > 0 ? { 1: bestDepthMeters } : {},
    abyssStats:
      abyssRuns.length > 0
        ? {
            totalRuns: abyssRuns.length,
            bestDepthMeters,
            totalDepthMeters,
            bestDurationSec: Math.round(bestDurationSec),
            totalDurationSec: Math.round(totalDurationSec),
            bestBossesInRun: 0,
            totalBossesDefeated: 0,
            bestDrachmasInRun,
            totalDrachmasEarned,
            recentRuns: abyssRuns
              .slice(-5)
              .reverse()
              .map((r) => ({
                depthMeters: r.abyssDepthMeters ?? 0,
                durationSec: Math.round(r.durationSec),
                bossesDefeated: 0,
                drachmasEarned: r.drachmasEarned ?? 0,
                goldMultiplier: 1,
                timestamp: r.timestamp,
              })),
          }
        : undefined,
  };

  return {
    source: 'telemetry',
    deviceId: safeId,
    save: savePayload,
    summary: {
      stagesWon: stageVals.length,
      stars: totalStars,
      drachmas,
      abyssBestM: bestDepthMeters,
    },
  };
}

function readPlayerLabels(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) return {};
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && v.trim()) {
        out[k] = v.trim().slice(0, 40);
      }
    }
    return out;
  } catch {
    return {};
  }
}

function savePlayerLabel(filePath: string, deviceId: string, label: string): Record<string, string> {
  const labels = readPlayerLabels(filePath);
  const clean = label.trim().slice(0, 40);
  if (clean) {
    labels[deviceId] = clean;
  } else {
    delete labels[deviceId];
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(labels, null, 2), 'utf8');
  return labels;
}

function safeAppendJsonLine(filePath: string, payload: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const line = `${JSON.stringify(payload)}\n`;
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      fs.appendFileSync(filePath, line, 'utf8');
      return;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

function readAllEvents(filePath: string): TelemetryRunEvent[] {
  if (!fs.existsSync(filePath)) return [];
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/);
  const events: TelemetryRunEvent[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed) as Partial<TelemetryRunEvent>;
      if (
        typeof parsed.stageId === 'string' &&
        typeof parsed.durationSec === 'number' &&
        Number.isFinite(parsed.durationSec)
      ) {
        events.push({
          runId: typeof parsed.runId === 'string' ? parsed.runId : undefined,
          sessionId: typeof parsed.sessionId === 'string' ? parsed.sessionId : undefined,
          platform: typeof parsed.platform === 'string' ? parsed.platform : undefined,
          developerMode: Boolean(parsed.developerMode),
          stageId: parsed.stageId,
          worldId: String(parsed.worldId ?? 'greece'),
          levelName: fixMojibake(String(parsed.levelName ?? parsed.stageId)),
          encounterKind: String(parsed.encounterKind ?? 'phase'),
          outcome: parsed.outcome === 'win' || parsed.outcome === 'loss' ? parsed.outcome : 'quit',
          durationSec: Math.max(0, parsed.durationSec),
          stars: Number(parsed.stars ?? 0),
          livesLeft: Number(parsed.livesLeft ?? 0),
          positiveDropsSpawned: Number(parsed.positiveDropsSpawned ?? 0),
          atroposHits: Number(parsed.atroposHits ?? 0),
          videoRevivesUsed: Number(parsed.videoRevivesUsed ?? 0),
          boughtLivesUsed: Number(parsed.boughtLivesUsed ?? 0),
          drachmasSpentOnLives: Number(parsed.drachmasSpentOnLives ?? 0),
          drachmasEarned: Number(parsed.drachmasEarned ?? 0),
          abyssTier: typeof parsed.abyssTier === 'number' ? parsed.abyssTier : undefined,
          abyssDepthMeters:
            typeof parsed.abyssDepthMeters === 'number' ? parsed.abyssDepthMeters : undefined,
          deviceId: String(parsed.deviceId ?? 'anon'),
          timestamp: String(parsed.timestamp ?? ''),
        });
      }
    } catch {
      // Skip malformed line
    }
  }
  return events;
}

function readAllReviveEvents(filePath: string): ReviveTelemetryRow[] {
  if (!fs.existsSync(filePath)) return [];
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/);
  const events: ReviveTelemetryRow[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed) as Partial<ReviveTelemetryRow>;
      const row = normalizeReviveRow(parsed);
      if (row) events.push(row);
    } catch {
      // Skip malformed line
    }
  }
  return events;
}

function calcMedian(sortedNums: number[]): number {
  if (sortedNums.length === 0) return 0;
  const mid = Math.floor(sortedNums.length / 2);
  if (sortedNums.length % 2 === 1) return sortedNums[mid];
  return (sortedNums[mid - 1] + sortedNums[mid]) / 2;
}

function countSessionsByGap(timestamps: string[]): number {
  const times = timestamps
    .map((t) => Date.parse(t))
    .filter((ms) => Number.isFinite(ms))
    .sort((a, b) => a - b);
  if (times.length === 0) return 0;
  let sessions = 1;
  const SESSION_GAP_MS = 30 * 60 * 1000;
  for (let i = 1; i < times.length; i++) {
    if (times[i] - times[i - 1] > SESSION_GAP_MS) {
      sessions += 1;
    }
  }
  return sessions;
}

function stageOrderScore(stageId: string): number {
  const worldWeight = stageId.startsWith('aet_')
    ? 2000
    : stageId.startsWith('mes_')
      ? 1000
      : stageId.startsWith('gre_')
        ? 0
        : -100;
  if (stageId.includes('boss_final')) return worldWeight + 999;
  const subMatch = stageId.match(/sub_(\d+)/);
  if (subMatch) return worldWeight + Number(subMatch[1]) * 100 + 90;
  const bMatch = stageId.match(/b(\d+)_(\d+)/);
  if (bMatch) return worldWeight + Number(bMatch[1]) * 100 + Number(bMatch[2]);
  return worldWeight;
}

function fmtShortSec(sec: number): string {
  const s = Math.round(sec);
  if (s < 60) return `${sec.toFixed(1)}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}m${String(r).padStart(2, '0')}s`;
}

function describeReviveAction(act: ReviveAction): {
  label: string;
  tone: 'ok' | 'warn' | 'bad' | 'info' | 'gold';
} {
  if (act === 'video_completed') return { label: '🎬 Vídeo +1 ♥ Completo', tone: 'ok' };
  if (act === 'video_started') return { label: '▶ Vídeo +1 ♥ Iniciado', tone: 'info' };
  if (act === 'video_cancelled') return { label: '⏹ Vídeo +1 ♥ Cancelado', tone: 'bad' };
  if (act === 'double_gold_video_completed') return { label: '💰 Vídeo 2× Ouro Completo', tone: 'gold' };
  if (act === 'double_gold_video_started') return { label: '▶ Vídeo 2× Ouro Iniciado', tone: 'info' };
  if (act === 'double_gold_video_cancelled') return { label: '⏹ Vídeo 2× Ouro Cancelado', tone: 'warn' };
  if (act === 'life_bought') return { label: '🪙 Comprou +1 Vida', tone: 'warn' };
  return { label: '✕ Recusou Revive', tone: 'bad' };
}

function buildScopedAnalytics(
  scopeId: string,
  label: string,
  events: TelemetryRunEvent[],
  reviveEvents: ReviveTelemetryRow[]
): ScopedScopeAnalytics {
  const campaignRuns = events.filter((e) => !isAbyssRun(e));
  const abyssRuns = events.filter((e) => isAbyssRun(e));

  const devicesSet = new Set<string>();
  const timestamps: string[] = [];
  let platform = 'Web';
  for (const e of events) {
    devicesSet.add(e.deviceId);
    if (e.timestamp) timestamps.push(e.timestamp);
    if (e.platform) platform = e.platform;
  }
  for (const r of reviveEvents) {
    devicesSet.add(r.deviceId);
    if (r.timestamp) timestamps.push(r.timestamp);
    if (r.platform) platform = r.platform;
  }
  timestamps.sort();
  const firstSeenAt = timestamps[0] ?? '';
  const lastActiveAt = timestamps[timestamps.length - 1] ?? '';

  const totalPlayTimeSec = Number(
    events.reduce((acc, e) => acc + e.durationSec, 0).toFixed(1)
  );
  const wins = campaignRuns.filter((e) => e.outcome === 'win');
  const losses = campaignRuns.filter((e) => e.outcome === 'loss');
  const quits = campaignRuns.filter((e) => e.outcome === 'quit');
  const campaignDurations = campaignRuns.map((e) => e.durationSec).sort((a, b) => a - b);
  const winDurations = wins.map((e) => e.durationSec);

  const campaignAvgSec =
    campaignDurations.length > 0
      ? Number(
          (campaignDurations.reduce((a, b) => a + b, 0) / campaignDurations.length).toFixed(1)
        )
      : 0;
  const campaignAvgWinSec =
    winDurations.length > 0
      ? Number((winDurations.reduce((a, b) => a + b, 0) / winDurations.length).toFixed(1))
      : null;
  const campaignMedianSec = Number(calcMedian(campaignDurations).toFixed(1));
  const avgStarsOnWin =
    wins.length > 0
      ? Number((wins.reduce((a, e) => a + e.stars, 0) / wins.length).toFixed(2))
      : 0;
  const totalDrachmasEarned = events.reduce((a, e) => a + (e.drachmasEarned || 0), 0);
  const totalAtroposHits = campaignRuns.reduce((a, e) => a + e.atroposHits, 0);
  const avgPositiveDrops =
    campaignRuns.length > 0
      ? Number(
          (
            campaignRuns.reduce((a, e) => a + e.positiveDropsSpawned, 0) / campaignRuns.length
          ).toFixed(1)
        )
      : 0;

  // Per-stage campaign aggregates
  const byStage = new Map<string, TelemetryRunEvent[]>();
  for (const ev of campaignRuns) {
    const list = byStage.get(ev.stageId);
    if (list) list.push(ev);
    else byStage.set(ev.stageId, [ev]);
  }

  const stages: StageAggregateRow[] = [];
  for (const [stageId, list] of byStage.entries()) {
    const durs = list.map((e) => e.durationSec).sort((a, b) => a - b);
    const sWins = list.filter((e) => e.outcome === 'win');
    const sLosses = list.filter((e) => e.outcome === 'loss');
    const sQuits = list.filter((e) => e.outcome === 'quit');
    const latest = list[list.length - 1];
    const devs = new Set(list.map((e) => e.deviceId));
    stages.push({
      stageId,
      worldId: latest.worldId,
      levelName: latest.levelName,
      encounterKind: latest.encounterKind,
      attempts: list.length,
      wins: sWins.length,
      losses: sLosses.length,
      quits: sQuits.length,
      winRatePct: Math.round((sWins.length / Math.max(1, list.length)) * 100),
      avgSec: Number((durs.reduce((a, b) => a + b, 0) / durs.length).toFixed(1)),
      avgWinSec:
        sWins.length > 0
          ? Number(
              (sWins.reduce((a, e) => a + e.durationSec, 0) / sWins.length).toFixed(1)
            )
          : null,
      minSec: Number(durs[0].toFixed(1)),
      medianSec: Number(calcMedian(durs).toFixed(1)),
      maxSec: Number(durs[durs.length - 1].toFixed(1)),
      avgStars:
        sWins.length > 0
          ? Number((sWins.reduce((a, e) => a + e.stars, 0) / sWins.length).toFixed(2))
          : 0,
      avgPositiveDrops: Number(
        (list.reduce((a, e) => a + e.positiveDropsSpawned, 0) / list.length).toFixed(1)
      ),
      avgAtroposHits: Number(
        (list.reduce((a, e) => a + e.atroposHits, 0) / list.length).toFixed(2)
      ),
      totalVideoRevives: list.reduce((a, e) => a + (e.videoRevivesUsed || 0), 0),
      totalLivesBought: list.reduce((a, e) => a + (e.boughtLivesUsed || 0), 0),
      avgDrachmasEarned: Math.round(
        list.reduce((a, e) => a + (e.drachmasEarned || 0), 0) / list.length
      ),
      uniqueDevices: devs.size,
      lastPlayedAt: latest.timestamp,
    });
  }
  stages.sort(
    (a, b) =>
      stageOrderScore(a.stageId) - stageOrderScore(b.stageId) ||
      a.stageId.localeCompare(b.stageId, 'pt-BR', { numeric: true })
  );

  // Furthest, hardest, longest stage detection
  let furthestStage: StageAggregateRow | null = null;
  let hardestStage: StageAggregateRow | null = null;
  let longestStage: StageAggregateRow | null = null;
  for (const st of stages) {
    if (!furthestStage || stageOrderScore(st.stageId) > stageOrderScore(furthestStage.stageId)) {
      furthestStage = st;
    }
    if (!longestStage || st.avgSec > longestStage.avgSec) {
      longestStage = st;
    }
    const painScore = (s: StageAggregateRow) =>
      s.losses * 2.2 + s.totalVideoRevives * 1.6 + s.totalLivesBought * 2.5 + (100 - s.winRatePct) * 0.02;
    if (
      (st.losses > 0 || st.totalVideoRevives > 0 || st.totalLivesBought > 0) &&
      (!hardestStage || painScore(st) > painScore(hardestStage))
    ) {
      hardestStage = st;
    }
  }

  // Monetization & video hotspots
  let videosStarted = 0;
  let videosCompleted = 0;
  let videosCancelled = 0;
  let cancelledWatchSum = 0;
  let doubleGoldVideosStarted = 0;
  let doubleGoldVideosCompleted = 0;
  let doubleGoldVideosCancelled = 0;
  let doubleGoldCancelledWatchSum = 0;
  let totalDoubleGoldDrachmas = 0;
  let livesBought = 0;
  let totalDrachmasSpentOnLives = 0;
  let revivesDeclined = 0;

  const hotspotMap = new Map<
    string,
    {
      stageId: string;
      levelName: string;
      worldId: string;
      extraLifeVideos: number;
      doubleGoldVideos: number;
      livesBought: number;
      declined: number;
    }
  >();

  for (const rev of reviveEvents) {
    let hs = hotspotMap.get(rev.stageId);
    if (!hs) {
      hs = {
        stageId: rev.stageId,
        levelName: rev.levelName,
        worldId: rev.worldId,
        extraLifeVideos: 0,
        doubleGoldVideos: 0,
        livesBought: 0,
        declined: 0,
      };
      hotspotMap.set(rev.stageId, hs);
    }
    if (rev.action === 'video_started') {
      videosStarted += 1;
    } else if (rev.action === 'video_completed') {
      videosCompleted += 1;
      hs.extraLifeVideos += 1;
    } else if (rev.action === 'video_cancelled') {
      videosCancelled += 1;
      cancelledWatchSum += rev.watchedSec ?? 0;
    } else if (rev.action === 'double_gold_video_started') {
      doubleGoldVideosStarted += 1;
    } else if (rev.action === 'double_gold_video_completed') {
      doubleGoldVideosCompleted += 1;
      totalDoubleGoldDrachmas += rev.drachmasBonus;
      hs.doubleGoldVideos += 1;
    } else if (rev.action === 'double_gold_video_cancelled') {
      doubleGoldVideosCancelled += 1;
      doubleGoldCancelledWatchSum += rev.watchedSec ?? 0;
    } else if (rev.action === 'life_bought') {
      livesBought += 1;
      totalDrachmasSpentOnLives += rev.drachmasCost;
      hs.livesBought += 1;
    } else if (rev.action === 'revive_declined') {
      revivesDeclined += 1;
      hs.declined += 1;
    }
  }

  const topVideoStages = Array.from(hotspotMap.values())
    .filter((h) => h.extraLifeVideos + h.doubleGoldVideos + h.livesBought + h.declined > 0)
    .sort(
      (a, b) =>
        b.extraLifeVideos +
          b.livesBought * 2 +
          b.doubleGoldVideos -
          (a.extraLifeVideos + a.livesBought * 2 + a.doubleGoldVideos)
    )
    .slice(0, 12);

  const uniquePlayers = devicesSet.size;
  const denomPlayers = Math.max(1, uniquePlayers);
  const denomRuns = Math.max(1, events.length);
  const reviveDecisionTotal = videosCompleted + livesBought + revivesDeclined;

  const monetization: MonetizationBlock = {
    uniquePlayers,
    videosStarted,
    videosCompleted,
    videosCancelled,
    videoCompletionRatePct:
      videosStarted > 0 ? Math.round((videosCompleted / videosStarted) * 100) : 0,
    avgVideosPerPlayer:
      uniquePlayers > 0 ? Number((videosCompleted / denomPlayers).toFixed(2)) : 0,
    avgVideosPerRun: events.length > 0 ? Number((videosCompleted / denomRuns).toFixed(2)) : 0,
    avgWatchedSecOnCancel:
      videosCancelled > 0 ? Number((cancelledWatchSum / videosCancelled).toFixed(1)) : 0,
    doubleGoldVideosStarted,
    doubleGoldVideosCompleted,
    doubleGoldVideosCancelled,
    doubleGoldCompletionRatePct:
      doubleGoldVideosStarted > 0
        ? Math.round((doubleGoldVideosCompleted / doubleGoldVideosStarted) * 100)
        : 0,
    doubleGoldWinAdoptionPct:
      wins.length > 0 ? Math.round((doubleGoldVideosCompleted / wins.length) * 100) : 0,
    avgDoubleGoldVideosPerPlayer:
      uniquePlayers > 0 ? Number((doubleGoldVideosCompleted / denomPlayers).toFixed(2)) : 0,
    totalDoubleGoldDrachmas,
    avgDoubleGoldWatchedSecOnCancel:
      doubleGoldVideosCancelled > 0
        ? Number((doubleGoldCancelledWatchSum / doubleGoldVideosCancelled).toFixed(1))
        : 0,
    livesBought,
    avgLivesBoughtPerPlayer:
      uniquePlayers > 0 ? Number((livesBought / denomPlayers).toFixed(2)) : 0,
    avgLivesBoughtPerRun: events.length > 0 ? Number((livesBought / denomRuns).toFixed(2)) : 0,
    totalDrachmasSpentOnLives,
    avgDrachmasSpentPerPlayer:
      uniquePlayers > 0 ? Math.round(totalDrachmasSpentOnLives / denomPlayers) : 0,
    revivesDeclined,
    reviveDecisionTotal,
    reviveConversionPct:
      reviveDecisionTotal > 0
        ? Math.round(((videosCompleted + livesBought) / reviveDecisionTotal) * 100)
        : 0,
    topVideoStages,
    recentReviveEvents: reviveEvents.slice(-40).reverse(),
  };

  // Dedicated Abyss summary
  const abyssDurations = abyssRuns.map((e) => e.durationSec);
  const abyssDepths = abyssRuns.map((e) => e.abyssDepthMeters ?? 0);
  const abyssTotalDrachmas = abyssRuns.reduce((a, e) => a + (e.drachmasEarned || 0), 0);
  const abyss: AbyssSummaryBlock = {
    runs: abyssRuns.length,
    avgSec:
      abyssDurations.length > 0
        ? Number(
            (abyssDurations.reduce((a, b) => a + b, 0) / abyssDurations.length).toFixed(1)
          )
        : 0,
    bestSec: abyssDurations.length > 0 ? Number(Math.max(...abyssDurations).toFixed(1)) : 0,
    avgDepthMeters:
      abyssDepths.length > 0
        ? Math.round(abyssDepths.reduce((a, b) => a + b, 0) / abyssDepths.length)
        : 0,
    bestDepthMeters: abyssDepths.length > 0 ? Math.max(...abyssDepths) : 0,
    totalDrachmasEarned: abyssTotalDrachmas,
    avgDrachmasEarned:
      abyssRuns.length > 0 ? Math.round(abyssTotalDrachmas / abyssRuns.length) : 0,
    recentRuns: abyssRuns
      .slice(-20)
      .reverse()
      .map((e) => ({
        timestamp: e.timestamp,
        deviceId: e.deviceId,
        durationSec: e.durationSec,
        depthMeters: e.abyssDepthMeters ?? 0,
        drachmasEarned: e.drachmasEarned ?? 0,
        outcome: e.outcome,
      })),
  };

  // Automated Actionable Insights
  const insights: TelemetryInsight[] = [];
  if (campaignRuns.length > 0) {
    const winRate = Math.round((wins.length / campaignRuns.length) * 100);
    if (campaignAvgSec < 75) {
      insights.push({
        severity: 'warn',
        icon: '⏱',
        title: `Ritmo acelerado (${fmtShortSec(campaignAvgSec)} / fase)`,
        detail: `Média abaixo da meta de ~3m00s (${fmtShortSec(campaignMedianSec)} mediana). Considere aumentar resistência ou geometria nos blocos.`,
      });
    } else if (campaignAvgSec > 220) {
      insights.push({
        severity: 'alert',
        icon: '🐢',
        title: `Fases muito longas (${fmtShortSec(campaignAvgSec)} / fase)`,
        detail: `Acima do alvo de 3m00s (vitórias em ${fmtShortSec(campaignAvgWinSec ?? campaignAvgSec)}). Verifique fases com excesso de HP.`,
      });
    } else {
      insights.push({
        severity: 'good',
        icon: '🎯',
        title: `Pacing equilibrado (${fmtShortSec(campaignAvgSec)} / fase)`,
        detail: `Taxa de vitória em ${winRate}% (${wins.length}V / ${losses.length}D) com média de ${avgStarsOnWin.toFixed(1)} ★ nas vitórias.`,
      });
    }

    if (hardestStage) {
      insights.push({
        severity: hardestStage.totalVideoRevives >= 4 || hardestStage.losses >= 3 ? 'alert' : 'warn',
        icon: '🔥',
        title: `Maior gargalo: ${hardestStage.stageId} (${hardestStage.levelName})`,
        detail: `${hardestStage.attempts} tentativas • ${hardestStage.winRatePct}% vitória • ${hardestStage.totalVideoRevives} vídeo(s) +1♥ • média ${fmtShortSec(hardestStage.avgSec)}.`,
      });
    }

    if (totalAtroposHits > 0) {
      insights.push({
        severity: 'info',
        icon: '🧵',
        title: `Fio de Átropos acionado ${totalAtroposHits}x`,
        detail: `Média de ${(totalAtroposHits / campaignRuns.length).toFixed(2)} golpe(s) por partida para evitar travamento nos 1–2 blocos finais.`,
      });
    }
  }

  if (reviveDecisionTotal > 0 || doubleGoldVideosStarted > 0) {
    const videoShareOfRevives =
      videosCompleted + livesBought > 0
        ? Math.round((videosCompleted / (videosCompleted + livesBought)) * 100)
        : 0;
    insights.push({
      severity: monetization.reviveConversionPct >= 50 ? 'good' : 'info',
      icon: '🎬',
      title: `Conversão Revive: ${monetization.reviveConversionPct}% (${videoShareOfRevives}% via vídeo)`,
      detail: `+1 Vida: ${videosCompleted}/${videosStarted} vídeos (${monetization.videoCompletionRatePct}%) e ${livesBought} compra(s) (${totalDrachmasSpentOnLives} 🪙). 2× Ouro: ${doubleGoldVideosCompleted}x (+${totalDoubleGoldDrachmas} 🪙, ${monetization.doubleGoldWinAdoptionPct}% das vitórias).`,
    });
  }

  if (abyss.runs > 0) {
    insights.push({
      severity: abyss.bestSec >= 300 ? 'good' : 'warn',
      icon: '🌀',
      title: `Abismo: melhor ${abyss.bestDepthMeters}m (${fmtShortSec(abyss.bestSec)})`,
      detail: `${abyss.runs} descida(s) • duração média ${fmtShortSec(abyss.avgSec)} (meta 10m) • média ${abyss.avgDepthMeters}m • +${abyss.avgDrachmasEarned} 🪙/descida.`,
    });
  }

  // Unified chronological timeline (most recent 60 items)
  const timeline: TimelineItem[] = [];
  for (const ev of events) {
    const isAb = isAbyssRun(ev);
    const outLabel =
      ev.outcome === 'win' ? 'Vitória' : ev.outcome === 'loss' ? 'Derrota' : 'Saiu';
    timeline.push({
      kind: 'run',
      developerMode: Boolean(ev.developerMode),
      timestamp: ev.timestamp,
      deviceId: ev.deviceId,
      stageId: ev.stageId,
      levelName: ev.levelName,
      worldId: ev.worldId,
      summary: isAb
        ? `Abismo: ${ev.abyssDepthMeters ?? 0}m em ${fmtShortSec(ev.durationSec)}`
        : `${ev.stageId} (${ev.levelName}) — ${fmtShortSec(ev.durationSec)}`,
      badge: isAb ? `🌀 ${outLabel}` : ev.outcome === 'win' ? `✅ ${ev.stars}★` : ev.outcome === 'loss' ? '💀 Derrota' : '↩ Saiu',
      badgeTone: ev.outcome === 'win' ? 'ok' : ev.outcome === 'loss' ? 'bad' : 'info',
      meta: [
        ev.drachmasEarned ? `+${ev.drachmasEarned} 🪙` : null,
        ev.videoRevivesUsed ? `${ev.videoRevivesUsed} vídeo(s)` : null,
        ev.boughtLivesUsed ? `${ev.boughtLivesUsed} compra(s)` : null,
        ev.atroposHits ? `Átropos ${ev.atroposHits}x` : null,
      ]
        .filter(Boolean)
        .join(' • '),
    });
  }
  for (const rev of reviveEvents) {
    const d = describeReviveAction(rev.action);
    const moneyMeta =
      rev.action === 'life_bought'
        ? `-${rev.drachmasCost} 🪙 (saldo ${rev.drachmasAfter})`
        : rev.action === 'double_gold_video_completed'
          ? `+${rev.drachmasBonus} 🪙 (saldo ${rev.drachmasAfter})`
          : rev.watchedSec != null
            ? `${rev.watchedSec.toFixed(1)}s assistidos`
            : `saldo ${rev.drachmasBefore} 🪙`;
    timeline.push({
      kind: 'revive',
      developerMode: Boolean(rev.developerMode),
      timestamp: rev.timestamp,
      deviceId: rev.deviceId,
      stageId: rev.stageId,
      levelName: rev.levelName,
      worldId: rev.worldId,
      summary: `${rev.stageId} (${rev.levelName})`,
      badge: d.label,
      badgeTone: d.tone,
      meta: moneyMeta,
    });
  }
  timeline.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  return {
    scopeId,
    label,
    platform,
    firstSeenAt,
    lastActiveAt,
    sessionCount: countSessionsByGap(timestamps),
    totalPlayTimeSec,
    summary: {
      totalRuns: events.length,
      campaignRuns: campaignRuns.length,
      abyssRuns: abyssRuns.length,
      wins: wins.length,
      losses: losses.length,
      quits: quits.length,
      winRatePct:
        campaignRuns.length > 0 ? Math.round((wins.length / campaignRuns.length) * 100) : 0,
      uniqueDevices: uniquePlayers,
      totalStagesPlayed: stages.length,
      overallAvgSec:
        events.length > 0 ? Number((totalPlayTimeSec / events.length).toFixed(1)) : 0,
      campaignAvgSec,
      campaignAvgWinSec,
      campaignMedianSec,
      avgStarsOnWin,
      totalDrachmasEarned,
      avgDrachmasPerRun:
        events.length > 0 ? Math.round(totalDrachmasEarned / events.length) : 0,
      furthestStageId: furthestStage?.stageId ?? null,
      furthestStageName: furthestStage?.levelName ?? null,
      hardestStageId: hardestStage?.stageId ?? null,
      hardestStageName: hardestStage?.levelName ?? null,
      longestStageId: longestStage?.stageId ?? null,
      longestStageName: longestStage?.levelName ?? null,
      longestStageAvgSec: longestStage?.avgSec ?? 0,
      totalAtroposHits,
      avgPositiveDrops,
    },
    monetization,
    abyss,
    stages,
    insights,
    timeline: timeline.slice(0, 60),
  };
}

type TelemetryDataMode = 'real' | 'dev' | 'all';

function buildReport(
  allEvents: TelemetryRunEvent[],
  allReviveEvents: ReviveTelemetryRow[],
  playerLabels: Record<string, string>,
  mode: TelemetryDataMode = 'real'
) {
  const realEvents = allEvents.filter((e) => !e.developerMode);
  const devEvents = allEvents.filter((e) => e.developerMode);
  const realRevives = allReviveEvents.filter((r) => !r.developerMode);
  const devRevives = allReviveEvents.filter((r) => r.developerMode);

  const events =
    mode === 'dev' ? devEvents : mode === 'all' ? allEvents : realEvents;
  const reviveEvents =
    mode === 'dev' ? devRevives : mode === 'all' ? allReviveEvents : realRevives;

  const allDeviceIds = new Set<string>();
  for (const e of events) allDeviceIds.add(e.deviceId);
  for (const r of reviveEvents) allDeviceIds.add(r.deviceId);

  const globalLabel =
    mode === 'dev'
      ? 'Modo Desenvolvedor (Todos os IDs)'
      : mode === 'all'
        ? 'Todos os Dados (Reais + Dev)'
        : 'Dados Reais (Todos os IDs)';
  const globalScope = buildScopedAnalytics('all', globalLabel, events, reviveEvents);
  const byDeviceId: Record<string, ScopedScopeAnalytics> = {};

  for (const devId of allDeviceIds) {
    const devRuns = events.filter((e) => e.deviceId === devId);
    const devRevs = reviveEvents.filter((r) => r.deviceId === devId);
    const displayLabel = playerLabels[devId] || devId;
    byDeviceId[devId] = buildScopedAnalytics(devId, displayLabel, devRuns, devRevs);
  }

  const playersOverview = Object.values(byDeviceId)
    .sort((a, b) => b.summary.totalRuns - a.summary.totalRuns || b.lastActiveAt.localeCompare(a.lastActiveAt))
    .map((p) => ({
      deviceId: p.scopeId,
      label: p.label,
      customLabel: playerLabels[p.scopeId] ?? '',
      platform: p.platform,
      firstSeenAt: p.firstSeenAt,
      lastActiveAt: p.lastActiveAt,
      sessionCount: p.sessionCount,
      totalPlayTimeSec: p.totalPlayTimeSec,
      totalRuns: p.summary.totalRuns,
      campaignRuns: p.summary.campaignRuns,
      abyssRuns: p.summary.abyssRuns,
      wins: p.summary.wins,
      losses: p.summary.losses,
      winRatePct: p.summary.winRatePct,
      campaignAvgSec: p.summary.campaignAvgSec,
      avgStarsOnWin: p.summary.avgStarsOnWin,
      furthestStageId: p.summary.furthestStageId,
      furthestStageName: p.summary.furthestStageName,
      hardestStageId: p.summary.hardestStageId,
      abyssBestDepthMeters: p.abyss.bestDepthMeters,
      abyssBestSec: p.abyss.bestSec,
      videosCompleted: p.monetization.videosCompleted,
      videosStarted: p.monetization.videosStarted,
      videosCancelled: p.monetization.videosCancelled,
      doubleGoldVideosCompleted: p.monetization.doubleGoldVideosCompleted,
      doubleGoldVideosStarted: p.monetization.doubleGoldVideosStarted,
      doubleGoldDrachmasEarned: p.monetization.totalDoubleGoldDrachmas,
      livesBought: p.monetization.livesBought,
      drachmasSpent: p.monetization.totalDrachmasSpentOnLives,
      revivesDeclined: p.monetization.revivesDeclined,
      reviveConversionPct: p.monetization.reviveConversionPct,
      totalDrachmasEarned: p.summary.totalDrachmasEarned,
    }));

  return {
    generatedAt: new Date().toISOString(),
    mode,
    countsByMode: {
      realRuns: realEvents.length,
      realRevives: realRevives.length,
      realTotal: realEvents.length + realRevives.length,
      devRuns: devEvents.length,
      devRevives: devRevives.length,
      devTotal: devEvents.length + devRevives.length,
      allTotal: allEvents.length + allReviveEvents.length,
    },
    totalEvents: events.length + reviveEvents.length,
    playerLabels,
    playersOverview,
    global: globalScope,
    byDeviceId,
  };
}

function buildDashboardHtml(): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>GodBreaker — Central de Telemetria por ID</title>
  <style>
    :root {
      --bg: #0b132b;
      --bg-deep: #060b1a;
      --panel: #111c3a;
      --panel-2: #16244a;
      --border: rgba(197, 155, 63, 0.42);
      --gold: #f0d278;
      --gold-dim: #c59b3f;
      --cyan: #7de8ff;
      --ok: #4de896;
      --warn: #f5b942;
      --bad: #ff6b6b;
      --muted: #98a8c7;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 18px;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      background: radial-gradient(circle at top, #152550 0%, var(--bg) 55%, var(--bg-deep) 100%);
      color: #eef4ff;
      min-height: 100vh;
    }
    .wrap { max-width: 1260px; margin: 0 auto; }
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 14px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 14px;
    }
    h1 {
      margin: 0;
      font-family: Georgia, serif;
      font-size: 1.42rem;
      color: var(--gold);
      letter-spacing: 0.04em;
    }
    .sub {
      color: var(--muted);
      font-size: 0.82rem;
      margin-top: 4px;
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .live-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 2px 9px;
      border-radius: 999px;
      font-size: 0.74rem;
      font-weight: 700;
      background: rgba(77, 232, 150, 0.14);
      border: 1px solid rgba(77, 232, 150, 0.45);
      color: var(--ok);
    }
    .live-pill.err {
      background: rgba(255, 107, 107, 0.14);
      border-color: rgba(255, 107, 107, 0.5);
      color: var(--bad);
    }
    .live-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: currentColor;
      box-shadow: 0 0 8px currentColor;
    }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; }
    button, select {
      background: #17264d;
      color: #eef4ff;
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 7px 12px;
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
    }
    button:hover { background: #203468; }
    button.primary {
      background: linear-gradient(180deg, #274a85, #183260);
      border-color: var(--gold);
      color: var(--gold);
    }
    button.danger { border-color: rgba(255, 107, 107, 0.55); color: #ffb3b3; }

    /* Player ID Selector Bar */
    .id-bar {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 10px 12px;
      margin-bottom: 14px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .id-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      align-items: center;
      flex: 1;
    }
    .id-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 11px;
      border-radius: 999px;
      background: rgba(8, 14, 32, 0.72);
      border: 1px solid rgba(197, 155, 63, 0.34);
      color: #d6e4ff;
      font-size: 0.8rem;
      font-weight: 700;
      cursor: pointer;
      white-space: nowrap;
    }
    .id-pill .pill-count {
      background: rgba(125, 232, 255, 0.14);
      color: var(--cyan);
      padding: 1px 6px;
      border-radius: 999px;
      font-size: 0.72rem;
    }
    .id-pill.active {
      background: linear-gradient(180deg, #2b4e8d, #193261);
      border-color: var(--gold);
      color: var(--gold);
      box-shadow: 0 0 12px rgba(240, 210, 120, 0.22);
    }
    .id-pill.active .pill-count {
      background: rgba(240, 210, 120, 0.2);
      color: #fff6d6;
    }

    /* Scope Context Strip */
    .scope-strip {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 14px;
      border-radius: 10px;
      background: linear-gradient(90deg, rgba(24, 44, 88, 0.85), rgba(14, 24, 52, 0.85));
      border: 1px solid rgba(125, 232, 255, 0.28);
      margin-bottom: 14px;
      font-size: 0.82rem;
    }
    .scope-title { font-weight: 800; color: var(--gold); font-size: 0.95rem; }
    .scope-meta { color: var(--muted); display: flex; flex-wrap: wrap; gap: 12px; }

    /* Main Section Tabs */
    .tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 16px;
      border-bottom: 1px solid var(--border);
      padding-bottom: 10px;
    }
    .tab-btn {
      padding: 8px 15px;
      border-radius: 9px;
      background: rgba(17, 28, 58, 0.72);
      border: 1px solid rgba(197, 155, 63, 0.28);
      color: #c5d6f5;
      font-size: 0.84rem;
      font-weight: 700;
    }
    .tab-btn.active {
      background: linear-gradient(180deg, #2d518f, #1a3361);
      border-color: var(--gold);
      color: var(--gold);
    }

    /* Insights Grid */
    .insights-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(270px, 1fr));
      gap: 10px;
      margin-bottom: 16px;
    }
    .insight-card {
      background: var(--panel);
      border: 1px solid var(--border);
      border-left: 4px solid var(--cyan);
      border-radius: 10px;
      padding: 11px 13px;
    }
    .insight-card.sev-good { border-left-color: var(--ok); }
    .insight-card.sev-warn { border-left-color: var(--warn); }
    .insight-card.sev-alert { border-left-color: var(--bad); background: rgba(66, 20, 32, 0.38); }
    .insight-title { font-weight: 800; font-size: 0.88rem; color: #fff7df; }
    .insight-detail { font-size: 0.78rem; color: var(--muted); margin-top: 4px; line-height: 1.4; }

    /* KPI Cards */
    .cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(185px, 1fr));
      gap: 11px;
      margin-bottom: 16px;
    }
    .card {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 11px;
      padding: 12px 14px;
    }
    .card.highlight {
      border-color: rgba(125, 232, 255, 0.5);
      background: linear-gradient(180deg, rgba(22, 38, 78, 0.96), var(--panel));
    }
    .card-label { font-size: 0.7rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; }
    .card-val { font-size: 1.42rem; font-weight: 800; color: var(--gold); margin-top: 4px; }
    .card-sub { font-size: 0.74rem; color: var(--muted); margin-top: 4px; }

    h2 {
      font-size: 0.98rem;
      color: var(--cyan);
      margin: 18px 0 9px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .controls {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
      margin-bottom: 11px;
      font-size: 0.82rem;
      color: var(--muted);
    }
    .table-wrap {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 11px;
      overflow-x: auto;
      margin-bottom: 14px;
    }
    table { width: 100%; border-collapse: collapse; font-size: 0.83rem; }
    th, td {
      padding: 9px 11px;
      text-align: left;
      border-bottom: 1px solid rgba(255, 255, 255, 0.07);
      white-space: nowrap;
    }
    th {
      background: rgba(6, 11, 24, 0.7);
      color: var(--gold);
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    tr.clickable-row { cursor: pointer; }
    tr:hover td { background: rgba(125, 232, 255, 0.07); }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 700;
    }
    .b-greece { background: rgba(0, 212, 255, 0.16); color: #7de8ff; }
    .b-mesopotamia { background: rgba(245, 158, 11, 0.18); color: #fcd34d; }
    .b-aethel { background: rgba(167, 139, 250, 0.2); color: #d8b4fe; }
    .tone-ok { background: rgba(77, 232, 150, 0.16); color: var(--ok); }
    .tone-warn { background: rgba(245, 185, 66, 0.18); color: var(--warn); }
    .tone-bad { background: rgba(255, 107, 107, 0.18); color: var(--bad); }
    .tone-info { background: rgba(125, 232, 255, 0.15); color: var(--cyan); }
    .tone-gold { background: rgba(240, 210, 120, 0.2); color: var(--gold); }
    .wr-hi { color: var(--ok); font-weight: 700; }
    .wr-mid { color: var(--warn); font-weight: 700; }
    .wr-lo { color: var(--bad); font-weight: 700; }
    .mono { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 0.78rem; }
    .empty { padding: 28px 16px; text-align: center; color: var(--muted); }
    .mode-switch {
      display: inline-flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 12px;
      background: rgba(8, 14, 32, 0.72);
      border: 1px solid var(--border);
      border-radius: 11px;
      padding: 6px;
    }
    .mode-btn {
      padding: 7px 12px;
      border-radius: 8px;
      border: 1px solid transparent;
      background: transparent;
      color: #c5d6f5;
      font-size: 0.8rem;
      font-weight: 700;
    }
    .mode-btn.active.m-real {
      background: rgba(77, 232, 150, 0.16);
      border-color: rgba(77, 232, 150, 0.65);
      color: var(--ok);
    }
    .mode-btn.active.m-dev {
      background: rgba(167, 139, 250, 0.22);
      border-color: #c084fc;
      color: #e9d5ff;
    }
    .mode-btn.active.m-all {
      background: rgba(125, 232, 255, 0.16);
      border-color: var(--cyan);
      color: var(--cyan);
    }
    .dev-flag {
      display: inline-block;
      margin-left: 5px;
      padding: 1px 5px;
      border-radius: 5px;
      font-size: 0.65rem;
      font-weight: 900;
      background: rgba(167, 139, 250, 0.24);
      border: 1px solid rgba(192, 132, 252, 0.6);
      color: #e9d5ff;
    }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>⚔ GodBreaker — Central de Telemetria por ID</h1>
        <div class="sub">
          <span class="live-pill" id="live-pill"><span class="live-dot"></span> Conectando...</span>
          <span id="status-line">Carregando eventos...</span>
        </div>
      </div>
      <div class="actions">
        <button id="btn-refresh">↻ Atualizar</button>
        <button id="btn-ping" class="primary">🧪 Testar Conexão</button>
        <button id="btn-csv">⬇ CSV (Escopo Atual)</button>
        <button id="btn-clear-dev">🧹 Limpar só DEV</button>
        <button id="btn-clear" class="danger">🗑 Limpar Tudo</button>
      </div>
    </header>

    <!-- 0. Production vs Developer Mode Isolation Switch -->
    <section class="mode-switch" role="group" aria-label="Isolamento de Dados Reais vs Modo Desenvolvedor">
      <button class="mode-btn m-real active" data-mode="real" type="button" id="mode-btn-real">🟢 Dados Reais (0)</button>
      <button class="mode-btn m-dev" data-mode="dev" type="button" id="mode-btn-dev">🛠 Modo Desenvolvedor (0)</button>
      <button class="mode-btn m-all" data-mode="all" type="button" id="mode-btn-all">🔀 Todos (0)</button>
    </section>

    <!-- 1. Global Player ID Filter Bar -->
    <section class="id-bar" aria-label="Selecionar Jogador por ID">
      <div class="id-pills" id="id-pills"></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button id="btn-restore-link" class="primary hidden" type="button">🔁 Copiar Link de Restauração</button>
        <button id="btn-rename-id" class="hidden" type="button">✏️ Nomear este ID</button>
      </div>
    </section>

    <!-- 2. Active Scope Context Bar -->
    <section class="scope-strip" id="scope-strip"></section>

    <!-- 3. Clean 4-Tab Navigation -->
    <nav class="tabs" role="tablist">
      <button class="tab-btn active" data-tab="overview" type="button">📊 Resumo & Insights</button>
      <button class="tab-btn" data-tab="stages" type="button">🎯 Fases (Campanha)</button>
      <button class="tab-btn" data-tab="monetization" type="button">🎬 Vídeos & Economia</button>
      <button class="tab-btn" data-tab="abyss" type="button">🌀 Abismo & Timeline</button>
    </nav>

    <!-- TAB 1: Overview & Insights -->
    <section id="tab-overview">
      <div class="insights-grid" id="insights-grid"></div>
      <div class="cards" id="overview-kpis"></div>
      <h2>
        <span>👥 Comparativo por ID (clique em um jogador para filtrar tudo)</span>
      </h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID / Jogador</th>
              <th class="num">Sessões</th>
              <th class="num">Partidas</th>
              <th class="num">Vitória %</th>
              <th class="num">Tempo Médio</th>
              <th>Fase + Avançada</th>
              <th class="num">Vídeos +1♥</th>
              <th class="num">Vídeos 2×🪙</th>
              <th class="num">Vidas $</th>
              <th class="num">Abismo Máx</th>
              <th class="num">Dracmas</th>
            </tr>
          </thead>
          <tbody id="players-compare-body"></tbody>
        </table>
      </div>
    </section>

    <!-- TAB 2: Campaign Stages -->
    <section id="tab-stages" class="hidden">
      <div class="controls">
        <label>Panteão:
          <select id="filter-world">
            <option value="all">Todos</option>
            <option value="greece">Grécia</option>
            <option value="mesopotamia">Mesopotâmia</option>
            <option value="aethel">Aethel</option>
          </select>
        </label>
        <label>Tipo:
          <select id="filter-kind">
            <option value="all">Todos</option>
            <option value="phase">Fases Normais</option>
            <option value="sub_boss">Subchefes</option>
            <option value="final_boss">Chefes Finais</option>
          </select>
        </label>
        <label>Ordenar por:
          <select id="sort-by">
            <option value="stage">Ordem da Fase</option>
            <option value="avgDesc">Maior Tempo Médio</option>
            <option value="winAsc">Menor Taxa de Vitória</option>
            <option value="videosDesc">Mais Vídeos +1♥</option>
            <option value="attemptsDesc">Mais Tentativas</option>
          </select>
        </label>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Fase</th>
              <th>Panteão</th>
              <th class="num">Tentativas</th>
              <th class="num">Vitória %</th>
              <th class="num">Tempo Médio</th>
              <th class="num">Médio (Vit.)</th>
              <th class="num">Mín / Med / Máx</th>
              <th class="num">★ Média</th>
              <th class="num">Vídeos +1♥</th>
              <th class="num">Drops+ / Átropos</th>
              <th class="num">Ouro Médio</th>
            </tr>
          </thead>
          <tbody id="stages-body"></tbody>
        </table>
      </div>
    </section>

    <!-- TAB 3: Monetization & Videos -->
    <section id="tab-monetization" class="hidden">
      <div class="cards" id="monetization-kpis"></div>
      <h2>🔥 Fases que Mais Geram Vídeos / Compras de Vida</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Fase</th>
              <th>Panteão</th>
              <th class="num">Vídeos +1 ♥</th>
              <th class="num">Vídeos 2× 🪙</th>
              <th class="num">Vidas Compradas</th>
              <th class="num">Recusou Revive</th>
            </tr>
          </thead>
          <tbody id="hotspots-body"></tbody>
        </table>
      </div>

      <h2>🎬 Decisões de Vídeo & Compra de Vida (Últimas 40)</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Hora</th>
              <th>Ação</th>
              <th>Fase</th>
              <th class="num">Tempo Vídeo</th>
              <th class="num">Dracmas</th>
              <th>ID</th>
            </tr>
          </thead>
          <tbody id="revives-body"></tbody>
        </table>
      </div>
    </section>

    <!-- TAB 4: Abyss & Player Timeline -->
    <section id="tab-abyss" class="hidden">
      <div class="cards" id="abyss-kpis"></div>
      <h2>🌀 Descidas no Abismo Infinito</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Hora</th>
              <th class="num">Profundidade</th>
              <th class="num">Duração</th>
              <th class="num">Dracmas</th>
              <th>Resultado</th>
              <th>ID</th>
            </tr>
          </thead>
          <tbody id="abyss-runs-body"></tbody>
        </table>
      </div>

      <h2>🕒 Timeline Cronológica Completa (Partidas + Vídeos)</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Hora</th>
              <th>Evento</th>
              <th>Detalhes</th>
              <th>Resumo</th>
              <th>ID</th>
            </tr>
          </thead>
          <tbody id="timeline-body"></tbody>
        </table>
      </div>
    </section>
  </div>

  <script>
    let latestData = null;
    let selectedMode = 'real';
    let selectedDeviceId = 'all';
    let activeTab = 'overview';

    function esc(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function fmtSec(sec) {
      if (sec == null || !Number.isFinite(sec)) return '—';
      const s = Math.round(sec);
      if (s < 60) return sec.toFixed(1) + 's';
      const m = Math.floor(s / 60);
      const r = s % 60;
      return m + 'm ' + String(r).padStart(2, '0') + 's';
    }

    function fmtDateTime(iso) {
      if (!iso) return '—';
      const d = new Date(iso);
      return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' +
        d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    }

    function displayIdName(devId) {
      if (!latestData || !latestData.playerLabels) return devId;
      const custom = latestData.playerLabels[devId];
      return custom ? custom + ' (' + devId + ')' : devId;
    }

    function getActiveScope() {
      if (!latestData) return null;
      if (selectedDeviceId !== 'all' && latestData.byDeviceId[selectedDeviceId]) {
        return latestData.byDeviceId[selectedDeviceId];
      }
      selectedDeviceId = 'all';
      return latestData.global;
    }

    function actionLabel(act) {
      if (act === 'video_started') return '▶ Vídeo +1 ♥ (Iniciou)';
      if (act === 'video_completed') return '🎬 Vídeo +1 ♥ (Completo)';
      if (act === 'video_cancelled') return '⏹ Vídeo +1 ♥ (Cancelou)';
      if (act === 'double_gold_video_started') return '▶ Vídeo 2× 🪙 (Iniciou)';
      if (act === 'double_gold_video_completed') return '💰 Vídeo 2× 🪙 (Completo)';
      if (act === 'double_gold_video_cancelled') return '⏹ Vídeo 2× 🪙 (Cancelou)';
      if (act === 'life_bought') return '🪙 Comprou +1 Vida';
      if (act === 'revive_declined') return '✕ Recusou Revive';
      return act;
    }

    function selectDevice(devId) {
      selectedDeviceId = devId;
      render();
    }

    function switchTab(tab) {
      activeTab = tab;
      document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tab);
      });
      ['overview', 'stages', 'monetization', 'abyss'].forEach(t => {
        document.getElementById('tab-' + t).classList.toggle('hidden', t !== tab);
      });
    }

    function render() {
      if (!latestData) return;
      const scope = getActiveScope();
      if (!scope) return;

      const c = latestData.countsByMode || { realTotal: 0, devTotal: 0, allTotal: 0 };
      document.getElementById('mode-btn-real').textContent = '🟢 Dados Reais (' + c.realTotal + ')';
      document.getElementById('mode-btn-dev').textContent = '🛠 Modo Desenvolvedor (' + c.devTotal + ')';
      document.getElementById('mode-btn-all').textContent = '🔀 Todos (' + c.allTotal + ')';
      document.querySelectorAll('.mode-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === selectedMode);
      });

      const livePill = document.getElementById('live-pill');
      livePill.className = 'live-pill';
      livePill.innerHTML = '<span class="live-dot"></span> Conectado • ' + latestData.totalEvents + ' eventos (' + (selectedMode === 'dev' ? 'DEV' : selectedMode === 'all' ? 'TODOS' : 'REAIS') + ')';
      document.getElementById('status-line').textContent =
        'Atualizado às ' + new Date(latestData.generatedAt).toLocaleTimeString('pt-BR') +
        ' • ' + latestData.playersOverview.length + ' ID(s) neste filtro • ' + c.devTotal + ' evento(s) DEV isolado(s)';

      // 1. Player ID Pills
      const pillsEl = document.getElementById('id-pills');
      const allBtn =
        '<button class="id-pill ' + (selectedDeviceId === 'all' ? 'active' : '') + '" data-pick-id="all" type="button">' +
          '🌐 Todos os IDs <span class="pill-count">' + latestData.global.summary.totalRuns + '</span>' +
        '</button>';
      const devBtns = latestData.playersOverview.map(p =>
        '<button class="id-pill ' + (selectedDeviceId === p.deviceId ? 'active' : '') + '" data-pick-id="' + esc(p.deviceId) + '" type="button">' +
          '👤 ' + esc(p.customLabel || p.deviceId) + ' <span class="pill-count">' + p.totalRuns + '</span>' +
        '</button>'
      ).join('');
      pillsEl.innerHTML = allBtn + devBtns;
      pillsEl.querySelectorAll('[data-pick-id]').forEach(btn => {
        btn.onclick = () => selectDevice(btn.dataset.pickId);
      });

      const renameBtn = document.getElementById('btn-rename-id');
      renameBtn.classList.toggle('hidden', selectedDeviceId === 'all');
      const restoreBtn = document.getElementById('btn-restore-link');
      restoreBtn.classList.toggle('hidden', selectedDeviceId === 'all');

      // 2. Scope Strip
      const s = scope.summary;
      const m = scope.monetization;
      const ab = scope.abyss;
      document.getElementById('scope-strip').innerHTML =
        '<div class="scope-title">' +
          (selectedDeviceId === 'all'
            ? '🌐 Visão Geral — Todos os Jogadores (' + s.uniqueDevices + ' IDs)'
            : '👤 ID: ' + esc(displayIdName(selectedDeviceId)) + ' • ' + esc(scope.platform)) +
        '</div>' +
        '<div class="scope-meta">' +
          '<span>Sessões: <strong>' + scope.sessionCount + '</strong></span>' +
          '<span>Tempo total jogado: <strong>' + fmtSec(scope.totalPlayTimeSec) + '</strong></span>' +
          '<span>Fase + avançada: <strong>' + esc(s.furthestStageId || '—') + '</strong></span>' +
          '<span>Última atividade: <strong>' + fmtDateTime(scope.lastActiveAt) + '</strong></span>' +
        '</div>';

      // 3. TAB 1 — Automated Insights & KPIs
      const insightsEl = document.getElementById('insights-grid');
      if (!scope.insights || scope.insights.length === 0) {
        insightsEl.innerHTML = '<div class="insight-card"><div class="insight-title">Aguardando partidas</div><div class="insight-detail">Jogue uma fase ou uma descida no Abismo para gerar insights automáticos por ID.</div></div>';
      } else {
        insightsEl.innerHTML = scope.insights.map(ins =>
          '<div class="insight-card sev-' + esc(ins.severity) + '">' +
            '<div class="insight-title">' + esc(ins.icon) + ' ' + esc(ins.title) + '</div>' +
            '<div class="insight-detail">' + esc(ins.detail) + '</div>' +
          '</div>'
        ).join('');
      }

      document.getElementById('overview-kpis').innerHTML = [
        ['Campanha (Vitórias)', s.winRatePct + '%', s.wins + 'V / ' + s.losses + 'D / ' + s.quits + 'S • ' + s.totalStagesPlayed + ' fases', true],
        ['Tempo Médio / Fase', fmtSec(s.campaignAvgSec), 'Vitória: ' + fmtSec(s.campaignAvgWinSec) + ' • Mediana: ' + fmtSec(s.campaignMedianSec), true],
        ['Vídeos +1 Vida', m.videosCompleted + ' comp.', m.videosStarted + ' inic • ' + m.videosCancelled + ' canc (' + m.videoCompletionRatePct + '%)', true],
        ['Vídeos 2× Ouro', m.doubleGoldVideosCompleted + ' comp.', '+' + m.totalDoubleGoldDrachmas + ' 🪙 • ' + m.doubleGoldWinAdoptionPct + '% vitórias', false],
        ['Abismo Infinito', ab.bestDepthMeters + 'm', ab.runs + ' descida(s) • média ' + fmtSec(ab.avgSec) + ' • máx ' + fmtSec(ab.bestSec), false],
        ['Dracmas (Ganho / Gasto)', '+' + s.totalDrachmasEarned.toLocaleString('pt-BR'), 'Média +' + s.avgDrachmasPerRun + '/run • Gasto vidas: ' + m.totalDrachmasSpentOnLives, false],
      ].map(([k, v, sub, hi]) =>
        '<div class="card ' + (hi ? 'highlight' : '') + '"><div class="card-label">' + k + '</div><div class="card-val">' + v + '</div><div class="card-sub">' + sub + '</div></div>'
      ).join('');

      const compBody = document.getElementById('players-compare-body');
      if (!latestData.playersOverview.length) {
        compBody.innerHTML = '<tr><td colspan="11" class="empty">Nenhum jogador registrado ainda.</td></tr>';
      } else {
        compBody.innerHTML = latestData.playersOverview.map(p => {
          const wrCls = p.winRatePct >= 70 ? 'wr-hi' : p.winRatePct >= 40 ? 'wr-mid' : 'wr-lo';
          const isSel = selectedDeviceId === p.deviceId;
          return '<tr class="clickable-row" data-row-id="' + esc(p.deviceId) + '" style="' + (isSel ? 'background:rgba(240,210,120,0.12)' : '') + '">' +
            '<td><strong>' + esc(p.customLabel || p.deviceId) + '</strong>' + (p.customLabel ? '<br><span class="mono" style="color:#98a8c7">' + esc(p.deviceId) + '</span>' : '') + '</td>' +
            '<td class="num">' + p.sessionCount + '</td>' +
            '<td class="num">' + p.totalRuns + ' <span style="color:#98a8c7;font-size:0.74rem">(' + p.campaignRuns + 'C/' + p.abyssRuns + 'A)</span></td>' +
            '<td class="num ' + wrCls + '">' + p.winRatePct + '%</td>' +
            '<td class="num">' + fmtSec(p.campaignAvgSec) + '</td>' +
            '<td><strong>' + esc(p.furthestStageId || '—') + '</strong></td>' +
            '<td class="num wr-hi">' + p.videosCompleted + '</td>' +
            '<td class="num" style="color:var(--gold)">' + p.doubleGoldVideosCompleted + '</td>' +
            '<td class="num wr-mid">' + p.livesBought + '</td>' +
            '<td class="num">' + (p.abyssRuns > 0 ? p.abyssBestDepthMeters + 'm' : '—') + '</td>' +
            '<td class="num">+' + p.totalDrachmasEarned.toLocaleString('pt-BR') + '</td>' +
          '</tr>';
        }).join('');
        compBody.querySelectorAll('[data-row-id]').forEach(tr => {
          tr.onclick = () => selectDevice(tr.dataset.rowId);
        });
      }

      // 4. TAB 2 — Campaign Stages
      const filterWorld = document.getElementById('filter-world').value;
      const filterKind = document.getElementById('filter-kind').value;
      const sortBy = document.getElementById('sort-by').value;
      let rows = scope.stages.filter(r =>
        (filterWorld === 'all' || r.worldId === filterWorld) &&
        (filterKind === 'all' || r.encounterKind === filterKind)
      );
      if (sortBy === 'avgDesc') rows.sort((a, b) => b.avgSec - a.avgSec);
      else if (sortBy === 'winAsc') rows.sort((a, b) => a.winRatePct - b.winRatePct || b.attempts - a.attempts);
      else if (sortBy === 'videosDesc') rows.sort((a, b) => b.totalVideoRevives - a.totalVideoRevives || b.losses - a.losses);
      else if (sortBy === 'attemptsDesc') rows.sort((a, b) => b.attempts - a.attempts);

      const stagesBody = document.getElementById('stages-body');
      if (!rows.length) {
        stagesBody.innerHTML = '<tr><td colspan="11" class="empty">Nenhuma fase de campanha encontrada para este filtro/ID.</td></tr>';
      } else {
        stagesBody.innerHTML = rows.map(r => {
          const wrCls = r.winRatePct >= 70 ? 'wr-hi' : r.winRatePct >= 40 ? 'wr-mid' : 'wr-lo';
          return '<tr>' +
            '<td><strong>' + esc(r.stageId) + '</strong><br><span style="color:#98a8c7;font-size:0.74rem">' + esc(r.levelName) + '</span></td>' +
            '<td><span class="badge b-' + esc(r.worldId) + '">' + esc(r.worldId) + '</span></td>' +
            '<td class="num">' + r.attempts + ' <span style="color:#98a8c7;font-size:0.73rem">(' + r.wins + 'V/' + r.losses + 'D/' + r.quits + 'S)</span></td>' +
            '<td class="num ' + wrCls + '">' + r.winRatePct + '%</td>' +
            '<td class="num"><strong>' + fmtSec(r.avgSec) + '</strong></td>' +
            '<td class="num">' + fmtSec(r.avgWinSec) + '</td>' +
            '<td class="num" style="color:#98a8c7">' + fmtSec(r.minSec) + ' / ' + fmtSec(r.medianSec) + ' / ' + fmtSec(r.maxSec) + '</td>' +
            '<td class="num">' + (r.wins > 0 ? r.avgStars.toFixed(1) + ' ★' : '—') + '</td>' +
            '<td class="num ' + (r.totalVideoRevives >= 3 ? 'wr-lo' : '') + '">' + r.totalVideoRevives + '</td>' +
            '<td class="num">' + r.avgPositiveDrops + ' / ' + r.avgAtroposHits + '</td>' +
            '<td class="num">+' + r.avgDrachmasEarned + ' 🪙</td>' +
          '</tr>';
        }).join('');
      }

      // 5. TAB 3 — Monetization & Videos
      document.getElementById('monetization-kpis').innerHTML = [
        ['Vídeos +1 Vida', m.videosCompleted + ' / ' + m.videosStarted, 'Conclusão: ' + m.videoCompletionRatePct + '% • Cancelados: ' + m.videosCancelled + ' (média ' + m.avgWatchedSecOnCancel + 's)', true],
        ['Vídeos 2× Ouro', m.doubleGoldVideosCompleted + ' / ' + m.doubleGoldVideosStarted, 'Conclusão: ' + m.doubleGoldCompletionRatePct + '% • ' + m.doubleGoldWinAdoptionPct + '% das vitórias', true],
        ['Ouro Extra 2×', '+' + m.totalDoubleGoldDrachmas.toLocaleString('pt-BR') + ' 🪙', 'Média ' + m.avgDoubleGoldVideosPerPlayer.toFixed(2) + ' vídeos 2× / jogador', false],
        ['Vidas Compradas ($)', m.livesBought, 'Gasto total: ' + m.totalDrachmasSpentOnLives.toLocaleString('pt-BR') + ' 🪙', false],
        ['Conversão Revive', m.reviveConversionPct + '%', m.revivesDeclined + ' recusas de ' + m.reviveDecisionTotal + ' decisões', false],
      ].map(([k, v, sub, hi]) =>
        '<div class="card ' + (hi ? 'highlight' : '') + '"><div class="card-label">' + k + '</div><div class="card-val">' + v + '</div><div class="card-sub">' + sub + '</div></div>'
      ).join('');

      const hotspotsBody = document.getElementById('hotspots-body');
      if (!m.topVideoStages.length) {
        hotspotsBody.innerHTML = '<tr><td colspan="6" class="empty">Nenhuma decisão de vídeo ou compra registrada neste ID.</td></tr>';
      } else {
        hotspotsBody.innerHTML = m.topVideoStages.map(h =>
          '<tr>' +
            '<td><strong>' + esc(h.stageId) + '</strong> <span style="color:#98a8c7;font-size:0.75rem">(' + esc(h.levelName) + ')</span></td>' +
            '<td><span class="badge b-' + esc(h.worldId) + '">' + esc(h.worldId) + '</span></td>' +
            '<td class="num wr-hi">' + h.extraLifeVideos + '</td>' +
            '<td class="num" style="color:var(--gold)">' + h.doubleGoldVideos + '</td>' +
            '<td class="num wr-mid">' + h.livesBought + '</td>' +
            '<td class="num wr-lo">' + h.declined + '</td>' +
          '</tr>'
        ).join('');
      }

      const revBody = document.getElementById('revives-body');
      if (!m.recentReviveEvents.length) {
        revBody.innerHTML = '<tr><td colspan="6" class="empty">Sem eventos de vídeo/revive neste ID.</td></tr>';
      } else {
        revBody.innerHTML = m.recentReviveEvents.map(ev => {
          const watchText = ev.watchedSec != null ? ev.watchedSec.toFixed(1) + 's' : '—';
          let moneyText = 'Saldo: ' + ev.drachmasBefore + ' 🪙 (custo ' + ev.drachmasCost + ')';
          if (ev.action === 'life_bought') moneyText = '-' + ev.drachmasCost + ' 🪙 (' + ev.drachmasBefore + ' → ' + ev.drachmasAfter + ')';
          else if (ev.action === 'double_gold_video_completed') moneyText = '+' + (ev.drachmasBonus || 0) + ' 🪙 (' + ev.drachmasBefore + ' → ' + ev.drachmasAfter + ')';
          else if (ev.action === 'double_gold_video_started' || ev.action === 'double_gold_video_cancelled') moneyText = 'Alvo: +' + (ev.drachmasBonus || 0) + ' 🪙';
          return '<tr>' +
            '<td>' + fmtDateTime(ev.timestamp) + '</td>' +
            '<td><strong>' + actionLabel(ev.action) + '</strong>' + (ev.developerMode ? '<span class="dev-flag">DEV</span>' : '') + '</td>' +
            '<td>' + esc(ev.stageId) + ' <span style="color:#98a8c7;font-size:0.75rem">(' + esc(ev.levelName) + ')</span></td>' +
            '<td class="num">' + watchText + '</td>' +
            '<td class="num">' + moneyText + '</td>' +
            '<td class="mono" style="color:#98a8c7">' + esc(ev.deviceId) + '</td>' +
          '</tr>';
        }).join('');
      }

      // 6. TAB 4 — Abyss & Timeline
      document.getElementById('abyss-kpis').innerHTML = [
        ['Descidas no Abismo', ab.runs, 'Escopo: ' + esc(scope.label), true],
        ['Profundidade Máxima', ab.bestDepthMeters + 'm', 'Média: ' + ab.avgDepthMeters + 'm', true],
        ['Duração Média', fmtSec(ab.avgSec), 'Melhor tempo: ' + fmtSec(ab.bestSec) + ' (meta: 10m)', true],
        ['Ouro no Abismo', '+' + ab.totalDrachmasEarned.toLocaleString('pt-BR') + ' 🪙', 'Média +' + ab.avgDrachmasEarned + ' 🪙 / descida', false],
      ].map(([k, v, sub, hi]) =>
        '<div class="card ' + (hi ? 'highlight' : '') + '"><div class="card-label">' + k + '</div><div class="card-val">' + v + '</div><div class="card-sub">' + sub + '</div></div>'
      ).join('');

      const abyssBody = document.getElementById('abyss-runs-body');
      if (!ab.recentRuns.length) {
        abyssBody.innerHTML = '<tr><td colspan="6" class="empty">Nenhuma descida no Abismo registrada para este ID.</td></tr>';
      } else {
        abyssBody.innerHTML = ab.recentRuns.map(r =>
          '<tr>' +
            '<td>' + fmtDateTime(r.timestamp) + '</td>' +
            '<td class="num"><strong>⬇ ' + r.depthMeters + 'm</strong></td>' +
            '<td class="num">' + fmtSec(r.durationSec) + '</td>' +
            '<td class="num wr-mid">+' + r.drachmasEarned + ' 🪙</td>' +
            '<td>' + (r.outcome === 'loss' ? '💀 Fim' : '↩ Saiu') + '</td>' +
            '<td class="mono" style="color:#98a8c7">' + esc(r.deviceId) + '</td>' +
          '</tr>'
        ).join('');
      }

      const tlBody = document.getElementById('timeline-body');
      if (!scope.timeline.length) {
        tlBody.innerHTML = '<tr><td colspan="5" class="empty">Sem atividade registrada neste ID.</td></tr>';
      } else {
        tlBody.innerHTML = scope.timeline.map(item =>
          '<tr>' +
            '<td>' + fmtDateTime(item.timestamp) + '</td>' +
            '<td><span class="badge tone-' + esc(item.badgeTone) + '">' + esc(item.badge) + '</span>' + (item.developerMode ? '<span class="dev-flag">DEV</span>' : '') + '</td>' +
            '<td>' + esc(item.summary) + '</td>' +
            '<td style="color:#c7d8f7">' + esc(item.meta || '—') + '</td>' +
            '<td class="mono" style="color:#98a8c7">' + esc(item.deviceId) + '</td>' +
          '</tr>'
        ).join('');
      }
    }

    async function load() {
      try {
        const res = await fetch('/api/telemetry/report?mode=' + encodeURIComponent(selectedMode), { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        latestData = await res.json();
        render();
      } catch (err) {
        const livePill = document.getElementById('live-pill');
        livePill.className = 'live-pill err';
        livePill.innerHTML = '<span class="live-dot"></span> Servidor offline';
        document.getElementById('status-line').textContent = 'Erro ao ler /api/telemetry/report: ' + err.message;
      }
    }

    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.onclick = () => {
        selectedMode = btn.dataset.mode;
        selectedDeviceId = 'all';
        load();
      };
    });
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.onclick = () => switchTab(btn.dataset.tab);
    });
    document.getElementById('btn-refresh').onclick = load;
    document.getElementById('filter-world').onchange = render;
    document.getElementById('filter-kind').onchange = render;
    document.getElementById('sort-by').onchange = render;

    document.getElementById('btn-restore-link').onclick = async () => {
      if (selectedDeviceId === 'all') return;
      const restoreUrl = window.location.origin + '/?restoreId=' + encodeURIComponent(selectedDeviceId);
      try {
        await navigator.clipboard.writeText(restoreUrl);
        alert('Link de restauração copiado!\\n\\nEnvie para o celular do testador:\\n' + restoreUrl);
      } catch {
        prompt('Copie e envie este link para restaurar o progresso no celular do testador:', restoreUrl);
      }
    };

    document.getElementById('btn-rename-id').onclick = async () => {
      if (selectedDeviceId === 'all') return;
      const current = (latestData && latestData.playerLabels && latestData.playerLabels[selectedDeviceId]) || '';
      const next = prompt('Nome amigável para ' + selectedDeviceId + ' (deixe vazio para remover):', current);
      if (next === null) return;
      await fetch('/api/telemetry/player-label', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: selectedDeviceId, label: next }),
      });
      await load();
    };

    document.getElementById('btn-ping').onclick = async () => {
      try {
        const res = await fetch('/api/telemetry/health', { cache: 'no-store' });
        const data = await res.json();
        alert('Telemetria ATIVA!\\n\\nServidor: OK\\nPartidas gravadas: ' + data.stageRuns + '\\nEventos de vídeo/revive: ' + data.reviveEvents + '\\nÚltima gravação: ' + (data.lastEventAt ? fmtDateTime(data.lastEventAt) : 'Nenhuma'));
      } catch (err) {
        alert('Falha ao conectar na telemetria: ' + err.message);
      }
    };

    document.getElementById('btn-csv').onclick = () => {
      const scope = getActiveScope();
      if (!scope || !scope.stages.length) return;
      const header = ['stageId','worldId','levelName','encounterKind','attempts','wins','losses','quits','winRatePct','avgSec','avgWinSec','minSec','medianSec','maxSec','avgStars','totalVideoRevives','totalLivesBought','avgPositiveDrops','avgAtroposHits','avgDrachmasEarned'];
      const lines = [header.join(',')].concat(scope.stages.map(r => header.map(k => JSON.stringify(r[k] ?? '')).join(',')));
      const blob = new Blob([lines.join('\\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'godbreaker-telemetry-' + selectedDeviceId + '.csv';
      a.click();
    };

    document.getElementById('btn-clear-dev').onclick = async () => {
      if (!confirm('Limpar APENAS os logs marcados como Modo Desenvolvedor (preservando dados reais)?')) return;
      await fetch('/api/telemetry?mode=dev', { method: 'DELETE' });
      await load();
    };

    document.getElementById('btn-clear').onclick = async () => {
      if (!confirm('Limpar TODOS os logs locais de telemetria (dados reais + DEV)?')) return;
      await fetch('/api/telemetry', { method: 'DELETE' });
      selectedDeviceId = 'all';
      await load();
    };

    load();
    setInterval(load, 5000);
  </script>
</body>
</html>`;
}

function attachTelemetryMiddlewares(
  middlewares: Connect.Server,
  rootDir: string
): void {
  const stageFilePath = getTelemetryFilePath(rootDir);
  const reviveFilePath = getReviveFilePath(rootDir);
  const labelsFilePath = getLabelsFilePath(rootDir);

  const readJsonBody = (
    req: IncomingMessage,
    onDone: (raw: string) => void
  ): void => {
    req.setEncoding('utf8');
    let raw = '';
    req.on('data', (chunk: string) => {
      raw += chunk;
      if (raw.length > 262144) req.destroy();
    });
    req.on('end', () => onDone(raw));
  };

  middlewares.use((req: IncomingMessage, res: ServerResponse, next: Connect.NextFunction) => {
    const rawUrl = req.url || '';
    const [urlPath, queryStr = ''] = rawUrl.split('?');
    const query = new URLSearchParams(queryStr);

    if (urlPath === '/api/telemetry/health' && req.method === 'GET') {
      const events = readAllEvents(stageFilePath);
      const revives = readAllReviveEvents(reviveFilePath);
      const allTs = [...events.map((e) => e.timestamp), ...revives.map((r) => r.timestamp)]
        .filter(Boolean)
        .sort();
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(
        JSON.stringify({
          ok: true,
          stageRuns: events.filter((e) => !e.developerMode).length,
          reviveEvents: revives.filter((r) => !r.developerMode).length,
          devStageRuns: events.filter((e) => e.developerMode).length,
          devReviveEvents: revives.filter((r) => r.developerMode).length,
          lastEventAt: allTs[allTs.length - 1] ?? null,
          serverTime: new Date().toISOString(),
        })
      );
      return;
    }

    if (urlPath === '/api/telemetry' && req.method === 'POST') {
      readJsonBody(req, (raw) => {
        try {
          const parsed = JSON.parse(raw) as Partial<TelemetryRunEvent>;
          if (typeof parsed.stageId === 'string' && typeof parsed.durationSec === 'number') {
            safeAppendJsonLine(stageFilePath, {
              ...parsed,
              developerMode: Boolean(parsed.developerMode),
            });
          }
          res.statusCode = 204;
          res.setHeader('Cache-Control', 'no-store');
          res.end();
        } catch {
          res.statusCode = 400;
          res.end('Invalid JSON');
        }
      });
      return;
    }

    if (urlPath === '/api/telemetry/revive' && req.method === 'POST') {
      readJsonBody(req, (raw) => {
        try {
          const parsed = JSON.parse(raw) as Partial<ReviveTelemetryRow>;
          const normalized = normalizeReviveRow(parsed);
          if (normalized) {
            safeAppendJsonLine(reviveFilePath, normalized);
            const devPrefix = normalized.developerMode ? '[DEV]' : '';
            const tag = normalized.rewardPlacement === 'double_gold' ? '2X_GOLD' : 'REVIVE';
            const detail =
              normalized.action === 'life_bought'
                ? `-${normalized.drachmasCost} drachmas (saldo ${normalized.drachmasAfter})`
                : normalized.action === 'double_gold_video_completed'
                  ? `+${normalized.drachmasBonus} drachmas (${normalized.watchedSec ?? 30}s)`
                  : normalized.watchedSec != null
                    ? `${normalized.watchedSec}s`
                    : `saldo ${normalized.drachmasBefore}`;
            console.log(
              `[TELEMETRY]${devPrefix}[${tag}] ${normalized.deviceId} -> ${normalized.action} (${detail}) | stage=${normalized.stageId}`
            );
          }
          res.statusCode = 204;
          res.setHeader('Cache-Control', 'no-store');
          res.end();
        } catch {
          res.statusCode = 400;
          res.end('Invalid JSON');
        }
      });
      return;
    }

    if (urlPath === '/api/telemetry/save-backup' && req.method === 'POST') {
      readJsonBody(req, (raw) => {
        try {
          const parsed = JSON.parse(raw) as { deviceId?: string; save?: Record<string, unknown>; savedAt?: string };
          const safeId = sanitizeDeviceIdForFile(String(parsed.deviceId ?? ''));
          if (safeId && parsed.save && typeof parsed.save === 'object') {
            const savesDir = getSavesDirPath(rootDir);
            fs.mkdirSync(savesDir, { recursive: true });
            fs.writeFileSync(
              path.join(savesDir, `${safeId}.json`),
              JSON.stringify({ deviceId: safeId, savedAt: parsed.savedAt ?? new Date().toISOString(), save: parsed.save }),
              'utf8'
            );
          }
          res.statusCode = 204;
          res.setHeader('Cache-Control', 'no-store');
          res.end();
        } catch {
          res.statusCode = 400;
          res.end('Invalid JSON');
        }
      });
      return;
    }

    if (urlPath === '/api/telemetry/restore-save' && req.method === 'GET') {
      const targetId = query.get('deviceId') || '';
      const restored = buildRestorableSaveForDevice(rootDir, targetId);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      if (!restored) {
        res.statusCode = 404;
        res.end(JSON.stringify({ ok: false, error: 'Perfil não encontrado' }));
        return;
      }
      res.end(JSON.stringify({ ok: true, ...restored }));
      return;
    }

    if (urlPath === '/api/telemetry/player-label' && req.method === 'POST') {
      readJsonBody(req, (raw) => {
        try {
          const parsed = JSON.parse(raw) as { deviceId?: string; label?: string };
          if (typeof parsed.deviceId === 'string' && parsed.deviceId.trim()) {
            const labels = savePlayerLabel(
              labelsFilePath,
              parsed.deviceId.trim(),
              String(parsed.label ?? '')
            );
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(JSON.stringify({ ok: true, playerLabels: labels }));
            return;
          }
          res.statusCode = 400;
          res.end('Missing deviceId');
        } catch {
          res.statusCode = 400;
          res.end('Invalid JSON');
        }
      });
      return;
    }

    if (urlPath === '/api/telemetry' && req.method === 'DELETE') {
      const delMode = query.get('mode');
      if (delMode === 'dev') {
        const keepRuns = readAllEvents(stageFilePath).filter((e) => !e.developerMode);
        const keepRevs = readAllReviveEvents(reviveFilePath).filter((r) => !r.developerMode);
        if (fs.existsSync(stageFilePath)) {
          fs.writeFileSync(
            stageFilePath,
            keepRuns.map((e) => JSON.stringify(e)).join('\n') + (keepRuns.length ? '\n' : ''),
            'utf8'
          );
        }
        if (fs.existsSync(reviveFilePath)) {
          fs.writeFileSync(
            reviveFilePath,
            keepRevs.map((r) => JSON.stringify(r)).join('\n') + (keepRevs.length ? '\n' : ''),
            'utf8'
          );
        }
      } else {
        if (fs.existsSync(stageFilePath)) fs.unlinkSync(stageFilePath);
        if (fs.existsSync(reviveFilePath)) fs.unlinkSync(reviveFilePath);
      }
      res.statusCode = 204;
      res.setHeader('Cache-Control', 'no-store');
      res.end();
      return;
    }

    if (urlPath === '/api/telemetry/report' && req.method === 'GET') {
      const modeParam = query.get('mode');
      const mode: TelemetryDataMode =
        modeParam === 'dev' || modeParam === 'all' ? modeParam : 'real';
      const events = readAllEvents(stageFilePath);
      const reviveEvents = readAllReviveEvents(reviveFilePath);
      const playerLabels = readPlayerLabels(labelsFilePath);
      const report = buildReport(events, reviveEvents, playerLabels, mode);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify(report));
      return;
    }

    if ((urlPath === '/telemetry' || urlPath === '/telemetry/') && req.method === 'GET') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(buildDashboardHtml());
      return;
    }

    next();
  });
}

export function localTelemetryPlugin(): Plugin {
  return {
    name: 'godbreaker-local-telemetry',
    configureServer(server) {
      attachTelemetryMiddlewares(server.middlewares, server.config.root || process.cwd());
    },
    configurePreviewServer(server) {
      attachTelemetryMiddlewares(server.middlewares, server.config.root || process.cwd());
    },
  };
}
