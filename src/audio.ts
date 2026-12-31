// Epic Mythological Layered Audio Engine, AudioCueRegistry & SoundDirector for ArkaGod (Android)
// Features: 3-layer tactile synthesis (transient + material body + controlled short tail),
// organic pitch/detune variation & rotation, music ducking (-4dB..-6dB / 0.4s),
// per-category mixer buses (sfx, boss, ui, music), polyphony limits & anti-spam cooldowns!

import audioCuesJson from './data/audioCues.json';

export type AudioCategory = 'sfx' | 'boss' | 'ui' | 'music';

export type MusicMode = 'ambient' | 'sub_boss' | 'final_boss';

export function getMusicTempoMs(mode: MusicMode, hpRatio = 1): number {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(hpRatio) ? hpRatio : 1));
  if (mode === 'final_boss') {
    return clamped <= 0.5 ? 168 : 185;
  }
  if (mode === 'sub_boss') {
    return clamped <= 0.45 ? 200 : 225;
  }
  return 340;
}

export type BlockAudioMaterial = 'stone' | 'crystal' | 'gold' | 'explosive';

export interface AudioDuckingSpec {
  amountDb: number;
  durationSec: number;
}

export interface AudioCueSpec {
  channel: AudioCategory;
  priority: number;
  volumeDb: number;
  pitchJitter: number;
  detuneCents: number;
  cooldownMs: number;
  maxVoices: number;
  variations: number;
  durationMs: number;
  ducking: AudioDuckingSpec | null;
  assetPath: string | null;
}

export type AudioCueId = keyof typeof audioCuesJson.audioCues;

export const AUDIO_CUE_REGISTRY: Record<AudioCueId, AudioCueSpec> =
  audioCuesJson.audioCues as Record<AudioCueId, AudioCueSpec>;

export const AUDIO_CATEGORY_CONFIG: Record<
  AudioCategory,
  { defaultGain: number; maxVoices: number }
> = audioCuesJson.categories as Record<AudioCategory, { defaultGain: number; maxVoices: number }>;

const PENTATONIC_SUBTLE_RATIOS = [1, 1.06, 1.125, 1.19, 1.25, 1.335, 1.41, 1.5];

export function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

interface ActiveVoiceEntry {
  cueId: AudioCueId;
  channel: AudioCategory;
  priority: number;
  expiresAtMs: number;
}

export interface CueAcquisitionResult {
  allowed: boolean;
  variationIndex: number;
  pitchScale: number;
  detuneCents: number;
  gain: number;
  ducking: AudioDuckingSpec | null;
  spec: AudioCueSpec;
}

/**
 * Pure, deterministic SoundDirector voice pool, anti-spam cooldown, variation rotation,
 * and music ducking state manager (easily testable in Node & headless CI!).
 */
export class SoundDirectorCore {
  private lastTriggeredMs: Partial<Record<AudioCueId, number>> = {};
  private variationCursor: Partial<Record<AudioCueId, number>> = {};
  private activeVoices: ActiveVoiceEntry[] = [];
  private categoryVolumes: Record<AudioCategory, number> = {
    sfx: AUDIO_CATEGORY_CONFIG.sfx.defaultGain,
    boss: AUDIO_CATEGORY_CONFIG.boss.defaultGain,
    ui: AUDIO_CATEGORY_CONFIG.ui.defaultGain,
    music: AUDIO_CATEGORY_CONFIG.music.defaultGain,
  };
  private muted = false;
  private sfxEnabled = true;
  private musicEnabled = true;
  private activeDuckDb = 0;
  private duckExpiresAtMs = 0;

  public reset(): void {
    this.lastTriggeredMs = {};
    this.variationCursor = {};
    this.activeVoices = [];
    this.activeDuckDb = 0;
    this.duckExpiresAtMs = 0;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public configure(sfxEnabled: boolean, musicEnabled: boolean): void {
    this.sfxEnabled = sfxEnabled;
    this.musicEnabled = musicEnabled;
  }

  public isSfxEnabled(): boolean {
    return !this.muted && this.sfxEnabled;
  }

  public isMusicEnabled(): boolean {
    return !this.muted && this.musicEnabled;
  }

  public setCategoryVolume(category: AudioCategory, volume: number): void {
    this.categoryVolumes[category] = Math.max(0, Math.min(1.5, volume));
  }

  public getCategoryVolume(category: AudioCategory): number {
    return this.muted ? 0 : this.categoryVolumes[category];
  }

  public getDuckingState(nowMs: number): { active: boolean; amountDb: number; linearGain: number } {
    if (nowMs >= this.duckExpiresAtMs || this.activeDuckDb === 0) {
      return { active: false, amountDb: 0, linearGain: 1 };
    }
    return {
      active: true,
      amountDb: this.activeDuckDb,
      linearGain: dbToGain(this.activeDuckDb),
    };
  }

  public getActiveVoiceCount(cueId?: AudioCueId, nowMs = Date.now()): number {
    this.pruneExpiredVoices(nowMs);
    if (!cueId) return this.activeVoices.length;
    return this.activeVoices.filter((v) => v.cueId === cueId).length;
  }

  private pruneExpiredVoices(nowMs: number): void {
    this.activeVoices = this.activeVoices.filter((v) => v.expiresAtMs > nowMs);
  }

  /**
   * Acquires a voice slot for `cueId` enforcing:
   * 1) Mute / category enable checks
   * 2) Per-cue anti-spam `cooldownMs`
   * 3) Per-cue `maxVoices` AND per-channel polyphony limit (with priority stealing for higher-priority cues!)
   * 4) Variation rotation + organic `pitchJitter` & `detuneCents`
   * 5) Music ducking window registration (`-4 dB` to `-6 dB`)
   */
  public acquireCue(
    cueId: AudioCueId,
    nowMs = Date.now(),
    rng: () => number = Math.random
  ): CueAcquisitionResult {
    const spec = AUDIO_CUE_REGISTRY[cueId];
    const denied: CueAcquisitionResult = {
      allowed: false,
      variationIndex: 0,
      pitchScale: 1,
      detuneCents: 0,
      gain: 0,
      ducking: null,
      spec,
    };

    if (this.muted) return denied;
    if (spec.channel === 'music' ? !this.musicEnabled : !this.sfxEnabled) {
      return denied;
    }

    this.pruneExpiredVoices(nowMs);

    // 1. Per-cue anti-spam cooldown check (crucial for 1-hit CCD bosses & rapid multi-ball collisions)
    const lastMs = this.lastTriggeredMs[cueId];
    if (lastMs !== undefined && nowMs - lastMs < spec.cooldownMs) {
      return denied;
    }

    // 2. Per-cue voice cap
    const cueVoices = this.activeVoices.filter((v) => v.cueId === cueId);
    if (cueVoices.length >= spec.maxVoices) {
      return denied;
    }

    // 3. Shared brick-break burst cap (max 4 simultaneous brick impacts across stone/crystal/gold!)
    const isBrickBreak =
      cueId === 'block_break_stone' ||
      cueId === 'block_break_crystal' ||
      cueId === 'block_break_gold';
    if (isBrickBreak) {
      const brickVoices = this.activeVoices.filter(
        (v) =>
          v.cueId === 'block_break_stone' ||
          v.cueId === 'block_break_crystal' ||
          v.cueId === 'block_break_gold'
      );
      if (brickVoices.length >= 4) {
        return denied;
      }
    }

    // 4. Channel polyphony limit with priority stealing (high-priority boss/power cues evict lower priority)
    const chanCap = AUDIO_CATEGORY_CONFIG[spec.channel].maxVoices;
    const chanVoices = this.activeVoices.filter((v) => v.channel === spec.channel);
    if (chanVoices.length >= chanCap) {
      let lowestIdx = -1;
      let lowestPrio = spec.priority;
      for (let i = 0; i < this.activeVoices.length; i++) {
        const v = this.activeVoices[i];
        if (v.channel === spec.channel && v.priority < lowestPrio) {
          lowestPrio = v.priority;
          lowestIdx = i;
        }
      }
      if (lowestIdx === -1) {
        return denied;
      }
      this.activeVoices.splice(lowestIdx, 1);
    }

    // Register voice & update cooldown
    this.lastTriggeredMs[cueId] = nowMs;
    this.activeVoices.push({
      cueId,
      channel: spec.channel,
      priority: spec.priority,
      expiresAtMs: nowMs + spec.durationMs,
    });

    // Variation rotation (eliminates machine-gun repetition!)
    const prevVar = this.variationCursor[cueId] ?? -1;
    const variationIndex = (prevVar + 1) % Math.max(1, spec.variations);
    this.variationCursor[cueId] = variationIndex;

    // Organic micro-pitch & detune jitter (±3%..±7%)
    const pitchScale = 1 + (rng() * 2 - 1) * spec.pitchJitter;
    const detuneCents = (rng() * 2 - 1) * spec.detuneCents;
    const gain = dbToGain(spec.volumeDb) * this.categoryVolumes[spec.channel];

    // Apply music ducking if configured on this cue
    if (spec.ducking) {
      const newExpire = nowMs + Math.round(spec.ducking.durationSec * 1000);
      if (nowMs >= this.duckExpiresAtMs || spec.ducking.amountDb < this.activeDuckDb) {
        this.activeDuckDb = spec.ducking.amountDb;
      }
      this.duckExpiresAtMs = Math.max(this.duckExpiresAtMs, newExpire);
    }

    return {
      allowed: true,
      variationIndex,
      pitchScale,
      detuneCents,
      gain,
      ducking: spec.ducking,
      spec,
    };
  }
}

export class SoundEngine {
  public readonly core = new SoundDirectorCore();

  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private categoryGains: Partial<Record<AudioCategory, GainNode>> = {};
  private musicDuckGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicMode: MusicMode = 'ambient';
  private musicHpRatio = 1;
  private musicStepMs = 340;
  private sharedNoiseBuffer: AudioBuffer | null = null;
  private iosSessionPrimed = false;
  private silentHtmlAudio: HTMLAudioElement | null = null;
  private listenersAttached = false;

  constructor() {
    this.attachBrowserUnlockListeners();
  }

  /**
   * iOS Safari Web Audio fix:
   * 1) Sets `navigator.audioSession.type = 'playback'` (iOS 17+) so sound works even with the physical silent switch ON.
   * 2) Plays a tiny silent WAV `<audio playsinline>` once inside a user gesture (iOS 15/16 AVAudioSession fallback).
   * 3) Listens globally on `touchstart`/`touchend`/`pointerdown`/`click` and `visibilitychange` to recover
   *    from Safari's `'suspended'` and iOS-only `'interrupted'` AudioContext states!
   */
  private activateIosPlaybackSession(): void {
    if (typeof window === 'undefined') return;
    try {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession && nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Ignore unsupported audioSession environments
    }

    if (this.iosSessionPrimed || typeof Audio === 'undefined') return;
    try {
      if (!this.silentHtmlAudio) {
        // Minimal valid 44-byte silent PCM WAV (1 sample, 8kHz, 8-bit)
        const el = new Audio(
          'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA'
        );
        el.setAttribute('playsinline', 'true');
        el.volume = 0.01;
        this.silentHtmlAudio = el;
      }
      const p = this.silentHtmlAudio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          this.iosSessionPrimed = true;
        }).catch(() => undefined);
      } else {
        this.iosSessionPrimed = true;
      }
    } catch {
      // Ignore autoplay blocks until next gesture
    }
  }

  private playSilentWebAudioKick(ctx: AudioContext): void {
    try {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Ignore if context is closed
    }
  }

  private attachBrowserUnlockListeners(): void {
    if (this.listenersAttached || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    this.listenersAttached = true;

    const onUserGesture = () => {
      const state = (this.ctx?.state as string | undefined) ?? 'uninitialized';
      if (!this.ctx || state !== 'running' || !this.iosSessionPrimed) {
        this.unlock();
      }
    };

    const gestureEvents: Array<keyof WindowEventMap> = [
      'touchstart',
      'touchend',
      'pointerdown',
      'click',
      'keydown',
    ];
    for (const evt of gestureEvents) {
      window.addEventListener(evt, onUserGesture, { capture: true, passive: true });
    }

    const onResumePage = () => {
      if (document.visibilityState === 'hidden') return;
      if (this.ctx && (this.ctx.state as string) !== 'running' && this.ctx.state !== 'closed') {
        void this.ctx.resume().catch(() => undefined);
      }
    };
    document.addEventListener('visibilitychange', onResumePage);
    window.addEventListener('pageshow', onResumePage);
  }

  /**
   * Reuses ONE pre-generated 1.0s white-noise AudioBuffer across all SFX & boss drums.
   * Eliminates per-hit AudioBuffer allocations & 15,000x Math.pow loops on the main thread!
   */
  private getSharedNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.sharedNoiseBuffer && this.sharedNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.sharedNoiseBuffer;
    }
    const len = Math.max(4096, Math.floor(ctx.sampleRate * 1.0));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    this.sharedNoiseBuffer = buf;
    return buf;
  }

  private ensureAudioGraph(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.ctx.onstatechange = () => {
        if (this.ctx && this.ctx.state === 'running') {
          this.syncBusGains();
          if (this.core.isMusicEnabled() && this.musicTimer === null) {
            this.startMusic();
          }
        }
      };

      // Gentle mobile speaker limiter/compressor so stacked mythological layers stay punchy & clean!
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 12;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.core.isMuted() ? 0 : 0.92;
      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      for (const cat of ['sfx', 'boss', 'ui', 'music'] as AudioCategory[]) {
        const g = this.ctx.createGain();
        g.gain.value = this.core.getCategoryVolume(cat);
        if (cat === 'music') {
          this.musicDuckGain = this.ctx.createGain();
          this.musicDuckGain.gain.value = 1;
          g.connect(this.musicDuckGain);
          this.musicDuckGain.connect(this.masterGain);
        } else {
          g.connect(this.masterGain);
        }
        this.categoryGains[cat] = g;
      }
    }
    // iOS Safari uses both `'suspended'` and WebKit-specific `'interrupted'` states!
    if ((this.ctx.state as string) !== 'running' && this.ctx.state !== 'closed') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private getBus(channel: AudioCategory): AudioNode | null {
    const ctx = this.ensureAudioGraph();
    if (!ctx) return null;
    return this.categoryGains[channel] ?? this.masterGain ?? ctx.destination;
  }

  public configure(sfx: boolean, music: boolean): void {
    this.core.configure(sfx, music);
    this.syncBusGains();
    if (!music) {
      this.stopMusic();
    } else if (this.ctx && this.ctx.state === 'running' && this.musicTimer === null) {
      this.startMusic();
    }
  }

  public setMuted(muted: boolean): void {
    this.core.setMuted(muted);
    this.syncBusGains();
    if (muted) {
      this.stopMusic();
    }
  }

  public setCategoryVolume(category: AudioCategory, volume: number): void {
    this.core.setCategoryVolume(category, volume);
    this.syncBusGains();
  }

  private syncBusGains(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.core.isMuted() ? 0 : 0.92, now, 0.015);
    for (const cat of ['sfx', 'boss', 'ui', 'music'] as AudioCategory[]) {
      const bus = this.categoryGains[cat];
      if (!bus) continue;
      const enabled = cat === 'music' ? this.core.isMusicEnabled() : this.core.isSfxEnabled();
      bus.gain.setTargetAtTime(enabled ? this.core.getCategoryVolume(cat) : 0, now, 0.015);
    }
  }

  private applyMusicDucking(duck: AudioDuckingSpec | null): void {
    if (!duck || !this.ctx || !this.musicDuckGain) return;
    const now = this.ctx.currentTime;
    const targetGain = Math.max(0.45, Math.min(1.0, dbToGain(duck.amountDb)));
    const holdEnd = now + Math.max(0.16, duck.durationSec * 0.55);
    const releaseEnd = now + Math.max(0.32, duck.durationSec);
    const curVal = Math.max(0.45, Math.min(1.0, this.musicDuckGain.gain.value || 1.0));
    this.musicDuckGain.gain.cancelScheduledValues(now);
    this.musicDuckGain.gain.setValueAtTime(curVal, now);
    this.musicDuckGain.gain.linearRampToValueAtTime(targetGain, now + 0.035);
    this.musicDuckGain.gain.setValueAtTime(targetGain, holdEnd);
    this.musicDuckGain.gain.linearRampToValueAtTime(1.0, releaseEnd);
  }

  public unlock(): void {
    this.activateIosPlaybackSession();
    const ctx = this.ensureAudioGraph();
    if (!ctx) return;

    if ((ctx.state as string) !== 'running' && ctx.state !== 'closed') {
      void ctx.resume().then(() => {
        this.syncBusGains();
        if (this.core.isMusicEnabled() && this.musicTimer === null) {
          this.startMusic();
        }
      }).catch(() => undefined);
    }
    this.playSilentWebAudioKick(ctx);
    this.syncBusGains();

    if (this.core.isMusicEnabled() && this.musicTimer === null) {
      this.startMusic();
    }
  }

  public getMusicMode(): MusicMode {
    return this.musicMode;
  }

  public setMusicMode(mode: MusicMode, hpRatio = 1): void {
    const clampedHp = Math.max(0, Math.min(1, Number.isFinite(hpRatio) ? hpRatio : 1));
    const nextStepMs = getMusicTempoMs(mode, clampedHp);
    const modeChanged = this.musicMode !== mode;
    const tempoChanged = this.musicStepMs !== nextStepMs;

    this.musicMode = mode;
    this.musicHpRatio = clampedHp;
    this.musicStepMs = nextStepMs;

    if (modeChanged) {
      this.musicStep = 0;
    }

    // Avoid creating AudioContext before the first user gesture (critical on iOS Safari!).
    // If already unlocked, apply immediately; otherwise the first touch/click will start this exact mode!
    const ctx = this.ctx;
    if (ctx && this.musicDuckGain) {
      this.musicDuckGain.gain.cancelScheduledValues(ctx.currentTime);
      this.musicDuckGain.gain.setValueAtTime(1.0, ctx.currentTime);
    }

    if ((modeChanged || tempoChanged) && this.musicTimer !== null) {
      this.stopMusic();
      this.startMusic();
    } else if (ctx && this.core.isMusicEnabled() && this.musicTimer === null) {
      this.startMusic();
    }
  }

  public setMusicIntensity(hpRatio: number): void {
    const clampedHp = Math.max(0, Math.min(1, Number.isFinite(hpRatio) ? hpRatio : 1));
    this.musicHpRatio = clampedHp;
    const nextStepMs = getMusicTempoMs(this.musicMode, clampedHp);
    if (nextStepMs !== this.musicStepMs) {
      this.musicStepMs = nextStepMs;
      if (this.musicTimer !== null) {
        this.stopMusic();
        this.startMusic();
      }
    }
  }

  public startMusic(): void {
    if (!this.core.isMusicEnabled() || !this.ctx || this.musicTimer !== null) return;
    this.musicStepMs = getMusicTempoMs(this.musicMode, this.musicHpRatio);
    this.musicTimer = window.setInterval(() => {
      if (!this.core.isMusicEnabled() || !this.ctx || this.ctx.state !== 'running') return;
      const bus = this.getBus('music');
      if (!bus) return;
      const now = this.ctx.currentTime;

      if (this.musicMode === 'final_boss') {
        this.playFinalBossMusicStep(this.ctx, bus, now);
      } else if (this.musicMode === 'sub_boss') {
        this.playSubBossMusicStep(this.ctx, bus, now);
      } else {
        this.playAmbientMusicStep(this.ctx, bus, now);
      }

      this.musicStep++;
    }, this.musicStepMs);
  }

  private playFilteredMusicNote(
    ctx: AudioContext,
    bus: AudioNode,
    now: number,
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
    filterHz: number,
    attack = 0.012,
    detuneCents = 0
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(28, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(28, freqEnd), now + duration);
    }
    if (detuneCents !== 0) {
      osc.detune.setValueAtTime(detuneCents, now);
    }
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterHz, now);
    filter.Q.value = 1.1;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playMusicDrumNoise(
    ctx: AudioContext,
    bus: AudioNode,
    now: number,
    duration: number,
    peakGain: number,
    filterHz: number,
    filterType: BiquadFilterType = 'bandpass'
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getSharedNoiseBuffer(ctx);
    src.loop = duration > 0.85;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterHz, now);
    filter.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0001, peakGain), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.02, duration));
    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    src.start(now);
    src.stop(now + duration + 0.015);
  }

  private playAmbientMusicStep(ctx: AudioContext, bus: AudioNode, now: number): void {
    // Restrained, atmospheric dark-Aeolian Greek lyre + deep temple drone (leaves full headroom for SFX!)
    const notes = [220, 261.63, 329.63, 392, 329.63, 293.66, 261.63, 246.94];
    const bass = [110, 110, 87.31, 87.31, 98, 98, 82.41, 82.41];
    const idx = this.musicStep % notes.length;
    const noteFreq = notes[idx];

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(noteFreq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.026, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + 0.44);

    if (this.musicStep % 2 === 0) {
      const bIdx = Math.floor(this.musicStep / 2) % bass.length;
      const bOsc = ctx.createOscillator();
      const bGain = ctx.createGain();
      bOsc.type = 'sine';
      bOsc.frequency.setValueAtTime(bass[bIdx], now);
      bGain.gain.setValueAtTime(0.0001, now);
      bGain.gain.linearRampToValueAtTime(0.032, now + 0.08);
      bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
      bOsc.connect(bGain);
      bGain.connect(bus);
      bOsc.start(now);
      bOsc.stop(now + 0.85);
    }
  }

  private playSubBossMusicStep(ctx: AudioContext, bus: AudioNode, now: number): void {
    // Tense D-Phrygian Sub-Boss theme: mobile-audible war timpani + brooding dark strings ostinato + eerie half-step dread!
    const step = this.musicStep % 16;
    const urgent = this.musicHpRatio <= 0.45;
    const ostinato = [
      146.83, 146.83, 155.56, 146.83, 174.61, 146.83, 155.56, 130.81,
      146.83, 146.83, 155.56, 174.61, 196.0, 174.61, 155.56, 130.81,
    ];
    const bassPedal = [146.83, 155.56, 130.81, 138.59];

    // 1. Driving War Timpani / Heartbeat Pulse (upper-bass punch audible on tablet/phone speakers!)
    if (step === 0 || step === 3 || step === 6 || step === 8 || step === 10 || step === 14) {
      const strong = step === 0 || step === 8;
      this.playFilteredMusicNote(
        ctx,
        bus,
        now,
        strong ? 168 : 138,
        66,
        strong ? 0.24 : 0.18,
        'triangle',
        strong ? 0.135 : 0.09,
        420,
        0.004
      );
      if (strong) {
        this.playMusicDrumNoise(ctx, bus, now, 0.08, 0.055, 520, 'bandpass');
      }
    }

    // 2. Dark Plucked Phrygian Ostinato Strings (crisp presence over mobile speakers)
    const ostFreq = ostinato[step];
    const accent = step % 4 === 0 ? 1.3 : 0.95;
    this.playFilteredMusicNote(
      ctx,
      bus,
      now,
      ostFreq * 2,
      ostFreq * 1.994,
      0.2,
      'sawtooth',
      0.052 * accent,
      urgent ? 1550 : 1220,
      0.007
    );

    // 3. Brooding Low Brass/Drone Pedal every 4 steps
    if (step % 4 === 0) {
      const bFreq = bassPedal[Math.floor(this.musicStep / 4) % bassPedal.length];
      this.playFilteredMusicNote(ctx, bus, now, bFreq, bFreq, 0.82, 'sawtooth', 0.058, 520, 0.025);
    }

    // 4. Crisp Tension Rim Tick on offbeats + Eerie High Phrygian Accent
    if (step % 2 === 1) {
      this.playMusicDrumNoise(ctx, bus, now, 0.036, urgent ? 0.038 : 0.026, 2200, 'bandpass');
    }
    if (step === 2 || step === 12) {
      const highFreq = step === 2 ? 622.25 : 587.33;
      this.playFilteredMusicNote(
        ctx,
        bus,
        now,
        highFreq,
        highFreq * 0.994,
        0.38,
        'triangle',
        urgent ? 0.048 : 0.036,
        1900,
        0.018
      );
    }
  }

  private playFinalBossMusicStep(ctx: AudioContext, bus: AudioNode, now: number): void {
    // Monumental Final Boss Climax Theme (Zeus / Marduk / Archon Solis):
    // Double-time war drums + menacing detuned low brass + urgent storm ostinato + ominous horn swell!
    const step = this.musicStep % 16;
    const phase2 = this.musicHpRatio <= 0.5;
    const stormArp = [
      293.66, 440.0, 466.16, 440.0, 349.23, 311.13, 293.66, 277.18,
      293.66, 440.0, 523.25, 466.16, 440.0, 392.0, 349.23, 311.13,
    ];
    const brassRoots = [146.83, 155.56, 130.81, 110.0];

    // 1. Relentless War Timpani Kick + Battle Snare (punchy mid-bass for phone/tablet speakers!)
    if (step === 0 || step === 2 || step === 6 || step === 8 || step === 10 || (phase2 && step === 13)) {
      const heavy = step === 0 || step === 8;
      this.playFilteredMusicNote(
        ctx,
        bus,
        now,
        heavy ? 182 : 148,
        62,
        heavy ? 0.22 : 0.16,
        'triangle',
        heavy ? 0.155 : 0.105,
        460,
        0.004
      );
    }
    if (step === 4 || step === 12 || step === 15) {
      const isFill = step === 15;
      this.playMusicDrumNoise(
        ctx,
        bus,
        now,
        isFill ? 0.07 : 0.11,
        isFill ? 0.055 : 0.078,
        isFill ? 1750 : 1200,
        'bandpass'
      );
      this.playFilteredMusicNote(ctx, bus, now, 210, 96, 0.095, 'triangle', 0.068, 560, 0.003);
    }

    // 2. Menacing Detuned Low Brass Swell every 4 steps
    if (step % 4 === 0) {
      const root = brassRoots[Math.floor(this.musicStep / 4) % brassRoots.length];
      this.playFilteredMusicNote(ctx, bus, now, root, root, 0.72, 'sawtooth', 0.068, 680, 0.028, -7);
      this.playFilteredMusicNote(ctx, bus, now, root, root, 0.72, 'sawtooth', 0.06, 680, 0.028, 7);
    }

    // 3. Urgent Storm Ostinato Arpeggio
    const arpFreq = stormArp[step];
    const arpAmp = step % 4 === 0 ? 0.062 : 0.045;
    this.playFilteredMusicNote(
      ctx,
      bus,
      now,
      arpFreq,
      arpFreq,
      0.165,
      'sawtooth',
      arpAmp,
      phase2 ? 1850 : 1450,
      0.006
    );

    // 4. Dark Horn Tritone Tension Swell every 8 steps (intensifies in Phase 2!)
    if (step === 0 || step === 8) {
      const lead = step === 0 ? 440.0 : 466.16;
      this.playFilteredMusicNote(ctx, bus, now, lead, lead * 1.003, 0.68, 'triangle', 0.054, 1650, 0.045);
      if (phase2) {
        this.playFilteredMusicNote(
          ctx,
          bus,
          now,
          lead * 2,
          lead * 1.99,
          0.54,
          'sine',
          0.036,
          2300,
          0.04
        );
      }
    }
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  // =========================================================================
  // LOW-LEVEL LAYERED SYNTHESIS PRIMITIVES (Transient + Body + Tight Tail)
  // =========================================================================

  private playTone(
    channel: AudioCategory,
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    detuneCents = 0,
    attack = 0.006
  ): void {
    const ctx = this.ensureAudioGraph();
    const bus = this.getBus(channel);
    if (!ctx || !bus || volume <= 0.0005) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, freqStart), now);
    if (detuneCents !== 0) {
      osc.detune.setValueAtTime(detuneCents, now);
    }
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.min(0.42, volume), now + Math.min(attack, duration * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  private playNoise(
    channel: AudioCategory,
    duration: number,
    volume: number,
    filterFreq: number,
    filterType: BiquadFilterType = 'bandpass',
    q = 1.4,
    delay = 0,
    decayExp = 1.8
  ): void {
    const ctx = this.ensureAudioGraph();
    const bus = this.getBus(channel);
    if (!ctx || !bus || volume <= 0.0005) return;

    const src = ctx.createBufferSource();
    src.buffer = this.getSharedNoiseBuffer(ctx);
    src.loop = duration > 0.85;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = Math.max(60, Math.min(14000, filterFreq));
    filter.Q.value = q;

    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    const clampedDur = Math.max(0.02, duration);
    const peak = Math.min(0.4, volume);
    gain.gain.setValueAtTime(peak, now);
    // Shape decay curve via native audio-thread midpoint ramp (zero JS sample loops!)
    if (decayExp > 1.3 && clampedDur >= 0.06) {
      const midVal = Math.max(0.0002, peak * Math.pow(0.5, decayExp));
      gain.gain.exponentialRampToValueAtTime(midVal, now + clampedDur * 0.45);
    }
    gain.gain.exponentialRampToValueAtTime(0.0001, now + clampedDur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    src.start(now);
    src.stop(now + clampedDur + 0.02);
  }

  private acquire(cueId: AudioCueId): CueAcquisitionResult {
    const res = this.core.acquireCue(cueId, Date.now());
    if (res.allowed && res.ducking) {
      this.applyMusicDucking(res.ducking);
    }
    return res;
  }

  // =========================================================================
  // 1. TACTILE BALL COLLISIONS (Paddle, Wall, Stone/Crystal/Gold, Obsidian)
  // =========================================================================

  /**
   * Classic Greek Aegis Paddle Hit:
   * - Center (`|offset| < 0.35`): crisp dry wood/bronze snap + warm mid body
   * - Edges (`|offset| -> 1.0`): brighter metallic bronze rim resonance!
   */
  public onPaddleHit(hitOffsetNormalized = 0): void {
    const acq = this.acquire('paddle_hit');
    if (!acq.allowed) return;

    const edgeAmt = Math.min(1, Math.abs(hitOffsetNormalized));
    const varFreqs = [1.0, 1.03, 0.97][acq.variationIndex] ?? 1.0;
    const p = acq.pitchScale * varFreqs;
    const g = acq.gain;

    // Layer 1: Dry tactile impact click transient
    this.playNoise('sfx', 0.024, g * 0.24, 1650 + edgeAmt * 1100, 'bandpass', 2.0, 0, 2.6);
    // Layer 2: Warm polished wood/bronze body
    const bodyBase = (195 + edgeAmt * 72) * p;
    this.playTone('sfx', bodyBase * 1.15, bodyBase * 0.82, 0.085, 'triangle', g * 0.34, 0, acq.detuneCents, 0.003);
    // Layer 3: Subtle bronze edge ring (brighter toward paddle tips)
    const rimFreq = (520 + edgeAmt * 290) * p;
    this.playTone('sfx', rimFreq, rimFreq * 0.88, 0.075, 'sine', g * (0.12 + edgeAmt * 0.12), 0.004, acq.detuneCents);
  }

  public onWallHit(): void {
    const acq = this.acquire('wall_hit');
    if (!acq.allowed) return;
    const p = acq.pitchScale;
    const g = acq.gain;
    this.playNoise('sfx', 0.018, g * 0.18, 920 * p, 'bandpass', 1.8, 0, 2.8);
    this.playTone('sfx', 185 * p, 128 * p, 0.055, 'sine', g * 0.28, 0, acq.detuneCents, 0.003);
  }

  /**
   * Layered Material Brick Break (stone / crystal / gold / explosive):
   * - Subtle combo harmonic progression capped cleanly so high combos never turn shrill!
   */
  public onBlockBreak(material: BlockAudioMaterial, combo = 0): void {
    if (material === 'explosive') {
      this.onExplosion();
      return;
    }
    const cueId: AudioCueId =
      material === 'crystal'
        ? 'block_break_crystal'
        : material === 'gold'
          ? 'block_break_gold'
          : 'block_break_stone';
    const acq = this.acquire(cueId);
    if (!acq.allowed) return;

    const comboRatio =
      PENTATONIC_SUBTLE_RATIOS[Math.min(Math.max(0, combo), PENTATONIC_SUBTLE_RATIOS.length - 1)];
    const varShift = [1.0, 1.035, 0.965, 1.015][acq.variationIndex] ?? 1.0;
    const p = acq.pitchScale * varShift;
    const g = acq.gain;

    if (material === 'crystal') {
      // Layer 1: Crisp crystalline glass crack transient
      this.playNoise('sfx', 0.032, g * 0.22, 3400 * p, 'highpass', 1.2, 0, 2.4);
      // Layer 2: Sparkling crystalline harmonic pair (capped < 1650 Hz to prevent ear fatigue!)
      const f = Math.min(980, 560 * comboRatio * p);
      this.playTone('sfx', f, f * 1.12, 0.115, 'sine', g * 0.28, 0, acq.detuneCents, 0.003);
      // Layer 3: Controlled crystalline shimmer overtone
      this.playTone('sfx', Math.min(1650, f * 1.5), Math.min(1550, f * 1.38), 0.13, 'triangle', g * 0.14, 0.012, -acq.detuneCents);
    } else if (material === 'gold') {
      // Layer 1: Metallic gilded snap transient
      this.playNoise('sfx', 0.028, g * 0.2, 2200 * p, 'bandpass', 2.2, 0, 2.3);
      // Layer 2: Warm rich antique-gold chime body
      const f = Math.min(780, 410 * comboRatio * p);
      this.playTone('sfx', f, f * 1.06, 0.13, 'triangle', g * 0.3, 0, acq.detuneCents, 0.003);
      // Layer 3: Inharmonic gilded bronze overtone tail
      this.playTone('sfx', Math.min(1480, f * 1.98), Math.min(1380, f * 1.85), 0.145, 'sine', g * 0.15, 0.01, acq.detuneCents * 1.3);
    } else {
      // Stone / marble: crisp granite crunch + warm mid knock + subtle combo harmonic
      this.playNoise('sfx', 0.055, g * 0.3, 1280 * p, 'bandpass', 1.3, 0, 2.0);
      const f = Math.min(640, 290 * comboRatio * p);
      this.playTone('sfx', f * 1.12, f * 0.68, 0.095, 'triangle', g * 0.3, 0, acq.detuneCents, 0.003);
      // Subtle combo overtone (adds musical reward without harshness)
      if (combo > 0) {
        this.playTone('sfx', Math.min(1180, f * 1.5), Math.min(1120, f * 1.42), 0.085, 'sine', g * 0.12, 0.01, -acq.detuneCents);
      }
    }
  }

  public onBlockArmorHit(): void {
    const acq = this.acquire('block_armor_hit');
    if (!acq.allowed) return;
    const p = acq.pitchScale * ([1.0, 0.96, 1.04][acq.variationIndex] ?? 1.0);
    const g = acq.gain;
    // Heavy stone/bronze armor knock (transient + dull metallic core)
    this.playNoise('sfx', 0.032, g * 0.22, 950 * p, 'bandpass', 1.7, 0, 2.2);
    this.playTone('sfx', 178 * p, 118 * p, 0.1, 'triangle', g * 0.32, 0, acq.detuneCents, 0.003);
    this.playTone('sfx', 440 * p, 355 * p, 0.085, 'sine', g * 0.16, 0.005, -acq.detuneCents);
  }

  /**
   * Unbreakable Obsidian / Total-Repulsion Block:
   * Clean, deep metallic "CLANG" — short and unmistakably distinct from destructible blocks!
   */
  public onUnbreakableClang(): void {
    const acq = this.acquire('block_unbreakable_clang');
    if (!acq.allowed) return;
    const p = acq.pitchScale * ([1.0, 1.03, 0.97][acq.variationIndex] ?? 1.0);
    const g = acq.gain;
    // Layer 1: Sharp steel strike transient
    this.playNoise('sfx', 0.022, g * 0.25, 2900 * p, 'bandpass', 3.0, 0, 2.8);
    // Layer 2: Deep forged anvil fundamental (low-mid bronze-iron clang)
    this.playTone('sfx', 285 * p, 248 * p, 0.135, 'triangle', g * 0.32, 0, acq.detuneCents, 0.002);
    // Layer 3: Inharmonic metallic clang overtone pair (ratio ~2.76 gives true forged metal ring!)
    this.playTone('sfx', 785 * p, 720 * p, 0.125, 'sine', g * 0.2, 0.002, acq.detuneCents * 1.4, 0.002);
    this.playTone('sfx', 1140 * p, 1020 * p, 0.095, 'sine', g * 0.1, 0.004, -acq.detuneCents);
  }

  // =========================================================================
  // 2. SOLID BOSS / SUB-BOSS COLLISIONS & ENTRANCES
  // =========================================================================

  /**
   * Solid Boss / Sub-Boss Hit (strictly 85ms cooldown aligned with 1-hit Swept CCD!):
   * Heavy armored/divine impact + tight sub-bass punch!
   */
  public onBossHit(entityType: 'sub_boss' | 'zeus' = 'sub_boss', hpRatio = 1): void {
    const acq = this.acquire('boss_hit');
    if (!acq.allowed) return;
    const p = acq.pitchScale * ([1.0, 1.03, 0.97][acq.variationIndex] ?? 1.0);
    const g = acq.gain;
    const urgency = 1 + (1 - Math.max(0, Math.min(1, hpRatio))) * 0.12;

    // Layer 1: Crisp metallic armor crunch transient
    this.playNoise('boss', 0.036, g * 0.28, (entityType === 'zeus' ? 1950 : 1450) * p, 'bandpass', 1.8, 0, 2.2);
    // Layer 2: Heavy armored chest body
    const bodyF = (entityType === 'zeus' ? 168 : 196) * p * urgency;
    this.playTone('boss', bodyF * 1.2, bodyF * 0.52, 0.16, 'sawtooth', g * 0.22, 0, acq.detuneCents, 0.003);
    // Layer 3: Tight sub-bass punch (65Hz -> 42Hz) for unmistakable mobile tactile weight!
    this.playTone('boss', 96 * p, 44 * p, 0.18, 'sine', g * 0.36, 0, 0, 0.004);
    // Layer 4: Divine bronze chime overtone
    this.playTone('boss', 520 * p * urgency, 390 * p, 0.11, 'triangle', g * 0.12, 0.008, -acq.detuneCents);
  }

  /**
   * Boss / Sub-Boss Dramatic Entrance (ducks music -4.5dB to -5.8dB for ~0.42s!):
   * - Zeus: distant rolling thunder + crisp dry lightning snap!
   * - Sub-Bosses: mythological low bronze war-horn + deity shimmer!
   */
  public onBossEntrance(
    theme:
      | 'zeus'
      | 'iris'
      | 'hades'
      | 'poseidon'
      | 'athena'
      | 'pazuzu'
      | 'ishtar'
      | 'gilgamesh'
      | 'tiamat'
      | 'marduk'
      | 'vaelen'
      | 'soryn'
      | 'kaelor'
      | 'nyra'
      | 'archon_solis'
      | 'sub_boss'
  ): void {
    const isZeus = theme === 'zeus' || theme === 'marduk' || theme === 'archon_solis';
    const acq = this.acquire(isZeus ? 'boss_entrance_zeus' : 'boss_entrance_sub');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;

    if (isZeus) {
      // Distant rolling thunder rumble + sharp dry electric discharge snap!
      this.playNoise('boss', 0.52, g * 0.34, 190, 'lowpass', 0.9, 0.04, 1.25);
      this.playTone('boss', 84 * p, 38 * p, 0.48, 'sine', g * 0.36, 0.03, 0, 0.02);
      // Dry high-voltage lightning crackle snap
      this.playNoise('boss', 0.065, g * 0.32, 3200 * p, 'highpass', 1.4, 0, 2.5);
      this.playTone('boss', 980 * p, 260 * p, 0.11, 'sawtooth', g * 0.16, 0.01, acq.detuneCents, 0.002);
    } else if (theme === 'iris') {
      // Radiant prismatic chord swell
      this.playTone('boss', 392 * p, 523.25 * p, 0.32, 'sine', g * 0.24, 0, 0, 0.03);
      this.playTone('boss', 587.33 * p, 783.99 * p, 0.36, 'triangle', g * 0.18, 0.06, acq.detuneCents, 0.03);
    } else if (theme === 'hades') {
      // Deep underworld cavern resonance
      this.playNoise('boss', 0.38, g * 0.24, 240, 'lowpass', 1.2, 0, 1.4);
      this.playTone('boss', 110 * p, 68 * p, 0.42, 'sawtooth', g * 0.22, 0.02, -8, 0.04);
    } else if (theme === 'poseidon') {
      // Deep abyssal ocean surge pressure
      this.playNoise('boss', 0.42, g * 0.28, 360, 'bandpass', 0.9, 0, 1.3);
      this.playTone('boss', 124 * p, 76 * p, 0.4, 'sine', g * 0.3, 0.02, 0, 0.04);
    } else {
      // Athena / Guardian bronze war-horn + shield strike
      this.playTone('boss', 196 * p, 220 * p, 0.34, 'triangle', g * 0.26, 0, 0, 0.025);
      this.playTone('boss', 293.66 * p, 329.63 * p, 0.36, 'sine', g * 0.18, 0.05, acq.detuneCents, 0.025);
    }
  }

  public onBossDefeat(isFinalBoss = false): void {
    const acq = this.acquire('boss_defeat');
    if (!acq.allowed) return;
    const g = acq.gain;
    this.playNoise('boss', 0.56, g * 0.36, 220, 'lowpass', 1.0, 0, 1.3);
    this.playTone('boss', 135, 38, 0.54, 'sawtooth', g * 0.28, 0, 0, 0.008);
    this.playTone('boss', 88, 32, 0.62, 'sine', g * 0.36, 0, 0, 0.01);
    const notes = isFinalBoss ? [329.63, 440, 554.37, 659.25, 880] : [329.63, 440, 659.25, 880];
    notes.forEach((f, idx) => {
      this.playTone('boss', f, f * 1.01, 0.32, 'triangle', g * 0.16, 0.16 + idx * 0.075, 0, 0.015);
    });
  }

  // =========================================================================
  // 3. GREEK PANTHEON SIGNATURES (Zeus, Íris, Hades, Poseidon, Atena & Pool)
  // =========================================================================

  /** Zeus Lightning Telegraph: controlled high-voltage crackle + ducking (no continuous fatiguing hum!) */
  public onZeusTelegraph(): void {
    const acq = this.acquire('zeus_telegraph');
    if (!acq.allowed) return;
    const p = acq.pitchScale;
    const g = acq.gain;
    // Short dry static crackle sparks (two crisp micro-bursts, zero continuous buzz!)
    this.playNoise('boss', 0.05, g * 0.22, 3400 * p, 'bandpass', 2.4, 0, 2.4);
    this.playNoise('boss', 0.06, g * 0.26, 4200 * p, 'bandpass', 2.2, 0.07, 2.2);
    this.playTone('boss', 320 * p, 620 * p, 0.18, 'triangle', g * 0.16, 0.02, acq.detuneCents, 0.01);
  }

  /** Zeus Lightning Strike / Attack: sharp electric crack + contained sub-drop! */
  public onZeusAttack(): void {
    const acq = this.acquire('zeus_lightning_strike');
    if (!acq.allowed) return;
    const p = acq.pitchScale * ([1.0, 1.04, 0.96][acq.variationIndex] ?? 1.0);
    const g = acq.gain;
    // Layer 1: Razor-sharp dry lightning discharge snap
    this.playNoise('boss', 0.075, g * 0.34, 2800 * p, 'highpass', 1.3, 0, 2.4);
    // Layer 2: Electric sawtooth arc descending swiftly
    this.playTone('boss', 960 * p, 165 * p, 0.14, 'sawtooth', g * 0.18, 0, acq.detuneCents, 0.002);
    // Layer 3: Contained thunder sub-drop (115Hz -> 40Hz)
    this.playTone('boss', 115 * p, 40 * p, 0.3, 'sine', g * 0.34, 0.015, 0, 0.005);
    this.playNoise('boss', 0.28, g * 0.24, 340, 'lowpass', 0.9, 0.025, 1.6);
  }

  /** Íris Concave Refraction Arc: crisp crystalline harmonic chime on orb deflection! */
  public onIrisRefract(): void {
    const acq = this.acquire('iris_refract_hit');
    if (!acq.allowed) return;
    const root = [659.25, 739.99, 783.99][acq.variationIndex] ?? 659.25;
    const p = acq.pitchScale;
    const g = acq.gain;
    this.playTone('sfx', root * p, root * 1.25 * p, 0.13, 'sine', g * 0.28, 0, acq.detuneCents, 0.003);
    this.playTone('sfx', root * 1.5 * p, root * 1.88 * p, 0.15, 'triangle', g * 0.15, 0.018, -acq.detuneCents, 0.004);
  }

  /** Hades Erebus Rift Teleport: tight dark dimensional pulse on portal exit! */
  public onRiftTeleport(): void {
    const acq = this.acquire('hades_rift_teleport');
    if (!acq.allowed) return;
    const p = acq.pitchScale * ([1.0, 0.95, 1.05][acq.variationIndex] ?? 1.0);
    const g = acq.gain;
    // Dark sub-vacuum entry snap + shadowy resonant exit pulse
    this.playNoise('sfx', 0.06, g * 0.2, 620 * p, 'bandpass', 2.0, 0, 2.2);
    this.playTone('sfx', 240 * p, 92 * p, 0.14, 'sine', g * 0.32, 0, acq.detuneCents, 0.004);
    this.playTone('sfx', 380 * p, 195 * p, 0.13, 'triangle', g * 0.18, 0.025, -acq.detuneCents, 0.004);
  }

  /** Poseidon Static Water Drain / Dissipation: crisp seafoam & spray hiss on valid impacts! */
  public onWaterDrain(cleared = false): void {
    const acq = this.acquire('poseidon_water_drain');
    if (!acq.allowed) return;
    const p = acq.pitchScale;
    const g = acq.gain;
    // Foamy sea-spray hiss receding cleanly
    this.playNoise('sfx', cleared ? 0.22 : 0.13, g * 0.24, (cleared ? 1850 : 1450) * p, 'bandpass', 1.4, 0, 1.7);
    this.playTone('sfx', 320 * p, 190 * p, 0.12, 'sine', g * 0.18, 0.01, acq.detuneCents, 0.008);
    if (cleared) {
      // Crisp bright relief shimmer confirming the water layer was completely eliminated!
      this.playTone('sfx', 523.25, 783.99, 0.18, 'triangle', g * 0.2, 0.04, 0, 0.01);
    }
  }

  /**
   * Athena Domed Aegis Shield Reflect:
   * Dense bronze buckler impact + short war-hall metallic tail, with subtle tonal distinction
   * between `ORIENTATION_CONVEX_UP` (crisper dome ring) and `ORIENTATION_CONVEX_DOWN` (deeper chest clang)!
   */
  public onShieldReflect(
    orientation: 'ORIENTATION_CONVEX_UP' | 'ORIENTATION_CONVEX_DOWN' = 'ORIENTATION_CONVEX_UP'
  ): void {
    const acq = this.acquire('athena_shield_reflect');
    if (!acq.allowed) return;
    const isUp = orientation === 'ORIENTATION_CONVEX_UP';
    const orientPitch = isUp ? 1.08 : 0.91;
    const p = acq.pitchScale * orientPitch * ([1.0, 1.025, 0.975][acq.variationIndex] ?? 1.0);
    const g = acq.gain;

    // Layer 1: Sharp bronze buckler strike transient
    this.playNoise('sfx', 0.028, g * 0.26, (isUp ? 2700 : 2100) * p, 'bandpass', 2.4, 0, 2.6);
    // Layer 2: Dense bronze shield body (fundamental + war-hall 5th)
    this.playTone('sfx', 245 * p, 210 * p, 0.16, 'triangle', g * 0.34, 0, acq.detuneCents, 0.002);
    this.playTone('sfx', 368 * p, 330 * p, 0.18, 'sine', g * 0.2, 0.006, -acq.detuneCents, 0.004);
    // Layer 3: Short contained metallic war-room echo tail
    this.playTone('sfx', 680 * p, 590 * p, 0.15, 'sine', g * 0.12, 0.028, acq.detuneCents * 1.4, 0.005);
  }

  /**
   * Superpower Pool Draw / Sub-Boss Telegraph Activation (`onPowerTriggered`):
   * - Plays a rotating, non-fatiguing mythological stinger when rolled from the pool (phase / zeus)
   * - Plays the unmistakable deity-specific signature telegraph with automatic music ducking!
   */
  public onPowerTriggered(
    powerId: string,
    entityType: 'sub_boss' | 'zeus' | 'phase' = 'phase'
  ): void {
    // Rotating short stinger when drawn from the cumulative pool (phases & Zeus)
    if (entityType === 'phase' || entityType === 'zeus') {
      const stinger = this.acquire('power_pool_stinger');
      if (stinger.allowed) {
        const sg = stinger.gain;
        const motifs: Array<[number, number]> = [
          [440, 587.33],
          [392, 523.25],
          [493.88, 659.25],
        ];
        const [n1, n2] = motifs[stinger.variationIndex % motifs.length];
        this.playTone('boss', n1 * stinger.pitchScale, n1 * stinger.pitchScale, 0.09, 'triangle', sg * 0.2, 0, 0, 0.005);
        this.playTone('boss', n2 * stinger.pitchScale, n2 * 1.02 * stinger.pitchScale, 0.14, 'sine', sg * 0.22, 0.06, stinger.detuneCents, 0.006);
      }
    }

    if (powerId === 'iris_refraction_wall') {
      const acq = this.acquire('iris_power_open');
      if (!acq.allowed) return;
      const g = acq.gain;
      const p = acq.pitchScale;
      // Ascending prismatic crystalline shimmer
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this.playTone('boss', f * p, f * 1.06 * p, 0.15, 'sine', g * 0.16, idx * 0.042, acq.detuneCents, 0.008);
      });
      return;
    }

    if (powerId === 'hades_styx_crossing') {
      const acq = this.acquire('hades_power_open');
      if (!acq.allowed) return;
      const g = acq.gain;
      const p = acq.pitchScale;
      // Deep cavern sub-whoosh telegraph
      this.playNoise('boss', 0.28, g * 0.28, 320 * p, 'lowpass', 1.3, 0, 1.35);
      this.playTone('boss', 165 * p, 72 * p, 0.3, 'sawtooth', g * 0.18, 0.01, -acq.detuneCents, 0.02);
      this.playTone('boss', 98 * p, 52 * p, 0.32, 'sine', g * 0.3, 0, 0, 0.02);
      return;
    }

    if (powerId === 'poseidon_tidal_surge') {
      const acq = this.acquire('poseidon_water_establish');
      if (!acq.allowed) return;
      const g = acq.gain;
      const p = acq.pitchScale;
      // Deep hydrodynamic low-pressure surge establishing the water level
      this.playNoise('boss', 0.34, g * 0.3, 420 * p, 'bandpass', 0.95, 0, 1.25);
      this.playTone('boss', 92 * p, 148 * p, 0.32, 'sine', g * 0.32, 0.01, 0, 0.035);
      this.playTone('boss', 180 * p, 240 * p, 0.24, 'triangle', g * 0.14, 0.05, acq.detuneCents, 0.025);
      return;
    }

    if (powerId === 'athena_shield') {
      const acq = this.acquire('athena_shield_open');
      if (!acq.allowed) return;
      const g = acq.gain;
      const p = acq.pitchScale;
      // Forged bronze Aegis lock-in clang + subtle heroic fifth
      this.playNoise('boss', 0.04, g * 0.22, 2200 * p, 'bandpass', 2.2, 0, 2.4);
      this.playTone('boss', 293.66 * p, 293.66 * p, 0.18, 'triangle', g * 0.26, 0, acq.detuneCents, 0.005);
      this.playTone('boss', 440 * p, 440 * p, 0.22, 'sine', g * 0.2, 0.045, -acq.detuneCents, 0.006);
      return;
    }

    if (powerId === 'pazuzu_desert_gale') {
      const acq = this.acquire('pazuzu_gale_open');
      if (!acq.allowed) return;
      const g = acq.gain;
      const p = acq.pitchScale;
      this.playNoise('boss', 0.34, g * 0.32, 920 * p, 'bandpass', 1.1, 0, 1.3);
      this.playTone('boss', 180 * p, 290 * p, 0.28, 'sine', g * 0.16, 0.02, acq.detuneCents, 0.03);
      return;
    }

    if (powerId === 'ishtar_star_gravity') {
      const acq = this.acquire('ishtar_star_open');
      if (!acq.allowed) return;
      const g = acq.gain;
      const p = acq.pitchScale;
      [587.33, 739.99, 880].forEach((f, idx) => {
        this.playTone('boss', f * p, f * 1.03 * p, 0.2, 'sine', g * 0.2, idx * 0.045, acq.detuneCents, 0.008);
      });
      return;
    }

    if (powerId === 'gilgamesh_uruk_chains') {
      this.onUrukChainsLock();
      return;
    }

    if (powerId === 'tiamat_chaos_walls') {
      const acq = this.acquire('tiamat_chaos_open');
      if (!acq.allowed) return;
      const g = acq.gain;
      const p = acq.pitchScale;
      this.playNoise('boss', 0.34, g * 0.32, 260 * p, 'lowpass', 1.1, 0, 1.2);
      this.playTone('boss', 96 * p, 54 * p, 0.34, 'sawtooth', g * 0.2, 0.01, -acq.detuneCents, 0.02);
      this.playTone('boss', 72 * p, 44 * p, 0.36, 'sine', g * 0.34, 0, 0, 0.02);
      return;
    }

    this.onZeusTelegraph();
  }

  /** Gilgamesh Uruk Chains Lock / Intercept: metallic forged golden chain rattle! */
  public onUrukChainsLock(): void {
    const acq = this.acquire('gilgamesh_chains_lock');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    this.playNoise('sfx', 0.045, g * 0.28, 3100 * p, 'bandpass', 2.8, 0, 2.4);
    this.playTone('sfx', 420 * p, 310 * p, 0.14, 'triangle', g * 0.28, 0, acq.detuneCents, 0.002);
    this.playTone('sfx', 640 * p, 510 * p, 0.13, 'sine', g * 0.2, 0.032, -acq.detuneCents, 0.003);
  }

  // =========================================================================
  // 4. SECONDARY FX & BACKWARD-COMPATIBLE METHODS
  // =========================================================================

  public onExplosion(): void {
    const acq = this.acquire('explosion');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    this.playNoise('sfx', 0.3, g * 0.36, 260 * p, 'lowpass', 1.1, 0, 1.5);
    this.playTone('sfx', 138 * p, 34 * p, 0.3, 'sawtooth', g * 0.24, 0, acq.detuneCents, 0.004);
    this.playTone('sfx', 94 * p, 28 * p, 0.34, 'sine', g * 0.34, 0, 0, 0.005);
  }

  public playPaddleHit(hitOffsetNormalized = 0): void {
    this.onPaddleHit(hitOffsetNormalized);
  }

  public playWallHit(): void {
    this.onWallHit();
  }

  public playBrickBreak(combo: number, material: BlockAudioMaterial = 'stone'): void {
    this.onBlockBreak(material, combo);
  }

  public playBrickArmor(): void {
    this.onBlockArmorHit();
  }

  public playObsidianClang(): void {
    this.onUnbreakableClang();
  }

  /**
   * Tábuas do Destino — Paddle Inversion Toggle cue (`onDestinyTabletToggle`):
   * Distinct mystical Akkadian bronze-crystal harmonic sweep:
   * - `inverted = true`: descending lapis-arcane seal lock (unmistakable inversion warning!)
   * - `inverted = false`: ascending radiant golden triad (unmistakable restoration to normal!)
   */
  public onDestinyTabletToggle(inverted: boolean): void {
    const acq = this.acquire('destiny_tablet_toggle');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    this.playNoise('boss', 0.065, g * 0.22, (inverted ? 1850 : 2600) * p, 'bandpass', 2.1, 0, 2.4);
    if (inverted) {
      this.playTone('boss', 130 * p, 64 * p, 0.24, 'sine', g * 0.3, 0, 0, 0.006);
      [784, 622.25, 523.25].forEach((freq, idx) => {
        this.playTone(
          'boss',
          freq * p,
          freq * 0.94 * p,
          0.19,
          'triangle',
          g * 0.22,
          idx * 0.055,
          acq.detuneCents,
          0.005
        );
      });
    } else {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        this.playTone(
          'boss',
          freq * p,
          freq * 1.015 * p,
          0.2,
          idx === 3 ? 'sine' : 'triangle',
          g * (idx === 3 ? 0.2 : 0.22),
          idx * 0.048,
          -acq.detuneCents,
          0.005
        );
      });
    }
  }

  /**
   * Arena Reorganization Decree cue (`onArenaReorganize`):
   * - `'telegraph'`: resonant Babylonian bronze gong + crystalline cuneiform shimmer
   * - `'shift'`: deep stone-grinding slide + harmonic lock-in chime
   */
  public onArenaReorganize(phase: 'telegraph' | 'shift'): void {
    const acq = this.acquire('arena_reorganize');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    if (phase === 'telegraph') {
      this.playTone('boss', 220 * p, 293.66 * p, 0.34, 'triangle', g * 0.24, 0, acq.detuneCents, 0.01);
      this.playTone('boss', 659.25 * p, 880 * p, 0.28, 'sine', g * 0.16, 0.04, -acq.detuneCents, 0.01);
      this.playNoise('boss', 0.18, g * 0.14, 1500 * p, 'bandpass', 1.6, 0.02, 1.8);
    } else {
      this.playTone('boss', 110 * p, 58 * p, 0.34, 'sine', g * 0.32, 0, 0, 0.008);
      this.playNoise('boss', 0.3, g * 0.26, 480 * p, 'lowpass', 1.1, 0.01, 1.6);
      this.playTone('boss', 440 * p, 587.33 * p, 0.22, 'triangle', g * 0.18, 0.1, acq.detuneCents, 0.008);
    }
  }

  /**
   * Marduk Paddle Charged Decree (`onMardukConvergence`):
   * Resonant Babylonian bronze-gold convergence pulse + inward magnetic stone lock-in!
   */
  public onMardukConvergence(): void {
    const acq = this.acquire('marduk_convergence');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    this.playTone('sfx', 146.83 * p, 73.42 * p, 0.32, 'sine', g * 0.34, 0, 0, 0.006);
    this.playNoise('sfx', 0.24, g * 0.2, 680 * p, 'bandpass', 1.4, 0.01, 1.7);
    [293.66, 440, 587.33, 880].forEach((freq, idx) => {
      this.playTone(
        'sfx',
        freq * p,
        freq * 1.03 * p,
        0.24,
        idx === 3 ? 'sine' : 'triangle',
        g * (idx === 3 ? 0.18 : 0.22),
        idx * 0.045,
        acq.detuneCents,
        0.006
      );
    });
  }

  /**
   * Marduk Orb Life-Saving Bottom-Line Bounce (`onMardukOrbSave`):
   * Uplifting golden Babylonian chime + rising harmonic shimmer confirming the ball
   * bounced back into play and SAVED the player's life (no punitive death toll!).
   */
  public onMardukOrbSave(): void {
    const acq = this.acquire('marduk_orb_save');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    this.playTone('boss', 261.63 * p, 523.25 * p, 0.24, 'triangle', g * 0.28, 0, 0, 0.005);
    this.playNoise('boss', 0.12, g * 0.18, 2600 * p, 'bandpass', 2.2, 0.015, 2.2);
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      this.playTone(
        'boss',
        freq * p,
        freq * 1.08 * p,
        0.24,
        'triangle',
        g * 0.22,
        idx * 0.04,
        acq.detuneCents,
        0.004
      );
    });
  }

  /** Backward-compatible alias forwarding to `onMardukOrbSave()` */
  public onDestinyBottomReversal(): void {
    this.onMardukOrbSave();
  }

  /** Archon Solis — Alinhamento de Eclipse chime + harmonic eclipse pulse */
  public onAethelEclipseAlignment(): void {
    const acq = this.acquire('aethel_eclipse_alignment');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    this.playTone('boss', 180 * p, 92 * p, 0.42, 'sine', g * 0.34, 0, 0, 0.008);
    this.playNoise('boss', 0.18, g * 0.16, 1800 * p, 'bandpass', 2.4, 0.02, 2.0);
    [440, 554.37, 659.25, 880].forEach((freq, idx) => {
      this.playTone('boss', freq * p, freq * 1.05 * p, 0.28, 'triangle', g * 0.2, idx * 0.055, acq.detuneCents, 0.006);
    });
  }

  /** Núcleo de Aethel — Eco de Órbita extra armor-piercing chime */
  public onAethelOrbitEcho(): void {
    const acq = this.acquire('aethel_orbit_echo');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    this.playTone('sfx', 680 * p, 1180 * p, 0.14, 'triangle', g * 0.26, 0, acq.detuneCents, 0.003);
    this.playTone('sfx', 1020 * p, 1520 * p, 0.12, 'sine', g * 0.18, 0.035, -acq.detuneCents, 0.003);
  }

  /** Aethel Sub-Boss signature power activation (`Vaelen`, `Soryn`, `Kaelor`, `Nyra`) */
  public onAethelSubBossPower(): void {
    const acq = this.acquire('aethel_subboss_power');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    this.playTone('boss', 293.66 * p, 440 * p, 0.26, 'triangle', g * 0.24, 0, 0, 0.006);
    this.playTone('boss', 587.33 * p, 783.99 * p, 0.22, 'sine', g * 0.18, 0.05, acq.detuneCents, 0.005);
  }

  /** Fio de Átropos — Corte do Destino (high mystical chime + crisp metallic thread snip) */
  public onAtroposCut(): void {
    const acq = this.acquire('atropos_cut');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    // Mystical high celestial shimmer
    this.playTone('sfx', 1318.5 * p, 1760 * p, 0.22, 'triangle', g * 0.22, 0, acq.detuneCents, 0.003);
    this.playTone('sfx', 2637 * p, 2093 * p, 0.16, 'sine', g * 0.13, 0.02, -acq.detuneCents, 0.002);
    // Crisp metallic thread-snip transient
    this.playTone('sfx', 2960 * p, 1480 * p, 0.055, 'sawtooth', g * 0.14, 0, 0, 0.001);
    this.playNoise('sfx', 0.036, g * 0.18, 4600 * p, 'highpass', 1.4, 0, 2.4);
  }

  public playExplosion(): void {
    this.onExplosion();
  }

  public playLightningWarning(): void {
    this.onZeusTelegraph();
  }

  public playLightningStrike(): void {
    this.onZeusAttack();
  }

  public playElectricStun(): void {
    const acq = this.acquire('electric_stun');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    this.playNoise('sfx', 0.18, g * 0.24, 2100 * p, 'bandpass', 1.8, 0, 2.0);
    this.playTone('sfx', 320 * p, 130 * p, 0.18, 'sawtooth', g * 0.2, 0, acq.detuneCents, 0.004);
    this.playTone('sfx', 480 * p, 180 * p, 0.19, 'square', g * 0.1, 0.05, -acq.detuneCents, 0.004);
  }

  public playBossVoice(theme: 'zeus' | 'iris' | 'hades' | 'poseidon' | 'athena' | 'sub_boss' = 'sub_boss'): void {
    this.onBossEntrance(theme);
  }

  public playDrachmaCollect(): void {
    const acq = this.acquire('drachma_collect');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    this.playTone('sfx', 960 * p, 1280 * p, 0.075, 'triangle', g * 0.22, 0, acq.detuneCents, 0.003);
    this.playTone('sfx', 1280 * p, 1680 * p, 0.095, 'sine', g * 0.18, 0.036, -acq.detuneCents, 0.003);
  }

  public playEtherCollect(): void {
    const acq = this.acquire('ether_collect');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    this.playTone('sfx', 1120 * p, 1580 * p, 0.1, 'sine', g * 0.22, 0, acq.detuneCents, 0.004);
    this.playTone('sfx', 1480 * p, 2080 * p, 0.13, 'triangle', g * 0.15, 0.032, -acq.detuneCents, 0.004);
  }

  public playLaser(): void {
    const acq = this.acquire('laser_bolt');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    this.playTone('sfx', 1260 * p, 310 * p, 0.1, 'sawtooth', g * 0.18, 0, acq.detuneCents, 0.003);
    this.playTone('sfx', 880 * p, 240 * p, 0.085, 'triangle', g * 0.16, 0.008, -acq.detuneCents, 0.003);
  }

  public playPowerUp(isCurse = false): void {
    const acq = this.acquire(isCurse ? 'powerup_curse' : 'powerup_bless');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    if (isCurse) {
      this.playTone('sfx', 340 * p, 210 * p, 0.14, 'sawtooth', g * 0.2, 0, 0, 0.006);
      this.playTone('sfx', 230 * p, 128 * p, 0.22, 'sawtooth', g * 0.22, 0.1, 0, 0.006);
      return;
    }
    [440, 554.37, 659.25, 880].forEach((f, idx) => {
      this.playTone('sfx', f * p, f * 1.02 * p, 0.14, idx === 3 ? 'sine' : 'triangle', g * 0.22, idx * 0.065, acq.detuneCents, 0.005);
    });
  }

  public playShieldBounce(): void {
    const acq = this.acquire('shield_barrier_bounce');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    this.playTone('sfx', 320 * p, 620 * p, 0.16, 'sine', g * 0.28, 0, acq.detuneCents, 0.004);
    this.playTone('sfx', 620 * p, 920 * p, 0.14, 'triangle', g * 0.16, 0.032, -acq.detuneCents, 0.004);
  }

  public playBossHit(entityType: 'sub_boss' | 'zeus' = 'sub_boss', hpRatio = 1): void {
    this.onBossHit(entityType, hpRatio);
  }

  public playBossAttack(): void {
    this.onZeusAttack();
  }

  public playBossDefeat(isFinalBoss = false): void {
    this.onBossDefeat(isFinalBoss);
  }

  public playLifeLost(): void {
    const acq = this.acquire('life_lost');
    if (!acq.allowed) return;
    const g = acq.gain;
    this.playTone('sfx', 320, 240, 0.15, 'sawtooth', g * 0.22, 0, 0, 0.006);
    this.playTone('sfx', 235, 150, 0.19, 'sawtooth', g * 0.22, 0.12, 0, 0.006);
    this.playTone('sfx', 148, 72, 0.28, 'triangle', g * 0.26, 0.24, 0, 0.008);
  }

  public playLevelComplete(): void {
    const acq = this.acquire('level_complete');
    if (!acq.allowed) return;
    const g = acq.gain;
    [440, 554.37, 659.25, 880, 1108.73].forEach((freq, i) => {
      this.playTone('ui', freq, freq * 1.01, 0.28, 'triangle', g * 0.22, i * 0.075, 0, 0.008);
    });
  }

  /**
   * Stage Clear Stinger (Last Destructible Block):
   * Crisp bronze-lyre triad + crystalline finish shimmer with automatic music ducking!
   */
  public onStageClear(): void {
    const acq = this.acquire('stage_clear_stinger');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    // Crisp final shatter accent + warm ascending Olympian lyre chord
    this.playNoise('ui', 0.06, g * 0.16, 2200 * p, 'bandpass', 2.0, 0, 2.2);
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      this.playTone(
        'ui',
        freq * p,
        freq * 1.012 * p,
        i === 3 ? 0.42 : 0.24,
        i === 3 ? 'sine' : 'triangle',
        g * (i === 3 ? 0.24 : 0.2),
        i * 0.065,
        acq.detuneCents,
        0.006
      );
    });
  }

  /**
   * Sub-Boss Defeated Fanfare (Íris, Hades, Poseidon, Atena):
   * Seal shatter sub-impact + triumphant short Olympian brass/horn cadence with music ducking!
   */
  public onSubBossDefeated(): void {
    const acq = this.acquire('sub_boss_defeated');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    // Layer 1: Divine seal collapse sub-drop + bronze shimmer
    this.playTone('boss', 120 * p, 42 * p, 0.36, 'sine', g * 0.36, 0, 0, 0.006);
    this.playNoise('boss', 0.24, g * 0.24, 980 * p, 'bandpass', 1.2, 0.01, 1.8);
    // Layer 2: Short heroic brass/triad fanfare (D4 -> F#4 -> A4 -> D5)
    [293.66, 369.99, 440, 587.33].forEach((freq, idx) => {
      const delay = 0.12 + idx * 0.11;
      const dur = idx === 3 ? 0.56 : 0.26;
      this.playTone('boss', freq * p, freq * 1.008 * p, dur, 'triangle', g * 0.24, delay, acq.detuneCents, 0.01);
      this.playTone('boss', freq * 2 * p, freq * 2.01 * p, dur * 0.85, 'sine', g * 0.12, delay + 0.015, -acq.detuneCents, 0.01);
    });
  }

  /**
   * Final Boss Defeated (ZEUS — Deus do Trovão):
   * Monumental storm discharge collapse + resonant sub-boom + grand Olympian victory chord with music ducking!
   */
  public onFinalBossDefeated(): void {
    const acq = this.acquire('final_boss_defeated');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    // Layer 1: Final thunderbolt discharge crack + deep Olympian sub-boom
    this.playNoise('boss', 0.14, g * 0.36, 2600 * p, 'highpass', 1.2, 0, 2.2);
    this.playTone('boss', 110 * p, 34 * p, 0.58, 'sine', g * 0.42, 0.01, 0, 0.008);
    this.playNoise('boss', 0.52, g * 0.3, 300, 'lowpass', 0.85, 0.04, 1.45);
    // Layer 2: Grand majestic Olympian brass/choral progression (C4 -> G4 -> B4 -> C5 + E5)
    const notes: Array<{ freq: number; delay: number; dur: number; type: OscillatorType; amp: number }> = [
      { freq: 261.63, delay: 0.24, dur: 0.42, type: 'sawtooth', amp: 0.15 },
      { freq: 392.0, delay: 0.38, dur: 0.45, type: 'triangle', amp: 0.22 },
      { freq: 493.88, delay: 0.52, dur: 0.45, type: 'triangle', amp: 0.22 },
      { freq: 523.25, delay: 0.68, dur: 0.85, type: 'triangle', amp: 0.28 },
      { freq: 659.25, delay: 0.72, dur: 0.82, type: 'sine', amp: 0.2 },
      { freq: 1046.5, delay: 0.78, dur: 0.75, type: 'sine', amp: 0.14 },
    ];
    for (const n of notes) {
      this.playTone('boss', n.freq * p, n.freq * 1.006 * p, n.dur, n.type, g * n.amp, n.delay, acq.detuneCents, 0.015);
    }
  }

  public playGameOver(): void {
    const acq = this.acquire('game_over');
    if (!acq.allowed) return;
    const g = acq.gain;
    [329.63, 293.66, 261.63, 196].forEach((freq, i) => {
      this.playTone('ui', freq, freq * 0.96, 0.28, 'sawtooth', g * 0.2, i * 0.14, 0, 0.008);
    });
  }

  public playUiClick(): void {
    const acq = this.acquire('ui_click');
    if (!acq.allowed) return;
    const g = acq.gain;
    const p = acq.pitchScale;
    this.playTone('ui', 520 * p, 680 * p, 0.048, 'triangle', g * 0.22, 0, acq.detuneCents, 0.003);
  }
}

export const soundEngine = new SoundEngine();

/**
 * Decoupled Typed Event API (`SoundDirector`):
 * Physics & boss controllers fire semantic game events; `SoundDirector` handles
 * registry lookup, layering, variation rotation, polyphony limits, cooldowns & music ducking!
 */
export const SoundDirector = {
  registry: AUDIO_CUE_REGISTRY,
  core: soundEngine.core,
  setMuted(muted: boolean): void {
    soundEngine.setMuted(muted);
  },
  setCategoryVolume(category: AudioCategory, volume: number): void {
    soundEngine.setCategoryVolume(category, volume);
  },
  setMusicMode(mode: MusicMode, hpRatio = 1): void {
    soundEngine.setMusicMode(mode, hpRatio);
  },
  setMusicIntensity(hpRatio: number): void {
    soundEngine.setMusicIntensity(hpRatio);
  },
  getMusicMode(): MusicMode {
    return soundEngine.getMusicMode();
  },
  onPaddleHit(hitOffsetNormalized = 0): void {
    soundEngine.onPaddleHit(hitOffsetNormalized);
  },
  onWallHit(): void {
    soundEngine.onWallHit();
  },
  onBlockBreak(material: BlockAudioMaterial, combo = 0): void {
    soundEngine.onBlockBreak(material, combo);
  },
  onBlockArmorHit(): void {
    soundEngine.onBlockArmorHit();
  },
  onUnbreakableClang(): void {
    soundEngine.onUnbreakableClang();
  },
  onBossHit(entityType: 'sub_boss' | 'zeus' = 'sub_boss', hpRatio = 1): void {
    soundEngine.onBossHit(entityType, hpRatio);
  },
  onBossEntrance(
    theme:
      | 'zeus'
      | 'iris'
      | 'hades'
      | 'poseidon'
      | 'athena'
      | 'pazuzu'
      | 'ishtar'
      | 'gilgamesh'
      | 'tiamat'
      | 'marduk'
      | 'vaelen'
      | 'soryn'
      | 'kaelor'
      | 'nyra'
      | 'archon_solis'
      | 'sub_boss'
  ): void {
    soundEngine.onBossEntrance(theme);
  },
  onUrukChainsLock(): void {
    soundEngine.onUrukChainsLock();
  },
  onDestinyTabletToggle(inverted: boolean): void {
    soundEngine.onDestinyTabletToggle(inverted);
  },
  onArenaReorganize(phase: 'telegraph' | 'shift'): void {
    soundEngine.onArenaReorganize(phase);
  },
  onMardukConvergence(): void {
    soundEngine.onMardukConvergence();
  },
  onMardukOrbSave(): void {
    soundEngine.onMardukOrbSave();
  },
  onDestinyBottomReversal(): void {
    soundEngine.onMardukOrbSave();
  },
  onAethelEclipseAlignment(): void {
    soundEngine.onAethelEclipseAlignment();
  },
  onAethelOrbitEcho(): void {
    soundEngine.onAethelOrbitEcho();
  },
  onAethelSubBossPower(): void {
    soundEngine.onAethelSubBossPower();
  },
  onAtroposCut(): void {
    soundEngine.onAtroposCut();
  },
  onBossDefeat(isFinalBoss = false): void {
    soundEngine.onBossDefeat(isFinalBoss);
  },
  onStageClear(): void {
    soundEngine.onStageClear();
  },
  onSubBossDefeated(): void {
    soundEngine.onSubBossDefeated();
  },
  onFinalBossDefeated(): void {
    soundEngine.onFinalBossDefeated();
  },
  onZeusTelegraph(): void {
    soundEngine.onZeusTelegraph();
  },
  onZeusAttack(): void {
    soundEngine.onZeusAttack();
  },
  onPowerTriggered(powerId: string, entityType: 'sub_boss' | 'zeus' | 'phase' = 'phase'): void {
    soundEngine.onPowerTriggered(powerId, entityType);
  },
  onIrisRefract(): void {
    soundEngine.onIrisRefract();
  },
  onRiftTeleport(): void {
    soundEngine.onRiftTeleport();
  },
  onWaterDrain(cleared = false): void {
    soundEngine.onWaterDrain(cleared);
  },
  onShieldReflect(
    orientation: 'ORIENTATION_CONVEX_UP' | 'ORIENTATION_CONVEX_DOWN' = 'ORIENTATION_CONVEX_UP'
  ): void {
    soundEngine.onShieldReflect(orientation);
  },
};
