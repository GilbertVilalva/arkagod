import fs from 'node:fs';
import path from 'node:path';

const stageFilePath = path.join(process.cwd(), 'telemetry', 'stage-runs.jsonl');
const reviveFilePath = path.join(process.cwd(), 'telemetry', 'revive-events.jsonl');
const labelsFilePath = path.join(process.cwd(), 'telemetry', 'player-labels.json');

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

function readLabels(filePath) {
  if (!fs.existsSync(filePath)) return {};
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) || {};
  } catch {
    return {};
  }
}

const fmt = (s) =>
  s == null || !Number.isFinite(s)
    ? '-'
    : s < 60
      ? `${s.toFixed(1)}s`
      : `${Math.floor(s / 60)}m${String(Math.round(s % 60)).padStart(2, '0')}s`;

const showDevOnly = process.argv.includes('--dev');
const allEvents = readJsonl(stageFilePath).filter(
  (e) => typeof e.stageId === 'string' && typeof e.durationSec === 'number'
);
const allRevives = readJsonl(reviveFilePath).filter(
  (e) => typeof e.action === 'string' && typeof e.stageId === 'string'
);
const devEventsCount = allEvents.filter((e) => Boolean(e.developerMode)).length;
const devRevivesCount = allRevives.filter((r) => Boolean(r.developerMode)).length;
const events = allEvents.filter((e) => (showDevOnly ? Boolean(e.developerMode) : !e.developerMode));
const revives = allRevives.filter((r) => (showDevOnly ? Boolean(r.developerMode) : !r.developerMode));
const labels = readLabels(labelsFilePath);

if (events.length === 0 && revives.length === 0) {
  console.log(
    showDevOnly
      ? 'Nenhum dado em Modo Desenvolvedor registrado ainda.'
      : 'Nenhum dado real registrado ainda em telemetry/.'
  );
  if (!showDevOnly && (devEventsCount > 0 || devRevivesCount > 0)) {
    console.log(`(${devEventsCount} partidas + ${devRevivesCount} eventos de vídeo isolados em Modo Desenvolvedor — rode com --dev para visualizar)`);
  }
  process.exit(0);
}

const isAbyss = (e) => e.stageId === 'abyss_infinite' || String(e.stageId).startsWith('abyss_') || typeof e.abyssDepthMeters === 'number';
const isDoubleGold = (r) =>
  r.rewardPlacement === 'double_gold' ||
  String(r.action || '').startsWith('double_gold_') ||
  (Number(r.gameOverVisit ?? 1) === 0 && String(r.action || '').startsWith('video_'));

const allIds = Array.from(
  new Set([
    ...events.map((e) => e.deviceId || 'anon'),
    ...revives.map((r) => r.deviceId || 'anon'),
  ])
);

const byIdSummary = allIds.map((id) => {
  const myRuns = events.filter((e) => (e.deviceId || 'anon') === id);
  const myCampaign = myRuns.filter((e) => !isAbyss(e));
  const myAbyss = myRuns.filter((e) => isAbyss(e));
  const myRevs = revives.filter((r) => (r.deviceId || 'anon') === id);

  const wins = myCampaign.filter((e) => e.outcome === 'win').length;
  const avgSec = myCampaign.length > 0 ? myCampaign.reduce((a, e) => a + e.durationSec, 0) / myCampaign.length : 0;
  const vLife = myRevs.filter((r) => !isDoubleGold(r) && r.action === 'video_completed').length;
  const vGold = myRevs.filter((r) => isDoubleGold(r) && (r.action === 'double_gold_video_completed' || r.action === 'video_completed')).length;
  const bought = myRevs.filter((r) => r.action === 'life_bought').length;
  const abyssMax = myAbyss.length > 0 ? Math.max(...myAbyss.map((e) => e.abyssDepthMeters || 0)) : 0;
  const drachmas = myRuns.reduce((a, e) => a + (e.drachmasEarned || 0), 0);

  return {
    ID: labels[id] ? `${labels[id]} (${id})` : id,
    Partidas: myRuns.length,
    'Campanha (Vit%)': myCampaign.length > 0 ? `${myCampaign.length} (${Math.round((wins / myCampaign.length) * 100)}%)` : '0',
    'Tempo Médio': fmt(avgSec),
    'Vídeo +1♥': vLife,
    'Vídeo 2×🪙': vGold,
    'Vidas $': bought,
    'Abismo Máx': myAbyss.length > 0 ? `${abyssMax}m (${myAbyss.length})` : '-',
    Dracmas: `+${drachmas}`,
  };
});

byIdSummary.sort((a, b) => b.Partidas - a.Partidas);
const modeTitle = showDevOnly ? 'MODO DESENVOLVEDOR' : 'DADOS REAIS (SEM DEV)';
console.log(`\n=== GodBreaker — Resumo por ID [${modeTitle}] (${allIds.length} jogador(es) • ${events.length} partidas) ===`);
if (!showDevOnly && (devEventsCount > 0 || devRevivesCount > 0)) {
  console.log(`ℹ️  Isolados em Modo Desenvolvedor: ${devEventsCount} partida(s) e ${devRevivesCount} evento(s) de vídeo (use "npm run report -- --dev").`);
}
console.log('');
console.table(byIdSummary);

const campaignOnly = events.filter((e) => !isAbyss(e));
if (campaignOnly.length > 0) {
  const byStage = new Map();
  for (const ev of campaignOnly) {
    if (!byStage.has(ev.stageId)) byStage.set(ev.stageId, []);
    byStage.get(ev.stageId).push(ev);
  }
  const bottlenecks = [];
  for (const [stageId, list] of byStage.entries()) {
    const wins = list.filter((e) => e.outcome === 'win').length;
    const losses = list.filter((e) => e.outcome === 'loss').length;
    const avg = list.reduce((a, e) => a + e.durationSec, 0) / list.length;
    const vids = list.reduce((a, e) => a + (e.videoRevivesUsed || 0), 0);
    bottlenecks.push({
      Stage: stageId,
      Tentativas: list.length,
      'Vit%': `${Math.round((wins / list.length) * 100)}%`,
      Derrotas: losses,
      'Vídeos +1♥': vids,
      'Tempo Médio': fmt(avg),
    });
  }
  bottlenecks.sort((a, b) => b['Vídeos +1♥'] + b.Derrotas * 2 - (a['Vídeos +1♥'] + a.Derrotas * 2));
  console.log('\n=== Top 10 Gargalos da Campanha (Derrotas + Vídeos de Revive) ===\n');
  console.table(bottlenecks.slice(0, 10));
}
