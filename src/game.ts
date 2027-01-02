import {
  ABYSS_BOSS_CLEAR_TOP_Y,
  ABYSS_CHALICE_COOLDOWN_REDUCTION,
  ABYSS_DEPTH_PX_PER_METER,
  ABYSS_DROP_BALANCE,
  ABYSS_FIRST_BOSS_DEPTH_M,
  ABYSS_GLOBAL_RECORD_KEY,
  ABYSS_GOLDEN_FEVER_DURATION_SEC,
  ABYSS_INITIAL_ROWS,
  ABYSS_RESONANCE_BLAST_RADIUS_PX,
  ABYSS_ROW_STEP_PX,
  ABYSS_UNIT_COLS,
  buildAsymmetricAbyssRow,
  buildAbyssBaseLevelDef,
  canSpawnAbyssPowerUp,
  computeAbyssGoldMultiplier,
  computeAbyssPacing,
  createAbyssDropRateLimiterState,
  createAbyssRowGeneratorState,
  createInitialEncounterDeckState,
  filterAndWeightAbyssPowerUpPool,
  getAbyssAtmosphere,
  getAbyssDropDef,
  pickNextAbyssEncounter,
  recordAbyssPowerUpSpawn,
  rollAbyssExclusiveDrop,
  rollNextEncounterDepthGapM,
  type AbyssCampaignBossPool,
  type AbyssDropRateLimiterState,
  type AbyssEncounterDeckState,
  type AbyssRowGeneratorState,
} from './abyssMode';
import {
  computeAdaptiveDropParams,
  computeGreedDropVector,
  createAttemptDropProfile,
  isPositivePowerUp,
  rollAdaptivePowerUpType,
  type AttemptDropProfile,
} from './adaptiveDrops';
import { getMaxLivesCapForWorld } from './storage';
import { AtroposThreadController } from './atroposThread';
import { reportStageTelemetry, type StageTelemetryOutcome } from './telemetry';
import {
  AETHEL_BOSSES_CONFIG,
  applyKaelorMagneticRail,
  applySorynBrickHardening,
  applyVaelenOrbitalWindow,
  assignCrownClockBrickPhases,
  checkSorynPrismPass,
  computeAethelLayoutZones,
  computeAethelPowerCadence,
  createInitialAethelSubBossState,
  createInitialCrownClockRuntime,
  createKaelorMagneticRailRuntime,
  createNyraVisibilityEclipseRuntime,
  createSorynStagedRefractionRuntime,
  createVaelenOrbitalWindowRuntime,
  evaluateAethelOrbitEcho,
  evaluateCrownClockBrickHit,
  getSolisPaddleParams,
  stepKaelorMagneticRail,
  stepNyraVisibilityEclipse,
  stepSorynStagedRefraction,
  stepVaelenOrbitalWindow,
  validateAethelLayoutZones,
  type SorynBossTarget,
  type SorynHardeningHit,
} from './aethelBosses';
import {
  ATHENA_SUB_BOSS_CONFIG,
  computeAthenaLayoutZones,
  createAthenaShieldRuntime,
  createInitialAthenaState,
  getAthenaTotalHp,
  solveAthenaShieldSolidCollision,
  stepAthenaShieldMotion,
  validateAthenaLayoutZones,
} from './athenaBoss';
import { SoundDirector, soundEngine, type BlockAudioMaterial } from './audio';
import { BOSS_CONTACT_DEBOUNCE_SEC, solveBossSolidCollision } from './bossCollision';
import { resolveBrickVariant } from './brickTextures';
import { computeDestinyProximityState } from './destinyProximity';
import {
  ArenaReorganizationDirector,
  computePaddleTargetWithInversion,
  computePhaseReorganizationIdleSec,
  createInitialPaddleInversionState,
  MESO_FINAL_BOSS_CONFIG,
  shouldRunArenaReorganization,
  stepPaddleInversionFlash,
  togglePaddleInversion,
} from './mardukBoss';
import {
  evaluateBottomLineReversal,
  MardukConvergenceController,
} from './mardukLoadout';
import {
  computeHadesLayoutZones,
  createInitialHadesState,
  getHadesTotalHp,
  HADES_SUB_BOSS_CONFIG,
  spawnRandomRiftPair,
  validateHadesLayoutZones,
} from './hadesBoss';
import { triggerHaptic } from './haptics';
import {
  computeConcaveArcGeometry,
  computeIrisLayoutZones,
  createInitialIrisState,
  deflectBallByConcaveArc,
  getIrisTotalHp,
  getNextRefractionAngleDeg,
  IRIS_SUB_BOSS_CONFIG,
  validateIrisLayoutZones,
} from './irisBoss';
import { buildLevelBricks } from './levels';
import {
  canPaddleExpand,
  computeEffectivePaddleGeometry,
  cycleBallSkin,
  cyclePaddleSkin,
  FIXED_PADDLE_HEIGHT,
  getBallSkin,
  getOrbScaledStats,
  getPaddleScaledStats,
  getPaddleSkin,
} from './loadout';
import {
  applyIshtarGravityField,
  applyPazuzuSandstormDrag,
  ArenaBoundsController,
  computeMesopotamiaLayoutZones,
  createDesertGaleRuntime,
  createInitialMesopotamiaSubBossState,
  createIshtarStarRuntime,
  createUrukChainsRuntime,
  getMesopotamiaSubBossTotalHp,
  MESOPOTAMIA_BOSSES_CONFIG,
  releaseAllUrukChainCaptures,
  stepIshtarStarTimers,
  stepPazuzuSandstormTimers,
  stepUrukChainsTimers,
  updateUrukChainsForBall,
  validateMesopotamiaLayoutZones,
} from './mesopotamiaBosses';
import {
  applyHitReductionToPersistentTide,
  applySubsequentTideStep,
  computeCoupledPaddleY,
  computePoseidonLayoutZones,
  createInitialPersistentPoolTideState,
  createInitialPoseidonState,
  getPoseidonTotalHp,
  POSEIDON_SUB_BOSS_CONFIG,
  preserveTideOnLifeLost,
  reducePoseidonWaterByHit,
  stepPersistentPoolTide,
  stepPoseidonBossWater,
  validatePoseidonLayoutZones,
} from './poseidonBoss';
import {
  resolveProjectileHazardInteractions,
  type ProjectileBody,
  type ProjectileHazardContext,
} from './projectileHazards';
import {
  getExpandUpgradeParams,
  getExtraLifeUpgradeParams,
  getFireballUpgradeParams,
  getLaserUpgradeParams,
  getMidasCrystalsParams,
  getMidasMagnetParams,
  getMiniBallUpgradeParams,
  getMultiballUpgradeParams,
  getRelicDurationParams,
  getShieldUpgradeParams,
  getShrinkUpgradeParams,
  getSlowPaddleUpgradeParams,
  getSpeedupUpgradeParams,
  getStartShieldParams,
  getStormWardParams,
} from './powers';
import { renderGame, WORLD_H, WORLD_W } from './renderer';
import {
  buildOrbDrachmaTransformDrops,
  ORB_CLEAR_DRACHMAS_EACH,
  StageClearSequence,
  type StageEndingKind,
  type StageEndingVisualAnchor,
} from './stageClearSequence';
import {
  computePowerCadence,
  computeTightenedIdleTimer,
  createEmptyPantheonPowerPool,
  createInitialSessionPoolState,
  getEffectivePoolTriggerConfig,
  getEligibleSubBossPowersForStage,
  recordSubBossPowerTriggered,
  selectNextSubBossPower,
  type SubBossPowerSessionState,
} from './subBossPowerPool';
import {
  POWERUP_META,
  type ActiveEffect,
  type ActivePoolPowerRuntime,
  type AthenaBossState,
  type AthenaShieldRuntime,
  type Ball,
  type BallSkinId,
  type Boss,
  type BossConfig,
  type BossProjectile,
  type BottomReversalFlash,
  type Brick,
  type DestinyProximityState,
  type FloatingText,
  type GodThemeId,
  type HadesBossState,
  type HadesRiftPair,
  type HudSnapshot,
  type IrisBossState,
  type LaserBolt,
  type LevelDef,
  type LightningArc,
  type LootDrop,
  type LootKind,
  type MesopotamiaSubBossState,
  type Paddle,
  type PaddleInversionState,
  type PaddleSkinId,
  type PantheonPowerPoolState,
  type Particle,
  type PersistentPoolTideState,
  type PoseidonBossState,
  type PowerId,
  type PowerUpItem,
  type PowerUpType,
  type SkyLightningStrike,
  type SubBossPowerDef,
  type SubBossPowerId,
  type WorldDef,
} from './types';
import { getWorld } from './worlds';

const PADDLE_BASE_WIDTH = 94;
const PADDLE_HEIGHT = FIXED_PADDLE_HEIGHT;
// Positioned higher (84.5% of arena height) so mobile thumbs rest below the paddle without ever covering it!
const PADDLE_Y = WORLD_H - 124;
const PADDLE_MAX_SPEED_PX = 640;
const BALL_RADIUS = 10;

const POWERUP_WEIGHTS: Array<{ type: PowerUpType; weight: number }> = [
  // 6 Positive universal drops (balanced so runs stay tense & rewarding)
  { type: 'multiball', weight: 14 },
  { type: 'expand', weight: 15 },
  { type: 'laser', weight: 11 },
  { type: 'fireball', weight: 10 },
  { type: 'shield', weight: 12 },
  { type: 'extralife', weight: 1 },
  // 4 Negative universal drops (NO paddle inversion — exclusive to Marduk's Tablets of Destiny!)
  { type: 'shrink', weight: 9 },
  { type: 'speedup', weight: 8 },
  { type: 'slow_paddle', weight: 7 },
  { type: 'mini_ball', weight: 8 },
];

export interface StageCompletionLifeMetrics {
  remainingLives: number;
  livesLostInStage: number;
  relicDestroyed: boolean;
  maxComboReached: number;
  hadLastBallDrop: boolean;
}

export interface GameCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onLevelComplete: (
    worldId: GodThemeId,
    stageId: string,
    levelId: number,
    lootEarned: number,
    stars: number,
    isFinal: boolean,
    lifeMetrics?: StageCompletionLifeMetrics
  ) => void;
  onGameOver: (
    worldId: GodThemeId,
    stageId: string,
    levelId: number,
    lootEarned: number
  ) => void;
  onLoadoutChange?: (paddle: PaddleSkinId, ball: BallSkinId) => void;
  onBallTapPreLaunch?: () => void;
  onPoolHistoryUpdate?: (pantheonId: GodThemeId, recentHistory: SubBossPowerId[]) => void;
  onAbyssProgress?: (tier: number, depthMeters: number, totalLoot: number) => void;
}

export class ArkagodEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: GameCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private hudSyncTimer = 0;

  private world: WorldDef = getWorld('greece');
  private level: LevelDef = this.world.levels[0];
  private score = 0;
  private runLoot = 0; // Unified level pouch ("sacola"): Dracma (+1) & Cristal de Éter (+10)
  private lives = 3;
  private combo = 0;
  private maxLives = 5;
  private status: HudSnapshot['status'] = 'playing';
  private earnedStars = 0;

  private paddle!: Paddle;
  private balls: Ball[] = [];
  private bricks: Brick[] = [];
  private powerUps: PowerUpItem[] = [];
  private lootDrops: LootDrop[] = [];
  private lasers: LaserBolt[] = [];
  private boss: Boss | null = null;
  private bossProjectiles: BossProjectile[] = [];
  private skyLightnings: SkyLightningStrike[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private lightningArcs: LightningArc[] = [];
  private activeEffects: ActiveEffect[] = [];

  private shakeMagnitude = 0;
  private shakeX = 0;
  private shakeY = 0;
  private skyFlash = 0;

  // Power-up pacing & anti-drought control
  private dropsSpawnedInLevel = 0;
  private dropCooldown = 0;
  private bricksSinceLastDrop = 0;

  // Purchased Divine Powers state
  private powerLevels: Record<PowerId, number> = {
    upg_multiball: 0,
    upg_expand: 0,
    upg_laser: 0,
    upg_fireball: 0,
    upg_shield: 0,
    upg_extralife: 0,
    upg_shrink: 0,
    upg_speedup: 0,
    upg_slow_paddle: 0,
    upg_mini_ball: 0,
    thunder_blessing: 0,
    storm_orb: 0,
    aegis_temper: 0,
    steel_orb: 0,
    storm_ward: 0,
    midas_magnet: 0,
    midas_crystals: 0,
    relic_duration: 0,
    start_shield: 0,
  };
  private thunderCharge = 0;
  private stormOrbCooldown = 0;
  private startShieldApplied = false;

  // Strict 1-Paddle + 1-Orb loadout state (selectable ONLY before the phase launches!)
  private selectedPaddle: PaddleSkinId = 'classic';
  private selectedBall: BallSkinId = 'steel';
  private paddleLevels: Record<PaddleSkinId, number> = {
    classic: 0,
    thunder: 0,
    marduk: 0,
    solis: 0,
    fiery: 0,
    frost: 0,
    gold: 0,
  };
  private orbLevels: Record<BallSkinId, number> = {
    steel: 0,
    storm: 0,
    marduk: 0,
    aethel: 0,
    fiery: 0,
    frost: 0,
    solar: 0,
  };
  private unlockedPaddles: PaddleSkinId[] = ['classic'];
  private unlockedOrbs: BallSkinId[] = ['steel'];
  private phaseStarted = false;
  private stageElapsedActiveSec = 0;
  private secSinceLastPositiveDrop = 0;
  private attemptDropProfile: AttemptDropProfile = createAttemptDropProfile();
  private atroposHitsInStage = 0;
  private videoRevivesUsedInStage = 0;
  private boughtLivesUsedInStage = 0;
  private drachmasSpentOnLivesInStage = 0;
  private initialDestructibleBricks = 1;
  private livesLostInStage = 0;
  private relicDestroyedInStage = false;
  private maxComboInStage = 0;
  private hadLastBallDropInStage = false;
  private telemetrySentForRun = false;
  private ballPickerOpen = false;
  private stageClear = new StageClearSequence();
  private stageEndingLootWaitSec = 0;
  private arenaBounds = new ArenaBoundsController(WORLD_W, WORLD_H);
  private arenaReorg = new ArenaReorganizationDirector(WORLD_W, WORLD_H);
  private atroposThread = new AtroposThreadController();
  private readonly handleAtroposStrike = (brick: Brick): void => {
    this.atroposHitsInStage++;
    SoundDirector.onAtroposCut();
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 3.2);
    this.damageBrick(brick, 1, false);
  };
  private mardukConvergence = new MardukConvergenceController(WORLD_W, WORLD_H);
  private bottomReversalCooldowns: Record<number, number> = {};
  private aethelEchoCooldowns: Record<number, number> = {};
  private bottomReversalFlashes: BottomReversalFlash[] = [];
  private arenaReorgEnabled = false;
  private paddleInversion: PaddleInversionState = createInitialPaddleInversionState();
  private destinyProximity: DestinyProximityState = computeDestinyProximityState('greece', 'phase', 1);
  private lastMouseHoverWorldX: number | null = null;
  private mardukTabletTelegraphPlayed = false;
  private chainStrikeQueue: {
    fromX: number;
    fromY: number;
    targets: Array<{ kind: 'brick'; brick: Brick } | { kind: 'boss' }>;
    damage: number;
    color: string;
    glowColor: string;
    sparkColor: string;
    timer: number;
    stepInterval: number;
  } | null = null;

  // Zeus sky-lightning hazard scheduler
  private lightningCooldown = 5;
  private bossAttackCounter = 0;
  private zeusTelegraphPlayed = false;

  // Cumulative defeated Sub-Boss superpower pool (diversity-first, occasional, zero phase scaling)
  private pantheonPowerPool: PantheonPowerPoolState | undefined = undefined;
  private eligiblePoolPowers: SubBossPowerDef[] = [];
  private poolSession: SubBossPowerSessionState = createInitialSessionPoolState();
  private activePoolPower: ActivePoolPowerRuntime | null = null;
  private poolNextCheckTimer = 999;
  private poolDirectionToggle: -1 | 1 = 1;
  private basePaddleY = PADDLE_Y;
  private abyssActive = false;
  private abyssBossPool: AbyssCampaignBossPool = {
    subBosses: [],
    finalBosses: [],
    allUnlocked: [],
    totalPossible: 15,
  };
  private abyssEncounterDeck: AbyssEncounterDeckState = createInitialEncounterDeckState();
  private abyssRowGen: AbyssRowGeneratorState = createAbyssRowGeneratorState();
  private secondaryBoss: Boss | null = null;
  private abyssPhase: 'descending' | 'clearing_boss_gap' | 'boss_fight' = 'descending';
  private abyssElapsedDescentSec = 0;
  private abyssTotalRunSec = 0;
  private abyssDepthPx = 0;
  private abyssDepthMeters = 0;
  private abyssNextBossDepthM = ABYSS_FIRST_BOSS_DEPTH_M;
  private abyssBossesDefeated = 0;
  private abyssRowCounter = 0;
  private abyssLastReportedDepthM = 0;
  private abyssCrushed = false;
  private abyssMoveState: 'moving' | 'paused' = 'moving';
  private abyssBreatherTimer = 7.5;
  private abyssSeismicTimer = 0;
  private abyssGoldenFeverSec = 0;
  private abyssPeakArenaBricks = 48;
  private abyssCleanRushActive = false;
  private abyssDangerProximity = 0;
  private abyssDropLimiter: AbyssDropRateLimiterState = createAbyssDropRateLimiterState();
  private stageInitialBricksBottom = 368;
  private persistentTide: PersistentPoolTideState | null = null;

  private nextEntityId = 1;
  private controlMode: 'direct' | 'relative' = 'direct';
  private keysPressed = new Set<string>();
  private pointerActive = false;
  private pointerId: number | null = null;
  private lastPointerWorldX = WORLD_W / 2;
  private lastPointerWorldY = WORLD_H / 2;
  private pointerDragDistance = 0;
  private pointerStartedWithStuckBall = false;
  private pointerDownOnStuckBall = false;
  private bossDamageSinceDrop = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: GameCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    this.ctx = ctx;
    this.callbacks = callbacks;

    this.resizeCanvas();
    this.bindInput();
  }

  public setControlMode(mode: 'direct' | 'relative'): void {
    this.controlMode = mode;
  }

  public setPowerLevels(levels: Record<PowerId, number>): void {
    this.powerLevels = { ...levels };
  }

  public setPantheonPowerPool(pool?: PantheonPowerPoolState): void {
    this.pantheonPowerPool = pool;
  }

  public setLoadout(
    paddle: PaddleSkinId,
    ball: BallSkinId,
    paddleLevels?: Record<PaddleSkinId, number>,
    orbLevels?: Record<BallSkinId, number>,
    unlockedPaddles?: PaddleSkinId[],
    unlockedOrbs?: BallSkinId[]
  ): void {
    this.selectedPaddle = paddle;
    this.selectedBall = ball;
    if (paddleLevels) this.paddleLevels = { ...paddleLevels };
    if (orbLevels) this.orbLevels = { ...orbLevels };
    if (unlockedPaddles && unlockedPaddles.length > 0) this.unlockedPaddles = [...unlockedPaddles];
    if (unlockedOrbs && unlockedOrbs.length > 0) this.unlockedOrbs = [...unlockedOrbs];
  }

  public setBallPickerOpen(open: boolean): void {
    this.ballPickerOpen = open && !this.phaseStarted && this.status === 'playing';
  }

  public cyclePaddle(dir: -1 | 1): void {
    if (this.status !== 'playing' || this.phaseStarted) return;
    const next = cyclePaddleSkin(this.selectedPaddle, dir, this.unlockedPaddles);
    this.selectedPaddle = next.id;
    const stats = getPaddleScaledStats(next.id, this.paddleLevels[next.id] ?? 0);
    const nextW = PADDLE_BASE_WIDTH + (canPaddleExpand(next.id) ? stats.extraWidth : 0);
    this.paddle.baseWidth = nextW;
    this.paddle.width = nextW;
    this.paddle.height = FIXED_PADDLE_HEIGHT;
    this.paddle.hitFlash = 0.7;
    this.thunderCharge = 0;
    soundEngine.unlock();
    soundEngine.playUiClick();
    triggerHaptic('light');
    this.spawnSparks(this.paddle.x, this.paddle.y + 8, next.accent, 12);
    this.callbacks.onLoadoutChange?.(this.selectedPaddle, this.selectedBall);
    this.pushHudSnapshot();
  }

  public selectBall(ballId: BallSkinId): void {
    if (this.status !== 'playing' || this.phaseStarted) return;
    if (!this.unlockedOrbs.includes(ballId)) return;
    const next = getBallSkin(ballId);
    this.selectedBall = next.id;
    soundEngine.unlock();
    soundEngine.playEtherCollect();
    triggerHaptic('light');
    const stuck = this.balls[0];
    if (stuck) {
      this.spawnSparks(stuck.x, stuck.y, next.sparkColor, 14);
    }
    this.callbacks.onLoadoutChange?.(this.selectedPaddle, this.selectedBall);
    this.pushHudSnapshot();
  }

  public cycleBall(dir: -1 | 1): void {
    if (this.status !== 'playing' || this.phaseStarted) return;
    const next = cycleBallSkin(this.selectedBall, dir, this.unlockedOrbs);
    this.selectBall(next.id);
  }

  private getPaddleChargeSpec(): {
    hasPower: boolean;
    chargeMax: number;
    targets: number;
    damage: number;
  } {
    // Strict 1-Paddle rule: stats come exclusively from the single equipped Paddle and its level!
    const lvl = this.paddleLevels[this.selectedPaddle] ?? 0;
    const stats = getPaddleScaledStats(this.selectedPaddle, lvl);
    return {
      hasPower: stats.hasPower,
      chargeMax: stats.chargeRequired,
      targets: stats.targets,
      damage: stats.damage,
    };
  }

  private get isStageEnding(): boolean {
    return this.stageClear.isEndingOrCompleted();
  }

  public triggerMardukConvergence(): boolean {
    if (this.status !== 'playing' || this.stageClear.blocksCombatInput()) return false;
    const spec = this.getPaddleChargeSpec();
    const isConvergencePaddle =
      this.selectedPaddle === 'marduk' || this.selectedPaddle === 'solis';
    if (!isConvergencePaddle || !spec.hasPower || this.thunderCharge < spec.chargeMax) {
      return false;
    }

    const isSolis = this.selectedPaddle === 'solis';
    const lvl = this.paddleLevels[this.selectedPaddle] ?? 0;
    if (isSolis) {
      // Ensure Solis paddle convergence params stay strictly synchronized with 0..5 config
      getSolisPaddleParams(lvl);
    }
    const res = this.mardukConvergence.triggerMardukConvergence(
      this.bricks,
      this.balls,
      this.paddle.x,
      this.paddle.y,
      lvl,
      Boolean(this.boss),
      this.elapsedTime * 1000
    );
    if (!res.triggered) return false;

    this.thunderCharge = 0;
    this.paddle.hitFlash = 1.0;
    this.skyFlash = Math.max(this.skyFlash, 0.36);
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 7.0);
    if (isSolis) {
      SoundDirector.onAethelEclipseAlignment();
    } else {
      SoundDirector.onMardukConvergence();
    }
    triggerHaptic('heavy');
    this.spawnSparks(this.paddle.x, this.paddle.y, isSolis ? '#F5B942' : '#F59E0B', 18);
    this.spawnSparks(this.paddle.x, this.paddle.y, isSolis ? '#7DE8FF' : '#14B8A6', 10);
    this.spawnFloatingText(
      this.paddle.x,
      this.paddle.y - 24,
      isSolis ? 'PULSO DE CONVERGÊNCIA!' : 'CONVERGÊNCIA!',
      isSolis ? '#7DE8FF' : '#F5C542',
      1.12
    );
    this.pushHudSnapshot();
    return true;
  }

  public triggerThunderBlessing(): boolean {
    if (this.status !== 'playing' || this.stageClear.blocksCombatInput()) return false;
    if (this.selectedPaddle === 'marduk' || this.selectedPaddle === 'solis') {
      return this.triggerMardukConvergence();
    }
    const spec = this.getPaddleChargeSpec();
    if (!spec.hasPower || this.thunderCharge < spec.chargeMax) return false;

    const destructible = this.bricks.filter((b) => b.kind !== 'obsidian');
    if (destructible.length === 0 && !this.boss) return false;

    const skin = getPaddleSkin(this.selectedPaddle);
    this.thunderCharge = 0;
    this.skyFlash = 0.72;
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 9);
    if (this.selectedPaddle === 'fiery') {
      soundEngine.playExplosion();
    } else {
      soundEngine.playLightningStrike();
    }
    triggerHaptic('heavy');

    // Pre-plan a dramatic nearest-neighbor chain sequence that leaps step-by-step (~135ms/hop)
    const queueTargets: Array<{ kind: 'brick'; brick: Brick } | { kind: 'boss' }> = [];
    const remaining = [...destructible];
    let curX = this.paddle.x;
    let curY = this.paddle.y;

    for (let k = 0; k < spec.targets && remaining.length > 0; k++) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const bx = remaining[i].x + remaining[i].width / 2;
        const by = remaining[i].y + remaining[i].height / 2;
        const d = Math.hypot(bx - curX, by - curY);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      const nextBrick = remaining.splice(bestIdx, 1)[0];
      queueTargets.push({ kind: 'brick', brick: nextBrick });
      curX = nextBrick.x + nextBrick.width / 2;
      curY = nextBrick.y + nextBrick.height / 2;
    }

    if (this.boss) {
      queueTargets.push({ kind: 'boss' });
    }

    const boltColor =
      this.selectedPaddle === 'fiery'
        ? '#FF6B2B'
        : this.selectedPaddle === 'gold'
          ? '#F5C542'
          : '#00D4FF';
    const glowColor =
      this.selectedPaddle === 'fiery'
        ? '#FF3B30'
        : this.selectedPaddle === 'gold'
          ? '#FFB81C'
          : '#007BFF';

    // Slower, super-readable hop cadence so the player watches the lightning leap across bricks!
    const stepInterval = queueTargets.length > 8 ? 0.11 : 0.145;

    this.chainStrikeQueue = {
      fromX: this.paddle.x,
      fromY: this.paddle.y - 2,
      targets: queueTargets,
      damage: spec.damage,
      color: boltColor,
      glowColor,
      sparkColor: skin.barEnd,
      timer: 0,
      stepInterval,
    };

    // Fire the very first leap from the paddle immediately!
    this.advanceChainStrikeStep();

    // Olympic Gold paddle also grants a brief protective barrier on power surge
    if (this.selectedPaddle === 'gold') {
      const existing = this.activeEffects.find((e) => e.type === 'shield');
      if (existing) {
        existing.remaining = Math.max(existing.remaining, 5);
        existing.duration = Math.max(existing.duration, 5);
      } else {
        this.activeEffects.push({ type: 'shield', remaining: 5, duration: 5 });
      }
    }

    this.pushHudSnapshot();
    return true;
  }

  private advanceChainStrikeStep(): void {
    const seq = this.chainStrikeQueue;
    if (!seq || this.isStageEnding) return;

    while (seq.targets.length > 0) {
      const next = seq.targets.shift()!;
      if (next.kind === 'brick') {
        if (!this.bricks.includes(next.brick)) {
          continue;
        }
        const nx = next.brick.x + next.brick.width / 2;
        const ny = next.brick.y + next.brick.height / 2;
        this.spawnLightningArc(
          seq.fromX,
          seq.fromY,
          nx,
          ny,
          seq.color,
          3.8,
          0.85,
          seq.glowColor
        );
        this.spawnSparks(nx, ny, seq.sparkColor, 14);
        this.spawnSparks(nx, ny, '#FFFFFF', 6);
        this.shakeMagnitude = Math.max(this.shakeMagnitude, 4.5);
        this.skyFlash = Math.max(this.skyFlash, 0.22);
        soundEngine.playBrickBreak(Math.min(8, this.combo));
        this.damageBrick(next.brick, seq.damage, false);
        seq.fromX = nx;
        seq.fromY = ny;
        seq.timer = seq.stepInterval;
        return;
      }

      if (next.kind === 'boss' && this.boss) {
        const bx = this.boss.x;
        const by = this.boss.y;
        this.spawnLightningArc(
          seq.fromX,
          seq.fromY,
          bx,
          by,
          seq.color,
          4.6,
          0.95,
          seq.glowColor
        );
        this.spawnSparks(bx, by, '#FFFFFF', 16);
        this.shakeMagnitude = Math.max(this.shakeMagnitude, 8);
        soundEngine.playLightningStrike();
        this.damageBoss(seq.damage + 1, bx, by);
        seq.fromX = bx;
        seq.fromY = by;
        seq.timer = seq.stepInterval;
        return;
      }
    }

    this.chainStrikeQueue = null;
  }

  private updateChainStrikeQueue(dt: number): void {
    if (!this.chainStrikeQueue) return;
    this.chainStrikeQueue.timer -= dt;
    if (this.chainStrikeQueue.timer <= 0) {
      this.advanceChainStrikeStep();
    }
  }

  public resizeCanvas(): void {
    const rect = this.canvas.getBoundingClientRect();
    const rawDpr = window.devicePixelRatio || 1;
    // Cap physical backing buffer to 900x1600 (exact 2x of logical 450x800) so high-res tablets keep 60 FPS!
    const maxScaleForCap = rect.width > 0 ? 900 / rect.width : 2;
    const dpr = Math.max(1, Math.min(rawDpr, 2, maxScaleForCap));
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  private spawnAbyssRowAt(rowY: number): void {
    const generated = buildAsymmetricAbyssRow(
      this.abyssRowCounter++,
      this.abyssElapsedDescentSec,
      this.abyssDepthMeters,
      rowY,
      WORLD_W,
      this.abyssRowGen,
      () => this.nextEntityId++
    );
    this.bricks.push(...generated.bricks);
    for (const loot of generated.embeddedLoot) {
      this.spawnSingleLoot(loot.kind, loot.amount, loot.x, loot.y, loot.color);
    }
  }

  public startAbyssRun(bossPool: AbyssCampaignBossPool, carryLives = 3): void {
    this.abyssActive = true;
    this.abyssBossPool = bossPool;
    this.abyssEncounterDeck = createInitialEncounterDeckState();
    this.abyssRowGen = createAbyssRowGeneratorState();
    this.secondaryBoss = null;
    this.abyssPhase = 'descending';
    this.abyssElapsedDescentSec = 0;
    this.abyssTotalRunSec = 0;
    this.abyssDepthPx = 0;
    this.abyssDepthMeters = 0;
    this.abyssNextBossDepthM = ABYSS_FIRST_BOSS_DEPTH_M;
    this.abyssBossesDefeated = 0;
    this.abyssRowCounter = 0;
    this.abyssLastReportedDepthM = 0;
    this.abyssCrushed = false;
    this.abyssMoveState = 'moving';
    this.abyssBreatherTimer = 7.5;
    this.abyssSeismicTimer = 0;
    this.abyssGoldenFeverSec = 0;
    this.abyssPeakArenaBricks = 48;
    this.abyssCleanRushActive = false;
    this.abyssDangerProximity = 0;
    this.abyssDropLimiter = createAbyssDropRateLimiterState();

    const baseLevel = buildAbyssBaseLevelDef();
    const world = getWorld('greece');
    this.beginLevelRun(world, baseLevel, 0, carryLives, false);

    // Pack the top with asymmetric brick-bond sculpted rows (bottom-to-top so figures read right-side up!)
    this.bricks = [];
    for (let i = 0; i < ABYSS_INITIAL_ROWS; i++) {
      const rowY = 24 + (ABYSS_INITIAL_ROWS - 1 - i) * ABYSS_ROW_STEP_PX;
      this.spawnAbyssRowAt(rowY);
    }
    this.abyssPeakArenaBricks = Math.max(36, this.bricks.length);

    this.spawnFloatingText(
      WORLD_W / 2,
      WORLD_H * 0.56,
      'ABISMO INFINITO',
      '#7DE8FF',
      1.18
    );
    this.pushHudSnapshot();
  }

  public startCampaign(
    worldId: GodThemeId,
    stageIdOrLevelId: string | number,
    carryScore = 0,
    carryLives = 3
  ): void {
    this.abyssActive = false;
    this.secondaryBoss = null;
    this.abyssPhase = 'descending';
    this.abyssElapsedDescentSec = 0;
    this.abyssDepthPx = 0;
    this.abyssDepthMeters = 0;
    this.abyssCrushed = false;
    const world = getWorld(worldId);
    const found =
      typeof stageIdOrLevelId === 'string'
        ? world.levels.find((l) => l.stageId === stageIdOrLevelId) ?? world.levels[0]
        : world.levels.find((l) => l.id === stageIdOrLevelId) ?? world.levels[0];
    this.beginLevelRun(world, found, carryScore, carryLives, false);
  }

  private beginLevelRun(
    world: WorldDef,
    level: LevelDef,
    carryScore: number,
    carryLives: number,
    preserveRunLoot: boolean
  ): void {
    this.world = world;
    this.level = level;
    this.maxLives = this.abyssActive ? 5 : getMaxLivesCapForWorld(world.id);
    this.score = carryScore;
    if (!preserveRunLoot) {
      this.runLoot = 0;
    }
    this.lives = Math.max(1, Math.min(this.maxLives, carryLives));
    this.combo = 0;
    this.livesLostInStage = 0;
    this.relicDestroyedInStage = false;
    this.maxComboInStage = 0;
    this.hadLastBallDropInStage = false;
    this.earnedStars = 0;
    this.status = 'playing';

    this.powerUps = [];
    this.lootDrops = [];
    this.lasers = [];
    this.bossProjectiles = [];
    this.skyLightnings = [];
    this.activePoolPower = null;
    this.particles = [];
    this.floatingTexts = [];
    this.lightningArcs = [];
    this.activeEffects = [];
    this.shakeMagnitude = 0;
    this.skyFlash = 0;
    this.dropsSpawnedInLevel = 0;
    this.dropCooldown = 1.4;
    this.bricksSinceLastDrop = 0;
    this.thunderCharge = 0;
    this.stormOrbCooldown = 0;
    this.startShieldApplied = false;
    this.phaseStarted = false;
    this.stageElapsedActiveSec = 0;
    this.secSinceLastPositiveDrop = 0;
    this.attemptDropProfile = createAttemptDropProfile();
    this.atroposHitsInStage = 0;
    this.videoRevivesUsedInStage = 0;
    this.boughtLivesUsedInStage = 0;
    this.drachmasSpentOnLivesInStage = 0;
    this.telemetrySentForRun = false;
    this.ballPickerOpen = false;
    this.stageClear.reset();
    this.stageEndingLootWaitSec = 0;
    this.arenaBounds.reset();
    this.arenaReorg.reset();
    this.atroposThread.reset();
    this.mardukConvergence.reset();
    this.bottomReversalCooldowns = {};
    this.aethelEchoCooldowns = {};
    this.bottomReversalFlashes = [];
    this.paddleInversion = createInitialPaddleInversionState();
    this.lastMouseHoverWorldX = null;
    this.mardukTabletTelegraphPlayed = false;
    this.destinyProximity = computeDestinyProximityState(
      this.world.id,
      this.level.encounterKind,
      this.level.id,
      Math.max(1, this.world.levels.length - 1)
    );
    // Arena Reorganization runs ONLY on regular Mesopotamia phases (`random_shuffle`) and Marduk Final Boss (`marduk_self_protect`).
    // STRICT RULE: Sub-Bosses NEVER receive the Final Boss's superpower (and disabled in Endless Abyss)!
    this.arenaReorgEnabled =
      !this.abyssActive &&
      shouldRunArenaReorganization(this.world.id, this.level.encounterKind);
    if (this.arenaReorgEnabled) {
      if (this.level.encounterKind === 'final_boss') {
        const mZones = computeMesopotamiaLayoutZones(WORLD_H);
        const topY = mZones.blocksTop + 6;
        const maxRows = Math.max(4, Math.floor((mZones.blocksBottom - topY) / 24));
        this.arenaReorg.configureForStage(
          topY,
          maxRows,
          MESO_FINAL_BOSS_CONFIG.reorganization.idleMaxSec,
          true
        );
      } else {
        this.arenaReorg.configureForStage(
          76,
          11,
          computePhaseReorganizationIdleSec(this.destinyProximity.progress),
          false
        );
      }
    } else {
      this.arenaReorg.configureForStage(76, 11, computePhaseReorganizationIdleSec(0.5), false);
    }
    this.chainStrikeQueue = null;
    this.bossDamageSinceDrop = 0;
    this.bossAttackCounter = 0;
    this.zeusTelegraphPlayed = false;

    // Resolve cumulative per-pantheon defeated Sub-Boss superpowers eligible for this stage (zero phase scaling!)
    // Both Zeus (Greece) and Marduk (Mesopotamia) summon all 4 defeated sub-boss powers of their Pantheon!
    const effectivePool =
      this.pantheonPowerPool && this.pantheonPowerPool.pantheonId === this.world.id
        ? this.pantheonPowerPool
        : createEmptyPantheonPowerPool(this.world.id);
    this.eligiblePoolPowers = getEligibleSubBossPowersForStage(
      effectivePool,
      this.level.blockIndex,
      this.level.encounterKind
    );
    this.poolSession = createInitialSessionPoolState(effectivePool);
    this.activePoolPower = null;
    this.poolNextCheckTimer =
      this.eligiblePoolPowers.length > 0
        ? getEffectivePoolTriggerConfig(this.level.encounterKind).initialGraceSec
        : 999;

    // Initial calm grace period before first lightning strike
    if (this.level.zeusHazard) {
      this.lightningCooldown = Math.max(5.5, this.level.zeusHazard.intervalMin * 0.78);
    } else {
      this.lightningCooldown = 999;
    }

    const paddleStats = getPaddleScaledStats(
      this.selectedPaddle,
      this.paddleLevels[this.selectedPaddle] ?? 0
    );
    const startPaddleW =
      PADDLE_BASE_WIDTH + (canPaddleExpand(this.selectedPaddle) ? paddleStats.extraWidth : 0);

    const isIrisStage = this.level.boss?.kind === 'iris';
    const isHadesStage = this.level.boss?.kind === 'hades';
    const isPoseidonStage = this.level.boss?.kind === 'poseidon';
    const isAthenaStage = this.level.boss?.kind === 'athena';
    const isMesoSubStage =
      this.level.boss?.kind === 'pazuzu' ||
      this.level.boss?.kind === 'ishtar' ||
      this.level.boss?.kind === 'gilgamesh' ||
      this.level.boss?.kind === 'tiamat';
    const isMesoFinalStage = this.level.boss?.kind === 'marduk';
    const isAethelSubStage =
      this.level.boss?.kind === 'vaelen' ||
      this.level.boss?.kind === 'soryn' ||
      this.level.boss?.kind === 'kaelor' ||
      this.level.boss?.kind === 'nyra';
    const isAethelFinalStage = this.level.boss?.kind === 'archon_solis';
    const irisZones = isIrisStage ? computeIrisLayoutZones(WORLD_H) : null;
    const hadesZones = isHadesStage ? computeHadesLayoutZones(WORLD_H) : null;
    const poseidonZones = isPoseidonStage ? computePoseidonLayoutZones(WORLD_H) : null;
    const athenaZones = isAthenaStage ? computeAthenaLayoutZones(WORLD_H) : null;
    const mesoZones =
      isMesoSubStage || isMesoFinalStage ? computeMesopotamiaLayoutZones(WORLD_H) : null;
    const aethelZones =
      isAethelSubStage || isAethelFinalStage ? computeAethelLayoutZones(WORLD_H) : null;
    const zonedPaddleTop =
      irisZones?.paddleTop ??
      hadesZones?.paddleTop ??
      poseidonZones?.paddleTop ??
      athenaZones?.paddleTop ??
      mesoZones?.paddleTop ??
      aethelZones?.paddleTop;
    const zonedPaddleBottom =
      irisZones?.paddleBottom ??
      hadesZones?.paddleBottom ??
      poseidonZones?.paddleBottom ??
      athenaZones?.paddleBottom ??
      mesoZones?.paddleBottom ??
      aethelZones?.paddleBottom;
    const paddleY =
      zonedPaddleTop !== undefined && zonedPaddleBottom !== undefined
        ? Math.min(zonedPaddleBottom - PADDLE_HEIGHT, Math.max(zonedPaddleTop, PADDLE_Y))
        : PADDLE_Y;
    this.basePaddleY = paddleY;

    this.paddle = {
      x: WORLD_W / 2,
      y: paddleY,
      width: startPaddleW,
      baseWidth: startPaddleW,
      height: PADDLE_HEIGHT,
      targetX: WORLD_W / 2,
      laserActive: false,
      laserCooldown: 0,
      hitFlash: 0,
      stunTimer: 0,
      invulnTimer: 0,
    };

    this.boss = this.level.boss ? this.createBoss(this.level.boss) : null;
    SoundDirector.setMusicMode(
      this.level.encounterKind === 'final_boss'
        ? 'final_boss'
        : this.level.encounterKind === 'sub_boss'
          ? 'sub_boss'
          : 'ambient',
      1.0
    );

    if (isIrisStage && irisZones && this.boss?.irisState) {
      // Mandatory load-time anti-overlap validation:
      // irisZone (0%..24%), gapZone (24%..30%), blocksZone (30%..64%), paddleZone (84%..92%),
      // and horizontal Refraction Wall strictly between blocksZone.bottom and paddleZone.top
      const irisVisualHalfH = 76; // drawSize 148 -> strictly inside irisZone [0..192]
      const irisRect = {
        top: Math.max(irisZones.irisTop, Math.round(this.boss.baseY - irisVisualHalfH)),
        bottom: Math.min(irisZones.irisBottom, Math.round(this.boss.baseY + irisVisualHalfH)),
      };
      const rw = this.boss.irisState.refractionWall;
      const wallRect = {
        top: rw.arc.topY,
        bottom: rw.arc.bottomY,
      };
      const rowStep = 25; // brickH 22 + gap 3
      const preCheck = validateIrisLayoutZones(
        WORLD_H,
        irisRect,
        {
          top: irisZones.blocksTop + 6,
          bottom: irisZones.blocksTop + 6 + this.level.layout.length * rowStep,
        },
        rowStep,
        wallRect
      );
      const safeStartY = Math.max(irisZones.blocksTop + 6, preCheck.adjustedStartY);
      this.bricks = buildLevelBricks(
        this.level,
        WORLD_W,
        safeStartY,
        preCheck.maxRowsAllowed
      );

      // Load-time assertion verifying irisRect.bottom + minGap <= blocksRect.top & safe wall corridor
      if (this.bricks.length > 0) {
        const blocksTop = Math.min(...this.bricks.map((b) => b.y));
        const blocksBottom = Math.max(...this.bricks.map((b) => b.y + b.height));
        const postCheck = validateIrisLayoutZones(
          WORLD_H,
          irisRect,
          { top: blocksTop, bottom: blocksBottom },
          rowStep,
          wallRect
        );
        console.assert(
          postCheck.valid,
          `[ArkaGod IrisLayoutValidator] ${postCheck.reason ?? 'Zone violation'}`,
          postCheck
        );
      }
    } else if (isHadesStage && hadesZones && this.boss?.hadesState) {
      // Mandatory load-time anti-overlap validation for Hades:
      // hadesZone (0%..24%), gapZone (24%..30%), blocksZone (30%..64%), paddleZone (84%..92%)
      const hadesVisualHalfH = 76;
      const hadesRect = {
        top: Math.max(hadesZones.hadesTop, Math.round(this.boss.baseY - hadesVisualHalfH)),
        bottom: Math.min(hadesZones.hadesBottom, Math.round(this.boss.baseY + hadesVisualHalfH)),
      };
      const rowStep = 25;
      const preCheck = validateHadesLayoutZones(
        WORLD_H,
        hadesRect,
        {
          top: hadesZones.blocksTop + 6,
          bottom: hadesZones.blocksTop + 6 + this.level.layout.length * rowStep,
        },
        rowStep
      );
      const safeStartY = Math.max(hadesZones.blocksTop + 6, preCheck.adjustedStartY);
      this.bricks = buildLevelBricks(
        this.level,
        WORLD_W,
        safeStartY,
        preCheck.maxRowsAllowed
      );

      if (this.bricks.length > 0) {
        const blocksTop = Math.min(...this.bricks.map((b) => b.y));
        const blocksBottom = Math.max(...this.bricks.map((b) => b.y + b.height));
        const postCheck = validateHadesLayoutZones(
          WORLD_H,
          hadesRect,
          { top: blocksTop, bottom: blocksBottom },
          rowStep
        );
        console.assert(
          postCheck.valid,
          `[ArkaGod HadesLayoutValidator] ${postCheck.reason ?? 'Zone violation'}`,
          postCheck
        );
      }
    } else if (isPoseidonStage && poseidonZones && this.boss?.poseidonState) {
      // Mandatory load-time anti-overlap validation for Poseidon:
      // poseidonZone (0%..24%), gapZone (24%..30%), blocksZone (30%..64%), paddleZone (84%..92%)
      const poseidonVisualHalfH = 76;
      const poseidonRect = {
        top: Math.max(poseidonZones.poseidonTop, Math.round(this.boss.baseY - poseidonVisualHalfH)),
        bottom: Math.min(
          poseidonZones.poseidonBottom,
          Math.round(this.boss.baseY + poseidonVisualHalfH)
        ),
      };
      const rowStep = 25;
      const preCheck = validatePoseidonLayoutZones(
        WORLD_H,
        poseidonRect,
        {
          top: poseidonZones.blocksTop + 6,
          bottom: poseidonZones.blocksTop + 6 + this.level.layout.length * rowStep,
        },
        rowStep,
        PADDLE_HEIGHT
      );
      const safeStartY = Math.max(poseidonZones.blocksTop + 6, preCheck.adjustedStartY);
      this.bricks = buildLevelBricks(
        this.level,
        WORLD_W,
        safeStartY,
        preCheck.maxRowsAllowed
      );

      if (this.bricks.length > 0) {
        const blocksTop = Math.min(...this.bricks.map((b) => b.y));
        const blocksBottom = Math.max(...this.bricks.map((b) => b.y + b.height));
        const postCheck = validatePoseidonLayoutZones(
          WORLD_H,
          poseidonRect,
          { top: blocksTop, bottom: blocksBottom },
          rowStep,
          PADDLE_HEIGHT
        );
        console.assert(
          postCheck.valid,
          `[ArkaGod PoseidonLayoutValidator] ${postCheck.reason ?? 'Zone violation'}`,
          postCheck
        );
      }

      const ps = this.boss.poseidonState;
      const minSafePadY =
        ps.zones.blocksBottom + POSEIDON_SUB_BOSS_CONFIG.waterLevelConfig.minClearanceBelowBlocks;
      this.persistentTide = null;
      this.paddle.y = computeCoupledPaddleY(
        this.basePaddleY,
        ps.currentWaterY,
        ps.baseWaterY,
        ps.maxWaterY,
        ps.shieldCouplingRatio,
        minSafePadY
      );
    } else if (isAthenaStage && athenaZones && this.boss?.athenaState) {
      // Mandatory load-time anti-overlap validation for Athena:
      // athenaZone (0%..24%), gapZone (24%..30%), blocksZone (30%..64%), paddleZone (84%..92%)
      const athenaVisualHalfH = 76;
      const athenaRect = {
        top: Math.max(athenaZones.athenaTop, Math.round(this.boss.baseY - athenaVisualHalfH)),
        bottom: Math.min(athenaZones.athenaBottom, Math.round(this.boss.baseY + athenaVisualHalfH)),
      };
      const rowStep = 25;
      const preCheck = validateAthenaLayoutZones(
        WORLD_H,
        athenaRect,
        {
          top: athenaZones.blocksTop + 6,
          bottom: athenaZones.blocksTop + 6 + this.level.layout.length * rowStep,
        },
        rowStep
      );
      const safeStartY = Math.max(athenaZones.blocksTop + 6, preCheck.adjustedStartY);
      this.bricks = buildLevelBricks(
        this.level,
        WORLD_W,
        safeStartY,
        preCheck.maxRowsAllowed
      );

      if (this.bricks.length > 0) {
        const blocksTop = Math.min(...this.bricks.map((b) => b.y));
        const blocksBottom = Math.max(...this.bricks.map((b) => b.y + b.height));
        const postCheck = validateAthenaLayoutZones(
          WORLD_H,
          athenaRect,
          { top: blocksTop, bottom: blocksBottom },
          rowStep
        );
        console.assert(
          postCheck.valid,
          `[ArkaGod AthenaLayoutValidator] ${postCheck.reason ?? 'Zone violation'}`,
          postCheck
        );
      }
    } else if (isMesoSubStage && mesoZones && this.boss?.mesopotamiaState) {
      const mesoVisualHalfH = 76;
      const bossRect = {
        top: Math.max(mesoZones.bossTop, Math.round(this.boss.baseY - mesoVisualHalfH)),
        bottom: Math.min(mesoZones.bossBottom, Math.round(this.boss.baseY + mesoVisualHalfH)),
      };
      const rowStep = 25;
      const preCheck = validateMesopotamiaLayoutZones(
        WORLD_H,
        bossRect,
        {
          top: mesoZones.blocksTop + 6,
          bottom: mesoZones.blocksTop + 6 + this.level.layout.length * rowStep,
        },
        rowStep
      );
      const safeStartY = Math.max(mesoZones.blocksTop + 6, preCheck.adjustedStartY);
      this.bricks = buildLevelBricks(this.level, WORLD_W, safeStartY, preCheck.maxRowsAllowed);
      if (this.bricks.length > 0) {
        const blocksTop = Math.min(...this.bricks.map((b) => b.y));
        const blocksBottom = Math.max(...this.bricks.map((b) => b.y + b.height));
        const postCheck = validateMesopotamiaLayoutZones(
          WORLD_H,
          bossRect,
          { top: blocksTop, bottom: blocksBottom },
          rowStep
        );
        console.assert(
          postCheck.valid,
          `[ArkaGod MesopotamiaLayoutValidator] ${postCheck.reason ?? 'Zone violation'}`,
          postCheck
        );
      }
    } else if (isMesoFinalStage && mesoZones && this.boss) {
      const mesoVisualHalfH = 76;
      const bossRect = {
        top: Math.max(mesoZones.bossTop, Math.round(this.boss.baseY - mesoVisualHalfH)),
        bottom: Math.min(mesoZones.bossBottom, Math.round(this.boss.baseY + mesoVisualHalfH)),
      };
      const rowStep = 24;
      const preCheck = validateMesopotamiaLayoutZones(
        WORLD_H,
        bossRect,
        {
          top: mesoZones.blocksTop + 6,
          bottom: mesoZones.blocksTop + 6 + this.level.layout.length * rowStep,
        },
        rowStep
      );
      const safeStartY = Math.max(mesoZones.blocksTop + 6, preCheck.adjustedStartY);
      this.bricks = buildLevelBricks(this.level, WORLD_W, safeStartY, preCheck.maxRowsAllowed);
      if (this.bricks.length > 0) {
        const blocksTop = Math.min(...this.bricks.map((b) => b.y));
        const blocksBottom = Math.max(...this.bricks.map((b) => b.y + b.height));
        const postCheck = validateMesopotamiaLayoutZones(
          WORLD_H,
          bossRect,
          { top: blocksTop, bottom: blocksBottom },
          rowStep
        );
        console.assert(
          postCheck.valid,
          `[ArkaGod MesoFinalLayoutValidator] ${postCheck.reason ?? 'Zone violation'}`,
          postCheck
        );
      }
    } else if ((isAethelSubStage || isAethelFinalStage) && aethelZones && this.boss) {
      const aethelVisualHalfH = 76;
      const bossBottom = Math.min(aethelZones.bossBottom, Math.round(this.boss.baseY + aethelVisualHalfH));
      const rowStep = isAethelFinalStage ? 24 : 25;
      const maxRowsAllowed = Math.max(
        1,
        Math.floor((aethelZones.blocksBottom - (aethelZones.blocksTop + 6)) / rowStep)
      );
      const safeStartY = aethelZones.blocksTop + 6;
      this.bricks = buildLevelBricks(this.level, WORLD_W, safeStartY, maxRowsAllowed);
      if (this.bricks.length > 0) {
        const blocksTop = Math.min(...this.bricks.map((b) => b.y));
        const postCheck = validateAethelLayoutZones(aethelZones, bossBottom, blocksTop);
        console.assert(
          postCheck.valid,
          `[ArkaGod AethelLayoutValidator] ${postCheck.reason ?? 'Zone violation'}`,
          postCheck
        );
      }
    } else {
      const topOffset = this.level.boss ? 248 : 76;
      this.bricks = buildLevelBricks(this.level, WORLD_W, topOffset);
    }

    this.stageInitialBricksBottom =
      this.bricks.length > 0
        ? Math.max(...this.bricks.map((b) => b.y + b.height))
        : 368;

    // Enable static eliminable water controller in regular phases AND Zeus Final Battle (never on Poseidon, Meso Final, or Aethel Final!)
    if (!isPoseidonStage && !isMesoFinalStage && !isAethelFinalStage) {
      this.persistentTide = createInitialPersistentPoolTideState(
        WORLD_H,
        this.basePaddleY,
        PADDLE_HEIGHT,
        this.stageInitialBricksBottom
      );
    } else {
      this.persistentTide = null;
    }

    this.initialDestructibleBricks = Math.max(
      1,
      this.bricks.filter((b) => b.kind !== 'obsidian').length
    );
    this.balls = [this.createStuckBall()];

    this.pushHudSnapshot();
    this.startLoop();
  }

  public getScore(): number {
    return this.score;
  }

  public getLives(): number {
    return this.lives;
  }

  public getWorldId(): GodThemeId {
    return this.world.id;
  }

  public getLevelId(): number {
    return this.level.id;
  }

  public togglePause(): void {
    if (this.stageClear.blocksCombatInput()) return;
    if (this.status === 'playing') {
      this.status = 'paused';
      this.pushHudSnapshot();
    } else if (this.status === 'paused') {
      this.status = 'playing';
      this.lastTimestamp = performance.now();
      this.pushHudSnapshot();
    }
  }

  public setPaused(paused: boolean): void {
    if (this.stageClear.blocksCombatInput()) return;
    if (paused && this.status === 'playing') {
      this.status = 'paused';
      this.pushHudSnapshot();
    } else if (!paused && this.status === 'paused') {
      this.status = 'playing';
      this.lastTimestamp = performance.now();
      this.pushHudSnapshot();
    }
  }

  public reviveWithExtraLife(source?: 'video' | 'drachmas', drachmasCost = 0): boolean {
    if (this.status !== 'game_over' || this.abyssActive) return false;

    if (source === 'video') {
      this.videoRevivesUsedInStage += 1;
    } else if (source === 'drachmas') {
      this.boughtLivesUsedInStage += 1;
      this.drachmasSpentOnLivesInStage += Math.max(0, Math.floor(drachmasCost));
    }

    this.lives = 1;
    this.status = 'playing';
    this.stageClear.reset();
    this.combo = 0;
    this.activeEffects = [];
    this.lasers = [];
    this.bossProjectiles = [];
    this.skyLightnings = [];
    const preserveNyraPool = this.activePoolPower?.id === 'nyra_ash_tide';
    if (!preserveNyraPool) {
      this.activePoolPower = null;
      this.arenaBounds.beginRetract();
      if (this.eligiblePoolPowers.length > 0) {
        this.poolNextCheckTimer = getEffectivePoolTriggerConfig(
          this.level.encounterKind
        ).globalCooldownSec;
      }
    }

    if (this.boss?.mesopotamiaState && this.boss.mesopotamiaState.aethelKind !== 'nyra') {
      releaseAllUrukChainCaptures(this.balls, this.boss.mesopotamiaState.urukChains);
      this.boss.mesopotamiaState.fsmState = 'idle';
      this.boss.mesopotamiaState.stateTimer = 3.2;
      this.boss.mesopotamiaState.stateDuration = 3.2;
      this.boss.mesopotamiaState.desertGale = null;
      this.boss.mesopotamiaState.ishtarStar = null;
      this.boss.mesopotamiaState.urukChains = null;
      this.boss.mesopotamiaState.chaosWalls = null;
      this.boss.mesopotamiaState.orbitalWindow = null;
      this.boss.mesopotamiaState.stagedRefraction = null;
      this.boss.mesopotamiaState.magneticRail = null;
      this.boss.mesopotamiaState.visibilityEclipse = null;
    }

    if (this.boss?.irisState) {
      this.boss.irisState.fsmState = 'idle';
      this.boss.irisState.stateTimer = IRIS_SUB_BOSS_CONFIG.refractionWall.cooldownSec * 0.75;
      this.boss.irisState.refractionWall.phase = 'inactive';
      this.boss.irisState.refractionWall.phaseTimer = 0;
      this.boss.irisState.refractionWall.ballCooldowns = {};
      this.boss.irisState.refractionWall.lastCrossFlash = 0;
    }
    if (this.boss?.hadesState) {
      this.boss.hadesState.fsmState = 'idle';
      this.boss.hadesState.stateTimer = HADES_SUB_BOSS_CONFIG.erebusRifts.switchIntervalSec * 0.75;
      this.boss.hadesState.stateDuration = this.boss.hadesState.stateTimer;
      this.boss.hadesState.rifts = null;
    }
    if (this.boss?.athenaState) {
      this.boss.athenaState.fsmState = 'idle';
      this.boss.athenaState.stateTimer = ATHENA_SUB_BOSS_CONFIG.shieldConfig.idleDurationSec * 0.75;
      this.boss.athenaState.stateDuration = this.boss.athenaState.stateTimer;
      this.boss.athenaState.shield = null;
    }
    if (this.boss?.poseidonState) {
      // Mandatory persistence hook (`resetOnLifeLost: false`): preserve exact currentWaterY & targetWaterY across respawn & 30s ad revive!
      const ps = this.boss.poseidonState;
      ps.currentWaterY = preserveTideOnLifeLost(
        ps.currentWaterY,
        ps.baseWaterY,
        ps.maxWaterY,
        ps.resetOnLifeLost
      );
      ps.targetWaterY = preserveTideOnLifeLost(
        ps.targetWaterY,
        ps.baseWaterY,
        ps.maxWaterY,
        ps.resetOnLifeLost
      );
      ps.recedeTargetY = null;
      ps.recedePulse = 0;
      ps.waterVelocityY = 0;
      ps.fsmState = ps.targetWaterY < ps.baseWaterY ? 'established_tide' : 'tide_cleared';
      const minSafePadY =
        ps.zones.blocksBottom + POSEIDON_SUB_BOSS_CONFIG.waterLevelConfig.minClearanceBelowBlocks;
      this.paddle.y = computeCoupledPaddleY(
        this.basePaddleY,
        ps.currentWaterY,
        ps.baseWaterY,
        ps.maxWaterY,
        ps.shieldCouplingRatio,
        minSafePadY
      );
    } else if (this.persistentTide) {
      const pt = this.persistentTide;
      pt.currentWaterY = preserveTideOnLifeLost(
        pt.currentWaterY,
        pt.baseWaterY,
        pt.maxWaterY,
        pt.resetOnLifeLost
      );
      pt.targetWaterY = preserveTideOnLifeLost(
        pt.targetWaterY,
        pt.baseWaterY,
        pt.maxWaterY,
        pt.resetOnLifeLost
      );
      pt.telegraphActive = false;
      pt.telegraphProgress = 0;
      pt.waterVelocityY = 0;
      this.paddle.y = computeCoupledPaddleY(
        this.basePaddleY,
        pt.currentWaterY,
        pt.baseWaterY,
        pt.maxWaterY,
        pt.shieldCouplingRatio,
        pt.minSafePaddleY
      );
    } else {
      this.paddle.y = this.basePaddleY;
    }

    this.paddle.x = WORLD_W / 2;
    this.paddle.targetX = WORLD_W / 2;
    this.paddle.width = this.paddle.baseWidth;
    this.paddle.laserActive = false;
    this.paddle.stunTimer = 0;
    this.paddle.invulnTimer = 2.0;
    // Video revive grants +1 LIFE + 3s protective base shield; Drachma revive grants +1 LIFE only!
    const grantVideoShield = source === 'video';
    if (grantVideoShield) {
      const existingShield = this.activeEffects.find((e) => e.type === 'shield');
      if (existingShield) {
        existingShield.remaining = Math.max(existingShield.remaining, 3.0);
        existingShield.duration = Math.max(existingShield.duration, 3.0);
      } else {
        this.activeEffects.push({ type: 'shield', remaining: 3.0, duration: 3.0 });
      }
    }
    this.paddleInversion = createInitialPaddleInversionState();
    this.arenaReorg.reset();

    if (this.level.zeusHazard) {
      this.lightningCooldown = Math.max(6.0, this.level.zeusHazard.intervalMin * 0.85);
    }

    this.balls = [this.createStuckBall()];
    this.lastTimestamp = performance.now();
    this.spawnSparks(this.paddle.x, this.paddle.y, grantVideoShield ? '#4DE896' : '#ff6b8b', 18);
    this.spawnFloatingText(
      this.paddle.x,
      this.paddle.y - 24,
      grantVideoShield ? '♥ +1 VIDA • ESCUDO 3s' : '♥ +1 VIDA',
      grantVideoShield ? '#4DE896' : '#ff8aa3',
      1.15
    );
    soundEngine.playPowerUp(false);
    triggerHaptic('medium');
    this.pushHudSnapshot();
    return true;
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public finalizeLossTelemetry(): void {
    if (!this.telemetrySentForRun && this.status === 'game_over') {
      this.emitStageTelemetry('loss', 0);
    }
  }

  public destroy(): void {
    if (this.phaseStarted && !this.telemetrySentForRun) {
      if (this.status === 'game_over') {
        this.emitStageTelemetry('loss', 0);
      } else if (this.stageElapsedActiveSec >= 3) {
        this.emitStageTelemetry('quit', 0);
      }
    }
    this.stop();
    SoundDirector.setMusicMode('ambient', 1.0);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('resize', this.handleResize);
  }

  private emitStageTelemetry(outcome: StageTelemetryOutcome, stars: number): void {
    if (this.telemetrySentForRun && outcome !== 'win') return;
    this.telemetrySentForRun = true;
    reportStageTelemetry({
      stageId: this.abyssActive ? 'abyss_infinite' : this.level.stageId,
      worldId: this.world.id,
      levelName: this.abyssActive ? 'Abismo Infinito' : this.level.name,
      encounterKind: this.level.encounterKind,
      outcome,
      durationSec: this.stageElapsedActiveSec,
      stars,
      livesLeft: Math.max(0, this.lives),
      positiveDropsSpawned: this.dropsSpawnedInLevel,
      atroposHits: this.atroposHitsInStage,
      videoRevivesUsed: this.videoRevivesUsedInStage,
      boughtLivesUsed: this.boughtLivesUsedInStage,
      drachmasSpentOnLives: this.drachmasSpentOnLivesInStage,
      drachmasEarned: this.runLoot,
      abyssTier: this.abyssActive ? ABYSS_GLOBAL_RECORD_KEY : undefined,
      abyssDepthMeters: this.abyssActive ? this.abyssDepthMeters : undefined,
    });
  }

  private createBoss(cfg: BossConfig): Boss {
    if (cfg.kind === 'iris') {
      const irisState = createInitialIrisState(WORLD_W, WORLD_H);
      const hpInfo = getIrisTotalHp(irisState);
      return {
        kind: 'iris',
        name: cfg.name,
        subtitle: cfg.subtitle,
        accentColor: cfg.accentColor,
        isFinalBoss: false,
        x: irisState.anchorX,
        y: irisState.anchorY,
        baseY: irisState.anchorY,
        width: 122,
        height: 98,
        vx: 0,
        targetVx: 0,
        tilt: 0,
        recoilX: 0,
        recoilY: 0,
        chargeProgress: 0,
        hp: hpInfo.hp,
        maxHp: hpInfo.maxHp,
        phase: 1,
        attackTimer: irisState.stateTimer,
        summonTimer: 99,
        hitFlash: 0,
        pulse: 0,
        hitStopTimer: 0,
        segmentInvulnTimer: 0,
        contactDebounceByBall: {},
        shields: [],
        irisState,
      };
    }

    if (cfg.kind === 'hades') {
      const hadesState = createInitialHadesState(WORLD_W, WORLD_H);
      const hpInfo = getHadesTotalHp(hadesState);
      return {
        kind: 'hades',
        name: cfg.name,
        subtitle: cfg.subtitle,
        accentColor: cfg.accentColor,
        isFinalBoss: false,
        x: hadesState.anchorX,
        y: hadesState.anchorY,
        baseY: hadesState.anchorY,
        width: 124,
        height: 100,
        vx: 0,
        targetVx: 0,
        tilt: 0,
        recoilX: 0,
        recoilY: 0,
        chargeProgress: 0,
        hp: hpInfo.hp,
        maxHp: hpInfo.maxHp,
        phase: 1,
        attackTimer: hadesState.stateTimer,
        summonTimer: 99,
        hitFlash: 0,
        pulse: 0,
        hitStopTimer: 0,
        segmentInvulnTimer: 0,
        contactDebounceByBall: {},
        shields: [],
        hadesState,
      };
    }

    if (cfg.kind === 'poseidon') {
      const poseidonState = createInitialPoseidonState(WORLD_W, WORLD_H, PADDLE_HEIGHT);
      const hpInfo = getPoseidonTotalHp(poseidonState);
      return {
        kind: 'poseidon',
        name: cfg.name,
        subtitle: cfg.subtitle,
        accentColor: cfg.accentColor,
        isFinalBoss: false,
        x: poseidonState.anchorX,
        y: poseidonState.anchorY,
        baseY: poseidonState.anchorY,
        width: 124,
        height: 100,
        vx: 0,
        targetVx: 0,
        tilt: 0,
        recoilX: 0,
        recoilY: 0,
        chargeProgress: 0,
        hp: hpInfo.hp,
        maxHp: hpInfo.maxHp,
        phase: 1,
        attackTimer: 99,
        summonTimer: 99,
        hitFlash: 0,
        pulse: 0,
        hitStopTimer: 0,
        segmentInvulnTimer: 0,
        contactDebounceByBall: {},
        shields: [],
        poseidonState,
      };
    }

    if (cfg.kind === 'athena') {
      const athenaState = createInitialAthenaState(WORLD_W, WORLD_H);
      const hpInfo = getAthenaTotalHp(athenaState);
      return {
        kind: 'athena',
        name: cfg.name,
        subtitle: cfg.subtitle,
        accentColor: cfg.accentColor,
        isFinalBoss: false,
        x: athenaState.anchorX,
        y: athenaState.anchorY,
        baseY: athenaState.anchorY,
        width: 124,
        height: 100,
        vx: 0,
        targetVx: 0,
        tilt: 0,
        recoilX: 0,
        recoilY: 0,
        chargeProgress: 0,
        hp: hpInfo.hp,
        maxHp: hpInfo.maxHp,
        phase: 1,
        attackTimer: athenaState.stateTimer,
        summonTimer: 99,
        hitFlash: 0,
        pulse: 0,
        hitStopTimer: 0,
        segmentInvulnTimer: 0,
        contactDebounceByBall: {},
        shields: [],
        athenaState,
      };
    }

    if (
      cfg.kind === 'pazuzu' ||
      cfg.kind === 'ishtar' ||
      cfg.kind === 'gilgamesh' ||
      cfg.kind === 'tiamat'
    ) {
      const mesoState = createInitialMesopotamiaSubBossState(cfg.kind, WORLD_W, WORLD_H);
      const hpInfo = getMesopotamiaSubBossTotalHp(mesoState);
      return {
        kind: cfg.kind,
        name: cfg.name,
        subtitle: cfg.subtitle,
        accentColor: cfg.accentColor,
        isFinalBoss: false,
        x: mesoState.anchorX,
        y: mesoState.anchorY,
        baseY: mesoState.anchorY,
        width: 124,
        height: 100,
        vx: 0,
        targetVx: 0,
        tilt: 0,
        recoilX: 0,
        recoilY: 0,
        chargeProgress: 0,
        hp: hpInfo.hp,
        maxHp: hpInfo.maxHp,
        phase: 1,
        attackTimer: mesoState.stateTimer,
        summonTimer: 99,
        hitFlash: 0,
        pulse: 0,
        hitStopTimer: 0,
        segmentInvulnTimer: 0,
        contactDebounceByBall: {},
        shields: [],
        mesopotamiaState: mesoState,
      };
    }

    if (
      cfg.kind === 'vaelen' ||
      cfg.kind === 'soryn' ||
      cfg.kind === 'kaelor' ||
      cfg.kind === 'nyra'
    ) {
      const aethelState = createInitialAethelSubBossState(cfg.kind, WORLD_W, WORLD_H);
      const hpInfo = getMesopotamiaSubBossTotalHp(aethelState);
      return {
        kind: cfg.kind,
        name: cfg.name,
        subtitle: cfg.subtitle,
        accentColor: cfg.accentColor,
        isFinalBoss: false,
        x: aethelState.anchorX,
        y: aethelState.anchorY,
        baseY: aethelState.anchorY,
        width: 124,
        height: 100,
        vx: 0,
        targetVx: 0,
        tilt: 0,
        recoilX: 0,
        recoilY: 0,
        chargeProgress: 0,
        hp: hpInfo.hp,
        maxHp: hpInfo.maxHp,
        phase: 1,
        attackTimer: aethelState.stateTimer,
        summonTimer: 99,
        hitFlash: 0,
        pulse: 0,
        hitStopTimer: 0,
        segmentInvulnTimer: 0,
        contactDebounceByBall: {},
        shields: [],
        mesopotamiaState: aethelState,
      };
    }

    const isMesoFinal = cfg.kind === 'marduk';
    const isAethelFinal = cfg.kind === 'archon_solis';
    const shieldCount = isMesoFinal || isAethelFinal ? 0 : cfg.isFinalBoss ? 3 : 2;
    const shields = Array.from({ length: shieldCount }, (_, idx) => ({
      angle: (Math.PI * 2 * idx) / Math.max(1, shieldCount),
      radius: 11,
      hp: cfg.isFinalBoss ? 2 : 1,
      maxHp: cfg.isFinalBoss ? 2 : 1,
    }));

    return {
      kind: cfg.kind,
      name: cfg.name,
      subtitle: cfg.subtitle,
      accentColor: cfg.accentColor,
      isFinalBoss: cfg.isFinalBoss,
      x: WORLD_W / 2,
      y: isMesoFinal || isAethelFinal ? 100 : 112,
      baseY: isMesoFinal || isAethelFinal ? 100 : 112,
      width: cfg.isFinalBoss ? 144 : 124,
      height: cfg.isFinalBoss ? 124 : 108,
      vx: isMesoFinal || isAethelFinal ? 68 : 85,
      targetVx: isMesoFinal || isAethelFinal ? 76 : cfg.isFinalBoss ? 96 : 86,
      tilt: 0,
      recoilX: 0,
      recoilY: 0,
      chargeProgress: 0,
      hp: cfg.hp,
      maxHp: cfg.hp,
      phase: 1,
      attackTimer: isMesoFinal
        ? MESO_FINAL_BOSS_CONFIG.destinyTablet.cooldownPhase1Sec * 0.72
        : isAethelFinal
          ? 2.8
          : cfg.isFinalBoss
            ? 2.3
            : 2.6,
      summonTimer: 99,
      hitFlash: 0,
      pulse: 0,
      hitStopTimer: 0,
      segmentInvulnTimer: 0,
      contactDebounceByBall: {},
      shields,
      crownClockState: isAethelFinal ? createInitialCrownClockRuntime() : undefined,
    };
  }

  private createStuckBall(): Ball {
    return {
      id: this.nextEntityId++,
      x: this.paddle.x,
      y: this.paddle.y - BALL_RADIUS - 1,
      vx: 0,
      vy: 0,
      radius: BALL_RADIUS,
      speed: this.level.ballSpeed,
      stuckToPaddle: true,
      stuckOffset: 0,
      fireball: this.hasEffect('fireball'),
      trail: [],
    };
  }

  public launchStuckBalls(): void {
    if (this.status !== 'playing') return;
    let launched = false;
    for (const ball of this.balls) {
      if (ball.stuckToPaddle) {
        ball.stuckToPaddle = false;
        ball.vx = 0;
        ball.vy = -ball.speed;
        launched = true;
      }
    }
    if (launched) {
      this.phaseStarted = true;
      this.ballPickerOpen = false;
      soundEngine.unlock();
      soundEngine.playPaddleHit();
      triggerHaptic('light');

      // Casual upgrade: Voto de Proteção (initial temporary barrier on level start)
      if (!this.startShieldApplied) {
        this.startShieldApplied = true;
        const shieldCfg = getStartShieldParams(this.powerLevels.start_shield ?? 0);
        if (shieldCfg.duration > 0) {
          this.activeEffects.push({
            type: 'shield',
            remaining: shieldCfg.duration,
            duration: shieldCfg.duration,
          });
        }
      }
      this.pushHudSnapshot();
    }
  }

  private startLoop(): void {
    this.stop();
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(rawDt, 0.04);

      try {
        if (this.status === 'playing') {
          this.update(dt);
        } else {
          this.elapsedTime += dt;
          this.updateVisualParticlesOnly(dt);
    this.atroposThread.stepVisualDecay(dt * 1000);
        }
        this.draw();
      } catch (err) {
        console.error('[ArkaGod] Frame loop error:', err);
      } finally {
        if (this.rafId !== null) {
          this.rafId = requestAnimationFrame(tick);
        }
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private updateVisualParticlesOnly(dt: number): void {
    if (this.skyFlash > 0) {
      this.skyFlash = Math.max(0, this.skyFlash - dt * 2.5);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vr * dt;
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
    }
  }

  private update(dt: number): void {
    this.elapsedTime += dt;
    this.hudSyncTimer += dt;
    if (this.dropCooldown > 0) {
      this.dropCooldown = Math.max(0, this.dropCooldown - dt);
    }
    if (
      this.status === 'playing' &&
      !this.stageClear.isEndingOrCompleted() &&
      this.balls.some((b) => !b.stuckToPaddle)
    ) {
      this.stageElapsedActiveSec += dt;
      this.secSinceLastPositiveDrop += dt;
    }
    if (this.stormOrbCooldown > 0) {
      this.stormOrbCooldown = Math.max(0, this.stormOrbCooldown - dt);
    }

    if (this.shakeMagnitude > 0.1) {
      this.shakeMagnitude *= Math.pow(0.001, dt);
      this.shakeX = (Math.random() * 2 - 1) * this.shakeMagnitude;
      this.shakeY = (Math.random() * 2 - 1) * this.shakeMagnitude;
    } else {
      this.shakeMagnitude = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }

    if (this.skyFlash > 0) {
      this.skyFlash = Math.max(0, this.skyFlash - dt * 2.6);
    }

    // StageClearSequence (`STAGE_ENDING`): crisp hit-stop + configurable outro delay (1.4s / 2.35s / 3.4s)
    // Coins from surviving orbs & remaining bricks fall naturally under gravity (NO automatic pull to paddle!)
    if (this.stageClear.isEndingOrCompleted()) {
      const clearStep = this.stageClear.isActive()
        ? this.stageClear.step(dt)
        : {
            state: 'COMPLETED' as const,
            inHitStop: false,
            completedNow: false,
            dischargePulseNow: false,
            progress: 1,
            collapseProgress: 1,
          };
      if (clearStep.inHitStop) {
        return;
      }

      this.updatePaddle(dt);
      this.updateStageEndingBalls(dt);
      this.updateLootDrops(dt);
      this.updatePersistentPoolTide(dt);
      this.arenaBounds.step(dt, this.bricks, this.paddle.width);
      this.arenaBounds.clampPaddleImmediate(this.paddle);

      if (clearStep.dischargePulseNow) {
        this.emitStageEndingCollapsePulse();
      }

      for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
        this.lightningArcs[i].life -= dt;
        if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
      }
      this.updateVisualParticlesOnly(dt);
    this.atroposThread.stepVisualDecay(dt * 1000);

      if (this.hudSyncTimer >= 0.1) {
        this.hudSyncTimer = 0;
        this.pushHudSnapshot();
      }

      if (this.stageClear.getState() === 'COMPLETED') {
        if (this.lootDrops.length > 0 && this.stageEndingLootWaitSec < 5.5) {
          this.stageEndingLootWaitSec += dt;
        } else {
          this.finalizeLevelCompletion();
        }
      }
      return;
    }

    this.updateEffects(dt);
    stepPaddleInversionFlash(this.paddleInversion, dt);
    this.mardukConvergence.step(dt, this.bricks, this.balls);
    for (let i = this.bottomReversalFlashes.length - 1; i >= 0; i--) {
      this.bottomReversalFlashes[i].timer -= dt;
      if (this.bottomReversalFlashes[i].timer <= 0) {
        this.bottomReversalFlashes.splice(i, 1);
      }
    }
    this.updatePaddle(dt);
    this.updateChainStrikeQueue(dt);
    if (this.isStageEnding) return;
    this.updateLasers(dt);
    if (this.isStageEnding) return;
    this.updateBalls(dt);
    if (this.isStageEnding) return;
    this.updatePowerUps(dt);
    this.updateLootDrops(dt);
    this.updateZeusSkyLightning(dt);
    this.updateMesopotamiaPhaseReorganization(dt);
    this.updateSubBossPowerPool(dt);
    this.updateAbyssDescent(dt);
    this.updatePersistentPoolTide(dt);

    // Ownership invariant watchdog: walls MUST always smoothly retract whenever neither
    // Tiamat nor `tiamat_chaos_walls` actively owns them (prevents walls ever sticking open!)
    const curWallState = this.arenaBounds.getWallState();
    if (curWallState === 'entering' || curWallState === 'holding') {
      const ownedByTiamat =
        !this.boss?.mesopotamiaState?.aethelKind &&
        this.boss?.mesopotamiaState?.kind === 'tiamat' &&
        this.boss.mesopotamiaState.fsmState === 'active' &&
        this.boss.mesopotamiaState.stateTimer >= 0.85;
      const ownedByPool =
        this.activePoolPower?.id === 'tiamat_chaos_walls' &&
        this.activePoolPower.phase === 'active' &&
        this.activePoolPower.timer >= 0.85;
      if (!ownedByTiamat && !ownedByPool) {
        this.arenaBounds.beginRetract();
      }
    }

    this.arenaBounds.step(dt, this.bricks, this.paddle.width);
    this.arenaBounds.enforcePaddleAndBallsBounds(this.paddle, this.balls, this.elapsedTime);

    if (this.boss) {
      this.updateBoss(dt);
    }
    if (this.secondaryBoss) {
      this.updateSecondaryAbyssBoss(dt);
    }
    this.updateBossProjectiles(dt);

    // Fio de Átropos (Corte do Destino): zero-GC anti-frustration cut strictly when 2 destructible bricks remain!
    // Runs cleanly AFTER ball swept/CCD resolution so it never concurs with ball physics or double-hits.
    let hasLaunchedBall = false;
    for (let i = 0; i < this.balls.length; i++) {
      if (!this.balls[i].stuckToPaddle) {
        hasLaunchedBall = true;
        break;
      }
    }
    const atroposEligible =
      !this.abyssActive &&
      this.status === 'playing' &&
      !this.stageClear.isEndingOrCompleted() &&
      hasLaunchedBall;
    this.atroposThread.step(
      dt * 1000,
      this.elapsedTime * 1000,
      this.bricks,
      atroposEligible,
      this.handleAtroposStrike
    );

    for (const brick of this.bricks) {
      if (brick.hitFlash > 0) brick.hitFlash = Math.max(0, brick.hitFlash - dt * 5);
      if (brick.hardenedFlash && brick.hardenedFlash > 0) {
        brick.hardenedFlash = Math.max(0, brick.hardenedFlash - dt * 2.2);
      }
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= dt;
      if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
    }

    this.updateVisualParticlesOnly(dt);
    this.checkLevelCompletion();

    if (this.hudSyncTimer >= 0.1) {
      this.hudSyncTimer = 0;
      this.pushHudSnapshot();
    }
  }

  private updateSubBossPowerPool(dt: number): void {
    if (this.stageClear.blocksPowerScheduler()) return;
    if (this.eligiblePoolPowers.length === 0) return;

    // Wait until the ball is actively launched
    if (this.balls.every((b) => b.stuckToPaddle)) return;

    const cfg = getEffectivePoolTriggerConfig(this.level.encounterKind);
    const isZeusBoss = Boolean(this.boss?.isFinalBoss);
    const isArchonSolis = this.boss?.kind === 'archon_solis';
    const zeusCadence =
      isZeusBoss && this.boss
        ? isArchonSolis
          ? computeAethelPowerCadence(
              this.boss.maxHp > 0 ? this.boss.hp / this.boss.maxHp : 1,
              'archon_solis'
            )
          : computePowerCadence(
              this.boss.maxHp > 0 ? this.boss.hp / this.boss.maxHp : 1,
              'zeus'
            )
        : null;

    if (this.activePoolPower) {
      const p = this.activePoolPower;
      p.pulse += dt;
      if (p.lastCrossFlash > 0) {
        p.lastCrossFlash = Math.max(0, p.lastCrossFlash - dt * 3.2);
      }
      for (const k of Object.keys(p.ballCooldowns)) {
        const idNum = Number(k);
        const nextCd = p.ballCooldowns[idNum] - dt;
        if (nextCd <= 0) delete p.ballCooldowns[idNum];
        else p.ballCooldowns[idNum] = nextCd;
      }

      if (p.rifts) {
        p.rifts.pulse += dt;
        if (p.rifts.teleportFlashA > 0) {
          p.rifts.teleportFlashA = Math.max(0, p.rifts.teleportFlashA - dt * 3.5);
        }
        if (p.rifts.teleportFlashB > 0) {
          p.rifts.teleportFlashB = Math.max(0, p.rifts.teleportFlashB - dt * 3.5);
        }
        for (const rk of Object.keys(p.rifts.ballCooldowns)) {
          const idNum = Number(rk);
          const nextCd = p.rifts.ballCooldowns[idNum] - dt;
          if (nextCd <= 0) delete p.rifts.ballCooldowns[idNum];
          else p.rifts.ballCooldowns[idNum] = nextCd;
        }
      }

      if (p.athenaShield && p.phase === 'active') {
        stepAthenaShieldMotion(p.athenaShield, WORLD_W, dt);
      }
      if (p.desertGale) {
        stepPazuzuSandstormTimers(p.desertGale, dt);
      }
      if (p.ishtarStar) {
        stepIshtarStarTimers(p.ishtarStar, dt);
      }
      if (p.urukChains) {
        stepUrukChainsTimers(p.urukChains, dt);
      }
      if (p.orbitalWindow) {
        stepVaelenOrbitalWindow(p.orbitalWindow, dt);
      }
      if (p.stagedRefraction) {
        const bossTarget = this.getActiveSorynBossTarget();
        const refractedHits = stepSorynStagedRefraction(
          p.stagedRefraction,
          dt,
          this.bricks,
          bossTarget
        );
        this.applySorynHardeningHits(refractedHits);
      }
      if (p.magneticRail) {
        stepKaelorMagneticRail(p.magneticRail, dt);
      }
      if (p.visibilityEclipse) {
        p.visibilityEclipse.targetIntensity = p.phase === 'active' ? 1 : 0;
        stepNyraVisibilityEclipse(p.visibilityEclipse, dt, this.balls);
      }
      if (p.id === 'tiamat_chaos_walls') {
        // Always material: begin smooth solid retraction during the final ~0.85s (remains solid until 0px!)
        if (p.timer < 0.85) {
          this.arenaBounds.beginRetract();
        }
      }

      if (p.id === 'poseidon_tidal_surge' && this.persistentTide) {
        if (p.phase === 'telegraph') {
          this.persistentTide.telegraphActive = true;
          this.persistentTide.telegraphProgress = Math.max(
            0,
            Math.min(1, 1 - p.timer / Math.max(0.01, p.duration))
          );
        } else {
          this.persistentTide.telegraphActive = false;
          this.persistentTide.telegraphProgress = 0;
        }
      }

      p.timer -= dt;
      if (p.phase === 'telegraph' && p.timer <= 0) {
        p.phase = 'active';
        if (p.id === 'tiamat_chaos_walls') {
          this.arenaBounds.activateNarrowing();
          p.timer = MESOPOTAMIA_BOSSES_CONFIG.subBosses.tiamat.chaosWalls.activeDurationSec;
          p.duration = p.timer;
        } else if (p.id === 'vaelen_orbital_narrow') {
          p.timer = AETHEL_BOSSES_CONFIG.subBosses.vaelen.orbitalWindow.activeDurationSec;
          p.duration = p.timer;
        } else if (p.id === 'poseidon_tidal_surge' && this.persistentTide) {
          applySubsequentTideStep(this.persistentTide);
          p.timer = 1.4;
          p.duration = 1.4;
        } else if (p.id === 'pazuzu_desert_gale') {
          p.timer = MESOPOTAMIA_BOSSES_CONFIG.subBosses.pazuzu.desertGale.activeDurationSec;
          p.duration = p.timer;
        } else if (p.id === 'nyra_ash_tide') {
          p.timer = AETHEL_BOSSES_CONFIG.subBosses.nyra.visibilityEclipse.activeDurationSec;
          p.duration = p.timer;
        } else if (p.id === 'ishtar_star_gravity') {
          p.timer = MESOPOTAMIA_BOSSES_CONFIG.subBosses.ishtar.starGravity.activeDurationSec;
          p.duration = p.timer;
        } else if (p.id === 'soryn_prism_lens') {
          p.timer = AETHEL_BOSSES_CONFIG.subBosses.soryn.stagedRefraction.activeDurationSec;
          p.duration = p.timer;
        } else if (p.id === 'gilgamesh_uruk_chains') {
          p.timer = MESOPOTAMIA_BOSSES_CONFIG.subBosses.gilgamesh.urukChains.activeDurationSec;
          p.duration = p.timer;
        } else if (p.id === 'kaelor_ether_pendulum') {
          p.timer = AETHEL_BOSSES_CONFIG.subBosses.kaelor.magneticRail.activeDurationSec;
          p.duration = p.timer;
        } else {
          p.timer = cfg.activeDurationSec;
          p.duration = cfg.activeDurationSec;
        }
        this.pushHudSnapshot();
      } else if (p.phase === 'active' && p.timer <= 0) {
        if (p.urukChains) {
          releaseAllUrukChainCaptures(this.balls, p.urukChains);
        }
        if (p.id === 'tiamat_chaos_walls') {
          this.arenaBounds.beginRetract();
        }
        // Note: clearing activePoolPower does NOT recede persistentTide — it stays until bricks break!
        this.activePoolPower = null;
        if (zeusCadence) {
          // Zeus Final Battle: HP-driven smooth cadence clamped >= minCooldownMs (zero phase scaling!)
          const jitter = 0.92 + Math.random() * 0.16;
          this.poolNextCheckTimer = Math.max(
            zeusCadence.minCooldownMs / 1000,
            zeusCadence.cooldownSec * jitter
          );
        } else {
          // Regular phases: constant occasional spacing (zero phase scaling!)
          this.poolNextCheckTimer =
            cfg.minIntervalSec + Math.random() * Math.max(0, cfg.maxIntervalSec - cfg.minIntervalSec);
        }
        this.pushHudSnapshot();
      }
      return;
    }

    // Guardrail: enforce maxConcurrentPowers === 1 (never overlap multiple powers)
    const maxConcurrent = zeusCadence?.maxConcurrentPowers ?? cfg.maxSimultaneousPowers;
    if (maxConcurrent < 1) return;

    this.poolNextCheckTimer -= dt;
    if (this.poolNextCheckTimer > 0) return;

    const effectiveTriggerChance = zeusCadence ? zeusCadence.triggerChance : cfg.triggerProbability;
    const effectiveRecheckSec = zeusCadence ? zeusCadence.recheckOnSkipSec : cfg.recheckOnSkipSec;

    if (Math.random() > effectiveTriggerChance) {
      this.poolNextCheckTimer = effectiveRecheckSec;
      return;
    }

    const eligibleIds = this.eligiblePoolPowers.map((d) => d.id);
    const chosenId = selectNextSubBossPower(eligibleIds, this.poolSession, this.elapsedTime);
    if (!chosenId) {
      this.poolNextCheckTimer = effectiveRecheckSec;
      return;
    }

    const def = this.eligiblePoolPowers.find((d) => d.id === chosenId);
    if (!def) return;

    const effectivePerPowerCooldown = zeusCadence
      ? Math.max(zeusCadence.minCooldownMs / 1000, zeusCadence.cooldownSec * 1.15)
      : cfg.perPowerCooldownSec;
    recordSubBossPowerTriggered(
      this.poolSession,
      chosenId,
      this.elapsedTime,
      effectivePerPowerCooldown
    );
    this.callbacks.onPoolHistoryUpdate?.(this.world.id, [...this.poolSession.recentHistory]);

    this.poolDirectionToggle = this.poolDirectionToggle === 1 ? -1 : 1;
    const safeY = Math.round(WORLD_H * def.yRatio);
    const isStyxCrossing = def.id === 'hades_styx_crossing';
    const isAthenaShield = def.id === 'athena_shield';
    const telegraphDur = isStyxCrossing
      ? HADES_SUB_BOSS_CONFIG.erebusRifts.telegraphDurationSec
      : isAthenaShield
        ? ATHENA_SUB_BOSS_CONFIG.shieldConfig.telegraphDurationSec
        : cfg.telegraphDurationSec;
    const spawnedRifts = isStyxCrossing
      ? spawnRandomRiftPair(WORLD_W, WORLD_H, {
          bricks: this.bricks,
          paddleRect: {
            left: 0,
            right: WORLD_W,
            top: this.paddle.y - 14,
            bottom: WORLD_H,
          },
        })
      : null;

    const isNarrowingWalls = def.id === 'tiamat_chaos_walls';
    const wallsActiveDur = MESOPOTAMIA_BOSSES_CONFIG.subBosses.tiamat.chaosWalls.activeDurationSec;
    this.activePoolPower = {
      id: def.id,
      name: def.name,
      icon: def.icon,
      accent: def.accent,
      secondaryAccent: def.secondaryAccent,
      phase: isNarrowingWalls ? 'active' : 'telegraph',
      timer: isNarrowingWalls ? wallsActiveDur : telegraphDur,
      duration: isNarrowingWalls ? wallsActiveDur : telegraphDur,
      y: safeY,
      thickness: def.thickness ?? 24,
      deflectDeg: (def.deflectDeg ?? 14) * this.poolDirectionToggle,
      direction: this.poolDirectionToggle,
      mirrorX: WORLD_W * 0.5,
      mirrorWidth: def.width ?? 98,
      mirrorHeight: def.height ?? 18,
      mirrorVx: (def.driftSpeed ?? 92) * this.poolDirectionToggle,
      pillarWidth: def.pillarWidth ?? 16,
      pillarHeight: def.pillarHeight ?? 64,
      rifts: spawnedRifts,
      concaveArc:
        def.id === 'iris_refraction_wall'
          ? computeConcaveArcGeometry(WORLD_W, WORLD_H)
          : null,
      athenaShield: isAthenaShield
        ? createAthenaShieldRuntime(
            WORLD_W,
            WORLD_H,
            Math.floor(Math.random() * ATHENA_SUB_BOSS_CONFIG.shieldConfig.horizontalPositionsRatio.length),
            undefined,
            this.stageInitialBricksBottom,
            this.basePaddleY
          )
        : null,
      desertGale:
        def.id === 'pazuzu_desert_gale'
          ? createDesertGaleRuntime(WORLD_H, this.poolDirectionToggle)
          : null,
      ishtarStar:
        def.id === 'ishtar_star_gravity'
          ? createIshtarStarRuntime(
              WORLD_W,
              WORLD_H,
              Math.floor(Math.random() * 3),
              this.poolDirectionToggle
            )
          : null,
      urukChains:
        def.id === 'gilgamesh_uruk_chains'
          ? createUrukChainsRuntime(WORLD_W, WORLD_H, Math.floor(Math.random() * 3))
          : null,
      chaosWalls: null,
      orbitalWindow:
        def.id === 'vaelen_orbital_narrow' ? createVaelenOrbitalWindowRuntime(WORLD_H) : null,
      stagedRefraction:
        def.id === 'soryn_prism_lens'
          ? createSorynStagedRefractionRuntime(WORLD_W, WORLD_H)
          : null,
      magneticRail:
        def.id === 'kaelor_ether_pendulum'
          ? createKaelorMagneticRailRuntime(WORLD_W, WORLD_H, this.poolSession.recentHistory.length)
          : null,
      visibilityEclipse:
        def.id === 'nyra_ash_tide'
          ? createNyraVisibilityEclipseRuntime(WORLD_W, WORLD_H, this.poolSession.recentHistory.length)
          : null,
      waterY:
        def.id === 'poseidon_tidal_surge' ? this.persistentTide?.currentWaterY : undefined,
      startWaterY:
        def.id === 'poseidon_tidal_surge' ? this.persistentTide?.baseWaterY : undefined,
      peakWaterY:
        def.id === 'poseidon_tidal_surge' ? this.persistentTide?.maxWaterY : undefined,
      shieldCouplingRatio:
        def.id === 'poseidon_tidal_surge'
          ? POSEIDON_SUB_BOSS_CONFIG.waterLevelConfig.shieldCouplingRatio
          : undefined,
      pulse: 0,
      lastCrossX: null,
      lastCrossY: null,
      lastCrossFlash: 0,
      ballCooldowns: {},
    };

    if (isNarrowingWalls) {
      // Material & solid from Frame 1 (NO ghost/telegraph pop-in phase!)
      this.arenaBounds.activateNarrowing();
    }

    if (this.world.id === 'aethel') {
      SoundDirector.onAethelSubBossPower();
    } else {
      SoundDirector.onPowerTriggered(def.id, isZeusBoss ? 'zeus' : 'phase');
    }
    this.pushHudSnapshot();
  }

  /**
   * Reactive HP-change scheduler hook (`onBossHpChanged`):
   * Tightens pending idle superpower cooldowns smoothly when a sub-boss or Zeus takes damage,
   * strictly preserving any active power/arena state without resetting ongoing effects!
   */
  private onBossHpChanged(boss: Boss): void {
    if (boss.hp <= 0 || boss.maxHp <= 0) return;
    const hpRatio = Math.max(0, Math.min(1, boss.hp / boss.maxHp));
    SoundDirector.setMusicIntensity(hpRatio);

    if (boss.isFinalBoss) {
      if (!this.activePoolPower && this.eligiblePoolPowers.length > 0) {
        this.poolNextCheckTimer = computeTightenedIdleTimer(
          this.poolNextCheckTimer,
          hpRatio,
          'zeus'
        );
      }
      return;
    }

    if (boss.irisState && boss.irisState.fsmState === 'idle') {
      boss.irisState.stateTimer = computeTightenedIdleTimer(
        boss.irisState.stateTimer,
        hpRatio,
        'sub_boss'
      );
    } else if (boss.hadesState && boss.hadesState.fsmState === 'idle') {
      boss.hadesState.stateTimer = computeTightenedIdleTimer(
        boss.hadesState.stateTimer,
        hpRatio,
        'sub_boss'
      );
    } else if (boss.poseidonState && boss.poseidonState.fsmState === 'tide_cleared') {
      boss.poseidonState.reestablishCooldown = computeTightenedIdleTimer(
        boss.poseidonState.reestablishCooldown,
        hpRatio,
        'sub_boss'
      );
    } else if (boss.athenaState && boss.athenaState.fsmState === 'idle') {
      boss.athenaState.stateTimer = computeTightenedIdleTimer(
        boss.athenaState.stateTimer,
        hpRatio,
        'sub_boss'
      );
    } else if (boss.mesopotamiaState && boss.mesopotamiaState.fsmState === 'idle') {
      boss.mesopotamiaState.stateTimer = computeTightenedIdleTimer(
        boss.mesopotamiaState.stateTimer,
        hpRatio,
        'sub_boss'
      );
    }
  }

  private updatePersistentPoolTide(dt: number): void {
    if (this.boss?.poseidonState || !this.persistentTide) return;
    const pt = this.persistentTide;
    if (!this.balls.every((b) => b.stuckToPaddle)) {
      stepPersistentPoolTide(pt, dt);
    }
    this.paddle.y = computeCoupledPaddleY(
      this.basePaddleY,
      pt.currentWaterY,
      pt.baseWaterY,
      pt.maxWaterY,
      pt.shieldCouplingRatio,
      pt.minSafePaddleY
    );
  }

  private applyActivePoolPowerToBall(
    ball: Ball,
    p: ActivePoolPowerRuntime,
    subDt: number,
    prevX: number,
    prevY: number
  ): void {
    const baseSpeed = ball.speed;

    if (p.id === 'iris_refraction_wall' && p.concaveArc) {
      if ((p.ballCooldowns[ball.id] ?? 0) > 0) return;
      const res = deflectBallByConcaveArc(
        ball.x,
        ball.y,
        ball.vx,
        ball.vy,
        ball.radius,
        baseSpeed,
        p.concaveArc,
        p.deflectDeg,
        12,
        18,
        0.42
      );
      if (!res.refracted) return;
      ball.vx = res.vx;
      ball.vy = res.vy;
      p.ballCooldowns[ball.id] = 0.42;
      p.lastCrossX = res.contactX;
      p.lastCrossY = res.contactY;
      p.lastCrossFlash = 1.0;
      SoundDirector.onIrisRefract();
      this.spawnSparks(res.contactX, res.contactY, p.accent, 6);
      return;
    }

    if (p.id === 'poseidon_tidal_surge') {
      // Surto da Maré purely reduces playable height by lifting the paddle — zero offensive ball collision!
      return;
    }

    if (p.id === 'apollo_solar_drift') {
      const top = p.y - p.thickness / 2;
      const bottom = p.y + p.thickness / 2;
      if (ball.y + ball.radius < top || ball.y - ball.radius > bottom) return;

      const curveRad = ((34 * p.direction * subDt) * Math.PI) / 180;
      const prevVySign = ball.vy >= 0 ? 1 : -1;
      const cosA = Math.cos(curveRad);
      const sinA = Math.sin(curveRad);
      let nvx = ball.vx * cosA - ball.vy * sinA;
      let nvy = ball.vx * sinA + ball.vy * cosA;

      const minAbsVy = baseSpeed * 0.4;
      if (Math.sign(nvy) !== prevVySign || Math.abs(nvy) < minAbsVy) {
        nvy = prevVySign * Math.max(minAbsVy, Math.abs(nvy));
      }
      const mag = Math.hypot(nvx, nvy) || 1;
      ball.vx = (nvx / mag) * baseSpeed;
      ball.vy = (nvy / mag) * baseSpeed;
      p.lastCrossX = ball.x;
      p.lastCrossFlash = Math.max(p.lastCrossFlash, 0.55);
      return;
    }

    if (p.id === 'hades_styx_crossing' && p.rifts) {
      this.teleportBallThroughRiftPair(ball, p.rifts);
      return;
    }

    if (p.id === 'athena_shield' && p.athenaShield) {
      // Exact same reusable unbreakable total-repulsion Escudo de Atena collider as the Sub-Boss fight!
      this.collideBallAthenaShield(ball, p.athenaShield, prevX, prevY);
      return;
    }

    if (p.id === 'pazuzu_desert_gale' && p.desertGale) {
      applyPazuzuSandstormDrag(ball, p.desertGale, subDt);
      return;
    }

    if (p.id === 'ishtar_star_gravity' && p.ishtarStar) {
      const res = applyIshtarGravityField(ball, p.ishtarStar, subDt);
      if (res.slingshotted) {
        SoundDirector.onIrisRefract();
        this.spawnSparks(ball.x, ball.y, '#00D4FF', 7);
        this.spawnSparks(ball.x, ball.y, '#F5C542', 5);
      }
      return;
    }

    if (p.id === 'soryn_prism_lens' && p.stagedRefraction) {
      if (checkSorynPrismPass(ball, p.stagedRefraction, this.bricks, this.getActiveSorynBossTarget())) {
        SoundDirector.onIrisRefract();
        this.spawnSparks(ball.x, ball.y, '#7DE8FF', 8);
      }
      return;
    }

    if (p.id === 'kaelor_ether_pendulum' && p.magneticRail) {
      applyKaelorMagneticRail(ball, p.magneticRail, subDt);
      return;
    }

    if (p.id === 'gilgamesh_uruk_chains' && p.urukChains) {
      const chainRes = updateUrukChainsForBall(ball, p.urukChains, subDt, prevX, prevY);
      if (chainRes === 'captured_now') {
        SoundDirector.onUrukChainsLock();
        this.spawnSparks(p.urukChains.x, p.urukChains.y, '#F5C542', 8);
      } else if (chainRes === 'released_now') {
        SoundDirector.onUnbreakableClang();
        this.spawnSparks(ball.x, ball.y, '#FFF3C4', 10);
      } else if (chainRes === 'chain_deflected') {
        SoundDirector.onUrukChainsLock();
        this.spawnSparks(ball.x, ball.y, '#F5C542', 8);
      }
      return;
    }
  }

  private updateZeusSkyLightning(dt: number): void {
    const cfg = this.level.zeusHazard;
    // Mandatory Rule: Sky Lightning runs in regular Greece phases AND on Final Boss Zeus — NEVER on Sub-Bosses!
    const allowOnBoss = this.boss?.kind === 'zeus';
    if (!cfg || (this.boss && !allowOnBoss) || this.stageClear.blocksPowerScheduler()) return;

    // Wait until the ball is actively launched before scheduling new bolts
    const ballActive = this.balls.some((b) => !b.stuckToPaddle);

    if (ballActive) {
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0 && this.skyLightnings.length === 0) {
        this.spawnZeusLightningSalvo(cfg);
        this.lightningCooldown =
          cfg.intervalMin + Math.random() * (cfg.intervalMax - cfg.intervalMin);
      }
    }

    for (let i = this.skyLightnings.length - 1; i >= 0; i--) {
      const strike = this.skyLightnings[i];
      strike.timer -= dt;

      if (strike.state === 'warning' && strike.timer <= 0) {
        strike.state = 'striking';
        strike.timer = strike.strikeDuration;
        strike.segments = this.generateBoltSegments(strike.x);
        this.skyFlash = Math.max(this.skyFlash, 0.85);
        this.shakeMagnitude = Math.max(this.shakeMagnitude, 8);
        soundEngine.playLightningStrike();
        triggerHaptic('medium');
        this.spawnSparks(strike.x, WORLD_H - 12, '#ffe875', 14);
      } else if (strike.state === 'striking') {
        // Check paddle hit during active strike
        if (!strike.hasHitPaddle && this.paddle.invulnTimer <= 0) {
          const boltLeft = strike.x - strike.width / 2;
          const boltRight = strike.x + strike.width / 2;
          const padLeft = this.paddle.x - this.paddle.width / 2 + 5;
          const padRight = this.paddle.x + this.paddle.width / 2 - 5;

          if (boltRight >= padLeft && boltLeft <= padRight) {
            strike.hasHitPaddle = true;
            this.handleLightningPaddleHit(strike.x);
          }
        }

        if (strike.timer <= 0) {
          strike.state = 'fading';
          strike.timer = 0.28;
        }
      } else if (strike.state === 'fading' && strike.timer <= 0) {
        this.skyLightnings.splice(i, 1);
      }
    }
  }

  private spawnZeusLightningSalvo(cfg: NonNullable<LevelDef['zeusHazard']>): void {
    const margin = 36;
    const pickRandomX = () => margin + Math.random() * (WORLD_W - margin * 2);

    let x1: number;
    if (Math.random() < cfg.aimBias) {
      const jitter = (Math.random() * 2 - 1) * 70;
      x1 = Math.max(margin, Math.min(WORLD_W - margin, this.paddle.x + jitter));
    } else {
      x1 = pickRandomX();
    }

    const targets = [x1];

    // Optional double-bolt salvo on higher levels, always keeping a guaranteed safe gap!
    if (Math.random() < cfg.doubleChance) {
      const minGap = Math.max(132, this.paddle.width + 50);
      let x2 = pickRandomX();
      for (let attempt = 0; attempt < 12; attempt++) {
        const candidate = pickRandomX();
        if (Math.abs(candidate - x1) >= minGap) {
          x2 = candidate;
          break;
        }
      }
      if (Math.abs(x2 - x1) >= minGap) {
        targets.push(x2);
      }
    }

    soundEngine.playLightningWarning();

    for (const tx of targets) {
      this.skyLightnings.push({
        id: this.nextEntityId++,
        x: tx,
        width: cfg.boltWidth,
        state: 'warning',
        timer: cfg.warningDuration,
        warningDuration: cfg.warningDuration,
        strikeDuration: 0.24,
        hasHitPaddle: false,
        seed: Math.random() * 1000,
        segments: [],
      });
    }
  }

  private generateBoltSegments(x: number): Array<{ x: number; y: number }> {
    const points: Array<{ x: number; y: number }> = [{ x, y: 12 }];
    const steps = 16;
    for (let i = 1; i < steps; i++) {
      const y = 12 + ((WORLD_H - 18) * i) / steps;
      const offset = (Math.random() * 2 - 1) * 16;
      points.push({ x: x + offset, y });
    }
    points.push({ x, y: WORLD_H - 4 });
    return points;
  }

  private handleLightningPaddleHit(hitX: number): void {
    const ward = getStormWardParams(this.powerLevels.storm_ward ?? 0);
    const hazardDur = (this.level.zeusHazard?.stunDuration ?? 0.45) * ward.stunScale;

    // Mesopotamia phases use Ziggurat Embers -> brief Thermal Shrink (keeps full paddle control!)
    if (this.world.id === 'mesopotamia') {
      const shrinkDur = Math.max(1.2, hazardDur);
      const existing = this.activeEffects.find((e) => e.type === 'shrink');
      if (existing) {
        existing.remaining = Math.max(existing.remaining, shrinkDur);
        existing.duration = Math.max(existing.duration, shrinkDur);
      } else {
        this.activeEffects.push({ type: 'shrink', remaining: shrinkDur, duration: shrinkDur });
      }
      this.paddle.invulnTimer = 1.1;
      this.paddle.hitFlash = 1;
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 8);
      this.skyFlash = Math.max(this.skyFlash, 0.55);
      this.spawnSparks(hitX, this.paddle.y, '#F59E0B', 16);
      this.spawnSparks(hitX, this.paddle.y, '#FF3B30', 10);
      this.spawnFloatingText(this.paddle.x, this.paddle.y - 24, '🔥 BRASA!', '#F59E0B', 1.12);
      soundEngine.playExplosion();
      triggerHaptic('medium');
      this.pushHudSnapshot();
      return;
    }

    this.paddle.stunTimer = hazardDur;
    this.paddle.invulnTimer = hazardDur + 0.7;
    this.paddle.hitFlash = 1;
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 10);
    this.skyFlash = Math.max(this.skyFlash, 0.75);

    this.spawnSparks(hitX, this.paddle.y, '#7ef3ff', 18);
    this.spawnSparks(hitX, this.paddle.y, '#ffe875', 10);
    this.spawnFloatingText(this.paddle.x, this.paddle.y - 24, '⚡ ATORDOADO!', '#7ef3ff', 1.15);
    soundEngine.playElectricStun();
    triggerHaptic('heavy');
    this.pushHudSnapshot();
  }

  private updateEffects(dt: number): void {
    let changed = false;
    for (let i = this.activeEffects.length - 1; i >= 0; i--) {
      this.activeEffects[i].remaining -= dt;
      if (this.activeEffects[i].remaining <= 0) {
        this.activeEffects.splice(i, 1);
        changed = true;
      }
    }

    const hasExpand = this.hasEffect('expand');
    const hasShrink = this.hasEffect('shrink');
    const expandParams = getExpandUpgradeParams(this.powerLevels.upg_expand ?? 0);
    const shrinkParams = getShrinkUpgradeParams(this.powerLevels.upg_shrink ?? 0);
    const geom = computeEffectivePaddleGeometry(
      this.paddle.baseWidth,
      this.selectedPaddle,
      hasExpand,
      expandParams.extraWidth,
      hasShrink,
      shrinkParams.widthPenalty
    );

    this.paddle.width += (geom.width - this.paddle.width) * Math.min(1, dt * 10);
    // Strict geometry invariant: paddle height NEVER grows vertically in any state!
    this.paddle.height = geom.height;
    this.paddle.laserActive = this.hasEffect('laser');

    const fireballActive = this.hasEffect('fireball');
    const miniBallActive = this.hasEffect('mini_ball');
    const speedupActive = this.hasEffect('speedup');
    const targetRadius = miniBallActive
      ? BALL_RADIUS * getMiniBallUpgradeParams(this.powerLevels.upg_mini_ball ?? 0).radiusScale
      : BALL_RADIUS;
    const speedMult = speedupActive
      ? getSpeedupUpgradeParams(this.powerLevels.upg_speedup ?? 0).speedMultiplier
      : 1.0;

    for (const ball of this.balls) {
      ball.fireball = fireballActive;
      ball.radius += (targetRadius - ball.radius) * Math.min(1, dt * 12);
      if (!ball.stuckToPaddle) {
        const curSpeed = Math.hypot(ball.vx, ball.vy);
        if (curSpeed > 1) {
          const desiredSpeed = ball.speed * speedMult;
          const nextSpeed = curSpeed + (desiredSpeed - curSpeed) * Math.min(1, dt * 6);
          const scale = nextSpeed / curSpeed;
          ball.vx *= scale;
          ball.vy *= scale;
        }
      }
    }

    if (changed) this.pushHudSnapshot();
  }

  private hasEffect(type: PowerUpType): boolean {
    return this.activeEffects.some((e) => e.type === type);
  }

  private getEffectRemaining(type: PowerUpType): number {
    return this.activeEffects.find((e) => e.type === type)?.remaining ?? 0;
  }

  private updatePaddle(dt: number): void {
    // Enforce immutable paddle height invariant across every frame, pulse, hit-stop, and transition
    this.paddle.height = FIXED_PADDLE_HEIGHT;
    if (this.paddle.hitFlash > 0) {
      this.paddle.hitFlash = Math.max(0, this.paddle.hitFlash - dt * 4);
    }
    if (this.paddle.stunTimer > 0) {
      this.paddle.stunTimer = Math.max(0, this.paddle.stunTimer - dt);
    }
    if (this.paddle.invulnTimer > 0) {
      this.paddle.invulnTimer = Math.max(0, this.paddle.invulnTimer - dt);
    }

    this.paddle.targetX = this.arenaBounds.clampPaddleX(
      this.paddle.targetX,
      this.paddle.width,
      this.paddle.y
    );

    if (this.paddle.stunTimer > 0) {
      // Immobilized by electric shock; keep target synced so it doesn't teleport when stun ends
      this.paddle.x = this.arenaBounds.clampPaddleX(
        this.paddle.x,
        this.paddle.width,
        this.paddle.y
      );
      this.paddle.targetX = this.paddle.x;
    } else {
      const slowActive = this.hasEffect('slow_paddle');
      const slowFollow = slowActive
        ? getSlowPaddleUpgradeParams(this.powerLevels.upg_slow_paddle ?? 0).followFactor
        : 1.0;
      const keySpeed = 540 * slowFollow;
      const dirSign = this.paddleInversion.inverted ? -1 : 1;
      if (this.keysPressed.has('ArrowLeft') || this.keysPressed.has('KeyA')) {
        this.paddle.targetX -= keySpeed * dt * dirSign;
      }
      if (this.keysPressed.has('ArrowRight') || this.keysPressed.has('KeyD')) {
        this.paddle.targetX += keySpeed * dt * dirSign;
      }
      this.paddle.targetX = this.arenaBounds.clampPaddleX(
        this.paddle.targetX,
        this.paddle.width,
        this.paddle.y
      );
      const maxPaddleSpeed = slowActive
        ? PADDLE_MAX_SPEED_PX * (0.28 + slowFollow * 0.52)
        : PADDLE_MAX_SPEED_PX;
      const maxStep = maxPaddleSpeed * dt;
      const followRate = slowActive ? 16 * (0.2 + slowFollow * 0.5) : 18;
      const desiredStep = (this.paddle.targetX - this.paddle.x) * Math.min(1, dt * followRate);
      const clampedStep = Math.max(-maxStep, Math.min(maxStep, desiredStep));
      this.paddle.x += clampedStep;
      this.paddle.x = this.arenaBounds.clampPaddleX(
        this.paddle.x,
        this.paddle.width,
        this.paddle.y
      );
    }

    if (this.paddle.laserActive && this.balls.some((b) => !b.stuckToPaddle)) {
      this.paddle.laserCooldown -= dt;
      if (this.paddle.laserCooldown <= 0) {
        this.paddle.laserCooldown = getLaserUpgradeParams(
          this.powerLevels.upg_laser ?? 0
        ).fireInterval;
        const leftX = this.paddle.x - this.paddle.width / 2 + 10;
        const rightX = this.paddle.x + this.paddle.width / 2 - 10;
        this.lasers.push(
          {
            id: this.nextEntityId++,
            x: leftX,
            y: this.paddle.y - 12,
            vx: 0,
            vy: -760,
            width: 4,
            height: 18,
            damage: 1,
            kind: 'paddle_laser',
            pulse: 0,
            trail: [],
          },
          {
            id: this.nextEntityId++,
            x: rightX,
            y: this.paddle.y - 12,
            vx: 0,
            vy: -760,
            width: 4,
            height: 18,
            damage: 1,
            kind: 'paddle_laser',
            pulse: 0,
            trail: [],
          }
        );
        soundEngine.playLaser();
      }
    }
  }

  private buildActiveProjectileHazards(): ProjectileHazardContext {
    const hazards: ProjectileHazardContext = {};

    // 1. Escudo de Atena (Sub-Boss OR Pool Power)
    if (this.boss?.athenaState?.fsmState === 'shield_active' && this.boss.athenaState.shield) {
      hazards.athenaShield = this.boss.athenaState.shield;
    } else if (
      this.activePoolPower?.phase === 'active' &&
      this.activePoolPower.id === 'athena_shield' &&
      this.activePoolPower.athenaShield
    ) {
      hazards.athenaShield = this.activePoolPower.athenaShield;
    }

    // 2. Arco Côncavo da Íris (Sub-Boss OR Pool Power)
    if (
      this.boss?.irisState?.fsmState === 'refraction_wall_active' &&
      this.boss.irisState.refractionWall.phase === 'active'
    ) {
      const rw = this.boss.irisState.refractionWall;
      const rwCfg = IRIS_SUB_BOSS_CONFIG.refractionWall;
      hazards.irisArc = {
        arc: rw.arc,
        deflectDeg: rw.deflectDeg,
        minDeflectDeg: rw.minDeflectDeg,
        maxDeflectDeg: rw.maxDeflectDeg,
        minVerticalVelocityRatio: rwCfg.minVerticalVelocityRatio,
        cooldownMap: rw.ballCooldowns,
        cooldownSec: rwCfg.ballRefractCooldownSec,
      };
    } else if (
      this.activePoolPower?.phase === 'active' &&
      this.activePoolPower.id === 'iris_refraction_wall' &&
      this.activePoolPower.concaveArc
    ) {
      hazards.irisArc = {
        arc: this.activePoolPower.concaveArc,
        deflectDeg: this.activePoolPower.deflectDeg,
        minDeflectDeg: 12,
        maxDeflectDeg: 18,
        minVerticalVelocityRatio: 0.42,
        cooldownMap: this.activePoolPower.ballCooldowns,
        cooldownSec: 0.42,
      };
    }

    // 3. Fendas do Érebo (Sub-Boss Hades OR Pool Travessia do Estige)
    if (this.boss?.hadesState?.fsmState === 'rift_active' && this.boss.hadesState.rifts) {
      hazards.erebusRifts = {
        rifts: this.boss.hadesState.rifts,
        arenaWidth: WORLD_W,
        arenaHeight: WORLD_H,
        reentryCooldownSec: HADES_SUB_BOSS_CONFIG.erebusRifts.reentryCooldownSec,
      };
    } else if (
      this.activePoolPower?.phase === 'active' &&
      this.activePoolPower.id === 'hades_styx_crossing' &&
      this.activePoolPower.rifts
    ) {
      hazards.erebusRifts = {
        rifts: this.activePoolPower.rifts,
        arenaWidth: WORLD_W,
        arenaHeight: WORLD_H,
        reentryCooldownSec: HADES_SUB_BOSS_CONFIG.erebusRifts.reentryCooldownSec,
      };
    }

    // 4. Água de Poseidon (Sub-Boss Poseidon OR Persistent Pool Water)
    if (this.boss?.poseidonState && this.boss.poseidonState.fsmState !== 'defeated') {
      hazards.waterSurface = {
        currentWaterY: this.boss.poseidonState.currentWaterY,
        baseWaterY: this.boss.poseidonState.baseWaterY,
      };
    } else if (this.persistentTide) {
      hazards.waterSurface = {
        currentWaterY: this.persistentTide.currentWaterY,
        baseWaterY: this.persistentTide.baseWaterY,
      };
    }

    // 5..8. Mesopotamia & Aethel Sub-Boss & Pool Hazards
    const mesoActive =
      this.boss?.mesopotamiaState?.fsmState === 'active' ? this.boss.mesopotamiaState : null;
    const activeDesertGale =
      mesoActive?.desertGale ??
      (this.activePoolPower?.phase === 'active' ? this.activePoolPower.desertGale : null);
    if (activeDesertGale) {
      hazards.desertGale = { gale: activeDesertGale, subDt: 0.008 };
    }
    const activeIshtarStar =
      mesoActive?.ishtarStar ??
      (this.activePoolPower?.phase === 'active' ? this.activePoolPower.ishtarStar : null);
    if (activeIshtarStar) {
      hazards.ishtarStar = { star: activeIshtarStar, subDt: 0.008 };
    }
    const activeUrukChains =
      mesoActive?.urukChains ??
      (this.activePoolPower?.phase === 'active' ? this.activePoolPower.urukChains : null);
    if (activeUrukChains) {
      hazards.urukChains = activeUrukChains;
    }
    const activeChaosWalls = this.arenaBounds.getWallsSnapshot();
    if (activeChaosWalls && activeChaosWalls.activeSolid) {
      hazards.chaosWalls = { walls: activeChaosWalls, arenaWidth: WORLD_W };
    }
    const activeOrbitalWindow =
      mesoActive?.orbitalWindow ??
      (this.activePoolPower?.phase === 'active' ? this.activePoolPower.orbitalWindow : null);
    if (activeOrbitalWindow) {
      hazards.orbitalWindow = { win: activeOrbitalWindow, arenaWidth: WORLD_W };
    }
    const activeMagneticRail =
      mesoActive?.magneticRail ??
      (this.activePoolPower?.phase === 'active' ? this.activePoolPower.magneticRail : null);
    if (activeMagneticRail) {
      hazards.magneticRail = { rail: activeMagneticRail, subDt: 0.008 };
    }
    const activeStagedRefraction =
      mesoActive?.stagedRefraction ??
      (this.activePoolPower?.phase === 'active' ? this.activePoolPower.stagedRefraction : null);
    if (activeStagedRefraction) {
      hazards.stagedRefraction = {
        runtime: activeStagedRefraction,
        bricks: this.bricks,
        bossTarget: this.getActiveSorynBossTarget(),
      };
    }

    return hazards;
  }

  private updateLasers(dt: number): void {
    if (this.isStageEnding) return;
    const hazards = this.buildActiveProjectileHazards();

    for (let i = this.lasers.length - 1; i >= 0; i--) {
      if (this.isStageEnding) return;
      const bolt = this.lasers[i];
      if (!bolt) continue;
      if (bolt.bouncesRemaining === undefined) {
        bolt.bouncesRemaining = 3;
      }
      if (bolt.waterDamped === undefined) {
        bolt.waterDamped = false;
      }
      if (bolt.reflected === undefined) {
        bolt.reflected = false;
      }

      if (bolt.kind === 'orb_lightning' || bolt.reflected) {
        bolt.trail.push({ x: bolt.x, y: bolt.y });
        if (bolt.trail.length > 6) bolt.trail.shift();
      }

      const projRadius = Math.max(4, Math.min(8, bolt.width * 0.75));
      const totalDist = Math.hypot(bolt.vx * dt, bolt.vy * dt);
      const steps = Math.max(1, Math.ceil(totalDist / Math.max(4, projRadius * 0.7)));
      const subDt = dt / steps;

      let removeBolt = false;

      for (let s = 0; s < steps; s++) {
        const prevX = bolt.x;
        const prevY = bolt.y;
        bolt.x += bolt.vx * subDt;
        bolt.y += bolt.vy * subDt;

        // Out-of-bounds cleanup (including reflected bolts exiting bottom/sides)
        if (
          bolt.y + bolt.height < -24 ||
          bolt.y - bolt.height > WORLD_H + 30 ||
          bolt.x < -24 ||
          bolt.x > WORLD_W + 24
        ) {
          removeBolt = true;
          break;
        }

        // Unified Superpower Hazard Pipeline (Athena Shield, Íris Arc, Erebus Rifts, Poseidon Water)
        const projBody: ProjectileBody = {
          id: bolt.id,
          x: bolt.x,
          y: bolt.y,
          vx: bolt.vx,
          vy: bolt.vy,
          radius: projRadius,
          speed: Math.hypot(bolt.vx, bolt.vy) || 680,
          bouncesRemaining: bolt.bouncesRemaining,
          waterDamped: bolt.waterDamped,
          reflected: bolt.reflected,
        };
        const hazardRes = resolveProjectileHazardInteractions(
          projBody,
          prevX,
          prevY,
          hazards,
          this.elapsedTime
        );

        bolt.x = projBody.x;
        bolt.y = projBody.y;
        bolt.vx = projBody.vx;
        bolt.vy = projBody.vy;
        bolt.bouncesRemaining = projBody.bouncesRemaining;
        bolt.waterDamped = projBody.waterDamped;
        bolt.reflected = projBody.reflected;
        if (hazardRes.teleported) {
          bolt.trail = [];
        }

        for (const ev of hazardRes.events) {
          if (ev.type === 'athena_shield') {
            if (ev.triggeredImpact) {
              SoundDirector.onShieldReflect(ev.orientation);
              this.spawnSparks(ev.hitX, ev.hitY, '#F5C542', 7);
              this.spawnSparks(ev.hitX, ev.hitY, '#FFFFFF', 3);
            }
          } else if (ev.type === 'iris_refract') {
            SoundDirector.onIrisRefract();
            this.spawnSparks(ev.hitX, ev.hitY, '#00D4FF', 6);
            this.spawnSparks(ev.hitX, ev.hitY, '#E84AFF', 4);
            if (this.boss?.irisState) {
              this.boss.irisState.refractionWall.lastCrossX = ev.hitX;
              this.boss.irisState.refractionWall.lastCrossY = ev.hitY;
              this.boss.irisState.refractionWall.lastCrossFlash = 0.85;
            } else if (this.activePoolPower?.id === 'iris_refraction_wall') {
              this.activePoolPower.lastCrossX = ev.hitX;
              this.activePoolPower.lastCrossY = ev.hitY;
              this.activePoolPower.lastCrossFlash = 0.85;
            }
          } else if (ev.type === 'hades_rift') {
            SoundDirector.onRiftTeleport();
            this.spawnSparks(ev.entryX, ev.entryY, '#A855F7', 7);
            this.spawnSparks(ev.exitX, ev.exitY, '#E2E8F0', 7);
          } else if (ev.type === 'poseidon_water') {
            SoundDirector.onWaterDrain(false);
            this.spawnSparks(ev.hitX, ev.hitY, '#5EEAD4', ev.absorbed ? 8 : 5);
          } else if (ev.type === 'uruk_chains') {
            SoundDirector.onUrukChainsLock();
            this.spawnSparks(ev.hitX, ev.hitY, '#F5C542', 8);
          } else if (ev.type === 'chaos_walls') {
            SoundDirector.onUnbreakableClang();
            this.spawnSparks(ev.hitX, ev.hitY, '#FF3B30', 8);
          } else if (ev.type === 'vaelen_orbital_window') {
            SoundDirector.onRiftTeleport();
            this.spawnSparks(ev.fromX, ev.fromY, '#7DE8FF', 6);
            this.spawnSparks(ev.toX, ev.toY, '#F5B942', 6);
          } else if (ev.type === 'soryn_prism') {
            SoundDirector.onIrisRefract();
            this.spawnSparks(ev.hitX, ev.hitY, '#7DE8FF', 8);
            this.spawnSparks(ev.hitX, ev.hitY, '#F5B942', 4);
          }
        }

        if (hazardRes.consumed) {
          removeBolt = true;
          break;
        }

        // Solid swept Boss collision (1 hit per valid projectile contact, zero pass-through!)
        if (this.boss && this.checkLaserBossHit(bolt, prevX, prevY, projRadius)) {
          if (this.isStageEnding) return;
          removeBolt = true;
          break;
        }
        if (this.secondaryBoss && this.checkLaserSecondaryBossHit(bolt, prevX, prevY, projRadius)) {
          if (this.isStageEnding) return;
          removeBolt = true;
          break;
        }

        // Brick collision (1 hit per valid contact; also drains active Poseidon water via damageBrick!)
        let hitBrick = false;
        for (let bIdx = this.bricks.length - 1; bIdx >= 0; bIdx--) {
          const brick = this.bricks[bIdx];
          if (
            bolt.x + bolt.width / 2 >= brick.x &&
            bolt.x - bolt.width / 2 <= brick.x + brick.width &&
            bolt.y - projRadius <= brick.y + brick.height &&
            bolt.y + projRadius >= brick.y
          ) {
            this.damageBrick(brick, bolt.damage, false);
            this.spawnSparks(
              bolt.x,
              bolt.y,
              bolt.kind === 'orb_lightning' ? '#7ef3ff' : '#ffd94a',
              6
            );
            if (this.isStageEnding) return;
            hitBrick = true;
            break;
          }
        }
        if (hitBrick) {
          removeBolt = true;
          break;
        }
      }

      if (this.isStageEnding) return;

      if (removeBolt) {
        this.lasers.splice(i, 1);
      }
    }
  }

  private checkLaserBossHit(
    bolt: LaserBolt,
    prevX: number,
    prevY: number,
    projRadius: number
  ): boolean {
    if (!this.boss) return false;
    const boss = this.boss;
    const hw = boss.width / 2;
    const hh = boss.height / 2;

    for (const sh of boss.shields) {
      if (sh.hp <= 0) continue;
      const sx = boss.x + Math.cos(sh.angle) * (hw + 18);
      const sy = boss.y + Math.sin(sh.angle) * (hh + 14);
      const dist = Math.hypot(bolt.x - sx, bolt.y - sy);
      if (dist <= sh.radius + projRadius + 2) {
        sh.hp -= 1;
        this.spawnSparks(sx, sy, '#5ce1ff', 8);
        SoundDirector.onBlockArmorHit();
        return true;
      }
    }

    const swept = solveBossSolidCollision(
      {
        ballId: bolt.id,
        prevX,
        prevY,
        nextX: bolt.x,
        nextY: bolt.y,
        vx: bolt.vx,
        vy: bolt.vy,
        radius: projRadius,
        speed: Math.hypot(bolt.vx, bolt.vy) || 680,
      },
      {
        left: boss.x - hw,
        right: boss.x + hw,
        top: boss.y - hh,
        bottom: boss.y + hh,
      },
      boss.contactDebounceByBall,
      boss.segmentInvulnTimer,
      this.elapsedTime,
      BOSS_CONTACT_DEBOUNCE_SEC
    );

    if (swept.collided) {
      if (swept.shouldApplyDamage) {
        boss.segmentInvulnTimer = BOSS_CONTACT_DEBOUNCE_SEC;
        this.damageBoss(1, swept.hitX, swept.hitY);
      } else {
        SoundDirector.onBlockArmorHit();
      }
      return true;
    }

    return false;
  }

  private updateBalls(dt: number): void {
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const ball = this.balls[i];

      if (ball.stuckToPaddle) {
        ball.x = this.paddle.x + ball.stuckOffset;
        ball.y = this.paddle.y - ball.radius - 1;
        continue;
      }

      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 9) ball.trail.shift();

      const totalDist = Math.hypot(ball.vx * dt, ball.vy * dt);
      const steps = Math.max(1, Math.ceil(totalDist / (ball.radius * 0.45)));
      const subDt = dt / steps;

      let lost = false;
      for (let s = 0; s < steps; s++) {
        const prevX = ball.x;
        const prevY = ball.y;
        ball.x += ball.vx * subDt;
        ball.y += ball.vy * subDt;

        // Vaelen — Janela de Órbita: lateral warp across opposite wall preserving vertical direction!
        const activeOrbitalWin =
          (this.boss?.mesopotamiaState?.fsmState === 'active'
            ? this.boss.mesopotamiaState.orbitalWindow
            : null) ??
          (this.activePoolPower?.phase === 'active' ? this.activePoolPower.orbitalWindow : null);
        if (activeOrbitalWin) {
          const warp = applyVaelenOrbitalWindow(ball, activeOrbitalWin, WORLD_W);
          if (warp.warped) {
            SoundDirector.onRiftTeleport();
            this.spawnSparks(warp.fromX, warp.fromY, '#7DE8FF', 8);
            this.spawnSparks(warp.toX, warp.toY, '#F5B942', 8);
            continue;
          }
        }

        const wallBounce = this.arenaBounds.resolveBodyWallCollision(
          ball,
          prevX,
          prevY,
          this.elapsedTime
        );
        if (wallBounce.collided && wallBounce.shouldEmitAudio) {
          if (wallBounce.isNarrowedWall) {
            SoundDirector.onUnbreakableClang();
            this.spawnSparks(wallBounce.hitX, wallBounce.hitY, '#F5C542', 7);
            this.spawnSparks(wallBounce.hitX, wallBounce.hitY, '#FF3B30', 5);
          } else {
            soundEngine.playWallHit();
          }
        }

        if (ball.y - ball.radius <= 2) {
          ball.y = 2 + ball.radius;
          ball.vy = Math.abs(ball.vy);
          soundEngine.playWallHit();
        }

        const shieldFloorY = Math.min(WORLD_H - 18, this.paddle.y + this.paddle.height + 12);
        if (this.hasEffect('shield') && ball.vy > 0 && ball.y + ball.radius >= shieldFloorY) {
          ball.y = shieldFloorY - ball.radius;
          ball.vy = -Math.abs(ball.vy);
          this.spawnSparks(ball.x, shieldFloorY + 2, '#7aa8ff', 10);
          soundEngine.playShieldBounce();
          triggerHaptic('light');
        }

        if (ball.vy > 0 && this.collideBallPaddle(ball)) {
          continue;
        }

        if (this.secondaryBoss) {
          this.collideBallSecondaryBoss(ball, prevX, prevY);
        }

        if (this.boss) {
          this.collideBallBoss(ball, prevX, prevY);
          if (this.isStageEnding) {
            break;
          }
          if (this.boss?.irisState) {
            this.collideBallIrisRefractionWall(ball, this.boss.irisState);
          }
          if (this.boss?.hadesState?.fsmState === 'rift_active' && this.boss.hadesState.rifts) {
            this.teleportBallThroughRiftPair(ball, this.boss.hadesState.rifts);
          }
          if (
            this.boss?.athenaState?.fsmState === 'shield_active' &&
            this.boss.athenaState.shield
          ) {
            this.collideBallAthenaShield(ball, this.boss.athenaState.shield, prevX, prevY);
          }
          if (this.boss?.mesopotamiaState?.fsmState === 'active') {
            const ms = this.boss.mesopotamiaState;
            if (ms.desertGale) {
              applyPazuzuSandstormDrag(ball, ms.desertGale, subDt);
            }
            if (ms.ishtarStar) {
              const starRes = applyIshtarGravityField(ball, ms.ishtarStar, subDt);
              if (starRes.slingshotted) {
                SoundDirector.onIrisRefract();
                this.spawnSparks(ball.x, ball.y, '#00D4FF', 7);
                this.spawnSparks(ball.x, ball.y, '#F5C542', 5);
              }
            }
            if (ms.stagedRefraction) {
              if (checkSorynPrismPass(ball, ms.stagedRefraction, this.bricks, this.getActiveSorynBossTarget())) {
                SoundDirector.onIrisRefract();
                this.spawnSparks(ball.x, ball.y, '#7DE8FF', 8);
              }
            }
            if (ms.magneticRail) {
              applyKaelorMagneticRail(ball, ms.magneticRail, subDt);
            }
            if (ms.urukChains) {
              const chainRes = updateUrukChainsForBall(ball, ms.urukChains, subDt, prevX, prevY);
              if (chainRes === 'captured_now') {
                SoundDirector.onUrukChainsLock();
                this.spawnSparks(ms.urukChains.x, ms.urukChains.y, '#F5C542', 8);
              } else if (chainRes === 'released_now') {
                SoundDirector.onUnbreakableClang();
                this.spawnSparks(ball.x, ball.y, '#FFF3C4', 10);
              } else if (chainRes === 'chain_deflected') {
                SoundDirector.onUrukChainsLock();
                this.spawnSparks(ball.x, ball.y, '#F5C542', 8);
              }
            }
          }
        }

        if (this.activePoolPower && this.activePoolPower.phase === 'active') {
          this.applyActivePoolPowerToBall(ball, this.activePoolPower, subDt, prevX, prevY);
        }

        this.collideBallBricks(ball);
        if (this.isStageEnding) {
          break;
        }
        this.normalizeBallVelocity(ball);

        // Marduk Orb Passive (`evaluateBottomLineReversal`):
        // Evaluated BEFORE discounting life — if `SAVED`, bounces ball upward and PRESERVES lives!
        // If `LOST_LIFE` (miss or in cooldown), ball continues down to standard life-loss flow.
        const paddleLineY = this.paddle.y + this.paddle.height + 6;
        if (ball.vy > 0 && ball.y + ball.radius > paddleLineY) {
          const rev = evaluateBottomLineReversal(ball, {
            selectedBall: this.selectedBall,
            orbLevel: this.orbLevels[this.selectedBall] ?? 0,
            paddleLineY,
            isStageEnding: this.stageClear.blocksLifeLoss(),
            nowMs: this.elapsedTime * 1000,
            cooldownByBallMs: this.bottomReversalCooldowns,
          });
          if (rev.outcome === 'SAVED') {
            this.handleMardukOrbSave(rev.hitX, rev.hitY);
            continue;
          }
        }

        const lossFloorY = Math.min(WORLD_H + 14, this.paddle.y + this.paddle.height + 54);
        if (ball.y - ball.radius > lossFloorY) {
          lost = true;
          break;
        }
      }

      if (this.isStageEnding) {
        break;
      }

      if (lost) {
        this.balls.splice(i, 1);
      }
    }

    if (this.balls.length === 0 && this.status === 'playing' && !this.stageClear.blocksLifeLoss()) {
      this.handleLifeLost();
    }
  }

  private normalizeBallVelocity(ball: Ball): void {
    const speed = ball.speed;
    const mag = Math.hypot(ball.vx, ball.vy);
    if (mag < 1) {
      ball.vx = 0;
      ball.vy = -speed;
      return;
    }
    ball.vx = (ball.vx / mag) * speed;
    ball.vy = (ball.vy / mag) * speed;

    const minVy = speed * 0.24;
    if (Math.abs(ball.vy) < minVy) {
      ball.vy = (ball.vy >= 0 ? 1 : -1) * minVy;
      const newVx = Math.sqrt(Math.max(1, speed * speed - ball.vy * ball.vy));
      ball.vx = (ball.vx >= 0 ? 1 : -1) * newVx;
    }
  }

  private collideBallPaddle(ball: Ball): boolean {
    const left = this.paddle.x - this.paddle.width / 2;
    const right = this.paddle.x + this.paddle.width / 2;
    const top = this.paddle.y;
    const bottom = this.paddle.y + this.paddle.height;

    const closestX = Math.max(left, Math.min(ball.x, right));
    const closestY = Math.max(top, Math.min(ball.y, bottom));
    const dx = ball.x - closestX;
    const dy = ball.y - closestY;

    if (dx * dx + dy * dy <= ball.radius * ball.radius) {
      const hitOffset = (ball.x - this.paddle.x) / (this.paddle.width / 2);
      const clampedOffset = Math.max(-1, Math.min(1, hitOffset));
      const bounceAngle = -Math.PI / 2 + clampedOffset * (Math.PI * 0.36);

      ball.speed = Math.min(this.level.ballSpeed * 1.24, ball.speed + 1.8);
      ball.vx = Math.cos(bounceAngle) * ball.speed;
      ball.vy = Math.sin(bounceAngle) * ball.speed;
      ball.y = top - ball.radius - 0.5;

      const ballSkin = getBallSkin(this.selectedBall);
      this.combo = 0;
      this.paddle.hitFlash = 1;
      SoundDirector.onPaddleHit(clampedOffset);
      triggerHaptic('light');
      this.spawnSparks(ball.x, top, ballSkin.sparkColor, 6);

      // Strict 1-Orb rule: ability chance, cooldown, bolts & damage scale strictly from equipped Orb level!
      const orbStats = getOrbScaledStats(this.selectedBall, this.orbLevels[this.selectedBall] ?? 0);
      if (orbStats.abilityChance > 0 && this.stormOrbCooldown <= 0) {
        if (Math.random() < orbStats.abilityChance) {
          this.stormOrbCooldown = orbStats.cooldown;
          soundEngine.playLightningStrike();
          this.spawnSparks(ball.x, top - 4, ballSkin.sparkColor, 12);
          const spreads =
            orbStats.bolts === 1 ? [0] : orbStats.bolts === 2 ? [-0.22, 0.22] : [-0.28, 0, 0.28];
          for (const ang of spreads) {
            this.lasers.push({
              id: this.nextEntityId++,
              x: ball.x,
              y: top - 14,
              vx: Math.sin(ang) * orbStats.boltSpeed,
              vy: -Math.cos(ang) * orbStats.boltSpeed,
              width: 10,
              height: 28,
              damage: orbStats.boltDamage,
              kind: 'orb_lightning',
              pulse: Math.random() * 6,
              trail: [],
            });
          }
        }
      }
      return true;
    }
    return false;
  }

  private collideBallBricks(ball: Ball): void {
    for (let i = this.bricks.length - 1; i >= 0; i--) {
      const brick = this.bricks[i];
      const closestX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.width));
      const closestY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.height));
      const dx = ball.x - closestX;
      const dy = ball.y - closestY;

      if (dx * dx + dy * dy <= ball.radius * ball.radius) {
        const shouldBounce = !ball.fireball || brick.kind === 'obsidian';

        let hitFace: 'left' | 'right' | 'top' | 'bottom' = 'bottom';
        if (shouldBounce) {
          const overlapLeft = ball.x + ball.radius - brick.x;
          const overlapRight = brick.x + brick.width - (ball.x - ball.radius);
          const overlapTop = ball.y + ball.radius - brick.y;
          const overlapBottom = brick.y + brick.height - (ball.y - ball.radius);
          const minOverlapX = Math.min(overlapLeft, overlapRight);
          const minOverlapY = Math.min(overlapTop, overlapBottom);

          if (minOverlapX < minOverlapY) {
            hitFace = overlapLeft < overlapRight ? 'left' : 'right';
            ball.vx = overlapLeft < overlapRight ? -Math.abs(ball.vx) : Math.abs(ball.vx);
            ball.x += overlapLeft < overlapRight ? -minOverlapX : minOverlapX;
          } else {
            hitFace = overlapTop < overlapBottom ? 'top' : 'bottom';
            ball.vy = overlapTop < overlapBottom ? -Math.abs(ball.vy) : Math.abs(ball.vy);
            ball.y += overlapTop < overlapBottom ? -minOverlapY : minOverlapY;
          }
        }

        // Charge paddle power bar ONLY when a ball touches a brick (including unbreakable obsidian blocks!)
        this.addPaddleChargeFromBallHit();

        // Abyss 6:00+ Directional Energy Shield: deflects non-fireball impacts hitting the shielded face!
        if (brick.directionalShield && !ball.fireball && brick.directionalShield === hitFace) {
          brick.hitFlash = 0.85;
          SoundDirector.onUnbreakableClang();
          this.spawnSparks(ball.x, ball.y, '#7DE8FF', 9);
          if (shouldBounce) break;
          continue;
        }

        const fbParams = getFireballUpgradeParams(this.powerLevels.upg_fireball ?? 0);
        let dmg = ball.fireball ? fbParams.heavyDamage : 1;
        if (!ball.fireball) {
          const orbStats = getOrbScaledStats(
            this.selectedBall,
            this.orbLevels[this.selectedBall] ?? 0
          );
          if (orbStats.critChance > 0 && Math.random() < orbStats.critChance) {
            dmg = 2;
            const bSkin = getBallSkin(this.selectedBall);
            this.spawnSparks(ball.x, ball.y, bSkin.sparkColor, 8);
          }
          // Núcleo de Aethel passive — Eco de Órbita (extra +2 armor damage with cooldown; never duplicates Marduk save!)
          const echo = evaluateAethelOrbitEcho(ball, brick, {
            selectedBall: this.selectedBall,
            orbLevel: this.orbLevels[this.selectedBall] ?? 0,
            nowMs: this.elapsedTime * 1000,
            cooldownByBallMs: this.aethelEchoCooldowns,
          });
          if (echo.triggered) {
            dmg += echo.bonusDamage;
            SoundDirector.onAethelOrbitEcho();
            this.spawnSparks(ball.x, ball.y, '#7DE8FF', 10);
            this.spawnSparks(ball.x, ball.y, '#F5B942', 6);
          }
          this.damageBrick(brick, dmg, ball.fireball, false, echo.triggered);
        } else {
          this.damageBrick(brick, dmg, ball.fireball);
        }

        if (shouldBounce) {
          break;
        }
      }
    }
  }

  private addPaddleChargeFromBallHit(): void {
    const chargeSpec = this.getPaddleChargeSpec();
    if (!chargeSpec.hasPower) return;
    if (this.thunderCharge >= chargeSpec.chargeMax) return;

    this.thunderCharge += 1;
    if (this.thunderCharge >= chargeSpec.chargeMax) {
      const pSkin = getPaddleSkin(this.selectedPaddle);
      soundEngine.playPowerUp(false);
      triggerHaptic('medium');
      this.spawnSparks(this.paddle.x, this.paddle.y + 8, pSkin.accent, 14);
      this.pushHudSnapshot();
    }
  }

  private getBrickBurstColors(brick: Brick): { primary: string; secondary: string } {
    if (brick.kind === 'mirror') {
      return { primary: '#00D4FF', secondary: '#E84AFF' };
    }
    const variant = resolveBrickVariant(brick.kind, brick.color, brick.maxHp);
    if (brick.kind === 'explosive' || variant === 'explosive_amber' || variant === 'stone_crimson') {
      return { primary: '#FF3B30', secondary: '#FFB3A7' };
    }
    if (
      variant === 'stone_slate' ||
      variant === 'stone_basalt' ||
      variant === 'granite_heavy'
    ) {
      return { primary: '#00D4FF', secondary: '#C7F5FF' };
    }
    return { primary: '#F5C542', secondary: '#FFF3C4' };
  }

  private resolveBrickAudioMaterial(brick: Brick): BlockAudioMaterial {
    if (brick.kind === 'explosive') return 'explosive';
    const variant = resolveBrickVariant(brick.kind, brick.color, brick.maxHp);
    if (
      brick.kind === 'mirror' ||
      variant === 'stone_slate' ||
      variant === 'stone_basalt' ||
      variant === 'granite_heavy' ||
      variant === 'stone_marble'
    ) {
      return 'crystal';
    }
    if (
      brick.kind === 'relic' ||
      brick.kind === 'bronze' ||
      variant === 'stone_ochre' ||
      variant === 'bronze_carved'
    ) {
      return 'gold';
    }
    return 'stone';
  }

  private damageBrick(
    brick: Brick,
    damage: number,
    _canBreakObsidian: boolean,
    _fromStagedPulse = false,
    isOrbitEcho = false
  ): void {
    if (this.isStageEnding) return;
    // Truly unbreakable iron/obsidian block — never breaks & never blocks level completion!
    if (brick.kind === 'obsidian') {
      brick.hitFlash = 0.75;
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 2.0);
      SoundDirector.onUnbreakableClang();
      this.spawnSparks(brick.x + brick.width / 2, brick.y + brick.height / 2, '#9db2d9', 7);
      return;
    }

    const cxBrick = brick.x + brick.width / 2;
    const cyBrick = brick.y + brick.height / 2;

    // Archon Solis — Relógio de Coroa (Solar vs Umbra brick phase evaluation!)
    const crownEval = evaluateCrownClockBrickHit(brick, damage, this.boss?.crownClockState, {
      isFireball: _canBreakObsidian,
      isOrbitEcho,
    });
    if (crownEval.umbraAbsorbed) {
      brick.hitFlash = 0.9;
      SoundDirector.onUnbreakableClang();
      this.spawnSparks(cxBrick, cyBrick, '#A78BFA', 9);
      return;
    }

    const burst = this.getBrickBurstColors(brick);
    brick.hp -= crownEval.effectiveDamage;
    brick.hitFlash = 1;

    // Valid impact on a brick reduces & can completely eliminate the established water level!
    if (this.boss?.poseidonState && this.boss.poseidonState.fsmState !== 'defeated') {
      if (reducePoseidonWaterByHit(this.boss.poseidonState, 'brick')) {
        SoundDirector.onWaterDrain(
          this.boss.poseidonState.targetWaterY >= this.boss.poseidonState.baseWaterY
        );
      }
    } else if (this.persistentTide) {
      if (applyHitReductionToPersistentTide(this.persistentTide, 'brick')) {
        SoundDirector.onWaterDrain(
          this.persistentTide.targetWaterY >= this.persistentTide.baseWaterY
        );
      }
    }

    if (brick.hp > 0) {
      // Subtle screen shake when striking heavy/armored special blocks
      if (brick.maxHp >= 2) {
        this.shakeMagnitude = Math.max(this.shakeMagnitude, 2.2);
      }
      SoundDirector.onBlockArmorHit();
      triggerHaptic('light');
      this.spawnSparks(brick.x + brick.width / 2, brick.y + brick.height / 2, burst.primary, 8);
      return;
    }

    const idx = this.bricks.indexOf(brick);
    if (idx !== -1) {
      this.bricks.splice(idx, 1);
    }

    this.combo++;
    if (this.combo > this.maxComboInStage) {
      this.maxComboInStage = this.combo;
    }
    if (brick.kind === 'relic') {
      this.relicDestroyedInStage = true;
    }

    const cx = brick.x + brick.width / 2;
    const cy = brick.y + brick.height / 2;

    if (brick.kind === 'explosive') {
      this.triggerExplosion(cx, cy, brick);
    } else if (brick.brickSize === '2x2') {
      // 2x2 Resonance Core shatter: explodes nearby bricks + bursts bonus Drachmas!
      this.triggerResonanceCoreBlast(cx, cy, brick);
    } else {
      // Subtle tactile screen shake on special blocks (relic, bronze 2HP, heavy granite 3HP)
      if (brick.kind === 'relic') {
        this.shakeMagnitude = Math.max(this.shakeMagnitude, 5.8);
        triggerHaptic('medium');
      } else if (brick.kind === 'bronze' || brick.maxHp >= 2) {
        this.shakeMagnitude = Math.max(this.shakeMagnitude, brick.maxHp >= 3 ? 4.8 : 3.2);
        triggerHaptic('light');
      } else {
        triggerHaptic('light');
      }
      SoundDirector.onBlockBreak(this.resolveBrickAudioMaterial(brick), this.combo - 1);
      this.spawnBrickShards(cx, cy, burst.primary, burst.secondary);
    }

    // Drop mythological loot (Dracma = +1, Cristal de Éter = +10) into the playfield;
    // value is ONLY credited when caught by the paddle!
    this.spawnBrickLoot(brick, cx, cy);

    // Immediately lock STAGE_ENDING if this was the very last destructible brick on a regular stage!
    if (this.boss === null && this.bricks.every((b) => b.kind === 'obsidian')) {
      this.beginStageEnding('last_block', {
        x: cx,
        y: cy,
        name: this.level.name,
        accentColor: burst.primary,
      });
      return;
    }

    // Adaptive attempt-seeded drop director with 75%-90% endgame tension brake & greed dilemma!
    this.bricksSinceLastDrop += 1;
    const remainingDestructibleNow = this.bricks.filter((b) => b.kind !== 'obsidian').length;
    const destructionRatio = Math.max(
      0,
      Math.min(1, 1 - remainingDestructibleNow / Math.max(1, this.initialDestructibleBricks))
    );
    const adaptive = computeAdaptiveDropParams({
      baseDropChance: this.level.dropChance,
      baseMaxDrops: this.level.maxDrops,
      stageElapsedSec: this.stageElapsedActiveSec,
      secSinceLastPositiveDrop: this.secSinceLastPositiveDrop,
      bricksSinceLastDrop: this.bricksSinceLastDrop,
      destructionRatio,
      attemptProfile: this.attemptDropProfile,
      isBossStage: Boolean(this.boss),
      isAbyss: this.abyssActive,
    });
    const abyssAllowsDrop =
      !this.abyssActive ||
      canSpawnAbyssPowerUp(
        this.abyssDropLimiter,
        this.abyssElapsedDescentSec,
        this.powerUps.length
      );

    if (brick.kind === 'relic' || brick.dropGuaranteed) {
      // In Endless Abyss, Relic `R` bricks obey the global cooldown, active-capsule limit, and 35% chance
      // to eliminate the 22.7 drops/min snowball observed in telemetry!
      const shouldSpawnRelicDrop =
        !this.abyssActive ||
        (abyssAllowsDrop && Math.random() < ABYSS_DROP_BALANCE.relicPowerUpChance);
      if (shouldSpawnRelicDrop) {
        const spawned = this.spawnPowerUp(
          cx,
          cy,
          brick.dropGuaranteed,
          1.0,
          adaptive.greedTrajectoryBias
        );
        if (isPositivePowerUp(spawned)) {
          this.dropsSpawnedInLevel++;
          this.secSinceLastPositiveDrop = 0;
        }
        this.dropCooldown = this.abyssActive
          ? ABYSS_DROP_BALANCE.globalCooldownSec
          : Math.min(2.2, adaptive.dropCooldownSec);
        this.bricksSinceLastDrop = 0;
      }
    } else if (
      abyssAllowsDrop &&
      this.dropsSpawnedInLevel < adaptive.effectiveMaxPositiveDrops &&
      this.dropCooldown <= 0
    ) {
      if (Math.random() < adaptive.effectiveDropChance) {
        const spawned = this.spawnPowerUp(
          cx,
          cy,
          undefined,
          adaptive.positiveShare,
          adaptive.greedTrajectoryBias
        );
        if (isPositivePowerUp(spawned)) {
          this.dropsSpawnedInLevel++;
          this.secSinceLastPositiveDrop = 0;
        }
        // Subtle per-drop jitter (±12%) breaks metronomic spacing
        const baseCd = this.abyssActive
          ? Math.max(ABYSS_DROP_BALANCE.globalCooldownSec, adaptive.dropCooldownSec)
          : adaptive.dropCooldownSec;
        this.dropCooldown = Number((baseCd * (0.88 + Math.random() * 0.24)).toFixed(2));
        this.bricksSinceLastDrop = 0;
      }
    }
  }

  private triggerExplosion(cx: number, cy: number, sourceBrick: Brick): void {
    SoundDirector.onBlockBreak('explosive', this.combo - 1);
    triggerHaptic('heavy');
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 10);

    for (let i = 0; i < 22; i++) {
      const ang = (Math.PI * 2 * i) / 22 + Math.random() * 0.2;
      const spd = 110 + Math.random() * 190;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.random() * 3.5,
        color: i % 2 === 0 ? '#ff8b33' : '#fff08a',
        alpha: 1,
        life: 0.42 + Math.random() * 0.22,
        maxLife: 0.64,
        gravity: 160,
        shape: 'circle',
        rotation: 0,
        vr: 0,
      });
    }

    const neighbors = [...this.bricks].filter((b) => {
      const dCol = Math.abs(b.col - sourceBrick.col);
      const dRow = Math.abs(b.row - sourceBrick.row);
      return dCol <= 1 && dRow <= 1;
    });

    for (const target of neighbors) {
      if (this.isStageEnding) break;
      if (!this.bricks.includes(target)) continue;
      this.spawnLightningArc(
        cx,
        cy,
        target.x + target.width / 2,
        target.y + target.height / 2,
        '#ffd966'
      );
      this.damageBrick(target, 3, true);
    }
  }

  private triggerResonanceCoreBlast(cx: number, cy: number, sourceBrick: Brick): void {
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 9.5);
    this.skyFlash = Math.max(this.skyFlash, 0.28);
    SoundDirector.onBlockBreak('gold', this.combo);
    triggerHaptic('heavy');
    this.spawnSparks(cx, cy, '#FFD954', 18);
    this.spawnSparks(cx, cy, '#C084FC', 16);
    this.spawnFloatingText(cx, cy - 10, 'RESSONÂNCIA!', '#FFD954', 1.05);

    // Extra Drachmas burst from Resonance Core
    this.spawnSingleLoot('ether', 10, cx - 10, cy, '#7DE8FF');
    this.spawnSingleLoot('drachma', 5, cx + 10, cy, '#FFD954');
    this.spawnSingleLoot('drachma', 5, cx, cy - 8, '#FFD954');

    const radiusSq = ABYSS_RESONANCE_BLAST_RADIUS_PX * ABYSS_RESONANCE_BLAST_RADIUS_PX;
    const neighbors = this.bricks.filter((b) => {
      if (b === sourceBrick || b.kind === 'obsidian') return false;
      const dx = b.x + b.width * 0.5 - cx;
      const dy = b.y + b.height * 0.5 - cy;
      return dx * dx + dy * dy <= radiusSq;
    });
    for (const target of neighbors) {
      if (this.isStageEnding) break;
      if (!this.bricks.includes(target)) continue;
      this.spawnLightningArc(cx, cy, target.x + target.width * 0.5, target.y + target.height * 0.5, '#C084FC');
      this.damageBrick(target, 4, true);
    }
  }

  private collideBallBoss(ball: Ball, prevX: number, prevY: number): void {
    if (!this.boss) return;
    const boss = this.boss;
    const hw = boss.width / 2;
    const hh = boss.height / 2;

    for (const sh of boss.shields) {
      if (sh.hp <= 0) continue;
      const sx = boss.x + Math.cos(sh.angle) * (hw + 18);
      const sy = boss.y + Math.sin(sh.angle) * (hh + 14);
      const dx = ball.x - sx;
      const dy = ball.y - sy;
      const minDist = ball.radius + sh.radius;
      if (dx * dx + dy * dy <= minDist * minDist) {
        const dist = Math.hypot(dx, dy) || 1;
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = sx + nx * (minDist + 1.5);
        ball.y = sy + ny * (minDist + 1.5);
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
        }

        sh.hp -= ball.fireball ? 2 : 1;
        soundEngine.playBrickArmor();
        triggerHaptic('medium');
        this.spawnSparks(sx, sy, '#5ce1ff', 10);
        return;
      }
    }

    // Solid Swept CCD Boss/Sub-Boss Collision: zero pass-through, outer repositioning, 1 hit per contact!
    const result = solveBossSolidCollision(
      {
        ballId: ball.id,
        prevX,
        prevY,
        nextX: ball.x,
        nextY: ball.y,
        vx: ball.vx,
        vy: ball.vy,
        radius: ball.radius,
        speed: ball.speed,
      },
      {
        left: boss.x - hw,
        right: boss.x + hw,
        top: boss.y - hh,
        bottom: boss.y + hh,
      },
      boss.contactDebounceByBall,
      boss.segmentInvulnTimer,
      this.elapsedTime,
      BOSS_CONTACT_DEBOUNCE_SEC
    );

    if (!result.collided) return;

    ball.x = result.resolvedX;
    ball.y = result.resolvedY;
    ball.vx = result.resolvedVx;
    ball.vy = result.resolvedVy;

    if (!result.shouldApplyDamage) {
      // Ball touched again inside the 0.10s i-frame debounce: reflect solidly without extra hit!
      soundEngine.playWallHit();
      return;
    }

    boss.segmentInvulnTimer = BOSS_CONTACT_DEBOUNCE_SEC;
    boss.hitStopTimer = 0.035;

    const fbBossParams = getFireballUpgradeParams(this.powerLevels.upg_fireball ?? 0);
    let bossDmg = ball.fireball ? fbBossParams.heavyDamage : 1;
    if (!ball.fireball) {
      const orbStats = getOrbScaledStats(
        this.selectedBall,
        this.orbLevels[this.selectedBall] ?? 0
      );
      if (orbStats.critChance > 0 && Math.random() < orbStats.critChance) {
        bossDmg = 2;
        this.spawnSparks(result.hitX, result.hitY, '#ffffff', 10);
      }
    }
    this.damageBoss(bossDmg, result.hitX, result.hitY);
  }

  private damageBoss(amount: number, hitX: number, hitY: number): void {
    if (!this.boss || this.isStageEnding) return;
    const boss = this.boss;

    // Any valid impact on a sub-boss or final boss also reduces & eliminates active established water!
    if (this.persistentTide) {
      if (applyHitReductionToPersistentTide(this.persistentTide, 'boss')) {
        SoundDirector.onWaterDrain(
          this.persistentTide.targetWaterY >= this.persistentTide.baseWaterY
        );
      }
    }

    if (boss.kind === 'iris' && boss.irisState) {
      this.damageIrisBoss(boss, boss.irisState, amount, hitX, hitY);
      return;
    }
    if (boss.kind === 'hades' && boss.hadesState) {
      this.damageHadesBoss(boss, boss.hadesState, amount, hitX, hitY);
      return;
    }
    if (boss.kind === 'poseidon' && boss.poseidonState) {
      this.damagePoseidonBoss(boss, boss.poseidonState, amount, hitX, hitY);
      return;
    }
    if (boss.kind === 'athena' && boss.athenaState) {
      this.damageAthenaBoss(boss, boss.athenaState, amount, hitX, hitY);
      return;
    }
    if (boss.mesopotamiaState) {
      this.damageMesopotamiaSubBoss(boss, boss.mesopotamiaState, amount, hitX, hitY);
      return;
    }

    boss.hp = Math.max(0, boss.hp - amount);
    boss.hitFlash = 1;
    boss.recoilY = Math.max(-18, boss.recoilY - 9);
    boss.recoilX += (boss.x >= hitX ? 1 : -1) * 5;
    this.bossDamageSinceDrop += amount;
    this.onBossHpChanged(boss);

    SoundDirector.onBossHit(
      boss.isFinalBoss ? 'zeus' : 'sub_boss',
      boss.hp / Math.max(1, boss.maxHp)
    );
    triggerHaptic('medium');
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 5);
    this.spawnSparks(hitX, hitY, '#80f0ff', 12);

    // Boss periodically sheds Dracmas (+1) when struck
    if (Math.random() < 0.45) {
      this.spawnSingleLoot('drachma', 1, hitX, hitY, '#f5c749');
    }

    if (boss.phase === 1 && boss.hp <= boss.maxHp / 2 && boss.hp > 0) {
      boss.phase = 2;
      boss.targetVx = Math.sign(boss.targetVx || 1) * 138;
      boss.recoilY = -14;
      this.shakeMagnitude = 13;
      this.skyFlash = 0.9;
      const phaseBanner =
        boss.kind === 'archon_solis'
          ? 'ECLIPSE SUPREMO!'
          : boss.kind === 'marduk'
            ? 'DECRETO SUPREMO!'
            : 'IRA DO OLIMPO!';
      this.spawnFloatingText(boss.x, boss.y + 38, phaseBanner, boss.accentColor || '#7ef3ff', 1.3);
      for (const sh of boss.shields) sh.hp = sh.maxHp;
      soundEngine.playLightningStrike();
    }

    // Rare power-up drop during Boss fight (tuned for casual 36 HP Zeus fight, capped)
    if (
      this.bossDamageSinceDrop >= 8 &&
      this.dropsSpawnedInLevel < this.level.maxDrops &&
      boss.hp > 0
    ) {
      this.bossDamageSinceDrop = 0;
      this.dropsSpawnedInLevel++;
      const pool: PowerUpType[] = ['multiball', 'laser', 'fireball', 'expand', 'shield'];
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      this.spawnPowerUp(boss.x, boss.y + boss.height / 2, chosen);
    }

    if (boss.hp <= 0) {
      const bx = boss.x;
      const by = boss.y;
      // Epic Zeus final-boss treasure reward added to the level pouch
      this.runLoot += 220;
      this.score = this.runLoot;
      this.boss = null;
      this.bossProjectiles = [];
      for (const b of this.bricks) {
        if (b.kind !== 'obsidian') {
          const bxBrick = b.x + b.width / 2;
          const byBrick = b.y + b.height / 2;
          this.spawnBrickShards(bxBrick, byBrick, b.color, b.accent);
          this.spawnBrickLoot(b, bxBrick, byBrick);
        }
      }
      this.bricks = [];

      this.shakeMagnitude = 18;
      this.skyFlash = 1;
      triggerHaptic('heavy');
      this.spawnFloatingText(bx, by, `${boss.name} DERROTADO!`, boss.accentColor || '#ffe875', 1.32);

      for (let i = 0; i < 46; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 270;
        this.particles.push({
          x: bx,
          y: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 3.5 + Math.random() * 4.5,
          color: i % 3 === 0 ? '#ffe875' : i % 3 === 1 ? '#5ce1ff' : '#ffffff',
          alpha: 1,
          life: 0.75 + Math.random() * 0.5,
          maxLife: 1.25,
          gravity: 130,
          shape: 'shard',
          rotation: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 10,
        });
      }

      this.beginStageEnding(boss.isFinalBoss ? 'final_boss' : 'sub_boss', {
        x: bx,
        y: by,
        name: boss.name,
        accentColor: boss.accentColor || '#ffe875',
        bossKind: boss.kind,
      });
    }

    this.pushHudSnapshot();
  }

  private damageIrisBoss(
    boss: Boss,
    iris: IrisBossState,
    amount: number,
    hitX: number,
    hitY: number
  ): void {
    if (iris.fsmState === 'defeated') return;

    const prevIndex = iris.activeSegmentIndex;
    let remainingDmg = amount;
    while (remainingDmg > 0 && iris.activeSegmentIndex < iris.segments.length) {
      const seg = iris.segments[iris.activeSegmentIndex];
      const applied = Math.min(seg.hp, remainingDmg);
      seg.hp -= applied;
      remainingDmg -= applied;
      if (seg.hp <= 0 && iris.activeSegmentIndex < iris.segments.length - 1) {
        iris.activeSegmentIndex += 1;
      } else {
        break;
      }
    }

    const totals = getIrisTotalHp(iris);
    boss.hp = totals.hp;
    boss.maxHp = totals.maxHp;
    boss.hitFlash = 1;
    boss.recoilY = Math.max(-8, boss.recoilY - 5);
    boss.recoilX += (boss.x >= hitX ? 1 : -1) * 4;
    this.bossDamageSinceDrop += amount;
    this.onBossHpChanged(boss);

    const activeSeg = iris.segments[iris.activeSegmentIndex];
    SoundDirector.onBossHit('sub_boss', boss.hp / Math.max(1, boss.maxHp));
    triggerHaptic('medium');
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 4.0);
    this.spawnSparks(hitX, hitY, activeSeg?.color ?? '#00D4FF', 12);

    if (Math.random() < 0.45) {
      this.spawnSingleLoot('drachma', 1, hitX, hitY, '#f5c749');
    }

    // Rare power-up drop during Íris fight (tuned for casual 12 HP)
    if (
      this.bossDamageSinceDrop >= 5 &&
      this.dropsSpawnedInLevel < this.level.maxDrops &&
      boss.hp > 0
    ) {
      this.bossDamageSinceDrop = 0;
      this.dropsSpawnedInLevel++;
      const pool: PowerUpType[] = ['multiball', 'expand', 'shield', 'laser'];
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      this.spawnPowerUp(boss.x, Math.min(iris.zones.irisBottom, boss.y + 42), chosen);
    }

    // Clean visual milestone when one of Íris's 3 HP segments breaks (NO segment_shift, NO summons, NO cadence boost!)
    if (boss.hp > 0 && iris.activeSegmentIndex > prevIndex && activeSeg) {
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 6.0);
      this.spawnFloatingText(
        boss.x,
        Math.min(iris.zones.irisBottom - 8, boss.y + 38),
        activeSeg.label.toUpperCase(),
        activeSeg.color,
        1.1
      );
      soundEngine.playPowerUp(false);
    }

    if (boss.hp <= 0) {
      iris.fsmState = 'defeated';
      iris.refractionWall.phase = 'inactive';
      iris.refractionWall.phaseTimer = 0;

      const bx = boss.x;
      const by = boss.y;
      this.runLoot += IRIS_SUB_BOSS_CONFIG.rewards.drachmasBonus;
      this.score = this.runLoot;
      this.boss = null;
      this.bossProjectiles = [];
      for (const b of this.bricks) {
        if (b.kind !== 'obsidian') {
          const bxBrick = b.x + b.width / 2;
          const byBrick = b.y + b.height / 2;
          this.spawnBrickShards(bxBrick, byBrick, b.color, b.accent);
          this.spawnBrickLoot(b, bxBrick, byBrick);
        }
      }
      this.bricks = [];

      this.shakeMagnitude = 14;
      this.skyFlash = 0.85;
      triggerHaptic('heavy');
      this.spawnFloatingText(bx, by, `${boss.name} DERROTADA!`, '#00D4FF', 1.28);

      const prismColors = ['#00D4FF', '#E84AFF', '#F5C542', '#FFFFFF'];
      for (let i = 0; i < 42; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 75 + Math.random() * 240;
        this.particles.push({
          x: bx,
          y: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 3 + Math.random() * 4,
          color: prismColors[i % prismColors.length],
          alpha: 1,
          life: 0.7 + Math.random() * 0.45,
          maxLife: 1.15,
          gravity: 110,
          shape: 'shard',
          rotation: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 9,
        });
      }

      this.beginStageEnding('sub_boss', {
        x: bx,
        y: by,
        name: boss.name,
        accentColor: '#00D4FF',
        bossKind: 'iris',
      });
    }

    this.pushHudSnapshot();
  }

  /**
   * Exclusive Íris mechanic — Concave Rainbow Refraction Arc ("Arco Côncavo de Refração"):
   * When the Orb touches/crosses the active concave rainbow curve, deflects its angle guided
   * by the local curve normal (±12°..±18°) while preserving exact speed & zero horizontal loops!
   */
  private collideBallIrisRefractionWall(ball: Ball, iris: IrisBossState): void {
    const wall = iris.refractionWall;
    if (iris.fsmState !== 'refraction_wall_active' || wall.phase !== 'active') return;
    if ((wall.ballCooldowns[ball.id] ?? 0) > 0) return;

    const rwCfg = IRIS_SUB_BOSS_CONFIG.refractionWall;
    const res = deflectBallByConcaveArc(
      ball.x,
      ball.y,
      ball.vx,
      ball.vy,
      ball.radius,
      ball.speed,
      wall.arc,
      wall.deflectDeg,
      wall.minDeflectDeg,
      wall.maxDeflectDeg,
      rwCfg.minVerticalVelocityRatio
    );
    if (!res.refracted) return;

    ball.vx = res.vx;
    ball.vy = res.vy;

    wall.ballCooldowns[ball.id] = rwCfg.ballRefractCooldownSec;
    wall.lastCrossX = res.contactX;
    wall.lastCrossY = res.contactY;
    wall.lastCrossFlash = 1.0;

    SoundDirector.onIrisRefract();
    triggerHaptic('light');
    this.spawnSparks(res.contactX, res.contactY, '#00D4FF', 7);
    this.spawnSparks(res.contactX, res.contactY, '#E84AFF', 4);
  }

  /**
   * Simplified 3-state FSM for Sub-Boss Íris (`idle`, `refraction_wall_active`, `defeated`):
   * Zero vertical beams, zero segment_shift summons, zero multi-bolt bullet hell.
   */
  private updateIrisBoss(boss: Boss, iris: IrisBossState, dt: number): void {
    boss.pulse += dt;
    if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt * 5);
    boss.recoilX *= Math.pow(0.002, dt);
    boss.recoilY *= Math.pow(0.002, dt);

    const wall = iris.refractionWall;
    wall.pulse += dt;
    if (wall.lastCrossFlash > 0) {
      wall.lastCrossFlash = Math.max(0, wall.lastCrossFlash - dt * 3.2);
    }
    for (const ballIdKey of Object.keys(wall.ballCooldowns)) {
      const idNum = Number(ballIdKey);
      const nextCd = wall.ballCooldowns[idNum] - dt;
      if (nextCd <= 0) {
        delete wall.ballCooldowns[idNum];
      } else {
        wall.ballCooldowns[idNum] = nextCd;
      }
    }

    // Clamp vertical hover strictly inside irisZone (0%..24% = 0..192px)
    const minY = iris.zones.irisTop + 82;
    const maxY = iris.zones.irisBottom - 82;
    const hoverY = Math.sin(boss.pulse * 2.0) * 5.0;
    boss.y = Math.max(minY, Math.min(maxY, iris.anchorY + hoverY + boss.recoilY));

    const minX = boss.width / 2 + 32;
    const maxX = WORLD_W - boss.width / 2 - 32;

    if (iris.fsmState === 'defeated') return;

    // Wait for ball launch before starting the Refraction Wall cycle
    if (this.balls.every((b) => b.stuckToPaddle)) {
      boss.x += (iris.anchorX - boss.x) * Math.min(1, dt * 4);
      boss.chargeProgress = 0;
      return;
    }

    // Gentle calm horizontal glide strictly inside irisZone
    const driftX = iris.anchorX + Math.sin(boss.pulse * 1.1) * 38;
    const clampedDrift = Math.max(minX, Math.min(maxX, driftX));
    const prevX = boss.x;
    boss.x += (clampedDrift - boss.x) * Math.min(1, dt * 3.2);
    boss.vx = (boss.x - prevX) / Math.max(0.001, dt);
    boss.tilt += (boss.vx * 0.0005 - boss.tilt) * Math.min(1, dt * 6);

    const rwCfg = IRIS_SUB_BOSS_CONFIG.refractionWall;
    const irisCadence = computePowerCadence(
      boss.maxHp > 0 ? boss.hp / boss.maxHp : 1,
      'sub_boss'
    );

    if (iris.fsmState === 'idle') {
      wall.phase = 'inactive';
      boss.chargeProgress = Math.max(0, boss.chargeProgress - dt * 4);
      iris.stateTimer -= dt;

      if (iris.stateTimer <= 0) {
        if (Math.random() > irisCadence.triggerChance) {
          iris.stateTimer = irisCadence.recheckOnSkipSec;
          return;
        }
        const next = getNextRefractionAngleDeg(wall.angleStepIndex);
        wall.angleStepIndex = next.nextStepIndex;
        wall.deflectDeg = next.deflectDeg;
        wall.phase = 'telegraph';
        wall.phaseDuration = rwCfg.telegraphDurationSec;
        wall.phaseTimer = rwCfg.telegraphDurationSec;
        wall.ballCooldowns = {};
        iris.fsmState = 'refraction_wall_active';
        iris.stateTimer = rwCfg.telegraphDurationSec + rwCfg.activeDurationSec;
        SoundDirector.onPowerTriggered('iris_refraction_wall', 'sub_boss');
      }
      return;
    }

    if (iris.fsmState === 'refraction_wall_active') {
      wall.phaseTimer -= dt;
      iris.stateTimer -= dt;

      if (wall.phase === 'telegraph') {
        boss.chargeProgress = Math.max(
          0,
          Math.min(1, 1 - wall.phaseTimer / Math.max(0.01, wall.phaseDuration))
        );
        if (wall.phaseTimer <= 0) {
          wall.phase = 'active';
          wall.phaseDuration = rwCfg.activeDurationSec;
          wall.phaseTimer = rwCfg.activeDurationSec;
          boss.chargeProgress = 0;
        }
      } else if (wall.phase === 'active') {
        boss.chargeProgress = 0.14 + 0.06 * Math.sin(boss.pulse * 4.5);
        if (wall.phaseTimer <= 0) {
          wall.phase = 'inactive';
          wall.phaseTimer = 0;
          wall.ballCooldowns = {};
          iris.fsmState = 'idle';
          iris.stateTimer = irisCadence.cooldownSec;
        }
      }
    }
  }

  /**
   * Shared Erebus / Styx Rift Pair Orb Teleporter:
   * Entering Rift A immediately teleports the Orb to Rift B (and vice versa),
   * preserving exact speed AND angle with a short 0.15s reentryCooldown to prevent loops!
   */
  private teleportBallThroughRiftPair(ball: Ball, rifts: HadesRiftPair): void {
    if ((rifts.ballCooldowns[ball.id] ?? 0) > 0) return;

    const cfg = HADES_SUB_BOSS_CONFIG.erebusRifts;
    const hitDistA = Math.hypot(ball.x - rifts.riftA.x, ball.y - rifts.riftA.y);
    const hitDistB = Math.hypot(ball.x - rifts.riftB.x, ball.y - rifts.riftB.y);
    const triggerRadiusA = rifts.riftA.radius + ball.radius * 0.55;
    const triggerRadiusB = rifts.riftB.radius + ball.radius * 0.55;

    let entry = null as typeof rifts.riftA | null;
    let exit = null as typeof rifts.riftB | null;
    if (hitDistA <= triggerRadiusA) {
      entry = rifts.riftA;
      exit = rifts.riftB;
    } else if (hitDistB <= triggerRadiusB) {
      entry = rifts.riftB;
      exit = rifts.riftA;
    } else {
      return;
    }

    const spd = Math.hypot(ball.vx, ball.vy) || ball.speed;
    const ux = ball.vx / spd;
    const uy = ball.vy / spd;

    // Teleport smoothly to the exit rift, preserving exact speed & angle, nudged along trajectory
    const exitOffset = exit.radius * 0.55;
    ball.x = Math.max(
      ball.radius + 4,
      Math.min(WORLD_W - ball.radius - 4, exit.x + ux * exitOffset)
    );
    ball.y = Math.max(
      ball.radius + 4,
      Math.min(WORLD_H - ball.radius - 4, exit.y + uy * exitOffset)
    );
    ball.trail = [];

    rifts.ballCooldowns[ball.id] = cfg.reentryCooldownSec;
    rifts.teleportFlashA = 1.0;
    rifts.teleportFlashB = 1.0;

    SoundDirector.onRiftTeleport();
    triggerHaptic('light');
    this.spawnSparks(entry.x, entry.y, cfg.primaryColor, 9);
    this.spawnSparks(exit.x, exit.y, cfg.secondaryColor, 9);
  }

  private damageHadesBoss(
    boss: Boss,
    hades: HadesBossState,
    amount: number,
    hitX: number,
    hitY: number
  ): void {
    if (hades.fsmState === 'defeated') return;

    const prevIndex = hades.activeSegmentIndex;
    let remainingDmg = amount;
    while (remainingDmg > 0 && hades.activeSegmentIndex < hades.segments.length) {
      const seg = hades.segments[hades.activeSegmentIndex];
      const applied = Math.min(seg.hp, remainingDmg);
      seg.hp -= applied;
      remainingDmg -= applied;
      if (seg.hp <= 0 && hades.activeSegmentIndex < hades.segments.length - 1) {
        hades.activeSegmentIndex += 1;
      } else {
        break;
      }
    }

    const totals = getHadesTotalHp(hades);
    boss.hp = totals.hp;
    boss.maxHp = totals.maxHp;
    boss.hitFlash = 1;
    boss.recoilY = Math.max(-8, boss.recoilY - 5);
    boss.recoilX += (boss.x >= hitX ? 1 : -1) * 4;
    this.bossDamageSinceDrop += amount;
    this.onBossHpChanged(boss);

    const activeSeg = hades.segments[hades.activeSegmentIndex];
    SoundDirector.onBossHit('sub_boss', boss.hp / Math.max(1, boss.maxHp));
    triggerHaptic('medium');
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 4.2);
    this.spawnSparks(hitX, hitY, activeSeg?.color ?? '#A855F7', 12);

    if (Math.random() < 0.45) {
      this.spawnSingleLoot('drachma', 1, hitX, hitY, '#f5c749');
    }

    if (
      this.bossDamageSinceDrop >= 5 &&
      this.dropsSpawnedInLevel < this.level.maxDrops &&
      boss.hp > 0
    ) {
      this.bossDamageSinceDrop = 0;
      this.dropsSpawnedInLevel++;
      const pool: PowerUpType[] = ['multiball', 'expand', 'shield', 'laser'];
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      this.spawnPowerUp(boss.x, Math.min(hades.zones.hadesBottom, boss.y + 42), chosen);
    }

    if (boss.hp > 0 && hades.activeSegmentIndex > prevIndex && activeSeg) {
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 6.0);
      this.spawnFloatingText(
        boss.x,
        Math.min(hades.zones.hadesBottom - 8, boss.y + 38),
        activeSeg.label.toUpperCase(),
        activeSeg.color,
        1.1
      );
      soundEngine.playPowerUp(false);
    }

    if (boss.hp <= 0) {
      hades.fsmState = 'defeated';
      hades.rifts = null;

      const bx = boss.x;
      const by = boss.y;
      this.runLoot += HADES_SUB_BOSS_CONFIG.rewards.drachmasBonus;
      this.score = this.runLoot;
      this.boss = null;
      this.bossProjectiles = [];
      for (const b of this.bricks) {
        if (b.kind !== 'obsidian') {
          const bxBrick = b.x + b.width / 2;
          const byBrick = b.y + b.height / 2;
          this.spawnBrickShards(bxBrick, byBrick, b.color, b.accent);
          this.spawnBrickLoot(b, bxBrick, byBrick);
        }
      }
      this.bricks = [];

      this.shakeMagnitude = 14;
      this.skyFlash = 0.85;
      triggerHaptic('heavy');
      this.spawnFloatingText(bx, by, `${boss.name} DERROTADO!`, '#C084FC', 1.28);

      const styxColors = ['#A855F7', '#C084FC', '#E2E8F0', '#FFFFFF'];
      for (let i = 0; i < 42; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 75 + Math.random() * 240;
        this.particles.push({
          x: bx,
          y: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 3 + Math.random() * 4,
          color: styxColors[i % styxColors.length],
          alpha: 1,
          life: 0.7 + Math.random() * 0.45,
          maxLife: 1.15,
          gravity: 110,
          shape: 'shard',
          rotation: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 9,
        });
      }

      this.beginStageEnding('sub_boss', {
        x: bx,
        y: by,
        name: boss.name,
        accentColor: '#C084FC',
        bossKind: 'hades',
      });
    }

    this.pushHudSnapshot();
  }

  /**
   * 4-state FSM for Sub-Boss Hades (`idle`, `rift_telegraph`, `rift_active`, `defeated`):
   * Exclusive Erebus Rifts mechanic — zero bullet hell, zero projectiles.
   */
  private updateHadesBoss(boss: Boss, hades: HadesBossState, dt: number): void {
    boss.pulse += dt;
    if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt * 5);
    boss.recoilX *= Math.pow(0.002, dt);
    boss.recoilY *= Math.pow(0.002, dt);

    if (hades.rifts) {
      hades.rifts.pulse += dt;
      if (hades.rifts.teleportFlashA > 0) {
        hades.rifts.teleportFlashA = Math.max(0, hades.rifts.teleportFlashA - dt * 3.5);
      }
      if (hades.rifts.teleportFlashB > 0) {
        hades.rifts.teleportFlashB = Math.max(0, hades.rifts.teleportFlashB - dt * 3.5);
      }
      for (const k of Object.keys(hades.rifts.ballCooldowns)) {
        const idNum = Number(k);
        const nextCd = hades.rifts.ballCooldowns[idNum] - dt;
        if (nextCd <= 0) delete hades.rifts.ballCooldowns[idNum];
        else hades.rifts.ballCooldowns[idNum] = nextCd;
      }
    }

    // Clamp strictly inside hadesZone (0%..24% = 0..192px)
    const minY = hades.zones.hadesTop + 82;
    const maxY = hades.zones.hadesBottom - 82;
    const hoverY = Math.sin(boss.pulse * 1.8) * 5.0;
    boss.y = Math.max(minY, Math.min(maxY, hades.anchorY + hoverY + boss.recoilY));

    const minX = boss.width / 2 + 32;
    const maxX = WORLD_W - boss.width / 2 - 32;

    if (hades.fsmState === 'defeated') return;

    if (this.balls.every((b) => b.stuckToPaddle)) {
      boss.x += (hades.anchorX - boss.x) * Math.min(1, dt * 4);
      boss.chargeProgress = 0;
      return;
    }

    // Calm dignified glide strictly inside hadesZone
    const driftX = hades.anchorX + Math.sin(boss.pulse * 0.95) * 42;
    const clampedDrift = Math.max(minX, Math.min(maxX, driftX));
    const prevX = boss.x;
    boss.x += (clampedDrift - boss.x) * Math.min(1, dt * 3.0);
    boss.vx = (boss.x - prevX) / Math.max(0.001, dt);
    boss.tilt += (boss.vx * 0.00045 - boss.tilt) * Math.min(1, dt * 6);

    const cfg = HADES_SUB_BOSS_CONFIG.erebusRifts;
    const hadesCadence = computePowerCadence(
      boss.maxHp > 0 ? boss.hp / boss.maxHp : 1,
      'sub_boss'
    );
    hades.stateTimer -= dt;

    if (hades.fsmState === 'idle') {
      boss.chargeProgress = Math.max(0, boss.chargeProgress - dt * 4);
      if (hades.stateTimer <= 0) {
        if (Math.random() > hadesCadence.triggerChance) {
          hades.stateTimer = hadesCadence.recheckOnSkipSec;
          hades.stateDuration = hadesCadence.recheckOnSkipSec;
          return;
        }
        hades.rifts = spawnRandomRiftPair(WORLD_W, WORLD_H, {
          bricks: this.bricks,
          hadesRect: {
            left: 0,
            right: WORLD_W,
            top: hades.zones.hadesTop,
            bottom: hades.zones.hadesBottom,
          },
          paddleRect: {
            left: 0,
            right: WORLD_W,
            top: hades.zones.paddleTop,
            bottom: hades.zones.paddleBottom,
          },
        });
        hades.fsmState = 'rift_telegraph';
        hades.stateDuration = cfg.telegraphDurationSec;
        hades.stateTimer = cfg.telegraphDurationSec;
        SoundDirector.onPowerTriggered('hades_styx_crossing', 'sub_boss');
      }
      return;
    }

    if (hades.fsmState === 'rift_telegraph') {
      boss.chargeProgress = Math.max(
        0,
        Math.min(1, 1 - hades.stateTimer / Math.max(0.01, hades.stateDuration))
      );
      if (hades.stateTimer <= 0) {
        hades.fsmState = 'rift_active';
        hades.stateDuration = cfg.activeDurationSec;
        hades.stateTimer = cfg.activeDurationSec;
        boss.chargeProgress = 0;
      }
      return;
    }

    if (hades.fsmState === 'rift_active') {
      boss.chargeProgress = 0.14 + 0.06 * Math.sin(boss.pulse * 4.0);
      if (hades.stateTimer <= 0) {
        hades.rifts = null;
        hades.fsmState = 'idle';
        hades.stateDuration = hadesCadence.cooldownSec;
        hades.stateTimer = hadesCadence.cooldownSec;
      }
    }
  }

  private damagePoseidonBoss(
    boss: Boss,
    poseidon: PoseidonBossState,
    amount: number,
    hitX: number,
    hitY: number
  ): void {
    if (poseidon.fsmState === 'defeated') return;

    const prevIndex = poseidon.activeSegmentIndex;
    let remainingDmg = amount;
    while (remainingDmg > 0 && poseidon.activeSegmentIndex < poseidon.segments.length) {
      const seg = poseidon.segments[poseidon.activeSegmentIndex];
      const applied = Math.min(seg.hp, remainingDmg);
      seg.hp -= applied;
      remainingDmg -= applied;
      if (seg.hp <= 0 && poseidon.activeSegmentIndex < poseidon.segments.length - 1) {
        poseidon.activeSegmentIndex += 1;
      } else {
        break;
      }
    }

    const totals = getPoseidonTotalHp(poseidon);
    boss.hp = totals.hp;
    boss.maxHp = totals.maxHp;
    boss.hitFlash = 1;
    boss.recoilY = Math.max(-8, boss.recoilY - 5);
    boss.recoilX += (boss.x >= hitX ? 1 : -1) * 4;
    this.bossDamageSinceDrop += amount;
    this.onBossHpChanged(boss);

    const activeSeg = poseidon.segments[poseidon.activeSegmentIndex];
    SoundDirector.onBossHit('sub_boss', boss.hp / Math.max(1, boss.maxHp));
    triggerHaptic('medium');
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 4.2);
    this.spawnSparks(hitX, hitY, activeSeg?.color ?? '#00D4FF', 12);

    if (Math.random() < 0.45) {
      this.spawnSingleLoot('drachma', 1, hitX, hitY, '#f5c749');
    }

    if (
      this.bossDamageSinceDrop >= 6 &&
      this.dropsSpawnedInLevel < this.level.maxDrops &&
      boss.hp > 0
    ) {
      this.bossDamageSinceDrop = 0;
      this.dropsSpawnedInLevel++;
      const pool: PowerUpType[] = ['multiball', 'expand', 'shield', 'laser'];
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      this.spawnPowerUp(boss.x, Math.min(poseidon.zones.poseidonBottom, boss.y + 42), chosen);
    }

    // Every valid hit on Poseidon reduces the established water level until completely eliminated!
    if (boss.hp > 0) {
      if (reducePoseidonWaterByHit(poseidon, 'boss')) {
        SoundDirector.onWaterDrain(poseidon.targetWaterY >= poseidon.baseWaterY);
      }
    }

    if (boss.hp > 0 && poseidon.activeSegmentIndex > prevIndex && activeSeg) {
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 6.0);
      this.spawnFloatingText(
        boss.x,
        Math.min(poseidon.zones.poseidonBottom - 8, boss.y + 38),
        activeSeg.label.toUpperCase(),
        activeSeg.color,
        1.1
      );
      soundEngine.playPowerUp(false);
    }

    if (boss.hp <= 0) {
      // Smoothly drain Poseidon's remaining ocean water during the 2.35s collapse instead of snapping!
      const drainTide = createInitialPersistentPoolTideState(
        WORLD_H,
        this.basePaddleY,
        PADDLE_HEIGHT,
        poseidon.zones.blocksBottom
      );
      drainTide.currentWaterY = poseidon.currentWaterY;
      drainTide.targetWaterY = drainTide.baseWaterY;
      drainTide.waterVelocityY = poseidon.waterVelocityY;
      drainTide.waveAmplitude = poseidon.waveAmplitude;
      drainTide.recedePulse = 1.0;
      this.persistentTide = drainTide;

      poseidon.fsmState = 'defeated';
      poseidon.recedeTargetY = null;

      const bx = boss.x;
      const by = boss.y;
      this.runLoot += POSEIDON_SUB_BOSS_CONFIG.rewards.drachmasBonus;
      this.score = this.runLoot;
      this.boss = null;
      this.bossProjectiles = [];
      for (const b of this.bricks) {
        if (b.kind !== 'obsidian') {
          const bxBrick = b.x + b.width / 2;
          const byBrick = b.y + b.height / 2;
          this.spawnBrickShards(bxBrick, byBrick, b.color, b.accent);
          this.spawnBrickLoot(b, bxBrick, byBrick);
        }
      }
      this.bricks = [];

      this.shakeMagnitude = 14;
      this.skyFlash = 0.85;
      triggerHaptic('heavy');
      this.spawnFloatingText(bx, by, `${boss.name} DERROTADO!`, '#00D4FF', 1.28);

      const seaColors = ['#00D4FF', '#38BDF8', '#A5F3FC', '#FFFFFF'];
      for (let i = 0; i < 42; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 75 + Math.random() * 240;
        this.particles.push({
          x: bx,
          y: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 3 + Math.random() * 4,
          color: seaColors[i % seaColors.length],
          alpha: 1,
          life: 0.7 + Math.random() * 0.45,
          maxLife: 1.15,
          gravity: 110,
          shape: 'shard',
          rotation: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 9,
        });
      }

      this.beginStageEnding('sub_boss', {
        x: bx,
        y: by,
        name: boss.name,
        accentColor: '#00D4FF',
        bossKind: 'poseidon',
      });
    }

    this.pushHudSnapshot();
  }

  /**
   * Exclusive Poseidon Mechanic — Constant Moderate Rising Tide + Impact Recede + Proportional Aegis Coupling:
   * - Sea rises steadily at `constantRiseSpeed` toward `minWaterY`
   * - Breaking bricks (`blockBreakRecede`) or hitting Poseidon (`bossHitRecede`) smoothly recedes the sea (clamped <= `maxWaterY`)
   * - Aegis/paddle rises proportionally via `shieldCouplingRatio`, staying cleanly above the water crest and below `blocksZone`!
   */
  private updatePoseidonBoss(boss: Boss, poseidon: PoseidonBossState, dt: number): void {
    boss.pulse += dt;
    poseidon.wavePhase += dt;
    if (poseidon.recedePulse > 0) {
      poseidon.recedePulse = Math.max(0, poseidon.recedePulse - dt * 2.5);
    }
    if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt * 5);
    boss.recoilX *= Math.pow(0.002, dt);
    boss.recoilY *= Math.pow(0.002, dt);

    // Clamp Poseidon strictly inside poseidonZone (0%..24% = 0..192px)
    const minY = poseidon.zones.poseidonTop + 82;
    const maxY = poseidon.zones.poseidonBottom - 82;
    const hoverY = Math.sin(boss.pulse * 1.75) * 5.0;
    boss.y = Math.max(minY, Math.min(maxY, poseidon.anchorY + hoverY + boss.recoilY));

    const minX = boss.width / 2 + 32;
    const maxX = WORLD_W - boss.width / 2 - 32;

    if (poseidon.fsmState === 'defeated') return;

    const minSafePadY =
      poseidon.zones.blocksBottom +
      POSEIDON_SUB_BOSS_CONFIG.waterLevelConfig.minClearanceBelowBlocks;

    if (this.balls.every((b) => b.stuckToPaddle)) {
      boss.x += (poseidon.anchorX - boss.x) * Math.min(1, dt * 4);
      boss.chargeProgress = 0;
      this.paddle.y = computeCoupledPaddleY(
        this.basePaddleY,
        poseidon.currentWaterY,
        poseidon.baseWaterY,
        poseidon.maxWaterY,
        poseidon.shieldCouplingRatio,
        minSafePadY
      );
      return;
    }

    // Calm majestic horizontal glide strictly inside poseidonZone
    const driftX = poseidon.anchorX + Math.sin(boss.pulse * 0.9) * 44;
    const clampedDrift = Math.max(minX, Math.min(maxX, driftX));
    const prevX = boss.x;
    boss.x += (clampedDrift - boss.x) * Math.min(1, dt * 3.0);
    boss.vx = (boss.x - prevX) / Math.max(0.001, dt);
    boss.tilt += (boss.vx * 0.00045 - boss.tilt) * Math.min(1, dt * 6);

    // Fixed Established Water Level (ZERO continuous rise!):
    // Water establishes at `targetWaterY` and holds steady until reduced/eliminated by hits on bricks or Poseidon!
    const poseidonCadence = computePowerCadence(
      boss.maxHp > 0 ? boss.hp / boss.maxHp : 1,
      'sub_boss'
    );
    if (poseidon.fsmState === 'tide_cleared') {
      poseidon.reestablishCooldown -= dt;
      if (poseidon.reestablishCooldown <= 0) {
        if (Math.random() > poseidonCadence.triggerChance) {
          poseidon.reestablishCooldown = poseidonCadence.recheckOnSkipSec;
        } else {
          poseidon.targetWaterY = Math.max(
            poseidon.maxWaterY,
            poseidon.baseWaterY - poseidon.establishedRisePx
          );
          poseidon.fsmState = 'established_tide';
          SoundDirector.onPowerTriggered('poseidon_tidal_surge', 'sub_boss');
        }
      }
    } else if (poseidon.fsmState === 'established_tide') {
      const cleared = stepPoseidonBossWater(poseidon, dt);
      if (cleared) {
        poseidon.currentWaterY = poseidon.baseWaterY;
        poseidon.targetWaterY = poseidon.baseWaterY;
        poseidon.waterVelocityY = 0;
        poseidon.fsmState = 'tide_cleared';
        poseidon.reestablishCooldown = poseidonCadence.cooldownSec;
      }
    }

    // Proportional Aegis/paddle elevation coupled to the rising sea with strict safety clamp!
    this.paddle.y = computeCoupledPaddleY(
      this.basePaddleY,
      poseidon.currentWaterY,
      poseidon.baseWaterY,
      poseidon.maxWaterY,
      poseidon.shieldCouplingRatio,
      minSafePadY
    );
  }

  /**
   * Reusable Escudo de Atena Total-Repulsion Unbreakable Collider:
   * Behaves identically to an unbreakable obsidian block using continuous swept CCD collision
   * (zero pass-through, clean surface-normal reflection, zero damage to the shield).
   */
  private collideBallAthenaShield(
    ball: Ball,
    shield: AthenaShieldRuntime,
    prevX: number,
    prevY: number
  ): void {
    const res = solveAthenaShieldSolidCollision(
      {
        ballId: ball.id,
        prevX,
        prevY,
        nextX: ball.x,
        nextY: ball.y,
        vx: ball.vx,
        vy: ball.vy,
        radius: ball.radius,
        speed: ball.speed,
      },
      shield,
      this.elapsedTime
    );
    if (!res.collided) return;

    ball.x = res.resolvedX;
    ball.y = res.resolvedY;
    ball.vx = res.resolvedVx;
    ball.vy = res.resolvedVy;

    if (res.triggeredImpact) {
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 2.4);
      SoundDirector.onShieldReflect(shield.orientation);
      triggerHaptic('light');
      this.spawnSparks(res.hitX, res.hitY, '#F5C542', 8);
      this.spawnSparks(res.hitX, res.hitY, '#FFFFFF', 4);
    }
  }

  private damageAthenaBoss(
    boss: Boss,
    athena: AthenaBossState,
    amount: number,
    hitX: number,
    hitY: number
  ): void {
    if (athena.fsmState === 'defeated') return;

    const prevIndex = athena.activeSegmentIndex;
    let remainingDmg = amount;
    while (remainingDmg > 0 && athena.activeSegmentIndex < athena.segments.length) {
      const seg = athena.segments[athena.activeSegmentIndex];
      const applied = Math.min(seg.hp, remainingDmg);
      seg.hp -= applied;
      remainingDmg -= applied;
      if (seg.hp <= 0 && athena.activeSegmentIndex < athena.segments.length - 1) {
        athena.activeSegmentIndex += 1;
      } else {
        break;
      }
    }

    const totals = getAthenaTotalHp(athena);
    boss.hp = totals.hp;
    boss.maxHp = totals.maxHp;
    boss.hitFlash = 1;
    boss.recoilY = Math.max(-8, boss.recoilY - 5);
    boss.recoilX += (boss.x >= hitX ? 1 : -1) * 4;
    this.bossDamageSinceDrop += amount;
    this.onBossHpChanged(boss);

    const activeSeg = athena.segments[athena.activeSegmentIndex];
    SoundDirector.onBossHit('sub_boss', boss.hp / Math.max(1, boss.maxHp));
    triggerHaptic('medium');
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 4.0);
    this.spawnSparks(hitX, hitY, activeSeg?.color ?? '#F5C542', 12);

    if (Math.random() < 0.45) {
      this.spawnSingleLoot('drachma', 1, hitX, hitY, '#f5c749');
    }

    if (
      this.bossDamageSinceDrop >= 6 &&
      this.dropsSpawnedInLevel < this.level.maxDrops &&
      boss.hp > 0
    ) {
      this.bossDamageSinceDrop = 0;
      this.dropsSpawnedInLevel++;
      const pool: PowerUpType[] = ['multiball', 'expand', 'shield', 'laser'];
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      this.spawnPowerUp(boss.x, Math.min(athena.zones.athenaBottom, boss.y + 42), chosen);
    }

    if (boss.hp > 0 && athena.activeSegmentIndex > prevIndex && activeSeg) {
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 6.0);
      this.spawnFloatingText(
        boss.x,
        Math.min(athena.zones.athenaBottom - 8, boss.y + 38),
        activeSeg.label.toUpperCase(),
        activeSeg.color,
        1.1
      );
      soundEngine.playPowerUp(false);
    }

    if (boss.hp <= 0) {
      athena.fsmState = 'defeated';
      athena.shield = null;

      const bx = boss.x;
      const by = boss.y;
      this.runLoot += ATHENA_SUB_BOSS_CONFIG.rewards.drachmasBonus;
      this.score = this.runLoot;
      this.boss = null;
      this.bossProjectiles = [];
      for (const b of this.bricks) {
        if (b.kind !== 'obsidian') {
          const bxBrick = b.x + b.width / 2;
          const byBrick = b.y + b.height / 2;
          this.spawnBrickShards(bxBrick, byBrick, b.color, b.accent);
          this.spawnBrickLoot(b, bxBrick, byBrick);
        }
      }
      this.bricks = [];

      this.shakeMagnitude = 14;
      this.skyFlash = 0.85;
      triggerHaptic('heavy');
      this.spawnFloatingText(bx, by, `${boss.name} DERROTADA!`, '#F5C542', 1.28);

      const goldColors = ['#F5C542', '#FFF5D6', '#00D4FF', '#FFFFFF'];
      for (let i = 0; i < 44; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 75 + Math.random() * 245;
        this.particles.push({
          x: bx,
          y: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 3 + Math.random() * 4,
          color: goldColors[i % goldColors.length],
          alpha: 1,
          life: 0.7 + Math.random() * 0.45,
          maxLife: 1.15,
          gravity: 110,
          shape: 'shard',
          rotation: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 9,
        });
      }

      this.beginStageEnding('sub_boss', {
        x: bx,
        y: by,
        name: boss.name,
        accentColor: '#F5C542',
        bossKind: 'athena',
      });
    }

    this.pushHudSnapshot();
  }

  /**
   * Exclusive Sub-Boss Atena FSM (`idle`, `shield_telegraph`, `shield_active`, `defeated`):
   * Zero projectiles, zero bullet hell — purely repositions the unbreakable total-repulsion
   * Escudo de Atena across strategic guard lanes with a clean 0.65s telegraph!
   */
  private updateAthenaBoss(boss: Boss, athena: AthenaBossState, dt: number): void {
    boss.pulse += dt;
    if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt * 5);
    boss.recoilX *= Math.pow(0.002, dt);
    boss.recoilY *= Math.pow(0.002, dt);

    // Clamp Athena strictly inside athenaZone (0%..24% = 0..192px)
    const minY = athena.zones.athenaTop + 82;
    const maxY = athena.zones.athenaBottom - 82;
    const hoverY = Math.sin(boss.pulse * 1.8) * 5.0;
    boss.y = Math.max(minY, Math.min(maxY, athena.anchorY + hoverY + boss.recoilY));

    const minX = boss.width / 2 + 32;
    const maxX = WORLD_W - boss.width / 2 - 32;

    if (athena.fsmState === 'defeated') return;

    if (this.balls.every((b) => b.stuckToPaddle)) {
      boss.x += (athena.anchorX - boss.x) * Math.min(1, dt * 4);
      boss.chargeProgress = 0;
      return;
    }

    // Composed strategic glide strictly inside athenaZone
    const driftX = athena.anchorX + Math.sin(boss.pulse * 0.95) * 46;
    const clampedDrift = Math.max(minX, Math.min(maxX, driftX));
    const prevX = boss.x;
    boss.x += (clampedDrift - boss.x) * Math.min(1, dt * 3.2);
    boss.vx = (boss.x - prevX) / Math.max(0.001, dt);
    boss.tilt += (boss.vx * 0.00045 - boss.tilt) * Math.min(1, dt * 6);

    const sCfg = ATHENA_SUB_BOSS_CONFIG.shieldConfig;
    const athenaCadence = computePowerCadence(
      boss.maxHp > 0 ? boss.hp / boss.maxHp : 1,
      'sub_boss'
    );
    athena.stateTimer -= dt;

    if (athena.fsmState === 'idle') {
      boss.chargeProgress = 0;
      if (athena.stateTimer <= 0) {
        if (Math.random() > athenaCadence.triggerChance) {
          athena.stateTimer = athenaCadence.recheckOnSkipSec;
          athena.stateDuration = athenaCadence.recheckOnSkipSec;
          return;
        }
        athena.shield = createAthenaShieldRuntime(
          WORLD_W,
          WORLD_H,
          athena.nextPositionIndex,
          undefined,
          this.stageInitialBricksBottom,
          this.basePaddleY
        );
        athena.nextPositionIndex =
          (athena.nextPositionIndex + 1) % sCfg.horizontalPositionsRatio.length;
        athena.fsmState = 'shield_telegraph';
        athena.stateTimer = sCfg.telegraphDurationSec;
        athena.stateDuration = sCfg.telegraphDurationSec;
        SoundDirector.onPowerTriggered('athena_shield', 'sub_boss');
      }
      return;
    }

    if (athena.fsmState === 'shield_telegraph') {
      boss.chargeProgress = Math.max(
        0,
        Math.min(1, 1 - athena.stateTimer / Math.max(0.01, athena.stateDuration))
      );
      if (athena.stateTimer <= 0) {
        athena.fsmState = 'shield_active';
        athena.stateTimer = sCfg.activeDurationSec;
        athena.stateDuration = sCfg.activeDurationSec;
        boss.chargeProgress = 0;
        soundEngine.playBrickArmor();
      }
      return;
    }

    if (athena.fsmState === 'shield_active') {
      boss.chargeProgress = 0;
      if (athena.shield) {
        stepAthenaShieldMotion(athena.shield, WORLD_W, dt);
      }
      if (athena.stateTimer <= 0) {
        athena.shield = null;
        athena.fsmState = 'idle';
        athena.stateTimer = athenaCadence.cooldownSec;
        athena.stateDuration = athenaCadence.cooldownSec;
      }
    }
  }

  private updateBoss(dt: number): void {
    const boss = this.boss;
    if (!boss) return;

    if (boss.segmentInvulnTimer > 0) {
      boss.segmentInvulnTimer = Math.max(0, boss.segmentInvulnTimer - dt);
    }
    if (boss.hitStopTimer > 0) {
      boss.hitStopTimer = Math.max(0, boss.hitStopTimer - dt);
      return;
    }

    if (boss.kind === 'iris' && boss.irisState) {
      this.updateIrisBoss(boss, boss.irisState, dt);
      return;
    }
    if (boss.kind === 'hades' && boss.hadesState) {
      this.updateHadesBoss(boss, boss.hadesState, dt);
      return;
    }
    if (boss.kind === 'poseidon' && boss.poseidonState) {
      this.updatePoseidonBoss(boss, boss.poseidonState, dt);
      return;
    }
    if (boss.kind === 'athena' && boss.athenaState) {
      this.updateAthenaBoss(boss, boss.athenaState, dt);
      return;
    }
    if (boss.mesopotamiaState) {
      this.updateMesopotamiaSubBoss(boss, boss.mesopotamiaState, dt);
      return;
    }
    if (boss.kind === 'marduk') {
      this.updateMardukFinalBoss(boss, dt);
      return;
    }
    if (boss.kind === 'archon_solis') {
      this.updateArchonSolisBoss(boss, dt);
      return;
    }

    boss.pulse += dt;
    if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt * 5);

    // Smooth damped spring recoil recovery
    boss.recoilX *= Math.pow(0.002, dt);
    boss.recoilY *= Math.pow(0.002, dt);

    // Fluid glide with smooth velocity interpolation & soft turning near arena bounds
    const speedMag = boss.phase === 2 ? 138 : 96;
    const minX = boss.width / 2 + 34;
    const maxX = WORLD_W - boss.width / 2 - 34;
    if (boss.x <= minX + 12) {
      boss.targetVx = speedMag;
    } else if (boss.x >= maxX - 12) {
      boss.targetVx = -speedMag;
    }

    boss.vx += (boss.targetVx - boss.vx) * Math.min(1, dt * 3.8);
    boss.x = Math.max(minX, Math.min(maxX, boss.x + boss.vx * dt));

    // Figure-8 curved vertical levitation + recoil + attack windup rise
    const hoverY = Math.sin(boss.pulse * 2.1) * 13 + Math.cos(boss.pulse * 1.15) * 5;
    const chargeLift = -boss.chargeProgress * 9;
    boss.y = boss.baseY + hoverY + chargeLift + boss.recoilY;

    // Organic banking tilt as Zeus glides left/right
    const desiredTilt = boss.vx * 0.00085;
    boss.tilt += (desiredTilt - boss.tilt) * Math.min(1, dt * 6);

    // Emit subtle flowing storm plasma wisps behind Zeus as he moves (strictly capped for 60 FPS!)
    if (this.particles.length < 100 && Math.random() < (boss.phase === 2 ? 0.35 : 0.2)) {
      this.particles.push({
        x: boss.x + (Math.random() - 0.5) * 76,
        y: boss.y + 18 + (Math.random() - 0.5) * 32,
        vx: -boss.vx * 0.25 + (Math.random() - 0.5) * 20,
        vy: -15 - Math.random() * 25,
        size: 2.2 + Math.random() * 2.8,
        color: Math.random() > 0.3 ? '#6be8ff' : '#d6b46c',
        alpha: 0.65,
        life: 0.45 + Math.random() * 0.3,
        maxLife: 0.75,
        gravity: -15,
        shape: 'circle',
        rotation: 0,
        vr: 0,
      });
    }

    const orbitSpeed = boss.phase === 2 ? 2.4 : 1.5;
    for (const sh of boss.shields) {
      sh.angle += orbitSpeed * dt;
    }

    if (this.balls.every((b) => b.stuckToPaddle)) {
      boss.chargeProgress = 0;
      return;
    }

    boss.attackTimer -= dt;
    // Smooth 0.55s visual attack charge-up before firing lightning
    const chargeWindow = 0.55;
    if (boss.attackTimer <= chargeWindow && boss.attackTimer > 0) {
      boss.chargeProgress = 1 - boss.attackTimer / chargeWindow;
      if (!this.zeusTelegraphPlayed) {
        this.zeusTelegraphPlayed = true;
        SoundDirector.onZeusTelegraph();
      }
    } else if (boss.attackTimer > chargeWindow) {
      boss.chargeProgress = Math.max(0, boss.chargeProgress - dt * 4);
    }

    if (boss.attackTimer <= 0) {
      boss.attackTimer = boss.phase === 2 ? 1.7 : 2.25;
      boss.chargeProgress = 0;
      boss.recoilY = -12; // Crisp release recoil
      this.zeusTelegraphPlayed = false;
      this.fireZeusBossAttack(boss);
    }
  }

  private damageMesopotamiaSubBoss(
    boss: Boss,
    meso: MesopotamiaSubBossState,
    amount: number,
    hitX: number,
    hitY: number
  ): void {
    if (meso.fsmState === 'defeated') return;

    const prevIndex = meso.activeSegmentIndex;
    let remainingDmg = amount;
    while (remainingDmg > 0 && meso.activeSegmentIndex < meso.segments.length) {
      const seg = meso.segments[meso.activeSegmentIndex];
      const applied = Math.min(seg.hp, remainingDmg);
      seg.hp -= applied;
      remainingDmg -= applied;
      if (seg.hp <= 0 && meso.activeSegmentIndex < meso.segments.length - 1) {
        meso.activeSegmentIndex += 1;
      } else {
        break;
      }
    }

    const totals = getMesopotamiaSubBossTotalHp(meso);
    boss.hp = totals.hp;
    boss.maxHp = totals.maxHp;
    boss.hitFlash = 1;
    boss.recoilY = Math.max(-8, boss.recoilY - 5);
    boss.recoilX += (boss.x >= hitX ? 1 : -1) * 4;
    this.bossDamageSinceDrop += amount;
    this.onBossHpChanged(boss);

    const activeSeg = meso.segments[meso.activeSegmentIndex];
    SoundDirector.onBossHit('sub_boss', boss.hp / Math.max(1, boss.maxHp));
    triggerHaptic('medium');
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 4.2);
    this.spawnSparks(hitX, hitY, activeSeg?.color ?? boss.accentColor, 12);

    if (Math.random() < 0.45) {
      this.spawnSingleLoot('drachma', 1, hitX, hitY, '#f5c749');
    }

    if (
      this.bossDamageSinceDrop >= 5 &&
      this.dropsSpawnedInLevel < this.level.maxDrops &&
      boss.hp > 0
    ) {
      this.bossDamageSinceDrop = 0;
      this.dropsSpawnedInLevel++;
      const pool: PowerUpType[] = ['multiball', 'expand', 'shield', 'laser'];
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      this.spawnPowerUp(boss.x, Math.min(meso.zones.bossBottom, boss.y + 42), chosen);
    }

    if (boss.hp > 0 && meso.activeSegmentIndex > prevIndex && activeSeg) {
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 6.0);
      this.spawnFloatingText(
        boss.x,
        Math.min(meso.zones.bossBottom - 8, boss.y + 38),
        activeSeg.label.toUpperCase(),
        activeSeg.color,
        1.1
      );
      soundEngine.playPowerUp(false);
    }

    if (boss.hp <= 0) {
      releaseAllUrukChainCaptures(this.balls, meso.urukChains);
      this.arenaBounds.beginRetract();
      meso.fsmState = 'defeated';
      meso.desertGale = null;
      meso.ishtarStar = null;
      meso.urukChains = null;
      meso.chaosWalls = null;
      meso.orbitalWindow = null;
      meso.stagedRefraction = null;
      meso.magneticRail = null;
      meso.visibilityEclipse = null;

      const bx = boss.x;
      const by = boss.y;
      const aethelCfg = meso.aethelKind
        ? AETHEL_BOSSES_CONFIG.subBosses[meso.aethelKind]
        : null;
      const mesoCfg = MESOPOTAMIA_BOSSES_CONFIG.subBosses[meso.kind];
      const drachmasBonus = aethelCfg
        ? aethelCfg.rewards.drachmasBonus
        : mesoCfg.rewards.drachmasBonus;
      const secondaryColor = aethelCfg ? aethelCfg.secondaryAccent : mesoCfg.secondaryColor;
      this.runLoot += drachmasBonus;
      this.score = this.runLoot;
      this.boss = null;
      this.bossProjectiles = [];
      for (const b of this.bricks) {
        if (b.kind !== 'obsidian') {
          const bxBrick = b.x + b.width / 2;
          const byBrick = b.y + b.height / 2;
          this.spawnBrickShards(bxBrick, byBrick, b.color, b.accent);
          this.spawnBrickLoot(b, bxBrick, byBrick);
        }
      }
      this.bricks = [];

      this.shakeMagnitude = 14;
      this.skyFlash = 0.85;
      triggerHaptic('heavy');
      const defeatWord =
        meso.aethelKind === 'nyra' || meso.kind === 'ishtar' || meso.kind === 'tiamat'
          ? 'DERROTADA!'
          : 'DERROTADO!';
      this.spawnFloatingText(bx, by, `${boss.name} ${defeatWord}`, boss.accentColor, 1.28);

      const burstColors = [boss.accentColor, secondaryColor, '#FFFFFF'];
      for (let i = 0; i < 42; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 75 + Math.random() * 240;
        this.particles.push({
          x: bx,
          y: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 3 + Math.random() * 4,
          color: burstColors[i % burstColors.length],
          alpha: 1,
          life: 0.7 + Math.random() * 0.45,
          maxLife: 1.15,
          gravity: 110,
          shape: 'shard',
          rotation: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 9,
        });
      }

      this.beginStageEnding('sub_boss', {
        x: bx,
        y: by,
        name: boss.name,
        accentColor: boss.accentColor,
        bossKind: meso.aethelKind ?? meso.kind,
      });
    }

    this.pushHudSnapshot();
  }

  private updateMesopotamiaSubBoss(boss: Boss, meso: MesopotamiaSubBossState, dt: number): void {
    boss.pulse += dt;
    if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt * 5);
    boss.recoilX *= Math.pow(0.002, dt);
    boss.recoilY *= Math.pow(0.002, dt);

    const minY = meso.zones.bossTop + 82;
    const maxY = meso.zones.bossBottom - 82;
    // Organic ~2.5s sinusoidal floating bobbing (amplitude 6px) for Aethel entities!
    const hoverY = meso.aethelKind
      ? Math.sin(boss.pulse * 2.51) * 6.0
      : Math.sin(boss.pulse * 1.9) * 5.0;
    boss.y = Math.max(minY, Math.min(maxY, meso.anchorY + hoverY + boss.recoilY));

    // Entity-specific ambient orbital particle emitters attached to Kaelor & Nyra's dissolved base!
    if (meso.aethelKind === 'kaelor' && Math.random() < 0.34) {
      this.particles.push({
        x: boss.x + (Math.random() - 0.5) * 76,
        y: boss.y + 38 + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 32,
        vy: 14 + Math.random() * 24,
        size: 1.8 + Math.random() * 2.2,
        color: Math.random() > 0.42 ? '#A78BFA' : '#7DE8FF',
        alpha: 0.78,
        life: 0.42 + Math.random() * 0.25,
        maxLife: 0.67,
        gravity: 10,
        shape: 'spark',
        rotation: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 5,
      });
    } else if (meso.aethelKind === 'nyra' && Math.random() < 0.36) {
      this.particles.push({
        x: boss.x + (Math.random() - 0.5) * 72,
        y: boss.y + 42 + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 20,
        vy: 8 + Math.random() * 18,
        size: 2.0 + Math.random() * 2.6,
        color: Math.random() > 0.48 ? '#7DE8FF' : '#C4B5FD',
        alpha: 0.68,
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.9,
        gravity: -4,
        shape: 'circle',
        rotation: 0,
        vr: 0,
      });
    }

    const minX = boss.width / 2 + 32;
    const maxX = WORLD_W - boss.width / 2 - 32;

    if (meso.fsmState === 'defeated') return;

    if (meso.desertGale) stepPazuzuSandstormTimers(meso.desertGale, dt);
    if (meso.ishtarStar) stepIshtarStarTimers(meso.ishtarStar, dt);
    if (meso.urukChains) stepUrukChainsTimers(meso.urukChains, dt);
    if (meso.orbitalWindow) stepVaelenOrbitalWindow(meso.orbitalWindow, dt);
    if (meso.stagedRefraction) {
      const bossTarget = this.getActiveSorynBossTarget();
      const refractedHits = stepSorynStagedRefraction(
        meso.stagedRefraction,
        dt,
        this.bricks,
        bossTarget
      );
      this.applySorynHardeningHits(refractedHits);
    }
    if (meso.magneticRail) stepKaelorMagneticRail(meso.magneticRail, dt);
    if (meso.visibilityEclipse) {
      meso.visibilityEclipse.targetIntensity = meso.fsmState === 'active' ? 1 : 0;
      stepNyraVisibilityEclipse(meso.visibilityEclipse, dt, this.balls);
    }
    if (!meso.aethelKind && meso.kind === 'tiamat') {
      // Always material: begin smooth solid retraction during the final ~0.85s (remains solid until 0px!)
      if (meso.fsmState === 'active' && meso.stateTimer < 0.85) {
        this.arenaBounds.beginRetract();
      }
    }

    if (this.balls.every((b) => b.stuckToPaddle)) {
      boss.x += (meso.anchorX - boss.x) * Math.min(1, dt * 4);
      boss.chargeProgress = 0;
      return;
    }

    const driftX = meso.anchorX + Math.sin(boss.pulse * 1.05) * 40;
    const clampedDrift = Math.max(minX, Math.min(maxX, driftX));
    const prevX = boss.x;
    boss.x += (clampedDrift - boss.x) * Math.min(1, dt * 3.2);
    boss.vx = (boss.x - prevX) / Math.max(0.001, dt);
    boss.tilt += (boss.vx * 0.00048 - boss.tilt) * Math.min(1, dt * 6);

    const hpRatio = boss.maxHp > 0 ? boss.hp / boss.maxHp : 1;
    const cadence = meso.aethelKind
      ? computeAethelPowerCadence(hpRatio, 'sub_boss')
      : computePowerCadence(hpRatio, 'sub_boss');
    const subCfg = MESOPOTAMIA_BOSSES_CONFIG.subBosses[meso.kind];
    const telegraphSec = meso.aethelKind
      ? meso.aethelKind === 'vaelen'
        ? AETHEL_BOSSES_CONFIG.subBosses.vaelen.orbitalWindow.telegraphDurationSec
        : meso.aethelKind === 'soryn'
          ? AETHEL_BOSSES_CONFIG.subBosses.soryn.stagedRefraction.telegraphDurationSec
          : meso.aethelKind === 'kaelor'
            ? AETHEL_BOSSES_CONFIG.subBosses.kaelor.magneticRail.telegraphDurationSec
            : AETHEL_BOSSES_CONFIG.subBosses.nyra.visibilityEclipse.telegraphDurationSec
      : meso.kind === 'pazuzu'
        ? MESOPOTAMIA_BOSSES_CONFIG.subBosses.pazuzu.desertGale.telegraphDurationSec
        : meso.kind === 'ishtar'
          ? MESOPOTAMIA_BOSSES_CONFIG.subBosses.ishtar.starGravity.telegraphDurationSec
          : meso.kind === 'gilgamesh'
            ? MESOPOTAMIA_BOSSES_CONFIG.subBosses.gilgamesh.urukChains.telegraphDurationSec
            : MESOPOTAMIA_BOSSES_CONFIG.subBosses.tiamat.chaosWalls.telegraphDurationSec;
    const activeSec = meso.aethelKind
      ? meso.aethelKind === 'vaelen'
        ? AETHEL_BOSSES_CONFIG.subBosses.vaelen.orbitalWindow.activeDurationSec
        : meso.aethelKind === 'soryn'
          ? AETHEL_BOSSES_CONFIG.subBosses.soryn.stagedRefraction.activeDurationSec
          : meso.aethelKind === 'kaelor'
            ? AETHEL_BOSSES_CONFIG.subBosses.kaelor.magneticRail.activeDurationSec
            : AETHEL_BOSSES_CONFIG.subBosses.nyra.visibilityEclipse.activeDurationSec
      : meso.kind === 'pazuzu'
        ? MESOPOTAMIA_BOSSES_CONFIG.subBosses.pazuzu.desertGale.activeDurationSec
        : meso.kind === 'ishtar'
          ? MESOPOTAMIA_BOSSES_CONFIG.subBosses.ishtar.starGravity.activeDurationSec
          : meso.kind === 'gilgamesh'
            ? MESOPOTAMIA_BOSSES_CONFIG.subBosses.gilgamesh.urukChains.activeDurationSec
            : MESOPOTAMIA_BOSSES_CONFIG.subBosses.tiamat.chaosWalls.activeDurationSec;

    if (meso.fsmState === 'idle') {
      boss.chargeProgress = Math.max(0, boss.chargeProgress - dt * 4);
      meso.stateTimer -= dt;
      if (meso.stateTimer <= 0) {
        if (Math.random() > cadence.triggerChance) {
          meso.stateTimer = cadence.recheckOnSkipSec;
          return;
        }
        meso.cycleIndex += 1;
        const dir: -1 | 1 = meso.cycleIndex % 2 === 0 ? -1 : 1;
        if (meso.aethelKind) {
          meso.desertGale = null;
          meso.ishtarStar = null;
          meso.urukChains = null;
          meso.chaosWalls = null;
          meso.orbitalWindow =
            meso.aethelKind === 'vaelen' ? createVaelenOrbitalWindowRuntime(WORLD_H) : null;
          meso.stagedRefraction =
            meso.aethelKind === 'soryn'
              ? createSorynStagedRefractionRuntime(WORLD_W, WORLD_H)
              : null;
          meso.magneticRail =
            meso.aethelKind === 'kaelor'
              ? createKaelorMagneticRailRuntime(WORLD_W, WORLD_H, meso.cycleIndex)
              : null;
          meso.visibilityEclipse =
            meso.aethelKind === 'nyra'
              ? createNyraVisibilityEclipseRuntime(WORLD_W, WORLD_H, meso.cycleIndex)
              : null;
          meso.fsmState = 'telegraph';
          meso.stateDuration = telegraphSec;
          meso.stateTimer = telegraphSec;
          SoundDirector.onAethelSubBossPower();
          return;
        }
        meso.desertGale = meso.kind === 'pazuzu' ? createDesertGaleRuntime(WORLD_H, dir) : null;
        meso.ishtarStar =
          meso.kind === 'ishtar'
            ? createIshtarStarRuntime(WORLD_W, WORLD_H, meso.cycleIndex, dir)
            : null;
        meso.urukChains =
          meso.kind === 'gilgamesh'
            ? createUrukChainsRuntime(WORLD_W, WORLD_H, meso.cycleIndex)
            : null;
        meso.chaosWalls = null;
        if (meso.kind === 'tiamat') {
          // Material & solid from Frame 1 — ZERO ghost/telegraph pop-in phase!
          this.arenaBounds.activateNarrowing();
          meso.fsmState = 'active';
          meso.stateDuration = activeSec;
          meso.stateTimer = activeSec;
        } else {
          meso.fsmState = 'telegraph';
          meso.stateDuration = telegraphSec;
          meso.stateTimer = telegraphSec;
        }
        SoundDirector.onPowerTriggered(subCfg.rewards.unlockPoolPowerId, 'sub_boss');
      }
      return;
    }

    if (meso.fsmState === 'telegraph') {
      meso.stateTimer -= dt;
      boss.chargeProgress = Math.max(
        0,
        Math.min(1, 1 - meso.stateTimer / Math.max(0.01, meso.stateDuration))
      );
      if (meso.stateTimer <= 0) {
        meso.fsmState = 'active';
        meso.stateDuration = activeSec;
        meso.stateTimer = activeSec;
        boss.chargeProgress = 0;
        if (!meso.aethelKind && meso.kind === 'tiamat') {
          this.arenaBounds.activateNarrowing();
        }
      }
      return;
    }

    if (meso.fsmState === 'active') {
      meso.stateTimer -= dt;
      boss.chargeProgress = 0.14 + 0.06 * Math.sin(boss.pulse * 4.5);
      if (meso.stateTimer <= 0) {
        releaseAllUrukChainCaptures(this.balls, meso.urukChains);
        if (!meso.aethelKind && meso.kind === 'tiamat') {
          this.arenaBounds.beginRetract();
        }
        meso.desertGale = null;
        meso.ishtarStar = null;
        meso.urukChains = null;
        meso.chaosWalls = null;
        meso.orbitalWindow = null;
        meso.stagedRefraction = null;
        meso.magneticRail = null;
        meso.visibilityEclipse = null;
        meso.fsmState = 'idle';
        meso.stateDuration = cadence.cooldownSec;
        meso.stateTimer = cadence.cooldownSec;
      }
    }
  }

  private getActiveSorynBossTarget(): SorynBossTarget | null {
    const b = this.boss;
    if (!b || b.hp <= 0 || this.isStageEnding) return null;
    if (b.mesopotamiaState?.fsmState === 'defeated') return null;
    return { x: b.x, y: b.y, hp: b.hp, maxHp: b.maxHp };
  }

  private fortifyBossByOneHp(boss: Boss, hitX: number, hitY: number, bonusHp = 1): void {
    if (this.isStageEnding || boss.hp <= 0) return;
    const cfg = AETHEL_BOSSES_CONFIG.subBosses.soryn.stagedRefraction;
    const baseCfgHp = this.level.boss?.hp ?? boss.maxHp;
    const hardCap = baseCfgHp + cfg.maxBossBonusHp;
    const add = Math.max(1, Math.round(bonusHp));

    let added = 0;
    if (boss.mesopotamiaState && boss.mesopotamiaState.segments.length > 0) {
      const ms = boss.mesopotamiaState;
      // Prefer regenerating a damaged segment; if all are full, expand active segment up to hardCap
      let seg =
        ms.segments.find((s) => s.hp > 0 && s.hp < s.maxHp) ??
        ms.segments[ms.activeSegmentIndex] ??
        ms.segments[0];
      const curTotal = ms.segments.reduce((acc, s) => acc + s.hp, 0);
      if (seg && curTotal < hardCap) {
        const allow = Math.min(add, hardCap - curTotal);
        seg.hp += allow;
        if (seg.hp > seg.maxHp) seg.maxHp = seg.hp;
        const totals = getMesopotamiaSubBossTotalHp(ms);
        boss.hp = totals.hp;
        boss.maxHp = totals.maxHp;
        added = allow;
      }
    } else if (boss.hp < hardCap) {
      const allow = Math.min(add, hardCap - boss.hp);
      boss.hp += allow;
      if (boss.hp > boss.maxHp) boss.maxHp = boss.hp;
      added = allow;
    }

    if (added > 0) {
      boss.hitFlash = 0.85;
      SoundDirector.onIrisRefract();
      this.spawnSparks(hitX, hitY, '#F5B942', 12);
      this.spawnSparks(hitX, hitY, '#7DE8FF', 10);
      this.spawnFloatingText(hitX, hitY - 12, `+${added} HP`, '#F5B942', 1.12);
      this.onBossHpChanged(boss);
      this.pushHudSnapshot();
    }
  }

  private applySorynHardeningHits(hits: SorynHardeningHit[]): void {
    for (const h of hits) {
      if (this.isStageEnding) break;
      if (h.targetKind === 'boss') {
        if (this.boss && this.boss.hp > 0) {
          this.fortifyBossByOneHp(this.boss, h.toX, h.toY, h.bonusHp);
        }
      } else if (this.bricks.includes(h.brick)) {
        if (applySorynBrickHardening(h.brick, h.bonusHits)) {
          SoundDirector.onIrisRefract();
          this.spawnSparks(h.toX, h.toY, '#7DE8FF', 11);
          this.spawnSparks(h.toX, h.toY, '#F5B942', 6);
          this.spawnFloatingText(h.toX, h.toY - 6, `+${h.bonusHits} HIT`, '#7DE8FF', 0.92);
        }
      }
    }
  }

  /**
   * Public/internal toggle for **Tábuas do Destino**:
   * Alternates `paddleControlInverted = !paddleControlInverted` with unmistakable
   * visual flash, cuneiform seal feedback, floating badge & `SoundDirector.onDestinyTabletToggle`.
   */
  public togglePaddleInversion(): boolean {
    this.paddleInversion = togglePaddleInversion(this.paddleInversion);
    const inv = this.paddleInversion.inverted;
    SoundDirector.onDestinyTabletToggle(inv);
    triggerHaptic('medium');
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 6.5);
    this.skyFlash = Math.max(this.skyFlash, 0.28);
    this.spawnSparks(this.paddle.x, this.paddle.y, inv ? '#00D4FF' : '#F5C542', 18);
    this.spawnSparks(this.paddle.x, this.paddle.y, '#FFFFFF', 8);
    this.spawnFloatingText(
      this.paddle.x,
      this.paddle.y - 22,
      inv ? '⇄ INVERTIDO!' : '✓ NORMAL!',
      inv ? '#00D4FF' : '#F5C542',
      1.18
    );
    this.pushHudSnapshot();
    return inv;
  }

  /**
   * Mesopotamia Arena Reorganization (`ArenaReorganizationDirector`):
   * - Regular Mesopotamia phases (`!this.boss`): randomized shuffle (`random_shuffle`)
   * - Marduk Final Boss (`this.boss.kind === 'marduk'`): tactical self-protection + upper-ball expulsion + instant Row-0 reclose
   * - STRICT RULE: Sub-Bosses NEVER execute the Final Boss's reorganization superpower!
   */
  private updateMesopotamiaPhaseReorganization(dt: number): void {
    const isMardukBoss = this.boss?.kind === 'marduk';
    if (
      !this.arenaReorgEnabled ||
      (this.boss && !isMardukBoss) ||
      this.stageClear.blocksPowerScheduler()
    ) {
      return;
    }
    if (this.balls.every((b) => b.stuckToPaddle)) return;
    if (this.bricks.length === 0) return;

    const progressOrHp =
      isMardukBoss && this.boss
        ? Math.max(0, Math.min(1, this.boss.hp / Math.max(1, this.boss.maxHp)))
        : this.destinyProximity.progress;

    // Respect Tiamat's narrowed lateral walls so shuffled bricks never clip inside active stone walls!
    const walls = this.arenaBounds.getWallsSnapshot();
    let safeCols: { minCol: number; maxCol: number } | undefined;
    if (walls && walls.activeSolid) {
      const sampleY = this.arenaReorg.spec.topOffset + 40;
      const leftWallX = this.arenaBounds.getLeftWallX(sampleY);
      const rightWallX = this.arenaBounds.getRightWallX(sampleY);
      if (leftWallX > 14 || rightWallX < WORLD_W - 14) {
        const colStep = this.arenaReorg.spec.brickWidth + this.arenaReorg.spec.gap;
        const minC = Math.max(
          0,
          Math.ceil((leftWallX + 4 - this.arenaReorg.spec.marginX) / Math.max(1, colStep))
        );
        const maxC = Math.min(
          11,
          Math.floor(
            (rightWallX - 4 - this.arenaReorg.spec.marginX - this.arenaReorg.spec.brickWidth) /
              Math.max(1, colStep)
          )
        );
        if (maxC - minC >= 5) {
          safeCols = { minCol: minC, maxCol: maxC };
        }
      }
    }

    const ev = this.arenaReorg.step(
      dt,
      this.bricks,
      this.balls,
      progressOrHp,
      isMardukBoss && this.boss ? this.boss.x : undefined,
      safeCols
    );
    if (ev === 'telegraph_started') {
      SoundDirector.onArenaReorganize('telegraph');
      this.skyFlash = Math.max(this.skyFlash, 0.16);
    } else if (ev === 'transition_started') {
      SoundDirector.onArenaReorganize('shift');
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 3.8);
    }
  }

  /**
   * Mesopotamian Final Boss Climax Controller:
   * - Strictly stays inside `bossZone (0%..24%)`, top HUD HP bar ONLY, zero sub-boss overlap
   * - NO Arena Reorganization (reorganization is exclusive to the pantheon's regular phases!)
   * - Exclusive Power: Single telegraphed **Tábuas do Destino** seal toggling paddle inversion (`NORMAL <-> INVERTIDO`)
   */
  private updateMardukFinalBoss(boss: Boss, dt: number): void {
    boss.pulse += dt;
    if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt * 5);
    boss.recoilX *= Math.pow(0.002, dt);
    boss.recoilY *= Math.pow(0.002, dt);

    const speedMag = boss.phase === 2 ? 96 : 72;
    const minX = boss.width / 2 + 34;
    const maxX = WORLD_W - boss.width / 2 - 34;
    if (boss.x <= minX + 12) {
      boss.targetVx = speedMag;
    } else if (boss.x >= maxX - 12) {
      boss.targetVx = -speedMag;
    }

    boss.vx += (boss.targetVx - boss.vx) * Math.min(1, dt * 3.4);
    boss.x = Math.max(minX, Math.min(maxX, boss.x + boss.vx * dt));

    const minY = this.arenaReorg.zones.bossTop + 76;
    const maxY = this.arenaReorg.zones.bossBottom - 76;
    const hoverY = Math.sin(boss.pulse * 1.85) * 6.5;
    boss.y = Math.max(minY, Math.min(maxY, boss.baseY + hoverY + boss.recoilY));
    boss.tilt += (boss.vx * 0.0006 - boss.tilt) * Math.min(1, dt * 6);

    // Subtle golden-lapis cuneiform stardust behind boss
    if (Math.random() < 0.28) {
      this.particles.push({
        x: boss.x + (Math.random() - 0.5) * 70,
        y: boss.y + 14 + (Math.random() - 0.5) * 24,
        vx: -boss.vx * 0.2 + (Math.random() - 0.5) * 16,
        vy: -14 - Math.random() * 18,
        size: 2 + Math.random() * 2.2,
        color: Math.random() > 0.45 ? '#F5C542' : '#00D4FF',
        alpha: 0.6,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        gravity: -10,
        shape: 'shard',
        rotation: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 3,
      });
    }

    if (this.balls.every((b) => b.stuckToPaddle)) {
      boss.chargeProgress = 0;
      return;
    }

    // Tábuas do Destino — Single predictable telegraphed toggle seal (no bullet hell, no brick reorg!)
    const tabletCfg = MESO_FINAL_BOSS_CONFIG.destinyTablet;
    boss.attackTimer -= dt;
    if (boss.attackTimer <= tabletCfg.telegraphDurationSec && boss.attackTimer > 0) {
      boss.chargeProgress = 1 - boss.attackTimer / Math.max(0.01, tabletCfg.telegraphDurationSec);
      if (!this.mardukTabletTelegraphPlayed) {
        this.mardukTabletTelegraphPlayed = true;
        SoundDirector.onZeusTelegraph();
      }
    } else if (boss.attackTimer > tabletCfg.telegraphDurationSec) {
      boss.chargeProgress = Math.max(0, boss.chargeProgress - dt * 4);
    }

    if (boss.attackTimer <= 0) {
      boss.attackTimer =
        boss.phase === 2 ? tabletCfg.cooldownPhase2Sec : tabletCfg.cooldownPhase1Sec;
      boss.chargeProgress = 0;
      boss.recoilY = -9;
      this.mardukTabletTelegraphPlayed = false;
      this.fireDestinyTabletSeal(boss);
    }
  }

  /**
   * **Archon Solis — Final Boss of Aethel (`aet_boss_final`)**:
   * - Strictly inside `bossZone (0%..24%)`, top HUD HP bar ONLY, HP >= 2× sub-boss max HP (40).
   * - Exclusive signature mechanic — ***Alinhamento de Eclipse***:
   *   1) Telegraphed (`0.9s`) brief brick alignment strictly inside `blocksZone (30%–64%)`
   *      with safe ball/projectile depenetration (`MardukConvergenceController`).
   *   2) Fires lateral-dodge *Pulsos de Corona* (`solar_ember` / `cuneiform_flame`) —
   *      **NEVER** uses Marduk's paddle control inversion (`destiny_tablet`)!
   * - Recurrence scales exclusively by `hpRatio` via `computeAethelPowerCadence`.
   */
  private updateArchonSolisBoss(boss: Boss, dt: number): void {
    boss.pulse += dt;
    if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt * 5);
    boss.recoilX *= Math.pow(0.002, dt);
    boss.recoilY *= Math.pow(0.002, dt);

    const speedMag = boss.phase === 2 ? 104 : 74;
    const minX = boss.width / 2 + 34;
    const maxX = WORLD_W - boss.width / 2 - 34;
    if (boss.x <= minX + 12) {
      boss.targetVx = speedMag;
    } else if (boss.x >= maxX - 12) {
      boss.targetVx = -speedMag;
    }

    boss.vx += (boss.targetVx - boss.vx) * Math.min(1, dt * 3.5);
    boss.x = Math.max(minX, Math.min(maxX, boss.x + boss.vx * dt));

    const zones = computeAethelLayoutZones(WORLD_H);
    const minY = zones.bossTop + 76;
    const maxY = zones.bossBottom - 76;
    // Smooth ~2.5s sinusoidal floating hover (amplitude 6.5px)
    const hoverY = Math.sin(boss.pulse * 2.51) * 6.5;
    boss.y = Math.max(minY, Math.min(maxY, boss.baseY + hoverY + boss.recoilY));
    boss.tilt += (boss.vx * 0.00055 - boss.tilt) * Math.min(1, dt * 6);

    // Eclipse ember & orbital shard emitter dissolving beneath Archon Solis's tapered base!
    if (Math.random() < 0.42) {
      const isEmber = Math.random() > 0.35;
      this.particles.push({
        x: boss.x + (Math.random() - 0.5) * 80,
        y: boss.y + 46 + (Math.random() - 0.5) * 20,
        vx: -boss.vx * 0.14 + (Math.random() - 0.5) * 24,
        vy: 10 + Math.random() * 22,
        size: 2.0 + Math.random() * 2.6,
        color: isEmber ? '#F5B942' : Math.random() > 0.5 ? '#7DE8FF' : '#312E81',
        alpha: 0.76,
        life: 0.48 + Math.random() * 0.32,
        maxLife: 0.8,
        gravity: 6,
        shape: isEmber ? 'shard' : 'circle',
        rotation: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 4.5,
      });
    }

    if (this.balls.every((b) => b.stuckToPaddle)) {
      boss.chargeProgress = 0;
      return;
    }

    const hpRatio = boss.maxHp > 0 ? boss.hp / boss.maxHp : 1;
    const cadence = computeAethelPowerCadence(hpRatio, 'archon_solis');
    const clockCfg = AETHEL_BOSSES_CONFIG.finalBoss.crownClock;

    // 1) Relógio de Coroa: telegraphed astrolabe rings alternating bricks between Solar & Umbra!
    //    (ZERO Mesopotamia brick reorganization and ZERO paddle control inversion!)
    const clock = boss.crownClockState ?? createInitialCrownClockRuntime();
    boss.crownClockState = clock;
    clock.pulse += dt;
    clock.clockAngle = (clock.clockAngle + dt * (clock.fsmState === 'telegraph' ? 3.4 : 0.7)) % (Math.PI * 2);
    if (clock.shiftFlash > 0) clock.shiftFlash = Math.max(0, clock.shiftFlash - dt * 2.5);

    clock.timer -= dt;
    if (clock.fsmState === 'idle') {
      boss.chargeProgress = Math.max(0, boss.chargeProgress - dt * 4);
      if (clock.timer <= 0) {
        clock.fsmState = 'telegraph';
        clock.duration = clockCfg.telegraphDurationSec;
        clock.timer = clockCfg.telegraphDurationSec;
        SoundDirector.onAethelEclipseAlignment();
        this.skyFlash = Math.max(this.skyFlash, 0.18);
      }
    } else if (clock.fsmState === 'telegraph') {
      boss.chargeProgress = 1 - Math.max(0, clock.timer) / Math.max(0.01, clock.duration);
      if (clock.timer <= 0) {
        const nextPhase = clock.phase === 'solar' ? 'umbra' : 'solar';
        assignCrownClockBrickPhases(clock, this.bricks, nextPhase);
        clock.fsmState = 'active';
        clock.duration = clockCfg.activeDurationSec;
        clock.timer = clockCfg.activeDurationSec;
        clock.shiftFlash = 1.0;
        boss.chargeProgress = 0;
        boss.recoilY = -10;
        SoundDirector.onAethelEclipseAlignment();
        this.shakeMagnitude = Math.max(this.shakeMagnitude, 5.5);
        this.skyFlash = Math.max(this.skyFlash, 0.28);
        this.spawnSparks(boss.x, boss.y + 28, nextPhase === 'solar' ? '#F5B942' : '#8B5CF6', 14);
        this.spawnSparks(boss.x, boss.y + 28, '#7DE8FF', 10);
        this.spawnFloatingText(
          boss.x,
          boss.y + 38,
          nextPhase === 'solar' ? 'FASE SOLAR!' : 'FASE UMBRA!',
          nextPhase === 'solar' ? '#F5B942' : '#A78BFA',
          1.15
        );
        this.fireArchonCoronaPulse(boss);
      }
    } else if (clock.fsmState === 'active' && clock.timer <= 0) {
      clock.fsmState = 'idle';
      clock.brickStates = {};
      clock.umbraShieldedHits = {};
      clock.duration = Math.max(clockCfg.cooldownEndSec, cadence.cooldownSec * 0.85);
      clock.timer = clock.duration;
    }

    // 2) Readable lateral-dodge Pulsos de Corona (ZERO paddle inversion!)
    boss.attackTimer -= dt;
    if (boss.attackTimer <= 0) {
      boss.attackTimer = boss.phase === 2 ? 2.15 : 2.85;
      boss.recoilY = -8;
      this.fireArchonCoronaPulse(boss);
    }
  }

  private fireArchonCoronaPulse(boss: Boss): void {
    const cfg = AETHEL_BOSSES_CONFIG.finalBoss.crownClock;
    const speed = boss.phase === 2 ? cfg.coronaPulseSpeed * 1.12 : cfg.coronaPulseSpeed;
    const count = boss.phase === 2 ? cfg.coronaPulseCountLowHp : cfg.coronaPulseCountBase;
    const spreads = count >= 3 ? [-0.3, 0, 0.3] : [-0.22, 0.22];

    SoundDirector.onAethelSubBossPower();
    for (const ang of spreads) {
      this.bossProjectiles.push({
        id: this.nextEntityId++,
        x: boss.x + Math.sin(ang) * 34,
        y: boss.y + 30,
        vx: Math.sin(ang) * speed,
        vy: Math.cos(ang) * speed,
        radius: cfg.coronaPulseRadius,
        kind: count >= 3 ? 'cuneiform_flame' : 'solar_ember',
        pulse: Math.random() * 6,
        trail: [],
      });
    }
  }

  private fireDestinyTabletSeal(boss: Boss): void {
    const tabletCfg = MESO_FINAL_BOSS_CONFIG.destinyTablet;
    const speed = boss.phase === 2 ? tabletCfg.speedPhase2 : tabletCfg.speedPhase1;
    const startX = boss.x;
    const startY = boss.y + 34;
    const dx = this.paddle.x - startX;
    const dy = Math.max(120, this.paddle.y - startY);
    const len = Math.hypot(dx, dy) || 1;
    // Gentle readable trajectory (clamped horizontal drift so it stays predictable on mobile!)
    const vx = Math.max(-speed * 0.38, Math.min(speed * 0.38, (dx / len) * speed * 0.52));
    const vy = Math.sqrt(Math.max(120 * 120, speed * speed - vx * vx));

    this.bossProjectiles.push({
      id: this.nextEntityId++,
      x: startX,
      y: startY,
      vx,
      vy,
      radius: tabletCfg.radius,
      kind: 'destiny_tablet',
      pulse: 0,
      trail: [],
    });
    SoundDirector.onArenaReorganize('telegraph');
    this.skyFlash = Math.max(this.skyFlash, 0.22);
    this.spawnSparks(startX, startY, '#F5C542', 10);
    this.spawnSparks(startX, startY, '#00D4FF', 8);
  }

  private fireZeusBossAttack(boss: Boss): void {
    this.bossAttackCounter++;
    SoundDirector.onZeusAttack();
    this.skyFlash = Math.max(this.skyFlash, 0.35);

    const isMarduk = boss.kind === 'marduk';
    const singleKind: BossProjectile['kind'] = isMarduk ? 'solar_ember' : 'lightning_javelin';
    const twinKind: BossProjectile['kind'] = isMarduk ? 'cuneiform_flame' : 'forked_bolt';

    if (boss.phase === 1) {
      if (this.bossAttackCounter % 2 === 1) {
        const handX = boss.x + (this.bossAttackCounter % 4 === 1 ? -46 : 46);
        const handY = boss.y + 18;
        const dx = this.paddle.x - handX;
        const dy = this.paddle.y - handY;
        const len = Math.hypot(dx, dy) || 1;
        const speed = 285;
        this.bossProjectiles.push({
          id: this.nextEntityId++,
          x: handX,
          y: handY,
          vx: (dx / len) * speed * 0.56,
          vy: (dy / len) * speed,
          radius: 9,
          kind: singleKind,
          pulse: Math.random() * 6,
          trail: [],
        });
      } else {
        for (const offset of [-50, 50]) {
          this.bossProjectiles.push({
            id: this.nextEntityId++,
            x: boss.x + offset,
            y: boss.y + 24,
            vx: offset * 0.35,
            vy: 270,
            radius: 10,
            kind: twinKind,
            pulse: Math.random() * 6,
            trail: [],
          });
        }
      }
    } else if (this.bossAttackCounter % 2 === 0) {
      for (const offset of [-52, 52]) {
        this.bossProjectiles.push({
          id: this.nextEntityId++,
          x: boss.x + offset,
          y: boss.y + 24,
          vx: 0,
          vy: 330,
          radius: 10,
          kind: twinKind,
          pulse: Math.random() * 6,
          trail: [],
        });
      }
    } else {
      const speed = 295;
      for (const spread of [-0.34, 0, 0.34]) {
        this.bossProjectiles.push({
          id: this.nextEntityId++,
          x: boss.x,
          y: boss.y + 26,
          vx: Math.sin(spread) * speed,
          vy: Math.cos(spread) * speed,
          radius: 9,
          kind: singleKind,
          pulse: Math.random() * 6,
          trail: [],
        });
      }
    }
  }

  private updateBossProjectiles(dt: number): void {
    for (let i = this.bossProjectiles.length - 1; i >= 0; i--) {
      const proj = this.bossProjectiles[i];
      proj.trail.push({ x: proj.x, y: proj.y });
      if (proj.trail.length > 7) proj.trail.shift();

      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (proj.y - proj.radius > WORLD_H + 30 || proj.x < -30 || proj.x > WORLD_W + 30) {
        this.bossProjectiles.splice(i, 1);
        continue;
      }

      const left = this.paddle.x - this.paddle.width / 2;
      const right = this.paddle.x + this.paddle.width / 2;
      const top = this.paddle.y;
      const bottom = this.paddle.y + this.paddle.height;

      const cx = Math.max(left, Math.min(proj.x, right));
      const cy = Math.max(top, Math.min(proj.y, bottom));
      const dx = proj.x - cx;
      const dy = proj.y - cy;

      if (dx * dx + dy * dy <= proj.radius * proj.radius) {
        this.bossProjectiles.splice(i, 1);
        if (this.hasEffect('shield')) {
          this.spawnSparks(proj.x, top, '#7aa8ff', 12);
          this.spawnFloatingText(this.paddle.x, top - 16, 'BLOQUEADO!', '#8cd3ff', 1);
          soundEngine.playShieldBounce();
          triggerHaptic('light');
        } else if (proj.kind === 'destiny_tablet') {
          // Tábuas do Destino: pure alternating toggle (`NORMAL <-> INVERTIDO`)!
          this.togglePaddleInversion();
          this.paddle.invulnTimer = Math.max(this.paddle.invulnTimer, 0.35);
        } else if (this.paddle.invulnTimer <= 0) {
          const ward = getStormWardParams(this.powerLevels.storm_ward ?? 0);
          if (proj.kind === 'solar_ember' || proj.kind === 'cuneiform_flame') {
            // Marduk's Babylonian Fire applies brief Thermal Shrink (distinct from Zeus's stun!)
            const shrinkDur = (proj.kind === 'cuneiform_flame' ? 2.4 : 1.9) * ward.stunScale;
            const existing = this.activeEffects.find((e) => e.type === 'shrink');
            if (existing) {
              existing.remaining = Math.max(existing.remaining, shrinkDur);
              existing.duration = Math.max(existing.duration, shrinkDur);
            } else {
              this.activeEffects.push({
                type: 'shrink',
                remaining: shrinkDur,
                duration: shrinkDur,
              });
            }
            this.paddle.invulnTimer = 1.0;
            this.shakeMagnitude = 9;
            this.skyFlash = Math.max(this.skyFlash, 0.45);
            this.spawnSparks(proj.x, top, '#F59E0B', 16);
            this.spawnFloatingText(this.paddle.x, top - 18, '🔥 CHAMA REAL!', '#F59E0B', 1.1);
            soundEngine.playExplosion();
            triggerHaptic('medium');
          } else {
            this.paddle.stunTimer = (proj.kind === 'forked_bolt' ? 0.5 : 0.38) * ward.stunScale;
            this.paddle.invulnTimer = this.paddle.stunTimer + 0.6;
            this.shakeMagnitude = 11;
            this.skyFlash = Math.max(this.skyFlash, 0.5);
            this.spawnSparks(proj.x, top, '#7ef3ff', 18);
            this.spawnFloatingText(this.paddle.x, top - 18, '⚡ CHOQUE!', '#7ef3ff', 1.1);
            soundEngine.playElectricStun();
            triggerHaptic('heavy');
          }
        }
      }
    }
  }

  private spawnBrickLoot(brick: Brick, cx: number, cy: number): void {
    const variant = resolveBrickVariant(brick.kind, brick.color, brick.maxHp);
    const crystals = getMidasCrystalsParams(this.powerLevels.midas_crystals ?? 0);

    // Exclusive scalable Abyss relics (Amber +6, Ingot +18, Chalice +45 & -25% CD, Crown +120 & Golden Fever 8s!)
    // Abyss keeps its base +1/+10 fallback since all Abyss drops are scaled by computeAbyssGoldMultiplier().
    if (this.abyssActive) {
      if (this.abyssGoldenFeverSec > 0) {
        this.spawnSingleLoot('drachma', 3, cx, cy, '#FFD954');
      }
      const abyssTreasure = rollAbyssExclusiveDrop();
      if (abyssTreasure) {
        this.spawnSingleLoot(
          abyssTreasure.kind,
          abyssTreasure.baseGold,
          cx,
          cy,
          abyssTreasure.color
        );
        return;
      }

      if (variant === 'relic_gold') {
        this.spawnSingleLoot('ether', 10, cx, cy, '#67d8ff');
        this.spawnSingleLoot('drachma', 1, cx, cy, '#f5c749');
        return;
      }
      if (variant === 'granite_heavy') {
        if (Math.random() < 0.32 + crystals.crystalBonus) {
          this.spawnSingleLoot('ether', 10, cx, cy, '#67d8ff');
        } else {
          this.spawnSingleLoot('drachma', 1, cx, cy, '#f5c749');
        }
        return;
      }
      if (variant === 'bronze_carved') {
        if (Math.random() < 0.14 + crystals.crystalBonus) {
          this.spawnSingleLoot('ether', 10, cx, cy, '#67d8ff');
        } else if (Math.random() < 0.7) {
          this.spawnSingleLoot('drachma', 1, cx, cy, '#f5c749');
        }
        return;
      }
      if (variant === 'explosive_amber') {
        this.spawnSingleLoot('ether', 10, cx, cy, '#7ef3ff');
        return;
      }

      const roll = Math.random();
      if (roll < 0.06 + crystals.crystalBonus) {
        this.spawnSingleLoot('ether', 10, cx, cy, '#67d8ff');
      } else if (roll < 0.54 + crystals.crystalBonus * 0.5) {
        this.spawnSingleLoot('drachma', 1, cx, cy, '#f5c749');
      }
      return;
    }

    // Campaign stages: richer gold flow scaling smoothly across pantheons
    // Grécia (1.0x: ~190–300/fase) -> Mesopotâmia (1.35x: ~260–410/fase) -> Aethel (1.70x: ~340–530/fase)
    const pantheonGoldScale =
      this.world.id === 'aethel' ? 1.7 : this.world.id === 'mesopotamia' ? 1.35 : 1.0;
    const scaleGold = (base: number): number => Math.max(1, Math.round(base * pantheonGoldScale));

    // Relics & heavy granite drop gleaming Cristais de Éter
    if (variant === 'relic_gold') {
      this.spawnSingleLoot('ether', scaleGold(24), cx, cy, '#67d8ff');
      this.spawnSingleLoot('drachma', scaleGold(8), cx, cy, '#f5c749');
      return;
    }
    if (variant === 'granite_heavy') {
      if (Math.random() < 0.42 + crystals.crystalBonus) {
        this.spawnSingleLoot('ether', scaleGold(15), cx, cy, '#67d8ff');
      } else {
        this.spawnSingleLoot('drachma', scaleGold(5), cx, cy, '#f5c749');
      }
      return;
    }
    if (variant === 'bronze_carved') {
      if (Math.random() < 0.22 + crystals.crystalBonus) {
        this.spawnSingleLoot('ether', scaleGold(15), cx, cy, '#67d8ff');
      } else if (Math.random() < 0.72) {
        this.spawnSingleLoot('drachma', scaleGold(4), cx, cy, '#f5c749');
      }
      return;
    }
    if (variant === 'explosive_amber') {
      this.spawnSingleLoot('ether', scaleGold(18), cx, cy, '#7ef3ff');
      return;
    }

    // Standard carved stone blocks: richer Dracma (+3 base) & Cristal de Éter (+15 base)
    const roll = Math.random();
    if (roll < 0.1 + crystals.crystalBonus) {
      this.spawnSingleLoot('ether', scaleGold(15), cx, cy, '#67d8ff');
    } else if (roll < 0.68 + crystals.crystalBonus * 0.5) {
      this.spawnSingleLoot('drachma', scaleGold(3), cx, cy, '#f5c749');
    }
  }

  private spawnSingleLoot(
    kind: LootKind,
    amount: number,
    x: number,
    y: number,
    color: string
  ): void {
    const abyssDef = getAbyssDropDef(kind);

    // Every individual Drachma coin is ALWAYS +1!
    // Higher values burst into multiple +1 coins in a crisp fan (e.g. 5 -> 5 coins of +1).
    if (kind === 'drachma') {
      const abyssMult = this.abyssActive
        ? computeAbyssGoldMultiplier(
            this.abyssElapsedDescentSec,
            this.abyssBossesDefeated,
            this.abyssGoldenFeverSec > 0
          )
        : 1;
      const totalCoins = Math.max(1, Math.round(amount * abyssMult));
      const maxSlots = Math.max(0, 110 - this.lootDrops.length);
      const count = Math.min(totalCoins, maxSlots);
      for (let i = 0; i < count; i++) {
        const spread = count > 1 ? (i / (count - 1) - 0.5) * 2 : 0;
        this.lootDrops.push({
          id: this.nextEntityId++,
          kind: 'drachma',
          amount: 1,
          x: x + spread * Math.min(18, 4 * count) + (Math.random() - 0.5) * 6,
          y: y + (Math.random() - 0.5) * 8,
          vx: spread * (44 + Math.random() * 26) + (Math.random() - 0.5) * 24,
          vy: -58 - Math.random() * 52,
          color,
          spin: Math.random() * Math.PI * 2,
          radius: 7.5,
        });
      }
      return;
    }

    if (!abyssDef && this.lootDrops.length >= 110) return;
    this.lootDrops.push({
      id: this.nextEntityId++,
      kind,
      amount,
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 6,
      vx: (Math.random() - 0.5) * (abyssDef ? 64 : 85),
      vy: abyssDef ? -55 - Math.random() * 40 : -65 - Math.random() * 55,
      color,
      spin: Math.random() * Math.PI * 2,
      radius: abyssDef ? abyssDef.radius : 8,
    });
  }

  private updateLootDrops(dt: number): void {
    const padCenterX = this.paddle.x;
    const padCenterY = this.paddle.y + this.paddle.height / 2;
    const left = this.paddle.x - this.paddle.width / 2 - 6;
    const right = this.paddle.x + this.paddle.width / 2 + 6;
    const top = this.paddle.y - 6;
    const bottom = this.paddle.y + this.paddle.height + 6;
    const isStageEnding = this.stageClear.isActive();

    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const drop = this.lootDrops[i];
      const abyssDef = getAbyssDropDef(drop.kind);
      drop.spin += dt * (isStageEnding ? 4.4 : abyssDef ? 5.2 : 7);
      // Stage-ending final drops drift down much more slowly so the player can comfortably collect them!
      const maxFall = isStageEnding ? 112 : abyssDef ? 205 : 280;
      const gravity = isStageEnding ? 88 : abyssDef ? 175 : 250;
      drop.vy = Math.min(maxFall, drop.vy + gravity * dt);

      // Gentle magnetic pull toward the Aegis paddle when nearby (wider during stage ending!)
      const magnet = getMidasMagnetParams(this.powerLevels.midas_magnet ?? 0);
      const magnetRadius = (isStageEnding ? 148 : abyssDef ? 132 : 110) + magnet.magnetBonus;
      const dx = padCenterX - drop.x;
      const dy = padCenterY - drop.y;
      const dist = Math.hypot(dx, dy);
      if (dist < magnetRadius && dist > 1) {
        const pull = (1 - dist / magnetRadius) * (isStageEnding ? 540 : 480);
        drop.vx += (dx / dist) * pull * dt * 4;
        drop.vy += (dy / dist) * pull * dt * (isStageEnding ? 2.8 : 2.5);
      } else {
        drop.vx *= Math.pow(0.25, dt);
      }

      drop.x = Math.max(10, Math.min(WORLD_W - 10, drop.x + drop.vx * dt));
      drop.y += drop.vy * dt;

      if (drop.y - drop.radius > WORLD_H + 18) {
        this.lootDrops.splice(i, 1);
        continue;
      }

      if (
        drop.x >= left &&
        drop.x <= right &&
        drop.y + drop.radius >= top &&
        drop.y - drop.radius <= bottom
      ) {
        this.lootDrops.splice(i, 1);
        // Drachma coins are ALWAYS +1 each (count already scaled at spawn!);
        // special financial drops keep their own scaled value and display ONLY `+<value>`.
        const mult =
          this.abyssActive && drop.kind !== 'drachma'
            ? computeAbyssGoldMultiplier(
                this.abyssElapsedDescentSec,
                this.abyssBossesDefeated,
                this.abyssGoldenFeverSec > 0
              )
            : 1;
        const awarded = drop.kind === 'drachma' ? 1 : Math.max(1, Math.round(drop.amount * mult));
        this.runLoot += awarded;
        this.score = this.runLoot;

        if (drop.kind === 'drachma') {
          soundEngine.playDrachmaCollect();
          this.spawnSparks(drop.x, this.paddle.y, '#ffd95e', 4);
          this.spawnSubtleLootToast(drop.x, this.paddle.y - 12, '+1', '#f7df9c');
        } else if (drop.kind === 'ether') {
          soundEngine.playEtherCollect();
          this.spawnSparks(drop.x, this.paddle.y, '#7ef3ff', 7);
          this.spawnSubtleLootToast(drop.x, this.paddle.y - 14, `+${awarded}`, '#7ef3ff');
        } else if (drop.kind === 'abyss_amber') {
          soundEngine.playDrachmaCollect();
          this.spawnSparks(drop.x, this.paddle.y, '#F59E0B', 8);
          this.spawnFloatingText(drop.x, this.paddle.y - 16, `+${awarded}`, '#FEF08A', 0.9);
        } else if (drop.kind === 'abyss_ingot') {
          soundEngine.playEtherCollect();
          this.spawnSparks(drop.x, this.paddle.y, '#F5C542', 10);
          this.spawnFloatingText(drop.x, this.paddle.y - 18, `+${awarded}`, '#FFE27A', 0.96);
        } else if (drop.kind === 'abyss_chalice') {
          soundEngine.playEtherCollect();
          triggerHaptic('light');
          // Cálice do Abismo: +45 base gold AND -25% cooldown / +25% charge boost on equipped paddle power!
          const chargeSpec = this.getPaddleChargeSpec();
          if (chargeSpec.hasPower && chargeSpec.chargeMax > 0) {
            const chargeBoost = Math.max(1, Math.ceil(chargeSpec.chargeMax * ABYSS_CHALICE_COOLDOWN_REDUCTION));
            this.thunderCharge = Math.min(chargeSpec.chargeMax, this.thunderCharge + chargeBoost);
          }
          if (this.paddle.laserCooldown > 0) {
            this.paddle.laserCooldown *= 1 - ABYSS_CHALICE_COOLDOWN_REDUCTION;
          }
          this.spawnSparks(drop.x, this.paddle.y, '#38BDF8', 14);
          this.spawnFloatingText(drop.x, this.paddle.y - 20, `+${awarded}`, '#7DE8FF', 1.02);
        } else if (drop.kind === 'abyss_crown') {
          soundEngine.playPowerUp();
          triggerHaptic('heavy');
          // Coroa Divina: +120 base gold AND triggers Febre Dourada (8s of 2x Drachmas + golden bursts)!
          this.abyssGoldenFeverSec = Math.max(
            this.abyssGoldenFeverSec,
            ABYSS_GOLDEN_FEVER_DURATION_SEC
          );
          this.skyFlash = Math.max(this.skyFlash, 0.28);
          this.spawnSparks(drop.x, this.paddle.y, '#C084FC', 22);
          this.spawnSparks(drop.x, this.paddle.y, '#FFD954', 18);
          this.spawnFloatingText(drop.x, this.paddle.y - 24, `+${awarded}`, '#FFD954', 1.15);
        }
        this.pushHudSnapshot();
      }
    }
  }

  private spawnPowerUp(
    x: number,
    y: number,
    forcedType?: PowerUpType,
    positiveShare = 0.76,
    greedBias = false
  ): PowerUpType {
    const atMaxLivesCeiling = this.lives >= this.maxLives;
    let resolvedForced = forcedType;
    // STRICT BLOCK: never spawn an extralife capsule on the arena when already at MAX_LIVES (3/3)!
    if (resolvedForced === 'extralife' && atMaxLivesCeiling) {
      resolvedForced = this.hasEffect('shield') ? 'expand' : 'shield';
    }

    let chosen: PowerUpType = resolvedForced ?? 'multiball';
    if (!resolvedForced) {
      const multiBonus = getMultiballUpgradeParams(this.powerLevels.upg_multiball ?? 0).weightBonus;
      // Keep random extralife drops rare and STRICTLY EXCLUDED whenever currentLives >= MAX_LIVES (3/3)!
      const lifeBonus =
        getExtraLifeUpgradeParams(this.powerLevels.upg_extralife ?? 0).weightBonus * 0.35;
      let weighted = POWERUP_WEIGHTS.filter(
        (entry) => !(atMaxLivesCeiling && entry.type === 'extralife')
      ).map((entry) => ({
        type: entry.type,
        weight:
          entry.weight +
          (entry.type === 'multiball'
            ? multiBonus
            : entry.type === 'extralife'
              ? lifeBonus
              : 0),
      }));

      // Anti-snowball limiter in Endless Abyss: reduces weight & caps +3 and Fireball per minute
      if (this.abyssActive) {
        weighted = filterAndWeightAbyssPowerUpPool(
          weighted,
          this.abyssDropLimiter,
          this.abyssElapsedDescentSec,
          this.balls.length,
          this.hasEffect('fireball'),
          this.powerUps.map((p) => p.type)
        );
      }
      chosen = rollAdaptivePowerUpType(weighted, positiveShare);
    }

    if (this.abyssActive) {
      recordAbyssPowerUpSpawn(this.abyssDropLimiter, chosen, this.abyssElapsedDescentSec);
    }

    const highSpeedOrMulti = this.balls.length >= 2 || this.hasEffect('speedup');
    const vec = computeGreedDropVector(x, this.paddle.x, WORLD_W, greedBias, highSpeedOrMulti);

    this.powerUps.push({
      id: this.nextEntityId++,
      type: chosen,
      x,
      y,
      vx: vec.vx,
      vy: vec.vy,
      radius: 14,
      pulse: Math.random() * Math.PI * 2,
      isGreedDrop: vec.isGreedDrop,
    });
    return chosen;
  }

  private updatePowerUps(dt: number): void {
    const left = this.paddle.x - this.paddle.width / 2;
    const right = this.paddle.x + this.paddle.width / 2;
    const top = this.paddle.y;
    const bottom = this.paddle.y + this.paddle.height;

    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const item = this.powerUps[i];
      if (item.vx) {
        item.x += item.vx * dt;
        const minWall = this.arenaBounds.getLeftWallX(item.y) + item.radius + 4;
        const maxWall = this.arenaBounds.getRightWallX(item.y) - item.radius - 4;
        if (item.x < minWall) {
          item.x = minWall;
          item.vx = Math.abs(item.vx) * 0.72;
        } else if (item.x > maxWall) {
          item.x = maxWall;
          item.vx = -Math.abs(item.vx) * 0.72;
        }
      }
      item.y += item.vy * dt;

      if (item.y - item.radius > WORLD_H + 20) {
        this.powerUps.splice(i, 1);
        continue;
      }

      const cx = Math.max(left, Math.min(item.x, right));
      const cy = Math.max(top, Math.min(item.y, bottom));
      const dx = item.x - cx;
      const dy = item.y - cy;

      if (dx * dx + dy * dy <= item.radius * item.radius) {
        this.powerUps.splice(i, 1);
        this.applyPowerUp(item.type, item.x, top - 12);
      }
    }
  }

  private applyPowerUp(type: PowerUpType, x: number, y: number): void {
    const meta = POWERUP_META[type];
    soundEngine.playPowerUp(Boolean(meta.isCurse));
    triggerHaptic(meta.isCurse ? 'heavy' : 'medium');

    this.spawnFloatingText(x, y, meta.name, meta.color, 0.95);
    this.spawnSparks(x, this.paddle.y, meta.color, 14);

    if (type === 'extralife') {
      if (this.lives >= this.maxLives) {
        const bonusCoins = getExtraLifeUpgradeParams(
          this.powerLevels.upg_extralife ?? 0
        ).fullLivesLootBonus;
        this.runLoot += bonusCoins;
        this.score = this.runLoot;
        this.spawnSubtleLootToast(x, y - 16, `+${bonusCoins}`, '#f5c542');
      } else {
        this.lives = Math.min(this.maxLives, this.lives + 1);
      }
      this.pushHudSnapshot();
      return;
    }

    if (type === 'multiball') {
      // Every ball currently in the arena multiplies into 3 (+2 angled clones per existing ball),
      // strictly capped at 6 balls in Endless Abyss (anti-snowball) and 27 in Campaign.
      const MAX_ACTIVE_BALLS = this.abyssActive ? ABYSS_DROP_BALANCE.maxActiveBalls : 27;
      const existingBalls = [...this.balls];
      const offsets = [-0.34, 0.34];
      for (const source of existingBalls) {
        if (source.stuckToPaddle) {
          source.stuckToPaddle = false;
          source.vx = 0;
          source.vy = -source.speed;
        }
        const baseAngle = Math.atan2(source.vy, source.vx);
        for (const off of offsets) {
          if (this.balls.length >= MAX_ACTIVE_BALLS) break;
          const ang = baseAngle + off;
          let vx = Math.cos(ang) * source.speed;
          let vy = Math.sin(ang) * source.speed;
          const minVy = source.speed * 0.22;
          if (Math.abs(vy) < minVy) {
            vy = (vy >= 0 ? 1 : -1) * minVy;
            const remX = Math.sqrt(Math.max(1, source.speed * source.speed - vy * vy));
            vx = (vx >= 0 ? 1 : -1) * remX;
          }
          this.balls.push({
            id: this.nextEntityId++,
            x: source.x,
            y: source.y,
            vx,
            vy,
            radius: source.radius,
            speed: source.speed,
            stuckToPaddle: false,
            stuckOffset: 0,
            fireball: source.fireball,
            trail: [],
          });
        }
        if (this.balls.length >= MAX_ACTIVE_BALLS) break;
      }
      this.pushHudSnapshot();
      return;
    }

    // Opposites never stack: Barra Menor cancels Barra Maior and vice versa
    if (type === 'expand') {
      this.activeEffects = this.activeEffects.filter((e) => e.type !== 'shrink');
    } else if (type === 'shrink') {
      this.activeEffects = this.activeEffects.filter((e) => e.type !== 'expand');
    }

    const duration = this.getDropEffectDuration(type);
    const existing = this.activeEffects.find((e) => e.type === type);
    if (existing) {
      existing.remaining = duration;
      existing.duration = duration;
    } else {
      this.activeEffects.push({ type, remaining: duration, duration });
    }
    this.pushHudSnapshot();
  }

  private getDropEffectDuration(type: PowerUpType): number {
    switch (type) {
      case 'expand':
        return getExpandUpgradeParams(this.powerLevels.upg_expand ?? 0).duration;
      case 'laser':
        return getLaserUpgradeParams(
          this.powerLevels.upg_laser ?? 0,
          this.level.encounterKind
        ).duration;
      case 'fireball':
        return getFireballUpgradeParams(this.powerLevels.upg_fireball ?? 0).duration;
      case 'shield':
        return getShieldUpgradeParams(this.powerLevels.upg_shield ?? 0).duration;
      case 'shrink':
        return getShrinkUpgradeParams(this.powerLevels.upg_shrink ?? 0).duration;
      case 'speedup':
        return getSpeedupUpgradeParams(this.powerLevels.upg_speedup ?? 0).duration;
      case 'slow_paddle':
        return getSlowPaddleUpgradeParams(this.powerLevels.upg_slow_paddle ?? 0).duration;
      case 'mini_ball':
        return getMiniBallUpgradeParams(this.powerLevels.upg_mini_ball ?? 0).duration;
      default: {
        const meta = POWERUP_META[type];
        const relicBonus = meta.isCurse
          ? 0
          : getRelicDurationParams(this.powerLevels.relic_duration ?? 0).extraSeconds;
        return (meta.duration ?? 10) + relicBonus;
      }
    }
  }

  /**
   * Life-saving handler for Marduk Orb's bottom-line bounce (`evaluateBottomLineReversal` -> `'SAVED'`):
   * - Preserves `this.lives` (NO life lost!), does NOT reset combo or trigger Game Over/tide penalty!
   * - Triggers uplifting golden-emerald save flash + `SoundDirector.onMardukOrbSave()`.
   */
  private handleMardukOrbSave(hitX: number, hitY: number): void {
    if (this.stageClear.blocksLifeLoss()) return;
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 6);
    this.skyFlash = Math.max(this.skyFlash, 0.22);
    SoundDirector.onMardukOrbSave();
    triggerHaptic('medium');

    this.bottomReversalFlashes.push({
      x: hitX,
      y: hitY,
      timer: 0.95,
      duration: 0.95,
    });
    this.spawnSparks(hitX, hitY, '#F5C542', 18);
    this.spawnSparks(hitX, hitY, '#4DE896', 14);
    this.spawnFloatingText(hitX, hitY - 22, '✦ SALVO!', '#4DE896', 1.12);
    this.pushHudSnapshot();
  }

  private handleLifeLost(): void {
    if (this.stageClear.blocksLifeLoss()) return;
    this.lives -= 1;
    this.livesLostInStage += 1;
    if (this.lives <= 0) {
      this.hadLastBallDropInStage = true;
    }
    this.combo = 0;
    this.activeEffects = [];
    this.lasers = [];
    this.bossProjectiles = [];
    this.skyLightnings = [];
    const preserveNyraPool = this.activePoolPower?.id === 'nyra_ash_tide';
    if (!preserveNyraPool) {
      this.activePoolPower = null;
      this.arenaBounds.beginRetract();
      if (this.eligiblePoolPowers.length > 0) {
        this.poolNextCheckTimer = getEffectivePoolTriggerConfig(
          this.level.encounterKind
        ).globalCooldownSec;
      }
    }

    if (this.boss?.mesopotamiaState && this.boss.mesopotamiaState.aethelKind !== 'nyra') {
      releaseAllUrukChainCaptures(this.balls, this.boss.mesopotamiaState.urukChains);
      this.boss.mesopotamiaState.fsmState = 'idle';
      this.boss.mesopotamiaState.stateTimer = 3.2;
      this.boss.mesopotamiaState.stateDuration = 3.2;
      this.boss.mesopotamiaState.desertGale = null;
      this.boss.mesopotamiaState.ishtarStar = null;
      this.boss.mesopotamiaState.urukChains = null;
      this.boss.mesopotamiaState.chaosWalls = null;
      this.boss.mesopotamiaState.orbitalWindow = null;
      this.boss.mesopotamiaState.stagedRefraction = null;
      this.boss.mesopotamiaState.magneticRail = null;
      this.boss.mesopotamiaState.visibilityEclipse = null;
    }

    if (this.boss?.irisState) {
      this.boss.irisState.fsmState = 'idle';
      this.boss.irisState.stateTimer = IRIS_SUB_BOSS_CONFIG.refractionWall.cooldownSec * 0.75;
      this.boss.irisState.refractionWall.phase = 'inactive';
      this.boss.irisState.refractionWall.phaseTimer = 0;
      this.boss.irisState.refractionWall.ballCooldowns = {};
      this.boss.irisState.refractionWall.lastCrossFlash = 0;
    }
    if (this.boss?.hadesState) {
      this.boss.hadesState.fsmState = 'idle';
      this.boss.hadesState.stateTimer = HADES_SUB_BOSS_CONFIG.erebusRifts.switchIntervalSec * 0.75;
      this.boss.hadesState.stateDuration = this.boss.hadesState.stateTimer;
      this.boss.hadesState.rifts = null;
    }
    if (this.boss?.athenaState) {
      this.boss.athenaState.fsmState = 'idle';
      this.boss.athenaState.stateTimer = ATHENA_SUB_BOSS_CONFIG.shieldConfig.idleDurationSec * 0.75;
      this.boss.athenaState.stateDuration = this.boss.athenaState.stateTimer;
      this.boss.athenaState.shield = null;
    }
    if (this.boss?.poseidonState) {
      // Mandatory persistence hook (`resetOnLifeLost: false`): preserve exact currentWaterY & targetWaterY across respawn & 30s ad revive!
      const ps = this.boss.poseidonState;
      ps.currentWaterY = preserveTideOnLifeLost(
        ps.currentWaterY,
        ps.baseWaterY,
        ps.maxWaterY,
        ps.resetOnLifeLost
      );
      ps.targetWaterY = preserveTideOnLifeLost(
        ps.targetWaterY,
        ps.baseWaterY,
        ps.maxWaterY,
        ps.resetOnLifeLost
      );
      ps.recedeTargetY = null;
      ps.recedePulse = 0;
      ps.waterVelocityY = 0;
      ps.fsmState = ps.targetWaterY < ps.baseWaterY ? 'established_tide' : 'tide_cleared';
      const minSafePadY =
        ps.zones.blocksBottom + POSEIDON_SUB_BOSS_CONFIG.waterLevelConfig.minClearanceBelowBlocks;
      this.paddle.y = computeCoupledPaddleY(
        this.basePaddleY,
        ps.currentWaterY,
        ps.baseWaterY,
        ps.maxWaterY,
        ps.shieldCouplingRatio,
        minSafePadY
      );
    } else if (this.persistentTide) {
      const pt = this.persistentTide;
      pt.currentWaterY = preserveTideOnLifeLost(
        pt.currentWaterY,
        pt.baseWaterY,
        pt.maxWaterY,
        pt.resetOnLifeLost
      );
      pt.targetWaterY = preserveTideOnLifeLost(
        pt.targetWaterY,
        pt.baseWaterY,
        pt.maxWaterY,
        pt.resetOnLifeLost
      );
      pt.telegraphActive = false;
      pt.telegraphProgress = 0;
      pt.waterVelocityY = 0;
      this.paddle.y = computeCoupledPaddleY(
        this.basePaddleY,
        pt.currentWaterY,
        pt.baseWaterY,
        pt.maxWaterY,
        pt.shieldCouplingRatio,
        pt.minSafePaddleY
      );
    } else {
      this.paddle.y = this.basePaddleY;
    }
    this.paddle.width = this.paddle.baseWidth;
    this.paddle.laserActive = false;
    this.paddle.stunTimer = 0;
    this.paddle.invulnTimer = 0;
    this.paddleInversion = createInitialPaddleInversionState();
    this.arenaReorg.reset();
    this.shakeMagnitude = 12;

    triggerHaptic('heavy');

    if (this.lives <= 0) {
      this.status = 'game_over';
      // In Abyss (no revive modal), record loss immediately; in Campaign wait until revive is declined
      // or engine exits so revived wins don't double-count a bogus loss!
      if (this.abyssActive) {
        this.emitStageTelemetry('loss', 0);
      }
      soundEngine.playGameOver();
      this.pushHudSnapshot();
      this.callbacks.onGameOver(this.world.id, this.level.stageId, this.level.id, this.runLoot);
      return;
    }

    if (this.level.zeusHazard) {
      this.lightningCooldown = Math.max(6.0, this.level.zeusHazard.intervalMin * 0.8);
    }

    soundEngine.playLifeLost();
    this.initialDestructibleBricks = Math.max(
      1,
      this.bricks.filter((b) => b.kind !== 'obsidian').length
    );
    this.balls = [this.createStuckBall()];
    this.pushHudSnapshot();
  }

  private beginStageEnding(
    kind: StageEndingKind,
    anchor: StageEndingVisualAnchor | null
  ): void {
    if (this.abyssActive) {
      // In continuous Abyss mode, defeating a boss grants +15% gold bonus & coin shower,
      // promotes dual partner if still alive, or resumes endless brick descent!
      if (kind === 'sub_boss' || kind === 'final_boss') {
        this.handleAbyssPrimaryBossDefeated(kind === 'final_boss');
      }
      return;
    }

    if (!this.stageClear.trigger(kind, anchor)) {
      return;
    }
    this.stageEndingLootWaitSec = 0;
    if (kind === 'sub_boss' || kind === 'final_boss') {
      SoundDirector.setMusicMode('ambient', 1.0);
    }

    // Controlled cleanup: stop power scheduler & neutralize all lethal hazards/projectiles immediately
    this.chainStrikeQueue = null;
    this.skyLightnings = [];
    this.bossProjectiles = [];
    this.lasers = [];
    this.powerUps = [];
    this.activePoolPower = null;
    this.paddle.stunTimer = 0;
    this.paddle.laserActive = false;

    // Smoothly retract Tiamat's narrowed Babylonian walls & reset final boss climax toggles during STAGE_ENDING
    this.arenaBounds.beginRetract();
    this.arenaReorg.reset();
    this.mardukConvergence.reset();
    this.paddleInversion = createInitialPaddleInversionState();

    // Immediately slow down any already-falling drops when the stage ends so they are easy to catch!
    for (const drop of this.lootDrops) {
      drop.vy = Math.min(drop.vy, 68);
      drop.vx *= 0.65;
    }

    // Transform every surviving Orb into 10 gleaming golden Dracmas right where it is!
    this.transformSurvivingOrbsIntoDrachmas();

    // Drain any active Poseidon water smoothly down to baseWaterY during the outro window
    if (this.persistentTide) {
      this.persistentTide.targetWaterY = this.persistentTide.baseWaterY;
      this.persistentTide.telegraphActive = false;
      this.persistentTide.telegraphProgress = 0;
      this.persistentTide.recedePulse = Math.max(this.persistentTide.recedePulse, 0.9);
    }

    // Synchronized SoundDirector victory/collapse cue with automatic music ducking
    if (kind === 'final_boss') {
      SoundDirector.onFinalBossDefeated();
    } else if (kind === 'sub_boss') {
      SoundDirector.onSubBossDefeated();
    } else {
      SoundDirector.onStageClear();
    }

    this.pushHudSnapshot();
  }

  /**
   * Transforms every surviving Orb into 10 gleaming golden Dracmas bursting outward
   * before curving into the paddle's pouch during `STAGE_ENDING`.
   */
  private transformSurvivingOrbsIntoDrachmas(): void {
    if (this.balls.length === 0) return;

    const orbSnapshots = this.balls.map((b) => ({ x: b.x, y: b.y }));
    const convertedDrops = buildOrbDrachmaTransformDrops(
      orbSnapshots,
      () => this.nextEntityId++,
      ORB_CLEAR_DRACHMAS_EACH
    );

    for (const orb of orbSnapshots) {
      this.spawnSparks(orb.x, orb.y, '#ffd95e', 14);
      this.spawnSparks(orb.x, orb.y, '#ffffff', 6);
      this.spawnFloatingText(orb.x, orb.y - 14, `+${ORB_CLEAR_DRACHMAS_EACH}`, '#ffe57f', 1.12);
    }

    for (const drop of convertedDrops) {
      this.lootDrops.push(drop);
    }

    // Orbs have literally transformed into Dracmas — none remain as active balls!
    this.balls = [];
  }

  /**
   * Non-lethal slow-motion orb glide during `STAGE_ENDING`:
   * Any balls still in motion glide gently and bounce off a safe bottom cushion —
   * NEVER triggering life loss, respawn, or duplicate collisions!
   */
  private updateStageEndingBalls(dt: number): void {
    const slowScale = 0.34;
    const safeBottomY = Math.min(WORLD_H - 22, this.paddle.y - 6);
    for (const ball of this.balls) {
      if (ball.stuckToPaddle) continue;
      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 7) ball.trail.shift();

      ball.x += ball.vx * dt * slowScale;
      ball.y += ball.vy * dt * slowScale;

      if (ball.x - ball.radius <= 4) {
        ball.x = 4 + ball.radius;
        ball.vx = Math.abs(ball.vx);
      } else if (ball.x + ball.radius >= WORLD_W - 4) {
        ball.x = WORLD_W - 4 - ball.radius;
        ball.vx = -Math.abs(ball.vx);
      }
      if (ball.y - ball.radius <= 4) {
        ball.y = 4 + ball.radius;
        ball.vy = Math.abs(ball.vy);
      } else if (ball.y + ball.radius >= safeBottomY) {
        ball.y = safeBottomY - ball.radius;
        ball.vy = -Math.abs(ball.vy);
      }
    }
  }

  /**
   * Emits dramatic collapse sparks (Sub-Bosses) or outward storm-dissipation lightning arcs (Zeus)
   * at timed intervals during `STAGE_ENDING`.
   */
  private emitStageEndingCollapsePulse(): void {
    const kind = this.stageClear.getKind();
    const anchor = this.stageClear.getAnchor();
    if (!anchor) return;

    if (kind === 'final_boss') {
      this.skyFlash = Math.max(this.skyFlash, 0.42);
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 6.5);
      for (let i = 0; i < 4; i++) {
        const ang = (Math.PI * 2 * i) / 4 + Math.random() * 0.9;
        const dist = 85 + Math.random() * 115;
        const tx = Math.max(24, Math.min(WORLD_W - 24, anchor.x + Math.cos(ang) * dist));
        const ty = Math.max(24, Math.min(WORLD_H - 180, anchor.y + Math.sin(ang) * dist));
        this.spawnLightningArc(
          anchor.x,
          anchor.y,
          tx,
          ty,
          i % 2 === 0 ? '#7ef3ff' : '#F5C542',
          3.4,
          0.65,
          '#00D4FF'
        );
      }
      this.spawnSparks(anchor.x, anchor.y, '#F5C542', 14);
      this.spawnSparks(anchor.x, anchor.y, '#7ef3ff', 10);
    } else if (kind === 'sub_boss') {
      this.skyFlash = Math.max(this.skyFlash, 0.24);
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 3.8);
      this.spawnSparks(anchor.x, anchor.y, anchor.accentColor || '#00D4FF', 14);
      this.spawnSparks(anchor.x, anchor.y, '#FFFFFF', 6);
    }
  }

  private checkLevelCompletion(): void {
    if (this.status !== 'playing' || this.isStageEnding) return;
    // Continuous Abyss never "completes" on empty bricks — new rows continuously descend from the top!
    if (this.abyssActive) return;

    const remainingDestructible = this.bricks.filter((b) => b.kind !== 'obsidian').length;
    if (this.boss !== null || remainingDestructible > 0) return;

    const kind: StageEndingKind =
      this.level.encounterKind === 'final_boss'
        ? 'final_boss'
        : this.level.encounterKind === 'sub_boss'
          ? 'sub_boss'
          : 'last_block';

    this.beginStageEnding(kind, {
      x: WORLD_W / 2,
      y: kind === 'last_block' ? WORLD_H * 0.4 : 112,
      name: this.level.name,
      accentColor: this.level.boss?.accentColor ?? '#F5C542',
      bossKind: this.level.boss?.kind,
    });
  }

  private spawnAbyssBossCoinShower(cx: number, cy: number, isFinalBoss: boolean): void {
    const coinCount = isFinalBoss ? 14 : 9;
    for (let i = 0; i < coinCount; i++) {
      const spreadX = Math.max(24, Math.min(WORLD_W - 24, cx + (Math.random() - 0.5) * 140));
      const spreadY = cy + (Math.random() - 0.5) * 28;
      if (i % 4 === 0) {
        this.spawnSingleLoot('ether', 10, spreadX, spreadY, '#7DE8FF');
      } else {
        this.spawnSingleLoot('drachma', 5, spreadX, spreadY, '#F5C542');
      }
    }
    const chaliceDef = getAbyssDropDef('abyss_chalice');
    const ingotDef = getAbyssDropDef('abyss_ingot');
    if (isFinalBoss && chaliceDef) {
      this.spawnSingleLoot(chaliceDef.kind, chaliceDef.baseGold, cx, cy, chaliceDef.color);
    } else if (ingotDef) {
      this.spawnSingleLoot(ingotDef.kind, ingotDef.baseGold, cx, cy, ingotDef.color);
    }
  }

  private handleAbyssPrimaryBossDefeated(wasFinalBoss: boolean): void {
    if (!this.abyssActive) return;
    const defeatedX = this.boss?.x ?? WORLD_W * 0.5;
    const defeatedY = this.boss?.y ?? 112;
    this.abyssBossesDefeated += 1;
    this.spawnAbyssBossCoinShower(defeatedX, defeatedY, wasFinalBoss);

    const newMult = computeAbyssGoldMultiplier(
      this.abyssElapsedDescentSec,
      this.abyssBossesDefeated,
      this.abyssGoldenFeverSec > 0
    );
    this.spawnFloatingText(
      defeatedX,
      defeatedY + 26,
      `+15% OURO (${newMult.toFixed(2)}x)!`,
      '#FFD954',
      1.15
    );

    // If a Dual Sub-Boss partner is still alive, promote it to primary boss and stay in combat!
    if (this.secondaryBoss) {
      SoundDirector.onSubBossDefeated();
      this.boss = this.secondaryBoss;
      this.secondaryBoss = null;
      this.pushHudSnapshot();
      return;
    }

    this.resumeAbyssDescentAfterBoss(wasFinalBoss);
  }

  private updateSecondaryAbyssBoss(dt: number): void {
    const sb = this.secondaryBoss;
    if (!sb) return;
    if (sb.hitFlash > 0) sb.hitFlash = Math.max(0, sb.hitFlash - dt * 4.5);
    if (sb.segmentInvulnTimer > 0) {
      sb.segmentInvulnTimer = Math.max(0, sb.segmentInvulnTimer - dt);
    }
    // Smooth horizontal bobbing inside the right half of the arena (`WORLD_W * 0.60 .. 0.84`)
    const anchorX = WORLD_W * 0.72;
    sb.x = anchorX + Math.sin(this.elapsedTime * 1.45 + 1.2) * 38;
    sb.y = 104 + Math.cos(this.elapsedTime * 2.1) * 5;
  }

  private collideBallSecondaryBoss(ball: Ball, prevX: number, prevY: number): void {
    const sb = this.secondaryBoss;
    if (!sb) return;
    const hw = sb.width / 2;
    const hh = sb.height / 2;
    const swept = solveBossSolidCollision(
      {
        ballId: ball.id,
        prevX,
        prevY,
        nextX: ball.x,
        nextY: ball.y,
        vx: ball.vx,
        vy: ball.vy,
        radius: ball.radius,
        speed: ball.speed,
      },
      {
        left: sb.x - hw,
        right: sb.x + hw,
        top: sb.y - hh,
        bottom: sb.y + hh,
      },
      sb.contactDebounceByBall,
      sb.segmentInvulnTimer,
      this.elapsedTime,
      BOSS_CONTACT_DEBOUNCE_SEC
    );
    if (!swept.collided) return;
    ball.x = swept.resolvedX;
    ball.y = swept.resolvedY;
    ball.vx = swept.resolvedVx;
    ball.vy = swept.resolvedVy;

    if (swept.shouldApplyDamage) {
      sb.segmentInvulnTimer = BOSS_CONTACT_DEBOUNCE_SEC;
      this.damageSecondaryAbyssBoss(ball.fireball ? 2 : 1, swept.hitX, swept.hitY);
    }
  }

  private checkLaserSecondaryBossHit(
    bolt: LaserBolt,
    prevX: number,
    prevY: number,
    projRadius: number
  ): boolean {
    const sb = this.secondaryBoss;
    if (!sb) return false;
    const hw = sb.width / 2;
    const hh = sb.height / 2;
    const swept = solveBossSolidCollision(
      {
        ballId: bolt.id,
        prevX,
        prevY,
        nextX: bolt.x,
        nextY: bolt.y,
        vx: bolt.vx,
        vy: bolt.vy,
        radius: projRadius,
        speed: Math.hypot(bolt.vx, bolt.vy) || 680,
      },
      {
        left: sb.x - hw,
        right: sb.x + hw,
        top: sb.y - hh,
        bottom: sb.y + hh,
      },
      sb.contactDebounceByBall,
      sb.segmentInvulnTimer,
      this.elapsedTime,
      BOSS_CONTACT_DEBOUNCE_SEC
    );
    if (!swept.collided) return false;
    if (swept.shouldApplyDamage) {
      sb.segmentInvulnTimer = BOSS_CONTACT_DEBOUNCE_SEC;
      this.damageSecondaryAbyssBoss(bolt.damage, swept.hitX, swept.hitY);
    } else {
      SoundDirector.onBlockArmorHit();
    }
    return true;
  }

  private damageSecondaryAbyssBoss(dmg: number, hitX: number, hitY: number): void {
    const sb = this.secondaryBoss;
    if (!sb) return;
    sb.hp = Math.max(0, sb.hp - dmg);
    sb.hitFlash = 1;
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 4.5);
    SoundDirector.onBossHit('sub_boss', sb.hp / Math.max(1, sb.maxHp));
    this.spawnSparks(hitX, hitY, sb.accentColor || '#F5C542', 12);

    if (sb.hp <= 0) {
      const dx = sb.x;
      const dy = sb.y;
      this.secondaryBoss = null;
      this.abyssBossesDefeated += 1;
      SoundDirector.onSubBossDefeated();
      this.spawnAbyssBossCoinShower(dx, dy, false);
      const newMult = computeAbyssGoldMultiplier(
        this.abyssElapsedDescentSec,
        this.abyssBossesDefeated,
        this.abyssGoldenFeverSec > 0
      );
      this.spawnFloatingText(dx, dy + 24, `+15% OURO (${newMult.toFixed(2)}x)!`, '#FFD954', 1.15);
      if (!this.boss) {
        this.resumeAbyssDescentAfterBoss(false);
      } else {
        this.pushHudSnapshot();
      }
    }
  }

  private resumeAbyssDescentAfterBoss(wasFinalBoss: boolean): void {
    if (!this.abyssActive) return;
    if (wasFinalBoss) {
      SoundDirector.onFinalBossDefeated();
    } else {
      SoundDirector.onSubBossDefeated();
    }
    SoundDirector.setMusicMode('ambient', 1.0);

    // Clean up boss hazards so asymmetric descent resumes smoothly
    this.boss = null;
    this.secondaryBoss = null;
    this.bossProjectiles = [];
    this.activePoolPower = null;
    this.arenaBounds.reset();
    this.paddleInversion = createInitialPaddleInversionState();
    if (this.persistentTide) {
      this.persistentTide.targetWaterY = this.persistentTide.baseWaterY;
      this.persistentTide.currentWaterY = this.persistentTide.baseWaterY;
    }
    this.paddle.y = this.basePaddleY;

    this.abyssPhase = 'descending';
    this.abyssMoveState = 'moving';
    this.abyssBreatherTimer = 6.0;
    this.abyssNextBossDepthM = this.abyssDepthMeters + rollNextEncounterDepthGapM();
    this.callbacks.onAbyssProgress?.(ABYSS_GLOBAL_RECORD_KEY, this.abyssDepthMeters, this.runLoot);

    // Repopulate top cleanly if sparse
    if (this.bricks.length < ABYSS_UNIT_COLS * 3) {
      const refillRows = 5;
      for (let i = 0; i < refillRows; i++) {
        const rowY = 24 + (refillRows - 1 - i) * ABYSS_ROW_STEP_PX;
        this.spawnAbyssRowAt(rowY);
      }
    }

    this.spawnFloatingText(
      WORLD_W / 2,
      WORLD_H * 0.44,
      `DESCIDA RETOMADA! PRÓX. ${this.abyssNextBossDepthM}m`,
      '#7DE8FF',
      1.04
    );
    this.pushHudSnapshot();
  }

  private spawnAbyssBossInGap(): void {
    if (!this.abyssActive) return;
    const selection = pickNextAbyssEncounter(
      this.abyssBossPool,
      this.abyssEncounterDeck,
      this.abyssDepthMeters
    );
    if (!selection || selection.bosses.length === 0) {
      // No campaign bosses reached yet — keep pure survival descent with zero spoilers!
      this.abyssPhase = 'descending';
      this.abyssNextBossDepthM = this.abyssDepthMeters + rollNextEncounterDepthGapM();
      return;
    }

    this.abyssEncounterDeck = selection.nextState;
    this.abyssPhase = 'boss_fight';

    const pacing = computeAbyssPacing(this.abyssElapsedDescentSec);
    const hpScale = 0.9 + (pacing.hpMultiplier - 1) * 0.35;

    const first = selection.bosses[0];
    const firstHp = Math.max(10, Math.round(first.boss.hp * hpScale));
    this.boss = this.createBoss({ ...first.boss, hp: firstHp });

    if (selection.kind === 'dual_sub_boss' && selection.bosses[1]) {
      const second = selection.bosses[1];
      const secondHp = Math.max(10, Math.round(second.boss.hp * hpScale * 0.85));
      this.boss.hp = Math.max(10, Math.round(firstHp * 0.85));
      this.boss.maxHp = this.boss.hp;
      this.boss.x = WORLD_W * 0.28;
      this.boss.width = Math.min(this.boss.width, 98);

      const sec = this.createBoss({ ...second.boss, hp: secondHp });
      sec.x = WORLD_W * 0.72;
      sec.y = 104;
      sec.width = Math.min(sec.width, 98);
      this.secondaryBoss = sec;

      SoundDirector.setMusicMode('sub_boss', 1.0);
      if (first.boss.cinematicTheme) SoundDirector.onBossEntrance(first.boss.cinematicTheme);
      this.skyFlash = Math.max(this.skyFlash, 0.42);
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 10);
      this.spawnSparks(WORLD_W * 0.28, 108, first.boss.accentColor || '#F5C542', 16);
      this.spawnSparks(WORLD_W * 0.72, 108, second.boss.accentColor || '#7DE8FF', 16);
      this.spawnFloatingText(
        WORLD_W / 2,
        168,
        `DUPLA DO ABISMO: ${first.boss.name} + ${second.boss.name}!`,
        '#FFD954',
        1.12
      );
    } else {
      this.secondaryBoss = null;
      SoundDirector.setMusicMode(first.isFinalBoss ? 'final_boss' : 'sub_boss', 1.0);
      if (first.boss.cinematicTheme) SoundDirector.onBossEntrance(first.boss.cinematicTheme);
      this.skyFlash = Math.max(this.skyFlash, 0.35);
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 8);
      this.spawnSparks(WORLD_W / 2, 108, first.boss.accentColor || '#F5C542', 20);
      this.spawnFloatingText(
        WORLD_W / 2,
        168,
        `${first.isFinalBoss ? 'CHEFE' : 'SUBCHEFE'}: ${first.boss.name}!`,
        first.boss.accentColor || '#F5C542',
        1.22
      );
    }
    this.pushHudSnapshot();
  }

  private triggerAbyssCrushGameOver(): void {
    if (!this.abyssActive || this.status === 'game_over') return;
    this.abyssCrushed = true;
    this.lives = 0;
    this.status = 'game_over';
    this.balls = [];
    this.bossProjectiles = [];
    this.shakeMagnitude = 16;
    triggerHaptic('heavy');
    soundEngine.playGameOver();
    SoundDirector.setMusicMode('ambient', 1.0);
    this.spawnFloatingText(WORLD_W / 2, this.paddle.y - 26, 'BLOCOS ATINGIRAM O PADDLE!', '#FF3B30', 1.08);
    this.callbacks.onAbyssProgress?.(ABYSS_GLOBAL_RECORD_KEY, this.abyssDepthMeters, this.runLoot);
    this.emitStageTelemetry('loss', 0);
    this.pushHudSnapshot();
    this.callbacks.onGameOver(
      this.world.id,
      this.level.stageId,
      this.level.id,
      this.runLoot
    );
  }

  private updateAbyssDescent(dt: number): void {
    if (
      !this.abyssActive ||
      this.status !== 'playing' ||
      this.isStageEnding ||
      !this.phaseStarted ||
      this.balls.every((b) => b.stuckToPaddle)
    ) {
      return;
    }

    this.abyssTotalRunSec += dt;
    if (this.abyssGoldenFeverSec > 0) {
      this.abyssGoldenFeverSec = Math.max(0, this.abyssGoldenFeverSec - dt);
    }

    // While boss(es) are alive in the top void, blocks pause completely until all are defeated!
    if (this.abyssPhase === 'boss_fight') {
      if (!this.boss && !this.secondaryBoss) {
        this.abyssPhase = 'descending';
      }
      return;
    }

    this.abyssElapsedDescentSec += dt;

    // Track peak arena fill and Clean Rush (>80% cleared -> 2.5x descent speed until repopulated!)
    if (this.bricks.length > this.abyssPeakArenaBricks) {
      this.abyssPeakArenaBricks = Math.min(64, this.bricks.length);
    }
    const cleanThreshold = Math.max(8, Math.floor(this.abyssPeakArenaBricks * 0.2));
    if (this.abyssPhase === 'descending') {
      if (!this.abyssCleanRushActive && this.bricks.length <= cleanThreshold) {
        this.abyssCleanRushActive = true;
        this.abyssMoveState = 'moving';
        this.spawnFloatingText(WORLD_W / 2, 146, 'RUSH DE LIMPEZA x2.5!', '#7DE8FF', 1.0);
      } else if (this.abyssCleanRushActive && this.bricks.length >= 24) {
        this.abyssCleanRushActive = false;
      }
    } else {
      this.abyssCleanRushActive = false;
    }

    const pacing = computeAbyssPacing(
      this.abyssElapsedDescentSec,
      this.bricks.length,
      this.abyssCleanRushActive
    );

    // 0:00–1:30 micro-breathers (`2.8s`), disabled during Clean Rush or boss-gap clearing
    if (this.abyssPhase === 'descending' && pacing.microBreatherSec > 0 && !this.abyssCleanRushActive) {
      this.abyssBreatherTimer -= dt;
      if (this.abyssBreatherTimer <= 0) {
        if (this.abyssMoveState === 'moving') {
          this.abyssMoveState = 'paused';
          this.abyssBreatherTimer = pacing.microBreatherSec;
        } else {
          this.abyssMoveState = 'moving';
          this.abyssBreatherTimer = pacing.microBreatherIntervalSec;
        }
        this.pushHudSnapshot();
      }
      if (this.abyssMoveState === 'paused') {
        if (this.bricks.length === 0) {
          for (let i = 0; i < 5; i++) {
            this.spawnAbyssRowAt(24 + (4 - i) * ABYSS_ROW_STEP_PX);
          }
        }
        return;
      }
    } else {
      this.abyssMoveState = 'moving';
    }

    // Seismic Pulses (3:30+: 18px drop every 25s; 6:00+: every 18s with screen shake!)
    let seismicExtraDy = 0;
    if (this.abyssPhase === 'descending' && pacing.seismicIntervalSec !== null) {
      this.abyssSeismicTimer += dt;
      if (this.abyssSeismicTimer >= pacing.seismicIntervalSec) {
        this.abyssSeismicTimer -= pacing.seismicIntervalSec;
        seismicExtraDy = pacing.seismicDropPx;
        this.shakeMagnitude = Math.max(this.shakeMagnitude, 10.5);
        this.skyFlash = Math.max(this.skyFlash, 0.22);
        triggerHaptic('medium');
        this.spawnFloatingText(WORLD_W / 2, 134, '⚡ PULSO SÍSMICO!', '#F59E0B', 1.08);
      }
    }

    const effectiveSpeedPx =
      this.abyssPhase === 'clearing_boss_gap'
        ? Math.min(13.5, Math.max(9.5, pacing.baseSpeedPx * 1.25))
        : pacing.effectiveSpeedPx;
    const dy = effectiveSpeedPx * dt + seismicExtraDy;
    if (dy <= 0) return;

    this.abyssDepthPx += dy;
    const nextMeters = Math.floor(this.abyssDepthPx / ABYSS_DEPTH_PX_PER_METER);
    if (nextMeters !== this.abyssDepthMeters) {
      this.abyssDepthMeters = nextMeters;
      if (this.abyssDepthMeters >= this.abyssLastReportedDepthM + 5) {
        this.abyssLastReportedDepthM = this.abyssDepthMeters;
        this.callbacks.onAbyssProgress?.(ABYSS_GLOBAL_RECORD_KEY, this.abyssDepthMeters, this.runLoot);
      }
    }

    // Move all bricks downward; Game Over ONLY on literal contact with the paddle top or the bronze rail line!
    const paddleLeft = this.paddle.x - this.paddle.width / 2;
    const paddleRight = this.paddle.x + this.paddle.width / 2;
    const paddleTopY = this.paddle.y;
    const paddleRailY = this.paddle.y + this.paddle.height * 0.56;
    for (const b of this.bricks) {
      b.y += dy;
      const bottom = b.y + b.height;
      const overlapsPaddle = b.x + b.width > paddleLeft && b.x < paddleRight;
      const contactY = overlapsPaddle ? paddleTopY : paddleRailY;
      if (bottom >= contactY) {
        b.y = contactY - b.height;
        this.spawnBrickShards(b.x + b.width / 2, b.y + b.height / 2, b.color, b.accent);
        this.triggerAbyssCrushGameOver();
        return;
      }
    }

    this.abyssDangerProximity = 0;

    // Trigger weighted boss encounter at depth milestone (ONLY if campaign pool has >= 1 unlocked master!)
    if (
      this.abyssPhase === 'descending' &&
      this.abyssBossPool.allUnlocked.length > 0 &&
      this.abyssDepthMeters >= this.abyssNextBossDepthM
    ) {
      this.abyssPhase = 'clearing_boss_gap';
      this.abyssMoveState = 'moving';
      this.spawnFloatingText(WORLD_W / 2, 130, 'MESTRE SE APROXIMA...', '#F5C542', 1.05);
    }

    if (this.abyssPhase === 'clearing_boss_gap') {
      const topmostY =
        this.bricks.length > 0 ? Math.min(...this.bricks.map((b) => b.y)) : WORLD_H;
      if (topmostY >= ABYSS_BOSS_CLEAR_TOP_Y) {
        this.spawnAbyssBossInGap();
      }
      return;
    }

    // Continuous asymmetric brick-bond row feeding from top
    if (this.bricks.length === 0) {
      for (let i = 0; i < 5; i++) {
        this.spawnAbyssRowAt(24 + (4 - i) * ABYSS_ROW_STEP_PX);
      }
      return;
    }

    let topmostY = Math.min(...this.bricks.map((b) => b.y));
    while (topmostY >= 24 + ABYSS_ROW_STEP_PX) {
      const newY = topmostY - ABYSS_ROW_STEP_PX;
      this.spawnAbyssRowAt(newY);
      topmostY = newY;
    }
  }

  private finalizeLevelCompletion(): void {
    // Remaining uncollected coins are NOT auto-vacuumed — only coins caught with the paddle count!
    this.lootDrops = [];
    this.balls = [];
    this.score = this.runLoot;
    this.skyLightnings = [];

    // 1 to 3 stars based on surviving lives (3+ lives = 3★, 2 lives = 2★, 1 life = 1★)
    this.earnedStars = Math.max(1, Math.min(3, this.lives));

    const isFinal = this.level.encounterKind === 'final_boss';
    this.status = isFinal ? 'campaign_victory' : 'level_complete';
    this.emitStageTelemetry('win', this.earnedStars);
    triggerHaptic('medium');
    this.pushHudSnapshot();
    this.callbacks.onLevelComplete(
      this.world.id,
      this.level.stageId,
      this.level.id,
      this.runLoot,
      this.earnedStars,
      isFinal,
      {
        remainingLives: Math.max(1, this.lives),
        livesLostInStage: this.livesLostInStage,
        relicDestroyed: this.relicDestroyedInStage,
        maxComboReached: this.maxComboInStage,
        hadLastBallDrop: this.hadLastBallDropInStage,
      }
    );
  }

  private spawnBrickShards(x: number, y: number, color: string, accent: string): void {
    const MAX_PARTICLES = 120;
    const count = this.particles.length > 75 ? 6 : 11;
    if (this.particles.length + count > MAX_PARTICLES) {
      this.particles.splice(0, Math.min(this.particles.length, this.particles.length + count - MAX_PARTICLES));
    }
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 165;
      const isSpark = i >= count - 3;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 42,
        size: isSpark ? 2.4 + Math.random() * 2.2 : 3.2 + Math.random() * 3.2,
        color: i % 3 === 0 ? accent : color,
        alpha: 1,
        life: 0.34 + Math.random() * 0.24,
        maxLife: 0.58,
        gravity: isSpark ? 180 : 350,
        shape: isSpark ? 'spark' : 'shard',
        rotation: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 12,
      });
    }
  }

  private spawnSparks(x: number, y: number, color: string, count: number): void {
    const MAX_PARTICLES = 120;
    const cappedCount = this.particles.length > 80 ? Math.min(count, 4) : Math.min(count, 16);
    if (this.particles.length + cappedCount > MAX_PARTICLES) {
      this.particles.splice(
        0,
        Math.min(this.particles.length, this.particles.length + cappedCount - MAX_PARTICLES)
      );
    }
    for (let i = 0; i < cappedCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 165;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.5 + Math.random() * 2.5,
        color,
        alpha: 1,
        life: 0.22 + Math.random() * 0.2,
        maxLife: 0.42,
        gravity: 140,
        shape: 'spark',
        rotation: ang,
        vr: 0,
      });
    }
  }

  private spawnLightningArc(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    width = 3.2,
    duration = 0.75,
    glowColor = '#007BFF'
  ): void {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const segments = Math.max(6, Math.min(14, Math.round(dist / 22)));
    const nx = -(y2 - y1) / Math.max(1, dist);
    const ny = (x2 - x1) / Math.max(1, dist);
    const jitterAmp = Math.min(26, Math.max(10, dist * 0.16));

    const points: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const envelope = Math.sin(t * Math.PI);
      const offset = (Math.random() * 2 - 1) * jitterAmp * envelope;
      points.push({
        x: x1 + (x2 - x1) * t + nx * offset,
        y: y1 + (y2 - y1) * t + ny * offset,
      });
    }
    points.push({ x: x2, y: y2 });

    // Generate 2–3 dramatic crackling forked side tendrils shooting off the bolt
    const branches: Array<Array<{ x: number; y: number }>> = [];
    const branchCount = dist > 70 ? 3 : 2;
    for (let b = 0; b < branchCount; b++) {
      const anchorIdx = Math.max(
        1,
        Math.min(points.length - 2, Math.floor(((b + 1) / (branchCount + 1)) * points.length))
      );
      const origin = points[anchorIdx];
      const side = b % 2 === 0 ? 1 : -1;
      const baseAngle = Math.atan2(y2 - y1, x2 - x1) + side * (0.48 + Math.random() * 0.45);
      const bLen = Math.min(48, Math.max(18, dist * 0.24));
      const midX = origin.x + Math.cos(baseAngle) * (bLen * 0.55) + (Math.random() - 0.5) * 8;
      const midY = origin.y + Math.sin(baseAngle) * (bLen * 0.55) + (Math.random() - 0.5) * 8;
      const endX = origin.x + Math.cos(baseAngle + side * 0.22) * bLen;
      const endY = origin.y + Math.sin(baseAngle + side * 0.22) * bLen;
      branches.push([origin, { x: midX, y: midY }, { x: endX, y: endY }]);
    }

    this.lightningArcs.push({
      points,
      branches,
      color,
      glowColor,
      life: duration,
      maxLife: duration,
      width,
      seed: Math.random() * 1000,
      endX: x2,
      endY: y2,
    });
  }

  private spawnSubtleLootToast(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({
      x: Math.max(36, Math.min(WORLD_W - 36, x)),
      y,
      vy: -28,
      text,
      color,
      life: 0.58,
      maxLife: 0.58,
      scale: 0.82,
    });
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x: Math.max(54, Math.min(WORLD_W - 54, x)),
      y,
      vy: -42,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
      scale,
    });
  }

  private draw(): void {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const chargeSpec = this.getPaddleChargeSpec();
    const chargeRatio = chargeSpec.hasPower
      ? Math.min(1, this.thunderCharge / Math.max(1, chargeSpec.chargeMax))
      : 0;
    this.ctx.setTransform(cw / WORLD_W, 0, 0, ch / WORLD_H, 0, 0);
    this.ctx.save();

    renderGame(this.ctx, {
      level: this.level,
      time: this.elapsedTime,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      skyFlash: this.skyFlash,
      paddle: this.paddle,
      balls: this.balls,
      bricks: this.bricks,
      powerUps: this.powerUps,
      lootDrops: this.lootDrops,
      lasers: this.lasers,
      boss: this.boss,
      secondaryBoss: this.secondaryBoss,
      abyssAtmosphere: this.abyssActive
        ? (() => {
            const atmo = getAbyssAtmosphere(this.abyssDepthMeters);
            return {
              depthMeters: this.abyssDepthMeters,
              skyTop: atmo.skyTop,
              skyMid: atmo.skyMid,
              skyBottom: atmo.skyBottom,
              particleColor: atmo.particleColor,
              dangerProximity: this.abyssDangerProximity,
              goldenFeverSec: this.abyssGoldenFeverSec,
            };
          })()
        : null,
      bossProjectiles: this.bossProjectiles,
      activePoolPower: this.activePoolPower,
      persistentTide: this.persistentTide,
      arenaWalls: this.arenaBounds.getWallsSnapshot(),
      arenaReorg: this.arenaReorgEnabled ? this.arenaReorg.getRenderState() : null,
      atroposThread: this.atroposThread,
      mardukConvergence: this.mardukConvergence.getRenderState(),
      bottomReversalFlashes: this.bottomReversalFlashes,
      paddleInversion: this.paddleInversion,
      destinyProximity: this.destinyProximity,
      skyLightnings: this.skyLightnings,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      lightningArcs: this.lightningArcs,
      shieldActive: this.hasEffect('shield'),
      shieldRemaining: this.getEffectRemaining('shield'),
      combo: this.combo,
      launchHint:
        this.status === 'playing' &&
        !this.ballPickerOpen &&
        this.balls.some((b) => b.stuckToPaddle),
      preLaunch: !this.phaseStarted && this.status === 'playing',
      hideRestingBall: this.ballPickerOpen && !this.phaseStarted && this.status === 'playing',
      selectedPaddle: this.selectedPaddle,
      selectedBall: this.selectedBall,
      paddleHasPower: chargeSpec.hasPower,
      paddleCharge: this.thunderCharge,
      paddleChargeMax: chargeSpec.chargeMax,
      paddleChargeRatio: chargeRatio,
      paddlePowerReady: chargeSpec.hasPower && this.thunderCharge >= chargeSpec.chargeMax,
      stageEnding: this.stageClear.isActive()
        ? {
            kind: this.stageClear.getKind()!,
            progress: this.stageClear.getProgress(),
            collapseProgress: this.stageClear.getCollapseProgress(),
            anchor: this.stageClear.getAnchor(),
          }
        : null,
    });

    this.ctx.restore();
  }

  private pushHudSnapshot(): void {
    const remainingDestructible = this.bricks.filter((b) => b.kind !== 'obsidian').length;
    const thunderLvl = this.powerLevels.thunder_blessing ?? 0;
    const chargeSpec = this.getPaddleChargeSpec();
    const pSkin = getPaddleSkin(this.selectedPaddle);
    this.callbacks.onHudUpdate({
      score: this.runLoot,
      lives: this.lives,
      runLoot: this.runLoot,
      worldId: this.world.id,
      worldName: this.world.shortName,
      stageId: this.level.stageId,
      levelId: this.level.id,
      blockIndex: this.level.blockIndex,
      encounterKind: this.level.encounterKind,
      totalLevels: this.world.levels.length,
      levelName: this.level.name,
      combo: this.combo,
      hazardActive: this.level.zeusHazard !== null && (!this.boss || this.boss.kind === 'zeus'),
      hazardWarningActive: this.skyLightnings.some((s) => s.state === 'warning'),
      bossName: this.boss ? `${this.boss.name} — ${this.boss.subtitle}` : null,
      bossHp: this.boss?.hp ?? 0,
      bossMaxHp: this.boss?.maxHp ?? 0,
      preLaunch: !this.phaseStarted && this.status === 'playing',
      selectedPaddle: this.selectedPaddle,
      selectedBall: this.selectedBall,
      paddleHasPower: chargeSpec.hasPower,
      paddlePowerName: pSkin.powerName,
      paddlePowerAccent: pSkin.accent,
      paddleControlInverted: this.paddleInversion.inverted,
      thunderLevel: thunderLvl,
      thunderCharge: this.thunderCharge,
      thunderChargeMax: chargeSpec.chargeMax,
      activeEffects: this.activeEffects.map((e) => ({ ...e })),
      activePoolPower: this.activePoolPower
        ? {
            id: this.activePoolPower.id,
            name: this.activePoolPower.name,
            icon: this.activePoolPower.icon,
            accent: this.activePoolPower.accent,
            phase: this.activePoolPower.phase,
            remaining: Math.max(0, this.activePoolPower.timer),
            duration: this.activePoolPower.duration,
          }
        : null,
      poolPowerCount: this.eligiblePoolPowers.length,
      paused: this.status === 'paused',
      status: this.status,
      earnedStars: this.earnedStars,
      bricksRemaining: remainingDestructible,
      abyssActive: this.abyssActive || undefined,
      abyssTier: this.abyssActive ? ABYSS_GLOBAL_RECORD_KEY : undefined,
      abyssTierName: this.abyssActive ? 'Abismo Infinito' : undefined,
      abyssDepthMeters: this.abyssActive ? this.abyssDepthMeters : undefined,
      abyssElapsedSec: this.abyssActive ? Math.floor(this.abyssTotalRunSec) : undefined,
      abyssBossesDefeated: this.abyssActive ? this.abyssBossesDefeated : undefined,
      abyssDualBossActive: this.abyssActive ? Boolean(this.secondaryBoss) : undefined,
      abyssSecondaryBossName: this.secondaryBoss ? this.secondaryBoss.name : null,
      abyssSecondaryBossHp: this.secondaryBoss?.hp ?? 0,
      abyssSecondaryBossMaxHp: this.secondaryBoss?.maxHp ?? 0,
      abyssBossActive: this.abyssActive ? this.abyssPhase === 'boss_fight' : undefined,
      abyssPaused: this.abyssActive
        ? this.abyssPhase === 'boss_fight' || this.abyssMoveState === 'paused'
        : undefined,
      abyssCrushed: this.abyssActive ? this.abyssCrushed : undefined,
      abyssGoldMultiplier: this.abyssActive
        ? computeAbyssGoldMultiplier(
            this.abyssElapsedDescentSec,
            this.abyssBossesDefeated,
            this.abyssGoldenFeverSec > 0
          )
        : undefined,
      abyssGoldenFeverSec: this.abyssActive ? Number(this.abyssGoldenFeverSec.toFixed(1)) : undefined,
      abyssCleanRush: this.abyssActive ? this.abyssCleanRushActive : undefined,
      abyssDangerAlert: this.abyssActive ? this.abyssDangerProximity > 0 : undefined,
      abyssUnlockedBossCount: this.abyssActive ? this.abyssBossPool.allUnlocked.length : undefined,
    });
  }

  private clientToWorldX(clientX: number): number {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0) return WORLD_W / 2;
    return ((clientX - rect.left) / rect.width) * WORLD_W;
  }

  private clientToWorldY(clientY: number): number {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.height <= 0) return WORLD_H / 2;
    return ((clientY - rect.top) / rect.height) * WORLD_H;
  }

  private handleResize = (): void => {
    this.resizeCanvas();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.keysPressed.add(e.code);
    if (e.code === 'Space' && this.status === 'playing') {
      e.preventDefault();
      if (this.balls.some((b) => b.stuckToPaddle)) {
        this.launchStuckBalls();
      } else {
        this.triggerThunderBlessing();
      }
    } else if ((e.code === 'KeyE' || e.code === 'Enter') && this.status === 'playing') {
      this.triggerThunderBlessing();
    } else if (
      (e.code === 'KeyP' || e.code === 'Escape') &&
      (this.status === 'playing' || this.status === 'paused')
    ) {
      this.togglePause();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.code);
  };

  private bindInput(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('resize', this.handleResize);

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.status !== 'playing') return;
      soundEngine.unlock();
      if (this.boss && !this.stageClear.isActive()) {
        const expectedMode = this.boss.isFinalBoss ? 'final_boss' : 'sub_boss';
        if (soundEngine.getMusicMode() !== expectedMode) {
          SoundDirector.setMusicMode(
            expectedMode,
            this.boss.hp / Math.max(1, this.boss.maxHp)
          );
        }
      }
      const wx = this.clientToWorldX(e.clientX);
      const wy = this.clientToWorldY(e.clientY);

      // During gameplay: tapping the blinking charged paddle unleashes its power!
      if (this.phaseStarted && !this.stageClear.blocksCombatInput()) {
        const chargeSpec = this.getPaddleChargeSpec();
        if (chargeSpec.hasPower && this.thunderCharge >= chargeSpec.chargeMax) {
          const onPaddle =
            wx >= this.paddle.x - this.paddle.width / 2 - 22 &&
            wx <= this.paddle.x + this.paddle.width / 2 + 22 &&
            wy >= this.paddle.y - 26 &&
            wy <= this.paddle.y + this.paddle.height + 48;
          if (onPaddle) {
            this.triggerThunderBlessing();
          }
        }
      }

      const stuckBall = this.balls.find((b) => b.stuckToPaddle);
      this.pointerStartedWithStuckBall = Boolean(stuckBall);
      this.pointerDownOnStuckBall = Boolean(
        !this.phaseStarted &&
          stuckBall &&
          Math.hypot(wx - stuckBall.x, wy - stuckBall.y) <= stuckBall.radius + 26
      );
      this.pointerDragDistance = 0;

      this.canvas.setPointerCapture(e.pointerId);
      this.pointerActive = true;
      this.pointerId = e.pointerId;
      this.lastPointerWorldX = wx;
      this.lastPointerWorldY = wy;
      this.lastMouseHoverWorldX = wx;
      // Ball is NEVER launched on pointerdown: user can drag to position the paddle first,
      // then tap-and-release (pointerup without drag) to launch the docked ball!
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.status !== 'playing') return;
      const wx = this.clientToWorldX(e.clientX);
      const wy = this.clientToWorldY(e.clientY);
      const halfW = this.paddle.width * 0.5;
      const minX = this.arenaBounds.getLeftWallX(this.paddle.y) + halfW + 4;
      const maxX = this.arenaBounds.getRightWallX(this.paddle.y) - halfW - 4;

      if (e.pointerType === 'mouse' && !this.pointerActive) {
        // Don't drift the paddle on passive mouse hover before launch; require active drag to aim pre-launch
        if (!this.phaseStarted) {
          this.lastMouseHoverWorldX = wx;
          return;
        }
        if (this.controlMode === 'direct') {
          if (this.paddleInversion.inverted) {
            const prev = this.lastMouseHoverWorldX ?? wx;
            this.paddle.targetX = computePaddleTargetWithInversion(
              this.paddle.targetX,
              (wx - prev) * 1.15,
              true,
              minX,
              maxX
            );
          } else {
            this.paddle.targetX = wx;
          }
        }
        this.lastMouseHoverWorldX = wx;
        return;
      }
      if (!this.pointerActive || e.pointerId !== this.pointerId) return;

      const stepDx = wx - this.lastPointerWorldX;
      const stepDy = wy - this.lastPointerWorldY;
      this.pointerDragDistance += Math.hypot(stepDx, stepDy);

      // Pure predictable drag movement (also works pre-launch so player can position the paddle & docked ball!)
      if (this.pointerDragDistance >= 6 && this.ballPickerOpen) {
        this.ballPickerOpen = false;
      }

      const rawDelta = stepDx * 1.18;
      if (this.paddleInversion.inverted) {
        // Inverted toggle mode: dragging right moves paddle left smoothly without teleporting!
        this.paddle.targetX = computePaddleTargetWithInversion(
          this.paddle.targetX,
          rawDelta,
          true,
          minX,
          maxX
        );
      } else {
        this.paddle.targetX = Math.max(minX, Math.min(maxX, this.paddle.targetX + rawDelta));
      }
      this.lastPointerWorldX = wx;
      this.lastPointerWorldY = wy;
      this.lastMouseHoverWorldX = wx;
    });

    this.canvas.addEventListener('pointerup', (e) => {
      if (e.pointerId !== this.pointerId) return;
      const wasTap = this.pointerDragDistance < 10;
      const startedWithStuck = this.pointerStartedWithStuckBall;
      const tappedStuckBall = this.pointerDownOnStuckBall;

      this.pointerActive = false;
      this.pointerId = null;
      this.pointerDragDistance = 0;
      this.pointerStartedWithStuckBall = false;
      this.pointerDownOnStuckBall = false;

      if (this.status !== 'playing' || !wasTap) return;

      // Tap-and-release directly on the resting ball before launch opens the orb selector
      if (!this.phaseStarted && tappedStuckBall) {
        if (this.callbacks.onBallTapPreLaunch) {
          soundEngine.playUiClick();
          this.callbacks.onBallTapPreLaunch();
        } else {
          this.cycleBall(1);
        }
        return;
      }

      // Clean tap-and-release anywhere else launches the docked ball from the positioned paddle!
      if (startedWithStuck && !this.ballPickerOpen && this.balls.some((b) => b.stuckToPaddle)) {
        this.launchStuckBalls();
      }
    });

    this.canvas.addEventListener('pointercancel', (e) => {
      if (e.pointerId === this.pointerId) {
        this.pointerActive = false;
        this.pointerId = null;
        this.pointerDragDistance = 0;
        this.pointerStartedWithStuckBall = false;
        this.pointerDownOnStuckBall = false;
      }
    });
  }
}
