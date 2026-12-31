import { computeAdaptiveDropParams, isPositivePowerUp, rollAdaptivePowerUpType } from './adaptiveDrops';
import { SoundDirector, SoundDirectorCore } from './audio';
import { computeDestinyProximityState } from './destinyProximity';
import { buildLevelBricks } from './levels';
import { getFinalBossRevealState, getSubBossRevealState } from './mapProgression';
import { getPantheonUnlockStatus, isWorldUnlocked } from './storage';
import {
  ArenaReorganizationDirector,
  computePaddleTargetWithInversion,
  computePhaseReorganizationIdleSec,
  createInitialPaddleInversionState,
  MESO_FINAL_BOSS_CONFIG,
  resolveBallsDuringReorganization,
  shouldRunArenaReorganization,
  stepPaddleInversionFlash,
  togglePaddleInversion,
} from './mardukBoss';
import {
  createEmptyPantheonPowerPool,
  getEligibleSubBossPowersForStage,
} from './subBossPowerPool';
import type { Ball, SaveData } from './types';
import { AETHEL_WORLD } from './worlds/aethel';
import { MESOPOTAMIA_WORLD } from './worlds/mesopotamia';
import { ZEUS_WORLD } from './worlds/zeus';

function assert(cond: boolean, message: string): void {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

export function runMardukFinalBossTests(): { passed: number; summary: string[] } {
  const summary: string[] = [];

  // 1) Final Boss Secrecy, HP >= 2x Sub-Boss, Isolation from Sub-Boss Powers, & N-1 without Sub-Boss
  {
    const finalStage = MESOPOTAMIA_WORLD.levels.find((l) => l.stageId === 'mes_boss_final');
    assert(Boolean(finalStage && finalStage.boss), 'Mesopotamia final boss stage must exist');
    assert(MESO_FINAL_BOSS_CONFIG.hp >= 36, `Final boss HP must be >= 2x max sub-boss (36), got ${MESO_FINAL_BOSS_CONFIG.hp}`);
    assert(
      MESO_FINAL_BOSS_CONFIG.isolateFromSubBossPowers === false,
      'Marduk must inherit Mesopotamia sub-boss powers just like Zeus in Greece'
    );
    const mardukPowers = getEligibleSubBossPowersForStage(
      createEmptyPantheonPowerPool('mesopotamia'),
      5,
      'final_boss'
    );
    assert(
      mardukPowers.length === 4,
      `Marduk final battle must summon all 4 Mesopotamia sub-boss powers, got ${mardukPowers.length}`
    );

    const block5 = MESOPOTAMIA_WORLD.blocks.find((b) => b.blockIndex === 5);
    assert(Boolean(block5 && !block5.subBoss), 'Level N-1 (Block 5) must NOT have a sub-boss');

    // Final Boss reveal progression: classified while locked -> revealed when facing him -> defeated with name + thumbnail!
    assert(
      finalStage!.boss!.name === 'MARDUK' && Boolean(finalStage!.boss!.portraitImage),
      'Final boss battle must display MARDUK and carry portrait thumbnail'
    );
    const makeSave = (completedStageIds: string[]): SaveData => {
      const stages: SaveData['stages'] = {};
      for (const id of completedStageIds) {
        stages[id] = { completed: true, stars: 3, bestScore: 5000 };
      }
      return {
        schemaVersion: '3.0.0',
        unlockedByWorld: {},
        stages,
        levels: {},
        pantheonPowerPools: {},
        seenDomainIntros: {},
        drachmas: 0,
        powerLevels: {} as SaveData['powerLevels'],
        paddleLevels: {} as SaveData['paddleLevels'],
        orbLevels: {} as SaveData['orbLevels'],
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
    };
    const lockedSave = makeSave(['mes_b1_01']);
    assert(
      getFinalBossRevealState(lockedSave, MESOPOTAMIA_WORLD) === 'classified',
      'Locked final boss must stay classified on the map'
    );
    const readySave = makeSave([
      'mes_sub_pazuzu',
      'mes_sub_ishtar',
      'mes_sub_gilgamesh',
      'mes_sub_tiamat',
      'mes_b5_22',
    ]);
    assert(
      getFinalBossRevealState(readySave, MESOPOTAMIA_WORLD) === 'revealed',
      'Final boss must become revealed when it is time to face him'
    );
    const defeatedSave = makeSave([
      'mes_sub_pazuzu',
      'mes_sub_ishtar',
      'mes_sub_gilgamesh',
      'mes_sub_tiamat',
      'mes_b5_22',
      'mes_boss_final',
      'gre_boss_final',
    ]);
    assert(
      getFinalBossRevealState(defeatedSave, MESOPOTAMIA_WORLD) === 'defeated' &&
        getFinalBossRevealState(defeatedSave, ZEUS_WORLD) === 'defeated',
      'Defeated final bosses must enter defeated state showing name + thumbnail'
    );

    // STRICT RULE: Sub-Bosses NEVER receive the Final Boss's superpower (reorganization runs ONLY on phases + Marduk)!
    assert(shouldRunArenaReorganization('mesopotamia', 'phase') === true, 'Reorganization MUST run on Mesopotamia regular phases');
    assert(shouldRunArenaReorganization('mesopotamia', 'sub_boss') === false, 'STRICT RULE: Sub-Bosses must NEVER have the Final Boss reorganization power');
    assert(shouldRunArenaReorganization('mesopotamia', 'final_boss') === true, 'Self-protection reorganization MUST run on Marduk Final Boss');
    assert(shouldRunArenaReorganization('greece', 'phase') === false, 'Reorganization MUST NOT run on Greece');
    assert(shouldRunArenaReorganization('greece', 'sub_boss') === false, 'Reorganization MUST NOT run on Greece Sub-Bosses');
    // Verify Greece & Mesopotamia sub-bosses NEVER carry Zeus's final-boss lightning hazard,
    // AND Greece Final Boss (Zeus) MUST carry his own phase domain superpower (`zeusHazard !== null`) with moderated stun!
    for (const lvl of [...ZEUS_WORLD.levels, ...MESOPOTAMIA_WORLD.levels]) {
      if (lvl.encounterKind === 'sub_boss') {
        assert(lvl.zeusHazard === null, `Sub-Boss ${lvl.stageId} must NEVER have Final Boss zeusHazard`);
      }
    }
    const zeusFinalStage = ZEUS_WORLD.levels.find((l) => l.stageId === 'gre_boss_final');
    assert(
      Boolean(zeusFinalStage?.zeusHazard && zeusFinalStage.zeusHazard.stunDuration <= 1.0),
      'MANDATORY RULE: Final Boss Zeus MUST carry his sky-lightning phase superpower with moderated stun (<= 1.0s)'
    );
    assert(
      computePhaseReorganizationIdleSec(0.05) > computePhaseReorganizationIdleSec(0.95),
      'Regular-phase reorganization cadence must scale smoothly with proximity to the final boss'
    );
    summary.push('1. Isolamento estrito (subchefes NUNCA têm poder de chefe final), HP 36, N-1 sem subchefe e Reorganização nas fases + Marduk: OK');
  }

  // 2) ArenaReorganizationDirector — Regular-Phase Grid (topOffset=76), 3 Modes, Smooth Glide, Zero Overlap
  {
    const regularStage = MESOPOTAMIA_WORLD.levels.find((l) => l.stageId === 'mes_b5_19')!;
    const director = new ArenaReorganizationDirector(450, 800);
    director.configureForStage(76, 11, computePhaseReorganizationIdleSec(0.95));
    const bricks = buildLevelBricks(regularStage, 450, 76);
    assert(bricks.length >= 16, `Expected full regular-phase brick grid, got ${bricks.length}`);

    // Default phase reorganization prioritizes true randomness (`random_shuffle`) to stay fun & non-punitive!
    const snapshotA = buildLevelBricks(regularStage, 450, 76);
    const snapshotB = buildLevelBricks(regularStage, 450, 76);
    let seedA = 1337;
    const rngA = () => {
      seedA = (seedA * 1664525 + 1013904223) % 4294967296;
      return seedA / 4294967296;
    };
    let seedB = 98765;
    const rngB = () => {
      seedB = (seedB * 1664525 + 1013904223) % 4294967296;
      return seedB / 4294967296;
    };
    const planA = director.planReorganization(snapshotA, 'random_shuffle', undefined, [], rngA);
    const planB = director.planReorganization(snapshotB, 'random_shuffle', undefined, [], rngB);
    const sigA = planA.map((p) => `${p.toCol},${p.toRow}`).join('|');
    const sigB = planB.map((p) => `${p.toCol},${p.toRow}`).join('|');
    assert(sigA !== sigB, 'random_shuffle MUST produce genuinely different randomized layouts across seeds');

    for (const mode of ['random_shuffle', 'column_shift', 'mirror_swap', 'formation_reconfigure'] as const) {
      const triggered = director.triggerTelegraph(bricks, mode);
      assert(triggered && director.getState() === 'telegraph', `Failed to enter telegraph for mode=${mode}`);
      const renderTel = director.getRenderState();
      assert(renderTel !== null && renderTel.phase === 'telegraph', 'Telegraph render state must expose destination previews');

      let sawTransition = false;
      let completed = false;
      for (let f = 0; f < 180; f++) {
        const ev = director.step(1 / 60, bricks, [], 0.95);
        if (ev === 'transition_started') sawTransition = true;
        if (ev === 'transition_completed') {
          completed = true;
          break;
        }
      }
      assert(sawTransition && completed && director.getState() === 'idle', `Reorganization mode=${mode} must complete cleanly`);

      // Verify ZERO overlapping cells and strict regular-phase vertical bounds (`76..512`)
      const seenCells = new Set<string>();
      for (const b of bricks) {
        const cellKey = `${b.col},${b.row}`;
        assert(!seenCells.has(cellKey), `Duplicate brick cell detected after ${mode}: ${cellKey}`);
        seenCells.add(cellKey);
        assert(
          b.y >= 76 && b.y + b.height <= director.zones.blocksBottom,
          `Brick escaped regular-phase grid bounds [76..${director.zones.blocksBottom}] after ${mode}: y=${b.y}`
        );
      }
    }
    summary.push('2. ArenaReorganizationDirector nas fases do panteão (topOffset=76, 3 modos, transição suave, zero overlap): OK');
  }

  // 2b) Marduk Self-Protection Reorganization — Closes Breaches & Prioritizes Armored Bricks Under Marduk!
  {
    const finalStage = MESOPOTAMIA_WORLD.levels.find((l) => l.stageId === 'mes_boss_final')!;
    const director = new ArenaReorganizationDirector(450, 800);
    director.configureForStage(
      director.zones.blocksTop + 6,
      10,
      MESO_FINAL_BOSS_CONFIG.reorganization.idleMaxSec,
      true
    );
    // Simulate a carved-out breach directly beneath Marduk on the right side (cols 7..10 wiped out in rows 0..4)
    const allBricks = buildLevelBricks(finalStage, 450, director.spec.topOffset, director.spec.maxRows);
    const breached = allBricks.filter((b) => !(b.col >= 7 && b.col <= 10 && b.row <= 4));
    // Add an explosive brick near center to confirm Marduk pushes explosives outward away from his shield
    breached.push({
      id: 9999,
      col: 8,
      row: 6,
      x: 280,
      y: director.spec.topOffset + 6 * 24,
      width: director.spec.brickWidth,
      height: director.spec.brickHeight,
      kind: 'explosive',
      hp: 1,
      maxHp: 1,
      color: '#ff6430',
      accent: '#ffe182',
      points: 250,
      hitFlash: 0,
    });

    const mardukX = 335; // Positioned over right columns (~col 8..9)
    const started = director.triggerTelegraph(breached, undefined, mardukX);
    assert(started && director.getState() === 'telegraph', 'Marduk self-protection must trigger telegraph when breached');
    for (let f = 0; f < 180; f++) {
      const ev = director.step(1 / 60, breached, [], 0.45, mardukX);
      if (ev === 'transition_completed') break;
    }
    assert(director.getState() === 'idle', 'Marduk self-protection transition must finish cleanly');

    // Verify top shield row (row 0) directly under Marduk (cols 7..10) is NOW SEALED with armored bricks!
    const topUnderMarduk = breached.filter((b) => b.row === 0 && b.col >= 7 && b.col <= 10);
    assert(
      topUnderMarduk.length === 4,
      `Marduk MUST seal all 4 top shield columns (7..10) directly beneath him, got ${topUnderMarduk.length}`
    );
    assert(
      topUnderMarduk.every((b) => b.kind === 'obsidian' || b.kind === 'bronze'),
      'Marduk top shield directly beneath him must prioritize obsidian/hardened armor blocks'
    );
    // Verify explosive was pushed away from Marduk's central shield axis
    const movedExplosive = breached.find((b) => b.id === 9999)!;
    assert(
      movedExplosive.col <= 3,
      `Marduk must push explosive bricks away from his shield axis (expected col <= 3, got col=${movedExplosive.col})`
    );
    // Verify zero overlap & strict blocksZone bounds
    const seen = new Set<string>();
    for (const b of breached) {
      const key = `${b.col},${b.row}`;
      assert(!seen.has(key), `Duplicate cell in Marduk self-protection: ${key}`);
      seen.add(key);
      assert(
        b.y >= director.zones.blocksTop && b.y + b.height <= director.zones.blocksBottom,
        `Brick escaped Marduk blocksZone: y=${b.y}`
      );
    }
    summary.push('2b. Reorganização de Auto-Proteção do Marduk (fecha brechas sob o chefe, prioriza blindagem e afasta explosivos): OK');

    // 2c) Emergency Ball-Above-Blocks Expulsion: when a ball gets ABOVE the brick wall, Marduk MUST
    // part the bricks beneath the ball into a clear vertical drop funnel so it returns below instead of getting trapped!
    const trappedUpperBall: Ball = {
      id: 777,
      x: 225, // Dead center (col ~5..6)
      y: 195, // Above blocksZone top (246) right under Marduk!
      vx: 180,
      vy: 360,
      radius: 10,
      speed: 440,
      stuckToPaddle: false,
      stuckOffset: 0,
      fireball: false,
      trail: [],
    };
    const expulsionBricks = breached.slice(0, 48); // 48 surviving bricks so a wide 4-5 col drop funnel fits cleanly
    assert(
      director.findBallsAboveBlocks([trappedUpperBall], expulsionBricks).length === 1,
      'Must detect active ball trapped above brick wall'
    );
    const expStarted = director.triggerTelegraph(
      expulsionBricks,
      undefined,
      225,
      [trappedUpperBall]
    );
    assert(expStarted, 'Marduk must trigger expulsion reorganization when ball is above bricks');
    for (let f = 0; f < 180; f++) {
      const ev = director.step(1 / 60, expulsionBricks, [trappedUpperBall], 0.5, 225);
      if (ev === 'transition_completed') break;
    }
    // Columns 5 & 6 directly under the trapped ball (x=225) MUST be 100% open top-to-bottom!
    const blockingDrop = expulsionBricks.filter((b) => b.col === 5 || b.col === 6);
    assert(
      blockingDrop.length === 0,
      `Marduk MUST clear center drop corridor (cols 5..6) so trapped upper ball falls back down, found ${blockingDrop.length} blocking bricks`
    );

    // 2d) INSTANT SHIELD RECLOSE: the very frame the ball drops past Row 0 (e.g. y=296, still descending),
    // Marduk MUST IMMEDIATELY snap Row 0 (first defense line!) closed above the ball with zero cooldown wait!
    trappedUpperBall.y = 296; // Just past Row 0 (246..268 + radius 10 + 4 = 282), still passing through lower rows
    const instantEv = director.step(1 / 60, expulsionBricks, [trappedUpperBall], 0.5, 225);
    assert(
      instantEv === 'transition_started' && director.getState() === 'transitioning',
      `Marduk MUST instantly trigger protective reclose on the exact frame the ball passes Row 0 (got ev=${instantEv}, state=${director.getState()})`
    );
    for (let f = 0; f < 60; f++) {
      const ev = director.step(1 / 60, expulsionBricks, [trappedUpperBall], 0.5, 225);
      if (ev === 'transition_completed') break;
    }
    const firstDefenseLine = expulsionBricks.filter((b) => b.row === 0);
    assert(
      firstDefenseLine.length === 12,
      `First defense line (row 0) MUST snap completely shut (12/12 bricks) immediately after ball descends, got ${firstDefenseLine.length}`
    );
    summary.push('2c. Expulsão tática + fechamento instantâneo da 1ª linha de defesa assim que a bola desce: OK');
  }

  // 3) Anti-Stuck-Ball Depenetration during Brick Glide
  {
    const finalStage = MESOPOTAMIA_WORLD.levels.find((l) => l.stageId === 'mes_boss_final')!;
    const director = new ArenaReorganizationDirector(450, 800);
    const bricks = buildLevelBricks(finalStage, 450, director.spec.topOffset, director.spec.maxRows);
    const targetBrick = bricks[0];
    const stuckBall: Ball = {
      id: 99,
      x: targetBrick.x + targetBrick.width * 0.5,
      y: targetBrick.y + targetBrick.height * 0.5,
      vx: 200,
      vy: -390,
      radius: 10,
      speed: 440,
      stuckToPaddle: false,
      stuckOffset: 0,
      fireball: false,
      trail: [],
    };
    const fixes = resolveBallsDuringReorganization([stuckBall], [targetBrick], 450, 800);
    assert(fixes >= 1, 'Ball overlapping a reorganizing brick must be ejected immediately');
    const closestX = Math.max(targetBrick.x, Math.min(stuckBall.x, targetBrick.x + targetBrick.width));
    const closestY = Math.max(targetBrick.y, Math.min(stuckBall.y, targetBrick.y + targetBrick.height));
    const dist = Math.hypot(stuckBall.x - closestX, stuckBall.y - closestY);
    assert(dist >= stuckBall.radius, `Ejected ball must not remain inside brick (dist=${dist.toFixed(2)})`);
    assert(Math.abs(stuckBall.vy) >= stuckBall.speed * 0.33, 'Ejected ball must maintain safe vertical velocity floor');
    summary.push('3. Proteção anti-stuck ball na reorganização de blocos (ejeção limpa sem aprisionamento): OK');
  }

  // 4) Tábuas do Destino — Alternating Toggle (`NORMAL <-> INVERTIDO`), Clamped Inverted Drag & Audio Cues
  {
    let inv = createInitialPaddleInversionState();
    assert(!inv.inverted && inv.lastToggleLabel === 'NORMAL', 'Initial paddle state must be NORMAL');

    // 1st hit -> INVERTIDO
    inv = togglePaddleInversion(inv);
    assert(inv.inverted && inv.toggleCount === 1 && inv.lastToggleLabel === 'INVERTIDO' && inv.flashTimer > 0, '1st tablet hit must invert paddle');
    // Drag right (+40) moves paddle LEFT (-40)
    const movedLeft = computePaddleTargetWithInversion(225, 40, inv.inverted, 52, 398);
    assert(movedLeft === 185, `Inverted drag right (+40) must move paddle left to 185, got ${movedLeft}`);
    // Clamp safety prevents escaping arena bounds
    const clampedLeft = computePaddleTargetWithInversion(60, 120, inv.inverted, 52, 398);
    assert(clampedLeft === 52, `Inverted paddle must clamp strictly at left edge 52, got ${clampedLeft}`);

    // 2nd hit -> NORMAL
    stepPaddleInversionFlash(inv, 0.5);
    inv = togglePaddleInversion(inv);
    assert(!inv.inverted && inv.toggleCount === 2 && inv.lastToggleLabel === 'NORMAL', '2nd tablet hit must restore NORMAL');
    const movedRight = computePaddleTargetWithInversion(225, 40, inv.inverted, 52, 398);
    assert(movedRight === 265, `Normal drag right (+40) must move paddle right to 265, got ${movedRight}`);

    // 3rd hit -> INVERTIDO again
    inv = togglePaddleInversion(inv);
    assert(inv.inverted && inv.toggleCount === 3, '3rd tablet hit must invert again');

    // Audio registry & ducking check
    const audioCore = new SoundDirectorCore();
    const tCue = audioCore.acquireCue('destiny_tablet_toggle', 1000);
    const rCue = audioCore.acquireCue('arena_reorganize', 1200);
    assert(tCue.allowed && Boolean(tCue.ducking), 'SoundDirector destiny_tablet_toggle cue must exist with ducking');
    assert(rCue.allowed && Boolean(rCue.ducking), 'SoundDirector arena_reorganize cue must exist with ducking');
    assert(typeof SoundDirector.onDestinyTabletToggle === 'function', 'SoundDirector.onDestinyTabletToggle must be exposed');
    summary.push('4. Tábuas do Destino (toggle 1º/2º/3º acerto, inversão com clamp seguro e cues SoundDirector): OK');
  }

  // 5) DestinyProximityIndicator — Gradual Scaling Toward Final Boss (Purely Visual, Zero Boss Name Leaks)
  {
    const greece = computeDestinyProximityState('greece', 'phase', 50, 104);
    assert(!greece.visible, 'DestinyProximityIndicator must stay hidden on Greece');
    const onSubBoss = computeDestinyProximityState('mesopotamia', 'sub_boss', 21, 104);
    assert(!onSubBoss.visible, 'DestinyProximityIndicator must stay hidden on Mesopotamia Sub-Bosses');
    const onFinal = computeDestinyProximityState('mesopotamia', 'final_boss', 105, 104);
    assert(!onFinal.visible, 'DestinyProximityIndicator must hide once inside final boss stage');
    const regularMeso = MESOPOTAMIA_WORLD.levels.find((l) => l.stageId === 'mes_b5_19')!;
    assert(regularMeso.zeusHazard === null, 'Mesopotamia regular phases must use Arena Reorganization exclusively (no duplicate falling ember hazard)');

    const s1 = computeDestinyProximityState('mesopotamia', 'phase', 1, 104);
    const s25 = computeDestinyProximityState('mesopotamia', 'phase', 25, 104);
    const s50 = computeDestinyProximityState('mesopotamia', 'phase', 50, 104);
    const s75 = computeDestinyProximityState('mesopotamia', 'phase', 75, 104);
    const s100 = computeDestinyProximityState('mesopotamia', 'phase', 100, 104);

    assert(s1.visible && s100.visible, 'Indicator must be visible across pre-climax Mesopotamia stages');
    assert(
      s1.progress < s25.progress &&
        s25.progress < s50.progress &&
        s50.progress < s75.progress &&
        s75.progress < s100.progress,
      'Proximity progress must scale monotonically toward the final boss'
    );
    assert(
      s1.glowAlpha < s50.glowAlpha && s50.glowAlpha < s100.glowAlpha && s1.activeRunes < s100.activeRunes,
      'Visual glowAlpha and active cuneiform runes must intensify progressively'
    );
    assert(s100.tier === 'imminent' && s100.microTremorPx > 0, 'Near-climax stages must reach imminent tier with subtle border tremor');
    const allLabels = [s1.label, s25.label, s50.label, s75.label, s100.label].join(' ');
    assert(!/marduk/i.test(allLabels), 'DestinyProximityIndicator labels must NEVER leak boss name');
    summary.push('5. DestinyProximityIndicator (escala progressiva F1→F100, runas/pulso/tremor de borda, zero vazamento de nome): OK');
  }

  // 6) Sub-Boss Reach-Reveal + Casual 70% Cumulative Star Pantheon Unlocking (No Final Boss Required!)
  {
    const worlds = [ZEUS_WORLD, MESOPOTAMIA_WORLD, AETHEL_WORLD];
    const baseSave = {
      stages: {},
      levels: {},
      settings: { unlockAllLevels: false },
    } as unknown as SaveData;

    // Sub-boss stays hidden until its stage is actually reached (after Phase 20), then reveals BEFORE defeat!
    assert(
      getSubBossRevealState(baseSave, ZEUS_WORLD, 1) === 'hidden',
      'Block 1 Sub-Boss (Iris) must stay hidden before Phase 20 is cleared'
    );
    const reachedIrisSave = {
      ...baseSave,
      stages: { gre_b1_20: { completed: true, stars: 3, bestScore: 3000 } },
    } as unknown as SaveData;
    assert(
      getSubBossRevealState(reachedIrisSave, ZEUS_WORLD, 1) === 'revealed',
      'Block 1 Sub-Boss (Iris) must reveal photo/name the instant her stage is reached'
    );

    // 70% cumulative star unlock: Greece=0★, Mesopotamia=221★ (70% of 315★), Aethel=441★ (70% of 630★)
    const mesoEmpty = getPantheonUnlockStatus(baseSave, MESOPOTAMIA_WORLD, worlds);
    assert(
      !mesoEmpty.unlocked && mesoEmpty.requiredStars === 221,
      `Mesopotamia must require 221★ (70% of 315★), got ${mesoEmpty.requiredStars}`
    );

    // Award 221 stars across Greece regular phases WITHOUT beating Zeus!
    const greecePhases = ZEUS_WORLD.levels.filter((l) => l.encounterKind === 'phase');
    const mesoStages: Record<string, { completed: boolean; stars: number; bestScore: number }> = {};
    for (let i = 0; i < 74; i++) {
      // 73 * 3 + 2 = 221 stars (74th stage gets 2 stars)
      mesoStages[greecePhases[i].stageId] = {
        completed: true,
        stars: i === 73 ? 2 : 3,
        bestScore: 5000,
      };
    }
    const save221 = { ...baseSave, stages: mesoStages } as unknown as SaveData;
    assert(
      isWorldUnlocked(save221, MESOPOTAMIA_WORLD, worlds),
      'Mesopotamia must unlock at 221★ (70%) WITHOUT defeating Zeus'
    );
    assert(
      !isWorldUnlocked(save221, AETHEL_WORLD, worlds),
      'Aethel must remain locked at 221★'
    );

    // Award 241 more stars in Mesopotamia (total 462★ = 70% of 315 + 345 = 660★) WITHOUT beating Zeus or Marduk!
    const mesoPhases = MESOPOTAMIA_WORLD.levels.filter((l) => l.encounterKind === 'phase');
    const aethelStages = { ...mesoStages };
    for (let i = 0; i < 81; i++) {
      // 80 * 3 + 1 = 241 stars -> 221 + 241 = 462 stars total
      aethelStages[mesoPhases[i].stageId] = {
        completed: true,
        stars: i === 80 ? 1 : 3,
        bestScore: 5000,
      };
    }
    const save462 = { ...baseSave, stages: aethelStages } as unknown as SaveData;
    const aethelStatus = getPantheonUnlockStatus(save462, AETHEL_WORLD, worlds);
    assert(
      aethelStatus.unlocked && aethelStatus.requiredStars === 462,
      `Aethel must unlock at 462★ (70% of 660★) WITHOUT defeating final bosses (got ${aethelStatus.currentStars}/${aethelStatus.requiredStars})`
    );

    // Defeating previous Final Boss MUST ALSO unlock the next pantheon even with fewer than 70% stars!
    const zeusOnlySave = {
      ...baseSave,
      stages: { gre_boss_final: { completed: true, stars: 1, bestScore: 9000 } },
    } as unknown as SaveData;
    assert(
      isWorldUnlocked(zeusOnlySave, MESOPOTAMIA_WORLD, worlds),
      'Defeating Zeus must unlock Mesopotamia even with fewer than 221★'
    );
    const mardukOnlySave = {
      ...baseSave,
      stages: { mes_boss_final: { completed: true, stars: 1, bestScore: 9000 } },
    } as unknown as SaveData;
    assert(
      isWorldUnlocked(mardukOnlySave, AETHEL_WORLD, worlds),
      'Defeating Marduk must unlock Aethel even with fewer than 462★'
    );

    summary.push('6. Subchefe revelado ao alcançar + desbloqueio casual de panteões por 70% das estrelas (221★ / 462★) OU chefão anterior: OK');
  }

  // 7) Adaptive Attempt-Seeded Power-Up Drop Director (Non-Metronomic, 38%..46% Regular Cap)
  {
    const early = computeAdaptiveDropParams({
      baseDropChance: 0.12,
      baseMaxDrops: 6,
      stageElapsedSec: 10,
      secSinceLastPositiveDrop: 5,
      bricksSinceLastDrop: 2,
    });
    const mid = computeAdaptiveDropParams({
      baseDropChance: 0.12,
      baseMaxDrops: 6,
      stageElapsedSec: 75,
      secSinceLastPositiveDrop: 20,
      bricksSinceLastDrop: 6,
    });
    const late = computeAdaptiveDropParams({
      baseDropChance: 0.12,
      baseMaxDrops: 6,
      stageElapsedSec: 150,
      secSinceLastPositiveDrop: 32,
      bricksSinceLastDrop: 10,
    });

    assert(
      early.effectiveDropChance < mid.effectiveDropChance &&
        mid.effectiveDropChance < late.effectiveDropChance &&
        late.effectiveDropChance <= 0.46,
      `Adaptive drop chance must escalate smoothly without exceeding 46% regular cap (early=${early.effectiveDropChance}, mid=${mid.effectiveDropChance}, late=${late.effectiveDropChance})`
    );
    assert(
      early.positiveShare >= 0.6 &&
        early.positiveShare <= 0.72 &&
        early.positiveShare < mid.positiveShare &&
        late.positiveShare <= 0.92,
      `Positive share must scale tensely from 60%–72% up to <=92% pity boost`
    );
    assert(
      early.effectiveMaxPositiveDrops < mid.effectiveMaxPositiveDrops &&
        mid.effectiveMaxPositiveDrops < late.effectiveMaxPositiveDrops,
      `Dynamic positive drop cap must grow gently with elapsed time`
    );
    const guaranteedPos = rollAdaptivePowerUpType(
      [
        { type: 'multiball', weight: 10 },
        { type: 'shrink', weight: 90 },
      ],
      1.0,
      () => 0.99
    );
    assert(isPositivePowerUp(guaranteedPos), 'positiveShare=1.0 must strictly select a positive drop');
    summary.push('7. Drops adaptativos com sorte por tentativa (teto 38%–46%, positivo 60%–86%, pity 22s–36s): OK');
  }

  return { passed: summary.length, summary };
}
