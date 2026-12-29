import {
  AUDIO_CATEGORY_CONFIG,
  AUDIO_CUE_REGISTRY,
  dbToGain,
  getMusicTempoMs,
  SoundDirector,
  SoundDirectorCore,
  type AudioCategory,
  type AudioCueId,
} from './audio';

function assert(cond: boolean, message: string): void {
  if (!cond) {
    throw new Error(`FAIL: ${message}`);
  }
}

export function runAudioDirectorTests(): void {
  // Test 1: AudioCueRegistry integrity across all required mythological cues & categories
  {
    const requiredCues: AudioCueId[] = [
      'paddle_hit',
      'wall_hit',
      'block_break_stone',
      'block_break_crystal',
      'block_break_gold',
      'block_armor_hit',
      'block_unbreakable_clang',
      'boss_hit',
      'boss_entrance_sub',
      'boss_entrance_zeus',
      'boss_defeat',
      'zeus_telegraph',
      'zeus_lightning_strike',
      'iris_power_open',
      'iris_refract_hit',
      'hades_power_open',
      'hades_rift_teleport',
      'poseidon_water_establish',
      'poseidon_water_drain',
      'athena_shield_open',
      'athena_shield_reflect',
      'power_pool_stinger',
    ];
    const validChannels = new Set<AudioCategory>(['sfx', 'boss', 'ui', 'music']);

    for (const id of requiredCues) {
      const spec = AUDIO_CUE_REGISTRY[id];
      assert(Boolean(spec), `Missing required audio cue "${id}" in audioCues.json`);
      assert(validChannels.has(spec.channel), `Invalid channel for "${id}": ${spec.channel}`);
      assert(spec.priority >= 1 && spec.priority <= 10, `Priority out of bounds for "${id}"`);
      assert(spec.maxVoices >= 1, `maxVoices must be >= 1 for "${id}"`);
      assert(spec.cooldownMs >= 0, `cooldownMs must be >= 0 for "${id}"`);
      assert(spec.pitchJitter >= 0 && spec.pitchJitter <= 0.1, `pitchJitter out of bounds for "${id}"`);
      assert(spec.variations >= 1, `variations must be >= 1 for "${id}"`);
    }
    assert(
      AUDIO_CATEGORY_CONFIG.sfx.maxVoices === 8 && AUDIO_CATEGORY_CONFIG.boss.maxVoices === 6,
      'Expected category voice limits in audioCues.json'
    );
  }

  // Test 2: Boss hit anti-spam cooldown (>= 85ms aligned with 1-hit Swept CCD debounce)
  {
    const core = new SoundDirectorCore();
    const t0 = 1000;
    const hit1 = core.acquireCue('boss_hit', t0);
    const hitSpam = core.acquireCue('boss_hit', t0 + 40);
    const hitEdge = core.acquireCue('boss_hit', t0 + 84);
    const hit2 = core.acquireCue('boss_hit', t0 + 90);

    assert(hit1.allowed, 'Initial boss_hit must be allowed');
    assert(!hitSpam.allowed, 'Duplicate boss_hit inside 40ms must be blocked');
    assert(!hitEdge.allowed, 'Duplicate boss_hit at 84ms (<85ms cooldown) must be blocked');
    assert(hit2.allowed, 'Second boss_hit after >=85ms cooldown must be allowed');
  }

  // Test 3: Shared brick-break burst polyphony cap (strictly <= 4 concurrent brick hits!)
  {
    const core = new SoundDirectorCore();
    let t = 2000;
    const brickCues: AudioCueId[] = [
      'block_break_stone',
      'block_break_crystal',
      'block_break_gold',
      'block_break_stone',
      'block_break_crystal',
      'block_break_gold',
    ];
    let allowedCount = 0;
    for (const cue of brickCues) {
      t += 25; // passes per-cue 22ms cooldown, stays inside 155ms..180ms voice duration
      const res = core.acquireCue(cue, t);
      if (res.allowed) allowedCount++;
    }
    assert(
      allowedCount === 4,
      `Expected shared brick-break burst cap of exactly 4 concurrent voices, got ${allowedCount}`
    );

    // After voices expire (>200ms later), brick breaks are allowed again
    const afterExpire = core.acquireCue('block_break_stone', t + 250);
    assert(afterExpire.allowed, 'Brick break must be allowed again after active burst voices expire');
  }

  // Test 4: Channel polyphony priority stealing (high-priority SFX evicts low-priority SFX)
  {
    const core = new SoundDirectorCore();
    const base = 6000;
    // Fill all 8 SFX channel slots simultaneously with lower-priority cues (priority 4..6)
    const lowPrioBurst: Array<{ cue: AudioCueId; offset: number }> = [
      { cue: 'ether_collect', offset: 0 }, // dur 150, prio 5
      { cue: 'drachma_collect', offset: 2 }, // dur 110, prio 4
      { cue: 'laser_bolt', offset: 4 }, // dur 115, prio 4
      { cue: 'block_armor_hit', offset: 6 }, // dur 140, prio 6
      { cue: 'poseidon_water_drain', offset: 8 }, // dur 190, prio 6
      { cue: 'drachma_collect', offset: 42 }, // dur 110, prio 4
      { cue: 'ether_collect', offset: 48 }, // dur 150, prio 5
      { cue: 'laser_bolt', offset: 62 }, // dur 115, prio 4
    ];
    let filled = 0;
    for (const item of lowPrioBurst) {
      if (core.acquireCue(item.cue, base + item.offset).allowed) filled++;
    }
    assert(filled === 8, `Expected 8 active SFX voices filling channel cap, got ${filled}`);

    // Another low-priority wall_hit (prio 3) must be denied when channel is full of prio >= 4
    const deniedLow = core.acquireCue('wall_hit', base + 70);
    assert(!deniedLow.allowed, 'Low-priority wall_hit (prio 3) must not steal from prio >= 4 voices');

    // High-priority Athena shield reflect (prio 8) MUST steal a slot from the lowest-priority voice!
    const stolenHigh = core.acquireCue('athena_shield_reflect', base + 72);
    assert(
      stolenHigh.allowed,
      'High-priority athena_shield_reflect (prio 8) must steal a channel slot on overflow'
    );
    assert(
      core.getActiveVoiceCount(undefined, base + 72) === 8,
      'Active SFX voice count must remain capped at 8 after priority steal'
    );
  }

  // Test 5: Variation rotation & organic pitch/detune bounds
  {
    const core = new SoundDirectorCore();
    const spec = AUDIO_CUE_REGISTRY.block_break_stone;
    const vars: number[] = [];
    const rngValues = [0.0, 0.5, 1.0, 0.25, 0.75];
    let t = 9000;
    for (let i = 0; i < 5; i++) {
      t += 200; // past voice duration & cooldown
      const val = rngValues[i];
      const res = core.acquireCue('block_break_stone', t, () => val);
      assert(res.allowed, `Step ${i} should be allowed`);
      vars.push(res.variationIndex);
      assert(
        res.pitchScale >= 1 - spec.pitchJitter - 1e-9 &&
          res.pitchScale <= 1 + spec.pitchJitter + 1e-9,
        `pitchScale ${res.pitchScale} exceeded ±${spec.pitchJitter}`
      );
      assert(
        Math.abs(res.detuneCents) <= spec.detuneCents + 1e-9,
        `detuneCents ${res.detuneCents} exceeded ±${spec.detuneCents}`
      );
    }
    assert(
      vars.join(',') === '0,1,2,3,0',
      `Expected round-robin variation rotation 0,1,2,3,0 to eliminate machine-gunning, got ${vars.join(',')}`
    );
  }

  // Test 6: Music ducking (-4 dB to -6 dB for ~0.4s+) on boss entrance, power trigger & Zeus telegraph
  {
    const core = new SoundDirectorCore();
    const t0 = 12000;
    assert(!core.getDuckingState(t0).active, 'Ducking should start inactive');

    const zeusIntro = core.acquireCue('boss_entrance_zeus', t0);
    assert(zeusIntro.allowed, 'boss_entrance_zeus must trigger');
    const duckMid = core.getDuckingState(t0 + 200);
    assert(duckMid.active, 'Music ducking must be active 200ms into Zeus entrance');
    assert(
      duckMid.amountDb <= -4 && duckMid.amountDb >= -6.5,
      `Expected Zeus entrance ducking between -4dB and -6dB, got ${duckMid.amountDb}dB`
    );
    assert(
      Math.abs(duckMid.linearGain - dbToGain(duckMid.amountDb)) < 1e-6,
      'Ducking linearGain must match dbToGain(amountDb)'
    );

    const duckAfter = core.getDuckingState(t0 + 500);
    assert(!duckAfter.active, 'Music ducking must release cleanly after durationSec expires');

    // Zeus telegraph & power pool stinger also duck music cleanly
    const t1 = 14000;
    core.acquireCue('zeus_telegraph', t1);
    const duckTelegraph = core.getDuckingState(t1 + 100);
    assert(
      duckTelegraph.active && duckTelegraph.amountDb === -5.0,
      `Expected -5dB ducking on zeus_telegraph, got ${duckTelegraph.amountDb}`
    );

    const t2 = 16000;
    core.acquireCue('power_pool_stinger', t2);
    const duckPower = core.getDuckingState(t2 + 120);
    assert(
      duckPower.active && duckPower.amountDb <= -4.0,
      `Expected >=4dB ducking on power_pool_stinger, got ${duckPower.amountDb}`
    );
  }

  // Test 7: Instant mute & per-category volume controls (sfx, boss, ui, music)
  {
    const core = new SoundDirectorCore();
    core.setCategoryVolume('boss', 0.5);
    assert(core.getCategoryVolume('boss') === 0.5, 'Expected boss volume to update to 0.5');

    const resHalf = core.acquireCue('boss_hit', 20000);
    assert(resHalf.allowed, 'boss_hit should play when unmuted');
    const expectedGain = dbToGain(AUDIO_CUE_REGISTRY.boss_hit.volumeDb) * 0.5;
    assert(
      Math.abs(resHalf.gain - expectedGain) < 1e-6,
      `Expected boss_hit gain ${expectedGain}, got ${resHalf.gain}`
    );

    core.setMuted(true);
    assert(core.getCategoryVolume('boss') === 0, 'Muted category volume must report 0');
    const resMuted = core.acquireCue('paddle_hit', 20500);
    assert(!resMuted.allowed, 'Instant mute must block all cues immediately');

    core.setMuted(false);
    const resUnmuted = core.acquireCue('paddle_hit', 20600);
    assert(resUnmuted.allowed, 'Unmuting must immediately restore cue playback');
  }

  // Test 8: Adaptive tension music modes (ambient vs sub_boss vs final_boss + HP intensity acceleration)
  {
    assert(getMusicTempoMs('ambient', 1.0) === 340, 'Ambient music tempo must be 340ms');
    assert(
      getMusicTempoMs('sub_boss', 1.0) < getMusicTempoMs('ambient', 1.0),
      'Sub-boss music tempo must be faster and tenser than regular phases'
    );
    assert(
      getMusicTempoMs('sub_boss', 0.3) < getMusicTempoMs('sub_boss', 1.0),
      'Sub-boss music must accelerate further at low HP'
    );
    assert(
      getMusicTempoMs('final_boss', 1.0) < getMusicTempoMs('sub_boss', 1.0) &&
        getMusicTempoMs('final_boss', 0.4) < getMusicTempoMs('final_boss', 1.0),
      'Final boss music must be the most intense and accelerate in Phase 2'
    );

    SoundDirector.setMusicMode('sub_boss', 1.0);
    assert(SoundDirector.getMusicMode() === 'sub_boss', 'SoundDirector must switch to sub_boss music mode');
    SoundDirector.setMusicMode('final_boss', 1.0);
    assert(SoundDirector.getMusicMode() === 'final_boss', 'SoundDirector must switch to final_boss music mode');
    SoundDirector.setMusicMode('ambient', 1.0);
    assert(SoundDirector.getMusicMode() === 'ambient', 'SoundDirector must restore ambient music mode');
  }

  console.log('ALL 8 SOUND DIRECTOR AUDIO TESTS PASSED');
}

runAudioDirectorTests();
