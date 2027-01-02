/**
 * Realistic 30-Second Rewarded Video Ad POC Player (Mobile AdMob / Unity Ads Experience).
 *
 * Designed for genuine playtesting of player willingness to watch a full 30-second video ad
 * vs spending hard-earned Drachmas on +1 Extra Life:
 * - Zero dev skip shortcuts: requires watching the real 30-second countdown.
 * - Pauses automatically when the browser tab loses visibility.
 * - Early close (`✕`) triggers an authentic confirmation modal warning that +1 Life will be lost.
 * - Plays 3 rotating 60fps animated Canvas game-commercial spots with 4 storyboard acts
 *   (Hook -> Live Gameplay Demo -> Boss/Combo Climax -> App Store End-Card) + optional procedural jingle.
 */

export interface RewardedAdPocMeta {
  adSpotId: string;
  watchedSec: number;
}

export interface RewardedAdPocOptions {
  container: HTMLElement;
  durationSeconds: number;
  maxVideoRevives: number;
  initialMuted: boolean;
  /** Optional reward label shown in confirm/claim UI (defaults to '♥ +1 Vida') */
  rewardLabel?: string;
  /** Optional claim button text (defaults to 'RESGATAR +1 VIDA E CONTINUAR') */
  claimButtonLabel?: string;
  onStart?: (adSpotId: string) => void;
  onComplete: (meta: RewardedAdPocMeta) => void;
  onCancel: (meta: RewardedAdPocMeta) => void;
}

interface AdSpotSpec {
  id: string;
  title: string;
  studio: string;
  category: string;
  rating: string;
  downloads: string;
  hookLine: string;
  gameplayLine: string;
  climaxLine: string;
  ctaLabel: string;
  accent: string;
  accentSoft: string;
  bgTop: string;
  bgBottom: string;
  iconGlyph: string;
  tempoBpm: number;
  scaleNotes: number[];
}

const AD_SPOTS: readonly AdSpotSpec[] = [
  {
    id: 'astral_forge_rpg',
    title: 'Astral Forge: Cristais',
    studio: 'Helios Interactive',
    category: 'RPG • Puzzle',
    rating: '4.8 ★',
    downloads: '2,4M+',
    hookLine: 'SÓ 3% PASSAM DO NÍVEL 15!',
    gameplayLine: 'COMBINE CRISTAIS • ATIVE A FÚRIA',
    climaxLine: 'SUPER COMBO x16 • +50.000!',
    ctaLabel: 'INSTALAR GRÁTIS',
    accent: '#38bdf8',
    accentSoft: '#a855f7',
    bgTop: '#0d1033',
    bgBottom: '#1c1042',
    iconGlyph: '💎',
    tempoBpm: 122,
    scaleNotes: [261.63, 329.63, 392.0, 523.25, 440.0, 392.0],
  },
  {
    id: 'titan_bastion_td',
    title: 'Bastião dos Titãs',
    studio: 'Aegis Forge Games',
    category: 'Estratégia • Torres',
    rating: '4.7 ★',
    downloads: '5M+',
    hookLine: 'A HORDA ESTÁ CHEGANDO!',
    gameplayLine: 'ERGA TORRES DE RAIO EM TEMPO REAL',
    climaxLine: 'TEMPESTADE SUPREMA LIBERADA!',
    ctaLabel: 'BAIXAR AGORA',
    accent: '#f59e0b',
    accentSoft: '#ef4444',
    bgTop: '#1f1208',
    bgBottom: '#33110c',
    iconGlyph: '⚡',
    tempoBpm: 128,
    scaleNotes: [220.0, 261.63, 329.63, 392.0, 329.63, 440.0],
  },
  {
    id: 'chronos_labyrinth',
    title: 'Crônicas de Chronos',
    studio: 'Orion Play Studio',
    category: 'Ação • Aventura',
    rating: '4.9 ★',
    downloads: '1,8M+',
    hookLine: 'DOMINE O TEMPO. VENÇA O ABISMO.',
    gameplayLine: 'DESVIE DE ÓRBITAS E COLETE RELÍQUIAS',
    climaxLine: 'BAÚ LENDÁRIO DESBLOQUEADO!',
    ctaLabel: 'JOGAR GRÁTIS',
    accent: '#34d399',
    accentSoft: '#fbbf24',
    bgTop: '#061f1c',
    bgBottom: '#0d2e33',
    iconGlyph: '⏳',
    tempoBpm: 118,
    scaleNotes: [293.66, 349.23, 440.0, 587.33, 523.25, 440.0],
  },
];

let spotRotationCursor = Math.floor(Math.random() * AD_SPOTS.length);

function pickNextAdSpot(): AdSpotSpec {
  const spot = AD_SPOTS[spotRotationCursor % AD_SPOTS.length];
  spotRotationCursor += 1;
  return spot;
}

function formatAdClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function mountRewardedAdPocPlayer(options: RewardedAdPocOptions): () => void {
  const {
    container,
    durationSeconds,
    maxVideoRevives,
    initialMuted,
    onStart,
    onComplete,
    onCancel,
  } = options;

  const spot = pickNextAdSpot();
  onStart?.(spot.id);

  let destroyed = false;
  let rewardUnlocked = false;
  let confirmOpen = false;
  let muted = initialMuted;
  let tabHidden = typeof document !== 'undefined' && document.hidden;
  let elapsedSec = 0;
  let lastFrameTs = performance.now();
  let rafId = 0;
  let lastRenderedWholeSec = -1;

  // Lightweight procedural Web Audio commercial soundtrack (zero external assets!)
  // Created & unlocked synchronously inside the user's button-click gesture so iOS Safari plays cleanly!
  let audioCtx: AudioContext | null = null;
  let musicStepTimer: number | null = null;
  let musicStep = 0;

  const unlockAdAudioContext = () => {
    try {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession && nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Ignore unsupported audioSession
    }
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if ((audioCtx.state as string) !== 'running' && audioCtx.state !== 'closed') {
        audioCtx.resume().catch(() => undefined);
      }
      const kickBuf = audioCtx.createBuffer(1, 1, 22050);
      const kickSrc = audioCtx.createBufferSource();
      kickSrc.buffer = kickBuf;
      kickSrc.connect(audioCtx.destination);
      kickSrc.start(0);
    } catch {
      // Ignore WebAudio restrictions
    }
  };

  // Unlock immediately inside the click gesture that mounted the POC ad!
  if (!muted) {
    unlockAdAudioContext();
  }

  const stopAdAudio = () => {
    if (musicStepTimer !== null) {
      window.clearInterval(musicStepTimer);
      musicStepTimer = null;
    }
    if (audioCtx) {
      audioCtx.close().catch(() => undefined);
      audioCtx = null;
    }
  };

  const playAdNote = (freq: number, dur = 0.14, gainPeak = 0.045, type: OscillatorType = 'triangle') => {
    if (muted || tabHidden || confirmOpen || destroyed || !audioCtx) return;
    try {
      if ((audioCtx.state as string) !== 'running' && audioCtx.state !== 'closed') {
        audioCtx.resume().catch(() => undefined);
      }
      if (audioCtx.state !== 'running') return;
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // Ignore WebAudio errors
    }
  };

  const startAdAudio = () => {
    stopAdAudio();
    const intervalMs = Math.round((60 / spot.tempoBpm) * 500); // eighth-note pulse
    musicStepTimer = window.setInterval(() => {
      if (muted || tabHidden || confirmOpen || destroyed) return;
      const act = elapsedSec < 7 ? 0 : elapsedSec < 17 ? 1 : elapsedSec < 25 ? 2 : 3;
      const note = spot.scaleNotes[musicStep % spot.scaleNotes.length];
      const octaveMul = act === 2 ? 1.5 : act === 3 ? 2 : 1;
      playAdNote(note * (musicStep % 4 === 0 ? 0.5 : octaveMul), 0.16, act === 2 ? 0.05 : 0.036, musicStep % 4 === 0 ? 'sine' : 'triangle');
      musicStep += 1;
    }, intervalMs);
  };

  const rewardLabelText = options.rewardLabel ?? '♥ +1 Vida';
  const claimButtonText = options.claimButtonLabel ?? 'RESGATAR +1 VIDA E CONTINUAR';

  container.innerHTML = `
    <div class="ad-overlay ad-poc-shell" data-modal="rewarded-ad" data-spot="${spot.id}">
      <div class="ad-poc-topbar">
        <div class="ad-poc-left-pills">
          <span class="ad-poc-pill" id="ad-countdown-pill">Anúncio • ${formatAdClock(durationSeconds)}</span>
          <span class="ad-poc-info-pill" title="Anúncio premiado simulado (POC ${durationSeconds}s${Number.isFinite(maxVideoRevives) ? ` • limite ${maxVideoRevives}/partida` : ''})">i</span>
        </div>
        <div class="ad-poc-right-btns">
          <button class="ad-poc-icon-btn" id="ad-mute-btn" type="button" aria-label="Alternar som do anúncio">
            ${muted ? '🔇' : '🔊'}
          </button>
          <button class="ad-close-btn ad-poc-close-btn" id="ad-close-btn" type="button" aria-label="Fechar anúncio">✕</button>
        </div>
      </div>

      <div class="ad-poc-video-stage">
        <canvas id="ad-poc-canvas" class="ad-poc-canvas" width="360" height="520"></canvas>
        <div class="ad-poc-reward-banner hidden" id="ad-reward-banner">
          <div class="ad-poc-reward-title">★ ${rewardLabelText}</div>
          <button class="ad-poc-claim-btn" id="ad-claim-btn" type="button">${claimButtonText}</button>
        </div>
        <div class="ad-poc-toast hidden" id="ad-poc-toast">Prévia de anúncio POC — nenhuma loja externa aberta.</div>
      </div>

      <div class="ad-poc-store-bar">
        <div class="ad-poc-store-icon" style="background: linear-gradient(145deg, ${spot.accent}, ${spot.accentSoft})">
          <span>${spot.iconGlyph}</span>
        </div>
        <div class="ad-poc-store-meta">
          <div class="ad-poc-store-title">${spot.title}</div>
          <div class="ad-poc-store-sub">${spot.rating} • ${spot.downloads} • ${spot.category}</div>
        </div>
        <button class="ad-poc-install-btn" id="ad-install-btn" type="button" style="background: linear-gradient(180deg, ${spot.accent}, ${spot.accentSoft})">
          ${spot.ctaLabel}
        </button>
      </div>

      <div class="ad-poc-progress-rail">
        <div class="ad-poc-progress-fill" id="ad-progress-fill" style="width:0%; background: linear-gradient(90deg, ${spot.accent}, #f3d58d);"></div>
      </div>

      <div class="ad-poc-confirm-backdrop hidden" id="ad-confirm-modal">
        <div class="ad-poc-confirm-card">
          <div class="ad-poc-confirm-title">Fechar anúncio agora?</div>
          <p class="ad-poc-confirm-text">
            Faltam <strong id="ad-confirm-rem">${durationSeconds}s</strong>. Se sair antes do final, você perderá a recompensa de <strong>${rewardLabelText}</strong>.
          </p>
          <div class="ad-poc-confirm-actions">
            <button class="ad-poc-confirm-stay" id="ad-confirm-stay" type="button">Continuar Assistindo</button>
            <button class="ad-poc-confirm-leave" id="ad-confirm-leave" type="button">Sair sem Recompensa</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const canvas = container.querySelector<HTMLCanvasElement>('#ad-poc-canvas');
  const ctx = canvas?.getContext('2d') ?? null;
  const countdownPill = container.querySelector<HTMLElement>('#ad-countdown-pill');
  const progressFill = container.querySelector<HTMLElement>('#ad-progress-fill');
  const rewardBanner = container.querySelector<HTMLElement>('#ad-reward-banner');
  const claimBtn = container.querySelector<HTMLButtonElement>('#ad-claim-btn');
  const muteBtn = container.querySelector<HTMLButtonElement>('#ad-mute-btn');
  const closeBtn = container.querySelector<HTMLButtonElement>('#ad-close-btn');
  const installBtn = container.querySelector<HTMLButtonElement>('#ad-install-btn');
  const toastEl = container.querySelector<HTMLElement>('#ad-poc-toast');
  const confirmModal = container.querySelector<HTMLElement>('#ad-confirm-modal');
  const confirmRem = container.querySelector<HTMLElement>('#ad-confirm-rem');
  const confirmStay = container.querySelector<HTMLButtonElement>('#ad-confirm-stay');
  const confirmLeave = container.querySelector<HTMLButtonElement>('#ad-confirm-leave');

  let toastTimer: number | null = null;

  const cleanup = () => {
    if (destroyed) return;
    destroyed = true;
    window.cancelAnimationFrame(rafId);
    stopAdAudio();
    if (toastTimer !== null) {
      window.clearTimeout(toastTimer);
      toastTimer = null;
    }
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };

  const finishWithReward = () => {
    const watched = Math.min(durationSeconds, Math.max(durationSeconds, elapsedSec));
    cleanup();
    onComplete({ adSpotId: spot.id, watchedSec: watched });
  };

  const finishCancelled = () => {
    const watched = Math.min(durationSeconds, elapsedSec);
    cleanup();
    onCancel({ adSpotId: spot.id, watchedSec: watched });
  };

  const onVisibilityChange = () => {
    tabHidden = document.hidden;
    if (!tabHidden) {
      lastFrameTs = performance.now();
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  muteBtn?.addEventListener('click', () => {
    muted = !muted;
    if (!muted) {
      unlockAdAudioContext();
    }
    if (muteBtn) muteBtn.textContent = muted ? '🔇' : '🔊';
  });

  installBtn?.addEventListener('click', () => {
    if (!toastEl) return;
    toastEl.classList.remove('hidden');
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.classList.add('hidden');
    }, 2200);
  });

  closeBtn?.addEventListener('click', () => {
    if (rewardUnlocked) {
      finishWithReward();
      return;
    }
    confirmOpen = true;
    if (confirmRem) {
      confirmRem.textContent = `${Math.max(1, Math.ceil(durationSeconds - elapsedSec))}s`;
    }
    confirmModal?.classList.remove('hidden');
  });

  confirmStay?.addEventListener('click', () => {
    confirmOpen = false;
    lastFrameTs = performance.now();
    confirmModal?.classList.add('hidden');
  });

  confirmLeave?.addEventListener('click', () => {
    finishCancelled();
  });

  claimBtn?.addEventListener('click', () => {
    finishWithReward();
  });

  // Pre-seeded deterministic stars & floating orbs for 60fps canvas animation (zero GC churn!)
  const stars = Array.from({ length: 34 }, (_, i) => ({
    x: ((i * 97) % 360),
    y: ((i * 151) % 520),
    r: 1 + (i % 3) * 0.7,
    speed: 14 + (i % 5) * 10,
  }));

  const drawCommercialFrame = (t: number) => {
    if (!ctx || !canvas) return;
    const W = canvas.width;
    const H = canvas.height;
    const pct = Math.min(1, t / Math.max(1, durationSeconds));

    // 1. Background gradient
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, spot.bgTop);
    bg.addColorStop(1, spot.bgBottom);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 2. Drifting starfield
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (const s of stars) {
      const sy = (s.y + t * s.speed) % H;
      ctx.beginPath();
      ctx.arc(s.x, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Soft pulsing spotlight behind center stage
    const pulseR = 115 + Math.sin(t * 2.8) * 16;
    const rad = ctx.createRadialGradient(W * 0.5, H * 0.44, 12, W * 0.5, H * 0.44, pulseR);
    rad.addColorStop(0, `${spot.accent}55`);
    rad.addColorStop(0.6, `${spot.accentSoft}24`);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, W, H);

    // 4. Storyboard Acts (0-7s Hook, 7-17s Live Action Demo, 17-25s Climax, 25-30s End-Card)
    const act = t < 7 ? 1 : t < 17 ? 2 : t < 25 ? 3 : 4;

    if (act === 1) {
      const localT = t / 7;
      // Rotating orbital rings + dramatic game logo reveal
      ctx.save();
      ctx.translate(W * 0.5, H * 0.4);
      for (let ring = 0; ring < 3; ring++) {
        ctx.save();
        ctx.rotate(t * (ring % 2 === 0 ? 0.9 : -0.7) + ring);
        ctx.strokeStyle = ring === 1 ? spot.accent : 'rgba(243, 213, 141, 0.55)';
        ctx.lineWidth = ring === 1 ? 3 : 1.8;
        ctx.setLineDash([20, 12]);
        ctx.beginPath();
        ctx.arc(0, 0, 56 + ring * 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.setLineDash([]);
      ctx.font = '54px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(spot.iconGlyph, 0, Math.sin(t * 4) * 5);
      ctx.restore();

      // Studio tag + Hook headline
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(spot.studio.toUpperCase(), W * 0.5, H * 0.14);

      const scale = Math.min(1, 0.8 + localT * 0.4);
      ctx.save();
      ctx.translate(W * 0.5, H * 0.67);
      ctx.scale(scale, scale);
      ctx.fillStyle = '#fef3c7';
      ctx.font = '900 22px Georgia, serif';
      ctx.fillText(spot.title.toUpperCase(), 0, 0);
      ctx.fillStyle = spot.accent;
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.fillText(spot.hookLine, 0, 30);
      ctx.restore();
    } else if (act === 2) {
      const localT = t - 7;
      // Mini simulated mobile gameplay board (crystal grid / towers / orbital dash)
      const boardX = 48;
      const boardY = 104;
      const boardW = W - 96;
      const boardH = 264;
      ctx.fillStyle = 'rgba(7, 13, 30, 0.82)';
      ctx.strokeStyle = `${spot.accent}99`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(boardX, boardY, boardW, boardH, 16);
      ctx.fill();
      ctx.stroke();

      // Animated grid tiles & sweeping energy projectiles
      const cols = 5;
      const rows = 5;
      const cellW = (boardW - 28) / cols;
      const cellH = (boardH - 44) / rows;
      const colors = [spot.accent, spot.accentSoft, '#f59e0b', '#34d399', '#f472b6'];
      const pulseCol = Math.floor(localT * 2.2) % cols;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = boardX + 14 + c * cellW + cellW * 0.5;
          const cy = boardY + 22 + r * cellH + cellH * 0.5;
          const active = c === pulseCol;
          const sz = (active ? 18 : 14) + Math.sin(localT * 6 + r + c) * 1.6;
          ctx.fillStyle = colors[(r * 3 + c + Math.floor(localT)) % colors.length];
          ctx.globalAlpha = active ? 1 : 0.78;
          ctx.beginPath();
          ctx.roundRect(cx - sz * 0.5, cy - sz * 0.5, sz, sz, 5);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // Sweeping laser beam across active column
      const beamX = boardX + 14 + pulseCol * cellW + cellW * 0.5;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(beamX, boardY + boardH - 12);
      ctx.lineTo(beamX, boardY + 18);
      ctx.stroke();

      // Simulated tap finger indicator + live combo pill
      const fingerX = beamX + Math.sin(localT * 3) * 12;
      const fingerY = boardY + boardH - 22 + Math.abs(Math.sin(localT * 5)) * 10;
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(fingerX, fingerY - 8, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '24px serif';
      ctx.textAlign = 'center';
      ctx.fillText('👆', fingerX, fingerY + 4);

      const comboVal = 4 + Math.floor(localT * 1.6);
      ctx.fillStyle = '#fde68a';
      ctx.font = '900 18px system-ui, sans-serif';
      ctx.fillText(`COMBO x${comboVal}!`, W * 0.5, 76);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.fillText(spot.gameplayLine, W * 0.5, boardY + boardH + 34);
    } else if (act === 3) {
      const localT = t - 17;
      const shakeX = Math.sin(localT * 38) * 3.5;
      const shakeY = Math.cos(localT * 31) * 2.5;
      ctx.save();
      ctx.translate(W * 0.5 + shakeX, H * 0.42 + shakeY);

      // Exploding sun-burst rays
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + localT * 1.1;
        const len = 72 + Math.sin(localT * 8 + i) * 32;
        ctx.strokeStyle = i % 2 === 0 ? spot.accent : '#fde68a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * 26, Math.sin(ang) * 26);
        ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
        ctx.stroke();
      }

      // Boss / Relic core shatter effect
      ctx.fillStyle = spot.accentSoft;
      ctx.beginPath();
      ctx.arc(0, 0, 42 + Math.sin(localT * 9) * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '46px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(spot.iconGlyph, 0, 0);
      ctx.restore();

      ctx.fillStyle = '#fde68a';
      ctx.font = '900 19px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(spot.climaxLine, W * 0.5, H * 0.72);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.fillText('GRÁTIS PARA ANDROID • SEM CADASTRO', W * 0.5, H * 0.78);
    } else {
      // Act 4 (25s-30s): High-conversion Store End-Card
      const localT = t - 25;
      const cardW = 256;
      const cardH = 266;
      const cx = (W - cardW) * 0.5;
      const cy = 76;

      ctx.fillStyle = 'rgba(9, 15, 34, 0.9)';
      ctx.strokeStyle = '#f3d58d';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cardW, cardH, 20);
      ctx.fill();
      ctx.stroke();

      // App icon square
      const iconGrad = ctx.createLinearGradient(W * 0.5 - 38, cy + 24, W * 0.5 + 38, cy + 100);
      iconGrad.addColorStop(0, spot.accent);
      iconGrad.addColorStop(1, spot.accentSoft);
      ctx.fillStyle = iconGrad;
      ctx.beginPath();
      ctx.roundRect(W * 0.5 - 38, cy + 24, 76, 76, 18);
      ctx.fill();

      ctx.font = '40px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(spot.iconGlyph, W * 0.5, cy + 64);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 18px Georgia, serif';
      ctx.fillText(spot.title, W * 0.5, cy + 128);

      ctx.fillStyle = '#fbbf24';
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.fillText(`${spot.rating}  •  ${spot.downloads} downloads`, W * 0.5, cy + 156);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillText(spot.category, W * 0.5, cy + 180);

      // Pulsing end-card CTA pill inside video frame
      const btnPulse = 1 + Math.sin(localT * 6) * 0.04;
      ctx.save();
      ctx.translate(W * 0.5, cy + 224);
      ctx.scale(btnPulse, btnPulse);
      ctx.fillStyle = spot.accent;
      ctx.beginPath();
      ctx.roundRect(-88, -19, 176, 38, 999);
      ctx.fill();
      ctx.fillStyle = '#071022';
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.fillText(spot.ctaLabel, 0, 1);
      ctx.restore();
    }

    // Top-center subtle chapter progress dots
    const dotY = 26;
    for (let i = 1; i <= 4; i++) {
      ctx.fillStyle = i <= act ? '#f3d58d' : 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.roundRect(W * 0.5 - 48 + (i - 1) * 26, dotY, 18, 4, 2);
      ctx.fill();
    }

    // Bottom video caption strip
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, H - 28, W, 28);
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      rewardUnlocked
        ? 'Anúncio concluído! Toque em Resgatar para voltar à fase com +1 Vida.'
        : `Vídeo premiado • ${Math.round(pct * 100)}% assistido`,
      W * 0.5,
      H - 13
    );
  };

  const loop = (now: number) => {
    if (destroyed) return;
    const dt = Math.min(0.15, Math.max(0, (now - lastFrameTs) / 1000));
    lastFrameTs = now;

    if (!tabHidden && !confirmOpen && !rewardUnlocked) {
      elapsedSec = Math.min(durationSeconds, elapsedSec + dt);
    }

    const remaining = Math.max(0, durationSeconds - elapsedSec);
    const wholeRem = Math.ceil(remaining);
    const pct = Math.min(100, (elapsedSec / Math.max(1, durationSeconds)) * 100);

    if (progressFill) {
      progressFill.style.width = `${pct.toFixed(1)}%`;
    }

    if (wholeRem !== lastRenderedWholeSec) {
      lastRenderedWholeSec = wholeRem;
      if (countdownPill) {
        if (remaining <= 0) {
          countdownPill.textContent = '✓ Recompensa liberada!';
          countdownPill.classList.add('is-unlocked');
        } else {
          countdownPill.textContent = `Anúncio • ${formatAdClock(remaining)}`;
        }
      }
    }

    if (!rewardUnlocked && elapsedSec >= durationSeconds) {
      rewardUnlocked = true;
      stopAdAudio();
      // Play celebratory reward-unlocked chime if not muted
      playAdNote(523.25, 0.18, 0.055, 'triangle');
      window.setTimeout(() => playAdNote(659.25, 0.22, 0.055, 'triangle'), 95);
      window.setTimeout(() => playAdNote(783.99, 0.28, 0.06, 'triangle'), 190);
      rewardBanner?.classList.remove('hidden');
      closeBtn?.classList.add('is-ready');
      confirmModal?.classList.add('hidden');
      confirmOpen = false;
    }

    drawCommercialFrame(elapsedSec);
    rafId = window.requestAnimationFrame(loop);
  };

  startAdAudio();
  rafId = window.requestAnimationFrame(loop);

  return cleanup;
}
