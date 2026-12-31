/**
 * Shared End-Cycle Modal System — "O Fio do Destino • Égide das Moiras"
 *
 * Unifies the Revive and Victory/Success modals with:
 * - Real panel transparency (`rgba(11, 19, 43, 0.62–0.68)`, zero heavy backdrop blur)
 *   so remaining arena bricks remain naturally visible behind the frame without any Canvas highlight.
 * - Shared modular primitives: `modalFrame`, `emblemMedal`, `ctaVideoPrimary`,
 *   `ctaSecondaryMuted`, and `balancePlaque`.
 * - Full i18n dictionary for PT, EN, and ES with truncation/responsive typography guards.
 * - Zero animated drop-shadow or layout shift for locked 60 FPS on Android WebView.
 */

export type ModalLocale = 'pt' | 'en' | 'es';

export interface EndCycleCopy {
  reviveTitle: string;
  reviveSubtitle: string;
  revivePrompt: string;
  recommendedBadge: string;
  doubleBadge: string;
  watchVideoReviveTitle: string;
  watchVideoReviveSub: string;
  drachmasUnit: string;
  onlyOneLife: string;
  abandon: string;
  balanceLabel: string;
  victoryTitle: string;
  victoryBossTitle: string;
  victorySubtitle: string;
  baseLootLabel: string;
  livesKept: (lives: number) => string;
  nextStageBonusLife: string;
  watchVideoDoubleTitle: string;
  watchVideoDoubleSub: (totalDoubled: string) => string;
  doubledDoneBadge: (totalDoubled: string) => string;
  continueBase: string;
  replay: string;
}

const END_CYCLE_I18N: Record<ModalLocale, EndCycleCopy> = {
  pt: {
    reviveTitle: 'REVIVER',
    reviveSubtitle: 'O FIO DO DESTINO • ÉGIDE DAS MOIRAS',
    revivePrompt: 'RESTAURAR VIDA?',
    recommendedBadge: 'RECOMENDADO',
    doubleBadge: 'DOBRAR',
    watchVideoReviveTitle: 'ASSISTIR VÍDEO • +1 VIDA + ESCUDO 3s',
    watchVideoReviveSub: 'TECER O FIO DO DESTINO',
    drachmasUnit: 'DRACMAS',
    onlyOneLife: '+1 VIDA',
    abandon: 'ABANDONAR',
    balanceLabel: 'SALDO',
    victoryTitle: 'VITÓRIA',
    victoryBossTitle: 'PANTEÃO CONQUISTADO',
    victorySubtitle: 'O FIO DO DESTINO • ÉGIDE DAS MOIRAS',
    baseLootLabel: 'DRACMAS DA FASE',
    livesKept: (n) => `VIDAS MANTIDAS: ${n}`,
    nextStageBonusLife: 'PRÓXIMA FASE: +1 VIDA',
    watchVideoDoubleTitle: 'ASSISTIR VÍDEO • 2x DRACMAS',
    watchVideoDoubleSub: (total) => `RECEBER ${total} DRACMAS`,
    doubledDoneBadge: (total) => `✓ 2x CREDITADO (${total})`,
    continueBase: 'CONTINUAR',
    replay: 'REPETIR',
  },
  en: {
    reviveTitle: 'REVIVE',
    reviveSubtitle: 'THREAD OF FATE • AEGIS OF THE MOIRAI',
    revivePrompt: 'RESTORE LIFE?',
    recommendedBadge: 'RECOMMENDED',
    doubleBadge: 'DOUBLE',
    watchVideoReviveTitle: 'WATCH VIDEO • +1 LIFE + 3s SHIELD',
    watchVideoReviveSub: 'WEAVE THE THREAD OF FATE',
    drachmasUnit: 'DRACHMAS',
    onlyOneLife: '+1 LIFE',
    abandon: 'ABANDON',
    balanceLabel: 'BALANCE',
    victoryTitle: 'VICTORY',
    victoryBossTitle: 'PANTHEON CLEARED',
    victorySubtitle: 'THREAD OF FATE • AEGIS OF THE MOIRAI',
    baseLootLabel: 'STAGE DRACHMAS',
    livesKept: (n) => `LIVES KEPT: ${n}`,
    nextStageBonusLife: 'NEXT STAGE: +1 LIFE',
    watchVideoDoubleTitle: 'WATCH VIDEO • 2x DRACHMAS',
    watchVideoDoubleSub: (total) => `CLAIM ${total} DRACHMAS`,
    doubledDoneBadge: (total) => `✓ 2x CLAIMED (${total})`,
    continueBase: 'CONTINUE',
    replay: 'REPLAY',
  },
  es: {
    reviveTitle: 'REVIVIR',
    reviveSubtitle: 'EL HILO DEL DESTINO • ÉGIDA DE LAS MOIRAS',
    revivePrompt: '¿RESTAURAR VIDA?',
    recommendedBadge: 'RECOMENDADO',
    doubleBadge: 'DUPLICAR',
    watchVideoReviveTitle: 'VER VIDEO • +1 VIDA + ESCUDO 3s',
    watchVideoReviveSub: 'TEJER EL HILO DEL DESTINO',
    drachmasUnit: 'DRACMAS',
    onlyOneLife: '+1 VIDA',
    abandon: 'ABANDONAR',
    balanceLabel: 'SALDO',
    victoryTitle: 'VICTORIA',
    victoryBossTitle: 'PANTEÓN CONQUISTADO',
    victorySubtitle: 'EL HILO DEL DESTINO • ÉGIDA DE LAS MOIRAS',
    baseLootLabel: 'DRACMAS DE FASE',
    livesKept: (n) => `VIDAS MANTENIDAS: ${n}`,
    nextStageBonusLife: 'PRÓXIMA FASE: +1 VIDA',
    watchVideoDoubleTitle: 'VER VIDEO • 2x DRACMAS',
    watchVideoDoubleSub: (total) => `RECIBIR ${total} DRACMAS`,
    doubledDoneBadge: (total) => `✓ 2x ACREDITADO (${total})`,
    continueBase: 'CONTINUAR',
    replay: 'REPETIR',
  },
};

export function detectModalLocale(override?: ModalLocale): ModalLocale {
  if (override && END_CYCLE_I18N[override]) return override;
  if (typeof navigator !== 'undefined' && typeof navigator.language === 'string') {
    const lang = navigator.language.toLowerCase();
    if (lang.startsWith('es')) return 'es';
    if (lang.startsWith('en')) return 'en';
  }
  return 'pt';
}

export function getEndCycleCopy(locale?: ModalLocale): EndCycleCopy {
  return END_CYCLE_I18N[detectModalLocale(locale)];
}

export function formatLocalizedNumber(value: number, locale: ModalLocale): string {
  const intlLoc = locale === 'en' ? 'en-US' : locale === 'es' ? 'es-ES' : 'pt-BR';
  return Math.max(0, Math.floor(value)).toLocaleString(intlLoc);
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// =========================================================
// SHARED INLINE ART PRIMITIVES (0ms load, crisp DPI, 60 FPS)
// =========================================================

const CORNER_ORNAMENT_SVG = `
  <svg class="moira-corner-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <path d="M2 26V6L6 2H26" stroke="#C9A24D" stroke-width="2.2" />
    <path d="M6 24V9L9 6H24" stroke="#7A5B2A" stroke-width="1.2" />
    <path d="M2 2H11L8 5H5V8L2 11V2Z" fill="#DFBE70" />
    <circle cx="9.5" cy="9.5" r="1.5" fill="#F3D58D" stroke="#5A3F16" stroke-width="0.7" />
  </svg>
`;

const COIN_MEDAL_SVG = `
  <svg class="moira-coin-svg" viewBox="0 0 26 26" fill="none" aria-hidden="true">
    <circle cx="13" cy="13" r="11" fill="url(#moiraCoinGrad)" stroke="#6D4813" stroke-width="1.6" />
    <circle cx="13" cy="13" r="8.2" stroke="#FFF2B8" stroke-width="1" stroke-opacity="0.55" />
    <path d="M10.4 9.5C11.6 8.3 14.4 8.3 15.6 9.8C16.7 11.1 16.4 13.4 15.1 14.5C14.1 15.4 13.4 16.2 13.2 17.5H10.7C10.9 15.6 11.8 14.4 13.2 13.2C14.1 12.4 14.2 11.2 13.4 10.6C12.7 10.1 11.6 10.2 10.9 11L10.4 9.5Z" fill="#6D4813" fill-opacity="0.62" />
  </svg>
`;

const VIDEO_MEDALLION_SVG = `
  <svg class="moira-video-icon-svg" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <circle cx="18" cy="18" r="16.5" fill="#172338" stroke="#E5C16B" stroke-width="1.8" />
    <circle cx="18" cy="18" r="13.2" stroke="#8C6B2E" stroke-width="1.2" stroke-dasharray="2.4 2.1" />
    <rect x="9.5" y="12" width="17" height="12" rx="2.2" fill="#0B132B" stroke="#F3D58D" stroke-width="1.6" />
    <path d="M12.2 12V24M23.8 12V24" stroke="#C9A24D" stroke-width="1.1" stroke-dasharray="2 1.8" />
    <path d="M15.8 15.1L21.2 18L15.8 20.9V15.1Z" fill="#F6DC93" />
  </svg>
`;

const EXIT_CROSS_SVG = `
  <svg class="moira-cross-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <path d="M7.5 7.5L20.5 20.5M20.5 7.5L7.5 20.5" stroke="#E07D63" stroke-width="3.6" stroke-linecap="round" />
    <path d="M7.5 7.5L20.5 20.5M20.5 7.5L7.5 20.5" stroke="#F7B199" stroke-width="1.2" stroke-linecap="round" />
  </svg>
`;

const REPLAY_ICON_SVG = `
  <svg class="moira-replay-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <path d="M6.5 14a7.5 7.5 0 1 1 2.2 5.3" stroke="#D9C398" stroke-width="2.6" stroke-linecap="round" />
    <path d="M6.5 9.2V14.5H11.8" stroke="#F3D58D" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
`;

const SHARED_SVG_DEFS = `
  <svg width="0" height="0" class="moira-svg-defs" aria-hidden="true">
    <defs>
      <linearGradient id="moiraGoldMetal" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#F6DF98" />
        <stop offset="48%" stop-color="#C9A24D" />
        <stop offset="100%" stop-color="#7B5924" />
      </linearGradient>
      <linearGradient id="moiraBronzePlate" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#D7B265" />
        <stop offset="55%" stop-color="#9A7234" />
        <stop offset="100%" stop-color="#5B401A" />
      </linearGradient>
      <linearGradient id="moiraCoinGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FFE79E" />
        <stop offset="55%" stop-color="#D69E36" />
        <stop offset="100%" stop-color="#8B5C15" />
      </linearGradient>
      <radialGradient id="moiraHaloGrad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#7DE8FF" stop-opacity="0.34" />
        <stop offset="58%" stop-color="#38BDF8" stop-opacity="0.12" />
        <stop offset="100%" stop-color="#0B132B" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="moiraVictoryHaloGrad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#F3D58D" stop-opacity="0.36" />
        <stop offset="58%" stop-color="#7DE8FF" stop-opacity="0.12" />
        <stop offset="100%" stop-color="#0B132B" stop-opacity="0" />
      </radialGradient>
    </defs>
  </svg>
`;

// =========================================================
// 1. SHARED COMPONENT: `emblemMedal` (Revive & Victory)
// =========================================================

export function renderEmblemMedal(
  variant: 'revive' | 'victory',
  options?: { earnedStars?: number }
): string {
  if (variant === 'revive') {
    return `
      <div class="moira-emblem-medal moira-emblem-revive" aria-hidden="true">
        <svg class="moira-emblem-svg" viewBox="0 0 180 156" fill="none">
          <!-- Subtle ethereal ring halo (static, zero GPU shadow blur!) -->
          <circle cx="90" cy="78" r="68" fill="url(#moiraHaloGrad)" />

          <!-- Lateral cyan chevrons matching Moiras reference -->
          <path d="M16 78L27 70L24 78L27 86L16 78Z" fill="#68D8FF" fill-opacity="0.82" />
          <path d="M164 78L153 70L156 78L153 86L164 78Z" fill="#68D8FF" fill-opacity="0.82" />

          <!-- Outer bronze-gold engraved meander ring -->
          <circle cx="90" cy="78" r="56" fill="rgba(11, 19, 43, 0.72)" stroke="url(#moiraGoldMetal)" stroke-width="5.5" />
          <circle cx="90" cy="78" r="49" stroke="#7A5A26" stroke-width="1.4" stroke-dasharray="6 3" />
          <circle cx="90" cy="78" r="44" stroke="#C9A24D" stroke-width="1" stroke-opacity="0.55" />

          <!-- 4 cardinal diamond clasps with cyan gems -->
          <g>
            <polygon points="90,15 96,22 90,29 84,22" fill="url(#moiraGoldMetal)" stroke="#4C3411" stroke-width="1.1" />
            <polygon points="90,18.5 93,22 90,25.5 87,22" fill="#8BE9FF" />
            <polygon points="90,127 96,134 90,141 84,134" fill="url(#moiraGoldMetal)" stroke="#4C3411" stroke-width="1.1" />
            <polygon points="90,130.5 93,134 90,137.5 87,134" fill="#8BE9FF" />
            <polygon points="27,78 34,72 41,78 34,84" fill="url(#moiraGoldMetal)" stroke="#4C3411" stroke-width="1.1" />
            <polygon points="30.5,78 34,75 37.5,78 34,81" fill="#8BE9FF" />
            <polygon points="139,78 146,72 153,78 146,84" fill="url(#moiraGoldMetal)" stroke="#4C3411" stroke-width="1.1" />
            <polygon points="142.5,78 146,75 149.5,78 146,81" fill="#8BE9FF" />
          </g>

          <!-- Cracked bronze Aegis shield (left-center) -->
          <path
            d="M55 54C63 47 75 44 86 45L83 58L91 66L81 78L88 89L82 108C68 103 57 92 53 77C51 69 52 60 55 54Z"
            fill="url(#moiraBronzePlate)"
            stroke="#F1D48A"
            stroke-width="1.8"
            stroke-linejoin="round"
          />
          <!-- Cracked inner bevel & fracture lines -->
          <path d="M60 58C66 53 74 51 81 51L78 60L84 67L75 78L81 88L77 101C67 96 60 88 58 76C57 70 58 63 60 58Z" stroke="#5A3D15" stroke-width="1.2" fill="none" />
          <path d="M64 68L74 73L68 82" stroke="#3F290C" stroke-width="1.4" stroke-linecap="round" />

          <!-- Diagonal Fate Spindle (Fuso das Moiras) piercing right-upward -->
          <line x1="65" y1="111" x2="127" y2="42" stroke="#6E4E1E" stroke-width="5.2" stroke-linecap="round" />
          <line x1="65" y1="111" x2="127" y2="42" stroke="#E8C978" stroke-width="2.4" stroke-linecap="round" />
          <!-- Spool of golden Fate thread wrapped around spindle -->
          <ellipse cx="103" cy="69" rx="11.5" ry="18" transform="rotate(42 103 69)" fill="url(#moiraGoldMetal)" stroke="#5A3F16" stroke-width="1.5" />
          <path d="M93 66L112 73M95 61L114 68M91 71L109 78" stroke="#FFF4BE" stroke-width="1.3" stroke-linecap="round" />
          <path d="M123 46L131 37" stroke="#F8E7A6" stroke-width="2" stroke-linecap="round" />

          <!-- Golden Fate thread weaving between cracked Aegis & spindle -->
          <path
            d="M72 86C80 96 105 97 114 85C121 75 112 62 96 61C82 60 72 72 82 81C90 88 106 88 117 95"
            stroke="#FFE796"
            stroke-width="2"
            stroke-linecap="round"
            fill="none"
          />
          <path
            d="M84 53C96 47 116 54 119 71"
            stroke="#7DE8FF"
            stroke-width="1.4"
            stroke-linecap="round"
            stroke-opacity="0.85"
            fill="none"
          />

          <!-- +1 Golden Seal Badge (bottom-right) -->
          <circle cx="127" cy="116" r="20" fill="url(#moiraCoinGrad)" stroke="#4E340E" stroke-width="2.2" />
          <circle cx="127" cy="116" r="16.5" stroke="#FFF3BC" stroke-width="1.2" />
          <text
            x="127"
            y="123"
            text-anchor="middle"
            font-family="Georgia, serif"
            font-weight="900"
            font-size="21"
            fill="#2B1A05"
          >+1</text>
        </svg>
      </div>
    `;
  }

  // Victory / Success variant — intact crowned Aegis + taut golden Fate thread + 3 stars
  const earned = Math.max(0, Math.min(3, options?.earnedStars ?? 3));
  const starMarkup = (cx: number, cy: number, r: number, active: boolean) => {
    const pts: string[] = [];
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r : r * 0.45;
      pts.push(`${(cx + Math.cos(ang) * rad).toFixed(1)},${(cy + Math.sin(ang) * rad).toFixed(1)}`);
    }
    return `
      <polygon
        points="${pts.join(' ')}"
        fill="${active ? 'url(#moiraCoinGrad)' : 'rgba(20, 31, 58, 0.86)'}"
        stroke="${active ? '#FFF4BE' : '#6A5634'}"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
    `;
  };

  return `
    <div class="moira-emblem-medal moira-emblem-victory" aria-label="${earned} / 3 ★">
      <svg class="moira-emblem-svg" viewBox="0 0 180 154" fill="none">
        <circle cx="90" cy="70" r="64" fill="url(#moiraVictoryHaloGrad)" />

        <!-- Lateral golden-cyan chevrons -->
        <path d="M18 70L29 62L26 70L29 78L18 70Z" fill="#F3D58D" fill-opacity="0.82" />
        <path d="M162 70L151 62L154 70L151 78L162 70Z" fill="#F3D58D" fill-opacity="0.82" />

        <!-- Outer meander ring (identical family to Revive medal!) -->
        <circle cx="90" cy="70" r="52" fill="rgba(11, 19, 43, 0.72)" stroke="url(#moiraGoldMetal)" stroke-width="5" />
        <circle cx="90" cy="70" r="45.5" stroke="#7A5A26" stroke-width="1.3" stroke-dasharray="6 3" />

        <!-- 4 cardinal clasps -->
        <polygon points="90,12 95,18 90,24 85,18" fill="url(#moiraGoldMetal)" stroke="#4C3411" stroke-width="1" />
        <polygon points="90,15 92.5,18 90,21 87.5,18" fill="#8BE9FF" />
        <polygon points="32,70 38,65 44,70 38,75" fill="url(#moiraGoldMetal)" stroke="#4C3411" stroke-width="1" />
        <polygon points="35,70 38,67.5 41,70 38,72.5" fill="#8BE9FF" />
        <polygon points="136,70 142,65 148,70 142,75" fill="url(#moiraGoldMetal)" stroke="#4C3411" stroke-width="1" />
        <polygon points="139,70 142,67.5 145,70 142,72.5" fill="#8BE9FF" />

        <!-- Intact Aegis shield + golden crown crest -->
        <path
          d="M90 36L115 47V72C115 88 104 99 90 105C76 99 65 88 65 72V47L90 36Z"
          fill="url(#moiraBronzePlate)"
          stroke="#F6DF98"
          stroke-width="2"
          stroke-linejoin="round"
        />
        <path
          d="M90 43L108 51V71C108 83 100 92 90 97C80 92 72 83 72 71V51L90 43Z"
          stroke="#5A3D15"
          stroke-width="1.3"
          fill="rgba(246, 223, 152, 0.08)"
        />
        <!-- Crown inside shield -->
        <path
          d="M78 73L81 59L87 65L90 56L93 65L99 59L102 73H78Z"
          fill="url(#moiraCoinGrad)"
          stroke="#5B3D12"
          stroke-width="1.3"
          stroke-linejoin="round"
        />
        <!-- Taut golden Fate thread arc across the intact Aegis -->
        <path
          d="M52 78C68 87 112 87 128 78"
          stroke="#FFE89E"
          stroke-width="2"
          stroke-linecap="round"
          fill="none"
        />

        <!-- Integrated 3-Star Arc anchored cleanly at medal base (never overflows top!) -->
        ${starMarkup(55, 128, 15, earned >= 1)}
        ${starMarkup(90, 134, 19, earned >= 2)}
        ${starMarkup(125, 128, 15, earned >= 3)}
      </svg>
    </div>
  `;
}

// =========================================================
// 2. SHARED COMPONENT: `ctaVideoPrimary`
// =========================================================

export interface CtaVideoPrimaryProps {
  actionAttr: string;
  badgeText: string;
  title: string;
  subtitle: string;
  disabled?: boolean;
  ariaLabel: string;
  dotsHtml?: string;
}

export function renderCtaVideoPrimary(props: CtaVideoPrimaryProps): string {
  return `
    <button
      class="moira-cta-video ${props.disabled ? 'is-disabled' : ''}"
      data-m="${props.actionAttr}"
      type="button"
      ${props.disabled ? 'disabled' : ''}
      aria-label="${escapeHtml(props.ariaLabel)}"
    >
      <span class="moira-cta-ribbon">${escapeHtml(props.badgeText)}</span>
      <span class="moira-cta-video-inner">
        <span class="moira-cta-video-medal">${VIDEO_MEDALLION_SVG}</span>
        <span class="moira-cta-video-copy">
          <span class="moira-cta-video-title">${escapeHtml(props.title)}</span>
          <span class="moira-cta-video-sub">${escapeHtml(props.subtitle)}${props.dotsHtml ? ` ${props.dotsHtml}` : ''}</span>
        </span>
      </span>
    </button>
  `;
}

// =========================================================
// 3. SHARED COMPONENT: `ctaSecondaryMuted`
// =========================================================

export interface CtaSecondaryMutedProps {
  actionAttr: string;
  title: string;
  subtitle?: string;
  iconHtml?: string;
  disabled?: boolean;
  variant?: 'bronze' | 'slate';
  ariaLabel: string;
}

export function renderCtaSecondaryMuted(props: CtaSecondaryMutedProps): string {
  const variantCls = props.variant === 'slate' ? 'moira-cta-slate' : 'moira-cta-bronze';
  return `
    <button
      class="moira-cta-secondary ${variantCls} ${props.disabled ? 'is-disabled' : ''}"
      data-m="${props.actionAttr}"
      type="button"
      ${props.disabled ? 'disabled' : ''}
      aria-label="${escapeHtml(props.ariaLabel)}"
    >
      ${props.iconHtml ? `<span class="moira-cta-sec-icon">${props.iconHtml}</span>` : ''}
      <span class="moira-cta-sec-copy">
        <span class="moira-cta-sec-title">${escapeHtml(props.title)}</span>
        ${props.subtitle ? `<span class="moira-cta-sec-sub">${escapeHtml(props.subtitle)}</span>` : ''}
      </span>
    </button>
  `;
}

// =========================================================
// 4. SHARED COMPONENT: `balancePlaque`
// =========================================================

export function renderBalancePlaque(balance: number, locale: ModalLocale): string {
  const copy = getEndCycleCopy(locale);
  const formatted = formatLocalizedNumber(balance, locale);
  return `
    <div class="moira-balance-plaque" title="${escapeHtml(copy.balanceLabel)}: ${formatted}">
      ${COIN_MEDAL_SVG}
      <span class="moira-balance-text">${escapeHtml(copy.balanceLabel)}: <strong>${formatted}</strong></span>
    </div>
  `;
}

// =========================================================
// 5. SHARED COMPONENT: `modalFrame`
// =========================================================

export interface ModalFrameProps {
  modalKey: string;
  headerTitle: string;
  bodyHtml: string;
  balancePlaqueHtml: string;
}

export function renderModalFrame(props: ModalFrameProps): string {
  return `
    <div class="moira-backdrop" data-modal="${escapeHtml(props.modalKey)}">
      ${SHARED_SVG_DEFS}
      <div class="moira-modal-frame" role="dialog" aria-modal="true" aria-label="${escapeHtml(props.headerTitle)}">
        <span class="moira-corner tl" aria-hidden="true">${CORNER_ORNAMENT_SVG}</span>
        <span class="moira-corner tr" aria-hidden="true">${CORNER_ORNAMENT_SVG}</span>
        <span class="moira-corner bl" aria-hidden="true">${CORNER_ORNAMENT_SVG}</span>
        <span class="moira-corner br" aria-hidden="true">${CORNER_ORNAMENT_SVG}</span>

        <div class="moira-header-plaque">
          <span class="moira-header-title">${escapeHtml(props.headerTitle)}</span>
        </div>

        <div class="moira-modal-body">
          ${props.bodyHtml}
        </div>

        ${props.balancePlaqueHtml}
      </div>
    </div>
  `;
}

// =========================================================
// COMPOSED MODALS: REVIVE & VICTORY / SUCCESS
// =========================================================

export interface ReviveModalRenderInput {
  reviveCost: number;
  drachmasBalance: number;
  canBuyLife: boolean;
  canWatchVideo: boolean;
  videoLeft: number;
  maxVideoRevives: number;
  notice?: string | null;
  locale?: ModalLocale;
}

export function renderReviveModalMarkup(input: ReviveModalRenderInput): string {
  const locale = detectModalLocale(input.locale);
  const copy = getEndCycleCopy(locale);
  const formattedCost = formatLocalizedNumber(input.reviveCost, locale);

  const dotsHtml =
    input.maxVideoRevives > 1
      ? `<span class="moira-video-dots" aria-hidden="true">${Array.from(
          { length: input.maxVideoRevives },
          (_, i) => `<span class="moira-dot ${i < input.videoLeft ? 'on' : 'off'}"></span>`
        ).join('')}</span>`
      : '';

  const videoCta = renderCtaVideoPrimary({
    actionAttr: 'watch-ad-life',
    badgeText: copy.recommendedBadge,
    title: copy.watchVideoReviveTitle,
    subtitle: copy.watchVideoReviveSub,
    disabled: !input.canWatchVideo,
    ariaLabel: `${copy.watchVideoReviveTitle} (${input.videoLeft}/${input.maxVideoRevives})`,
    dotsHtml,
  });

  const drachmaCta = renderCtaSecondaryMuted({
    actionAttr: 'buy-life',
    title: `${formattedCost} ${copy.drachmasUnit}`,
    subtitle: copy.onlyOneLife,
    iconHtml: COIN_MEDAL_SVG,
    disabled: !input.canBuyLife,
    variant: 'bronze',
    ariaLabel: `${formattedCost} ${copy.drachmasUnit} — ${copy.onlyOneLife}`,
  });

  const bodyHtml = `
    ${renderEmblemMedal('revive')}

    <div class="moira-divider" aria-hidden="true"></div>

    <div class="moira-caption-block">
      <div class="moira-caption-title">${escapeHtml(copy.reviveSubtitle)}</div>
      <div class="moira-caption-sub">${escapeHtml(copy.revivePrompt)}</div>
    </div>

    ${videoCta}

    ${input.notice ? `<div class="moira-inline-notice">${escapeHtml(input.notice)}</div>` : ''}

    <div class="moira-bottom-row">
      <div class="moira-exit-wrap">
        <button
          class="moira-square-iron"
          data-m="decline-life"
          type="button"
          aria-label="${escapeHtml(copy.abandon)}"
        >
          ${EXIT_CROSS_SVG}
        </button>
        <span class="moira-exit-label">${escapeHtml(copy.abandon)}</span>
      </div>

      ${drachmaCta}
    </div>
  `;

  return renderModalFrame({
    modalKey: 'end',
    headerTitle: copy.reviveTitle,
    bodyHtml,
    balancePlaqueHtml: renderBalancePlaque(input.drachmasBalance, locale),
  });
}

export interface VictoryModalRenderInput {
  isBossVictory: boolean;
  earnedStars: number;
  baseLoot: number;
  displayLoot: number;
  lootDoubled: boolean;
  drachmasBalance: number;
  persistentLives: number;
  lifeGoalEarned: boolean;
  locale?: ModalLocale;
}

export function renderVictoryModalMarkup(input: VictoryModalRenderInput): string {
  const locale = detectModalLocale(input.locale);
  const copy = getEndCycleCopy(locale);
  const formattedDisplayLoot = formatLocalizedNumber(input.displayLoot, locale);
  const formattedDoubledTotal = formatLocalizedNumber(input.baseLoot * 2, locale);

  const lifeChipText = input.lifeGoalEarned
    ? copy.nextStageBonusLife
    : copy.livesKept(input.persistentLives);

  const canDouble = input.baseLoot > 0 && !input.lootDoubled;

  const videoBlockHtml = canDouble
    ? renderCtaVideoPrimary({
        actionAttr: 'double-loot',
        badgeText: copy.doubleBadge,
        title: copy.watchVideoDoubleTitle,
        subtitle: copy.watchVideoDoubleSub(formattedDoubledTotal),
        disabled: false,
        ariaLabel: `${copy.watchVideoDoubleTitle} — ${copy.watchVideoDoubleSub(formattedDoubledTotal)}`,
      })
    : input.lootDoubled
      ? `<div class="moira-doubled-plaque">${escapeHtml(copy.doubledDoneBadge(formattedDisplayLoot))}</div>`
      : '';

  const continueCta = renderCtaSecondaryMuted({
    actionAttr: 'levels',
    title: copy.continueBase,
    variant: 'slate',
    ariaLabel: copy.continueBase,
  });

  const bodyHtml = `
    ${renderEmblemMedal('victory', { earnedStars: input.earnedStars })}

    <div class="moira-divider" aria-hidden="true"></div>

    <div class="moira-run-summary">
      <div class="moira-summary-loot ${input.lootDoubled ? 'is-doubled' : ''}">
        ${COIN_MEDAL_SVG}
        <span class="moira-summary-loot-val">+${formattedDisplayLoot}</span>
        ${input.lootDoubled ? '<span class="moira-x2-pill">2x</span>' : ''}
      </div>
      <div class="moira-summary-lives ${input.lifeGoalEarned ? 'is-bonus' : ''}">
        <span class="moira-summary-heart" aria-hidden="true">♥</span>
        <span>${escapeHtml(lifeChipText)}</span>
      </div>
    </div>

    ${videoBlockHtml}

    <div class="moira-bottom-row">
      <div class="moira-exit-wrap">
        <button
          class="moira-square-iron"
          data-m="replay"
          type="button"
          aria-label="${escapeHtml(copy.replay)}"
          title="${escapeHtml(copy.replay)}"
        >
          ${REPLAY_ICON_SVG}
        </button>
        <span class="moira-exit-label">${escapeHtml(copy.replay)}</span>
      </div>

      ${continueCta}
    </div>
  `;

  return renderModalFrame({
    modalKey: 'complete',
    headerTitle: input.isBossVictory ? copy.victoryBossTitle : copy.victoryTitle,
    bodyHtml,
    balancePlaqueHtml: renderBalancePlaque(input.drachmasBalance, locale),
  });
}
