import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

interface TelemetryRunEvent {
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
  videoRevivesUsed?: number;
  boughtLivesUsed?: number;
  drachmasSpentOnLives?: number;
  drachmasEarned?: number;
  abyssTier?: number;
  abyssDepthMeters?: number;
  deviceId: string;
  timestamp: string;
}

type ReviveAction =
  | 'video_started'
  | 'video_completed'
  | 'video_cancelled'
  | 'life_bought'
  | 'revive_declined';

interface ReviveTelemetryRow {
  action: ReviveAction;
  stageId: string;
  worldId: string;
  levelName: string;
  encounterKind: string;
  drachmasCost: number;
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
  uniqueDevices: number;
  lastPlayedAt: string;
}

interface PlayerMonetizationRow {
  deviceId: string;
  runs: number;
  videosStarted: number;
  videosCompleted: number;
  videosCancelled: number;
  livesBought: number;
  drachmasSpent: number;
  declined: number;
  lastActiveAt: string;
}

const VALID_REVIVE_ACTIONS = new Set<ReviveAction>([
  'video_started',
  'video_completed',
  'video_cancelled',
  'life_bought',
  'revive_declined',
]);

function getTelemetryFilePath(rootDir: string): string {
  return path.join(rootDir, 'telemetry', 'stage-runs.jsonl');
}

function getReviveFilePath(rootDir: string): string {
  return path.join(rootDir, 'telemetry', 'revive-events.jsonl');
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
          stageId: parsed.stageId,
          worldId: String(parsed.worldId ?? 'greece'),
          levelName: String(parsed.levelName ?? parsed.stageId),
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
      if (parsed.action && VALID_REVIVE_ACTIONS.has(parsed.action) && typeof parsed.stageId === 'string') {
        events.push({
          action: parsed.action,
          stageId: parsed.stageId,
          worldId: String(parsed.worldId ?? 'greece'),
          levelName: String(parsed.levelName ?? parsed.stageId),
          encounterKind: String(parsed.encounterKind ?? 'phase'),
          drachmasCost: Number(parsed.drachmasCost ?? 0),
          drachmasBefore: Number(parsed.drachmasBefore ?? 0),
          drachmasAfter: Number(parsed.drachmasAfter ?? 0),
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
        });
      }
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

function buildReport(events: TelemetryRunEvent[], reviveEvents: ReviveTelemetryRow[]) {
  const byStage = new Map<string, TelemetryRunEvent[]>();
  const allDevices = new Set<string>();
  const playerMap = new Map<string, PlayerMonetizationRow>();
  let totalSecSum = 0;

  const ensurePlayer = (deviceId: string, ts: string): PlayerMonetizationRow => {
    let row = playerMap.get(deviceId);
    if (!row) {
      row = {
        deviceId,
        runs: 0,
        videosStarted: 0,
        videosCompleted: 0,
        videosCancelled: 0,
        livesBought: 0,
        drachmasSpent: 0,
        declined: 0,
        lastActiveAt: ts,
      };
      playerMap.set(deviceId, row);
    }
    if (ts && ts > row.lastActiveAt) row.lastActiveAt = ts;
    return row;
  };

  for (const ev of events) {
    allDevices.add(ev.deviceId);
    ensurePlayer(ev.deviceId, ev.timestamp).runs += 1;
    totalSecSum += ev.durationSec;
    const list = byStage.get(ev.stageId);
    if (list) list.push(ev);
    else byStage.set(ev.stageId, [ev]);
  }

  let videosStarted = 0;
  let videosCompleted = 0;
  let videosCancelled = 0;
  let cancelledWatchSum = 0;
  let livesBought = 0;
  let totalDrachmasSpentOnLives = 0;
  let revivesDeclined = 0;

  for (const rev of reviveEvents) {
    allDevices.add(rev.deviceId);
    const pl = ensurePlayer(rev.deviceId, rev.timestamp);
    if (rev.action === 'video_started') {
      videosStarted += 1;
      pl.videosStarted += 1;
    } else if (rev.action === 'video_completed') {
      videosCompleted += 1;
      pl.videosCompleted += 1;
    } else if (rev.action === 'video_cancelled') {
      videosCancelled += 1;
      cancelledWatchSum += rev.watchedSec ?? 0;
      pl.videosCancelled += 1;
    } else if (rev.action === 'life_bought') {
      livesBought += 1;
      totalDrachmasSpentOnLives += rev.drachmasCost;
      pl.livesBought += 1;
      pl.drachmasSpent += rev.drachmasCost;
    } else if (rev.action === 'revive_declined') {
      revivesDeclined += 1;
      pl.declined += 1;
    }
  }

  const uniquePlayers = allDevices.size;
  const denomPlayers = Math.max(1, uniquePlayers);
  const denomRuns = Math.max(1, events.length);
  const reviveDecisionTotal = videosCompleted + livesBought + revivesDeclined;

  const stages: StageAggregateRow[] = [];
  for (const [stageId, list] of byStage.entries()) {
    const durations = list.map((e) => e.durationSec).sort((a, b) => a - b);
    const winDurations = list.filter((e) => e.outcome === 'win').map((e) => e.durationSec);
    const wins = winDurations.length;
    const losses = list.filter((e) => e.outcome === 'loss').length;
    const quits = list.filter((e) => e.outcome === 'quit').length;
    const devices = new Set(list.map((e) => e.deviceId));
    const latest = list[list.length - 1];

    const avgSec = durations.reduce((a, b) => a + b, 0) / Math.max(1, durations.length);
    const avgWinSec =
      winDurations.length > 0
        ? Number((winDurations.reduce((a, b) => a + b, 0) / winDurations.length).toFixed(1))
        : null;
    const avgStars =
      wins > 0
        ? Number((list.reduce((a, e) => a + (e.outcome === 'win' ? e.stars : 0), 0) / wins).toFixed(2))
        : 0;
    const avgPositiveDrops = Number(
      (list.reduce((a, e) => a + e.positiveDropsSpawned, 0) / Math.max(1, list.length)).toFixed(1)
    );
    const avgAtroposHits = Number(
      (list.reduce((a, e) => a + e.atroposHits, 0) / Math.max(1, list.length)).toFixed(2)
    );

    stages.push({
      stageId,
      worldId: latest.worldId,
      levelName: latest.levelName,
      encounterKind: latest.encounterKind,
      attempts: list.length,
      wins,
      losses,
      quits,
      winRatePct: Math.round((wins / Math.max(1, list.length)) * 100),
      avgSec: Number(avgSec.toFixed(1)),
      avgWinSec,
      minSec: Number(durations[0].toFixed(1)),
      medianSec: Number(calcMedian(durations).toFixed(1)),
      maxSec: Number(durations[durations.length - 1].toFixed(1)),
      avgStars,
      avgPositiveDrops,
      avgAtroposHits,
      uniqueDevices: devices.size,
      lastPlayedAt: latest.timestamp,
    });
  }

  stages.sort((a, b) => a.stageId.localeCompare(b.stageId, 'pt-BR', { numeric: true }));

  const byPlayer = Array.from(playerMap.values()).sort(
    (a, b) =>
      b.videosCompleted + b.livesBought - (a.videosCompleted + a.livesBought) ||
      b.runs - a.runs
  );

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalRuns: events.length,
      uniqueDevices: uniquePlayers,
      totalStagesPlayed: stages.length,
      overallAvgSec:
        events.length > 0 ? Number((totalSecSum / events.length).toFixed(1)) : 0,
    },
    monetization: {
      uniquePlayers,
      videosStarted,
      videosCompleted,
      videosCancelled,
      videoCompletionRatePct:
        videosStarted > 0 ? Math.round((videosCompleted / videosStarted) * 100) : 0,
      avgVideosPerPlayer: uniquePlayers > 0 ? Number((videosCompleted / denomPlayers).toFixed(2)) : 0,
      avgVideosPerRun: events.length > 0 ? Number((videosCompleted / denomRuns).toFixed(2)) : 0,
      avgWatchedSecOnCancel:
        videosCancelled > 0 ? Number((cancelledWatchSum / videosCancelled).toFixed(1)) : 0,
      livesBought,
      avgLivesBoughtPerPlayer: uniquePlayers > 0 ? Number((livesBought / denomPlayers).toFixed(2)) : 0,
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
      byPlayer,
      recentReviveEvents: reviveEvents.slice(-30).reverse(),
    },
    stages,
    recentRuns: events.slice(-25).reverse(),
  };
}

function buildDashboardHtml(): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>GodBreaker — Telemetria Local (Fases, Vídeos 30s & Vidas)</title>
  <style>
    :root {
      --bg: #0b132b;
      --panel: #111c3a;
      --border: rgba(201, 162, 77, 0.42);
      --gold: #f3d58d;
      --cyan: #7de8ff;
      --ok: #4de896;
      --warn: #f5b942;
      --bad: #ff5c5c;
      --muted: #98a8c7;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      background: radial-gradient(circle at top, #132148 0%, var(--bg) 65%);
      color: #eef4ff;
      min-height: 100vh;
    }
    .wrap { max-width: 1220px; margin: 0 auto; }
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 18px;
      padding-bottom: 14px;
      border-bottom: 1px solid var(--border);
    }
    h1 {
      margin: 0;
      font-family: Georgia, serif;
      font-size: 1.45rem;
      color: var(--gold);
      letter-spacing: 0.04em;
    }
    h2 {
      font-size: 1.02rem;
      color: var(--cyan);
      margin: 22px 0 10px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .sub { color: var(--muted); font-size: 0.84rem; margin-top: 4px; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; }
    button, select {
      background: #17254a;
      color: #eef4ff;
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 7px 12px;
      font-size: 0.84rem;
      font-weight: 600;
      cursor: pointer;
    }
    button:hover { background: #1f3263; }
    button.danger { border-color: rgba(255, 92, 92, 0.55); color: #ffb3b3; }
    .cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
      gap: 12px;
      margin-bottom: 16px;
    }
    .card {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 13px 15px;
    }
    .card.highlight {
      border-color: rgba(125, 232, 255, 0.55);
      background: linear-gradient(180deg, rgba(19, 34, 72, 0.96), var(--panel));
    }
    .card-label { font-size: 0.72rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; }
    .card-val { font-size: 1.48rem; font-weight: 800; color: var(--gold); margin-top: 4px; }
    .card-sub { font-size: 0.74rem; color: var(--muted); margin-top: 4px; }
    .controls {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
      margin-bottom: 12px;
    }
    .table-wrap {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 12px;
      overflow-x: auto;
    }
    table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    th, td { padding: 9px 11px; text-align: left; border-bottom: 1px solid rgba(255,255,255,0.07); white-space: nowrap; }
    th { background: rgba(6, 11, 24, 0.65); color: var(--gold); font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.05em; }
    tr:hover td { background: rgba(125, 232, 255, 0.05); }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .badge { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 0.72rem; font-weight: 700; }
    .b-greece { background: rgba(0, 212, 255, 0.16); color: #7de8ff; }
    .b-mesopotamia { background: rgba(245, 158, 11, 0.18); color: #fcd34d; }
    .b-aethel { background: rgba(167, 139, 250, 0.2); color: #d8b4fe; }
    .wr-hi { color: var(--ok); font-weight: 700; }
    .wr-mid { color: var(--warn); font-weight: 700; }
    .wr-lo { color: var(--bad); font-weight: 700; }
    .empty { padding: 30px 18px; text-align: center; color: var(--muted); }
    .live-dot {
      display: inline-block;
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: #4de896;
      box-shadow: 0 0 10px #4de896;
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>⚔ GodBreaker — Telemetria Local (Vídeos 30s, Vidas & Fases)</h1>
        <div class="sub" id="status-line">Escutando ao vivo (atualiza a cada 5s)...</div>
      </div>
      <div class="actions">
        <button id="btn-refresh">↻ Atualizar</button>
        <button id="btn-csv">⬇ Exportar CSV</button>
        <button id="btn-clear" class="danger">🗑 Limpar Logs</button>
      </div>
    </header>

    <h2><span class="live-dot"></span> POC Vídeo 30s & Compra de Vidas (Médias ao Vivo)</h2>
    <div class="cards" id="monetization-cards"></div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Jogador (Dispositivo)</th>
            <th class="num">Partidas</th>
            <th class="num">Vídeos Iniciados</th>
            <th class="num">Vídeos 30s Completos</th>
            <th class="num">Vídeos Cancelados</th>
            <th class="num">Vidas Compradas</th>
            <th class="num">Dracmas Gastas</th>
            <th class="num">Recusou Revive</th>
          </tr>
        </thead>
        <tbody id="players-body"></tbody>
      </table>
    </div>

    <h2>🎬 Últimas 30 Decisões no Modal "Mais Vidas"</h2>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Hora</th>
            <th>Ação</th>
            <th>Fase</th>
            <th class="num">Tempo Vídeo</th>
            <th class="num">Custo / Saldo</th>
            <th>Jogador</th>
          </tr>
        </thead>
        <tbody id="revives-body"></tbody>
      </table>
    </div>

    <h2>⏱ Desempenho por Fase</h2>
    <div class="cards" id="summary-cards"></div>

    <div class="controls">
      <label>Panteão:
        <select id="filter-world">
          <option value="all">Todos</option>
          <option value="greece">Grécia</option>
          <option value="mesopotamia">Mesopotâmia</option>
          <option value="aethel">Aethel</option>
        </select>
      </label>
      <label>Ordenar por:
        <select id="sort-by">
          <option value="stage">Ordem da Fase</option>
          <option value="avgDesc">Maior Tempo Médio</option>
          <option value="winAsc">Menor Taxa de Vitória</option>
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
            <th class="num">Médio (Vitória)</th>
            <th class="num">Mín / Med / Máx</th>
            <th class="num">★ Média</th>
            <th class="num">Drops+</th>
            <th class="num">Átropos</th>
            <th class="num">Aparelhos</th>
          </tr>
        </thead>
        <tbody id="stages-body"></tbody>
      </table>
    </div>

    <h2>Últimas 25 Partidas Registradas</h2>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Hora</th>
            <th>Fase</th>
            <th>Resultado</th>
            <th class="num">Duração</th>
            <th class="num">★</th>
            <th class="num">Vídeos</th>
            <th class="num">Vidas $</th>
            <th>Dispositivo</th>
          </tr>
        </thead>
        <tbody id="recent-body"></tbody>
      </table>
    </div>
  </div>

  <script>
    let latestData = null;

    function fmtSec(sec) {
      if (sec == null || !Number.isFinite(sec)) return '—';
      const s = Math.round(sec);
      if (s < 60) return sec.toFixed(1) + 's';
      const m = Math.floor(s / 60);
      const r = s % 60;
      return m + 'm ' + String(r).padStart(2, '0') + 's';
    }

    function actionLabel(act) {
      if (act === 'video_started') return '▶ Iniciou Vídeo 30s';
      if (act === 'video_completed') return '🎬 Vídeo 30s Completo (+1 ♥)';
      if (act === 'video_cancelled') return '⏹ Cancelou Vídeo Cedo';
      if (act === 'life_bought') return '🪙 Comprou +1 Vida';
      if (act === 'revive_declined') return '✕ Recusou Revive';
      return act;
    }

    function render() {
      if (!latestData) return;
      const s = latestData.summary;
      const m = latestData.monetization;
      document.getElementById('status-line').textContent =
        'Escutando ao vivo • Atualizado em ' + new Date(latestData.generatedAt).toLocaleTimeString('pt-BR') +
        ' • telemetry/stage-runs.jsonl + telemetry/revive-events.jsonl';

      document.getElementById('monetization-cards').innerHTML = [
        ['Média Vídeos / Jogador', m.avgVideosPerPlayer.toFixed(2), m.videosCompleted + ' completos (' + m.videoCompletionRatePct + '% conclusão)', true],
        ['Média Vidas Compradas / Jogador', m.avgLivesBoughtPerPlayer.toFixed(2), m.livesBought + ' compras (' + m.totalDrachmasSpentOnLives + ' Dracmas)', true],
        ['Média Vídeos / Partida', m.avgVideosPerRun.toFixed(2), m.videosStarted + ' iniciados • ' + m.videosCancelled + ' cancelados', false],
        ['Média Vidas Compradas / Partida', m.avgLivesBoughtPerRun.toFixed(2), 'Média ' + m.avgDrachmasSpentPerPlayer + ' Dracmas/jogador', false],
        ['Conversão no Revive', m.reviveConversionPct + '%', m.revivesDeclined + ' recusas • ' + m.uniquePlayers + ' jogador(es)', false],
      ].map(([k, v, sub, hi]) =>
        '<div class="card ' + (hi ? 'highlight' : '') + '"><div class="card-label">' + k + '</div><div class="card-val">' + v + '</div><div class="card-sub">' + sub + '</div></div>'
      ).join('');

      const playersBody = document.getElementById('players-body');
      if (!m.byPlayer || m.byPlayer.length === 0) {
        playersBody.innerHTML = '<tr><td colspan="8" class="empty">Aguardando jogadores no servidor local...</td></tr>';
      } else {
        playersBody.innerHTML = m.byPlayer.map(p =>
          '<tr>' +
            '<td style="font-family:monospace">' + p.deviceId + '</td>' +
            '<td class="num">' + p.runs + '</td>' +
            '<td class="num">' + p.videosStarted + '</td>' +
            '<td class="num wr-hi">' + p.videosCompleted + '</td>' +
            '<td class="num wr-lo">' + p.videosCancelled + '</td>' +
            '<td class="num wr-mid">' + p.livesBought + '</td>' +
            '<td class="num">' + p.drachmasSpent + ' 🪙</td>' +
            '<td class="num">' + p.declined + '</td>' +
          '</tr>'
        ).join('');
      }

      const revBody = document.getElementById('revives-body');
      const revents = m.recentReviveEvents || [];
      if (revents.length === 0) {
        revBody.innerHTML = '<tr><td colspan="6" class="empty">Nenhuma decisão de vídeo/compra de vida registrada ainda.</td></tr>';
      } else {
        revBody.innerHTML = revents.map(ev => {
          const hhmm = ev.timestamp ? new Date(ev.timestamp).toLocaleTimeString('pt-BR') : '—';
          const watchText = ev.watchedSec != null ? ev.watchedSec.toFixed(1) + 's' : '—';
          const moneyText = ev.action === 'life_bought'
            ? '-' + ev.drachmasCost + ' 🪙 (' + ev.drachmasBefore + ' → ' + ev.drachmasAfter + ')'
            : 'Saldo: ' + ev.drachmasBefore + ' 🪙 (custo ' + ev.drachmasCost + ')';
          return '<tr>' +
            '<td>' + hhmm + '</td>' +
            '<td><strong>' + actionLabel(ev.action) + '</strong></td>' +
            '<td>' + ev.stageId + ' <span style="color:#98a8c7;font-size:0.75rem">(' + ev.levelName + ')</span></td>' +
            '<td class="num">' + watchText + '</td>' +
            '<td class="num">' + moneyText + '</td>' +
            '<td style="color:#98a8c7;font-family:monospace">' + ev.deviceId + '</td>' +
          '</tr>';
        }).join('');
      }

      document.getElementById('summary-cards').innerHTML = [
        ['Partidas Registradas', s.totalRuns],
        ['Dispositivos Únicos', s.uniqueDevices],
        ['Fases Jogadas', s.totalStagesPlayed],
        ['Tempo Médio Geral', fmtSec(s.overallAvgSec)],
      ].map(([k, v]) => '<div class="card"><div class="card-label">' + k + '</div><div class="card-val">' + v + '</div></div>').join('');

      const filterWorld = document.getElementById('filter-world').value;
      const sortBy = document.getElementById('sort-by').value;
      let rows = latestData.stages.filter(r => filterWorld === 'all' || r.worldId === filterWorld);

      if (sortBy === 'avgDesc') rows.sort((a, b) => b.avgSec - a.avgSec);
      else if (sortBy === 'winAsc') rows.sort((a, b) => a.winRatePct - b.winRatePct || b.attempts - a.attempts);
      else if (sortBy === 'attemptsDesc') rows.sort((a, b) => b.attempts - a.attempts);
      else rows.sort((a, b) => a.stageId.localeCompare(b.stageId, 'pt-BR', { numeric: true }));

      const body = document.getElementById('stages-body');
      if (rows.length === 0) {
        body.innerHTML = '<tr><td colspan="11" class="empty">Nenhuma partida registrada ainda. Jogue qualquer fase em localhost ou pelo Wi-Fi!</td></tr>';
      } else {
        body.innerHTML = rows.map(r => {
          const wrCls = r.winRatePct >= 70 ? 'wr-hi' : r.winRatePct >= 40 ? 'wr-mid' : 'wr-lo';
          return '<tr>' +
            '<td><strong>' + r.stageId + '</strong><br><span style="color:#98a8c7;font-size:0.75rem">' + r.levelName + '</span></td>' +
            '<td><span class="badge b-' + r.worldId + '">' + r.worldId + '</span></td>' +
            '<td class="num">' + r.attempts + ' <span style="color:#98a8c7;font-size:0.74rem">(' + r.wins + 'V/' + r.losses + 'D/' + r.quits + 'S)</span></td>' +
            '<td class="num ' + wrCls + '">' + r.winRatePct + '%</td>' +
            '<td class="num"><strong>' + fmtSec(r.avgSec) + '</strong></td>' +
            '<td class="num">' + fmtSec(r.avgWinSec) + '</td>' +
            '<td class="num" style="color:#98a8c7">' + fmtSec(r.minSec) + ' / ' + fmtSec(r.medianSec) + ' / ' + fmtSec(r.maxSec) + '</td>' +
            '<td class="num">' + (r.wins > 0 ? r.avgStars.toFixed(1) + ' ★' : '—') + '</td>' +
            '<td class="num">' + r.avgPositiveDrops + '</td>' +
            '<td class="num">' + r.avgAtroposHits + '</td>' +
            '<td class="num">' + r.uniqueDevices + '</td>' +
          '</tr>';
        }).join('');
      }

      const recentBody = document.getElementById('recent-body');
      const recents = latestData.recentRuns || [];
      if (recents.length === 0) {
        recentBody.innerHTML = '<tr><td colspan="8" class="empty">Sem partidas recentes.</td></tr>';
      } else {
        recentBody.innerHTML = recents.map(ev => {
          const outLabel = ev.outcome === 'win' ? '✅ Vitória' : ev.outcome === 'loss' ? '💀 Derrota' : '↩ Saiu';
          const hhmm = ev.timestamp ? new Date(ev.timestamp).toLocaleTimeString('pt-BR') : '—';
          return '<tr>' +
            '<td>' + hhmm + '</td>' +
            '<td><strong>' + ev.stageId + '</strong> (' + ev.levelName + ')</td>' +
            '<td>' + outLabel + '</td>' +
            '<td class="num">' + fmtSec(ev.durationSec) + '</td>' +
            '<td class="num">' + (ev.outcome === 'win' ? ev.stars + ' ★' : '—') + '</td>' +
            '<td class="num">' + (ev.videoRevivesUsed || 0) + '</td>' +
            '<td class="num">' + (ev.boughtLivesUsed || 0) + '</td>' +
            '<td style="color:#98a8c7;font-family:monospace">' + ev.deviceId + '</td>' +
          '</tr>';
        }).join('');
      }
    }

    async function load() {
      const res = await fetch('/api/telemetry/report');
      latestData = await res.json();
      render();
    }

    document.getElementById('btn-refresh').onclick = load;
    document.getElementById('filter-world').onchange = render;
    document.getElementById('sort-by').onchange = render;
    document.getElementById('btn-csv').onclick = () => {
      if (!latestData || !latestData.stages.length) return;
      const header = ['stageId','worldId','levelName','attempts','wins','losses','quits','winRatePct','avgSec','avgWinSec','minSec','medianSec','maxSec','avgStars','avgPositiveDrops','avgAtroposHits','uniqueDevices'];
      const lines = [header.join(',')].concat(latestData.stages.map(r => header.map(k => JSON.stringify(r[k] ?? '')).join(',')));
      const blob = new Blob([lines.join('\\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'godbreaker-stage-telemetry.csv';
      a.click();
    };
    document.getElementById('btn-clear').onclick = async () => {
      if (!confirm('Limpar todos os logs locais de telemetria (partidas + vídeos/vidas)?')) return;
      await fetch('/api/telemetry', { method: 'DELETE' });
      await load();
    };

    load();
    setInterval(load, 5000);
  </script>
</body>
</html>`;
}

export function localTelemetryPlugin(): Plugin {
  return {
    name: 'godbreaker-local-telemetry',
    apply: 'serve',
    configureServer(server) {
      const rootDir = server.config.root || process.cwd();
      const stageFilePath = getTelemetryFilePath(rootDir);
      const reviveFilePath = getReviveFilePath(rootDir);

      server.middlewares.use((req, res, next) => {
        const urlPath = (req.url || '').split('?')[0];

        if (urlPath === '/api/telemetry' && req.method === 'POST') {
          let raw = '';
          req.on('data', (chunk) => {
            raw += chunk;
            if (raw.length > 16384) req.destroy();
          });
          req.on('end', () => {
            try {
              const parsed = JSON.parse(raw) as Partial<TelemetryRunEvent>;
              if (typeof parsed.stageId === 'string' && typeof parsed.durationSec === 'number') {
                fs.mkdirSync(path.dirname(stageFilePath), { recursive: true });
                fs.appendFileSync(stageFilePath, `${JSON.stringify(parsed)}\n`, 'utf8');
              }
              res.statusCode = 204;
              res.end();
            } catch {
              res.statusCode = 400;
              res.end('Invalid JSON');
            }
          });
          return;
        }

        if (urlPath === '/api/telemetry/revive' && req.method === 'POST') {
          let raw = '';
          req.on('data', (chunk) => {
            raw += chunk;
            if (raw.length > 16384) req.destroy();
          });
          req.on('end', () => {
            try {
              const parsed = JSON.parse(raw) as Partial<ReviveTelemetryRow>;
              if (parsed.action && VALID_REVIVE_ACTIONS.has(parsed.action) && typeof parsed.stageId === 'string') {
                fs.mkdirSync(path.dirname(reviveFilePath), { recursive: true });
                fs.appendFileSync(reviveFilePath, `${JSON.stringify(parsed)}\n`, 'utf8');
                const detail =
                  parsed.action === 'life_bought'
                    ? `-${parsed.drachmasCost ?? 0} drachmas (saldo ${parsed.drachmasAfter ?? 0})`
                    : parsed.watchedSec != null
                      ? `${parsed.watchedSec}s`
                      : `saldo ${parsed.drachmasBefore ?? 0}`;
                console.log(
                  `[TELEMETRY][REVIVE] ${parsed.deviceId ?? 'anon'} -> ${parsed.action} (${detail}) | stage=${parsed.stageId}`
                );
              }
              res.statusCode = 204;
              res.end();
            } catch {
              res.statusCode = 400;
              res.end('Invalid JSON');
            }
          });
          return;
        }

        if (urlPath === '/api/telemetry' && req.method === 'DELETE') {
          if (fs.existsSync(stageFilePath)) fs.unlinkSync(stageFilePath);
          if (fs.existsSync(reviveFilePath)) fs.unlinkSync(reviveFilePath);
          res.statusCode = 204;
          res.end();
          return;
        }

        if (urlPath === '/api/telemetry/report' && req.method === 'GET') {
          const events = readAllEvents(stageFilePath);
          const reviveEvents = readAllReviveEvents(reviveFilePath);
          const report = buildReport(events, reviveEvents);
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(report));
          return;
        }

        if ((urlPath === '/telemetry' || urlPath === '/telemetry/') && req.method === 'GET') {
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(buildDashboardHtml());
          return;
        }

        next();
      });
    },
  };
}
