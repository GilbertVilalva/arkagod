import { AUDIO_CUE_REGISTRY, SoundDirectorCore } from './audio';
import {
  buildOrbDrachmaTransformDrops,
  DEFAULT_STAGE_CLEAR_CONFIG,
  ORB_CLEAR_DRACHMAS_EACH,
  StageClearSequence,
} from './stageClearSequence';

function assert(cond: boolean, message: string): void {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

export function runStageClearSequenceTests(): { passed: number; summary: string[] } {
  const summary: string[] = [];

  // 1) Distinct configurable timing windows for last block, sub-boss, and Zeus
  {
    const lb = DEFAULT_STAGE_CLEAR_CONFIG.last_block;
    const sb = DEFAULT_STAGE_CLEAR_CONFIG.sub_boss;
    const fb = DEFAULT_STAGE_CLEAR_CONFIG.final_boss;

    assert(lb.totalDelaySec >= 1.2 && lb.totalDelaySec <= 1.6, `last_block delay (${lb.totalDelaySec}) must be in 1.2s–1.6s`);
    assert(lb.hitStopSec >= 0.06 && lb.hitStopSec <= 0.09, `last_block hitStop (${lb.hitStopSec}) must be in 0.06s–0.09s`);
    assert(sb.totalDelaySec >= 2.0 && sb.totalDelaySec <= 2.6, `sub_boss delay (${sb.totalDelaySec}) must be in 2.0s–2.6s`);
    assert(fb.totalDelaySec >= 3.0 && fb.totalDelaySec <= 3.8, `final_boss delay (${fb.totalDelaySec}) must be in 3.0s–3.8s`);
    assert(lb.totalDelaySec < sb.totalDelaySec && sb.totalDelaySec < fb.totalDelaySec, 'Ending delays must escalate: last_block < sub_boss < final_boss');

    // Custom override support
    const custom = new StageClearSequence({
      last_block: { totalDelaySec: 1.5, hitStopSec: 0.08, collapseDurationSec: 0.7, dischargePulseTimesSec: [] },
    });
    assert(custom.trigger('last_block') === true, 'Custom sequence should trigger cleanly');
    assert(custom.getTotalDurationSec() === 1.5, 'Custom last_block delay override must apply');
    summary.push(
      `1. Delays configuráveis (Último bloco ${lb.totalDelaySec}s + ${lb.hitStopSec}s hit-stop | Subchefe ${sb.totalDelaySec}s | Zeus ${fb.totalDelaySec}s): OK`
    );
  }

  // 2) Duplicate fatal-blow lock & immediate guard activation (ball still moving / falling!)
  {
    const seq = new StageClearSequence();
    assert(seq.getState() === 'IDLE', 'Initial state must be IDLE');
    assert(!seq.blocksLifeLoss() && !seq.blocksPowerScheduler(), 'Guards must start inactive in IDLE');

    // Fatal blow lands while a ball is still falling toward the bottom boundary
    let lives = 1;
    let lifeLossTriggered = false;
    let ballY = 738;
    const ballVy = 540; // falling fast!

    const lockedFirst = seq.trigger('last_block', {
      x: 225,
      y: 310,
      name: 'Portões do Olimpo',
      accentColor: '#F5C542',
    });
    const lockedDuplicate = seq.trigger('last_block');
    assert(lockedFirst === true, 'First fatal blow must transition IDLE -> STAGE_ENDING');
    assert(lockedDuplicate === false, 'Duplicate fatal-blow trigger must be rejected immediately');
    assert(seq.getState() === 'STAGE_ENDING', 'State must lock to STAGE_ENDING');
    assert(seq.blocksLifeLoss(), 'STAGE_ENDING must immediately block late life loss');
    assert(seq.blocksPowerScheduler(), 'STAGE_ENDING must immediately halt superpower scheduler');
    assert(seq.blocksCombatInput(), 'STAGE_ENDING must immediately block combat input/pause');

    // Step through hit-stop (0.075s) and entire 1.40s ending delay while simulating falling ball!
    const dt = 0.025;
    let hitStopFrames = 0;
    let completionEvents = 0;
    for (let stepIdx = 0; stepIdx < 80; stepIdx++) {
      const res = seq.step(dt);
      if (res.inHitStop) {
        hitStopFrames++;
        assert(res.progress === 0 && !res.completedNow, 'Hit-stop must hold progress at 0 before delay starts');
        continue;
      }

      // Simulate the still-moving ball heading toward the bottom during STAGE_ENDING
      ballY += ballVy * dt * 0.34;
      const wouldHaveFallenOffBottom = ballY > 780;
      if (wouldHaveFallenOffBottom && !seq.blocksLifeLoss()) {
        lives -= 1;
        lifeLossTriggered = true;
      }

      if (res.completedNow) {
        completionEvents++;
      }
    }

    assert(hitStopFrames === 3, `Expected 3 hit-stop frames (0.075s / 0.025s), got ${hitStopFrames}`);
    assert(!lifeLossTriggered && lives === 1, 'Late falling ball during STAGE_ENDING must NEVER deduct life or trigger game over');
    assert(completionEvents === 1, `completedNow must fire strictly ONCE, got ${completionEvents}`);
    assert(seq.getState() === 'COMPLETED', 'Final state after delay must be COMPLETED');
    summary.push('2. Golpe fatal com bola ainda caindo + bloqueio de duplicação + hit-stop (0.075s) sem perda de vida: OK');
  }

  // 3) Sub-Boss (2.35s) & Zeus Final Boss (3.40s) discharge pulses & completion timing
  {
    const subSeq = new StageClearSequence();
    subSeq.trigger('sub_boss', { x: 225, y: 112, name: 'POSEIDON', accentColor: '#00D4FF', bossKind: 'poseidon' });
    let subPulses = 0;
    let subCompletedAt = -1;
    let t = 0;
    for (let i = 0; i < 300; i++) {
      const res = subSeq.step(0.02);
      t += 0.02;
      if (res.dischargePulseNow) subPulses++;
      if (res.completedNow) {
        subCompletedAt = t;
        break;
      }
    }
    assert(subPulses === 2, `Expected 2 sub-boss collapse pulses, got ${subPulses}`);
    assert(subCompletedAt >= 2.35 && subCompletedAt <= 2.6, `Sub-boss completion time (${subCompletedAt.toFixed(2)}s) out of window`);

    const zeusSeq = new StageClearSequence();
    zeusSeq.trigger('final_boss', { x: 225, y: 112, name: 'ZEUS', accentColor: '#00D4FF', bossKind: 'zeus' });
    let zeusPulses = 0;
    let zeusCompletedAt = -1;
    let zt = 0;
    for (let i = 0; i < 400; i++) {
      const res = zeusSeq.step(0.02);
      zt += 0.02;
      if (res.dischargePulseNow) zeusPulses++;
      if (res.completedNow) {
        zeusCompletedAt = zt;
        break;
      }
    }
    assert(zeusPulses === 4, `Expected 4 Zeus final storm discharge pulses, got ${zeusPulses}`);
    assert(zeusCompletedAt >= 3.4 && zeusCompletedAt <= 3.7, `Zeus completion time (${zeusCompletedAt.toFixed(2)}s) out of window`);
    summary.push(
      `3. Colapso de subchefe (${subCompletedAt.toFixed(2)}s, ${subPulses} pulsos) e descarga final de Zeus (${zeusCompletedAt.toFixed(2)}s, ${zeusPulses} descargas): OK`
    );
  }

  // 4) SoundDirector victory cues (`stage_clear_stinger`, `sub_boss_defeated`, `final_boss_defeated`) ducking & anti-stacking
  {
    const cues = ['stage_clear_stinger', 'sub_boss_defeated', 'final_boss_defeated'] as const;
    for (const cueId of cues) {
      const spec = AUDIO_CUE_REGISTRY[cueId];
      assert(Boolean(spec), `Missing audio cue ${cueId}`);
      assert(spec.ducking !== null && spec.ducking.amountDb <= -5.0, `${cueId} must duck music by >= 5dB`);
      assert(spec.cooldownMs >= 700, `${cueId} must enforce cooldown >= 700ms to prevent residual stacking`);

      const core = new SoundDirectorCore();
      const first = core.acquireCue(cueId, 5000);
      const dup = core.acquireCue(cueId, 5120);
      const duck = core.getDuckingState(5200);
      assert(first.allowed && !dup.allowed, `${cueId} must play once and reject duplicate inside cooldown`);
      assert(duck.active && duck.amountDb <= -5.0, `${cueId} must activate music ducking`);
    }
    summary.push('4. Cues SoundDirector (onStageClear, onSubBossDefeated, onFinalBossDefeated) com ducking e anti-empilhamento: OK');
  }

  // 5) Orb -> 10 Dracmas conversion on last block / sub-boss / final boss clear
  {
    let nextId = 1;
    const singleOrbDrops = buildOrbDrachmaTransformDrops([{ x: 210, y: 420 }], () => nextId++);
    const singleSum = singleOrbDrops.reduce((acc, d) => acc + d.amount, 0);
    assert(
      singleOrbDrops.length === ORB_CLEAR_DRACHMAS_EACH && singleSum === 10,
      `1 surviving orb must transform into exactly 10 Dracmas, got ${singleOrbDrops.length} drops (sum=${singleSum})`
    );
    assert(
      singleOrbDrops.every((d) => d.kind === 'drachma' && d.amount === 1 && !d.pullDelay),
      'Every converted drop must be a normal gravity-falling drachma with NO automatic paddle pull'
    );

    const multiOrbDrops = buildOrbDrachmaTransformDrops(
      [
        { x: 120, y: 360 },
        { x: 225, y: 440 },
        { x: 330, y: 390 },
      ],
      () => nextId++
    );
    const multiSum = multiOrbDrops.reduce((acc, d) => acc + d.amount, 0);
    assert(
      multiOrbDrops.length === 30 && multiSum === 30,
      `3 surviving multiball orbs must transform into 30 Dracmas, got ${multiOrbDrops.length} (sum=${multiSum})`
    );
    summary.push('5. Transformação de cada Orbe sobrevivente em 10 Dracmas (1 orbe=10, 3 orbes=30): OK');
  }

  return { passed: summary.length, summary };
}
