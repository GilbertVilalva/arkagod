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

const isDoubleGold = (r) =>
  r.rewardPlacement === 'double_gold' ||
  String(r.action || '').startsWith('double_gold_') ||
  (Number(r.gameOverVisit ?? 1) === 0 && String(r.action || '').startsWith('video_'));

const videosLifeStarted = revives.filter((r) => !isDoubleGold(r) && r.action === 'video_started').length;
const videosLifeCompleted = revives.filter((r) => !isDoubleGold(r) && r.action === 'video_completed').length;
const videosLifeCancelled = revives.filter((r) => !isDoubleGold(r) && r.action === 'video_cancelled').length;

const videosGoldStarted = revives.filter(
  (r) => isDoubleGold(r) && (r.action === 'double_gold_video_started' || r.action === 'video_started')
).length;
const videosGoldCompletedRows = revives.filter(
  (r) => isDoubleGold(r) && (r.action === 'double_gold_video_completed' || r.action === 'video_completed')
);
const videosGoldCompleted = videosGoldCompletedRows.length;
const videosGoldCancelled = revives.filter(
  (r) => isDoubleGold(r) && (r.action === 'double_gold_video_cancelled' || r.action === 'video_cancelled')
).length;
const totalGoldBonus = videosGoldCompletedRows.reduce(
  (s, r) => s + Number(r.drachmasBonus ?? Math.max(0, Number(r.drachmasAfter || 0) - Number(r.drachmasBefore || 0))),
  0
);

const livesBought = revives.filter((r) => r.action === 'life_bought').length;
const drachmasSpent = revives
  .filter((r) => r.action === 'life_bought')
  .reduce((s, r) => s + Number(r.drachmasCost || 0), 0);
const revivesDeclined = revives.filter((r) => r.action === 'revive_declined').length;
const decisions = videosLifeCompleted + livesBought + revivesDeclined;

console.log(
  `\n=== GodBreaker — Vídeos 30s (+1 Vida vs. 2× Ouro) & Vidas Compradas (${allPlayers.size} jogador(es) • ${events.length} partida(s)) ===\n`
);
console.table([
  {
    'Vídeo +1 Vida (Comp/Inic/Canc)': `${videosLifeCompleted} / ${videosLifeStarted} / ${videosLifeCancelled}`,
    'Média +1 Vida / Jogador': (videosLifeCompleted / playerCount).toFixed(2),
    'Vídeo 2× Ouro (Comp/Inic/Canc)': `${videosGoldCompleted} / ${videosGoldStarted} / ${videosGoldCancelled}`,
    'Média 2× Ouro / Jogador': (videosGoldCompleted / playerCount).toFixed(2),
    'Ouro Extra 2×': `+${totalGoldBonus}`,
    'Vidas Compradas ($)': livesBought,
    'Dracmas Gastas': drachmasSpent,
    'Recusas Revive': revivesDeclined,
    'Conversão Revive': decisions > 0 ? `${Math.round(((videosLifeCompleted + livesBought) / decisions) * 100)}%` : '0%',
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
