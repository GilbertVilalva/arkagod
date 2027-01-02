import './styles.css';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import {
  ABYSS_GLOBAL_RECORD_KEY,
  buildCampaignBossPool,
  getAbyssHubLabel,
  getBestAbyssDepthMeters,
} from './abyssMode';
import {
  getMaxVideoRevivesForStage,
  REWARDED_AD_DURATION_SECONDS,
  showRewardedDoubleLootAd,
  showRewardedExtraLifeAd,
} from './ads';
import {
  renderReviveModalMarkup,
  renderVictoryModalMarkup,
} from './endCycleModals';
import {
  buildAbyssEmblemSvg,
  computeUnlockedPantheonsStarsSummary,
  getActiveBottomNavTab,
  renderPersistentBottomNavMarkup,
  renderPersistentHeaderMarkup,
  renderPlayerProfileCardMarkup,
  renderPlayerProfileModalMarkup,
  type BottomNavTabId,
} from './hubShell';
import { renderHubLivesWidgetMarkup } from './livesRegen';
import { mountRewardedAdPocPlayer } from './rewardedAdPoc';
import {
  reportReviveTelemetry,
  setTelemetryDeveloperMode,
  setTelemetryDeviceId,
} from './telemetry';
import { getPaddleSpriteAsset, getWorldBgAsset, initAssets } from './assets';
import { SoundDirector, soundEngine } from './audio';
import { buildBossHpSquaresMarkup, computeBossHpSquareModel } from './bossHud';
import { MapCloudGateController, playCloudTransitionOverlay } from './cloudRenderer';
import { ArkagodEngine } from './game';
import { setHapticsEnabled } from './haptics';
import { HomeAtmosphere } from './homeAtmosphere';
import {
  claimPeriodicChest,
  computeHubNotificationBadges,
  formatBadgeCount,
  getPeriodicChestState,
} from './hubTheme';
import {
  BALL_SKINS,
  getBallSkin,
  getOrbLevel,
  getOrbScaledStats,
  getPaddleLevel,
  getPaddleScaledStats,
  getPaddleSkin,
  isOrbUnlocked,
  isPaddleUnlocked,
  MAX_LOADOUT_LEVEL,
  PADDLE_SKINS,
  type BallSkinDef,
  type PaddleSkinDef,
} from './loadout';
import { getAethelOrbParams, getSolisPaddleParams } from './aethelBosses';
import { getMardukOrbParams, getMardukPaddleParams } from './mardukLoadout';
import {
  buildPantheonMapModel,
  getBlockVisibilityState,
  getMaskedLoadoutUnlockLabel,
  getMostAdvancedPlayableStageId,
  getMostAdvancedUnlockedPantheonIndex,
  getSubBossRevealState,
  isMapNodeInteractive,
} from './mapProgression';
import {
  DIVINE_POWERS,
  getPowerDef,
  getPowerLevel,
  type DivinePowerDef,
} from './powers';
import {
  addTreasuryLoot,
  applyCampaignStageLifeGoal,
  buyPowerUpgrade,
  evaluateCampaignLifeGoal,
  getEffectiveDrachmas,
  getMaxLivesCapForWorld,
  getPantheonUnlockStatus,
  getStageProgress,
  getWorldPhaseCount,
  getWorldStats,
  isDeveloperMode,
  isStageReachableByPath,
  isWorldUnlocked,
  loadSaveData,
  markDomainIntroSeen,
  persistCampaignLives,
  recordAbyssBestWave,
  recordAbyssRunSummary,
  recordStageCompletion,
  resetProgress,
  resolveCampaignEntryLives,
  saveSaveData,
  spendDrachmas,
  syncCampaignLivesRegen,
  updateLoadout,
  updatePantheonPoolHistory,
  updateSettings,
  upgradeOrbLevel,
  upgradePaddleLevel,
  type CampaignLifeGoalEvaluation,
} from './storage';
import {
  POWERUP_META,
  type BallSkinId,
  type BossCinematicTheme,
  type BossDialogueLine,
  type GodThemeId,
  type HudSnapshot,
  type MapNodeDef,
  type PaddleSkinId,
  type PowerId,
  type SaveData,
  type ScreenId,
} from './types';
import { getWorld, WORLDS } from './worlds';

class ArkagodApp {
  private root: HTMLElement;
  private save: SaveData;
  private screen: ScreenId = 'menu';
  private carouselIndex = 0;
  private activeWorldId: GodThemeId = 'greece';
  private selectedStageId = 'gre_b1_01';
  private selectedShopDetailId: string | null = null;
  private engine: ArkagodEngine | null = null;
  private homeFx: HomeAtmosphere | null = null;
  private livesRegenTimerId: number | null = null;
  private lastLivesWidgetHtml = '';
  private missionsModalOpen = false;
  private profileModalOpen = false;
  private mapClouds: MapCloudGateController | null = null;
  private stopCloudTransition: (() => void) | null = null;
  private pendingCloudTransitionStageId: string | null = null;
  private lastHud: HudSnapshot | null = null;
  private lastRenderedBossBarKey = '';
  private lastHudLevelText = '';
  private lastHudPouch = -1;
  private lastHudLives = -1;
  private lastHudEffectsKey = '';
  private lastShowPreLaunchArrows: boolean | null = null;
  private hudDom: {
    levelEl: HTMLElement | null;
    pouchEl: HTMLElement | null;
    livesEl: HTMLElement | null;
    bossBar: HTMLElement | null;
    bossName: HTMLElement | null;
    bossHpSquares: HTMLElement | null;
    effectsStrip: HTMLElement | null;
    prevPaddleBtn: HTMLButtonElement | null;
    nextPaddleBtn: HTMLButtonElement | null;
    modalSlot: HTMLElement | null;
  } | null = null;
  private lastRunLoot = 0;
  private bankedRunLoot = 0;
  private gameOverVisitsInRun = 0;
  private videoRevivesUsedInRun = 0;
  private boughtLivesUsedInRun = 0;
  private gameOverStage: 'revive' | 'summary' = 'revive';
  private reviveNotice: string | null = null;
  private lastStageLifeGoal: CampaignLifeGoalEvaluation | null = null;
  private stageLootDoubledInRun = false;
  private ballPickerOpen = false;
  private adActive = false;
  private adTimerId: number | null = null;
  private adPocCleanup: (() => void) | null = null;
  private dialogueOpen = false;
  private dialogueLines: BossDialogueLine[] = [];
  private dialogueStep = 0;
  private dialogueActionLabel = 'Aceitar Desafio';
  private dialoguePortraitImage: string | null = null;
  private dialogueTheme: BossCinematicTheme = 'zeus';
  private onDialogueComplete: (() => void) | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    initAssets();
    this.save = loadSaveData();
    this.carouselIndex = getMostAdvancedUnlockedPantheonIndex(this.save, WORLDS);
    const initialWorld = WORLDS[this.carouselIndex] ?? WORLDS[0];
    this.activeWorldId = initialWorld.id;
    this.selectedStageId = getMostAdvancedPlayableStageId(this.save, initialWorld);
    this.applySettings();
    this.setupNativeIntegrations();
    this.startPersistentLivesLoop();

    let launchedDevStage = false;
    const urlParams = new URLSearchParams(window.location.search);
    const restoreId = urlParams.get('restoreId')?.trim();

    if (restoreId) {
      this.restoreTesterSaveFromServer(restoreId);
      return;
    }

    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      const devStage = urlParams.get('devStage');
      if (devStage) {
        for (const w of WORLDS) {
          const target = w.levels.find((l) => l.stageId === devStage);
          if (target) {
            this.activeWorldId = w.id;
            this.selectedStageId = target.stageId;
            this.startLevel(w.id, target.stageId);
            launchedDevStage = true;
            break;
          }
        }
      }
    }

    if (!launchedDevStage) {
      this.renderBootLoadingScreen(initialWorld);
    }
  }

  private async restoreTesterSaveFromServer(deviceId: string): Promise<void> {
    this.root.innerHTML = `
      <div class="phone-shell gb-splash-shell" role="status" aria-label="Restaurando progresso">
        <div style="margin:auto;text-align:center;padding:24px;color:#F0D278;font-family:Georgia,serif;">
          <div style="font-size:1.3rem;font-weight:900;margin-bottom:8px;">Restaurando Progresso...</div>
          <div style="font-size:0.85rem;color:#9FB3D4;font-family:system-ui,sans-serif;">Perfil ${this.escapeHtml(deviceId)}</div>
        </div>
      </div>
    `;
    try {
      const res = await fetch(
        `/api/telemetry/restore-save?deviceId=${encodeURIComponent(deviceId)}`,
        { cache: 'no-store' }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          source?: string;
          deviceId?: string;
          save?: Partial<SaveData>;
          summary?: { stagesWon?: number; stars?: number; drachmas?: number };
        };
        if (data.ok && data.save) {
          const base = loadSaveData();
          const mergedStages = { ...(base.stages ?? {}), ...(data.save.stages ?? {}) };
          const restored: SaveData = {
            ...base,
            ...data.save,
            stages: mergedStages,
            settings: {
              ...base.settings,
              ...(data.save.settings ?? {}),
            },
          };
          setTelemetryDeviceId(data.deviceId || deviceId);
          saveSaveData(restored);
          this.save = loadSaveData();
          this.carouselIndex = getMostAdvancedUnlockedPantheonIndex(this.save, WORLDS);
          const restoredWorld = WORLDS[this.carouselIndex] ?? WORLDS[0];
          this.activeWorldId = restoredWorld.id;
          this.selectedStageId = getMostAdvancedPlayableStageId(this.save, restoredWorld);
          this.applySettings();
          // Strip ?restoreId from URL cleanly so page reloads don't re-overwrite later progress!
          window.history.replaceState({}, '', window.location.pathname);
          this.render();
          const stWon = data.summary?.stagesWon ?? Object.keys(mergedStages).length;
          const stStars = data.summary?.stars ?? 0;
          const stCoins = this.save.drachmas.toLocaleString('pt-BR');
          this.openShellInfoModal(
            '✅ Progresso Restaurado!',
            `<div class="gb-mission-list">
              <div class="gb-mission-row"><span>Perfil</span><strong>${this.escapeHtml(deviceId)}</strong></div>
              <div class="gb-mission-row"><span>Fases Concluídas</span><strong>${stWon}</strong></div>
              <div class="gb-mission-row"><span>Estrelas</span><strong>${stStars} ★</strong></div>
              <div class="gb-mission-row"><span>Dracmas</span><strong>${stCoins} 🪙</strong></div>
            </div>`
          );
          return;
        }
      }
    } catch {
      // Fallback to normal boot if restore fails
    }
    window.history.replaceState({}, '', window.location.pathname);
    this.renderBootLoadingScreen(WORLDS[this.carouselIndex] ?? WORLDS[0]);
  }

  private renderBootLoadingScreen(initialWorld: (typeof WORLDS)[number]): void {
    this.root.innerHTML = `
      <div class="phone-shell gb-splash-shell" id="gb-splash-shell" role="status" aria-label="Carregando GodBreaker">
        <img
          src="./assets/loading-screen.jpg"
          alt="GodBreaker — Destruidor de Deuses"
          class="gb-splash-art"
          decoding="async"
        />
        <div class="gb-splash-bottom-vignette" aria-hidden="true"></div>
        <div class="gb-splash-progress-wrap">
          <div class="gb-splash-progress-track">
            <div class="gb-splash-progress-fill" id="gb-splash-fill"></div>
          </div>
        </div>
      </div>
    `;

    const shellEl = this.root.querySelector<HTMLElement>('#gb-splash-shell');
    const fillEl = this.root.querySelector<HTMLElement>('#gb-splash-fill');

    // Warm up the active pantheon's key assets so the Hub renders immediately with zero pop-in
    getWorldBgAsset(initialWorld.id);
    getPaddleSpriteAsset(this.save.selectedPaddle);

    const urlsToPreload = Array.from(
      new Set(
        [
          './assets/loading-screen.jpg',
          initialWorld.arenaImage,
          initialWorld.mapBgImage,
        ].filter((u): u is string => Boolean(u))
      )
    );

    let loadedCount = 0;
    const totalCount = Math.max(1, urlsToPreload.length);
    let assetsReady = false;
    let finished = false;
    const startTs = performance.now();
    const minDisplayMs = 1700;
    const maxDisplayMs = 3200;

    const preloadOne = (src: string) =>
      new Promise<void>((resolve) => {
        const img = new Image();
        const done = () => {
          loadedCount++;
          resolve();
        };
        img.onload = done;
        img.onerror = done;
        img.src = src;
        if (img.complete) done();
      });

    Promise.all(urlsToPreload.map(preloadOne)).then(() => {
      assetsReady = true;
    });

    const enterHub = () => {
      if (finished) return;
      finished = true;
      if (fillEl) fillEl.style.transform = 'scaleX(1)';
      if (shellEl) {
        shellEl.classList.add('gb-splash-fadeout');
        window.setTimeout(() => {
          this.render();
        }, 360);
      } else {
        this.render();
      }
    };

    const tick = (now: number) => {
      if (finished) return;
      const elapsed = now - startTs;
      const timeRatio = Math.min(1, elapsed / minDisplayMs);
      const assetRatio = loadedCount / totalCount;
      const visualProgress = Math.min(1, timeRatio * 0.65 + assetRatio * 0.35);

      if (fillEl) {
        fillEl.style.transform = `scaleX(${Math.max(0.06, visualProgress).toFixed(3)})`;
      }

      if ((assetsReady && elapsed >= minDisplayMs) || elapsed >= maxDisplayMs) {
        enterHub();
        return;
      }
      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  }

  private applySettings(): void {
    soundEngine.configure(this.save.settings.soundEnabled, this.save.settings.musicEnabled);
    setHapticsEnabled(this.save.settings.hapticsEnabled);
    setTelemetryDeveloperMode(isDeveloperMode(this.save));
    if (this.engine) {
      this.engine.setControlMode(this.save.settings.controlMode);
    }
  }

  private setupNativeIntegrations(): void {
    StatusBar.setStyle({ style: Style.Dark }).catch(() => undefined);
    StatusBar.setBackgroundColor({ color: '#060913' }).catch(() => undefined);

    App.addListener('backButton', () => {
      if (this.adActive) {
        return;
      } else if (this.dialogueOpen) {
        this.finishDialogueOverlay();
      } else if (this.missionsModalOpen || this.profileModalOpen) {
        this.closeShellModal();
      } else if (this.screen === 'playing' && this.engine) {
        if (this.lastHud?.status === 'playing') {
          this.engine.setPaused(true);
        } else {
          this.leaveGameTo(this.lastHud?.abyssActive ? 'abyss' : 'levels');
        }
      } else if (this.screen !== 'menu') {
        this.navigate('menu');
      } else {
        App.exitApp().catch(() => undefined);
      }
    }).catch(() => undefined);

    App.addListener('appStateChange', ({ isActive }) => {
      if (!isActive && this.screen === 'playing' && this.engine && !this.dialogueOpen) {
        this.engine.setPaused(true);
      } else if (isActive) {
        this.refreshCampaignLivesRegen();
      }
    }).catch(() => undefined);

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        this.refreshCampaignLivesRegen();
      }
    });
  }

  /**
   * Single persistent 1s regen & chest ticker that NEVER unmounts while navigating
   * between Hub screens (Loja, Heróis, Batalha, Mapa, Abismo, Missões, Opções).
   */
  private startPersistentLivesLoop(): void {
    if (this.livesRegenTimerId !== null) return;
    this.livesRegenTimerId = window.setInterval(() => {
      if (this.screen === 'playing') return;
      this.refreshCampaignLivesRegen();
      if (this.screen === 'menu') {
        this.refreshPeriodicChestUi();
      }
    }, 1000);
  }

  private refreshCampaignLivesRegen(): void {
    const { save, snapshot } = syncCampaignLivesRegen(this.save);
    this.save = save;
    if (this.screen === 'playing') return;
    const existing = this.root.querySelector<HTMLElement>('#gb-hub-lives-widget');
    if (!existing) return;
    const nextHtml = renderHubLivesWidgetMarkup(snapshot);
    if (nextHtml !== this.lastLivesWidgetHtml) {
      this.lastLivesWidgetHtml = nextHtml;
      existing.outerHTML = nextHtml;
    }
  }

  private refreshPeriodicChestUi(): void {
    const pillEl = this.root.querySelector('#gb-periodic-timer');
    const btnEl = this.root.querySelector<HTMLButtonElement>('[data-action="periodic-chest"]');
    if (!pillEl || !btnEl) return;
    const st = getPeriodicChestState();
    pillEl.textContent = st.label;
    if (st.ready && !btnEl.classList.contains('is-ready')) {
      btnEl.classList.remove('is-cooldown');
      btnEl.classList.add('is-ready');
      const ring = btnEl.querySelector('.gb-periodic-ring');
      if (ring && !ring.querySelector('.gb-periodic-glow')) {
        const glow = document.createElement('span');
        glow.className = 'gb-periodic-glow';
        glow.setAttribute('aria-hidden', 'true');
        ring.prepend(glow);
      }
    }
  }

  private getCurrentHubBadges(): ReturnType<typeof computeHubNotificationBadges> {
    const viewedWorld = WORLDS[this.carouselIndex] ?? WORLDS[0];
    const unlockedViewed = viewedWorld.playable && isWorldUnlocked(this.save, viewedWorld, WORLDS);
    const refWorld = unlockedViewed
      ? viewedWorld
      : WORLDS[getMostAdvancedUnlockedPantheonIndex(this.save, WORLDS)] ?? WORLDS[0];
    const refStats = getWorldStats(this.save, refWorld);
    const totalSubsInRef = refWorld.blocks.filter((b) => Boolean(b.subBoss)).length;
    const chestState = getPeriodicChestState();
    return computeHubNotificationBadges(this.save, refStats, totalSubsInRef, chestState.ready);
  }

  /**
   * Ensures the persistent Hub App Shell (Top Header + Screen Viewport + Persistent Bottom Nav + Global Modal Slot)
   * is mounted once and reused across ALL non-playing screens without tearing down the lives timer or bottom nav!
   */
  private ensureHubShell(): HTMLElement {
    let viewport = this.root.querySelector<HTMLElement>('#gb-shell-viewport');
    if (viewport && this.root.querySelector('#gb-app-shell')) {
      this.syncPersistentShellBars();
      return viewport;
    }

    const { save: syncedSave, snapshot: livesSnap } = syncCampaignLivesRegen(this.save);
    this.save = syncedSave;
    this.lastLivesWidgetHtml = renderHubLivesWidgetMarkup(livesSnap);
    const activeTab = getActiveBottomNavTab(this.screen, this.missionsModalOpen);
    const badges = this.getCurrentHubBadges();

    this.root.innerHTML = `
      <div class="phone-shell gb-app-shell" id="gb-app-shell">
        ${renderPersistentHeaderMarkup(livesSnap, this.save.drachmas, isDeveloperMode(this.save))}
        <main class="gb-shell-viewport" id="gb-shell-viewport"></main>
        ${renderPersistentBottomNavMarkup(activeTab, badges)}
        <div id="gb-shell-modal-slot"></div>
      </div>
    `;

    this.bindPersistentShellControls();
    viewport = this.root.querySelector<HTMLElement>('#gb-shell-viewport');
    return viewport!;
  }

  private bindPersistentShellControls(): void {
    const shell = this.root.querySelector<HTMLElement>('#gb-app-shell');
    if (!shell) return;

    shell.querySelector<HTMLButtonElement>('[data-shell-nav="shop"]')?.addEventListener('click', () => {
      this.closeShellModal(false);
      if (this.screen !== 'shop') {
        this.navigate('shop');
      } else {
        this.syncPersistentShellBars();
      }
    });

    shell.querySelectorAll<HTMLButtonElement>('[data-shell-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.shellTab as BottomNavTabId | undefined;
        if (!tab) return;
        this.handleBottomNavTabClick(tab);
      });
    });
  }

  private handleBottomNavTabClick(tab: BottomNavTabId): void {
    soundEngine.unlock();
    soundEngine.playUiClick();

    if (tab === 'missions') {
      if (this.missionsModalOpen) {
        this.closeShellModal();
      } else {
        this.openMissionsModal();
      }
      return;
    }

    this.closeShellModal(false);

    if (tab === 'shop') {
      if (this.screen !== 'shop') {
        this.selectedShopDetailId = null;
        this.navigate('shop');
      } else {
        this.syncPersistentShellBars();
      }
      return;
    }

    if (tab === 'ranking') {
      if (this.screen !== 'ranking') {
        this.navigate('ranking');
      } else {
        this.syncPersistentShellBars();
      }
      return;
    }

    if (tab === 'abyss') {
      if (this.screen !== 'abyss') {
        this.navigate('abyss');
      } else {
        this.syncPersistentShellBars();
      }
      return;
    }

    // tab === 'battle':
    // - From any other screen (Loja, Heróis, Abismo, Mapa, Opções) -> returns cleanly to the Hub ('menu').
    // - Already on Hub ('menu') -> enters the viewed/most-advanced unlocked Pantheon map at its frontier stage!
    if (this.screen !== 'menu') {
      this.navigate('menu');
    } else {
      const viewedWorld = WORLDS[this.carouselIndex] ?? WORLDS[0];
      const canEnterViewed = viewedWorld.playable && isWorldUnlocked(this.save, viewedWorld, WORLDS);
      const targetWorld = canEnterViewed
        ? viewedWorld
        : WORLDS[getMostAdvancedUnlockedPantheonIndex(this.save, WORLDS)] ?? WORLDS[0];
      this.enterPantheonAtFrontier(targetWorld);
    }
  }

  private syncPersistentShellBars(): void {
    if (this.screen === 'playing') return;
    const shell = this.root.querySelector<HTMLElement>('#gb-app-shell');
    if (!shell) return;

    this.refreshCampaignLivesRegen();

    const devMode = isDeveloperMode(this.save);
    const devBadge = shell.querySelector<HTMLElement>('#gb-dev-mode-badge');
    if (devBadge) {
      devBadge.classList.toggle('is-hidden', !devMode);
      if (devMode) {
        devBadge.removeAttribute('aria-hidden');
      } else {
        devBadge.setAttribute('aria-hidden', 'true');
      }
    }

    const drachmaEl = shell.querySelector<HTMLElement>('#gb-top-drachmas');
    if (drachmaEl) {
      drachmaEl.textContent = devMode
        ? '∞'
        : Math.max(0, Math.floor(this.save.drachmas)).toLocaleString('pt-BR');
    }

    const activeTab = getActiveBottomNavTab(this.screen, this.missionsModalOpen);
    shell.querySelectorAll<HTMLButtonElement>('[data-shell-tab]').forEach((btn) => {
      const isActive = btn.dataset.shellTab === activeTab;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-current', isActive ? 'page' : 'false');
    });

    const badges = this.getCurrentHubBadges();
    const updateBadge = (selector: string, count: number) => {
      const el = shell.querySelector<HTMLElement>(selector);
      if (!el) return;
      const txt = formatBadgeCount(count);
      el.textContent = txt;
      el.classList.toggle('is-empty', !txt);
      if (txt) {
        el.setAttribute('aria-label', `${count} novidades`);
        el.removeAttribute('aria-hidden');
      } else {
        el.removeAttribute('aria-label');
        el.setAttribute('aria-hidden', 'true');
      }
    };
    updateBadge('#gb-nav-badge-heroes', badges.heroes);
    updateBadge('#gb-nav-badge-missions', badges.missions);
  }

  private closeShellModal(syncBars = true): void {
    this.missionsModalOpen = false;
    this.profileModalOpen = false;
    const slot = this.root.querySelector<HTMLElement>('#gb-shell-modal-slot');
    if (slot) slot.innerHTML = '';
    if (syncBars) this.syncPersistentShellBars();
  }

  private openShellInfoModal(title: string, bodyHtml: string, isMissions = false): void {
    const slot = this.root.querySelector<HTMLElement>('#gb-shell-modal-slot');
    if (!slot) return;
    this.missionsModalOpen = isMissions;
    this.profileModalOpen = false;
    slot.innerHTML = `
      <div class="modal-backdrop" data-shell-modal-close>
        <div class="modal-card gb-info-modal">
          <h3 class="modal-title">${title}</h3>
          <div class="gb-info-modal-body">${bodyHtml}</div>
          <div class="modal-actions">
            <button class="btn btn-primary" data-shell-modal-close type="button">Fechar</button>
          </div>
        </div>
      </div>
    `;
    slot.querySelectorAll('[data-shell-modal-close]').forEach((el) => {
      el.addEventListener('click', (ev) => {
        if (ev.target === el || (el as HTMLElement).tagName === 'BUTTON') {
          this.closeShellModal();
        }
      });
    });
    this.syncPersistentShellBars();
  }

  private openMissionsModal(): void {
    const viewedWorld = WORLDS[this.carouselIndex] ?? WORLDS[0];
    const canEnterViewed = viewedWorld.playable && isWorldUnlocked(this.save, viewedWorld, WORLDS);
    const refWorld = canEnterViewed
      ? viewedWorld
      : WORLDS[getMostAdvancedUnlockedPantheonIndex(this.save, WORLDS)] ?? WORLDS[0];
    const refStats = getWorldStats(this.save, refWorld);
    const totalPhasesInRef = getWorldPhaseCount(refWorld);
    const totalSubs = refWorld.blocks.filter((b) => Boolean(b.subBoss)).length;
    this.openShellInfoModal(
      `📜 Missões • ${this.escapeHtml(refWorld.shortName)}`,
      `<div class="gb-mission-list">
        <div class="gb-mission-row"><span>Concluir Fases do Panteão</span><strong>${refStats.phasesCompleted} / ${totalPhasesInRef}</strong></div>
        <div class="gb-mission-row"><span>Derrotar Subchefes</span><strong>${refStats.subBossesDefeated} / ${totalSubs}</strong></div>
        <div class="gb-mission-row"><span>Conquistar Estrelas</span><strong>${refStats.totalStars} ★</strong></div>
        <div class="gb-mission-row"><span>Derrotar Chefe Final</span><strong>${refStats.bossDefeated ? '✓ Concluído' : 'Pendente'}</strong></div>
      </div>`,
      true
    );
  }

  private openPlayerProfileModal(): void {
    soundEngine.unlock();
    soundEngine.playUiClick();
    const slot = this.root.querySelector<HTMLElement>('#gb-shell-modal-slot');
    if (!slot) return;
    this.missionsModalOpen = false;
    this.profileModalOpen = true;
    const summary = computeUnlockedPantheonsStarsSummary(this.save, WORLDS);
    slot.innerHTML = renderPlayerProfileModalMarkup(
      summary,
      this.save.drachmas,
      isDeveloperMode(this.save)
    );
    slot.querySelectorAll('[data-shell-modal-close]').forEach((el) => {
      el.addEventListener('click', (ev) => {
        if (ev.target === el || (el as HTMLElement).tagName === 'BUTTON') {
          this.closeShellModal();
        }
      });
    });
    this.syncPersistentShellBars();
  }

  private stopHomeFx(): void {
    if (this.homeFx) {
      this.homeFx.destroy();
      this.homeFx = null;
    }
  }

  private stopMapClouds(): void {
    if (this.mapClouds) {
      this.mapClouds.destroy();
      this.mapClouds = null;
    }
    if (this.stopCloudTransition) {
      this.stopCloudTransition();
      this.stopCloudTransition = null;
    }
  }

  private clearActiveAdTimer(): void {
    if (this.adTimerId !== null) {
      window.clearInterval(this.adTimerId);
      this.adTimerId = null;
    }
    if (this.adPocCleanup) {
      this.adPocCleanup();
      this.adPocCleanup = null;
    }
    this.adActive = false;
  }

  private getExtraLifeCost(): number {
    // Deliberately steep Drachma revive pricing to make the 30s rewarded video the clearly
    // smarter choice, reserving Drachma revives for rare last-resort emergencies:
    // 1st visit: 1.200, 2nd: 2.500, 3rd: 5.000, 4th: 9.000, 5th: 15.000, 6th+: +6.000 each
    const visit = Math.max(1, this.gameOverVisitsInRun);
    const ladder = [1200, 2500, 5000, 9000, 15000];
    if (visit <= ladder.length) {
      return ladder[visit - 1];
    }
    return 15000 + (visit - ladder.length) * 6000;
  }

  private bankUnclaimedRunLoot(totalRunLoot: number): void {
    const delta = Math.max(0, totalRunLoot - this.bankedRunLoot);
    if (delta > 0) {
      this.save = addTreasuryLoot(this.save, delta);
      this.bankedRunLoot = totalRunLoot;
    }
  }

  private navigate(next: ScreenId): void {
    soundEngine.unlock();
    soundEngine.playUiClick();
    this.stopHomeFx();
    this.stopMapClouds();
    this.clearActiveAdTimer();
    this.closeShellModal(false);
    if (this.engine) {
      this.engine.destroy();
      this.engine = null;
    }
    SoundDirector.setMusicMode('ambient', 1.0);
    this.dialogueOpen = false;
    this.screen = next;
    this.render();
  }

  private leaveGameTo(target: ScreenId): void {
    this.stopHomeFx();
    this.stopMapClouds();
    this.clearActiveAdTimer();
    this.missionsModalOpen = false;
    this.profileModalOpen = false;
    this.lastLivesWidgetHtml = '';
    if (this.engine) {
      this.engine.destroy();
      this.engine = null;
    }
    SoundDirector.setMusicMode('ambient', 1.0);
    this.dialogueOpen = false;
    this.screen = target;
    this.render();
  }

  private startLevel(
    worldId: GodThemeId,
    stageId: string,
    carryScore = 0,
    carryLives?: number
  ): void {
    soundEngine.unlock();
    soundEngine.playUiClick();
    this.clearActiveAdTimer();
    this.activeWorldId = worldId;
    this.selectedStageId = stageId;
    const world = getWorld(worldId);
    const targetLevel = world.levels.find((l) => l.stageId === stageId) ?? world.levels[0];
    if (targetLevel) {
      this.selectedStageId = targetLevel.stageId;
    }

    this.save = syncCampaignLivesRegen(this.save).save;
    const encounterKind = targetLevel?.encounterKind ?? 'phase';
    const maxCap = getMaxLivesCapForWorld(worldId);
    const entryLives =
      typeof carryLives === 'number'
        ? Math.max(1, Math.min(maxCap, Math.floor(carryLives)))
        : resolveCampaignEntryLives(this.save, worldId, encounterKind);

    this.lastRunLoot = 0;
    this.bankedRunLoot = 0;
    this.gameOverVisitsInRun = 0;
    this.videoRevivesUsedInRun = 0;
    this.boughtLivesUsedInRun = 0;
    this.gameOverStage = 'revive';
    this.reviveNotice = null;
    this.lastStageLifeGoal = null;
    this.stageLootDoubledInRun = false;
    this.ballPickerOpen = false;
    this.screen = 'playing';
    this.renderPlayScreen();

    const canvas = this.root.querySelector<HTMLCanvasElement>('#game-canvas');
    if (!canvas) return;

    if (this.engine) {
      this.engine.destroy();
    }

    this.engine = new ArkagodEngine(canvas, {
      onHudUpdate: (snapshot) => {
        this.lastHud = snapshot;
        this.updateHudDom(snapshot);
      },
      onLevelComplete: (wId, clearedStageId, clearedId, lootEarned, stars, isFinal, lifeMetrics) => {
        this.lastRunLoot = lootEarned;
        this.bankUnclaimedRunLoot(lootEarned);
        const wasFirstCompletion = !getStageProgress(this.save, clearedStageId)?.completed;
        this.save = recordStageCompletion(
          this.save,
          wId,
          clearedStageId,
          clearedId,
          lootEarned,
          stars,
          world.levels.length
        );
        const clearedLevel = world.levels.find((l) => l.stageId === clearedStageId);
        const goalEval = evaluateCampaignLifeGoal({
          worldId: wId,
          encounterKind: clearedLevel?.encounterKind ?? 'phase',
          remainingLives: lifeMetrics?.remainingLives ?? Math.max(1, this.lastHud?.lives ?? 1),
          livesLostInStage: lifeMetrics?.livesLostInStage ?? 0,
          earnedStars: stars,
          wasFirstCompletion,
          relicDestroyed: lifeMetrics?.relicDestroyed ?? false,
          maxComboReached: lifeMetrics?.maxComboReached ?? 0,
          hadLastBallDrop: lifeMetrics?.hadLastBallDrop ?? false,
        });
        this.save = applyCampaignStageLifeGoal(this.save, goalEval);
        this.lastStageLifeGoal = goalEval;

        const curNode = world.mapNodes.find((n) => n.stageId === clearedStageId);
        if (curNode && curNode.next.length > 0) {
          const nextUnbeaten = curNode.next.find(
            (sId) => !getStageProgress(this.save, sId)?.completed
          );
          const nextStageId = nextUnbeaten ?? curNode.next[0];
          this.selectedStageId = nextStageId;
          // Defeating a Sub-Boss triggers the 3-layer Cloud Portal transition into the newly unveiled block!
          if (clearedLevel?.encounterKind === 'sub_boss') {
            this.pendingCloudTransitionStageId = nextStageId;
          }
        } else {
          this.selectedStageId = clearedStageId;
        }

        const defeatLines =
          clearedLevel?.boss?.defeatDialogues && clearedLevel.boss.defeatDialogues.length > 0
            ? clearedLevel.boss.defeatDialogues
            : isFinal && world.defeatDialogues.length > 0
              ? world.defeatDialogues
              : null;

        if (defeatLines) {
          const snapshot = this.lastHud;
          if (this.screen === 'playing') {
            this.openDialogueOverlay(
              wId,
              defeatLines,
              'Continuar',
              () => {
                if (snapshot) this.renderModalOverlay(snapshot);
              },
              {
                portraitImage: clearedLevel?.boss?.portraitImage ?? world.portraitImage,
                theme: clearedLevel?.boss?.cinematicTheme ?? 'zeus',
              }
            );
          }
        } else if (this.lastHud) {
          this.renderModalOverlay(this.lastHud);
        }
      },
      onGameOver: (failedWorldId, _failedStageId, _failedId, lootEarned) => {
        this.lastRunLoot = lootEarned;
        this.bankUnclaimedRunLoot(lootEarned);
        this.save = persistCampaignLives(this.save, 0, failedWorldId);
        this.gameOverVisitsInRun += 1;
        this.gameOverStage = 'revive';
        this.reviveNotice = null;
        if (this.lastHud) {
          this.renderModalOverlay(this.lastHud);
        }
      },
      onLoadoutChange: (paddle, ball) => {
        this.save = updateLoadout(this.save, {
          selectedPaddle: paddle,
          selectedBall: ball,
        });
      },
      onBallTapPreLaunch: () => {
        this.ballPickerOpen = !this.ballPickerOpen;
        this.engine?.setBallPickerOpen(this.ballPickerOpen);
        this.renderBallPickerOverlay();
      },
      onPoolHistoryUpdate: (pantheonId, recentHistory) => {
        this.save = updatePantheonPoolHistory(this.save, pantheonId, recentHistory);
      },
    });

    const unlockedPaddles = PADDLE_SKINS.filter((p) => isPaddleUnlocked(this.save, p.id)).map(
      (p) => p.id
    );
    const unlockedOrbs = BALL_SKINS.filter((b) => isOrbUnlocked(this.save, b.id)).map((b) => b.id);
    const activePaddle = unlockedPaddles.includes(this.save.selectedPaddle)
      ? this.save.selectedPaddle
      : unlockedPaddles[0] ?? 'classic';
    const activeBall = unlockedOrbs.includes(this.save.selectedBall)
      ? this.save.selectedBall
      : unlockedOrbs[0] ?? 'steel';

    this.engine.setControlMode(this.save.settings.controlMode);
    this.engine.setPowerLevels(this.save.powerLevels);
    this.engine.setPantheonPowerPool(this.save.pantheonPowerPools?.[worldId]);
    this.engine.setLoadout(
      activePaddle,
      activeBall,
      this.save.paddleLevels,
      this.save.orbLevels,
      unlockedPaddles,
      unlockedOrbs
    );
    this.engine.startCampaign(worldId, this.selectedStageId, carryScore, entryLives);
    this.dialogueOpen = false;

    // Trigger animated image + dialogue introduction before Sub-Boss and Final Boss encounters!
    if (targetLevel?.boss?.introDialogues && targetLevel.boss.introDialogues.length > 0) {
      SoundDirector.setMusicMode(
        targetLevel.encounterKind === 'final_boss' ? 'final_boss' : 'sub_boss',
        1.0
      );
      this.engine.setPaused(true);
      this.openDialogueOverlay(
        worldId,
        targetLevel.boss.introDialogues,
        'Enfrentar!',
        () => {
          this.engine?.setPaused(false);
        },
        {
          portraitImage: targetLevel.boss.portraitImage ?? world.portraitImage,
          theme: targetLevel.boss.cinematicTheme ?? 'sub_boss',
        }
      );
    }
  }

  private render(): void {
    if (this.screen === 'menu') {
      this.renderMenu();
    } else if (this.screen === 'levels') {
      this.renderLevelsMap();
    } else if (this.screen === 'shop') {
      this.renderShop();
    } else if (this.screen === 'ranking') {
      this.renderRanking();
    } else if (this.screen === 'settings') {
      this.renderSettings();
    } else if (this.screen === 'abyss') {
      this.renderAbyss();
    }
  }

  private formatDurationClock(totalSec: number): string {
    const s = Math.max(0, Math.floor(totalSec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${String(rem).padStart(2, '0')}`;
  }

  private startAbyssRun(): void {
    soundEngine.unlock();
    soundEngine.playUiClick();
    this.clearActiveAdTimer();
    this.lastRunLoot = 0;
    this.bankedRunLoot = 0;
    this.gameOverVisitsInRun = 0;
    this.videoRevivesUsedInRun = 0;
    this.boughtLivesUsedInRun = 0;
    this.gameOverStage = 'summary';
    this.reviveNotice = null;
    this.ballPickerOpen = false;
    this.screen = 'playing';
    this.renderPlayScreen();

    const canvas = this.root.querySelector<HTMLCanvasElement>('#game-canvas');
    if (!canvas) return;
    if (this.engine) {
      this.engine.destroy();
    }

    const campaignBossPool = buildCampaignBossPool(this.save, WORLDS);

    this.engine = new ArkagodEngine(canvas, {
      onHudUpdate: (snapshot) => {
        this.lastHud = snapshot;
        this.updateHudDom(snapshot);
      },
      onLevelComplete: () => {
        // Continuous Abyss mode never ends on brick clear
      },
      onAbyssProgress: (_slot, depthMeters, totalLoot) => {
        this.lastRunLoot = totalLoot;
        this.bankUnclaimedRunLoot(totalLoot);
        this.save = recordAbyssBestWave(this.save, ABYSS_GLOBAL_RECORD_KEY, depthMeters);
      },
      onGameOver: (_wId, _stageId, _lvlId, lootEarned) => {
        this.lastRunLoot = lootEarned;
        this.bankUnclaimedRunLoot(lootEarned);
        if (this.lastHud?.abyssActive) {
          this.save = recordAbyssRunSummary(this.save, {
            depthMeters: this.lastHud.abyssDepthMeters ?? 0,
            durationSec: this.lastHud.abyssElapsedSec ?? 0,
            bossesDefeated: this.lastHud.abyssBossesDefeated ?? 0,
            drachmasEarned: lootEarned,
            goldMultiplier: this.lastHud.abyssGoldMultiplier ?? 1,
          });
        }
        this.gameOverVisitsInRun += 1;
        // Abyss mode NEVER allows buying extra lives (with Drachmas or rewarded video): go straight to summary!
        this.gameOverStage = 'summary';
        this.reviveNotice = null;
        if (this.lastHud) {
          this.renderModalOverlay({ ...this.lastHud, status: 'game_over' });
        }
      },
      onLoadoutChange: (paddle, ball) => {
        this.save = updateLoadout(this.save, {
          selectedPaddle: paddle,
          selectedBall: ball,
        });
      },
      onBallTapPreLaunch: () => {
        this.ballPickerOpen = !this.ballPickerOpen;
        this.engine?.setBallPickerOpen(this.ballPickerOpen);
        this.renderBallPickerOverlay();
      },
      onPoolHistoryUpdate: (pantheonId, recentHistory) => {
        this.save = updatePantheonPoolHistory(this.save, pantheonId, recentHistory);
      },
    });

    const unlockedPaddles = PADDLE_SKINS.filter((p) => isPaddleUnlocked(this.save, p.id)).map(
      (p) => p.id
    );
    const unlockedOrbs = BALL_SKINS.filter((b) => isOrbUnlocked(this.save, b.id)).map((b) => b.id);
    const activePaddle = unlockedPaddles.includes(this.save.selectedPaddle)
      ? this.save.selectedPaddle
      : unlockedPaddles[0] ?? 'classic';
    const activeBall = unlockedOrbs.includes(this.save.selectedBall)
      ? this.save.selectedBall
      : unlockedOrbs[0] ?? 'steel';

    this.engine.setControlMode(this.save.settings.controlMode);
    this.engine.setPowerLevels(this.save.powerLevels);
    this.engine.setLoadout(
      activePaddle,
      activeBall,
      this.save.paddleLevels,
      this.save.orbLevels,
      unlockedPaddles,
      unlockedOrbs
    );
    this.engine.startAbyssRun(campaignBossPool, 3);
    this.dialogueOpen = false;
  }

  private renderAbyss(): void {
    const bestDepth = Math.max(
      getBestAbyssDepthMeters(this.save),
      this.save.abyssStats?.bestDepthMeters ?? 0
    );
    const stats = this.save.abyssStats;
    const totalRuns = stats?.totalRuns ?? 0;
    const bestTime = this.formatDurationClock(stats?.bestDurationSec ?? 0);
    const totalTime = this.formatDurationClock(stats?.totalDurationSec ?? 0);
    const totalDepth = stats?.totalDepthMeters ?? bestDepth;
    const bestBosses = stats?.bestBossesInRun ?? 0;
    const totalBosses = stats?.totalBossesDefeated ?? 0;
    const bestLoot = stats?.bestDrachmasInRun ?? 0;
    const totalLoot = stats?.totalDrachmasEarned ?? 0;
    const recentRuns = stats?.recentRuns ?? [];

    const pool = buildCampaignBossPool(this.save, WORLDS);
    const unlockedNames = pool.allUnlocked.map((b) => b.boss.name);

    const poolPillsHtml =
      unlockedNames.length > 0
        ? unlockedNames
            .map((name) => `<span class="abyss-pool-chip">${this.escapeHtml(name)}</span>`)
            .join('')
        : '<span class="abyss-pool-empty">Alcance subchefes ou chefes na campanha para desbloqueá-los na piscina do Abismo.</span>';

    const recentRunsHtml =
      recentRuns.length > 0
        ? recentRuns
            .map(
              (r, idx) => `
              <div class="abyss-recent-row">
                <span class="abyss-recent-rank">#${idx + 1}</span>
                <span class="abyss-recent-main"><strong>⬇ ${r.depthMeters}m</strong> • ⏱ ${this.formatDurationClock(r.durationSec)}</span>
                <span class="abyss-recent-meta">⚔ ${r.bossesDefeated} • ${r.goldMultiplier.toFixed(2)}x</span>
                <span class="abyss-recent-gold">+${r.drachmasEarned.toLocaleString('pt-BR')} 🪙</span>
              </div>
            `
            )
            .join('')
        : '<div class="abyss-recent-empty">Nenhuma descida registrada ainda. Entre no Abismo para gravar seus recordes!</div>';

    const footerEmblemSvg = `
      <svg viewBox="0 0 40 40" class="abyss-footer-emblem" aria-hidden="true">
        <defs>
          <linearGradient id="gbAbyssCtaInf" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#7DE8FF"/>
            <stop offset="50%" stop-color="#FFF7D0"/>
            <stop offset="100%" stop-color="#C084FC"/>
          </linearGradient>
        </defs>
        <circle cx="20" cy="20" r="17" fill="#0B132B" stroke="#F3D58D" stroke-width="2"/>
        <path d="M13.6 25.2c-3.1 0-5.4-2.3-5.4-5.2s2.3-5.2 5.4-5.2c3.2 0 5.1 2.7 6.4 5.2 1.3 2.5 3.2 5.2 6.4 5.2 3.1 0 5.4-2.3 5.4-5.2s-2.3-5.2-5.4-5.2c-3.2 0-5.1 2.7-6.4 5.2-1.3 2.5-3.2 5.2-6.4 5.2z" fill="none" stroke="url(#gbAbyssCtaInf)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `;

    const viewport = this.ensureHubShell();
    viewport.innerHTML = `
      <div class="abyss-shell abyss-view">
        <div class="map-topbar is-centered">
          <div class="map-topbar-center">
            <div class="map-topbar-title">ABISMO INFINITO</div>
            <div class="map-topbar-sub">Estatísticas & Recordes</div>
          </div>
        </div>

        <div class="abyss-scroll">
          <!-- 1. Hero 2x2 Best Records Grid -->
          <div class="abyss-stats-grid">
            <div class="abyss-stat-tile is-primary">
              <span class="abyss-stat-label">MELHOR DESCIDA</span>
              <strong class="abyss-stat-value">⬇ ${bestDepth}m</strong>
              <span class="abyss-stat-sub">Total: ${totalDepth.toLocaleString('pt-BR')}m</span>
            </div>

            <div class="abyss-stat-tile">
              <span class="abyss-stat-label">MELHOR TEMPO</span>
              <strong class="abyss-stat-value">⏱ ${bestTime}</strong>
              <span class="abyss-stat-sub">Acumulado: ${totalTime}</span>
            </div>

            <div class="abyss-stat-tile">
              <span class="abyss-stat-label">MESTRES (RECORDE)</span>
              <strong class="abyss-stat-value">⚔ ${bestBosses}</strong>
              <span class="abyss-stat-sub">Abatidos: ${totalBosses}</span>
            </div>

            <div class="abyss-stat-tile">
              <span class="abyss-stat-label">MELHOR SAQUE</span>
              <strong class="abyss-stat-value">🪙 ${bestLoot.toLocaleString('pt-BR')}</strong>
              <span class="abyss-stat-sub">Total: ${totalLoot.toLocaleString('pt-BR')}</span>
            </div>
          </div>

          <!-- 2. Career Totals Strip -->
          <div class="abyss-career-strip">
            <div><span>DESCIDAS</span><strong>${totalRuns}</strong></div>
            <div><span>MÉDIA / DESCIDA</span><strong>${totalRuns > 0 ? Math.round(totalDepth / totalRuns) : 0}m</strong></div>
            <div><span>MESTRES NA PISCINA</span><strong>${pool.allUnlocked.length}/${pool.totalPossible}</strong></div>
          </div>

          <!-- 3. Recent Runs History -->
          <div class="abyss-milestone-card unlocked-all">
            <div class="abyss-milestone-top">
              <span class="abyss-milestone-tag">ÚLTIMAS DESCIDAS</span>
              <span class="abyss-milestone-stars">${recentRuns.length} / 5</span>
            </div>
            <div class="abyss-recent-list">
              ${recentRunsHtml}
            </div>
          </div>

          <!-- 4. Unlocked Campaign Masters Pool -->
          <div class="abyss-milestone-card">
            <div class="abyss-milestone-top">
              <span class="abyss-milestone-tag">MESTRES DESBLOQUEADOS NO ABISMO</span>
              <span class="abyss-milestone-stars">${pool.allUnlocked.length} / ${pool.totalPossible}</span>
            </div>
            <div class="abyss-pool-chips" style="display:flex;flex-wrap:wrap;gap:6px;font-size:0.74rem;margin-top:6px;">
              ${poolPillsHtml}
            </div>
          </div>
        </div>

        <!-- Pinned Footer CTA to Enter Abyss Directly (sits cleanly above persistent bottom nav) -->
        <div class="abyss-footer-dock">
          <button class="abyss-footer-play-btn" data-start-abyss="true" type="button">
            ${footerEmblemSvg}
            <span>ENTRAR NO ABISMO</span>
            ${footerEmblemSvg}
          </button>
        </div>
      </div>
    `;

    viewport.querySelector('[data-start-abyss]')?.addEventListener('click', () => {
      this.startAbyssRun();
    });
  }

  private enterPantheonAtFrontier(targetWorld: (typeof WORLDS)[number]): void {
    soundEngine.unlock();
    soundEngine.playUiClick();
    this.activeWorldId = targetWorld.id;
    this.selectedStageId = getMostAdvancedPlayableStageId(this.save, targetWorld);
    this.navigate('levels');
  }

  // GodBreaker — Destruidor de Deuses Home Screen (inside persistent Hub shell)
  private renderMenu(): void {
    this.stopHomeFx();
    const viewport = this.ensureHubShell();
    const world = WORLDS[this.carouselIndex] ?? WORLDS[0];
    const unlockStatus = getPantheonUnlockStatus(this.save, world, WORLDS);
    const unlockedWorld = unlockStatus.unlocked;
    const canEnter = world.playable && unlockedWorld;

    const worldStats = getWorldStats(this.save, world);
    const profileSummary = computeUnlockedPantheonsStarsSummary(this.save, WORLDS);
    const romanNumerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
    const pantheonRoman = romanNumerals[Math.max(0, (world.order || 1) - 1)] ?? String(world.order || 1);

    // Locked pantheons hide real name & colors while preserving their unique island silhouette
    // and showing clear 70% cumulative star unlock progress!
    const totalPhasesInWorld = getWorldPhaseCount(world);
    const bannerTitle = unlockedWorld
      ? `PANTEÃO ${pantheonRoman}: ${world.shortName.toUpperCase()}`
      : `PANTEÃO ${pantheonRoman}: ???`;
    const progressPct = unlockedWorld
      ? Math.max(0, Math.min(100, Math.round((worldStats.phasesCompleted / totalPhasesInWorld) * 100)))
      : world.playable && unlockStatus.requiredStars > 0
        ? Math.max(
            0,
            Math.min(100, Math.round((unlockStatus.currentStars / unlockStatus.requiredStars) * 100))
          )
        : 0;
    const progressLabel = unlockedWorld
      ? `${worldStats.phasesCompleted} / ${totalPhasesInWorld} FASES`
      : !world.playable
        ? 'EM BREVE'
        : `${unlockStatus.currentStars} / ${unlockStatus.requiredStars} ★ OU CHEFE ANTERIOR`;

    const abyssHub = getAbyssHubLabel(this.save, WORLDS);
    const chestState = getPeriodicChestState();

    const topColor = unlockedWorld ? world.theme.bgTop : '#050914';
    const midColor = unlockedWorld ? world.theme.bgHex : '#0B132B';
    const botColor = unlockedWorld ? world.theme.bgBottom : '#060B18';
    const accentColor = unlockedWorld ? world.theme.accent : '#64748B';

    const trophySvg = `<svg viewBox="0 0 40 40" class="gb-trophy-svg" aria-hidden="true"><defs><linearGradient id="gbTrophyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFF7C8"/><stop offset="50%" stop-color="#E6B344"/><stop offset="100%" stop-color="#8A520B"/></linearGradient></defs><path d="M8.5 29.5C5.2 25.4 4.8 18.6 7.5 13M31.5 29.5c3.3-4.1 3.7-10.9 1-16.5" fill="none" stroke="#D9AD52" stroke-width="2" stroke-linecap="round"/><path d="M13 8.5h14v7.5a7 7 0 0 1-14 0V8.5z" fill="url(#gbTrophyG)" stroke="#FFF2BD" stroke-width="1.3"/><path d="M13 10.5H9.4c0 4 1.5 6.1 4 6.6M27 10.5h3.6c0 4-1.5 6.1-4 6.6" fill="none" stroke="#F3D58D" stroke-width="2" stroke-linecap="round"/><rect x="17.5" y="23" width="5" height="5" fill="#C98A22"/><rect x="13" y="28" width="14" height="4" rx="1.6" fill="url(#gbTrophyG)" stroke="#FFF2BD" stroke-width="1.1"/></svg>`;
    const chestSvg = `<svg viewBox="0 0 48 42" class="gb-chest-svg" aria-hidden="true"><defs><linearGradient id="gbChestWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#C0762E"/><stop offset="55%" stop-color="#7B4113"/><stop offset="100%" stop-color="#472107"/></linearGradient><linearGradient id="gbChestGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFF6BA"/><stop offset="52%" stop-color="#E7B343"/><stop offset="100%" stop-color="#8A520B"/></linearGradient></defs><path d="M6 15l4.5-9h27l4.5 9H6z" fill="url(#gbChestWood)" stroke="url(#gbChestGold)" stroke-width="2.4" stroke-linejoin="round"/><rect x="6" y="15" width="36" height="21" rx="3.2" fill="url(#gbChestWood)" stroke="url(#gbChestGold)" stroke-width="2.4"/><ellipse cx="24" cy="16" rx="12" ry="3.8" fill="#FFE87A" opacity="0.92"/><rect x="6" y="15" width="36" height="4" fill="url(#gbChestGold)"/><rect x="13" y="7" width="3.2" height="28" fill="url(#gbChestGold)" opacity="0.88"/><rect x="31.8" y="7" width="3.2" height="28" fill="url(#gbChestGold)" opacity="0.88"/><rect x="20.5" y="16.5" width="7" height="8" rx="1.6" fill="url(#gbChestGold)" stroke="#532B06" stroke-width="1.2"/><circle cx="24" cy="20.5" r="1.4" fill="#3B1D04"/></svg>`;
    const abyssCardEmblemLeftSvg = buildAbyssEmblemSvg('gbAbyssCardL', 'gb-abyss-emblem-svg');
    const abyssCardEmblemRightSvg = buildAbyssEmblemSvg('gbAbyssCardR', 'gb-abyss-emblem-svg');

    viewport.innerHTML = `
      <div
        class="gb-home-view ${unlockedWorld ? `realm-theme-${world.id}` : 'realm-theme-locked'}"
        style="--pantheon-top:${topColor}; --pantheon-mid:${midColor}; --pantheon-bot:${botColor}; --pantheon-accent:${accentColor};"
      >
        <!-- Deep Cosmic Nebula + Starfield + Edge Vignette (strictly omitted backdrop image for locked pantheons!) -->
        ${
          unlockedWorld && world.backdropImage
            ? `<img class="gb-realm-backdrop-img" src="${world.backdropImage}" alt="" />`
            : ''
        }
        <div class="gb-cosmos-grad"></div>
        <canvas class="cr-home-fx-canvas" id="home-fx-canvas"></canvas>

        <!-- Profile Crest (GODBREAKER — DESTRUIDOR DE DEUSES, clickable for Player Profile Modal) + Utility Buttons -->
        <div class="gb-profile-row">
          ${renderPlayerProfileCardMarkup(profileSummary)}

          <div class="gb-header-actions">
            <button class="gb-sq-action" data-nav="ranking" aria-label="Heróis e Clã" title="Heróis e Ranking" type="button">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            </button>
            <button class="gb-sq-action" data-action="open-missions" aria-label="Novidades e Missões" title="Missões" type="button">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>
            </button>
            <button class="gb-sq-action" data-nav="settings" aria-label="Menu e Opções" title="Opções" type="button">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
            </button>
          </div>
        </div>

        <!-- Center Swipeable Floating Pantheon Stage + Periodic Chest + Progress Banner + Abismo Infinito -->
        <div class="gb-stage cr-arena-stage">
          <!-- Floating Periodic Reward Chest Widget (safe-area clamped on left margin, never overlaps arrows!) -->
          <button
            class="gb-periodic-chest ${chestState.ready ? 'is-ready' : 'is-cooldown'}"
            data-action="periodic-chest"
            type="button"
            aria-label="${chestState.ready ? `Resgatar Baú Periódico (+${chestState.rewardDrachmas} Dracmas)` : `Baú Periódico disponível em ${chestState.label}`}"
          >
            <span class="gb-periodic-ring">
              ${chestState.ready ? '<span class="gb-periodic-glow" aria-hidden="true"></span>' : ''}
              <span class="gb-periodic-ico" aria-hidden="true">${chestSvg}</span>
            </span>
            <span class="gb-periodic-pill" id="gb-periodic-timer">${this.escapeHtml(chestState.label)}</span>
          </button>

          <div class="gb-showcase">
            <button class="gb-carousel-arrow" data-carousel-dir="-1" aria-label="Panteão anterior" type="button">‹</button>
            <button
              class="gb-diorama-wrap cr-diorama-wrap ${canEnter ? 'clickable-diorama' : ''} ${!canEnter ? 'locked-diorama' : ''}"
              ${canEnter ? 'data-action="enter-realm"' : 'disabled'}
              aria-label="${canEnter ? `Entrar em ${this.escapeHtml(bannerTitle)}` : 'Panteão oculto e bloqueado'}"
              type="button"
            >
              ${
                unlockedWorld
                  ? `
                    <div class="cr-diorama-glow" style="--realm-accent:${world.theme.accent}"></div>
                    <div class="gb-diorama-shadow" aria-hidden="true"></div>
                    <div class="gb-diorama-bob">
                      <img class="gb-diorama-img cr-diorama-img" src="${world.arenaImage}" alt="${this.escapeHtml(world.name)}" draggable="false" />
                    </div>
                  `
                  : `
                    <div class="gb-silhouette-aura" aria-hidden="true"></div>
                    <div class="gb-diorama-shadow" aria-hidden="true"></div>
                    <div class="gb-diorama-bob">
                      <img class="gb-diorama-img cr-diorama-img is-silhouette" src="${world.arenaImage}" alt="Silhueta de panteão oculto" draggable="false" />
                    </div>
                    <div class="gb-silhouette-lock-badge" aria-hidden="true">
                      <span class="gb-silhouette-lock-ico">🔒</span>
                      <span class="gb-silhouette-lock-q">?</span>
                    </div>
                  `
              }
            </button>
            <button class="gb-carousel-arrow" data-carousel-dir="1" aria-label="Próximo panteão" type="button">›</button>
          </div>

          <!-- Pantheon Carved-Gold Double-Framed Progress Plaque -->
          <button
            class="gb-pantheon-banner ${canEnter ? 'is-playable' : 'is-locked'}"
            ${canEnter ? 'data-action="enter-realm"' : 'disabled'}
            type="button"
          >
            <span class="gb-banner-trophy">${trophySvg}</span>
            <span class="gb-banner-stack">
              <span class="gb-banner-ribbon">${this.escapeHtml(bannerTitle)}</span>
              <span class="gb-banner-track">
                <span class="gb-banner-fill" style="width:${progressPct}%"></span>
                <span class="gb-banner-label">${this.escapeHtml(progressLabel)}</span>
              </span>
            </span>
          </button>

          <!-- Abismo Infinito Direct-Launch Prestige Card (Symmetrical Infinity-Abyss Emblems on Both Sides, No Chest!) -->
          <button class="gb-abyss-card ${abyssHub.unlocked ? 'is-unlocked' : ''}" data-action="play-abyss-direct" type="button">
            <span class="gb-abyss-emblem" aria-hidden="true">${abyssCardEmblemLeftSvg}</span>
            <span class="gb-abyss-copy">
              <span class="gb-abyss-title">${this.escapeHtml(abyssHub.title)}</span>
              ${
                abyssHub.subtitle
                  ? `<span class="gb-abyss-sub">${this.escapeHtml(abyssHub.subtitle)}</span>`
                  : ''
              }
            </span>
            <span class="gb-abyss-emblem" aria-hidden="true">${abyssCardEmblemRightSvg}</span>
          </button>
        </div>
      </div>
    `;

    const stepCarousel = (dir: number): void => {
      soundEngine.unlock();
      soundEngine.playUiClick();
      this.carouselIndex = (this.carouselIndex + dir + WORLDS.length) % WORLDS.length;
      this.renderMenu();
    };

    viewport.querySelectorAll<HTMLButtonElement>('[data-carousel-dir]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stepCarousel(Number(btn.dataset.carouselDir));
      });
    });

    viewport.querySelector('[data-action="open-profile"]')?.addEventListener('click', () => {
      this.openPlayerProfileModal();
    });

    // Horizontal swipe gesture anywhere on the pantheon showcase (works seamlessly on mobile touch & desktop drag!)
    const stageEl = viewport.querySelector<HTMLElement>('.cr-arena-stage');
    const dioramaEl = viewport.querySelector<HTMLElement>('.cr-diorama-wrap');
    let suppressNextClick = false;

    if (stageEl) {
      let swipePointerId: number | null = null;
      let startX = 0;
      let startY = 0;
      let lastDx = 0;
      let lastDy = 0;
      let isHorizontalDrag = false;

      stageEl.addEventListener('pointerdown', (e) => {
        if (
          (e.target as HTMLElement | null)?.closest(
            '.gb-carousel-arrow, .gb-abyss-card, .gb-periodic-chest'
          )
        ) {
          return;
        }
        swipePointerId = e.pointerId;
        startX = e.clientX;
        startY = e.clientY;
        lastDx = 0;
        lastDy = 0;
        isHorizontalDrag = false;
        if (dioramaEl) {
          dioramaEl.style.transition = 'none';
        }
      });

      stageEl.addEventListener('pointermove', (e) => {
        if (swipePointerId === null || e.pointerId !== swipePointerId) return;
        lastDx = e.clientX - startX;
        lastDy = e.clientY - startY;
        if (!isHorizontalDrag && Math.abs(lastDx) > 12 && Math.abs(lastDx) > Math.abs(lastDy) * 1.1) {
          isHorizontalDrag = true;
          suppressNextClick = true;
          try {
            stageEl.setPointerCapture(e.pointerId);
          } catch {
            // Ignore capture errors on synthetic events
          }
        }
        if (isHorizontalDrag && dioramaEl) {
          const visualShift = Math.max(-72, Math.min(72, lastDx * 0.42));
          dioramaEl.style.transform = `translateX(${visualShift.toFixed(1)}px)`;
        }
      });

      const finishSwipe = (e: PointerEvent) => {
        if (swipePointerId === null || e.pointerId !== swipePointerId) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        swipePointerId = null;

        if (Math.abs(dx) >= 38 && Math.abs(dx) > Math.abs(dy) * 1.15) {
          suppressNextClick = true;
          window.setTimeout(() => {
            suppressNextClick = false;
          }, 260);
          stepCarousel(dx < 0 ? 1 : -1);
          return;
        }

        if (dioramaEl) {
          dioramaEl.style.transition = '';
          dioramaEl.style.transform = '';
        }
        if (isHorizontalDrag) {
          window.setTimeout(() => {
            suppressNextClick = false;
          }, 180);
        }
      };

      stageEl.addEventListener('pointerup', finishSwipe);
      stageEl.addEventListener('pointercancel', finishSwipe);
    }

    // Clicking the floating Pantheon island OR its Progress Banner enters straight at the most advanced playable stage!
    viewport.querySelectorAll<HTMLElement>('[data-action="enter-realm"]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (suppressNextClick) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        this.enterPantheonAtFrontier(world);
      });
    });

    viewport.querySelectorAll('[data-action="play-abyss-direct"]').forEach((el) => {
      el.addEventListener('click', () => {
        this.startAbyssRun();
      });
    });

    // Floating Periodic Reward Chest click
    const periodicBtn = viewport.querySelector<HTMLButtonElement>('[data-action="periodic-chest"]');
    periodicBtn?.addEventListener('click', () => {
      soundEngine.unlock();
      const cur = getPeriodicChestState();
      if (cur.ready) {
        const nextState = claimPeriodicChest();
        this.save = addTreasuryLoot(this.save, cur.rewardDrachmas);
        soundEngine.playPowerUp();
        this.syncPersistentShellBars();
        periodicBtn.classList.remove('is-ready');
        periodicBtn.classList.add('is-cooldown');
        periodicBtn.querySelector('.gb-periodic-glow')?.remove();
        const pillEl = viewport.querySelector('#gb-periodic-timer');
        if (pillEl) pillEl.textContent = nextState.label;
        this.openShellInfoModal(
          '🎁 Baú de Oferenda Resgatado!',
          `<div class="gb-mission-list">
            <div class="gb-mission-row"><span>Tesouro Recebido</span><strong>+${cur.rewardDrachmas} Dracmas</strong></div>
            <div class="gb-mission-row"><span>Próximo Baú</span><strong>${this.escapeHtml(nextState.label)}</strong></div>
          </div>`
        );
      } else {
        this.openShellInfoModal(
          '⏳ Baú de Oferenda',
          `<div class="gb-mission-list">
            <div class="gb-mission-row"><span>Recompensa Diária</span><strong>+${cur.rewardDrachmas} Dracmas</strong></div>
            <div class="gb-mission-row"><span>Disponível em</span><strong>${this.escapeHtml(cur.label)}</strong></div>
          </div>`
        );
      }
    });

    viewport.querySelectorAll('[data-action="open-missions"]').forEach((el) => {
      el.addEventListener('click', () => {
        soundEngine.unlock();
        soundEngine.playUiClick();
        this.openMissionsModal();
      });
    });

    viewport.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.nav as ScreenId;
        if (target !== 'menu') {
          this.navigate(target);
        }
      });
    });

    const fxCanvas = viewport.querySelector<HTMLCanvasElement>('#home-fx-canvas');
    if (fxCanvas && unlockedWorld) {
      this.homeFx = new HomeAtmosphere(fxCanvas, world.id);
    }
  }

  // Continuous Linear Numbered Saga Map with Progressive Sub-Boss Veils, Hidden Identities & 3-Layer Canvas Clouds
  private renderLevelsMap(): void {
    this.stopMapClouds();
    const world = getWorld(this.activeWorldId);
    const stats = getWorldStats(this.save, world);
    const mapModel = buildPantheonMapModel(this.save, world);
    const allNodes = world.mapNodes;

    let selectedLevel = world.levels.find((l) => l.stageId === this.selectedStageId);
    const selectedNodeCheck = selectedLevel
      ? allNodes.find((n) => n.stageId === selectedLevel!.stageId)
      : undefined;
    if (!selectedLevel || (selectedNodeCheck && !isMapNodeInteractive(this.save, world, selectedNodeCheck))) {
      // Fallback to highest interactive node if selected node is currently veiled
      selectedLevel = world.levels[0];
      this.selectedStageId = selectedLevel.stageId;
    }

    const selectedNodeObj = allNodes.find((n) => n.stageId === selectedLevel!.stageId);
    const selectedProg = getStageProgress(this.save, selectedLevel.stageId);
    const selectedPlayable = selectedNodeObj
      ? isMapNodeInteractive(this.save, world, selectedNodeObj)
      : false;
    const selectedByPath = isStageReachableByPath(this.save, world, selectedLevel.stageId);

    const svgW = 400;
    const mapH = world.mapHeight;
    const pathElements = this.buildMapSvgPaths(allNodes, svgW);

    const renderStarsMarkup = (earned: number, className: string): string => {
      const clamped = Math.max(0, Math.min(3, Math.round(earned)));
      const stars = [1, 2, 3]
        .map((n) => `<span class="${n <= clamped ? 'lit' : 'dim'}">★</span>`)
        .join('');
      return `<span class="${className}" aria-label="${clamped} de 3 estrelas">${stars}</span>`;
    };

    const nodesHtml = allNodes
      .map((node) => {
        const lvl = world.levels.find((l) => l.stageId === node.stageId);
        const prog = getStageProgress(this.save, node.stageId);
        const completed = Boolean(prog?.completed);
        const byPath = isStageReachableByPath(this.save, world, node.stageId);
        const playable = isMapNodeInteractive(this.save, world, node);
        const isSelected = node.stageId === this.selectedStageId;
        const blockVis =
          node.encounterKind === 'final_boss'
            ? mapModel.finalEncounterVisibility
            : getBlockVisibilityState(this.save, world, node.blockIndex);
        const isVeiled = blockVis === 'veiled';

        const stateClass = completed
          ? 'completed'
          : byPath && playable
            ? 'frontier'
            : playable
              ? 'open-test'
              : 'locked';

        // Final Boss Progression Reveal:
        // - Locked ('classified'): stays hidden ("CUME OCULTO" / "???")
        // - Ready to challenge ('revealed'): reveals real name (ZEUS / MARDUK)
        // - Defeated ('defeated'): displays real name + circular portrait thumbnail just like sub-bosses!
        if (node.encounterKind === 'final_boss') {
          const finalState = mapModel.finalBossRevealState;
          const bossDisplayName = lvl?.boss?.name ?? world.finalBossName ?? 'CHEFE FINAL';
          const portraitSrc = lvl?.boss?.portraitImage ?? world.portraitImage;
          const bossAccent = lvl?.boss?.accentColor ?? world.accentColor ?? '#F5C542';

          if (finalState === 'defeated') {
            return `
              <button
                class="map-boss-node has-portrait completed ${isSelected ? 'selected' : ''}"
                style="left:${node.x}%; top:${node.y}px; --boss-accent:${bossAccent}"
                data-map-stage="${node.stageId}"
              >
                <div class="map-boss-halo"></div>
                ${
                  portraitSrc
                    ? `
                      <div class="map-boss-portrait-ring">
                        <img src="${portraitSrc}" alt="${this.escapeHtml(bossDisplayName)}" />
                      </div>
                    `
                    : `
                      <div class="map-boss-crest">
                        <span class="classified-sigil">✦</span>
                      </div>
                    `
                }
                <div class="map-boss-label">${this.escapeHtml(bossDisplayName)}</div>
                <div class="map-boss-sub">DERROTADO</div>
                ${renderStarsMarkup(prog?.stars ?? 0, 'map-boss-stars')}
              </button>
            `;
          }

          if (finalState === 'revealed') {
            return `
              <button
                class="map-boss-node has-portrait revealed ${stateClass} ${isSelected ? 'selected' : ''}"
                style="left:${node.x}%; top:${node.y}px; --boss-accent:${bossAccent}"
                data-map-stage="${node.stageId}"
                ${playable ? '' : 'disabled'}
              >
                <div class="map-boss-halo"></div>
                ${
                  portraitSrc
                    ? `
                      <div class="map-boss-portrait-ring">
                        <img src="${portraitSrc}" alt="${this.escapeHtml(bossDisplayName)}" />
                      </div>
                    `
                    : `
                      <div class="map-boss-crest">
                        <span class="classified-sigil">⚡</span>
                      </div>
                    `
                }
                <div class="map-boss-label">${this.escapeHtml(bossDisplayName)}</div>
                <div class="map-boss-sub">CHEFE FINAL • DESAFIAR</div>
              </button>
            `;
          }

          return `
            <button
              class="map-boss-node classified ${isVeiled ? 'veiled-node' : ''} ${stateClass} ${isSelected ? 'selected' : ''}"
              style="left:${node.x}%; top:${node.y}px"
              data-map-stage="${node.stageId}"
              ${playable ? '' : 'disabled'}
            >
              <div class="map-boss-halo classified-halo"></div>
              <div class="map-boss-crest classified-crest">
                <span class="classified-sigil">?</span>
              </div>
              <div class="map-boss-label">CUME OCULTO</div>
              <div class="map-boss-sub">${playable ? '??? • DESAFIAR' : '??? • CLASSIFICADO'}</div>
            </button>
          `;
        }

        // Hidden Sub-Boss Identity Rule: mask name, portrait, silhouette & title until previous Sub-Boss is defeated!
        if (node.encounterKind === 'sub_boss') {
          const subReveal = getSubBossRevealState(this.save, world, node.blockIndex);
          if (subReveal === 'hidden') {
            return `
              <button
                class="map-subboss-node shrouded-boss ${isVeiled ? 'veiled-node' : ''} locked"
                style="left:${node.x}%; top:${node.y}px"
                data-map-stage="${node.stageId}"
                disabled
              >
                <div class="map-subboss-shroud-ring">
                  <span class="map-subboss-shroud-q">?</span>
                </div>
                <div class="map-subboss-label">Subchefe Desconhecido</div>
                <div class="map-subboss-sub">???</div>
              </button>
            `;
          }

          const subAccent = lvl?.boss?.accentColor ?? '#F5C542';
          const portraitSrc = lvl?.boss?.portraitImage;
          return `
            <button
              class="map-subboss-node ${portraitSrc ? 'has-portrait' : ''} ${stateClass} ${isSelected ? 'selected' : ''}"
              style="left:${node.x}%; top:${node.y}px; --sub-accent:${subAccent}"
              data-map-stage="${node.stageId}"
              ${playable ? '' : 'disabled'}
            >
              ${
                portraitSrc
                  ? `
                    <div class="map-subboss-portrait-ring ${lvl?.boss?.cinematicTheme === 'hades' ? 'theme-hades' : lvl?.boss?.cinematicTheme === 'poseidon' ? 'theme-poseidon' : lvl?.boss?.cinematicTheme === 'athena' ? 'theme-athena' : ''}">
                      <img src="${portraitSrc}" alt="${this.escapeHtml(lvl?.boss?.name ?? 'Subchefe')}" />
                    </div>
                  `
                  : `
                    <div class="map-subboss-crest">
                      <span class="map-subboss-icon">${completed ? '✓' : '⚔'}</span>
                    </div>
                  `
              }
              <div class="map-subboss-label">${this.escapeHtml(lvl?.boss?.name ?? 'SUBCHEFE')}</div>
              <div class="map-subboss-sub">${completed ? 'DERROTADO' : 'SUBCHEFE • DESAFIAR'}</div>
              ${completed ? renderStarsMarkup(prog?.stars ?? 0, 'map-boss-stars') : ''}
            </button>
          `;
        }

        const phaseNum = lvl?.phaseNumber ?? node.tier;

        return `
          <button
            class="saga-node main-path ${isVeiled ? 'veiled-node' : ''} ${stateClass} ${isSelected ? 'selected' : ''}"
            style="left:${node.x}%; top:${node.y}px"
            data-map-stage="${node.stageId}"
            title="${isVeiled ? 'Bloco encoberto' : this.escapeHtml(lvl?.name ?? '')}"
            ${playable ? '' : 'disabled'}
          >
            <span class="saga-node-base"></span>
            <span class="saga-node-cap">
              <span class="saga-node-num">${isVeiled ? '🔒' : playable ? phaseNum : '🔒'}</span>
            </span>
            ${completed && !isVeiled ? renderStarsMarkup(prog?.stars ?? 0, 'saga-node-stars') : ''}
          </button>
        `;
      })
      .join('');

    // Translucent progressive mist veil partially covering all locked blocks above the first unbeaten Sub-Boss!
    const sealedGates = mapModel.cloudGates.filter((g) => !g.parted);
    const lowestSealedGateY =
      sealedGates.length > 0 ? Math.max(...sealedGates.map((g) => g.y)) : 0;
    const veiledZoneHtml =
      lowestSealedGateY > 0
        ? `<div class="map-veiled-zone" style="top:0; height:${lowestSealedGateY}px; --veil-tint:${mapModel.cloudTransitionConfig.palette.veilTint}" aria-hidden="true"></div>`
        : '';

    // 3-Layer High-Contrast Canvas Cloud Gates bridging every Sub-Boss to the next block / Summit!
    const cloudGatesHtml = mapModel.cloudGates
      .map((gate) => {
        return `
          <div
            class="map-cloud-gate ${gate.parted ? 'cloud-gate-parted' : 'cloud-gate-sealed'}"
            style="top:${gate.y}px"
            aria-hidden="true"
          >
            <canvas
              class="map-cloud-canvas"
              data-cloud-parted="${gate.parted ? 'true' : 'false'}"
            ></canvas>
            <div class="cloud-gate-label">
              <span>${this.escapeHtml(gate.label)}</span>
            </div>
          </div>
        `;
      })
      .join('');

    // Bottom dock copy: stays masked while locked/classified; reveals real name when facing or after defeating the Final Boss!
    const isFinalSelected = selectedLevel.encounterKind === 'final_boss';
    const finalRevealState = mapModel.finalBossRevealState;
    const finalRevealed = finalRevealState === 'revealed' || finalRevealState === 'defeated';
    const selectedSubReveal =
      selectedLevel.encounterKind === 'sub_boss'
        ? getSubBossRevealState(this.save, world, selectedLevel.blockIndex)
        : 'revealed';
    const dockEyebrow = isFinalSelected
      ? finalRevealState === 'defeated'
        ? 'CHEFE FINAL • DERROTADO'
        : finalRevealed
          ? 'CHEFE FINAL'
          : 'ENCONTRO FINAL • CLASSIFICADO'
      : selectedLevel.encounterKind === 'sub_boss'
        ? selectedSubReveal === 'hidden'
          ? 'SUBCHEFE DESCONHECIDO'
          : 'SUBCHEFE GUARDIÃO'
        : `FASE ${selectedLevel.phaseNumber ?? selectedLevel.id}`;
    const dockName = isFinalSelected
      ? finalRevealed
        ? selectedLevel.boss?.name ?? world.finalBossName
        : '???'
      : selectedLevel.encounterKind === 'sub_boss' && selectedSubReveal === 'hidden'
        ? 'Subchefe Desconhecido'
        : selectedLevel.name;
    const dockSub = isFinalSelected
      ? finalRevealed
        ? selectedLevel.boss?.subtitle ?? world.finalBossTitle
        : 'Identidade oculta até atravessar a última nuvem.'
      : selectedLevel.encounterKind === 'sub_boss' && selectedSubReveal === 'hidden'
        ? '??? • Derrote o subchefe anterior para revelar.'
        : selectedLevel.subtitle;

    // Single lightweight fixed atmospheric backdrop behind the scroll viewport:
    // ZERO tiled seams, ZERO 14x masked GPU layers -> locked 60 FPS scrolling on mobile!
    const mapBackdropSrc = world.mapBgImage || world.backdropImage;
    const totalPhasesMap = getWorldPhaseCount(world);
    const viewportShell = this.ensureHubShell();

    viewportShell.innerHTML = `
      <div class="map-shell map-shell-view" id="map-shell">
        <div
          class="map-fixed-bg"
          style="background-image:url('${mapBackdropSrc}')"
          aria-hidden="true"
        ></div>
        <div class="map-fixed-bg-tint" aria-hidden="true"></div>

        <div class="map-topbar">
          <span class="map-topbar-spacer" aria-hidden="true"></span>
          <div class="map-topbar-center">
            <div class="map-topbar-title">${this.escapeHtml(world.name)}</div>
            <div class="map-topbar-sub">
              ${stats.phasesCompleted}/${totalPhasesMap} Fases • ${stats.subBossesDefeated}/${world.blocks.filter((b) => Boolean(b.subBoss)).length} Subs • <span class="map-topbar-stars">★ ${stats.totalStars}</span>
            </div>
          </div>
          <button class="icon-btn" data-action="jump-summit" title="Ver o Cume" type="button">▲ Cume</button>
        </div>

        <div class="map-scroll-viewport" id="map-viewport">
          <div
            class="map-canvas saga-map-canvas"
            style="height:${mapH}px"
          >
            <div class="saga-frame-left"></div>
            <div class="saga-frame-right"></div>

            <svg class="map-paths-svg" viewBox="0 0 ${svgW} ${mapH}" preserveAspectRatio="none">
              ${pathElements}
            </svg>

            ${nodesHtml}
            ${veiledZoneHtml}
            ${cloudGatesHtml}

            <div class="map-base-caption">
              ${
                world.id === 'aethel'
                  ? 'ASCENSÃO DE AETHEL'
                  : world.id === 'mesopotamia'
                    ? 'ASCENSÃO DA BABILÔNIA'
                    : 'ASCENSÃO DO OLIMPO'
              } • FASE 1 AO CUME OCULTO
            </div>
          </div>
        </div>

        <!-- Bottom Selected Stage Action Dock -->
        <div class="map-dock">
          <div class="map-dock-info">
            <div class="map-dock-eyebrow">
              <span>${dockEyebrow}${
                selectedProg?.completed
                  ? ' • CONCLUÍDA'
                  : !selectedByPath && selectedPlayable && isDeveloperMode(this.save)
                    ? ' • MODO DEV'
                    : ''
              }</span>
              ${selectedProg?.completed ? renderStarsMarkup(selectedProg.stars, 'map-dock-stars') : ''}
            </div>
            <div class="map-dock-name">${this.escapeHtml(dockName)}</div>
            <div class="map-dock-sub">${this.escapeHtml(dockSub)}</div>
          </div>
          <button class="map-play-btn" data-action="play-selected" ${selectedPlayable ? '' : 'disabled'} type="button">
            ${selectedPlayable ? 'JOGAR' : '🔒'}
          </button>
        </div>

        <div id="modal-slot"></div>
      </div>
    `;

    // Initialize 3-layer Canvas cloud gate renderer (single RAF loop + IntersectionObserver)
    const cloudCanvases = Array.from(
      viewportShell.querySelectorAll<HTMLCanvasElement>('.map-cloud-canvas')
    );
    if (cloudCanvases.length > 0) {
      this.mapClouds = new MapCloudGateController(cloudCanvases, mapModel.cloudTransitionConfig);
    }

    // Scroll map cleanly to focus right on the selected / next most advanced playable stage
    const viewport = viewportShell.querySelector<HTMLElement>('#map-viewport');
    const selectedNode = allNodes.find((n) => n.stageId === this.selectedStageId);
    if (viewport && selectedNode) {
      const scrollToSelected = () => {
        const targetScroll = Math.max(0, selectedNode.y - viewport.clientHeight * 0.56);
        viewport.scrollTop = targetScroll;
      };
      scrollToSelected();
      requestAnimationFrame(scrollToSelected);
    }

    // Play full-screen 3-layer Cloud Portal transition when returning after defeating a Sub-Boss!
    if (this.pendingCloudTransitionStageId) {
      const targetStageId = this.pendingCloudTransitionStageId;
      this.pendingCloudTransitionStageId = null;
      const mapShell = viewportShell.querySelector<HTMLElement>('#map-shell');
      const targetNode = allNodes.find((n) => n.stageId === targetStageId);
      if (mapShell && viewport && targetNode) {
        // Start slightly below the parted cloud, then glide smoothly up through the dissipating mist!
        viewport.scrollTop = Math.min(mapH, targetNode.y + 180 - viewport.clientHeight * 0.56);
        this.stopCloudTransition = playCloudTransitionOverlay(
          mapShell,
          mapModel.cloudTransitionConfig,
          {
            subtitle: 'As nuvens se dissipam...',
            onMidpoint: () => {
              const dest = Math.max(0, targetNode.y - viewport.clientHeight * 0.56);
              viewport.scrollTo({ top: dest, behavior: 'smooth' });
            },
            onComplete: () => {
              this.stopCloudTransition = null;
            },
          }
        );
      }
    }

    viewportShell.querySelector('[data-action="jump-summit"]')?.addEventListener('click', () => {
      soundEngine.playUiClick();
      const vp = viewportShell.querySelector<HTMLElement>('#map-viewport');
      if (vp) vp.scrollTo({ top: 0, behavior: 'smooth' });
    });

    viewportShell.querySelectorAll<HTMLButtonElement>('[data-map-stage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const stageId = btn.dataset.mapStage;
        if (!stageId) return;
        const clickedNode = allNodes.find((n) => n.stageId === stageId);
        if (!clickedNode || !isMapNodeInteractive(this.save, world, clickedNode)) return;

        soundEngine.unlock();
        soundEngine.playUiClick();
        if (this.selectedStageId === stageId) {
          this.startLevel(world.id, stageId, 0);
        } else {
          this.selectedStageId = stageId;
          const currentScroll = viewport?.scrollTop ?? 0;
          this.renderLevelsMap();
          const newVp = this.root.querySelector<HTMLElement>('#map-viewport');
          if (newVp) newVp.scrollTop = currentScroll;
        }
      });
    });

    viewportShell.querySelector('[data-action="play-selected"]')?.addEventListener('click', () => {
      if (selectedPlayable) {
        this.startLevel(world.id, selectedLevel.stageId, 0);
      }
    });

    if (!this.save.seenDomainIntros[world.id] && world.introDialogues.length > 0) {
      this.openDialogueOverlay(world.id, world.introDialogues, 'Aceitar Desafio', () => {
        this.save = markDomainIntroSeen(this.save, world.id);
      });
    }
  }

  private buildMapSvgPaths(blockNodes: MapNodeDef[], svgW: number): string {
    const nodeById = new Map<string, MapNodeDef>();
    for (const n of blockNodes) nodeById.set(n.stageId, n);

    const underglows: string[] = [];
    const strokes: string[] = [];

    for (const from of blockNodes) {
      const fromDone = Boolean(getStageProgress(this.save, from.stageId)?.completed);
      const x1 = (from.x / 100) * svgW;
      const y1 = from.y;

      for (const toId of from.next) {
        const to = nodeById.get(toId);
        if (!to) continue;
        const toDone = Boolean(getStageProgress(this.save, toId)?.completed);
        const x2 = (to.x / 100) * svgW;
        const y2 = to.y;

        const isHorizontalBranch = Math.abs(y1 - y2) < 35;
        let d: string;
        if (isHorizontalBranch) {
          const dirX = x2 >= x1 ? 1 : -1;
          const sx = x1 + dirX * 28;
          const ex = x2 - dirX * 28;
          const midX = (sx + ex) / 2;
          d = `M ${sx.toFixed(1)} ${y1.toFixed(1)} Q ${midX.toFixed(1)} ${(y1 - 20).toFixed(1)}, ${ex.toFixed(1)} ${y2.toFixed(1)}`;
        } else {
          const startPad = from.branch === 'boss' ? 56 : from.branch === 'sub_boss' ? 42 : 28;
          const endPad = to.branch === 'boss' ? 66 : to.branch === 'sub_boss' ? 44 : 30;
          const sy = y1 - startPad;
          const ey = y2 + endPad;
          const midY = (sy + ey) / 2;
          d = `M ${x1.toFixed(1)} ${sy.toFixed(1)} C ${x1.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${ey.toFixed(1)}`;
        }

        const isSide = to.branch === 'side';
        const trailClass =
          fromDone && toDone
            ? 'saga-trail-conquered'
            : fromDone
              ? 'saga-trail-unlocked'
              : isSide
                ? 'saga-trail-side'
                : 'saga-trail-main';

        underglows.push(`<path d="${d}" class="saga-trail-shadow" />`);
        strokes.push(`<path d="${d}" class="${trailClass}" />`);
      }
    }

    return [...underglows, ...strokes].join('');
  }

  private renderShop(): void {
    const renderPaddleTile = (def: PaddleSkinDef): string => {
      const lvl = getPaddleLevel(this.save, def.id);
      const unlocked = isPaddleUnlocked(this.save, def.id);
      const equipped = this.save.selectedPaddle === def.id;
      const stats = getPaddleScaledStats(def.id, lvl);
      const isMax = stats.nextUpgradeCost === null;
      const canAfford =
        def.upgradeable &&
        unlocked &&
        stats.nextUpgradeCost !== null &&
        getEffectiveDrachmas(this.save) >= stats.nextUpgradeCost;
      const starLit = Math.max(0, Math.min(5, lvl));
      const starsHtml = def.upgradeable
        ? `<div class="ab-card-stars">${[1, 2, 3, 4, 5]
            .map((n) => `<span class="${n <= starLit ? 'lit' : ''}">★</span>`)
            .join('')}</div>`
        : '';

      const tagHtml = !def.upgradeable
        ? `<div class="ab-price-tag base-item">${equipped ? 'EQUIPADO' : 'INICIAL'}</div>`
        : !unlocked
          ? `<div class="ab-price-tag locked">🔒 Chefe</div>`
          : isMax
            ? `<div class="ab-price-tag maxed">★ MAX</div>`
            : `<div class="ab-price-tag ${canAfford ? 'affordable' : 'expensive'}">💰 ${stats.nextUpgradeCost!.toLocaleString('pt-BR')}</div>`;

      return `
        <button class="ab-shop-card ${unlocked ? '' : 'locked-tile'} ${equipped ? 'equipped-tile' : ''} ${def.upgradeable ? '' : 'base-tile'}" data-shop-detail="paddle:${def.id}">
          ${def.upgradeable && unlocked ? `<div class="ab-level-pill">N${lvl}</div>` : ''}
          <div class="ab-equip-medallion ${equipped ? 'is-equipped' : ''}" aria-hidden="true">${equipped ? '✓' : unlocked ? '' : '🔒'}</div>
          <div class="ab-card-title">${this.escapeHtml(def.shortName)}</div>
          <div class="ab-card-art paddle-art">
            <img src="${def.image}" alt="${this.escapeHtml(def.name)}" />
          </div>
          ${starsHtml}
          ${tagHtml}
        </button>
      `;
    };

    const renderOrbTile = (def: BallSkinDef): string => {
      const lvl = getOrbLevel(this.save, def.id);
      const unlocked = isOrbUnlocked(this.save, def.id);
      const equipped = this.save.selectedBall === def.id;
      const stats = getOrbScaledStats(def.id, lvl);
      const isMax = stats.nextUpgradeCost === null;
      const canAfford =
        def.upgradeable &&
        unlocked &&
        stats.nextUpgradeCost !== null &&
        getEffectiveDrachmas(this.save) >= stats.nextUpgradeCost;
      const starLit = Math.max(0, Math.min(5, lvl));
      const starsHtml = def.upgradeable
        ? `<div class="ab-card-stars">${[1, 2, 3, 4, 5]
            .map((n) => `<span class="${n <= starLit ? 'lit' : ''}">★</span>`)
            .join('')}</div>`
        : '';

      const tagHtml = !def.upgradeable
        ? `<div class="ab-price-tag base-item">${equipped ? 'EQUIPADO' : 'INICIAL'}</div>`
        : !unlocked
          ? `<div class="ab-price-tag locked">🔒 Chefe</div>`
          : isMax
            ? `<div class="ab-price-tag maxed">★ MAX</div>`
            : `<div class="ab-price-tag ${canAfford ? 'affordable' : 'expensive'}">💰 ${stats.nextUpgradeCost!.toLocaleString('pt-BR')}</div>`;

      return `
        <button class="ab-shop-card ${unlocked ? '' : 'locked-tile'} ${equipped ? 'equipped-tile' : ''} ${def.upgradeable ? '' : 'base-tile'}" data-shop-detail="orb:${def.id}">
          ${def.upgradeable && unlocked ? `<div class="ab-level-pill">N${lvl}</div>` : ''}
          <div class="ab-equip-medallion ${equipped ? 'is-equipped' : ''}" aria-hidden="true">${equipped ? '✓' : unlocked ? '' : '🔒'}</div>
          <div class="ab-card-title">${this.escapeHtml(def.shortName)}</div>
          <div class="ab-card-art orb-art">
            ${this.buildOrbPreviewSvg(def.id)}
          </div>
          ${starsHtml}
          ${tagHtml}
        </button>
      `;
    };

    const renderCasualTile = (def: DivinePowerDef): string => {
      const curLvl = getPowerLevel(this.save, def.id);
      const isMax = curLvl >= def.levels.length;
      const nextSpec = !isMax ? def.levels[curLvl] : null;
      const canAfford = nextSpec ? getEffectiveDrachmas(this.save) >= nextSpec.cost : false;
      const starsHtml = [1, 2, 3, 4, 5]
        .map((n) => `<span class="${n <= curLvl ? 'lit' : ''}">★</span>`)
        .join('');

      const priceTagHtml = isMax
        ? `<div class="ab-price-tag maxed">★ MAX</div>`
        : nextSpec
          ? `<div class="ab-price-tag ${canAfford ? 'affordable' : 'expensive'}">💰 ${nextSpec.cost.toLocaleString('pt-BR')}</div>`
          : '';

      return `
        <button class="ab-shop-card ab-upgrade-card ${def.isNegativeDrop ? 'is-negative-drop' : ''}" data-shop-detail="power:${def.id}">
          <div class="ab-level-pill upgrade-lvl ${def.isNegativeDrop ? 'neg-lvl' : ''}">N${curLvl}</div>
          <div class="ab-card-title">${this.escapeHtml(def.shortName)}</div>
          <div class="ab-card-art upgrade-art">
            <img src="${def.image}" alt="${this.escapeHtml(def.name)}" />
          </div>
          <div class="ab-card-stars">${starsHtml}</div>
          ${priceTagHtml}
        </button>
      `;
    };

    const casual = DIVINE_POWERS.filter((p) => Boolean(p.dropType));
    const detailModalHtml = this.buildShopDetailModalHtml();
    const viewport = this.ensureHubShell();

    viewport.innerHTML = `
      <div class="ab-shop-shell ab-shop-view" style="--shop-bg: url('./assets/shop/shop-slate-bg.jpg')">
        <div class="ab-shop-scroll">
          <!-- Shelf 1: Paddles -->
          <section class="ab-shelf ab-shelf-loadout">
            <div class="ab-shelf-header">
              <div class="ab-shelf-tab"><span>Paddles</span></div>
              <div class="ab-shelf-rule" aria-hidden="true"></div>
            </div>
            <div class="ab-shelf-row">
              ${PADDLE_SKINS.map(renderPaddleTile).join('')}
            </div>
          </section>

          <!-- Shelf 2: Balls -->
          <section class="ab-shelf ab-shelf-loadout">
            <div class="ab-shelf-header">
              <div class="ab-shelf-tab"><span>Balls</span></div>
              <div class="ab-shelf-rule" aria-hidden="true"></div>
            </div>
            <div class="ab-shelf-row">
              ${BALL_SKINS.map(renderOrbTile).join('')}
            </div>
          </section>

          <!-- Shelf 3: Upgrades (visually separated passive support section) -->
          <section class="ab-shelf ab-shelf-upgrades">
            <div class="ab-shelf-header ab-shelf-header-upgrades">
              <div class="ab-shelf-tab ab-shelf-tab-upgrades"><span>Upgrades</span></div>
              <div class="ab-shelf-rule ab-shelf-rule-upgrades" aria-hidden="true"></div>
            </div>
            <div class="ab-shelf-row ab-shelf-row-upgrades">
              ${casual.map(renderCasualTile).join('')}
            </div>
          </section>
        </div>

        ${detailModalHtml}
      </div>
    `;

    viewport.querySelectorAll<HTMLButtonElement>('[data-shop-detail]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundEngine.unlock();
        soundEngine.playUiClick();
        this.selectedShopDetailId = btn.dataset.shopDetail ?? null;
        this.renderShop();
      });
    });

    viewport.querySelector('[data-detail-close]')?.addEventListener('click', () => {
      soundEngine.playUiClick();
      this.selectedShopDetailId = null;
      this.renderShop();
    });

    viewport.querySelector('[data-detail-backdrop]')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        soundEngine.playUiClick();
        this.selectedShopDetailId = null;
        this.renderShop();
      }
    });

    viewport.querySelector<HTMLButtonElement>('[data-equip-paddle]')?.addEventListener('click', (e) => {
      const id = (e.currentTarget as HTMLButtonElement).dataset.equipPaddle as PaddleSkinId;
      if (isPaddleUnlocked(this.save, id)) {
        this.save = updateLoadout(this.save, { selectedPaddle: id });
        soundEngine.playPowerUp(false);
        this.renderShop();
      }
    });

    viewport.querySelector<HTMLButtonElement>('[data-upgrade-paddle]')?.addEventListener('click', (e) => {
      const btn = e.currentTarget as HTMLButtonElement;
      const id = btn.dataset.upgradePaddle as PaddleSkinId;
      const cost = Number(btn.dataset.buyCost);
      if (getEffectiveDrachmas(this.save) >= cost) {
        this.save = upgradePaddleLevel(this.save, id, cost);
        soundEngine.playPowerUp(false);
        this.renderShop();
      }
    });

    viewport.querySelector<HTMLButtonElement>('[data-equip-orb]')?.addEventListener('click', (e) => {
      const id = (e.currentTarget as HTMLButtonElement).dataset.equipOrb as BallSkinId;
      if (isOrbUnlocked(this.save, id)) {
        this.save = updateLoadout(this.save, { selectedBall: id });
        soundEngine.playPowerUp(false);
        this.renderShop();
      }
    });

    viewport.querySelector<HTMLButtonElement>('[data-upgrade-orb]')?.addEventListener('click', (e) => {
      const btn = e.currentTarget as HTMLButtonElement;
      const id = btn.dataset.upgradeOrb as BallSkinId;
      const cost = Number(btn.dataset.buyCost);
      if (getEffectiveDrachmas(this.save) >= cost) {
        this.save = upgradeOrbLevel(this.save, id, cost);
        soundEngine.playPowerUp(false);
        this.renderShop();
      }
    });

    viewport.querySelector<HTMLButtonElement>('[data-buy-power]')?.addEventListener('click', (e) => {
      const btn = e.currentTarget as HTMLButtonElement;
      const powerId = btn.dataset.buyPower as PowerId;
      const cost = Number(btn.dataset.buyCost);
      if (getEffectiveDrachmas(this.save) >= cost) {
        this.save = buyPowerUpgrade(this.save, powerId, cost);
        soundEngine.unlock();
        soundEngine.playPowerUp(false);
        this.renderShop();
      }
    });
  }

  private buildShopDetailModalHtml(): string {
    if (!this.selectedShopDetailId) return '';

    if (this.selectedShopDetailId.startsWith('paddle:')) {
      const id = this.selectedShopDetailId.slice(7) as PaddleSkinId;
      const def = getPaddleSkin(id);
      const lvl = getPaddleLevel(this.save, id);
      const unlocked = isPaddleUnlocked(this.save, id);
      const equipped = this.save.selectedPaddle === id;
      const cur = getPaddleScaledStats(id, lvl);
      const nxt = lvl < MAX_LOADOUT_LEVEL ? getPaddleScaledStats(id, lvl + 1) : null;
      const canAfford =
        unlocked && cur.nextUpgradeCost !== null && getEffectiveDrachmas(this.save) >= cur.nextUpgradeCost;

      const isMardukPaddle = id === 'marduk';
      const isSolisPaddle = id === 'solis';
      const curMardukP = isMardukPaddle ? getMardukPaddleParams(lvl) : null;
      const nxtMardukP = isMardukPaddle && def.upgradeable && nxt ? getMardukPaddleParams(lvl + 1) : null;
      const curSolisP = isSolisPaddle ? getSolisPaddleParams(lvl) : null;
      const nxtSolisP = isSolisPaddle && def.upgradeable && nxt ? getSolisPaddleParams(lvl + 1) : null;
      const curSummary = !def.upgradeable
        ? `Equipamento inicial sempre pronto para jogar.`
        : isSolisPaddle && curSolisP
          ? `Carrega em ${cur.chargeRequired} batidas • Puxa os blocos em ${Math.round(curSolisP.convergencePull * 100)}%`
          : isMardukPaddle && curMardukP
            ? `Carrega em ${cur.chargeRequired} batidas • Aproxima os blocos em ${Math.round(curMardukP.convergencePull * 100)}%`
            : `Carrega em ${cur.chargeRequired} batidas • Atinge até ${cur.targets} blocos${cur.damage > 1 ? ' (golpe duplo)' : ''}`;
      const nxtSummary =
        def.upgradeable && nxt
          ? isSolisPaddle && nxtSolisP
            ? `Carrega em ${nxt.chargeRequired} batidas • Puxa os blocos em ${Math.round(nxtSolisP.convergencePull * 100)}%`
            : isMardukPaddle && nxtMardukP
              ? `Carrega em ${nxt.chargeRequired} batidas • Aproxima os blocos em ${Math.round(nxtMardukP.convergencePull * 100)}%`
              : `Carrega em ${nxt.chargeRequired} batidas • Atinge até ${nxt.targets} blocos${nxt.damage > 1 ? ' (golpe duplo)' : ''}`
          : null;
      const unlockWorld = def.unlockBossStageId?.startsWith('aet_')
        ? getWorld('aethel')
        : def.unlockBossStageId?.startsWith('mes_')
          ? getWorld('mesopotamia')
          : getWorld('greece');

      return `
        <div class="ab-detail-backdrop" data-detail-backdrop>
          <div class="ab-detail-panel">
            <div class="ab-detail-banner">${def.upgradeable ? `Paddle • Nv.${lvl}/${MAX_LOADOUT_LEVEL}` : 'Paddle • Inicial'}</div>
            <div class="ab-detail-body">
              <div class="ab-detail-card-preview">
                <div class="ab-card-title">${this.escapeHtml(def.shortName)}</div>
                <div class="ab-card-art paddle-art"><img src="${def.image}" alt="${this.escapeHtml(def.name)}" /></div>
                <div class="ab-detail-lvl-tag">${equipped ? '✓ EQUIPADO' : def.upgradeable ? `NÍVEL ${lvl}` : 'INICIAL'}</div>
              </div>
              <div class="ab-detail-text">
                <h4>${this.escapeHtml(def.name)}</h4>
                <p class="ab-detail-sub">${this.escapeHtml(def.powerName)}</p>
                <p class="ab-detail-desc">${this.escapeHtml(def.description)}</p>
                <div class="ab-detail-stat cur"><strong>Atual:</strong> ${curSummary}</div>
                ${nxtSummary ? `<div class="ab-detail-stat nxt"><strong>Próximo nível (Nv.${lvl + 1}):</strong> ${nxtSummary}</div>` : ''}
                ${!unlocked && def.unlockBossStageId ? `<div class="ab-detail-lock-note">🔒 Derrote ${this.escapeHtml(getMaskedLoadoutUnlockLabel(this.save, unlockWorld, def.unlockBossStageId))} para liberar.</div>` : ''}
              </div>
            </div>
            <div class="ab-detail-actions">
              ${
                unlocked
                  ? `<button class="ab-equip-btn ${equipped ? 'is-equipped' : ''}" data-equip-paddle="${id}" ${equipped ? 'disabled' : ''}>${equipped ? '✓ EQUIPADO' : 'EQUIPAR'}</button>`
                  : ''
              }
              ${
                def.upgradeable
                  ? `<div style="flex:1">${
                      cur.nextUpgradeCost !== null && unlocked
                        ? `<button class="ab-detail-buy ${canAfford ? 'can-buy' : 'no-funds'}" data-upgrade-paddle="${id}" data-buy-cost="${cur.nextUpgradeCost}" ${canAfford ? '' : 'disabled'}>EVOLUIR • 💰 ${cur.nextUpgradeCost.toLocaleString('pt-BR')}</button>`
                        : unlocked
                          ? `<button class="ab-detail-buy maxed" disabled>★ NÍVEL MÁXIMO</button>`
                          : ''
                    }</div>`
                  : '<div style="flex:1"></div>'
              }
              <button class="ab-close-x" data-detail-close aria-label="Fechar">✕</button>
            </div>
          </div>
        </div>
      `;
    }

    if (this.selectedShopDetailId.startsWith('orb:')) {
      const id = this.selectedShopDetailId.slice(4) as BallSkinId;
      const def = getBallSkin(id);
      const lvl = getOrbLevel(this.save, id);
      const unlocked = isOrbUnlocked(this.save, id);
      const equipped = this.save.selectedBall === id;
      const cur = getOrbScaledStats(id, lvl);
      const nxt = def.upgradeable && lvl < MAX_LOADOUT_LEVEL ? getOrbScaledStats(id, lvl + 1) : null;
      const canAfford =
        def.upgradeable &&
        unlocked &&
        cur.nextUpgradeCost !== null &&
        getEffectiveDrachmas(this.save) >= cur.nextUpgradeCost;

      const isMardukOrb = id === 'marduk';
      const isAethelOrb = id === 'aethel';
      const curMardukO = isMardukOrb ? getMardukOrbParams(lvl) : null;
      const nxtMardukO = isMardukOrb && nxt ? getMardukOrbParams(lvl + 1) : null;
      const curAethelO = isAethelOrb ? getAethelOrbParams(lvl) : null;
      const nxtAethelO = isAethelOrb && nxt ? getAethelOrbParams(lvl + 1) : null;
      const curSummary = !def.upgradeable
        ? `${Math.round(cur.critChance * 100)}% de chance de bater com força dobrada.`
        : isAethelOrb && curAethelO
          ? `${Math.round(curAethelO.orbitEchoChance * 100)}% de chance de golpe extra (+${curAethelO.orbitEchoBonusDamage}) em blocos duros (espera ${(curAethelO.cooldownMs / 1000).toFixed(1).replace('.', ',')}s)`
          : isMardukOrb && curMardukO
            ? `${Math.round(curMardukO.saveBounceChance * 100)}% de chance de voltar e salvar sua vida • ${Math.round(cur.critChance * 100)}% de batida forte`
            : `${Math.round(cur.abilityChance * 100)}% de chance ao bater na barra • Solta ${cur.bolts} ${cur.bolts === 1 ? 'raio' : 'raios'} (espera ${cur.cooldown.toFixed(1).replace('.', ',')}s)`;
      const nxtSummary =
        def.upgradeable && nxt
          ? isAethelOrb && nxtAethelO
            ? `${Math.round(nxtAethelO.orbitEchoChance * 100)}% de chance de golpe extra (+${nxtAethelO.orbitEchoBonusDamage}) em blocos duros (espera ${(nxtAethelO.cooldownMs / 1000).toFixed(1).replace('.', ',')}s)`
            : isMardukOrb && nxtMardukO
              ? `${Math.round(nxtMardukO.saveBounceChance * 100)}% de chance de voltar e salvar sua vida • ${Math.round(nxt.critChance * 100)}% de batida forte`
              : `${Math.round(nxt.abilityChance * 100)}% de chance ao bater na barra • Solta ${nxt.bolts} ${nxt.bolts === 1 ? 'raio' : 'raios'} (espera ${nxt.cooldown.toFixed(1).replace('.', ',')}s)`
          : null;
      const orbUnlockWorld = def.unlockBossStageId?.startsWith('aet_')
        ? getWorld('aethel')
        : def.unlockBossStageId?.startsWith('mes_')
          ? getWorld('mesopotamia')
          : getWorld('greece');

      return `
        <div class="ab-detail-backdrop" data-detail-backdrop>
          <div class="ab-detail-panel">
            <div class="ab-detail-banner">${def.upgradeable ? `Ball • Nv.${lvl}/${MAX_LOADOUT_LEVEL}` : 'Ball • Inicial'}</div>
            <div class="ab-detail-body">
              <div class="ab-detail-card-preview">
                <div class="ab-card-title">${this.escapeHtml(def.shortName)}</div>
                <div class="ab-card-art orb-art">${this.buildOrbPreviewSvg(id)}</div>
                <div class="ab-detail-lvl-tag">${equipped ? '✓ EQUIPADO' : def.upgradeable ? `NÍVEL ${lvl}` : 'INICIAL'}</div>
              </div>
              <div class="ab-detail-text">
                <h4>${this.escapeHtml(def.name)}</h4>
                <p class="ab-detail-sub">${this.escapeHtml(def.abilityName)}</p>
                <p class="ab-detail-desc">${this.escapeHtml(def.description)}</p>
                <div class="ab-detail-stat cur"><strong>Atual:</strong> ${curSummary}</div>
                ${nxtSummary ? `<div class="ab-detail-stat nxt"><strong>Próximo nível (Nv.${lvl + 1}):</strong> ${nxtSummary}</div>` : ''}
                ${!unlocked && def.unlockBossStageId ? `<div class="ab-detail-lock-note">🔒 Derrote ${this.escapeHtml(getMaskedLoadoutUnlockLabel(this.save, orbUnlockWorld, def.unlockBossStageId))} para liberar.</div>` : ''}
              </div>
            </div>
            <div class="ab-detail-actions">
              ${
                unlocked
                  ? `<button class="ab-equip-btn ${equipped ? 'is-equipped' : ''}" data-equip-orb="${id}" ${equipped ? 'disabled' : ''}>${equipped ? '✓ EQUIPADO' : 'EQUIPAR'}</button>`
                  : ''
              }
              ${
                def.upgradeable
                  ? `<div style="flex:1">${
                      cur.nextUpgradeCost !== null && unlocked
                        ? `<button class="ab-detail-buy ${canAfford ? 'can-buy' : 'no-funds'}" data-upgrade-orb="${id}" data-buy-cost="${cur.nextUpgradeCost}" ${canAfford ? '' : 'disabled'}>EVOLUIR • 💰 ${cur.nextUpgradeCost.toLocaleString('pt-BR')}</button>`
                        : unlocked
                          ? `<button class="ab-detail-buy maxed" disabled>★ NÍVEL MÁXIMO</button>`
                          : ''
                    }</div>`
                  : '<div style="flex:1"></div>'
              }
              <button class="ab-close-x" data-detail-close aria-label="Fechar">✕</button>
            </div>
          </div>
        </div>
      `;
    }

    const powerId = this.selectedShopDetailId.replace(/^power:/, '') as PowerId;
    const def = getPowerDef(powerId);
    const curLvl = getPowerLevel(this.save, def.id);
    const isMax = curLvl >= def.levels.length;
    const curSpec = curLvl > 0 ? def.levels[curLvl - 1] : null;
    const nextSpec = !isMax ? def.levels[curLvl] : null;
    const canAfford = nextSpec ? this.save.drachmas >= nextSpec.cost : false;

    const starsHtml = [1, 2, 3, 4, 5]
      .map((n) => `<span class="${n <= curLvl ? 'lit' : ''}">★</span>`)
      .join('');

    const actionBtn = isMax
      ? `<button class="ab-detail-buy maxed" disabled>★ NÍVEL MÁXIMO</button>`
      : nextSpec
        ? `<button class="ab-detail-buy ${canAfford ? 'can-buy' : 'no-funds'}" data-buy-power="${def.id}" data-buy-cost="${nextSpec.cost}" ${canAfford ? '' : 'disabled'}>${curLvl === 0 ? 'MELHORAR' : `EVOLUIR P/ NV.${curLvl + 1}`} • 💰 ${nextSpec.cost.toLocaleString('pt-BR')}</button>`
        : '';

    return `
      <div class="ab-detail-backdrop" data-detail-backdrop>
        <div class="ab-detail-panel">
          <div class="ab-detail-banner">Upgrade • Nv.${curLvl}/5</div>
          <div class="ab-detail-body">
            <div class="ab-detail-card-preview">
              <div class="ab-card-title">${this.escapeHtml(def.shortName)}</div>
              <div class="ab-card-art upgrade-art">
                <img src="${def.image}" alt="${this.escapeHtml(def.name)}" />
              </div>
              <div class="ab-card-stars">${starsHtml}</div>
            </div>
            <div class="ab-detail-text">
              <h4>${this.escapeHtml(def.name)}</h4>
              <p class="ab-detail-sub">${this.escapeHtml(def.subtitle)}</p>
              <p class="ab-detail-desc">${this.escapeHtml(def.description)}</p>
              <div class="ab-detail-stat cur"><strong>Atual:</strong> ${curSpec ? this.escapeHtml(curSpec.summary) : 'Efeito padrão da fase (sem melhoria ainda).'}</div>
              ${nextSpec ? `<div class="ab-detail-stat nxt"><strong>Próximo nível (Nv.${curLvl + 1}):</strong> ${this.escapeHtml(nextSpec.summary)}</div>` : ''}
            </div>
          </div>
          <div class="ab-detail-actions">
            <div style="flex:1">${actionBtn}</div>
            <button class="ab-close-x" data-detail-close aria-label="Fechar">✕</button>
          </div>
        </div>
      </div>
    `;
  }

  private renderRanking(): void {
    const medals = ['🥇', '🥈', '🥉'];
    const viewport = this.ensureHubShell();
    viewport.innerHTML = `
      <div class="screen">
        <div class="screen-header is-centered">
          <h2 class="screen-title">Hall dos Heróis</h2>
        </div>

        <div class="ranking-list">
          ${this.save.highScores
            .map(
              (entry, idx) => `
              <div class="ranking-row ${idx === 0 ? 'top-1' : ''}">
                <div class="rank-pos">${medals[idx] ?? `#${idx + 1}`}</div>
                <div class="rank-info">
                  <div class="rank-name">${this.escapeHtml(entry.name)}</div>
                  <div class="rank-sub">${this.escapeHtml(entry.worldName)} • Fase ${entry.levelReached} • ${this.escapeHtml(entry.date)}</div>
                </div>
                <div class="rank-score">${entry.score.toLocaleString('pt-BR')}</div>
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  private renderSettings(): void {
    const s = this.save.settings;
    const viewport = this.ensureHubShell();
    viewport.innerHTML = `
      <div class="screen">
        <div class="screen-header is-centered">
          <h2 class="screen-title">Opções</h2>
        </div>

        <div class="settings-group">
          <div class="setting-row">
            <div>
              <div class="setting-label">Efeitos Sonoros</div>
              <div class="setting-desc">Raios, trovões, lira e colisões</div>
            </div>
            <button class="toggle-btn ${s.soundEnabled ? 'active' : ''}" data-toggle="sound" type="button">
              ${s.soundEnabled ? 'LIGADO' : 'MUDO'}
            </button>
          </div>

          <div class="setting-row">
            <div>
              <div class="setting-label">Harpa do Olimpo</div>
              <div class="setting-desc">Trilha ambiente sintetizada</div>
            </div>
            <button class="toggle-btn ${s.musicEnabled ? 'active' : ''}" data-toggle="music" type="button">
              ${s.musicEnabled ? 'LIGADO' : 'DESLIG.'}
            </button>
          </div>

          <div class="setting-row">
            <div>
              <div class="setting-label">Vibração Tátil</div>
              <div class="setting-desc">Resposta háptica no Android</div>
            </div>
            <button class="toggle-btn ${s.hapticsEnabled ? 'active' : ''}" data-toggle="haptics" type="button">
              ${s.hapticsEnabled ? 'LIGADO' : 'DESLIG.'}
            </button>
          </div>

          <div class="setting-row">
            <div>
              <div class="setting-label">Controle por Toque</div>
              <div class="setting-desc">${
                s.controlMode === 'direct'
                  ? 'Direto: barra segue seu dedo'
                  : 'Relativo: deslize como trackpad'
              }</div>
            </div>
            <button class="toggle-btn active" data-toggle="control" type="button">
              ${s.controlMode === 'direct' ? 'DIRETO' : 'RELATIVO'}
            </button>
          </div>

          <div class="setting-row">
            <div>
              <div class="setting-label">Modo Desenvolvedor</div>
              <div class="setting-desc">${
                isDeveloperMode(this.save)
                  ? 'Ativo: todos os panteões, fases, chefes, itens e dracmas ∞ (telemetria isolada)'
                  : 'Desativado: campanha normal e telemetria de produção'
              }</div>
            </div>
            <button class="toggle-btn ${isDeveloperMode(this.save) ? 'active' : ''}" data-toggle="developer-mode" type="button">
              ${isDeveloperMode(this.save) ? 'ATIVO' : 'DESLIG.'}
            </button>
          </div>

          <div style="margin-top: 14px">
            <button class="btn btn-danger" data-action="reset" type="button">
              Resetar Progresso e Recordes
            </button>
          </div>
        </div>
      </div>
    `;

    viewport.querySelector('[data-toggle="sound"]')?.addEventListener('click', () => {
      this.save = updateSettings(this.save, { soundEnabled: !this.save.settings.soundEnabled });
      this.applySettings();
      soundEngine.playUiClick();
      this.renderSettings();
    });

    viewport.querySelector('[data-toggle="music"]')?.addEventListener('click', () => {
      this.save = updateSettings(this.save, { musicEnabled: !this.save.settings.musicEnabled });
      this.applySettings();
      soundEngine.playUiClick();
      this.renderSettings();
    });

    viewport.querySelector('[data-toggle="haptics"]')?.addEventListener('click', () => {
      this.save = updateSettings(this.save, { hapticsEnabled: !this.save.settings.hapticsEnabled });
      this.applySettings();
      soundEngine.playUiClick();
      this.renderSettings();
    });

    viewport.querySelector('[data-toggle="control"]')?.addEventListener('click', () => {
      const nextMode = this.save.settings.controlMode === 'direct' ? 'relative' : 'direct';
      this.save = updateSettings(this.save, { controlMode: nextMode });
      this.applySettings();
      soundEngine.playUiClick();
      this.renderSettings();
    });

    viewport.querySelector('[data-toggle="developer-mode"]')?.addEventListener('click', () => {
      const nextDev = !isDeveloperMode(this.save);
      this.save = updateSettings(this.save, {
        developerMode: nextDev,
        unlockAllLevels: nextDev,
      });
      this.applySettings();
      this.syncPersistentShellBars();
      soundEngine.playUiClick();
      this.renderSettings();
    });

    viewport.querySelector('[data-action="reset"]')?.addEventListener('click', () => {
      if (window.confirm('Deseja apagar todo o progresso no mapa e os recordes locais?')) {
        this.save = resetProgress(this.save);
        this.carouselIndex = getMostAdvancedUnlockedPantheonIndex(this.save, WORLDS);
        const resetWorld = WORLDS[this.carouselIndex] ?? WORLDS[0];
        this.activeWorldId = resetWorld.id;
        this.selectedStageId = getMostAdvancedPlayableStageId(this.save, resetWorld);
        soundEngine.playUiClick();
        this.syncPersistentShellBars();
        this.renderSettings();
      }
    });
  }

  private renderPlayScreen(): void {
    this.lastRenderedBossBarKey = '';
    this.lastHudLevelText = '';
    this.lastHudPouch = -1;
    this.lastHudLives = -1;
    this.lastHudEffectsKey = '';
    this.lastShowPreLaunchArrows = null;
    this.hudDom = null;
    this.root.innerHTML = `
      <div class="phone-shell">
        <div class="play-screen">
          <div class="hud-top">
            <div class="hud-col" style="flex:1">
              <span class="hud-label" id="hud-level">OLIMPO • FASE 1</span>
              <div class="hud-score-row">
                <span class="hud-value" id="hud-pouch">💰 0</span>
              </div>
            </div>
            <div class="hud-badges" id="hud-badges"></div>
            <div class="hud-col" style="align-items:flex-end">
              <span class="hud-label">VIDAS</span>
              <span class="hud-lives" id="hud-lives">♥♥♥</span>
            </div>
            <button class="icon-btn" id="btn-pause" aria-label="Pausar">❚❚</button>
          </div>

          <div class="boss-bar-wrap" id="boss-bar" style="display:none">
            <div class="boss-bar-crest">
              <span class="boss-bar-name" id="boss-name"></span>
            </div>
            <div class="boss-bar-frame">
              <div class="boss-bar-track">
                <div class="boss-bar-squares" id="boss-hp-squares" aria-label="Vida restante do chefe"></div>
              </div>
            </div>
          </div>

          <div class="canvas-stage">
            <canvas id="game-canvas"></canvas>
            <div class="effects-strip" id="effects-strip"></div>

            <!-- Pre-launch Paddle Selector Arrows (aligned on the paddle line, hidden once phase starts) -->
            <button
              class="paddle-nav-arrow left"
              id="paddle-prev-btn"
              aria-label="Paddle anterior"
              title="Trocar Paddle"
            >‹</button>
            <button
              class="paddle-nav-arrow right"
              id="paddle-next-btn"
              aria-label="Próximo paddle"
              title="Trocar Paddle"
            >›</button>

            <!-- Pre-launch All-Orbs Visual Picker (opens when tapping the resting orb) -->
            <div id="ball-picker-slot"></div>
          </div>

          <div id="modal-slot"></div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-pause')?.addEventListener('click', () => {
      soundEngine.playUiClick();
      this.engine?.togglePause();
    });

    const prevPaddleBtn = this.root.querySelector('#paddle-prev-btn');
    const nextPaddleBtn = this.root.querySelector('#paddle-next-btn');
    prevPaddleBtn?.addEventListener('pointerdown', (e) => e.stopPropagation());
    nextPaddleBtn?.addEventListener('pointerdown', (e) => e.stopPropagation());
    prevPaddleBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.ballPickerOpen) {
        this.ballPickerOpen = false;
        this.engine?.setBallPickerOpen(false);
        this.renderBallPickerOverlay();
      }
      this.engine?.cyclePaddle(-1);
    });
    nextPaddleBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.ballPickerOpen) {
        this.ballPickerOpen = false;
        this.engine?.setBallPickerOpen(false);
        this.renderBallPickerOverlay();
      }
      this.engine?.cyclePaddle(1);
    });
  }

  private updateHudDom(hud: HudSnapshot): void {
    if (!this.hudDom || !this.hudDom.levelEl?.isConnected) {
      this.hudDom = {
        levelEl: this.root.querySelector<HTMLElement>('#hud-level'),
        pouchEl: this.root.querySelector<HTMLElement>('#hud-pouch'),
        livesEl: this.root.querySelector<HTMLElement>('#hud-lives'),
        bossBar: this.root.querySelector<HTMLElement>('#boss-bar'),
        bossName: this.root.querySelector<HTMLElement>('#boss-name'),
        bossHpSquares: this.root.querySelector<HTMLElement>('#boss-hp-squares'),
        effectsStrip: this.root.querySelector<HTMLElement>('#effects-strip'),
        prevPaddleBtn: this.root.querySelector<HTMLButtonElement>('#paddle-prev-btn'),
        nextPaddleBtn: this.root.querySelector<HTMLButtonElement>('#paddle-next-btn'),
        modalSlot: this.root.querySelector<HTMLElement>('#modal-slot'),
      };
    }

    const {
      levelEl,
      pouchEl,
      livesEl,
      bossBar,
      bossName,
      bossHpSquares,
      effectsStrip,
      prevPaddleBtn,
      nextPaddleBtn,
      modalSlot,
    } = this.hudDom;

    if (levelEl) {
      const abyssTag = hud.abyssGoldenFeverSec && hud.abyssGoldenFeverSec > 0
        ? `🔥${Math.ceil(hud.abyssGoldenFeverSec)}s`
        : hud.abyssDualBossActive
          ? '⚔⚔'
          : hud.abyssBossActive
            ? '⚔'
            : hud.abyssCleanRush
              ? '⚡'
              : hud.abyssPaused
                ? '⏸'
                : '⬇';
      const levelText = hud.abyssActive
        ? `ABISMO • ${abyssTag} ${hud.abyssDepthMeters ?? 0}m • ${(hud.abyssGoldMultiplier ?? 1).toFixed(2)}x`
        : hud.encounterKind === 'final_boss'
          ? `${hud.worldName.toUpperCase()} • ${hud.levelName.toUpperCase()}`
          : `${hud.worldName.toUpperCase()} • ${hud.levelName.toUpperCase()}`;
      if (levelText !== this.lastHudLevelText) {
        this.lastHudLevelText = levelText;
        levelEl.textContent = levelText;
      }
    }
    if (pouchEl && hud.runLoot !== this.lastHudPouch) {
      this.lastHudPouch = hud.runLoot;
      pouchEl.textContent = `💰 ${hud.runLoot.toLocaleString('pt-BR')}`;
    }
    if (livesEl && hud.lives !== this.lastHudLives) {
      this.lastHudLives = hud.lives;
      livesEl.textContent = '♥'.repeat(Math.max(0, hud.lives));
    }

    // Pre-launch Paddle Selector Arrows: visible ONLY before launch AND when 2+ paddles are unlocked!
    const unlockedPaddleCount = PADDLE_SKINS.filter((p) => isPaddleUnlocked(this.save, p.id)).length;
    const showPreLaunchArrows =
      hud.preLaunch && hud.status === 'playing' && unlockedPaddleCount > 1;
    if (showPreLaunchArrows !== this.lastShowPreLaunchArrows) {
      this.lastShowPreLaunchArrows = showPreLaunchArrows;
      const disp = showPreLaunchArrows ? 'flex' : 'none';
      if (prevPaddleBtn) prevPaddleBtn.style.display = disp;
      if (nextPaddleBtn) nextPaddleBtn.style.display = disp;
    }

    if ((!hud.preLaunch || hud.status !== 'playing') && this.ballPickerOpen) {
      this.ballPickerOpen = false;
      this.engine?.setBallPickerOpen(false);
      this.renderBallPickerOverlay();
    }

    if (bossBar && bossName && bossHpSquares) {
      if (hud.bossName && hud.bossMaxHp > 0) {
        if (bossBar.style.display !== 'flex') bossBar.style.display = 'flex';
        const barKey = `${hud.bossName}|${hud.bossHp}|${hud.bossMaxHp}`;
        if (this.lastRenderedBossBarKey !== barKey) {
          this.lastRenderedBossBarKey = barKey;
          const model = computeBossHpSquareModel(hud.bossHp, hud.bossMaxHp);
          bossName.textContent = hud.bossName.toUpperCase();
          bossHpSquares.style.setProperty('--boss-max-hp', String(model.maxHits));
          bossHpSquares.classList.toggle('compact', model.compact);
          bossHpSquares.dataset.remainingHits = String(model.remainingHits);
          bossHpSquares.dataset.maxHits = String(model.maxHits);
          bossHpSquares.innerHTML = buildBossHpSquaresMarkup(hud.bossHp, hud.bossMaxHp);
        }
      } else if (this.lastRenderedBossBarKey !== '' || bossBar.style.display !== 'none') {
        bossBar.style.display = 'none';
        this.lastRenderedBossBarKey = '';
      }
    }

    if (effectsStrip) {
      const effectsKey = hud.activeEffects
        .map((eff) => `${eff.type}:${Math.ceil(eff.remaining)}`)
        .join('|');
      if (effectsKey !== this.lastHudEffectsKey) {
        this.lastHudEffectsKey = effectsKey;
        effectsStrip.innerHTML = hud.activeEffects
          .map((eff) => {
            const meta = POWERUP_META[eff.type];
            return `<span class="effect-pill" style="color:${meta.color}">${meta.short} ${Math.ceil(eff.remaining)}s</span>`;
          })
          .join('');
      }
    }

    if (!modalSlot || this.dialogueOpen) return;

    if (hud.status === 'playing') {
      if (modalSlot.childElementCount > 0) {
        modalSlot.innerHTML = '';
      }
    } else if (hud.status === 'paused' && !modalSlot.querySelector('[data-modal="paused"]')) {
      this.renderModalOverlay(hud);
    }
  }

  private buildOrbPreviewSvg(ballId: BallSkinId): string {
    // Unified 3D metallic sphere + cohesive studio specular/halo across Aço, Trovão, and Marduk (zero dashed rings!)
    if (ballId === 'storm') {
      return `
        <svg viewBox="0 0 56 56" class="orb-preview-svg" aria-hidden="true">
          <defs>
            <radialGradient id="orb-halo-storm" cx="50%" cy="50%" r="50%">
              <stop offset="48%" stop-color="rgba(0, 212, 255, 0.42)" />
              <stop offset="78%" stop-color="rgba(29, 108, 224, 0.16)" />
              <stop offset="100%" stop-color="rgba(11, 19, 43, 0)" />
            </radialGradient>
            <radialGradient id="orb-core-storm" cx="34%" cy="28%" r="68%">
              <stop offset="0%" stop-color="#ffffff" />
              <stop offset="28%" stop-color="#b6f6ff" />
              <stop offset="62%" stop-color="#2286e8" />
              <stop offset="88%" stop-color="#0f3478" />
              <stop offset="100%" stop-color="#071535" />
            </radialGradient>
            <linearGradient id="orb-rim-storm" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#e8fcff" />
              <stop offset="50%" stop-color="#38bdf8" />
              <stop offset="100%" stop-color="#1e40af" />
            </linearGradient>
          </defs>
          <circle cx="28" cy="28" r="25" fill="url(#orb-halo-storm)" />
          <circle cx="28" cy="28" r="17" fill="url(#orb-core-storm)" stroke="url(#orb-rim-storm)" stroke-width="1.6" />
          <ellipse cx="22.5" cy="20.5" rx="5.2" ry="3.2" transform="rotate(-26 22.5 20.5)" fill="rgba(255,255,255,0.58)" />
          <path d="M29.5 18.5 L25 27.5 L30.2 27.5 L26 37" fill="none" stroke="rgba(230,252,255,0.9)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M16.5 34.5 A14 14 0 0 0 38.5 35.5" fill="none" stroke="rgba(125,232,255,0.42)" stroke-width="1.3" stroke-linecap="round" />
        </svg>
      `;
    }
    if (ballId === 'marduk') {
      return `
        <svg viewBox="0 0 56 56" class="orb-preview-svg" aria-hidden="true">
          <defs>
            <radialGradient id="orb-halo-marduk" cx="50%" cy="50%" r="50%">
              <stop offset="48%" stop-color="rgba(245, 166, 35, 0.42)" />
              <stop offset="78%" stop-color="rgba(180, 83, 9, 0.16)" />
              <stop offset="100%" stop-color="rgba(11, 19, 43, 0)" />
            </radialGradient>
            <radialGradient id="orb-core-marduk" cx="34%" cy="28%" r="68%">
              <stop offset="0%" stop-color="#ffffff" />
              <stop offset="28%" stop-color="#ffefba" />
              <stop offset="62%" stop-color="#d98719" />
              <stop offset="88%" stop-color="#6e3210" />
              <stop offset="100%" stop-color="#2b1205" />
            </radialGradient>
            <linearGradient id="orb-rim-marduk" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fff4cc" />
              <stop offset="50%" stop-color="#f5b942" />
              <stop offset="100%" stop-color="#7c3a12" />
            </linearGradient>
          </defs>
          <circle cx="28" cy="28" r="25" fill="url(#orb-halo-marduk)" />
          <circle cx="28" cy="28" r="17" fill="url(#orb-core-marduk)" stroke="url(#orb-rim-marduk)" stroke-width="1.6" />
          <ellipse cx="22.5" cy="20.5" rx="5.2" ry="3.2" transform="rotate(-26 22.5 20.5)" fill="rgba(255,252,235,0.58)" />
          <path d="M21 25.5 L35 25.5 M23.5 29.8 L32.5 29.8 M28 20.5 L28 34.5" fill="none" stroke="rgba(105,40,8,0.48)" stroke-width="1.4" stroke-linecap="round" />
          <path d="M16.5 34.5 A14 14 0 0 0 38.5 35.5" fill="none" stroke="rgba(255,222,130,0.45)" stroke-width="1.3" stroke-linecap="round" />
        </svg>
      `;
    }
    if (ballId === 'aethel') {
      return `
        <svg viewBox="0 0 56 56" class="orb-preview-svg" aria-hidden="true">
          <defs>
            <radialGradient id="orb-halo-aethel" cx="50%" cy="50%" r="50%">
              <stop offset="48%" stop-color="rgba(125, 232, 255, 0.34)" />
              <stop offset="78%" stop-color="rgba(139, 92, 246, 0.16)" />
              <stop offset="100%" stop-color="rgba(11, 19, 43, 0)" />
            </radialGradient>
            <radialGradient id="orb-core-aethel" cx="34%" cy="28%" r="68%">
              <stop offset="0%" stop-color="#ffffff" />
              <stop offset="28%" stop-color="#c6f5ff" />
              <stop offset="60%" stop-color="#3b5b9e" />
              <stop offset="86%" stop-color="#19234d" />
              <stop offset="100%" stop-color="#090e24" />
            </radialGradient>
            <linearGradient id="orb-rim-aethel" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fff2b8" />
              <stop offset="50%" stop-color="#7de8ff" />
              <stop offset="100%" stop-color="#6d28d9" />
            </linearGradient>
          </defs>
          <circle cx="28" cy="28" r="25" fill="url(#orb-halo-aethel)" />
          <circle cx="28" cy="28" r="17" fill="url(#orb-core-aethel)" stroke="url(#orb-rim-aethel)" stroke-width="1.6" />
          <ellipse cx="22.5" cy="20.5" rx="5.2" ry="3.2" transform="rotate(-26 22.5 20.5)" fill="rgba(255,255,255,0.58)" />
          <circle cx="28" cy="28" r="6.2" fill="none" stroke="rgba(245,185,66,0.78)" stroke-width="1.4" />
          <circle cx="28" cy="28" r="2.2" fill="#e6fcff" />
        </svg>
      `;
    }
    // steel (Clássica)
    return `
      <svg viewBox="0 0 56 56" class="orb-preview-svg" aria-hidden="true">
        <defs>
          <radialGradient id="orb-halo-steel" cx="50%" cy="50%" r="50%">
            <stop offset="48%" stop-color="rgba(196, 214, 238, 0.34)" />
            <stop offset="78%" stop-color="rgba(100, 122, 152, 0.14)" />
            <stop offset="100%" stop-color="rgba(11, 19, 43, 0)" />
          </radialGradient>
          <radialGradient id="orb-core-steel" cx="34%" cy="28%" r="68%">
            <stop offset="0%" stop-color="#ffffff" />
            <stop offset="28%" stop-color="#dce5f2" />
            <stop offset="62%" stop-color="#7c8ea6" />
            <stop offset="88%" stop-color="#334155" />
            <stop offset="100%" stop-color="#141c29" />
          </radialGradient>
          <linearGradient id="orb-rim-steel" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#f8fbff" />
            <stop offset="50%" stop-color="#9fb1c7" />
            <stop offset="100%" stop-color="#334155" />
          </linearGradient>
        </defs>
        <circle cx="28" cy="28" r="25" fill="url(#orb-halo-steel)" />
        <circle cx="28" cy="28" r="17" fill="url(#orb-core-steel)" stroke="url(#orb-rim-steel)" stroke-width="1.6" />
        <ellipse cx="22.5" cy="20.5" rx="5.2" ry="3.2" transform="rotate(-26 22.5 20.5)" fill="rgba(255,255,255,0.62)" />
        <path d="M16.5 34.5 A14 14 0 0 0 38.5 35.5" fill="none" stroke="rgba(220,235,255,0.38)" stroke-width="1.3" stroke-linecap="round" />
      </svg>
    `;
  }

  private getOrbStarCount(ballId: BallSkinId): number {
    return Math.max(0, Math.min(5, getOrbLevel(this.save, ballId)));
  }

  private renderBallPickerOverlay(): void {
    const slot = this.root.querySelector('#ball-picker-slot');
    if (!slot) return;

    if (!this.ballPickerOpen || !this.lastHud?.preLaunch) {
      slot.innerHTML = '';
      return;
    }

    const activeBall = this.save.selectedBall;
    const count = BALL_SKINS.length;
    const arcOffsets: Array<{ dx: number; dy: number }> = BALL_SKINS.map((_, idx) => {
      if (count <= 1) return { dx: 0, dy: -88 };
      const t = idx / (count - 1); // 0..1
      const angle = -Math.PI * 0.78 + t * Math.PI * 0.56; // clean upward fan
      const radiusX = count <= 3 ? 84 : 112;
      const radiusY = count <= 3 ? 92 : 96;
      return {
        dx: Math.round(Math.cos(angle) * radiusX),
        dy: Math.round(Math.sin(angle) * radiusY),
      };
    });

    const orbsHtml = BALL_SKINS.map((b, idx) => {
      const pos = arcOffsets[idx] ?? { dx: 0, dy: -80 };
      const unlocked = isOrbUnlocked(this.save, b.id);
      const starCount = Math.min(5, Math.max(1, this.getOrbStarCount(b.id)));
      const starsHtml = !unlocked
        ? '<span class="orb-arc-lock">🔒</span>'
        : b.upgradeable
          ? Array.from({ length: starCount }, (_, si) => {
              const mid = (starCount - 1) / 2;
              const distFromMid = Math.abs(si - mid);
              const dropPx = Math.round((mid > 0 ? 1 - distFromMid / mid : 0) * 3.5);
              return `<span class="orb-arc-star" style="transform:translateY(${dropPx}px)">★</span>`;
            }).join('')
          : '';

      return `
        <button
          class="ball-arc-item ${b.id === activeBall ? 'selected' : ''} ${unlocked ? '' : 'locked-orb'}"
          data-pick-ball="${b.id}"
          style="--orb-dx:${pos.dx}px; --orb-dy:${pos.dy}px; --orb-accent:${b.accent}"
          aria-label="${this.escapeHtml(b.name)}${unlocked ? '' : ' (Bloqueado)'}"
          ${unlocked ? '' : 'disabled'}
        >
          <span class="ball-arc-sphere">${this.buildOrbPreviewSvg(b.id)}</span>
          <span class="ball-arc-stars">${starsHtml}</span>
        </button>
      `;
    }).join('');

    slot.innerHTML = `
      <div class="ball-picker-backdrop" data-ball-picker-close>
        <div class="ball-arc-anchor" data-ball-picker-tray>
          ${orbsHtml}
        </div>
      </div>
    `;

    slot.querySelector('[data-ball-picker-close]')?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    slot.querySelector('[data-ball-picker-close]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if ((e.target as HTMLElement).hasAttribute('data-ball-picker-close')) {
        this.ballPickerOpen = false;
        this.engine?.setBallPickerOpen(false);
        this.renderBallPickerOverlay();
      }
    });

    slot.querySelectorAll<HTMLButtonElement>('[data-pick-ball]').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => e.stopPropagation());
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const chosen = btn.dataset.pickBall as BallSkinId | undefined;
        if (chosen) {
          this.ballPickerOpen = false;
          this.engine?.setBallPickerOpen(false);
          this.engine?.selectBall(chosen);
          this.renderBallPickerOverlay();
        }
      });
    });
  }

  private openDialogueOverlay(
    worldId: GodThemeId,
    lines: BossDialogueLine[],
    finalActionLabel: string,
    onDone: () => void,
    options?: {
      portraitImage?: string;
      theme?: BossCinematicTheme;
    }
  ): void {
    this.dialogueOpen = true;
    this.dialogueLines = lines;
    this.dialogueStep = 0;
    this.dialogueActionLabel = finalActionLabel;
    this.dialoguePortraitImage = options?.portraitImage ?? null;
    this.dialogueTheme = options?.theme ?? 'zeus';
    this.onDialogueComplete = onDone;
    SoundDirector.onBossEntrance(this.dialogueTheme);
    this.renderDialogueOverlay(worldId);
  }

  private renderDialogueOverlay(worldId: GodThemeId): void {
    const modalSlot = this.root.querySelector('#modal-slot');
    if (!modalSlot) return;

    const world = getWorld(worldId);
    const lines = this.dialogueLines;
    const current = lines[this.dialogueStep];
    if (!current) {
      this.finishDialogueOverlay();
      return;
    }

    const portraitSrc = this.dialoguePortraitImage ?? world.portraitImage;
    const themeClass = `theme-${this.dialogueTheme}`;
    const isLast = this.dialogueStep >= lines.length - 1;
    const dotsHtml = lines
      .map((_, i) => `<span class="intro-dot ${i === this.dialogueStep ? 'active' : ''}"></span>`)
      .join('');

    modalSlot.innerHTML = `
      <div class="intro-backdrop ${themeClass}" data-modal="intro">
        <img class="intro-full-art" src="${portraitSrc}" alt="${this.escapeHtml(current.speaker)}" />
        ${
          this.dialogueTheme === 'iris'
            ? '<div class="intro-iris-prism"></div><div class="intro-iris-sparkles"></div>'
            : this.dialogueTheme === 'hades'
              ? '<div class="intro-hades-mist"></div>'
              : this.dialogueTheme === 'poseidon'
                ? '<div class="intro-poseidon-mist"></div>'
                : this.dialogueTheme === 'athena'
                  ? '<div class="intro-athena-aura"></div>'
                  : ''
        }
        <div class="intro-art-vignette"></div>

        <div class="intro-dialogue-box">
          <div class="intro-speaker-row">
            <span class="intro-speaker-name">${this.escapeHtml(current.speaker)}</span>
            <span class="intro-speaker-title">${this.escapeHtml(current.title)}</span>
          </div>
          <p class="intro-dialogue-text">“${this.escapeHtml(current.text)}”</p>
          <div class="intro-footer">
            <div class="intro-dots">${dotsHtml}</div>
            <div class="intro-btns">
              <button class="intro-skip-btn" data-intro="skip">Pular</button>
              <button class="intro-next-btn" data-intro="next">
                ${isLast ? this.escapeHtml(this.dialogueActionLabel) : 'Próximo ▸'}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    modalSlot.querySelector('[data-intro="skip"]')?.addEventListener('click', () => {
      soundEngine.playUiClick();
      this.finishDialogueOverlay();
    });

    modalSlot.querySelector('[data-intro="next"]')?.addEventListener('click', () => {
      if (isLast) {
        soundEngine.playLightningStrike();
        this.finishDialogueOverlay();
      } else {
        this.dialogueStep++;
        soundEngine.playBossVoice();
        this.renderDialogueOverlay(worldId);
      }
    });
  }

  private finishDialogueOverlay(): void {
    this.dialogueOpen = false;
    const modalSlot = this.root.querySelector('#modal-slot');
    if (modalSlot) modalSlot.innerHTML = '';
    const cb = this.onDialogueComplete;
    this.onDialogueComplete = null;
    if (cb) cb();
  }

  private renderModalOverlay(hud: HudSnapshot): void {
    const modalSlot = this.root.querySelector('#modal-slot');
    if (!modalSlot) return;

    const world = getWorld(hud.worldId);
    const stats = getWorldStats(this.save, world);

    if (hud.status === 'paused') {
      modalSlot.innerHTML = `
        <div class="modal-backdrop" data-modal="paused">
          <div class="modal-card">
            <h3 class="modal-title">Jogo Pausado</h3>
            <p class="modal-sub">${this.escapeHtml(world.name)} — ${this.escapeHtml(hud.levelName)}</p>
            <div class="modal-actions">
              <button class="btn btn-primary" data-m="resume">Continuar</button>
              <button class="btn btn-secondary" data-m="restart">${hud.abyssActive ? 'Descer Novamente' : 'Reiniciar Fase'}</button>
              <button class="btn btn-secondary" data-m="levels">${hud.abyssActive ? 'Voltar ao Abismo' : 'Voltar ao Mapa'}</button>
              <button class="btn btn-secondary" data-m="menu">Tela Inicial</button>
            </div>
          </div>
        </div>
      `;

      modalSlot.querySelector('[data-m="resume"]')?.addEventListener('click', () => {
        soundEngine.playUiClick();
        this.engine?.setPaused(false);
      });
      modalSlot.querySelector('[data-m="restart"]')?.addEventListener('click', () => {
        if (hud.abyssActive) {
          this.startAbyssRun();
        } else {
          this.startLevel(hud.worldId, hud.stageId, 0);
        }
      });
      modalSlot.querySelector('[data-m="levels"]')?.addEventListener('click', () => {
        this.leaveGameTo(hud.abyssActive ? 'abyss' : 'levels');
      });
      modalSlot.querySelector('[data-m="menu"]')?.addEventListener('click', () => {
        this.leaveGameTo('menu');
      });
      return;
    }

    if (hud.status === 'level_complete' || hud.status === 'campaign_victory') {
      const isBossCleared = hud.status === 'campaign_victory' || stats.fullyCompleted;
      const lifeGoal = this.lastStageLifeGoal;
      const baseLoot = this.stageLootDoubledInRun
        ? Math.round(this.lastRunLoot / 2)
        : this.lastRunLoot;
      const persistentLives =
        lifeGoal?.nextPersistentLives ??
        resolveCampaignEntryLives(this.save, hud.worldId);

      modalSlot.innerHTML = renderVictoryModalMarkup({
        isBossVictory: isBossCleared,
        earnedStars: hud.earnedStars,
        baseLoot,
        displayLoot: this.lastRunLoot,
        lootDoubled: this.stageLootDoubledInRun,
        drachmasBalance: this.save.drachmas,
        persistentLives,
        lifeGoalEarned: Boolean(lifeGoal?.lifeGoalEarned),
      });

      modalSlot.querySelector('[data-m="double-loot"]')?.addEventListener('click', () => {
        if (this.adActive || this.stageLootDoubledInRun || this.lastRunLoot <= 0) return;
        soundEngine.playUiClick();
        this.handleWatchVideoForDoubleLoot(hud);
      });
      modalSlot.querySelector('[data-m="levels"]')?.addEventListener('click', () => {
        this.leaveGameTo('levels');
      });
      modalSlot.querySelector('[data-m="replay"]')?.addEventListener('click', () => {
        this.startLevel(hud.worldId, hud.stageId, 0);
      });
      return;
    }

    if (hud.status === 'game_over') {
      const coinsSvg = `
        <svg class="ab-inline-coins" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <ellipse cx="12" cy="18.2" rx="7.2" ry="2.7" fill="#c9851e" stroke="#633a08" stroke-width="1.1" />
          <path d="M4.8 15.2V18.2C4.8 19.7 8 20.9 12 20.9C16 20.9 19.2 19.7 19.2 18.2V15.2" fill="#d99726" stroke="#633a08" stroke-width="1.1" />
          <ellipse cx="12" cy="14.9" rx="7.2" ry="2.7" fill="#f0ba46" stroke="#75460c" stroke-width="1.1" />
          <path d="M4.8 11.7V14.9C4.8 16.4 8 17.6 12 17.6C16 17.6 19.2 16.4 19.2 14.9V11.7" fill="#e6a732" stroke="#75460c" stroke-width="1.1" />
          <ellipse cx="12" cy="11.4" rx="7.2" ry="2.7" fill="#f7ca59" stroke="#7a4c10" stroke-width="1.1" />
          <path d="M4.8 8.3V11.4C4.8 12.9 8 14.1 12 14.1C16 14.1 19.2 12.9 19.2 11.4V8.3" fill="#edb23b" stroke="#7a4c10" stroke-width="1.1" />
          <ellipse cx="12" cy="8.1" rx="7.2" ry="2.7" fill="#ffe184" stroke="#855514" stroke-width="1.1" />
        </svg>
      `;

      if (this.gameOverStage === 'revive' && !hud.abyssActive) {
        const reviveCost = this.getExtraLifeCost();
        const canBuyLife = getEffectiveDrachmas(this.save) >= reviveCost;
        const maxVideoRevives = getMaxVideoRevivesForStage(hud.stageId, hud.encounterKind);
        const isUnlimitedVideo = !Number.isFinite(maxVideoRevives);
        const videoLeft = isUnlimitedVideo
          ? 1
          : Math.max(0, maxVideoRevives - this.videoRevivesUsedInRun);
        const canWatchVideo = isUnlimitedVideo || videoLeft > 0;

        modalSlot.innerHTML = renderReviveModalMarkup({
          reviveCost,
          drachmasBalance: getEffectiveDrachmas(this.save),
          canBuyLife,
          canWatchVideo,
          videoLeft,
          maxVideoRevives: isUnlimitedVideo ? 1 : maxVideoRevives,
          notice: this.reviveNotice,
        });

        modalSlot.querySelector('[data-m="decline-life"]')?.addEventListener('click', () => {
          soundEngine.playUiClick();
          reportReviveTelemetry({
            action: 'revive_declined',
            stageId: hud.stageId,
            worldId: hud.worldId,
            levelName: hud.levelName,
            encounterKind: hud.encounterKind,
            drachmasCost: reviveCost,
            drachmasBefore: this.save.drachmas,
            drachmasAfter: this.save.drachmas,
            videoRevivesUsedInRun: this.videoRevivesUsedInRun,
            boughtLivesUsedInRun: this.boughtLivesUsedInRun,
            gameOverVisit: this.gameOverVisitsInRun,
          });
          this.engine?.finalizeLossTelemetry();
          this.gameOverStage = 'summary';
          this.reviveNotice = null;
          this.renderModalOverlay(hud);
        });

        modalSlot.querySelector('[data-m="watch-ad-life"]')?.addEventListener('click', () => {
          if (this.adActive) return;
          soundEngine.playUiClick();
          this.handleWatchVideoForExtraLife(hud);
        });

        modalSlot.querySelector('[data-m="buy-life"]')?.addEventListener('click', () => {
          const cost = this.getExtraLifeCost();
          const balanceBefore = this.save.drachmas;
          const nextSave = spendDrachmas(this.save, cost);
          if (!nextSave) {
            this.reviveNotice = 'Dracmas insuficientes para comprar +1 vida.';
            this.renderModalOverlay(hud);
            return;
          }
          this.save = nextSave;
          this.boughtLivesUsedInRun += 1;
          this.reviveNotice = null;
          reportReviveTelemetry({
            action: 'life_bought',
            stageId: hud.stageId,
            worldId: hud.worldId,
            levelName: hud.levelName,
            encounterKind: hud.encounterKind,
            drachmasCost: cost,
            drachmasBefore: balanceBefore,
            drachmasAfter: this.save.drachmas,
            videoRevivesUsedInRun: this.videoRevivesUsedInRun,
            boughtLivesUsedInRun: this.boughtLivesUsedInRun,
            gameOverVisit: this.gameOverVisitsInRun,
          });
          if (this.engine?.reviveWithExtraLife('drachmas', cost)) {
            this.save = persistCampaignLives(this.save, 1, hud.worldId);
            modalSlot.innerHTML = '';
          }
        });
        return;
      }

      // Stage 2: Clean Fim de Jogo summary (instant "Descer Novamente" in Abyss, zero revive!)
      if (hud.abyssActive) {
        const bestM = getBestAbyssDepthMeters(this.save);
        const curM = hud.abyssDepthMeters ?? 0;
        const elapsedTxt = this.formatDurationClock(hud.abyssElapsedSec ?? 0);
        const bossesDown = hud.abyssBossesDefeated ?? 0;
        const finalMult = (hud.abyssGoldMultiplier ?? 1).toFixed(2);
        modalSlot.innerHTML = `
          <div class="ab-band-backdrop" data-modal="end">
            <div class="ab-band-panel">
              <div class="ab-band-banner">Fim da Descida</div>

              <div class="ab-band-body ab-summary-body">
                <div class="ab-summary-sub">
                  ⬇ <strong>${curM}m</strong> (Recorde: ${bestM}m) • ⏱ <strong>${elapsedTxt}</strong><br/>
                  ⚔ Mestres Abatidos: <strong>${bossesDown}</strong> • Multiplicador: <strong>${finalMult}x</strong>
                </div>
                <div class="ab-treasury-bar" title="Dracmas ganhas na descida">
                  <span class="ab-treasury-val">+${this.lastRunLoot.toLocaleString('pt-BR')}</span>
                  <span class="ab-treasury-coin">${coinsSvg}</span>
                </div>
              </div>

              <div style="padding: 0 18px 14px; display:flex; flex-direction:column; gap:8px;">
                <button class="btn btn-primary" data-m="retry" style="width:100%;">
                  ⬇ DESCER NOVAMENTE
                </button>
                <button class="btn btn-secondary" data-m="levels" style="width:100%;">
                  Voltar ao Abismo
                </button>
              </div>
            </div>
          </div>
        `;

        modalSlot.querySelector('[data-m="retry"]')?.addEventListener('click', () => {
          this.startAbyssRun();
        });
        modalSlot.querySelector('[data-m="levels"]')?.addEventListener('click', () => {
          this.leaveGameTo('abyss');
        });
        return;
      }

      modalSlot.innerHTML = `
        <div class="ab-band-backdrop" data-modal="end">
          <div class="ab-band-panel">
            <div class="ab-band-banner">Fim de Jogo</div>

            <div class="ab-band-body ab-summary-body">
              <div class="ab-summary-sub">${this.escapeHtml(hud.levelName)}</div>
              <div class="ab-treasury-bar" title="Dracmas coletadas na fase">
                <span class="ab-treasury-val">+${this.lastRunLoot.toLocaleString('pt-BR')}</span>
                <span class="ab-treasury-coin">${coinsSvg}</span>
              </div>
            </div>

            <div class="ab-band-actions ab-band-actions-two">
              <button
                class="ab-sq-btn retry-sq"
                data-m="retry"
                aria-label="Tentar Novamente"
                title="Tentar Novamente"
              >
                <svg class="ab-sq-main-ico" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                  <path
                    d="M7.5 18a10.5 10.5 0 1 1 3.1 7.4"
                    stroke="currentColor"
                    stroke-width="3.6"
                    stroke-linecap="round"
                  />
                  <path
                    d="M7.5 11.2V18.6H14.9"
                    stroke="currentColor"
                    stroke-width="3.6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </button>

              <button
                class="ab-sq-btn map-sq"
                data-m="levels"
                aria-label="Voltar ao Mapa"
                title="Voltar ao Mapa"
              >
                <svg class="ab-sq-main-ico" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                  <path
                    d="M6.5 10.2L14 7L22 10.2L29.5 7V25.8L22 29L14 25.8L6.5 29V10.2Z"
                    stroke="currentColor"
                    stroke-width="2.8"
                    stroke-linejoin="round"
                  />
                  <path d="M14 7V25.8" stroke="currentColor" stroke-width="2.6" />
                  <path d="M22 10.2V29" stroke="currentColor" stroke-width="2.6" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      `;

      modalSlot.querySelector('[data-m="retry"]')?.addEventListener('click', () => {
        if (hud.abyssActive) {
          this.startAbyssRun();
        } else {
          this.startLevel(hud.worldId, hud.stageId, 0);
        }
      });
      modalSlot.querySelector('[data-m="levels"]')?.addEventListener('click', () => {
        this.leaveGameTo(hud.abyssActive ? 'abyss' : 'levels');
      });
    }
  }

  private async handleWatchVideoForExtraLife(hud: HudSnapshot): Promise<void> {
    if (hud.abyssActive) return;
    this.adActive = true;
    const prevSound = this.save.settings.soundEnabled;
    const prevMusic = this.save.settings.musicEnabled;
    const maxVideoRevives = getMaxVideoRevivesForStage(hud.stageId, hud.encounterKind);
    const currentCost = this.getExtraLifeCost();
    const balanceAtStart = this.save.drachmas;
    let startedAdSpotId: string | undefined;

    const result = await showRewardedExtraLifeAd(
      {
        onBeforeAd: () => {
          soundEngine.configure(false, false);
        },
        onAfterAd: () => {
          this.clearActiveAdTimer();
          soundEngine.configure(prevSound, prevMusic);
        },
        mountSimulatedOverlay: ({ durationSeconds, onComplete, onCancel }) => {
          this.renderSimulatedVideoAd(
            durationSeconds,
            maxVideoRevives,
            !prevSound,
            (adSpotId) => {
              startedAdSpotId = adSpotId;
              reportReviveTelemetry({
                action: 'video_started',
                stageId: hud.stageId,
                worldId: hud.worldId,
                levelName: hud.levelName,
                encounterKind: hud.encounterKind,
                drachmasCost: currentCost,
                drachmasBefore: balanceAtStart,
                drachmasAfter: balanceAtStart,
                adSpotId,
                videoRevivesUsedInRun: this.videoRevivesUsedInRun,
                boughtLivesUsedInRun: this.boughtLivesUsedInRun,
                gameOverVisit: this.gameOverVisitsInRun,
              });
            },
            onComplete,
            onCancel
          );
        },
      },
      this.videoRevivesUsedInRun,
      maxVideoRevives
    );

    if (this.screen !== 'playing' || !this.engine) return;

    if (result.rewarded) {
      this.videoRevivesUsedInRun += 1;
      this.reviveNotice = null;
      reportReviveTelemetry({
        action: 'video_completed',
        stageId: hud.stageId,
        worldId: hud.worldId,
        levelName: hud.levelName,
        encounterKind: hud.encounterKind,
        drachmasCost: 0,
        drachmasBefore: this.save.drachmas,
        drachmasAfter: this.save.drachmas,
        watchedSec: result.watchedSec ?? REWARDED_AD_DURATION_SECONDS,
        adSpotId: result.adSpotId ?? startedAdSpotId,
        videoRevivesUsedInRun: this.videoRevivesUsedInRun,
        boughtLivesUsedInRun: this.boughtLivesUsedInRun,
        gameOverVisit: this.gameOverVisitsInRun,
      });
      const modalSlot = this.root.querySelector('#modal-slot');
      if (this.engine.reviveWithExtraLife('video', 0) && modalSlot) {
        this.save = persistCampaignLives(this.save, 1, hud.worldId);
        modalSlot.innerHTML = '';
      }
    } else {
      if (result.reason === 'dismissed') {
        reportReviveTelemetry({
          action: 'video_cancelled',
          stageId: hud.stageId,
          worldId: hud.worldId,
          levelName: hud.levelName,
          encounterKind: hud.encounterKind,
          drachmasCost: currentCost,
          drachmasBefore: this.save.drachmas,
          drachmasAfter: this.save.drachmas,
          watchedSec: result.watchedSec ?? 0,
          adSpotId: result.adSpotId ?? startedAdSpotId,
          videoRevivesUsedInRun: this.videoRevivesUsedInRun,
          boughtLivesUsedInRun: this.boughtLivesUsedInRun,
          gameOverVisit: this.gameOverVisitsInRun,
        });
      }
      this.reviveNotice =
        result.reason === 'limit_reached'
          ? `Limite de ${maxVideoRevives} vídeo(s) por partida atingido.`
          : result.reason === 'dismissed'
            ? 'Assista o anúncio de 30s até o final para ganhar +1 vida.'
            : 'Anúncio indisponível no momento. Tente novamente.';
      if (this.lastHud) {
        this.renderModalOverlay(this.lastHud);
      } else {
        this.renderModalOverlay(hud);
      }
    }
  }

  private async handleWatchVideoForDoubleLoot(hud: HudSnapshot): Promise<void> {
    if (hud.abyssActive || this.stageLootDoubledInRun || this.lastRunLoot <= 0) return;
    this.adActive = true;
    const prevSound = this.save.settings.soundEnabled;
    const prevMusic = this.save.settings.musicEnabled;
    const baseLoot = this.lastRunLoot;
    const balanceBefore = this.save.drachmas;
    let startedAdSpotId: string | undefined;

    const result = await showRewardedDoubleLootAd({
      onBeforeAd: () => {
        soundEngine.configure(false, false);
      },
      onAfterAd: () => {
        this.clearActiveAdTimer();
        soundEngine.configure(prevSound, prevMusic);
      },
      mountSimulatedOverlay: ({ durationSeconds, onComplete, onCancel }) => {
        this.renderSimulatedVideoAd(
          durationSeconds,
          1,
          !prevSound,
          (adSpotId) => {
            startedAdSpotId = adSpotId;
            reportReviveTelemetry({
              action: 'double_gold_video_started',
              rewardPlacement: 'double_gold',
              stageId: hud.stageId,
              worldId: hud.worldId,
              levelName: hud.levelName,
              encounterKind: hud.encounterKind,
              drachmasCost: 0,
              drachmasBonus: baseLoot,
              drachmasBefore: balanceBefore,
              drachmasAfter: balanceBefore,
              adSpotId,
              videoRevivesUsedInRun: this.videoRevivesUsedInRun,
              boughtLivesUsedInRun: this.boughtLivesUsedInRun,
              gameOverVisit: 0,
            });
          },
          onComplete,
          onCancel,
          {
            rewardLabel: `2× (+${baseLoot.toLocaleString('pt-BR')} 💰)`,
            claimButtonLabel: `2× (+${baseLoot.toLocaleString('pt-BR')})`,
          }
        );
      },
    });

    if (this.screen !== 'playing') return;

    if (result.rewarded) {
      this.stageLootDoubledInRun = true;
      this.save = addTreasuryLoot(this.save, baseLoot);
      this.lastRunLoot = baseLoot * 2;
      this.bankedRunLoot = this.lastRunLoot;
      soundEngine.playEtherCollect();
      reportReviveTelemetry({
        action: 'double_gold_video_completed',
        rewardPlacement: 'double_gold',
        stageId: hud.stageId,
        worldId: hud.worldId,
        levelName: hud.levelName,
        encounterKind: hud.encounterKind,
        drachmasCost: 0,
        drachmasBonus: baseLoot,
        drachmasBefore: balanceBefore,
        drachmasAfter: this.save.drachmas,
        watchedSec: result.watchedSec ?? REWARDED_AD_DURATION_SECONDS,
        adSpotId: result.adSpotId ?? startedAdSpotId,
        videoRevivesUsedInRun: this.videoRevivesUsedInRun,
        boughtLivesUsedInRun: this.boughtLivesUsedInRun,
        gameOverVisit: 0,
      });
    } else if (result.reason === 'dismissed') {
      reportReviveTelemetry({
        action: 'double_gold_video_cancelled',
        rewardPlacement: 'double_gold',
        stageId: hud.stageId,
        worldId: hud.worldId,
        levelName: hud.levelName,
        encounterKind: hud.encounterKind,
        drachmasCost: 0,
        drachmasBonus: baseLoot,
        drachmasBefore: balanceBefore,
        drachmasAfter: this.save.drachmas,
        watchedSec: result.watchedSec ?? 0,
        adSpotId: result.adSpotId ?? startedAdSpotId,
        videoRevivesUsedInRun: this.videoRevivesUsedInRun,
        boughtLivesUsedInRun: this.boughtLivesUsedInRun,
        gameOverVisit: 0,
      });
    }

    this.renderModalOverlay(this.lastHud ?? hud);
  }

  private renderSimulatedVideoAd(
    durationSeconds: number,
    maxVideoRevives: number,
    initialMuted: boolean,
    onStart: (adSpotId: string) => void,
    onComplete: (meta?: { watchedSec?: number; adSpotId?: string }) => void,
    onCancel: (meta?: { watchedSec?: number; adSpotId?: string }) => void,
    customLabels?: { rewardLabel?: string; claimButtonLabel?: string }
  ): void {
    const modalSlot = this.root.querySelector<HTMLElement>('#modal-slot');
    if (!modalSlot) {
      onCancel({ watchedSec: 0 });
      return;
    }

    if (this.adPocCleanup) {
      this.adPocCleanup();
      this.adPocCleanup = null;
    }

    this.adPocCleanup = mountRewardedAdPocPlayer({
      container: modalSlot,
      durationSeconds,
      maxVideoRevives,
      initialMuted,
      rewardLabel: customLabels?.rewardLabel,
      claimButtonLabel: customLabels?.claimButtonLabel,
      onStart,
      onComplete: (meta) => {
        this.adPocCleanup = null;
        onComplete(meta);
      },
      onCancel: (meta) => {
        this.adPocCleanup = null;
        onCancel(meta);
      },
    });
  }

  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}

const appRoot = document.getElementById('app');
if (appRoot) {
  new ArkagodApp(appRoot);
}
