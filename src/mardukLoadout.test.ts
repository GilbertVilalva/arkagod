import { SoundDirector, SoundDirectorCore } from './audio';
import {
  BALL_SKINS,
  canPaddleExpand,
  computeEffectivePaddleGeometry,
  FIXED_PADDLE_HEIGHT,
  getBallSkin,
  getOrbScaledStats,
  getPaddleScaledStats,
  getPaddleSkin,
  isBossPaddle,
  isOrbUnlocked,
  isPaddleUnlocked,
  MAX_LOADOUT_LEVEL,
  PADDLE_SKINS,
} from './loadout';
import {
  BOSS_LOADOUT_PRESETS,
  evaluateBottomLineReversal,
  getMardukOrbParams,
  getMardukPaddleParams,
  MardukConvergenceController,
} from './mardukLoadout';
import {
  DROP_UPGRADES,
  getExpandUpgradeParams,
  getFireballUpgradeParams,
  getLaserUpgradeParams,
  getMiniBallUpgradeParams,
  getShieldUpgradeParams,
  getShrinkUpgradeParams,
  getSlowPaddleUpgradeParams,
  getSpeedupUpgradeParams,
} from './powers';
import { upgradeOrbLevel, upgradePaddleLevel } from './storage';
import { POWERUP_META, type Ball, type Brick, type PowerUpType, type SaveData } from './types';

function assert(cond: boolean, message: string): void {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function makeTestSave(completedStages: string[]): SaveData {
  const stages: SaveData['stages'] = {};
  for (const id of completedStages) {
    stages[id] = { completed: true, stars: 3, bestScore: 6000 };
  }
  return {
    schemaVersion: '3.0.0',
    unlockedByWorld: {},
    stages,
    levels: {},
    pantheonPowerPools: {},
    seenDomainIntros: {},
    drachmas: 99999,
    powerLevels: {} as SaveData['powerLevels'],
    paddleLevels: { classic: 0, thunder: 0, marduk: 0, solis: 0, fiery: 0, frost: 0, gold: 0 },
    orbLevels: { steel: 0, storm: 0, marduk: 0, aethel: 0, fiery: 0, frost: 0, solar: 0 },
    selectedPaddle: 'classic',
    selectedBall: 'steel',
    highScores: [],
    settings: {
      soundEnabled: true,
      musicEnabled: true,
      hapticsEnabled: true,
      controlMode: 'direct',
      unlockAllLevels: false,
    },
  };
}

export function runMardukLoadoutTests(): { passed: number; summary: string[] } {
  const summary: string[] = [];

  // 1) Unified Classical Silhouette Presets, Curated Shop Catalog & Unlock after defeating mes_boss_final
  {
    assert(
      PADDLE_SKINS.map((p) => p.id).join(',') === 'classic,thunder,marduk,solis',
      'Shop Paddles catalog must contain classic, thunder (Zeus), marduk, and solis (Aethel)'
    );
    assert(
      BALL_SKINS.map((b) => b.id).join(',') === 'steel,storm,marduk,aethel',
      'Shop Balls catalog must contain steel (Clássica), storm (Trovão), marduk, and aethel'
    );
    assert(
      BOSS_LOADOUT_PRESETS.classic_paddle_ref.silhouette === 'classical_v_notch' &&
        BOSS_LOADOUT_PRESETS.zeus_paddle_ref.silhouette === 'classical_v_notch' &&
        BOSS_LOADOUT_PRESETS.marduk_paddle_theme.silhouette === 'classical_v_notch',
      'Classic, Zeus (Trovão), and Marduk paddles must share the classical_v_notch silhouette'
    );
    const zeusSkin = getPaddleSkin('thunder');
    const mardukSkin = getPaddleSkin('marduk');
    const mardukOrb = getBallSkin('marduk');
    assert(
      zeusSkin.image === './assets/zeus-paddle-ref.jpg' && zeusSkin.assetId === 'zeus_paddle_ref',
      'Zeus/Trovão paddle must use classical zeus-paddle-ref.jpg sprite instead of neon SVG'
    );
    assert(
      mardukSkin.image === './assets/marduk-paddle-ref.jpg' && mardukSkin.assetId === 'marduk_paddle_theme',
      'Marduk paddle must use classical marduk-paddle-ref.jpg sprite'
    );
    assert(mardukOrb.assetId === 'marduk_orb_theme', 'Marduk orb must expose marduk_orb_theme preset');

    const beforeSave = makeTestSave(['gre_boss_final']);
    assert(!isPaddleUnlocked(beforeSave, 'marduk') && !isOrbUnlocked(beforeSave, 'marduk'), 'Marduk loadout must stay locked before defeating mes_boss_final');
    const afterSave = makeTestSave(['mes_boss_final']);
    assert(isPaddleUnlocked(afterSave, 'marduk') && isOrbUnlocked(afterSave, 'marduk'), 'Marduk paddle & orb must unlock after defeating mes_boss_final');

    assert(MAX_LOADOUT_LEVEL === 5, `MAX_LOADOUT_LEVEL must be 5 (0..5 scale), got ${MAX_LOADOUT_LEVEL}`);
    const p0 = getMardukPaddleParams(0);
    const p5 = getMardukPaddleParams(5);
    assert(p5.convergencePull > p0.convergencePull && p5.chargeRequired < p0.chargeRequired, 'Marduk paddle upgrades must scale convergencePull & reduce chargeRequired from Lv.0 to Lv.5');
    const o0 = getMardukOrbParams(0);
    const o5 = getMardukOrbParams(5);
    assert(o0.saveBounceChance === 0.1 && o5.saveBounceChance === 0.25, 'Marduk orb saveBounceChance must scale from 0.10 (Lv.0) to 0.25 (Lv.5)');
    assert(getPaddleScaledStats('marduk', 5).nextUpgradeCost === null && getOrbScaledStats('marduk', 5).nextUpgradeCost === null, 'Lv.5 must be max upgrade level for paddles & balls');
    assert(DROP_UPGRADES.every((u) => u.levels.length === 5), 'Every drop upgrade must also use exact 0..5 scale');
    assert(
      getExpandUpgradeParams(0).duration <= 6 &&
        getLaserUpgradeParams(0).duration <= 4.5 &&
        getFireballUpgradeParams(0).duration <= 4.5 &&
        getShieldUpgradeParams(0).duration <= 5,
      'Base Lv.0 positive drops must be tight so early stages stay challenging'
    );
    summary.push('1. Presets clássicos (Clássica/Zeus/Marduk), desbloqueio pós-Marduk, escala 0→5 e economia balanceada: OK');
  }

  // 2) triggerMardukConvergence() — Compacting Scattered Bricks Strictly Inside blocksZone (30%–64%) + Zero Stuck Ball
  {
    const ctrl = new MardukConvergenceController(450, 800);
    const makeBrick = (id: number, col: number, row: number): Brick => ({
      id,
      col,
      row,
      x: 9 + col * 36,
      y: 246 + row * 24,
      width: 34,
      height: 22,
      kind: 'marble',
      hp: 1,
      maxHp: 1,
      color: '#e8b948',
      accent: '#fff2b8',
      points: 120,
      hitFlash: 0,
    });
    // Wide scattered bricks on far edges (col 0, 1, 10, 11) with big gap in middle!
    const bricks: Brick[] = [
      makeBrick(1, 0, 0),
      makeBrick(2, 1, 0),
      makeBrick(3, 10, 0),
      makeBrick(4, 11, 0),
      makeBrick(5, 0, 3),
      makeBrick(6, 11, 3),
      makeBrick(7, 2, 5),
      makeBrick(8, 9, 5),
    ];
    const initialSpread = Math.max(...bricks.map((b) => b.col)) - Math.min(...bricks.map((b) => b.col));

    // Place a ball directly inside the center target zone where bricks will converge!
    const nearbyBall: Ball = {
      id: 42,
      x: 225,
      y: 257,
      vx: 160,
      vy: -410,
      radius: 10,
      speed: 440,
      stuckToPaddle: false,
      stuckOffset: 0,
      fireball: false,
      trail: [],
    };

    const res = ctrl.triggerMardukConvergence(bricks, [nearbyBall], 225, 724, 5, true, 5000);
    assert(res.triggered && res.movedCount >= 6, `Convergence must move scattered bricks inward, moved=${res.movedCount}`);

    // Cooldown guard prevents immediate spam
    const spam = ctrl.triggerMardukConvergence(bricks, [nearbyBall], 225, 724, 5, true, 5100);
    assert(!spam.triggered, 'Convergence must respect cooldownMs');

    for (let f = 0; f < 60; f++) {
      ctrl.step(1 / 60, bricks, [nearbyBall]);
    }
    assert(!ctrl.isActive(), 'Convergence glide must complete cleanly');

    const finalSpread = Math.max(...bricks.map((b) => b.col)) - Math.min(...bricks.map((b) => b.col));
    assert(finalSpread < initialSpread, `Convergence must compact horizontal spread (${initialSpread} -> ${finalSpread})`);

    // Strict blocksZone clamp (240..512) + ZERO overlapping cells + ZERO ball stuck inside any brick!
    const seen = new Set<string>();
    for (const b of bricks) {
      const key = `${b.col},${b.row}`;
      assert(!seen.has(key), `Overlapping brick cell after convergence: ${key}`);
      seen.add(key);
      assert(
        b.y >= ctrl.zones.blocksTop && b.y + b.height <= ctrl.zones.blocksBottom,
        `Brick escaped blocksZone [${ctrl.zones.blocksTop}..${ctrl.zones.blocksBottom}]: y=${b.y}`
      );
      const cx = Math.max(b.x, Math.min(nearbyBall.x, b.x + b.width));
      const cy = Math.max(b.y, Math.min(nearbyBall.y, b.y + b.height));
      const dist = Math.hypot(nearbyBall.x - cx, nearbyBall.y - cy);
      assert(dist >= nearbyBall.radius - 0.5, `Ball trapped inside converged brick ${b.id} (dist=${dist.toFixed(2)})`);
    }
    summary.push('2. triggerMardukConvergence(): compactação de blocos em blocksZone (30%–64%), zero overlap e bola nunca presa: OK');
  }

  // 3) evaluateBottomLineReversal(ball) — True Life-Saving Reversal (`SAVED` vs `LOST_LIFE` vs `IGNORED`)
  {
    const cooldowns: Record<number, number> = {};
    const ball = { id: 7, x: 200, y: 745, vx: 180, vy: 400, radius: 10, speed: 440 };

    // Blocked during STAGE_ENDING -> IGNORED
    const blocked = evaluateBottomLineReversal(ball, {
      selectedBall: 'marduk',
      orbLevel: 1,
      paddleLineY: 742,
      isStageEnding: true,
      nowMs: 10000,
      cooldownByBallMs: cooldowns,
      rng: () => 0.01,
    });
    assert(
      blocked.outcome === 'IGNORED' && !blocked.triggered && !blocked.deductLife,
      'Bottom-line reversal MUST return IGNORED during STAGE_ENDING'
    );

    // Non-Marduk orb -> LOST_LIFE
    const steelRes = evaluateBottomLineReversal(ball, {
      selectedBall: 'steel',
      orbLevel: 1,
      paddleLineY: 742,
      isStageEnding: false,
      nowMs: 10000,
      cooldownByBallMs: cooldowns,
      rng: () => 0.01,
    });
    assert(
      steelRes.outcome === 'LOST_LIFE' && !steelRes.triggered && steelRes.deductLife,
      'Non-Marduk orb must return LOST_LIFE'
    );

    // Valid Marduk save (rng < 0.15): reverses vy upward, safe depenetration, SAVED with NO life deducted!
    const hit = evaluateBottomLineReversal(ball, {
      selectedBall: 'marduk',
      orbLevel: 1,
      paddleLineY: 742,
      isStageEnding: false,
      nowMs: 10000,
      cooldownByBallMs: cooldowns,
      rng: () => 0.05,
    });
    assert(
      hit.outcome === 'SAVED' && hit.triggered && hit.deductLife === false,
      'Successful Marduk orb save must return SAVED with deductLife === false (NO life lost!)'
    );
    assert(ball.vy < 0 && ball.y < 742, `Ball must reverse cleanly upward above paddleLineY, vy=${ball.vy.toFixed(1)}, y=${ball.y.toFixed(1)}`);
    assert(Math.abs(Math.hypot(ball.vx, ball.vy) - 440) < 1.0, 'Bottom-line save must preserve exact base speed');

    // Immediate re-evaluation inside cooldownMs (1200ms) -> LOST_LIFE (anti-double-trigger!)
    ball.vy = 400;
    ball.y = 746;
    const dup = evaluateBottomLineReversal(ball, {
      selectedBall: 'marduk',
      orbLevel: 1,
      paddleLineY: 742,
      isStageEnding: false,
      nowMs: 10400,
      cooldownByBallMs: cooldowns,
      rng: () => 0.01,
    });
    assert(
      dup.outcome === 'LOST_LIFE' && !dup.triggered && dup.deductLife === true,
      'Crossing during cooldownMs must NOT double-trigger and must return LOST_LIFE'
    );

    // Missed roll after cooldown expires -> LOST_LIFE
    const miss = evaluateBottomLineReversal(ball, {
      selectedBall: 'marduk',
      orbLevel: 1,
      paddleLineY: 742,
      isStageEnding: false,
      nowMs: 13000,
      cooldownByBallMs: cooldowns,
      rng: () => 0.95,
    });
    assert(
      miss.outcome === 'LOST_LIFE' && !miss.triggered && miss.deductLife === true,
      'Missed Marduk save roll must return LOST_LIFE'
    );

    // SoundDirector cues with music ducking
    const audioCore = new SoundDirectorCore();
    const convCue = audioCore.acquireCue('marduk_convergence', 5000);
    const saveCue = audioCore.acquireCue('marduk_orb_save', 5500);
    assert(convCue.allowed && Boolean(convCue.ducking), 'marduk_convergence audio cue must exist with ducking');
    assert(saveCue.allowed && Boolean(saveCue.ducking), 'marduk_orb_save audio cue must exist with ducking');
    assert(
      typeof SoundDirector.onMardukConvergence === 'function' &&
        typeof SoundDirector.onMardukOrbSave === 'function',
      'SoundDirector must expose onMardukConvergence and onMardukOrbSave'
    );
    summary.push('3. evaluateBottomLineReversal(): SAVED sem perda de vida, LOST_LIFE no miss/cooldown, bloqueio em STAGE_ENDING e onMardukOrbSave: OK');
  }

  // 5) Fixed Paddle Height (Zero Vertical Growth) & No Width Expansion on Boss Paddles
  {
    assert(!isBossPaddle('classic') && canPaddleExpand('classic'), 'Clássica must allow Barra Maior expansion');
    assert(isBossPaddle('thunder') && !canPaddleExpand('thunder'), 'Trovão (Zeus) boss paddle must NOT expand');
    assert(isBossPaddle('marduk') && !canPaddleExpand('marduk'), 'Marduk boss paddle must NOT expand');
    assert(
      getPaddleScaledStats('thunder', 5).extraWidth === 0 &&
        getPaddleScaledStats('marduk', 5).extraWidth === 0,
      'Boss paddles must have 0 passive extraWidth even at Lv.5'
    );

    const classicExpand = computeEffectivePaddleGeometry(94, 'classic', true, 56, false, 0);
    assert(
      classicExpand.expanded &&
        classicExpand.width === 150 &&
        classicExpand.height === FIXED_PADDLE_HEIGHT &&
        classicExpand.scaleY === 1,
      'Clássica with Barra Maior must widen horizontally with strictly fixed height & scaleY=1'
    );

    const zeusExpand = computeEffectivePaddleGeometry(94, 'thunder', true, 42, false, 0);
    const mardukExpand = computeEffectivePaddleGeometry(94, 'marduk', true, 42, false, 0);
    assert(
      zeusExpand.expanded &&
        zeusExpand.width === 136 &&
        zeusExpand.height === FIXED_PADDLE_HEIGHT &&
        zeusExpand.scaleY === 1,
      'Trovão (Zeus) paddle must allow temporary Barra Maior drop horizontally while keeping fixed height'
    );
    assert(
      mardukExpand.expanded &&
        mardukExpand.width === 136 &&
        mardukExpand.height === FIXED_PADDLE_HEIGHT &&
        mardukExpand.scaleY === 1,
      'Marduk paddle must allow temporary Barra Maior drop horizontally while keeping fixed height'
    );

    const mardukShrink = computeEffectivePaddleGeometry(94, 'marduk', false, 0, true, 20);
    assert(
      mardukShrink.width === 74 &&
        mardukShrink.height === FIXED_PADDLE_HEIGHT &&
        mardukShrink.scaleY === 1,
      'Shrink drop must still work horizontally while keeping height strictly fixed'
    );
    summary.push('5. Geometria fixa do paddle (height/scaleY travados) e bloqueio de expansão nos paddles de chefes: OK');
  }

  // 4) Universal Drops (10 types, zero paddle inversion), 10 Drop Upgrades & Non-Upgradeable Classic/Steel
  {
    const expectedDrops: PowerUpType[] = [
      'multiball',
      'expand',
      'laser',
      'fireball',
      'shield',
      'extralife',
      'shrink',
      'speedup',
      'slow_paddle',
      'mini_ball',
    ];
    const actualDrops = Object.keys(POWERUP_META) as PowerUpType[];
    assert(actualDrops.length === 10, `Expected 10 universal drops, got ${actualDrops.length}`);
    for (const d of expectedDrops) {
      assert(Boolean(POWERUP_META[d]), `Missing universal drop meta for ${d}`);
      assert(!POWERUP_META[d].name.toLowerCase().includes('olimpo'), `Drop ${d} must not use mythological name`);
      assert(!POWERUP_META[d].name.toLowerCase().includes('cronos'), `Drop ${d} must not use mythological name`);
      assert(!POWERUP_META[d].name.toLowerCase().includes('hefesto'), `Drop ${d} must not use mythological name`);
    }
    assert(!('invert_paddle' in POWERUP_META), 'Paddle inversion must remain exclusive to Marduk boss');

    // 1 dedicated upgrade per drop type
    assert(DROP_UPGRADES.length === 10, `Expected 10 drop upgrades, got ${DROP_UPGRADES.length}`);
    for (const d of expectedDrops) {
      assert(
        DROP_UPGRADES.some((u) => u.dropType === d),
        `Missing dedicated upgrade item for drop type ${d}`
      );
    }

    // Positive upgrades improve efficacy/duration; negative upgrades reduce duration/severity
    assert(
      getExpandUpgradeParams(5).duration > getExpandUpgradeParams(0).duration &&
        getExpandUpgradeParams(5).extraWidth > getExpandUpgradeParams(0).extraWidth,
      'Barra Maior upgrade must increase duration & width'
    );
    assert(
      getLaserUpgradeParams(5).duration > getLaserUpgradeParams(0).duration &&
        getLaserUpgradeParams(5).fireInterval < getLaserUpgradeParams(0).fireInterval,
      'Tiros upgrade must increase duration & fire rate'
    );
    assert(
      getFireballUpgradeParams(5).duration > getFireballUpgradeParams(0).duration &&
        getShieldUpgradeParams(5).duration > getShieldUpgradeParams(0).duration,
      'Bola de Fogo & Barreira upgrades must increase duration'
    );
    assert(
      getShrinkUpgradeParams(5).duration < getShrinkUpgradeParams(0).duration &&
        getShrinkUpgradeParams(5).widthPenalty < getShrinkUpgradeParams(0).widthPenalty,
      'Barra Menor upgrade must reduce duration & shrink penalty'
    );
    assert(
      getSpeedupUpgradeParams(5).duration < getSpeedupUpgradeParams(0).duration &&
        getSpeedupUpgradeParams(5).speedMultiplier < getSpeedupUpgradeParams(0).speedMultiplier,
      'Bola Rápida upgrade must reduce duration & speed penalty'
    );
    assert(
      getSlowPaddleUpgradeParams(5).duration < getSlowPaddleUpgradeParams(0).duration &&
        getSlowPaddleUpgradeParams(5).followFactor > getSlowPaddleUpgradeParams(0).followFactor,
      'Barra Pesada upgrade must reduce duration & sluggishness'
    );
    assert(
      getMiniBallUpgradeParams(5).duration < getMiniBallUpgradeParams(0).duration &&
        getMiniBallUpgradeParams(5).radiusScale > getMiniBallUpgradeParams(0).radiusScale,
      'Bola Pequena upgrade must reduce duration & shrink severity'
    );

    // Non-upgradeable starters: Clássica & Aço
    assert(!getPaddleSkin('classic').upgradeable, 'Clássica paddle must NOT be upgradeable');
    assert(!getBallSkin('steel').upgradeable, 'Aço ball must NOT be upgradeable');
    assert(getPaddleScaledStats('classic', 1).nextUpgradeCost === null, 'Clássica paddle must have null nextUpgradeCost');
    assert(getOrbScaledStats('steel', 1).nextUpgradeCost === null, 'Aço ball must have null nextUpgradeCost');
    const baseSave = makeTestSave([]);
    assert(
      upgradePaddleLevel(baseSave, 'classic', 100).paddleLevels.classic === 0,
      'upgradePaddleLevel must refuse to upgrade classic'
    );
    assert(
      upgradeOrbLevel(baseSave, 'steel', 100).orbLevels.steel === 0,
      'upgradeOrbLevel must refuse to upgrade steel'
    );

    summary.push('4. Drops universais (10), 10 upgrades por drop (pos ↑ / neg ↓) e Clássica/Aço sem evolução: OK');
  }

  return { passed: summary.length, summary };
}
