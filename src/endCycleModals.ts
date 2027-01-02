/**
 * Shared End-Cycle Modal System — "O Fio do Destino • Égide das Moiras"
 *
 * Faithfully implements the Revive and Victory reference layouts:
 * - Real panel transparency (`rgba(11, 19, 43, 0.72)`, zero heavy blur) so remaining
 *   arena bricks stay naturally visible without any Canvas highlight/glow.
 * - Metallic aged-gold (`#C59B3F`) & bronze frames with double-beveled corner ornaments and rivets.
 * - Classic serif typography (`#F0D278` gold headings, `#FFFFFF` body) with `white-space: nowrap`
 *   protection across PT, EN, and ES (zero truncation/overflow).
 */

import { MAX_LIVES } from './livesRegen';

export type ModalLocale = 'pt' | 'en' | 'es';

export interface EndCycleCopy {
  reviveTitle: string;
  reviveSubtitle: string;
  revivePrompt: string;
  recommendedBadge: string;
  doubleBadge: string;
  watchVideoReviveLine1: string;
  watchVideoReviveLine2: string;
  drachmasUnit: string;
  onlyOneLife: string;
  closeAria: string;
  balanceLabel: string;
  victoryTitle: string;
  victoryBossTitle: string;
  livesMaxedLabel: string;
  livesKept: (lives: number) => string;
  nextStageBonusLife: string;
  watchVideoDoubleLine1: string;
  watchVideoDoubleLine2: (totalDoubled: string) => string;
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
    watchVideoReviveLine1: 'ASSISTIR VÍDEO •',
    watchVideoReviveLine2: '+1 VIDA + ESCUDO 3s',
    drachmasUnit: 'DRACMAS',
    onlyOneLife: '+1 VIDA',
    closeAria: 'Recusar vida extra',
    balanceLabel: 'SALDO',
    victoryTitle: 'VITÓRIA',
    victoryBossTitle: 'VITÓRIA',
    livesMaxedLabel: `VIDAS NO MÁXIMO (${MAX_LIVES}/${MAX_LIVES})`,
    livesKept: (n) => `VIDAS MANTIDAS: ${n}/${MAX_LIVES}`,
    nextStageBonusLife: 'PRÓXIMA FASE: +1 VIDA',
    watchVideoDoubleLine1: 'ASSISTIR VÍDEO • 2x DRACMAS',
    watchVideoDoubleLine2: (total) => `RECEBER ${total} DRACMAS`,
    doubledDoneBadge: (total) => `✓ 2x RECEBIDO (${total})`,
    continueBase: 'CONTINUAR',
    replay: 'REPETIR',
  },
  en: {
    reviveTitle: 'REVIVE',
    reviveSubtitle: 'THREAD OF FATE • AEGIS OF MOIRAI',
    revivePrompt: 'RESTORE LIFE?',
    recommendedBadge: 'RECOMMENDED',
    doubleBadge: 'DOUBLE',
    watchVideoReviveLine1: 'WATCH VIDEO •',
    watchVideoReviveLine2: '+1 LIFE + 3s SHIELD',
    drachmasUnit: 'DRACHMAS',
    onlyOneLife: '+1 LIFE',
    closeAria: 'Decline extra life',
    balanceLabel: 'BALANCE',
    victoryTitle: 'VICTORY',
    victoryBossTitle: 'VICTORY',
    livesMaxedLabel: `LIVES AT MAX (${MAX_LIVES}/${MAX_LIVES})`,
    livesKept: (n) => `LIVES KEPT: ${n}/${MAX_LIVES}`,
    nextStageBonusLife: 'NEXT STAGE: +1 LIFE',
    watchVideoDoubleLine1: 'WATCH VIDEO • 2x DRACHMAS',
    watchVideoDoubleLine2: (total) => `CLAIM ${total} DRACHMAS`,
    doubledDoneBadge: (total) => `✓ 2x CLAIMED (${total})`,
    continueBase: 'CONTINUE',
    replay: 'REPLAY',
  },
  es: {
    reviveTitle: 'REVIVIR',
    reviveSubtitle: 'HILO DEL DESTINO • ÉGIDA MOIRAS',
    revivePrompt: '¿RESTAURAR VIDA?',
    recommendedBadge: 'RECOMENDADO',
    doubleBadge: 'DUPLICAR',
    watchVideoReviveLine1: 'VER VIDEO •',
    watchVideoReviveLine2: '+1 VIDA + ESCUDO 3s',
    drachmasUnit: 'DRACMAS',
    onlyOneLife: '+1 VIDA',
    closeAria: 'Rechazar vida extra',
    balanceLabel: 'SALDO',
    victoryTitle: 'VICTORIA',
    victoryBossTitle: 'VICTORIA',
    livesMaxedLabel: `VIDAS AL MÁXIMO (${MAX_LIVES}/${MAX_LIVES})`,
    livesKept: (n) => `VIDAS MANTENIDAS: ${n}/${MAX_LIVES}`,
    nextStageBonusLife: 'PRÓXIMA FASE: +1 VIDA',
    watchVideoDoubleLine1: 'VER VIDEO • 2x DRACMAS',
    watchVideoDoubleLine2: (total) => `RECIBIR ${total} DRACMAS`,
    doubledDoneBadge: (total) => `✓ 2x RECIBIDO (${total})`,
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
// SHARED 9-SLICE / INLINE SVG METALLIC PRIMITIVES (60 FPS)
// =========================================================

const CORNER_ORNAMENT_SVG = `
  <svg class="moira-corner-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d="M2 30V7L7 2H30" stroke="#C59B3F" stroke-width="2.6" />
    <path d="M6.5 28V10.5L10.5 6.5H28" stroke="#7E5C26" stroke-width="1.4" />
    <path d="M2 2H13L9.5 5.5H5.5V9.5L2 13V2Z" fill="#DFBE70" stroke="#5A3F16" stroke-width="0.7" />
    <circle cx="10.2" cy="10.2" r="1.7" fill="#F0D278" stroke="#4D3410" stroke-width="0.8" />
    <circle cx="23" cy="6.2" r="1.2" fill="#E3C16E" stroke="#4D3410" stroke-width="0.6" />
    <circle cx="6.2" cy="23" r="1.2" fill="#E3C16E" stroke="#4D3410" stroke-width="0.6" />
  </svg>
`;

const HEADER_MEANDER_SVG = `
  <svg class="moira-header-meander" viewBox="0 0 22 14" fill="none" aria-hidden="true">
    <path d="M1 12H10V2H4V8H7V5M13 2H21V12H15V6H18V9" stroke="#C59B3F" stroke-opacity="0.75" stroke-width="1.5" stroke-linecap="square" />
  </svg>
`;

const COIN_MEDAL_SVG = `
  <svg class="moira-coin-svg" viewBox="0 0 26 26" fill="none" aria-hidden="true">
    <circle cx="13" cy="13" r="11" fill="url(#moiraCoinGrad)" stroke="#6D4813" stroke-width="1.6" />
    <circle cx="13" cy="13" r="8.2" stroke="#FFF2B8" stroke-width="1" stroke-opacity="0.55" />
    <path d="M10.4 9.5C11.6 8.3 14.4 8.3 15.6 9.8C16.7 11.1 16.4 13.4 15.1 14.5C14.1 15.4 13.4 16.2 13.2 17.5H10.7C10.9 15.6 11.8 14.4 13.2 13.2C14.1 12.4 14.2 11.2 13.4 10.6C12.7 10.1 11.6 10.2 10.9 11L10.4 9.5Z" fill="#6D4813" fill-opacity="0.65" />
  </svg>
`;

const VIDEO_MEDALLION_SVG = `
  <svg class="moira-video-icon-svg" viewBox="0 0 38 38" fill="none" aria-hidden="true">
    <circle cx="19" cy="19" r="17.2" fill="#172338" stroke="#E5C16B" stroke-width="2" />
    <circle cx="19" cy="19" r="13.8" stroke="#8C6B2E" stroke-width="1.2" stroke-dasharray="2.4 2.1" />
    <rect x="10" y="12.6" width="18" height="12.8" rx="2.2" fill="#0B132B" stroke="#F0D278" stroke-width="1.6" />
    <path d="M13 12.6V25.4M25 12.6V25.4" stroke="#C59B3F" stroke-width="1.1" stroke-dasharray="2 1.8" />
    <path d="M16.5 15.8L22.2 19L16.5 22.2V15.8Z" fill="#F6DC93" />
  </svg>
`;

const EXIT_CROSS_SVG = `
  <svg class="moira-cross-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <path d="M7.5 7.5L20.5 20.5M20.5 7.5L7.5 20.5" stroke="#D96750" stroke-width="4" stroke-linecap="round" />
    <path d="M7.5 7.5L20.5 20.5M20.5 7.5L7.5 20.5" stroke="#F9C1B0" stroke-width="1.3" stroke-linecap="round" />
  </svg>
`;

const REPLAY_ICON_SVG = `
  <svg class="moira-replay-svg" viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <path d="M6.8 14a7.2 7.2 0 1 1 2.2 5.2" stroke="#E4C98B" stroke-width="2.8" stroke-linecap="round" />
    <path d="M6.8 9.2V14.4H12" stroke="#F0D278" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
`;

const SHARED_SVG_DEFS = `
  <svg width="0" height="0" class="moira-svg-defs" aria-hidden="true">
    <defs>
      <linearGradient id="moiraGoldMetal" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#F6DF98" />
        <stop offset="48%" stop-color="#C59B3F" />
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
        <stop offset="0%" stop-color="#6DD8FF" stop-opacity="0.34" />
        <stop offset="58%" stop-color="#38BDF8" stop-opacity="0.11" />
        <stop offset="100%" stop-color="#0B132B" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="moiraVictoryHaloGrad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#F0D278" stop-opacity="0.34" />
        <stop offset="58%" stop-color="#7DE8FF" stop-opacity="0.1" />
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
        <svg class="moira-emblem-svg" viewBox="0 0 184 156" fill="none">
          <circle cx="92" cy="78" r="68" fill="url(#moiraHaloGrad)" />

          <!-- Lateral cyan chevrons -->
          <path d="M16 78L27 70L24 78L27 86L16 78Z" fill="#68D8FF" fill-opacity="0.88" />
          <path d="M168 78L157 70L160 78L157 86L168 78Z" fill="#68D8FF" fill-opacity="0.88" />

          <!-- Outer bronze-gold meander ring -->
          <circle cx="92" cy="78" r="56" fill="rgba(11, 19, 43, 0.72)" stroke="url(#moiraGoldMetal)" stroke-width="5.6" />
          <circle cx="92" cy="78" r="49" stroke="#7A5A26" stroke-width="1.5" stroke-dasharray="6 3" />
          <circle cx="92" cy="78" r="44" stroke="#C59B3F" stroke-width="1" stroke-opacity="0.58" />

          <!-- 4 cardinal clasps with celestial cyan gems -->
          <polygon points="92,15 98,22 92,29 86,22" fill="url(#moiraGoldMetal)" stroke="#4C3411" stroke-width="1.1" />
          <polygon points="92,18.5 95,22 92,25.5 89,22" fill="#8BE9FF" />
          <polygon points="92,127 98,134 92,141 86,134" fill="url(#moiraGoldMetal)" stroke="#4C3411" stroke-width="1.1" />
          <polygon points="92,130.5 95,134 92,137.5 89,134" fill="#8BE9FF" />
          <polygon points="29,78 36,72 43,78 36,84" fill="url(#moiraGoldMetal)" stroke="#4C3411" stroke-width="1.1" />
          <polygon points="32.5,78 36,75 39.5,78 36,81" fill="#8BE9FF" />
          <polygon points="141,78 148,72 155,78 148,84" fill="url(#moiraGoldMetal)" stroke="#4C3411" stroke-width="1.1" />
          <polygon points="144.5,78 148,75 151.5,78 148,81" fill="#8BE9FF" />

          <!-- Cracked bronze Aegis shield -->
          <path
            d="M57 54C65 47 77 44 88 45L85 58L93 66L83 78L90 89L84 108C70 103 59 92 55 77C53 69 54 60 57 54Z"
            fill="url(#moiraBronzePlate)"
            stroke="#F0D278"
            stroke-width="1.8"
            stroke-linejoin="round"
          />
          <path d="M62 58C68 53 76 51 83 51L80 60L86 67L77 78L83 88L79 101C69 96 62 88 60 76C59 70 60 63 62 58Z" stroke="#5A3D15" stroke-width="1.2" fill="none" />
          <path d="M66 68L76 73L70 82" stroke="#3F290C" stroke-width="1.4" stroke-linecap="round" />

          <!-- Diagonal Moirai Spindle (Fuso das Moiras) -->
          <line x1="67" y1="111" x2="129" y2="42" stroke="#6E4E1E" stroke-width="5.2" stroke-linecap="round" />
          <line x1="67" y1="111" x2="129" y2="42" stroke="#E8C978" stroke-width="2.4" stroke-linecap="round" />
          <ellipse cx="105" cy="69" rx="11.5" ry="18" transform="rotate(42 105 69)" fill="url(#moiraGoldMetal)" stroke="#5A3F16" stroke-width="1.5" />
          <path d="M95 66L114 73M97 61L116 68M93 71L111 78" stroke="#FFF4BE" stroke-width="1.3" stroke-linecap="round" />

          <!-- Celestial blue Fate thread (fio azul-celeste) weaving around Aegis + Spindle -->
          <path
            d="M73 87C83 99 109 98 119 84C126 73 115 58 98 58C83 58 75 71 84 81C93 90 112 88 122 95"
            stroke="#67E8F9"
            stroke-width="2.4"
            stroke-linecap="round"
            fill="none"
          />
          <path
            d="M84 52C98 45 121 54 123 73C124 85 108 98 90 95"
            stroke="#BAE6FD"
            stroke-width="1.4"
            stroke-linecap="round"
            stroke-opacity="0.92"
            fill="none"
          />

          <!-- +1 Golden Seal Badge -->
          <circle cx="129" cy="116" r="20.5" fill="url(#moiraCoinGrad)" stroke="#4E340E" stroke-width="2.2" />
          <circle cx="129" cy="116" r="16.8" stroke="#FFF3BC" stroke-width="1.2" />
          <text
            x="129"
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

  // Victory / Success variant — crowned golden shield with laurel wreaths, Greek meander relief & 3 stars (center larger)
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
        fill="${active ? 'url(#moiraCoinGrad)' : 'rgba(16, 24, 46, 0.88)'}"
        stroke="${active ? '#FFF4BE' : '#856B3D'}"
        stroke-width="1.5"
        stroke-linejoin="round"
      />
    `;
  };

  return `
    <div class="moira-emblem-medal moira-emblem-victory" aria-label="${earned} / 3 ★">
      <svg class="moira-emblem-svg" viewBox="0 0 184 156" fill="none">
        <circle cx="92" cy="70" r="66" fill="url(#moiraVictoryHaloGrad)" />

        <!-- Outer Greek meander relief ring -->
        <circle cx="92" cy="70" r="56" fill="rgba(11, 19, 43, 0.74)" stroke="url(#moiraGoldMetal)" stroke-width="5.5" />
        <circle cx="92" cy="70" r="47.5" stroke="#C59B3F" stroke-width="3.2" stroke-dasharray="6 3" stroke-opacity="0.72" />
        <circle cx="92" cy="70" r="42" stroke="#6E5121" stroke-width="1.3" />

        <!-- 4 cardinal clasps with cyan gems -->
        <polygon points="92,10 98,17 92,24 86,17" fill="url(#moiraGoldMetal)" stroke="#4C3411" stroke-width="1.1" />
        <polygon points="92,13.5 95,17 92,20.5 89,17" fill="#8BE9FF" />
        <polygon points="28,70 35,64 42,70 35,76" fill="url(#moiraGoldMetal)" stroke="#4C3411" stroke-width="1.1" />
        <polygon points="31.5,70 35,67 38.5,70 35,73" fill="#8BE9FF" />
        <polygon points="142,70 149,64 156,70 149,76" fill="url(#moiraGoldMetal)" stroke="#4C3411" stroke-width="1.1" />
        <polygon points="145.5,70 149,67 152.5,70 149,73" fill="#8BE9FF" />

        <!-- Twin golden laurel wreaths framing the shield -->
        <path d="M62 96C52 84 51 64 59 50" stroke="#DFBE70" stroke-width="2" stroke-linecap="round" fill="none" />
        <path d="M56 88L49 84M54 79L47 76M54 70L48 66M57 60L52 56" stroke="#F0D278" stroke-width="2.1" stroke-linecap="round" />
        <path d="M58 84L63 80M56 75L61 72M56 66L61 63" stroke="#C59B3F" stroke-width="1.8" stroke-linecap="round" />

        <path d="M122 96C132 84 133 64 125 50" stroke="#DFBE70" stroke-width="2" stroke-linecap="round" fill="none" />
        <path d="M128 88L135 84M130 79L137 76M130 70L136 66M127 60L132 56" stroke="#F0D278" stroke-width="2.1" stroke-linecap="round" />
        <path d="M126 84L121 80M128 75L123 72M128 66L123 63" stroke="#C59B3F" stroke-width="1.8" stroke-linecap="round" />

        <!-- Crowned golden shield -->
        <path
          d="M92 36L116 46V70C116 86 105 97 92 103C79 97 68 86 68 70V46L92 36Z"
          fill="url(#moiraBronzePlate)"
          stroke="#F0D278"
          stroke-width="2"
          stroke-linejoin="round"
        />
        <path
          d="M92 43L109 50V69C109 81 101 90 92 95C83 90 75 81 75 69V50L92 43Z"
          stroke="#5A3D15"
          stroke-width="1.3"
          fill="rgba(246, 223, 152, 0.1)"
        />
        <!-- Crown emblem centered on shield -->
        <path
          d="M80 73L83 58L89 65L92 55L95 65L101 58L104 73H80Z"
          fill="url(#moiraCoinGrad)"
          stroke="#5B3D12"
          stroke-width="1.4"
          stroke-linejoin="round"
        />
        <line x1="80" y1="76.5" x2="104" y2="76.5" stroke="#FFF2B8" stroke-width="1.6" stroke-linecap="round" />

        <!-- 3 Stars (central star distinctly larger!) -->
        ${starMarkup(57, 129, 15.5, earned >= 1)}
        ${starMarkup(92, 134, 20.5, earned >= 2)}
        ${starMarkup(127, 129, 15.5, earned >= 3)}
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
  line1: string;
  line2: string;
  line2Primary?: boolean;
  disabled?: boolean;
  ariaLabel: string;
}

export function renderCtaVideoPrimary(props: CtaVideoPrimaryProps): string {
  const line2Cls = props.line2Primary ? 'moira-cta-video-title' : 'moira-cta-video-sub';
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
          <span class="moira-cta-video-title">${escapeHtml(props.line1)}</span>
          <span class="${line2Cls}">${escapeHtml(props.line2)}</span>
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
  variant?: 'bronze' | 'bronze-centered';
  ariaLabel: string;
}

export function renderCtaSecondaryMuted(props: CtaSecondaryMutedProps): string {
  const variantCls =
    props.variant === 'bronze-centered' ? 'moira-cta-bronze moira-cta-centered' : 'moira-cta-bronze';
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
  const formatted = balance >= 999_999_999 ? '∞' : formatLocalizedNumber(balance, locale);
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
  ornateHeader?: boolean;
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

        <div class="moira-header-plaque ${props.ornateHeader ? 'ornate' : ''}">
          ${props.ornateHeader ? HEADER_MEANDER_SVG : ''}
          <span class="moira-header-title">${escapeHtml(props.headerTitle)}</span>
          ${props.ornateHeader ? HEADER_MEANDER_SVG : ''}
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

  // Strictly NO "TECER O FIO DO DESTINO" — crisp 2-line video CTA matching reference!
  const videoCta = renderCtaVideoPrimary({
    actionAttr: 'watch-ad-life',
    badgeText: copy.recommendedBadge,
    line1: copy.watchVideoReviveLine1,
    line2: copy.watchVideoReviveLine2,
    line2Primary: true,
    disabled: !input.canWatchVideo,
    ariaLabel: `${copy.watchVideoReviveLine1} ${copy.watchVideoReviveLine2} (${input.videoLeft}/${input.maxVideoRevives})`,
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

    <div class="moira-caption-block">
      <div class="moira-caption-title">${escapeHtml(copy.reviveSubtitle)}</div>
      <div class="moira-caption-sub">${escapeHtml(copy.revivePrompt)}</div>
    </div>

    ${videoCta}

    ${input.notice ? `<div class="moira-inline-notice">${escapeHtml(input.notice)}</div>` : ''}

    <div class="moira-bottom-row moira-bottom-row-center">
      <button
        class="moira-square-iron moira-square-exit"
        data-m="decline-life"
        type="button"
        aria-label="${escapeHtml(copy.closeAria)}"
      >
        ${EXIT_CROSS_SVG}
      </button>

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
  const clampedLives = Math.max(0, Math.min(MAX_LIVES, Math.floor(input.persistentLives)));

  const lifeChipText = input.lifeGoalEarned
    ? copy.nextStageBonusLife
    : clampedLives >= MAX_LIVES
      ? copy.livesMaxedLabel
      : copy.livesKept(clampedLives);

  const canDouble = input.baseLoot > 0 && !input.lootDoubled;

  const videoBlockHtml = canDouble
    ? renderCtaVideoPrimary({
        actionAttr: 'double-loot',
        badgeText: copy.doubleBadge,
        line1: copy.watchVideoDoubleLine1,
        line2: copy.watchVideoDoubleLine2(formattedDoubledTotal),
        line2Primary: false,
        disabled: false,
        ariaLabel: `${copy.watchVideoDoubleLine1} — ${copy.watchVideoDoubleLine2(formattedDoubledTotal)}`,
      })
    : input.lootDoubled
      ? `<div class="moira-doubled-plaque">${escapeHtml(copy.doubledDoneBadge(formattedDisplayLoot))}</div>`
      : '';

  const continueCta = renderCtaSecondaryMuted({
    actionAttr: 'levels',
    title: copy.continueBase,
    variant: 'bronze-centered',
    ariaLabel: copy.continueBase,
  });

  const bodyHtml = `
    ${renderEmblemMedal('victory', { earnedStars: input.earnedStars })}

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
    ornateHeader: true,
    bodyHtml,
    balancePlaqueHtml: renderBalancePlaque(input.drachmasBalance, locale),
  });
}
