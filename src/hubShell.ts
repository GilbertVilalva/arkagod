import { formatBadgeCount, type HubNotificationBadges } from './hubTheme';
import { renderHubLivesWidgetMarkup, type LivesRegenSnapshot } from './livesRegen';
import {
  getWorldMaxStars,
  getWorldPhaseCount,
  getWorldStats,
  isWorldUnlocked,
} from './storage';
import type { GodThemeId, SaveData, ScreenId, WorldDef } from './types';

export type BottomNavTabId = 'shop' | 'ranking' | 'battle' | 'abyss' | 'missions';

export interface UnlockedPantheonStarBreakdown {
  worldId: GodThemeId;
  name: string;
  shortName: string;
  earnedStars: number;
  maxStars: number;
  phasesCompleted: number;
  totalPhases: number;
  bossDefeated: boolean;
}

export interface UnlockedPantheonsStarsSummary {
  earnedStars: number;
  unlockedPantheonsMaxStars: number;
  unlockedPantheonCount: number;
  totalPlayablePantheons: number;
  totalClearedPhases: number;
  totalSubBossesDefeated: number;
  playerRank: number;
  pantheons: UnlockedPantheonStarBreakdown[];
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Computes player stars strictly scoped to UNLOCKED playable pantheons.
 * - Locked pantheons are NEVER included in `unlockedPantheonsMaxStars`.
 * - `earnedStars` is strictly clamped to `[0, unlockedPantheonsMaxStars]`.
 * - Updates reactively whenever stages are completed, stars earned, or new pantheons unlocked.
 */
export function computeUnlockedPantheonsStarsSummary(
  save: SaveData,
  allWorlds: WorldDef[]
): UnlockedPantheonsStarsSummary {
  let totalPlayablePantheons = 0;
  let unlockedPantheonsMaxStars = 0;
  let rawEarnedInUnlocked = 0;
  let totalClearedPhases = 0;
  let totalSubBossesDefeated = 0;
  const pantheons: UnlockedPantheonStarBreakdown[] = [];

  for (const world of allWorlds) {
    if (!world.playable) continue;
    totalPlayablePantheons += 1;

    if (!isWorldUnlocked(save, world, allWorlds)) continue;

    const stats = getWorldStats(save, world);
    const maxStars = Math.max(0, getWorldMaxStars(world));
    const clampedWorldStars = Math.max(0, Math.min(maxStars, stats.totalStars));
    const totalPhases = getWorldPhaseCount(world);

    unlockedPantheonsMaxStars += maxStars;
    rawEarnedInUnlocked += clampedWorldStars;
    totalClearedPhases += stats.phasesCompleted;
    totalSubBossesDefeated += stats.subBossesDefeated;

    pantheons.push({
      worldId: world.id,
      name: world.name,
      shortName: world.shortName,
      earnedStars: clampedWorldStars,
      maxStars,
      phasesCompleted: stats.phasesCompleted,
      totalPhases,
      bossDefeated: stats.bossDefeated,
    });
  }

  const earnedStars = Math.max(0, Math.min(unlockedPantheonsMaxStars, rawEarnedInUnlocked));
  const playerRank = 1 + Math.floor(totalClearedPhases / 5) + totalSubBossesDefeated;

  return {
    earnedStars,
    unlockedPantheonsMaxStars,
    unlockedPantheonCount: pantheons.length,
    totalPlayablePantheons,
    totalClearedPhases,
    totalSubBossesDefeated,
    playerRank,
    pantheons,
  };
}

/**
 * Resolves which persistent bottom navigation tab is visually active for any Hub/app screen.
 */
export function getActiveBottomNavTab(
  screen: ScreenId,
  missionsModalOpen: boolean = false
): BottomNavTabId {
  if (missionsModalOpen) return 'missions';
  if (screen === 'shop') return 'shop';
  if (screen === 'ranking') return 'ranking';
  if (screen === 'abyss') return 'abyss';
  return 'battle';
}

const COIN_SVG = `<svg viewBox="0 0 28 28" class="gb-ico-svg" aria-hidden="true"><defs><radialGradient id="gbCoinG" cx="34%" cy="28%" r="72%"><stop offset="0%" stop-color="#FFF9CC"/><stop offset="52%" stop-color="#F3D58D"/><stop offset="82%" stop-color="#C9A24D"/><stop offset="100%" stop-color="#7B5416"/></radialGradient></defs><circle cx="14" cy="14" r="12" fill="url(#gbCoinG)" stroke="#FFF0B8" stroke-width="1.5"/><circle cx="14" cy="14" r="8.2" fill="none" stroke="rgba(104,58,8,0.68)" stroke-width="1.5"/><path d="M14 9.5v9M11.2 12.2c0-1.1 1.2-1.9 2.8-1.9s2.8.8 2.8 1.9-1.2 1.8-2.8 1.8-2.8.8-2.8 1.9 1.2 1.9 2.8 1.9 2.8-.8 2.8-1.9" fill="none" stroke="#6E3E07" stroke-width="1.4" stroke-linecap="round"/></svg>`;

const SWORDS_SVG = `<svg viewBox="0 0 48 48" class="gb-swords-svg" aria-hidden="true"><defs><linearGradient id="gbBlade" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="50%" stop-color="#D7E5F7"/><stop offset="100%" stop-color="#6F89AD"/></linearGradient><linearGradient id="gbHilt" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFF2B2"/><stop offset="55%" stop-color="#D9A43A"/><stop offset="100%" stop-color="#7B4C0D"/></linearGradient></defs><path d="M8 7l6.2 1.2L34 28l-4.6 4.6L9.6 12.8z" fill="url(#gbBlade)" stroke="#12203B" stroke-width="1.4" stroke-linejoin="round"/><path d="M40 7l-6.2 1.2L14 28l4.6 4.6 19.8-19.8z" fill="url(#gbBlade)" stroke="#12203B" stroke-width="1.4" stroke-linejoin="round"/><path d="M29.5 31l8.5-8.5 3 3-8.5 8.5zM18.5 31L10 22.5l-3 3 8.5 8.5z" fill="url(#gbHilt)" stroke="#472804" stroke-width="1.2" stroke-linejoin="round"/><path d="M34 34.5l5.4 5.4-3 3L31 37.5zM14 34.5l-5.4 5.4 3 3 5.4-5.4z" fill="#9E6216" stroke="#FFE89C" stroke-width="1.1"/></svg>`;

const NAV_SHOP_SVG = `<svg viewBox="0 0 28 28" class="gb-nav-svg" aria-hidden="true"><defs><linearGradient id="gbBagG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#E7BA68"/><stop offset="55%" stop-color="#A87329"/><stop offset="100%" stop-color="#5B380F"/></linearGradient></defs><path d="M10.5 6.5h7l-1.3 3.2h-4.4z" fill="#F3D58D" stroke="#68410E" stroke-width="1"/><path d="M10 9.5h8c3.6 2.5 5.4 6.5 4.8 11-.4 2.7-2.6 4.3-5.8 4.3h-6c-3.2 0-5.4-1.6-5.8-4.3-.6-4.5 1.2-8.5 4.8-11z" fill="url(#gbBagG)" stroke="#F3D58D" stroke-width="1.3"/><rect x="9.6" y="9" width="8.8" height="2.4" rx="1.2" fill="#FFF0B0"/><circle cx="14" cy="17.5" r="3.4" fill="#F5C542" stroke="#6B3D08" stroke-width="1"/></svg>`;

const NAV_HEROES_SVG = `<svg viewBox="0 0 28 28" class="gb-nav-svg" aria-hidden="true"><defs><linearGradient id="gbHelmG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFF0B2"/><stop offset="50%" stop-color="#D49E3B"/><stop offset="100%" stop-color="#6E450D"/></linearGradient></defs><path d="M7.5 14.5C7.5 9.2 10.4 6 14 6s6.5 3.2 6.5 8.5v7.5l-3.8-1.6v-4.2h-5.4v4.2L7.5 22v-7.5z" fill="url(#gbHelmG)" stroke="#FFF2BE" stroke-width="1.2" stroke-linejoin="round"/><path d="M14 3.5v4.5" stroke="#FF5A4E" stroke-width="3" stroke-linecap="round"/><path d="M10.5 14h7v2.4h-7z" fill="#0D1932"/></svg>`;

const NAV_MISSIONS_SVG = `<svg viewBox="0 0 28 28" class="gb-nav-svg" aria-hidden="true"><defs><linearGradient id="gbScrollG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFF0C8"/><stop offset="100%" stop-color="#C79955"/></linearGradient></defs><rect x="7" y="5" width="14" height="18" rx="2.4" fill="url(#gbScrollG)" stroke="#7B5416" stroke-width="1.4"/><path d="M5.5 7.2h17M5.5 20.8h17" stroke="#F3D58D" stroke-width="2.4" stroke-linecap="round"/><path d="M10 11h8M10 14.2h8M10 17.4h5.5" stroke="#5A360B" stroke-width="1.5" stroke-linecap="round"/></svg>`;

export function buildAbyssEmblemSvg(idPrefix: string, cls: string): string {
  return `
    <svg viewBox="0 0 40 40" class="${cls}" aria-hidden="true">
      <defs>
        <radialGradient id="${idPrefix}Core" cx="50%" cy="50%" r="54%">
          <stop offset="0%" stop-color="#281C66"/>
          <stop offset="52%" stop-color="#0E173B"/>
          <stop offset="100%" stop-color="#040814"/>
        </radialGradient>
        <linearGradient id="${idPrefix}Gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FFF7C8"/>
          <stop offset="50%" stop-color="#E7B54A"/>
          <stop offset="100%" stop-color="#8B5712"/>
        </linearGradient>
        <linearGradient id="${idPrefix}Inf" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#7DE8FF"/>
          <stop offset="50%" stop-color="#FFF6CA"/>
          <stop offset="100%" stop-color="#C084FC"/>
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="17.5" fill="url(#${idPrefix}Core)" stroke="url(#${idPrefix}Gold)" stroke-width="2.2"/>
      <circle cx="20" cy="20" r="14.2" fill="none" stroke="rgba(167,139,250,0.42)" stroke-width="1.2" stroke-dasharray="6 4"/>
      <path d="M8.5 14.5A12.5 12.5 0 0 1 25.5 8.2M31.5 25.5A12.5 12.5 0 0 1 14.5 31.8" fill="none" stroke="#67D8FF" stroke-width="1.6" stroke-linecap="round" opacity="0.82"/>
      <path d="M13.6 25.2c-3.1 0-5.4-2.3-5.4-5.2s2.3-5.2 5.4-5.2c3.2 0 5.1 2.7 6.4 5.2 1.3 2.5 3.2 5.2 6.4 5.2 3.1 0 5.4-2.3 5.4-5.2s-2.3-5.2-5.4-5.2c-3.2 0-5.1 2.7-6.4 5.2-1.3 2.5-3.2 5.2-6.4 5.2z" fill="none" stroke="#060B1D" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M13.6 25.2c-3.1 0-5.4-2.3-5.4-5.2s2.3-5.2 5.4-5.2c3.2 0 5.1 2.7 6.4 5.2 1.3 2.5 3.2 5.2 6.4 5.2 3.1 0 5.4-2.3 5.4-5.2s-2.3-5.2-5.4-5.2c-3.2 0-5.1 2.7-6.4 5.2-1.3 2.5-3.2 5.2-6.4 5.2z" fill="none" stroke="url(#${idPrefix}Gold)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M13.6 25.2c-3.1 0-5.4-2.3-5.4-5.2s2.3-5.2 5.4-5.2c3.2 0 5.1 2.7 6.4 5.2 1.3 2.5 3.2 5.2 6.4 5.2 3.1 0 5.4-2.3 5.4-5.2s-2.3-5.2-5.4-5.2c-3.2 0-5.1 2.7-6.4 5.2-1.3 2.5-3.2 5.2-6.4 5.2z" fill="none" stroke="url(#${idPrefix}Inf)" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="20" cy="20" r="2.2" fill="#FFFFFF"/>
      <circle cx="20" cy="20" r="4.2" fill="#7DE8FF" opacity="0.28"/>
    </svg>
  `;
}

/**
 * Clean Persistent Top Resource Bar:
 * - Left: Campaign 3-slot Lives & 15m Respawn timer widget (`src/livesRegen.ts`).
 * - Right: Drachmas treasury (`+` opens Shop).
 * - Strictly NO star counter (`1/xxx`) and NO back-to-Hub button.
 */
export function renderPersistentHeaderMarkup(
  livesSnap: LivesRegenSnapshot,
  drachmas: number,
  developerMode: boolean = false
): string {
  const drachmasText = developerMode
    ? '∞'
    : Math.max(0, Math.floor(drachmas)).toLocaleString('pt-BR');
  return `
    <header class="gb-res-bar" id="gb-persistent-header">
      ${renderHubLivesWidgetMarkup(livesSnap)}
      <div class="gb-res-group">
        ${
          developerMode
            ? '<span class="gb-dev-badge" id="gb-dev-mode-badge" title="Modo Desenvolvedor ativo (telemetria isolada)">DEV</span>'
            : '<span class="gb-dev-badge is-hidden" id="gb-dev-mode-badge" aria-hidden="true">DEV</span>'
        }
        <button class="gb-res-pill" data-shell-nav="shop" type="button" title="${developerMode ? 'Modo Desenvolvedor — Dracmas Infinitas (Abrir Loja)' : 'Tesouro (Dracmas) — Abrir Loja'}">
          ${COIN_SVG}
          <span class="gb-res-val" id="gb-top-drachmas">${drachmasText}</span>
          <span class="gb-res-plus" aria-hidden="true">+</span>
        </button>
      </div>
      <span class="gb-res-notch" aria-hidden="true"></span>
    </header>
  `;
}

/**
 * Persistent 5-Tab Bottom Navigation Bar shared across all non-playing Hub/app screens.
 * Uses `white-space: nowrap` and clear active state across PT/EN/ES.
 */
export function renderPersistentBottomNavMarkup(
  activeTab: BottomNavTabId,
  badges: HubNotificationBadges
): string {
  const renderNavBadge = (count: number, id: string): string => {
    const txt = formatBadgeCount(count);
    return txt
      ? `<span class="gb-nav-badge" id="${id}" aria-label="${count} novidades">${txt}</span>`
      : `<span class="gb-nav-badge is-empty" id="${id}" aria-hidden="true"></span>`;
  };

  const navAbyssSvg = buildAbyssEmblemSvg('gbAbyssNav', 'gb-nav-svg');

  return `
    <nav class="gb-bottom-nav" id="gb-persistent-bottom-nav" aria-label="Navegação principal">
      <button
        class="gb-nav-tab ${activeTab === 'shop' ? 'active' : ''}"
        data-shell-tab="shop"
        type="button"
        aria-current="${activeTab === 'shop' ? 'page' : 'false'}"
      >
        <span class="gb-nav-ico">${NAV_SHOP_SVG}</span>
        <span class="gb-nav-txt">LOJA</span>
      </button>
      <button
        class="gb-nav-tab ${activeTab === 'ranking' ? 'active' : ''}"
        data-shell-tab="ranking"
        type="button"
        aria-current="${activeTab === 'ranking' ? 'page' : 'false'}"
      >
        <span class="gb-nav-ico">${NAV_HEROES_SVG}</span>
        <span class="gb-nav-txt">HERÓIS</span>
        ${renderNavBadge(badges.heroes, 'gb-nav-badge-heroes')}
      </button>
      <button
        class="gb-nav-tab gb-nav-battle ${activeTab === 'battle' ? 'active' : ''}"
        data-shell-tab="battle"
        type="button"
        aria-current="${activeTab === 'battle' ? 'page' : 'false'}"
      >
        <span class="gb-battle-arrows left" aria-hidden="true">◂</span>
        <span class="gb-battle-emblem">${SWORDS_SVG}</span>
        <span class="gb-nav-txt">BATALHA</span>
        <span class="gb-battle-arrows right" aria-hidden="true">▸</span>
      </button>
      <button
        class="gb-nav-tab ${activeTab === 'abyss' ? 'active' : ''}"
        data-shell-tab="abyss"
        type="button"
        aria-current="${activeTab === 'abyss' ? 'page' : 'false'}"
      >
        <span class="gb-nav-ico">${navAbyssSvg}</span>
        <span class="gb-nav-txt">ABISMO</span>
      </button>
      <button
        class="gb-nav-tab ${activeTab === 'missions' ? 'active' : ''}"
        data-shell-tab="missions"
        type="button"
        aria-current="${activeTab === 'missions' ? 'page' : 'false'}"
      >
        <span class="gb-nav-ico">${NAV_MISSIONS_SVG}</span>
        <span class="gb-nav-txt">MISSÕES</span>
        ${renderNavBadge(badges.missions, 'gb-nav-badge-missions')}
      </button>
    </nav>
  `;
}

/**
 * Clickable Hub Profile Card displaying player rank, name, title, and unlocked-pantheons stars ratio.
 */
export function renderPlayerProfileCardMarkup(
  summary: UnlockedPantheonsStarsSummary
): string {
  const starRatioText = `${summary.earnedStars}/${summary.unlockedPantheonsMaxStars}`;
  return `
    <button
      class="gb-profile-card"
      id="gb-profile-card-btn"
      data-action="open-profile"
      type="button"
      aria-label="Perfil de GodBreaker — ${summary.earnedStars} de ${summary.unlockedPantheonsMaxStars} estrelas nos panteões liberados"
    >
      <div class="gb-rank-crest" title="Nível de Destruidor">
        <svg class="gb-rank-laurel" viewBox="0 0 56 56" aria-hidden="true">
          <path d="M12 41C5.5 34 4.5 22 10 13M44 41c6.5-7 7.5-19 2-28" fill="none" stroke="#F3D58D" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M16 45c7 3.5 17 3.5 24 0" fill="none" stroke="#C9A24D" stroke-width="2.4" stroke-linecap="round"/>
        </svg>
        <span>${summary.playerRank}</span>
      </div>
      <div class="gb-profile-meta">
        <div class="gb-brand-name">GODBREAKER</div>
        <div class="gb-brand-sub">DESTRUIDOR DE DEUSES</div>
        <div class="gb-profile-stars" id="gb-profile-stars-ratio">
          <span class="gb-profile-star-ico" aria-hidden="true">★</span>
          <span>${starRatioText}</span>
        </div>
      </div>
    </button>
  `;
}

/**
 * Player Profile Modal displaying rank, GODBREAKER identity, and earned stars
 * capped strictly to currently unlocked pantheons (`earnedStars / unlockedPantheonsMaxStars`).
 */
export function renderPlayerProfileModalMarkup(
  summary: UnlockedPantheonsStarsSummary,
  drachmas: number,
  developerMode: boolean = false
): string {
  const pct =
    summary.unlockedPantheonsMaxStars > 0
      ? Math.max(
          0,
          Math.min(100, Math.round((summary.earnedStars / summary.unlockedPantheonsMaxStars) * 100))
        )
      : 0;

  const pantheonRowsHtml = summary.pantheons
    .map((p) => {
      const pPct = p.maxStars > 0 ? Math.round((p.earnedStars / p.maxStars) * 100) : 0;
      return `
        <div class="gb-profile-pantheon-row">
          <div class="gb-profile-pantheon-top">
            <span class="gb-profile-pantheon-name">${escapeHtml(p.shortName)}</span>
            <span class="gb-profile-pantheon-stars">★ ${p.earnedStars} / ${p.maxStars}</span>
          </div>
          <div class="gb-profile-bar-track">
            <div class="gb-profile-bar-fill" style="width:${pPct}%"></div>
          </div>
          <div class="gb-profile-pantheon-meta">
            <span>${p.phasesCompleted}/${p.totalPhases} fases</span>
            <span>${p.bossDefeated ? '✓ Chefe derrotado' : 'Em conquista'}</span>
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="modal-backdrop gb-profile-backdrop" id="gb-player-profile-modal" data-shell-modal-close>
      <div class="modal-card gb-profile-modal" role="dialog" aria-modal="true" aria-label="Perfil do Jogador">
        <div class="gb-profile-modal-head">
          <div class="gb-rank-crest gb-profile-modal-crest">
            <svg class="gb-rank-laurel" viewBox="0 0 56 56" aria-hidden="true">
              <path d="M12 41C5.5 34 4.5 22 10 13M44 41c6.5-7 7.5-19 2-28" fill="none" stroke="#F3D58D" stroke-width="2.6" stroke-linecap="round"/>
              <path d="M16 45c7 3.5 17 3.5 24 0" fill="none" stroke="#C9A24D" stroke-width="2.4" stroke-linecap="round"/>
            </svg>
            <span>${summary.playerRank}</span>
          </div>
          <div class="gb-profile-modal-identity">
            <div class="gb-profile-modal-name">GODBREAKER</div>
            <div class="gb-profile-modal-title">DESTRUIDOR DE DEUSES</div>
            <div class="gb-profile-modal-level">NÍVEL ${summary.playerRank} • ${summary.unlockedPantheonCount}/${summary.totalPlayablePantheons} PANTEÕES</div>
          </div>
        </div>

        <div class="gb-profile-stars-box">
          <div class="gb-profile-stars-box-head">
            <span class="gb-profile-stars-label">ESTRELAS CONQUISTADAS</span>
            <strong class="gb-profile-stars-count" id="gb-modal-stars-ratio">★ ${summary.earnedStars} / ${summary.unlockedPantheonsMaxStars}</strong>
          </div>
          <div class="gb-profile-bar-track is-hero">
            <div class="gb-profile-bar-fill" style="width:${pct}%"></div>
          </div>
          <div class="gb-profile-stars-caption">Panteões liberados (${pct}%)</div>
        </div>

        <div class="gb-profile-pantheon-list">
          ${pantheonRowsHtml}
        </div>

        <div class="gb-profile-stats-strip">
          <div><span>FASES</span><strong>${summary.totalClearedPhases}</strong></div>
          <div><span>SUBCHEFES</span><strong>${summary.totalSubBossesDefeated}</strong></div>
          <div><span>DRACMAS</span><strong>${developerMode ? '∞' : Math.max(0, Math.floor(drachmas)).toLocaleString('pt-BR')}</strong></div>
        </div>

        <div class="modal-actions">
          <button class="btn btn-primary" data-shell-modal-close type="button">Fechar</button>
        </div>
      </div>
    </div>
  `;
}
