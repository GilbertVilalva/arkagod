/**
 * Campaign Passive Life Regeneration & Absolute 3-Life Ceiling (`MAX_LIVES = 3`).
 *
 * Strictly scoped to Campaign mode (Endless Abyss stays 100% isolated).
 * - Absolute ceiling across persistence, post-stage goals, regen, drops & revives: `MAX_LIVES = 3`.
 * - Offline / background-safe reconciliation: computes `Math.floor((now - lastLifeRegenAt) / INTERVAL)`
 *   preserving cycle remainder; if clock moves backwards (`now < lastLifeRegenAt`), NEVER subtracts lives.
 * - Automatically pauses timer and clears countdown at `currentLives === MAX_LIVES`.
 */

export const MAX_LIVES = 3;
export const LIFE_REGEN_INTERVAL_MS = 20 * 60 * 1000; // 20 minutes per passive life

export interface LivesRegenState {
  currentLives: number;
  lastLifeRegenAt: number | null;
}

export interface LivesRegenSnapshot {
  currentLives: number;
  maxLives: number;
  lastLifeRegenAt: number | null;
  isRegenerating: boolean;
  msToNextLife: number;
  progressRatio: number;
  formattedCountdown: string;
  livesGained: number;
  stateChanged: boolean;
}

export function clampCampaignLives(lives: number): number {
  if (!Number.isFinite(lives)) return MAX_LIVES;
  return Math.max(0, Math.min(MAX_LIVES, Math.floor(lives)));
}

export function formatLifeCountdown(ms: number): string {
  const safeMs = Math.max(0, Math.ceil(ms / 1000) * 1000);
  const totalSec = Math.floor(safeMs / 1000);
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Reconciles passive life regeneration against `nowMs` (safe for offline, tab sleep, and Android resume).
 * - Never exceeds `MAX_LIVES = 3`.
 * - Never subtracts lives if device clock rolls backward (`nowMs < lastLifeRegenAt`).
 * - Preserves remainder of elapsed cycle when gaining 1+ lives below cap.
 */
export function reconcileLivesRegen(
  input: LivesRegenState,
  nowMs: number = Date.now(),
  intervalMs: number = LIFE_REGEN_INTERVAL_MS
): LivesRegenSnapshot {
  const safeInterval = Math.max(1000, Math.floor(intervalMs));
  const safeNow = Number.isFinite(nowMs) ? Math.floor(nowMs) : Date.now();
  const clampedStart = clampCampaignLives(input.currentLives);

  // Full reserve: pause timer and hide countdown
  if (clampedStart >= MAX_LIVES) {
    const stateChanged =
      input.currentLives !== MAX_LIVES || input.lastLifeRegenAt !== null;
    return {
      currentLives: MAX_LIVES,
      maxLives: MAX_LIVES,
      lastLifeRegenAt: null,
      isRegenerating: false,
      msToNextLife: 0,
      progressRatio: 1,
      formattedCountdown: '',
      livesGained: 0,
      stateChanged,
    };
  }

  // Below cap with missing/corrupt anchor -> anchor now
  const rawAnchor = input.lastLifeRegenAt;
  if (typeof rawAnchor !== 'number' || !Number.isFinite(rawAnchor)) {
    return {
      currentLives: clampedStart,
      maxLives: MAX_LIVES,
      lastLifeRegenAt: safeNow,
      isRegenerating: true,
      msToNextLife: safeInterval,
      progressRatio: 0,
      formattedCountdown: formatLifeCountdown(safeInterval),
      livesGained: 0,
      stateChanged: true,
    };
  }

  // Backward clock guard: never subtract lives; re-anchor cleanly at safeNow
  if (safeNow < rawAnchor) {
    return {
      currentLives: clampedStart,
      maxLives: MAX_LIVES,
      lastLifeRegenAt: safeNow,
      isRegenerating: true,
      msToNextLife: safeInterval,
      progressRatio: 0,
      formattedCountdown: formatLifeCountdown(safeInterval),
      livesGained: 0,
      stateChanged: true,
    };
  }

  const elapsed = safeNow - rawAnchor;
  const rawGained = Math.floor(elapsed / safeInterval);
  const nextLives = Math.min(MAX_LIVES, clampedStart + rawGained);
  const livesGained = nextLives - clampedStart;

  if (nextLives >= MAX_LIVES) {
    return {
      currentLives: MAX_LIVES,
      maxLives: MAX_LIVES,
      lastLifeRegenAt: null,
      isRegenerating: false,
      msToNextLife: 0,
      progressRatio: 1,
      formattedCountdown: '',
      livesGained,
      stateChanged: true,
    };
  }

  // Preserve exact remainder of the current regen cycle
  const nextAnchor = rawAnchor + livesGained * safeInterval;
  const remainderMs = Math.max(0, safeNow - nextAnchor);
  const msToNextLife = Math.max(0, safeInterval - remainderMs);
  const progressRatio = Math.max(0, Math.min(1, remainderMs / safeInterval));

  return {
    currentLives: nextLives,
    maxLives: MAX_LIVES,
    lastLifeRegenAt: nextAnchor,
    isRegenerating: true,
    msToNextLife,
    progressRatio,
    formattedCountdown: formatLifeCountdown(msToNextLife),
    livesGained,
    stateChanged: livesGained > 0 || clampedStart !== input.currentLives,
  };
}

/**
 * Applies a new campaign life count while strictly respecting `MAX_LIVES = 3` and
 * keeping any in-flight regeneration anchor intact when staying below 3.
 */
export function updateCampaignLivesWithRegen(
  prev: LivesRegenState,
  nextRawLives: number,
  nowMs: number = Date.now()
): LivesRegenState {
  const safeNow = Number.isFinite(nowMs) ? Math.floor(nowMs) : Date.now();
  const nextLives = clampCampaignLives(nextRawLives);

  if (nextLives >= MAX_LIVES) {
    return {
      currentLives: MAX_LIVES,
      lastLifeRegenAt: null,
    };
  }

  // Keep existing valid anchor so partial cycle progress isn't wiped when winning/reviving below 3
  const hasValidAnchor =
    typeof prev.lastLifeRegenAt === 'number' &&
    Number.isFinite(prev.lastLifeRegenAt) &&
    prev.lastLifeRegenAt <= safeNow;

  return {
    currentLives: nextLives,
    lastLifeRegenAt: hasValidAnchor ? prev.lastLifeRegenAt : safeNow,
  };
}

/**
 * Renders the Hub Top-Bar 3-slot Lives & Respawn widget in aged bronze/gold over `#0B132B`:
 * - 3 heart slots (`filled` vs `recharging` with micro progress bar vs `empty`).
 * - Shows `MM:SS` countdown with `white-space: nowrap` when `currentLives < 3`.
 * - Shows full 3/3 hearts with NO timer when `currentLives === 3`.
 */
export function renderHubLivesWidgetMarkup(snapshot: LivesRegenSnapshot): string {
  const slotsHtml: string[] = [];
  const pct = Math.round(snapshot.progressRatio * 100);

  for (let i = 0; i < snapshot.maxLives; i++) {
    const isFilled = i < snapshot.currentLives;
    const isRecharging = !isFilled && i === snapshot.currentLives && snapshot.isRegenerating;
    const slotCls = isFilled ? 'filled' : isRecharging ? 'recharging' : 'empty';
    const progressBarHtml = isRecharging
      ? `<span class="gb-life-micro-track" aria-hidden="true"><span class="gb-life-micro-fill" style="width:${pct}%"></span></span>`
      : '';

    slotsHtml.push(`
      <span class="gb-life-slot ${slotCls}" aria-hidden="true">
        <svg class="gb-life-heart-svg" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 20.6C11.7 20.6 11.4 20.5 11.1 20.3C6.1 16.5 3 13.4 3 9.2C3 6.2 5.3 4 8.2 4C9.9 4 11.2 4.8 12 6C12.8 4.8 14.1 4 15.8 4C18.7 4 21 6.2 21 9.2C21 13.4 17.9 16.5 12.9 20.3C12.6 20.5 12.3 20.6 12 20.6Z"
            fill="${isFilled ? 'url(#gbHeartFill)' : 'rgba(11, 19, 43, 0.85)'}"
            stroke="${isFilled ? '#FFE5EC' : isRecharging ? '#F0D278' : '#7A633C'}"
            stroke-width="1.7"
          />
        </svg>
        ${progressBarHtml}
      </span>
    `);
  }

  const timerHtml = snapshot.isRegenerating
    ? `<span class="gb-lives-timer" id="gb-lives-timer">${snapshot.formattedCountdown}</span>`
    : '';

  const titleText = snapshot.isRegenerating
    ? `Vidas ${snapshot.currentLives}/${snapshot.maxLives} • +1 em ${snapshot.formattedCountdown}`
    : `Vidas no máximo (${snapshot.currentLives}/${snapshot.maxLives})`;

  return `
    <div
      class="gb-lives-pill ${snapshot.isRegenerating ? 'is-regen' : 'is-full'}"
      id="gb-hub-lives-widget"
      role="status"
      aria-label="${titleText}"
      title="${titleText}"
    >
      <svg width="0" height="0" style="position:absolute" aria-hidden="true">
        <defs>
          <linearGradient id="gbHeartFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FF7B98" />
            <stop offset="55%" stop-color="#E1254E" />
            <stop offset="100%" stop-color="#8B0E2B" />
          </linearGradient>
        </defs>
      </svg>
      <span class="gb-lives-slots">${slotsHtml.join('')}</span>
      ${timerHtml}
    </div>
  `;
}
