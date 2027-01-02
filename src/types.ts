export type ScreenId = 'menu' | 'levels' | 'shop' | 'playing' | 'ranking' | 'settings' | 'abyss';

export type PaddleSkinId = 'classic' | 'thunder' | 'marduk' | 'solis' | 'fiery' | 'frost' | 'gold';

export type BallSkinId = 'steel' | 'storm' | 'marduk' | 'aethel' | 'fiery' | 'frost' | 'solar';

export type PowerId =
  | 'upg_multiball'
  | 'upg_expand'
  | 'upg_laser'
  | 'upg_fireball'
  | 'upg_shield'
  | 'upg_extralife'
  | 'upg_shrink'
  | 'upg_speedup'
  | 'upg_slow_paddle'
  | 'upg_mini_ball'
  | 'thunder_blessing'
  | 'storm_orb'
  | 'aegis_temper'
  | 'steel_orb'
  | 'storm_ward'
  | 'midas_magnet'
  | 'midas_crystals'
  | 'relic_duration'
  | 'start_shield';

export type ShopCategory = 'blessings' | 'gear' | 'casual';

export type GodThemeId =
  | 'greece'
  | 'mesopotamia'
  | 'aethel'
  | 'egypt'
  | 'mesoamerica'
  | 'norse'
  | 'yoruba';

export type StageEncounterKind = 'phase' | 'sub_boss' | 'final_boss';

export type PantheonAtmosphereId =
  | 'olympus_storm'
  | 'ziggurat_embers'
  | 'astral_eclipse'
  | 'solar_sands'
  | 'jade_jungle_fire'
  | 'aurora_frost'
  | 'crimson_thunder';

export interface PantheonThemeConfig {
  bgHex: string;
  bgTop: string;
  bgBottom: string;
  accent: string;
  secondary: string;
  danger: string;
  brickGold: string;
  brickCyan: string;
  brickDanger: string;
  atmosphere: PantheonAtmosphereId;
}

export interface SubBossBlueprint {
  stageId: string;
  name: string;
  title: string;
  hp: number;
  accent: string;
  unlockReward?: string;
}

export interface PantheonBlockDef {
  blockIndex: number; // 1..5 (extensible to 6, 7... in future updates!)
  blockId: string;    // e.g. 'gre_b1'
  name: string;
  phaseRange: [number, number];
  subBoss?: SubBossBlueprint | null;
  stageIds: string[]; // 20 phases (+ optional subBoss, + finalBoss on last block)
}

export interface MapNodeDef {
  stageId: string;    // Stable save-safe string ID: 'gre_b1_01', 'gre_sub_01', 'gre_boss_final'
  levelId: number;    // 1..106 numeric index within pantheon
  blockIndex: number; // 1..5
  encounterKind: StageEncounterKind;
  tier: number;
  branch: 'main' | 'side' | 'sub_boss' | 'boss';
  x: number;          // 0..100 percent across map width
  y: number;          // pixels from top of block map canvas
  next: string[];     // Stable string stageIds
}

export type BrickKind = 'marble' | 'bronze' | 'obsidian' | 'explosive' | 'relic' | 'mirror';

export type PowerUpType =
  | 'multiball'   // Bola Tripla
  | 'expand'      // Barra Maior
  | 'laser'       // Tiros
  | 'fireball'    // Bola de Fogo
  | 'shield'      // Barreira
  | 'extralife'   // Vida Extra
  | 'shrink'      // Barra Menor
  | 'speedup'     // Bola Rápida
  | 'slow_paddle' // Barra Pesada
  | 'mini_ball';  // Bola Pequena

export interface PowerUpMeta {
  type: PowerUpType;
  name: string;
  short: string;
  color: string;
  glow: string;
  isCurse?: boolean;
  duration?: number;
}

export const POWERUP_META: Record<PowerUpType, PowerUpMeta> = {
  multiball: {
    type: 'multiball',
    name: 'Bola Tripla',
    short: 'x3',
    color: '#5ce1ff',
    glow: 'rgba(92, 225, 255, 0.75)',
  },
  expand: {
    type: 'expand',
    name: 'Barra Maior',
    short: '◄►',
    color: '#4de896',
    glow: 'rgba(77, 232, 150, 0.75)',
    duration: 6,
  },
  laser: {
    type: 'laser',
    name: 'Tiros',
    short: '⚡',
    color: '#ffd94a',
    glow: 'rgba(255, 217, 74, 0.85)',
    duration: 4.0,
  },
  fireball: {
    type: 'fireball',
    name: 'Bola de Fogo',
    short: '🔥',
    color: '#ff7b33',
    glow: 'rgba(255, 123, 51, 0.85)',
    duration: 4.5,
  },
  shield: {
    type: 'shield',
    name: 'Barreira',
    short: '🛡',
    color: '#7aa8ff',
    glow: 'rgba(122, 168, 255, 0.85)',
    duration: 5,
  },
  extralife: {
    type: 'extralife',
    name: 'Vida Extra',
    short: '♥',
    color: '#ff5277',
    glow: 'rgba(255, 82, 119, 0.85)',
  },
  shrink: {
    type: 'shrink',
    name: 'Barra Menor',
    short: '►◄',
    color: '#c95bff',
    glow: 'rgba(201, 91, 255, 0.75)',
    isCurse: true,
    duration: 9,
  },
  speedup: {
    type: 'speedup',
    name: 'Bola Rápida',
    short: '»',
    color: '#ff5252',
    glow: 'rgba(255, 82, 82, 0.8)',
    isCurse: true,
    duration: 8.5,
  },
  slow_paddle: {
    type: 'slow_paddle',
    name: 'Barra Pesada',
    short: '⚓',
    color: '#b57cff',
    glow: 'rgba(181, 124, 255, 0.78)',
    isCurse: true,
    duration: 8,
  },
  mini_ball: {
    type: 'mini_ball',
    name: 'Bola Pequena',
    short: '◦',
    color: '#e066ff',
    glow: 'rgba(224, 102, 255, 0.78)',
    isCurse: true,
    duration: 9.5,
  },
};

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  speed: number;
  stuckToPaddle: boolean;
  stuckOffset: number;
  fireball: boolean;
  trail: Array<{ x: number; y: number }>;
}

export interface Paddle {
  x: number; // center x
  y: number; // top y
  width: number;
  baseWidth: number;
  height: number;
  targetX: number;
  laserActive: boolean;
  laserCooldown: number;
  hitFlash: number;
  stunTimer: number;
  invulnTimer: number;
}

export type BrickSizeVariant = '1x1' | '2x1' | '2x2';
export type DirectionalShieldSide = 'top' | 'bottom' | 'left' | 'right';

export interface Brick {
  id: number;
  col: number;
  row: number;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: BrickKind;
  hp: number;
  maxHp: number;
  color: string;
  accent: string;
  points: number;
  hitFlash: number;
  hardenedCount?: number;
  hardenedFlash?: number;
  dropGuaranteed?: PowerUpType;
  /** Asymmetric brick size for Abyss mode (`1x1`, `2x1` Runic Monolith, `2x2` Resonance Core) */
  brickSize?: BrickSizeVariant;
  /** Directional energy shield side (Abyss 6:00+): deflects direct hits from that face */
  directionalShield?: DirectionalShieldSide;
}

export type LootKind =
  | 'drachma'
  | 'ether'
  | 'abyss_amber'
  | 'abyss_ingot'
  | 'abyss_chalice'
  | 'abyss_crown';

export interface LootDrop {
  id: number;
  kind: LootKind;
  amount: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  spin: number;
  radius: number;
  pullDelay?: number;
}

export interface PowerUpItem {
  id: number;
  type: PowerUpType;
  x: number;
  y: number;
  vx?: number;
  vy: number;
  radius: number;
  pulse: number;
  isGreedDrop?: boolean;
}

export interface LaserBolt {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  damage: number;
  kind: 'paddle_laser' | 'orb_lightning';
  pulse: number;
  trail: Array<{ x: number; y: number }>;
  bouncesRemaining?: number;
  waterDamped?: boolean;
  reflected?: boolean;
}

export type BossKind =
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
  | 'sub_boss';

export type BossCinematicTheme =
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
  | 'sub_boss';

export interface BossConfig {
  kind: BossKind;
  name: string;
  subtitle: string;
  hp: number;
  accentColor: string;
  isFinalBoss: boolean;
  portraitImage?: string;
  cinematicTheme?: BossCinematicTheme;
  introDialogues?: BossDialogueLine[];
  defeatDialogues?: BossDialogueLine[];
}

export interface BossOrbShield {
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
}

export type IrisStateName = 'idle' | 'refraction_wall_active' | 'defeated';

export interface IrisLayoutZones {
  irisTop: number;
  irisBottom: number;
  gapTop: number;
  gapBottom: number;
  blocksTop: number;
  blocksBottom: number;
  paddleTop: number;
  paddleBottom: number;
  minGap: number;
}

export interface IrisSegment {
  index: number;
  label: string;
  hp: number;
  maxHp: number;
  color: string;
}

export interface IrisConcaveArcGeometry {
  centerX: number;
  centerY: number;
  radius: number;
  startAngle: number;
  endAngle: number;
  halfSpanRad: number;
  bandThickness: number;
  topY: number;
  bottomY: number;
}

export interface IrisRefractionWall {
  y: number;
  thickness: number;
  horizontalMargin: number;
  arc: IrisConcaveArcGeometry;
  phase: 'inactive' | 'telegraph' | 'active';
  phaseTimer: number;
  phaseDuration: number;
  deflectDeg: number;
  minDeflectDeg: number;
  maxDeflectDeg: number;
  angleStepIndex: number;
  pulse: number;
  lastCrossX: number | null;
  lastCrossY: number | null;
  lastCrossFlash: number;
  ballCooldowns: Record<number, number>;
}

export interface IrisBossState {
  fsmState: IrisStateName;
  stateTimer: number;
  activeSegmentIndex: number;
  segments: IrisSegment[];
  zones: IrisLayoutZones;
  anchorX: number;
  anchorY: number;
  refractionWall: IrisRefractionWall;
}

export type HadesStateName = 'idle' | 'rift_telegraph' | 'rift_active' | 'defeated';

export interface HadesLayoutZones {
  hadesTop: number;
  hadesBottom: number;
  gapTop: number;
  gapBottom: number;
  blocksTop: number;
  blocksBottom: number;
  paddleTop: number;
  paddleBottom: number;
  minGap: number;
}

export interface HadesSegment {
  index: number;
  label: string;
  hp: number;
  maxHp: number;
  color: string;
}

export interface HadesRiftNode {
  id: 'A' | 'B';
  x: number;
  y: number;
  radius: number;
}

export interface HadesRiftPair {
  riftA: HadesRiftNode;
  riftB: HadesRiftNode;
  pulse: number;
  teleportFlashA: number;
  teleportFlashB: number;
  ballCooldowns: Record<number, number>;
}

export interface HadesBossState {
  fsmState: HadesStateName;
  stateTimer: number;
  stateDuration: number;
  activeSegmentIndex: number;
  segments: HadesSegment[];
  zones: HadesLayoutZones;
  anchorX: number;
  anchorY: number;
  rifts: HadesRiftPair | null;
}

export type PoseidonStateName = 'established_tide' | 'tide_cleared' | 'defeated';

export interface PoseidonLayoutZones {
  poseidonTop: number;
  poseidonBottom: number;
  gapTop: number;
  gapBottom: number;
  blocksTop: number;
  blocksBottom: number;
  paddleTop: number;
  paddleBottom: number;
  minGap: number;
}

export interface PoseidonSegment {
  index: number;
  label: string;
  hp: number;
  maxHp: number;
  color: string;
}

export interface PoseidonBossState {
  fsmState: PoseidonStateName;
  activeSegmentIndex: number;
  segments: PoseidonSegment[];
  zones: PoseidonLayoutZones;
  anchorX: number;
  anchorY: number;
  /** Resting low-tide baseline screen-Y (water never recedes below this floor) */
  baseWaterY: number;
  /** Maximum water elevation ceiling screen-Y (smallest Y, clamped safely below blocksZone) */
  maxWaterY: number;
  /** Current live water surface screen-Y (preserved across life loss / respawn / 30s ad revive) */
  currentWaterY: number;
  /** Fixed established target surface Y (ZERO continuous passive rise; reduced by valid hits until cleared!) */
  targetWaterY: number;
  recedeTargetY: number | null;
  continuousRise: boolean;
  constantRiseSpeed: number;
  establishedRisePx: number;
  brickHitReducePx: number;
  bossHitReducePx: number;
  blockBreakRecede: number;
  bossHitRecede: number;
  reestablishCooldown: number;
  shieldCouplingRatio: number;
  resetOnLifeLost: boolean;
  riseSmoothSpeed: number;
  recedeSmoothSpeed: number;
  /** Critically damped spring vertical velocity (px/s) for snap-free water motion */
  waterVelocityY: number;
  smoothTimeRiseSec: number;
  smoothTimeRecedeSec: number;
  /** Damped surface wave swell amplitude (px) */
  waveAmplitude: number;
  waveAmplitudeVel: number;
  recedePulse: number;
  wavePhase: number;
}

export interface PersistentPoolTideState {
  /** Resting low-tide baseline screen-Y below the Aegis */
  baseWaterY: number;
  /** Maximum water elevation ceiling screen-Y in subsequent phases (never invades blocksZone) */
  maxWaterY: number;
  /** Minimum safe paddle top-Y below blocksZone */
  minSafePaddleY: number;
  /** Current live water surface screen-Y (established fixed level; ZERO continuous rise; eliminated by valid hits!) */
  currentWaterY: number;
  /** Target fixed surface screen-Y (reduced on valid hits to bricks/sub-boss/boss until baseWaterY!) */
  targetWaterY: number;
  continuousRise: boolean;
  establishedRisePx: number;
  subsequentStepRise: number;
  brickHitReducePx: number;
  bossHitReducePx: number;
  blockBreakRecede: number;
  shieldCouplingRatio: number;
  resetOnLifeLost: boolean;
  riseSmoothSpeed: number;
  recedeSmoothSpeed: number;
  /** Critically damped spring vertical velocity (px/s) for snap-free water motion */
  waterVelocityY: number;
  smoothTimeRiseSec: number;
  smoothTimeRecedeSec: number;
  /** Damped surface wave swell amplitude (px) */
  waveAmplitude: number;
  waveAmplitudeVel: number;
  recedePulse: number;
  surgePulse: number;
  telegraphActive: boolean;
  telegraphProgress: number;
}

export type AthenaStateName = 'idle' | 'shield_telegraph' | 'shield_active' | 'defeated';

export interface AthenaLayoutZones {
  athenaTop: number;
  athenaBottom: number;
  gapTop: number;
  gapBottom: number;
  blocksTop: number;
  blocksBottom: number;
  paddleTop: number;
  paddleBottom: number;
  minGap: number;
}

export interface AthenaSegment {
  index: number;
  label: string;
  hp: number;
  maxHp: number;
  color: string;
}

export interface AthenaRefAssetsSlot {
  slotId: string;
  battleSpritePath: string | null;
  portraitImagePath: string | null;
  fallbackMode: 'procedural_aegis_crest';
  referenceAssetCount: number;
}

export type AthenaShieldOrientation = 'ORIENTATION_CONVEX_UP' | 'ORIENTATION_CONVEX_DOWN';

export interface AthenaShieldRuntime {
  x: number;
  anchorX: number;
  /** Vertical midpoint of the shield's bounding box */
  y: number;
  /** Screen-Y of the elevated left/right wing tips (top of downward-curving belly chord) */
  yBase: number;
  /** Total horizontal span (60%..78% of arena width) */
  width: number;
  /** Structural height of the domed shield sprite */
  height: number;
  thickness: number;
  /** Random vertical orientation: dome facing up or dome facing down */
  orientation: AthenaShieldOrientation;
  /** Downward convex belly sagitta */
  bellyDepth: number;
  archHeight: number;
  /** Exact bounding box vertical extents for load-time anti-overlap checks */
  topY: number;
  bottomY: number;
  driftAmplitudePx: number;
  driftSpeedRad: number;
  driftPhase: number;
  positionIndex: number;
  unbreakable: true;
  fullRepulsion: true;
  hitFlash: number;
  lastHitX: number | null;
  lastHitY: number | null;
  contactDebounceByBall: Record<number, number>;
}

export interface AthenaBossState {
  fsmState: AthenaStateName;
  stateTimer: number;
  stateDuration: number;
  activeSegmentIndex: number;
  segments: AthenaSegment[];
  zones: AthenaLayoutZones;
  anchorX: number;
  anchorY: number;
  shield: AthenaShieldRuntime | null;
  nextPositionIndex: number;
  refAssets: AthenaRefAssetsSlot;
}

export type MesopotamiaSubBossKind = 'pazuzu' | 'ishtar' | 'gilgamesh' | 'tiamat';

export type MesopotamiaSubBossFsmState = 'idle' | 'telegraph' | 'active' | 'defeated';

export interface MesopotamiaLayoutZones {
  bossTop: number;
  bossBottom: number;
  gapTop: number;
  gapBottom: number;
  blocksTop: number;
  blocksBottom: number;
  paddleTop: number;
  paddleBottom: number;
  minGap: number;
}

export interface MesopotamiaSegment {
  index: number;
  label: string;
  hp: number;
  maxHp: number;
  color: string;
}

export interface DesertGaleRuntime {
  y: number;
  thickness: number;
  direction: -1 | 1;
  accelX: number;
  accelYBias: number;
  carryDurationSec: number;
  maxSpeedScale: number;
  minVerticalVelocityRatio: number;
  pulse: number;
  /** Per-body lingering sandstorm carry timers (seconds) so gusts carry the orb longer */
  bodyCarryTimers: Record<number, number>;
}

export interface IshtarStarRuntime {
  x: number;
  y: number;
  /** Outer radial gravitational pull boundary */
  gravityRadius: number;
  influenceRadius: number;
  /** Compact inner slingshot core (accelerates/slingshots — ZERO rigid collision!) */
  slingshotCoreRadius: number;
  coreRadius: number;
  rigidCollision: false;
  pullStrength: number;
  swirlStrength: number;
  slingshotBoostScale: number;
  slingshotCooldownSec: number;
  swirlDir: -1 | 1;
  minVerticalVelocityRatio: number;
  pulse: number;
  hitFlash: number;
  slingshotCooldowns: Record<number, number>;
}

export interface UrukChainsCaptureEntry {
  ballId: number;
  remainingSec: number;
  holdDurationSec: number;
  launchVx: number;
  launchVy: number;
  launchSpeed: number;
}

export interface UrukChainsRuntime {
  x: number;
  y: number;
  arenaWidth: number;
  leftAnchorY: number;
  rightAnchorY: number;
  chainSagPx: number;
  chainHitThickness: number;
  contactDebounceSec: number;
  captureRadius: number;
  holdDurationSec: number;
  launchBoostScale: number;
  reentryCooldownSec: number;
  pulse: number;
  hitFlash: number;
  /** Damped catenary sway spring for physical chain reaction on impacts */
  swayOffset: number;
  swayVelocity: number;
  tensionPulse: number;
  capturedBalls: Record<number, UrukChainsCaptureEntry>;
  ballCooldowns: Record<number, number>;
  contactDebounceByBody: Record<number, number>;
}

export type WallSlidePhase = 'inactive' | 'entering' | 'holding' | 'retracting';

export interface ChaosWallsRuntime {
  globalFullHeight: boolean;
  /** Strictly true from frame 1 of entry through full retraction until dismantled at 0px */
  activeSolid: boolean;
  wallState: WallSlidePhase;
  topY: number;
  bottomY: number;
  /** Full-height global inset (clamped safely against active bricks) */
  currentInsetPx: number;
  targetInsetPx: number;
  insetVelocity: number;
  /** Lower-corridor bastion inset (always reaches dramatic narrowing below blocks if outer bricks remain) */
  lowerInsetPx: number;
  targetLowerInsetPx: number;
  lowerInsetVelocity: number;
  stepTransitionY: number;
  maxInsetPx: number;
  smoothTimeSec: number;
  maxSlideSpeed: number;
  pulse: number;
  hitFlashLeft: number;
  hitFlashRight: number;
}

export interface OrbitalWindowRuntime {
  y: number;
  halfHeight: number;
  thickness: number;
  reentryCooldownSec: number;
  bodyCooldowns: Record<number, number>;
  warpFlashLeft: number;
  warpFlashRight: number;
  pulse: number;
}

export interface StagedRefractionPrism {
  x: number;
  y: number;
  radius: number;
  flash: number;
}

export interface StagedRefractionPendingPulse {
  id: number;
  targetKind: 'brick' | 'boss';
  fromX: number;
  fromY: number;
  toBrickId: number | null;
  toX: number;
  toY: number;
  delayRemaining: number;
  totalDelay: number;
  color: string;
}

export interface StagedRefractionBeam {
  targetKind: 'brick' | 'boss';
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface StagedRefractionRuntime {
  prisms: StagedRefractionPrism[];
  pendingPulses: StagedRefractionPendingPulse[];
  activeBeams: StagedRefractionBeam[];
  triggerCooldownByBrick: Record<number, number>;
  bossCooldown: number;
  nextPulseId: number;
  pulse: number;
}

export interface MagneticRailNode {
  id: number;
  x: number;
  y: number;
  polarity: 'north' | 'south';
  radius: number;
  pullAccel: number;
  flash: number;
}

export interface MagneticRailRuntime {
  nodes: MagneticRailNode[];
  minVerticalVelocityRatio: number;
  pulse: number;
}

export interface VisibilityPingWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
}

export interface EclipseZone {
  id: number;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  radius: number;
  phaseOffset: number;
  openFactor: number;
  rimRipple: number;
  rippleAngle: number;
  containedBallIds: Record<number, boolean>;
}

export interface VisibilityEclipseRuntime {
  eclipseIntensity: number;
  targetIntensity: number;
  penumbraMinAlpha: number;
  zones: EclipseZone[];
  fadeEdgePx: number;
  pings: VisibilityPingWave[];
  pingTimer: number;
  pingIntervalSec: number;
  pingMaxRadius: number;
  pingDurationSec: number;
  smoothLerpRate: number;
  pulse: number;
}

export type CrownClockPhase = 'solar' | 'umbra';

export interface CrownClockRuntime {
  fsmState: 'idle' | 'telegraph' | 'active';
  phase: CrownClockPhase;
  clockAngle: number;
  timer: number;
  duration: number;
  pulse: number;
  shiftFlash: number;
  brickStates: Record<number, CrownClockPhase>;
  umbraShieldedHits: Record<number, boolean>;
}

export interface MesopotamiaSubBossState {
  kind: MesopotamiaSubBossKind;
  aethelKind?: 'vaelen' | 'soryn' | 'kaelor' | 'nyra';
  fsmState: MesopotamiaSubBossFsmState;
  stateTimer: number;
  stateDuration: number;
  activeSegmentIndex: number;
  segments: MesopotamiaSegment[];
  zones: MesopotamiaLayoutZones;
  anchorX: number;
  anchorY: number;
  cycleIndex: number;
  desertGale: DesertGaleRuntime | null;
  ishtarStar: IshtarStarRuntime | null;
  urukChains: UrukChainsRuntime | null;
  chaosWalls: ChaosWallsRuntime | null;
  orbitalWindow?: OrbitalWindowRuntime | null;
  stagedRefraction?: StagedRefractionRuntime | null;
  magneticRail?: MagneticRailRuntime | null;
  visibilityEclipse?: VisibilityEclipseRuntime | null;
}

export type ArenaReorgStateName = 'idle' | 'telegraph' | 'transitioning';
export type ArenaReorgMode =
  | 'random_shuffle'
  | 'column_shift'
  | 'mirror_swap'
  | 'formation_reconfigure'
  | 'marduk_self_protect';

export interface ArenaReorgRenderTarget {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  width: number;
  height: number;
}

export interface ArenaReorgRenderState {
  phase: 'telegraph' | 'transitioning';
  mode: ArenaReorgMode;
  progress: number;
  pulse: number;
  targets: ArenaReorgRenderTarget[];
}

export interface PaddleInversionState {
  inverted: boolean;
  toggleCount: number;
  flashTimer: number;
  flashDuration: number;
  lastToggleLabel: 'NORMAL' | 'INVERTIDO';
}

export type DestinyProximityTier =
  | 'dormant'
  | 'whisper'
  | 'stirring'
  | 'converging'
  | 'imminent';

export interface DestinyProximityState {
  visible: boolean;
  progress: number; // 0..1 scaling smoothly toward final boss
  tier: DestinyProximityTier;
  activeRunes: number;
  totalRunes: number;
  pulseSpeed: number;
  glowAlpha: number;
  microTremorPx: number;
  label: string;
}

export interface MardukConvergenceRenderState {
  active: boolean;
  progress: number;
  flashRatio: number;
  originX: number;
  originY: number;
  trails: Array<{ fromX: number; fromY: number; toX: number; toY: number }>;
}

export interface BottomReversalFlash {
  x: number;
  y: number;
  timer: number;
  duration: number;
}

export interface Boss {
  kind: BossKind;
  name: string;
  subtitle: string;
  accentColor: string;
  isFinalBoss: boolean;
  irisState?: IrisBossState;
  hadesState?: HadesBossState;
  poseidonState?: PoseidonBossState;
  athenaState?: AthenaBossState;
  mesopotamiaState?: MesopotamiaSubBossState;
  crownClockState?: CrownClockRuntime;
  x: number;
  y: number;
  baseY: number;
  width: number;
  height: number;
  vx: number;
  targetVx: number;
  tilt: number;
  recoilX: number;
  recoilY: number;
  chargeProgress: number; // 0..1 attack telegraph glow
  hp: number;
  maxHp: number;
  phase: 1 | 2;
  attackTimer: number;
  summonTimer: number;
  hitFlash: number;
  pulse: number;
  /** Short hit-stop & per-ball contact debounce to enforce 1 single solid hit per pass */
  hitStopTimer: number;
  segmentInvulnTimer: number;
  contactDebounceByBall: Record<number, number>;
  shields: BossOrbShield[];
}

export interface BossProjectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  kind:
    | 'lightning_javelin'
    | 'forked_bolt'
    | 'solar_ember'
    | 'cuneiform_flame'
    | 'destiny_tablet';
  pulse: number;
  trail: Array<{ x: number; y: number }>;
}

export interface ZeusHazardConfig {
  /** Seconds between lightning strikes */
  intervalMin: number;
  intervalMax: number;
  /** Telegraph warning time before the bolt strikes */
  warningDuration: number;
  /** Width of the lightning danger beam */
  boltWidth: number;
  /** Stun duration (seconds) when lightning hits the paddle */
  stunDuration: number;
  /** Probability (0..1) of a double-bolt storm salvo */
  doubleChance: number;
  /** Probability (0..1) to bias target near player's current paddle X */
  aimBias: number;
}

export interface SkyLightningStrike {
  id: number;
  x: number;
  width: number;
  state: 'warning' | 'striking' | 'fading';
  timer: number;
  warningDuration: number;
  strikeDuration: number;
  hasHitPaddle: boolean;
  seed: number;
  segments: Array<{ x: number; y: number }>;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'shard' | 'spark';
  rotation: number;
  vr: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface LightningArc {
  points: Array<{ x: number; y: number }>;
  branches: Array<Array<{ x: number; y: number }>>;
  color: string;
  glowColor: string;
  life: number;
  maxLife: number;
  width: number;
  seed: number;
  endX: number;
  endY: number;
}

export interface ActiveEffect {
  type: PowerUpType;
  remaining: number;
  duration: number;
}

export interface LevelDef {
  stageId: string; // Save-safe modular ID: 'gre_b1_01', 'gre_sub_01', 'gre_boss_final'
  id: number;      // 1..106 numeric order within pantheon
  blockIndex: number; // 1..5
  phaseNumber?: number; // 1..100 for standard phases
  encounterKind: StageEncounterKind;
  worldId: GodThemeId;
  name: string;
  subtitle: string;
  palette: {
    skyTop: string;
    skyMid: string;
    skyBottom: string;
    glow: string;
    cloud: string;
    pillar: string;
  };
  ballSpeed: number;
  dropChance: number;
  maxDrops: number;
  starThresholds: [number, number, number];
  zeusHazard: ZeusHazardConfig | null;
  boss?: BossConfig;
  /**
   * 12 columns per row.
   * '.' = empty
   * 'G' = gold marble (1hp)
   * 'A' = azure sky marble (1hp)
   * 'W' = ivory olympus marble (1hp)
   * 'C' = crimson thunder marble (1hp)
   * 'V' = violet storm marble (1hp)
   * 'B' = bronze reinforced (2hp)
   * 'H' = heavy granite (3hp)
   * 'O' = obsidian indestructible
   * 'X' = explosive amphora (1hp, 3x3 blast)
   * 'R' = relic brick (2hp, guaranteed power-up)
   */
  layout: string[];
}

export interface BossDialogueLine {
  speaker: string;
  title: string;
  text: string;
}

export interface WorldDef {
  id: GodThemeId;
  order: number;
  waveType: 'high_fame' | 'niche_discovery';
  fameTier: string;
  role: string;
  name: string;
  shortName: string;
  godName: string;
  finalBossId: string;
  finalBossName: string;
  finalBossTitle: string;
  title: string;
  description: string;
  hazardSummary: string;
  accentColor: string;
  playable: boolean;
  unlockAfterWorldId?: GodThemeId;
  arenaImage: string;
  portraitImage: string;
  mapBgImage: string;
  backdropImage?: string;
  theme: PantheonThemeConfig;
  blocks: PantheonBlockDef[];
  mapHeight: number;
  introDialogues: BossDialogueLine[];
  defeatDialogues: BossDialogueLine[];
  mapNodes: MapNodeDef[];
  levels: LevelDef[];
}

export interface LevelProgress {
  completed: boolean;
  stars: number;
  bestScore: number;
}

export interface HighScoreEntry {
  id: string;
  name: string;
  score: number;
  worldName: string;
  levelReached: number;
  date: string;
}

export interface GameSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  hapticsEnabled: boolean;
  controlMode: 'direct' | 'relative';
  unlockAllLevels: boolean;
  developerMode?: boolean;
}

export type SubBossPowerId =
  | 'iris_refraction_wall'
  | 'hades_styx_crossing'
  | 'apollo_solar_drift'
  | 'athena_shield'
  | 'poseidon_tidal_surge'
  | 'pazuzu_desert_gale'
  | 'ishtar_star_gravity'
  | 'gilgamesh_uruk_chains'
  | 'tiamat_chaos_walls'
  | 'vaelen_orbital_narrow'
  | 'soryn_prism_lens'
  | 'kaelor_ether_pendulum'
  | 'nyra_ash_tide';

export interface OccasionalTriggerConfig {
  scaleByPhaseNumber: boolean;
  selectionMode?: 'uniform_random_anti_back_to_back';
  backToBackPenaltyWeight?: number;
  finalBossPowerFrequencyScale?: number;
  initialGraceSec: number;
  minIntervalSec: number;
  maxIntervalSec: number;
  recheckOnSkipSec: number;
  triggerProbability: number;
  globalCooldownSec: number;
  perPowerCooldownSec: number;
  telegraphDurationSec: number;
  activeDurationSec: number;
  maxSimultaneousPowers: number;
}

export interface SubBossPowerDef {
  id: SubBossPowerId;
  pantheonId: GodThemeId;
  sourceSubBossStageId: string;
  unlockAfterBlockIndex: number;
  name: string;
  icon: string;
  accent: string;
  secondaryAccent: string;
  yRatio: number;
  thickness?: number;
  deflectDeg?: number;
  width?: number;
  height?: number;
  driftSpeed?: number;
  curveDegPerSec?: number;
  pillarWidth?: number;
  pillarHeight?: number;
  maxWaterY?: number;
  subsequentMaxWaterY?: number;
  subsequentStepRise?: number;
  blockBreakRecede?: number;
  shieldCouplingRatio?: number;
  resetOnLifeLost?: boolean;
}

export interface PantheonPowerPoolState {
  pantheonId: GodThemeId;
  unlockedPowerIds: SubBossPowerId[];
  recentHistory: SubBossPowerId[];
  cooldowns: Partial<Record<SubBossPowerId, number>>;
  occasionalTriggerConfig: OccasionalTriggerConfig;
}

export interface ActivePoolPowerRuntime {
  id: SubBossPowerId;
  name: string;
  icon: string;
  accent: string;
  secondaryAccent: string;
  phase: 'telegraph' | 'active';
  timer: number;
  duration: number;
  y: number;
  thickness: number;
  deflectDeg: number;
  direction: -1 | 1;
  mirrorX: number;
  mirrorWidth: number;
  mirrorHeight: number;
  mirrorVx: number;
  pillarWidth: number;
  pillarHeight: number;
  rifts?: HadesRiftPair | null;
  concaveArc?: IrisConcaveArcGeometry | null;
  athenaShield?: AthenaShieldRuntime | null;
  desertGale?: DesertGaleRuntime | null;
  ishtarStar?: IshtarStarRuntime | null;
  urukChains?: UrukChainsRuntime | null;
  chaosWalls?: ChaosWallsRuntime | null;
  orbitalWindow?: OrbitalWindowRuntime | null;
  stagedRefraction?: StagedRefractionRuntime | null;
  magneticRail?: MagneticRailRuntime | null;
  visibilityEclipse?: VisibilityEclipseRuntime | null;
  waterY?: number;
  startWaterY?: number;
  peakWaterY?: number;
  shieldCouplingRatio?: number;
  pulse: number;
  lastCrossX: number | null;
  lastCrossY?: number | null;
  lastCrossFlash: number;
  ballCooldowns: Record<number, number>;
}

export interface AbyssRunRecord {
  depthMeters: number;
  durationSec: number;
  bossesDefeated: number;
  drachmasEarned: number;
  goldMultiplier: number;
  timestamp: string;
}

export interface AbyssStatsSummary {
  totalRuns: number;
  bestDepthMeters: number;
  totalDepthMeters: number;
  bestDurationSec: number;
  totalDurationSec: number;
  bestBossesInRun: number;
  totalBossesDefeated: number;
  bestDrachmasInRun: number;
  totalDrachmasEarned: number;
  recentRuns: AbyssRunRecord[];
}

export interface SaveData {
  schemaVersion: string;
  /** One-time economy migration stamp used to zero legacy test balances across all profiles */
  economyResetVersion?: string;
  unlockedByWorld: Partial<Record<GodThemeId, number>>;
  /** Save-safe progress indexed by stable string stageId (e.g. 'gre_b1_01', 'gre_sub_iris', 'gre_boss_final') */
  stages: Record<string, LevelProgress>;
  /** Legacy compatibility mirror */
  levels: Record<string, LevelProgress>;
  /** Cumulative defeated Sub-Boss superpower pools scoped per Pantheon */
  pantheonPowerPools: Partial<Record<GodThemeId, PantheonPowerPoolState>>;
  seenDomainIntros: Partial<Record<GodThemeId, boolean>>;
  drachmas: number; // Unified mythological treasury (Dracma = 1, Cristal de Éter = 10)
  powerLevels: Record<PowerId, number>;
  /** Strict 1-Paddle + 1-Orb loadout levels (Lv. 1..10 per piece) */
  paddleLevels: Record<PaddleSkinId, number>;
  orbLevels: Record<BallSkinId, number>;
  selectedPaddle: PaddleSkinId;
  selectedBall: BallSkinId;
  highScores: HighScoreEntry[];
  abyssBestWaveByTier?: Record<number, number>;
  abyssStats?: AbyssStatsSummary;
  /** Persistent campaign lives carried across stages (absolute cap MAX_LIVES = 3, isolated from Abyss!) */
  persistentLives?: number;
  /** Epoch ms timestamp anchoring passive campaign life regeneration (null when at 3/3) */
  lastLifeRegenAt?: number | null;
  /** Queued +1 bonus life awarded by completing a stage life goal (0 or 1) */
  pendingBonusLife?: number;
  /** Whether the latest completed campaign stage earned a +1 life goal */
  lifeGoalEarned?: boolean;
  /** Human-readable label for the latest life goal earned */
  lifeGoalReason?: string | null;
  settings: GameSettings;
}

export interface HudSnapshot {
  score: number;
  lives: number;
  runLoot: number; // Sacola da fase (acumulado de moedas +1 e cristais +10)
  worldId: GodThemeId;
  worldName: string;
  stageId: string;
  levelId: number;
  blockIndex: number;
  encounterKind: StageEncounterKind;
  totalLevels: number;
  levelName: string;
  combo: number;
  hazardActive: boolean;
  hazardWarningActive: boolean;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  preLaunch: boolean;
  selectedPaddle: PaddleSkinId;
  selectedBall: BallSkinId;
  paddleHasPower: boolean;
  paddlePowerName: string;
  paddlePowerAccent: string;
  paddleControlInverted?: boolean;
  thunderLevel: number;
  thunderCharge: number;
  thunderChargeMax: number;
  activeEffects: ActiveEffect[];
  activePoolPower: {
    id: SubBossPowerId;
    name: string;
    icon: string;
    accent: string;
    phase: 'telegraph' | 'active';
    remaining: number;
    duration: number;
  } | null;
  poolPowerCount: number;
  paused: boolean;
  status: 'playing' | 'paused' | 'level_complete' | 'game_over' | 'campaign_victory';
  earnedStars: number;
  bricksRemaining: number;
  abyssActive?: boolean;
  abyssTier?: number;
  abyssTierName?: string;
  abyssDepthMeters?: number;
  abyssElapsedSec?: number;
  abyssBossesDefeated?: number;
  abyssDualBossActive?: boolean;
  abyssSecondaryBossName?: string | null;
  abyssSecondaryBossHp?: number;
  abyssSecondaryBossMaxHp?: number;
  abyssBossActive?: boolean;
  abyssPaused?: boolean;
  abyssCrushed?: boolean;
  abyssGoldMultiplier?: number;
  abyssGoldenFeverSec?: number;
  abyssCleanRush?: boolean;
  abyssDangerAlert?: boolean;
  abyssUnlockedBossCount?: number;
}
