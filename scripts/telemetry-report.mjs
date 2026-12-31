import fs from 'node:fs';
import path from 'node:path';

const stageFilePath = path.join(process.cwd(), 'telemetry', 'stage-runs.jsonl');
const reviveFilePath = path.join(process.cwd(), 'telemetry', 'revive-events.jsonl');

function readJsonl(filePath) {
  if (!fs.existsSync(filePath)) return [];
  return fs
    .readFileSync(filePath, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      try {
        return JSON.parse(l);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

const events = readJsonl(stageFilePath).filter(
  (e) => typeof e.stageId === 'string' && typeof e.durationSec === 'number'
);
const revives = readJsonl(reviveFilePath).filter(
  (e) => typeof e.action === 'string' && typeof e.stageId === 'string'
);

if (events.length === 0 && revives.length === 0) {
  console.log('Nenhum dado registrado ainda em telemetry/.');
  console.log('Jogue no servidor local (http://localhost:5173) ou abra http://localhost:5173/telemetry');
  process.exit(0);
}

const allPlayers = new Set();
for (const ev of events) allPlayers.add(ev.deviceId || 'anon');
for (const rv of revives) allPlayers.add(rv.deviceId || 'anon');

const playerCount = Math.max(1, allPlayers.size);
const runCount = Math.max(1, events.length);

const videosStarted = revives.filter((r) => r.action === 'video_started').length;
const videosCompleted = revives.filter((r) => r.action === 'video_completed').length;
const videosCancelled = revives.filter((r) => r.action === 'video_cancelled').length;
const livesBought = revives.filter((r) => r.action === 'life_bought').length;
const drachmasSpent = revives
  .filter((r) => r.action === 'life_bought')
  .reduce((s, r) => s + Number(r.drachmasCost || 0), 0);
const revivesDeclined = revives.filter((r) => r.action === 'revive_declined').length;
const decisions = videosCompleted + livesBought + revivesDeclined;

console.log(
  `\n=== GodBreaker — POC Vídeo 30s & Compra de Vidas (${allPlayers.size} jogador(es) • ${events.length} partida(s)) ===\n`
);
console.table([
  {
    'Vídeos 30s Completos': videosCompleted,
    'Vídeos Iniciados / Cancelados': `${videosStarted} / ${videosCancelled}`,
    'Média Vídeos / Jogador': (videosCompleted / playerCount).toFixed(2),
    'Média Vídeos / Partida': events.length > 0 ? (videosCompleted / runCount).toFixed(2) : '0.00',
    'Vidas Compradas ($)': livesBought,
    'Média Vidas $ / Jogador': (livesBought / playerCount).toFixed(2),
    'Média Vidas $ / Partida': events.length > 0 ? (livesBought / runCount).toFixed(2) : '0.00',
    'Dracmas Gastas': drachmasSpent,
    'Recusas': revivesDeclined,
    'Conversão Revive': decisions > 0 ? `${Math.round(((videosCompleted + livesBought) / decisions) * 100)}%` : '0%',
  },
]);

if (events.length > 0) {
  const byStage = new Map();
  for (const ev of events) {
    if (!byStage.has(ev.stageId)) byStage.set(ev.stageId, []);
    byStage.get(ev.stageId).push(ev);
  }

  const fmt = (s) =>
    s == null
      ? '-'
      : s < 60
        ? `${s.toFixed(1)}s`
        : `${Math.floor(s / 60)}m${String(Math.round(s % 60)).padStart(2, '0')}s`;
  const rows = [];
  for (const [stageId, list] of byStage.entries()) {
    const durs = list.map((e) => e.durationSec).sort((a, b) => a - b);
    const wins = list.filter((e) => e.outcome === 'win');
    const avg = durs.reduce((a, b) => a + b, 0) / durs.length;
    const winAvg = wins.length > 0 ? wins.reduce((a, e) => a + e.durationSec, 0) / wins.length : null;
    const devs = new Set(list.map((e) => e.deviceId || 'anon'));
    rows.push({
      Stage: stageId,
      Nome: list[list.length - 1].levelName || stageId,
      Tentativas: list.length,
      'Vit%': `${Math.round((wins.length / list.length) * 100)}%`,
      'Tempo Médio': fmt(avg),
      'Médio (Vit)': fmt(winAvg),
      'Mín / Máx': `${fmt(durs[0])} / ${fmt(durs[durs.length - 1])}`,
      Aparelhos: devs.size,
    });
  }

  rows.sort((a, b) => a.Stage.localeCompare(b.Stage, 'pt-BR', { numeric: true }));
  console.log(`\n=== Tempo Médio por Fase (${events.length} partidas) ===\n`);
  console.table(rows);
}
