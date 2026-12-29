// bridgebound/g156-foley-synth.mjs
// G156: Pooled Paul Kellet Pink/White Noise Procedural Foley Synthesizer.
// Upgrades flat oscillator beeps with realistic filtered noise bursts (slash whoosh, ice shatter,
// burn sizzle, shield parry, stone footstep) using pre-baked pooled AudioBuffers (zero GC per hit).
// Design references:
// - Paul Kellet refined pink noise (-3 dB/octave) method:
//   https://docs.swmansion.com/react-native-audio-api/docs/guides/noise-generation/
// - Ryosuke, "Generating Pink Noise for Audio Worklets" (Aug 2025):
//   https://whoisryosuke.com/blog/2025/generating-pink-noise-for-audio-worklets/

function createMulberry32(seed = 0x9e3779b9) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fill a Float32Array with Paul Kellet's refined pink noise (-3 dB/octave),
 * normalized safely to prevent buffer clipping.
 */
export function generatePinkNoiseSamples(target, seed = 0x4b1d9f01) {
  const rand = createMulberry32(seed);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < target.length; i += 1) {
    const white = rand() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
    b6 = white * 0.115926;
    target[i] = Math.max(-1, Math.min(1, pink * 0.11));
  }
  return target;
}

export function generateWhiteNoiseSamples(target, seed = 0x2c1b3c6d) {
  const rand = createMulberry32(seed);
  for (let i = 0; i < target.length; i += 1) {
    target[i] = rand() * 2 - 1;
  }
  return target;
}

export const FOLEY_PRESETS = Object.freeze({
  slash_whoosh: Object.freeze({ noise: 'pink', filterType: 'bandpass', freqStart: 420, freqEnd: 1400, q: 1.8, durationSec: 0.14, gainPeak: 0.18, priority: 2 }),
  ice_shatter: Object.freeze({ noise: 'white', filterType: 'highpass', freqStart: 3200, freqEnd: 1600, q: 1.2, durationSec: 0.19, gainPeak: 0.16, priority: 3 }),
  burn_sizzle: Object.freeze({ noise: 'white', filterType: 'bandpass', freqStart: 2400, freqEnd: 3800, q: 0.9, durationSec: 0.16, gainPeak: 0.12, priority: 1 }),
  shield_parry: Object.freeze({ noise: 'white', filterType: 'bandpass', freqStart: 1800, freqEnd: 780, q: 5.0, durationSec: 0.15, gainPeak: 0.2, priority: 4 }),
  stone_step: Object.freeze({ noise: 'pink', filterType: 'lowpass', freqStart: 360, freqEnd: 120, q: 1.0, durationSec: 0.09, gainPeak: 0.14, priority: 1 }),
});

/**
 * Create a pooled procedural foley synthesizer sharing two pre-baked AudioBuffers.
 * Routes through `audioBus.reserveVoice(...)` when provided (honoring MAX_VOICES = 6),
 * else plays directly into `destinationNode` with internal mute/pause guards.
 */
export function createFoleySynth(audioCtx, { audioBus = null, destinationNode = null, seed = 0x71e49a2b } = {}) {
  if (!audioCtx || typeof audioCtx.createBuffer !== 'function') {
    return {
      ready: false,
      play() { return false; },
      setMuted() {},
      setPaused() {},
      dispose() {},
    };
  }

  const sampleRate = audioCtx.sampleRate || 44100;
  const length = Math.round(sampleRate * 0.5); // Half-second reusable loopable pool.

  const pinkBuffer = audioCtx.createBuffer(1, length, sampleRate);
  generatePinkNoiseSamples(pinkBuffer.getChannelData(0), seed);

  const whiteBuffer = audioCtx.createBuffer(1, length, sampleRate);
  generateWhiteNoiseSamples(whiteBuffer.getChannelData(0), seed ^ 0x517cc1b7);

  const rand = createMulberry32(seed ^ 0x9e3779b9);
  const dest = destinationNode || audioCtx.destination;
  let muted = false;
  let paused = false;
  let disposed = false;

  function play(presetName, { gainScale = 1.0 } = {}) {
    if (disposed || muted || paused) return false;
    const preset = FOLEY_PRESETS[presetName];
    if (!preset) return false;

    const scaledPeak = Math.min(0.4, Math.max(0.005, preset.gainPeak * (Number(gainScale) || 1)));
    const slot =
      audioBus && typeof audioBus.reserveVoice === 'function'
        ? audioBus.reserveVoice({ priority: preset.priority, gainPeak: scaledPeak, durationSec: preset.durationSec })
        : null;
    if (audioBus && !slot) return false;

    const now = audioCtx.currentTime;
    const jitter = 1 + (rand() * 2 - 1) * 0.06; // Seeded +-6% filter jitter.
    const offsetSec = rand() * Math.max(0, 0.5 - preset.durationSec - 0.02);

    const src = audioCtx.createBufferSource();
    src.buffer = preset.noise === 'pink' ? pinkBuffer : whiteBuffer;

    const filter = audioCtx.createBiquadFilter();
    filter.type = preset.filterType;
    filter.Q.value = preset.q;
    filter.frequency.setValueAtTime(Math.max(40, preset.freqStart * jitter), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, preset.freqEnd * jitter), now + preset.durationSec);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(scaledPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + preset.durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    if (slot && Array.isArray(slot.nodes)) {
      slot.nodes.push(src, filter, gain);
    }

    src.start(now, offsetSec, preset.durationSec + 0.015);
    return true;
  }

  return {
    ready: true,
    play,
    setMuted(next) {
      muted = Boolean(next);
    },
    setPaused(next) {
      paused = Boolean(next);
    },
    dispose() {
      disposed = true;
    },
  };
}
