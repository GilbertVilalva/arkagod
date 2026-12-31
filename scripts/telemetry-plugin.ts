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
  abyssTier?: number;
  abyssDepthMeters?: number;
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

function getTelemetryFilePath(rootDir: string): string {
  return path.join(rootDir, 'telemetry', 'stage-runs.jsonl');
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

function calcMedian(sortedNums: number[]): number {
  if (sortedNums.length === 0) return 0;
  const mid = Math.floor(sortedNums.length / 2);
  if (sortedNums.length % 2 === 1) return sortedNums[mid];
  return (sortedNums[mid - 1] + sortedNums[mid]) / 2;
}

function buildReport(events: TelemetryRunEvent[]) {
  const byStage = new Map<string, TelemetryRunEvent[]>();
  const allDevices = new Set<string>();
  let totalSecSum = 0;

  for (const ev of events) {
    allDevices.add(ev.deviceId);
    totalSecSum += ev.durationSec;
    const list = byStage.get(ev.stageId);
    if (list) list.push(ev);
    else byStage.set(ev.stageId, [ev]);
  }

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

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalRuns: events.length,
      uniqueDevices: allDevices.size,
      totalStagesPlayed: stages.length,
      overallAvgSec:
        events.length > 0 ? Number((totalSecSum / events.length).toFixed(1)) : 0,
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
  <title>GodBreaker — Relatório de Tempo por Fase (Local)</title>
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
    .wrap { max-width: 1180px; margin: 0 auto; }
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
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
      margin-bottom: 18px;
    }
    .card {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 14px 16px;
    }
    .card-label { font-size: 0.74rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; }
    .card-val { font-size: 1.55rem; font-weight: 800; color: var(--gold); margin-top: 4px; }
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
    table { width: 100%; border-collapse: collapse; font-size: 0.86rem; }
    th, td { padding: 10px 12px; text-align: left; border-bottom: 1px solid rgba(255,255,255,0.07); white-space: nowrap; }
    th { background: rgba(6, 11, 24, 0.65); color: var(--gold); font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.05em; }
    tr:hover td { background: rgba(125, 232, 255, 0.05); }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .badge { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 0.72rem; font-weight: 700; }
    .b-greece { background: rgba(0, 212, 255, 0.16); color: #7de8ff; }
    .b-mesopotamia { background: rgba(245, 158, 11, 0.18); color: #fcd34d; }
    .b-aethel { background: rgba(167, 139, 250, 0.2); color: #d8b4fe; }
    .wr-hi { color: var(--ok); font-weight: 700; }
    .wr-mid { color: var(--warn); font-weight: 700; }
    .wr-lo { color: var(--bad); font-weight: 700; }
    .empty { padding: 36px 20px; text-align: center; color: var(--muted); }
    .recent { margin-top: 20px; }
    .recent h2 { font-size: 1rem; color: var(--cyan); margin: 0 0 10px; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>⚔ GodBreaker — Telemetria Local por Fase</h1>
        <div class="sub" id="status-line">Carregando dados de telemetry/stage-runs.jsonl...</div>
      </div>
      <div class="actions">
        <button id="btn-refresh">↻ Atualizar</button>
        <button id="btn-csv">⬇ Exportar CSV</button>
        <button id="btn-clear" class="danger">🗑 Limpar Logs</button>
      </div>
    </header>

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

    <div class="recent">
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
              <th class="num">Drops+</th>
              <th class="num">Átropos</th>
              <th>Dispositivo</th>
            </tr>
          </thead>
          <tbody id="recent-body"></tbody>
        </table>
      </div>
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

    function render() {
      if (!latestData) return;
      const s = latestData.summary;
      document.getElementById('status-line').textContent =
        'Atualizado em ' + new Date(latestData.generatedAt).toLocaleTimeString('pt-BR') +
        ' • Fonte: telemetry/stage-runs.jsonl';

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
        body.innerHTML = '<tr><td colspan="11" class="empty">Nenhuma partida registrada ainda. Jogue qualquer fase em localhost ou pelo Wi-Fi e clique em Atualizar!</td></tr>';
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
            '<td class="num">' + ev.positiveDropsSpawned + '</td>' +
            '<td class="num">' + ev.atroposHits + '</td>' +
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
      if (!confirm('Limpar todos os logs locais de telemetria?')) return;
      await fetch('/api/telemetry', { method: 'DELETE' });
      await load();
    };

    load();
    setInterval(load, 10000);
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
      const filePath = getTelemetryFilePath(rootDir);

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
                fs.mkdirSync(path.dirname(filePath), { recursive: true });
                fs.appendFileSync(filePath, `${JSON.stringify(parsed)}\n`, 'utf8');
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
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
          res.statusCode = 204;
          res.end();
          return;
        }

        if (urlPath === '/api/telemetry/report' && req.method === 'GET') {
          const events = readAllEvents(filePath);
          const report = buildReport(events);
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
