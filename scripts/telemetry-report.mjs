import fs from 'node:fs';
import path from 'node:path';

const filePath = path.join(process.cwd(), 'telemetry', 'stage-runs.jsonl');

if (!fs.existsSync(filePath)) {
  console.log('Nenhum dado registrado ainda em telemetry/stage-runs.jsonl.');
  console.log('Jogue no servidor local (http://localhost:5173) ou abra http://localhost:5173/telemetry');
  process.exit(0);
}

const events = fs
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
  .filter((e) => e && typeof e.stageId === 'string' && typeof e.durationSec === 'number');

if (events.length === 0) {
  console.log('Arquivo telemetry/stage-runs.jsonl está vazio.');
  process.exit(0);
}

const byStage = new Map();
const devices = new Set();
for (const ev of events) {
  devices.add(ev.deviceId || 'anon');
  if (!byStage.has(ev.stageId)) byStage.set(ev.stageId, []);
  byStage.get(ev.stageId).push(ev);
}

const fmt = (s) => (s == null ? '-' : s < 60 ? `${s.toFixed(1)}s` : `${Math.floor(s / 60)}m${String(Math.round(s % 60)).padStart(2, '0')}s`);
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
    'Drops+': Number((list.reduce((a, e) => a + (e.positiveDropsSpawned || 0), 0) / list.length).toFixed(1)),
    Aparelhos: devs.size,
  });
}

rows.sort((a, b) => a.Stage.localeCompare(b.Stage, 'pt-BR', { numeric: true }));
console.log(`\n=== GodBreaker — Telemetria Local (${events.length} partidas • ${devices.size} aparelho(s)) ===\n`);
console.table(rows);
