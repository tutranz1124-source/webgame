// bridgebound/g105-audio-bus.mjs
// Shared zero-asset Web Audio bus for G105A-E:
// - DynamicsCompressorNode master limiter (MDN Web Audio best practice) to prevent clipping
// - Priority-aware voice pool with steal-quietest eviction (Robert Nystrom Object Pool pattern)
// - Seeded +-6% pitch jitter for non-fatiguing SFX repetition (inspired by ZzFX / game-feel tuning)

function createSeededPitchRng(seed = 0x51a7f31d) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Create a bounded Web Audio master bus with soft limiting and voice stealing.
 * Respects MAX_VOICES = 6, paused state, and mute state.
 */
export function createG105AudioBus(audioCtx, { maxVoices = 6, initialVolume = 0.85, seed = 0x51a7f31d } = {}) {
  if (!audioCtx || typeof audioCtx.createGain !== 'function') {
    return {
      ready: false,
      activeCount: 0,
      setMuted() {},
      setPaused() {},
      setVolume() {},
      reserveVoice() { return null; },
      playTone() { return false; },
      dispose() {},
    };
  }

  const masterGain = audioCtx.createGain();
  masterGain.gain.value = Math.min(1, Math.max(0, initialVolume));

  const compressor =
    typeof audioCtx.createDynamicsCompressor === 'function'
      ? audioCtx.createDynamicsCompressor()
      : null;

  if (compressor) {
    compressor.threshold.value = -14;
    compressor.knee.value = 12;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.14;
    masterGain.connect(compressor);
    compressor.connect(audioCtx.destination);
  } else {
    masterGain.connect(audioCtx.destination);
  }

  const nextRand = createSeededPitchRng(seed);
  /** @type {Array<{id:number,priority:number,gainPeak:number,stopAtSec:number,nodes:any[]}>} */
  const voices = [];
  let nextVoiceId = 1;
  let paused = false;
  let muted = false;
  let volume = Math.min(1, Math.max(0, initialVolume));

  function pruneExpired(now) {
    for (let i = voices.length - 1; i >= 0; i -= 1) {
      if (voices[i].stopAtSec <= now) {
        voices.splice(i, 1);
      }
    }
  }

  function evictLowestPriority(incomingPriority) {
    if (voices.length === 0) return false;
    let victimIdx = -1;
    for (let i = 0; i < voices.length; i += 1) {
      const v = voices[i];
      if (v.priority > incomingPriority) continue;
      if (
        victimIdx === -1 ||
        v.priority < voices[victimIdx].priority ||
        (v.priority === voices[victimIdx].priority && v.gainPeak < voices[victimIdx].gainPeak)
      ) {
        victimIdx = i;
      }
    }
    if (victimIdx === -1) return false;
    const victim = voices.splice(victimIdx, 1)[0];
    for (const node of victim.nodes) {
      try {
        if (typeof node.stop === 'function') node.stop();
        if (typeof node.disconnect === 'function') node.disconnect();
      } catch {
        // Node may already have stopped naturally.
      }
    }
    return true;
  }

  function reserveVoice({ priority = 1, gainPeak = 0.12, durationSec = 0.22 } = {}) {
    if (paused || muted) return null;
    const now = audioCtx.currentTime;
    pruneExpired(now);
    if (voices.length >= maxVoices && !evictLowestPriority(priority)) {
      return null;
    }
    const slot = {
      id: nextVoiceId++,
      priority,
      gainPeak,
      stopAtSec: now + durationSec + 0.02,
      nodes: [],
    };
    voices.push(slot);
    return slot;
  }

  function playTone({
    freqStart = 440,
    freqEnd = 440,
    type = 'triangle',
    durationSec = 0.18,
    gainPeak = 0.12,
    attackSec = 0.015,
    priority = 1,
    jitterRatio = 0.06,
  } = {}) {
    const slot = reserveVoice({ priority, gainPeak, durationSec });
    if (!slot) return false;
    const now = audioCtx.currentTime;
    const jitter = jitterRatio > 0 ? 1 + (nextRand() * 2 - 1) * jitterRatio : 1;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart * jitter), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd * jitter), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.001, gainPeak), now + attackSec);
    gain.gain.exponentialRampToValueAtTime(0.0006, now + durationSec);

    osc.connect(gain);
    gain.connect(masterGain);
    slot.nodes.push(osc, gain);
    osc.start(now);
    osc.stop(now + durationSec + 0.015);
    return true;
  }

  return {
    ready: true,
    get activeCount() {
      pruneExpired(audioCtx.currentTime);
      return voices.length;
    },
    setMuted(nextMuted) {
      muted = Boolean(nextMuted);
      masterGain.gain.value = muted ? 0 : volume;
    },
    setPaused(nextPaused) {
      paused = Boolean(nextPaused);
    },
    setVolume(nextVolume) {
      volume = Math.min(1, Math.max(0, Number(nextVolume) || 0));
      if (!muted) masterGain.gain.value = volume;
    },
    reserveVoice,
    playTone,
    playCatalystProcCue() {
      return playTone({ freqStart: 587.33, freqEnd: 987.77, type: 'triangle', durationSec: 0.16, gainPeak: 0.11, priority: 2 });
    },
    playEncounterOfferCue() {
      return playTone({ freqStart: 392.0, freqEnd: 523.25, type: 'sine', durationSec: 0.24, gainPeak: 0.1, priority: 2 });
    },
    playEncounterCompleteCue() {
      const a = playTone({ freqStart: 523.25, freqEnd: 783.99, type: 'triangle', durationSec: 0.22, gainPeak: 0.13, priority: 3 });
      const b = playTone({ freqStart: 783.99, freqEnd: 1046.5, type: 'sine', durationSec: 0.28, gainPeak: 0.11, priority: 3 });
      return a || b;
    },
    playContractCompleteCue() {
      return playTone({ freqStart: 659.25, freqEnd: 1318.5, type: 'triangle', durationSec: 0.26, gainPeak: 0.12, priority: 3 });
    },
    dispose() {
      for (const v of voices) {
        for (const node of v.nodes) {
          try {
            if (typeof node.stop === 'function') node.stop();
            if (typeof node.disconnect === 'function') node.disconnect();
          } catch {
            // Safe teardown.
          }
        }
      }
      voices.length = 0;
      try { masterGain.disconnect(); } catch {}
      try { compressor?.disconnect(); } catch {}
    },
  };
}
