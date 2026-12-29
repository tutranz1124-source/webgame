// bridgebound/g109-ambient-drone.mjs
// G109: Zero-asset procedural ambient drone with realm harmonic roots & adaptive combat intensity.
// Design references:
// - web.dev/articles/media/audio-effects (OscillatorNode -> BiquadFilterNode lowpass modulation)
// - css-tricks.com/introduction-web-audio-api (stopped oscillators cannot restart -> rebuild nodes cleanly)
// - Abhiroop1122/drone-machine (crossfaded ambient bed aesthetics)
// - MDN DynamicsCompressorNode / g105-audio-bus.mjs gain routing

const REALM_HARMONICS = {
  citadel: { rootHz: 73.42, fifthHz: 110.0, baseCutoffHz: 260, peakCutoffHz: 680 }, // D2 / A2
  frost: { rootHz: 65.41, fifthHz: 98.0, baseCutoffHz: 320, peakCutoffHz: 840 },    // C2 / G2
  hollow: { rootHz: 61.74, fifthHz: 92.5, baseCutoffHz: 210, peakCutoffHz: 580 },   // B1 / F#2
};

/**
 * Create an adaptive dual-oscillator lowpass drone that silently stays idle when paused,
 * muted, or tab-hidden, and safely rebuilds oscillators on resume.
 */
export function createRealmAmbientDrone(audioCtx, destinationNode = null) {
  if (!audioCtx || typeof audioCtx.createOscillator !== 'function') {
    return {
      running: false,
      start() {},
      update() {},
      setPaused() {},
      setMuted() {},
      stop() {},
      dispose() {},
    };
  }

  const dest = destinationNode || audioCtx.destination;
  let rootOsc = null;
  let fifthOsc = null;
  let filter = null;
  let droneGain = null;
  let running = false;
  let paused = false;
  let muted = false;
  let hidden = false;
  let realm = 'citadel';
  let intensity = 0; // 0 = calm bridge, 0.5 = boss phase 2, 1.0 = boss phase 3 / Fever
  let baseLevel = 0.045;

  function teardownNodes() {
    const nodes = [rootOsc, fifthOsc, filter, droneGain];
    rootOsc = null;
    fifthOsc = null;
    filter = null;
    droneGain = null;
    running = false;
    for (const n of nodes) {
      if (!n) continue;
      try {
        if (typeof n.stop === 'function') n.stop();
      } catch {
        // Already stopped.
      }
      try {
        if (typeof n.disconnect === 'function') n.disconnect();
      } catch {
        // Safe cleanup.
      }
    }
  }

  function applyTargets(immediate = false) {
    if (!running || !filter || !droneGain) return;
    const now = audioCtx.currentTime;
    const spec = REALM_HARMONICS[realm] || REALM_HARMONICS.citadel;
    const t = Math.min(1, Math.max(0, intensity));
    const targetCutoff = spec.baseCutoffHz + (spec.peakCutoffHz - spec.baseCutoffHz) * t;
    const shouldSound = !paused && !muted && !hidden;
    const targetGain = shouldSound ? baseLevel * (0.75 + t * 0.65) : 0.0001;

    if (immediate) {
      rootOsc?.frequency.setValueAtTime(spec.rootHz, now);
      fifthOsc?.frequency.setValueAtTime(spec.fifthHz, now);
      filter.frequency.setValueAtTime(targetCutoff, now);
      droneGain.gain.setValueAtTime(targetGain, now);
      return;
    }

    rootOsc?.frequency.setTargetAtTime(spec.rootHz, now, 0.25);
    fifthOsc?.frequency.setTargetAtTime(spec.fifthHz, now, 0.25);
    filter.frequency.setTargetAtTime(targetCutoff, now, 0.18);
    droneGain.gain.setTargetAtTime(targetGain, now, shouldSound ? 0.2 : 0.08);
  }

  function start({ nextRealm = realm, nextIntensity = intensity, level = baseLevel } = {}) {
    realm = REALM_HARMONICS[nextRealm] ? nextRealm : 'citadel';
    intensity = Math.min(1, Math.max(0, Number(nextIntensity) || 0));
    baseLevel = Math.min(0.12, Math.max(0.005, Number(level) || 0.045));
    if (running) {
      applyTargets(false);
      return;
    }
    if (paused || muted || hidden) return;

    const spec = REALM_HARMONICS[realm];
    rootOsc = audioCtx.createOscillator();
    fifthOsc = audioCtx.createOscillator();
    filter = audioCtx.createBiquadFilter();
    droneGain = audioCtx.createGain();

    rootOsc.type = 'sawtooth';
    fifthOsc.type = 'triangle';
    rootOsc.frequency.value = spec.rootHz;
    fifthOsc.frequency.value = spec.fifthHz;
    fifthOsc.detune.value = 3; // Subtle slow beating warmth.

    filter.type = 'lowpass';
    filter.Q.value = 1.4;
    filter.frequency.value = spec.baseCutoffHz;
    droneGain.gain.value = 0.0001;

    rootOsc.connect(filter);
    fifthOsc.connect(filter);
    filter.connect(droneGain);
    droneGain.connect(dest);

    rootOsc.start();
    fifthOsc.start();
    running = true;
    applyTargets(false);
  }

  const handleVisibility = () => {
    hidden = typeof document !== 'undefined' && document.hidden;
    applyTargets(false);
  };
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', handleVisibility);
  }

  return {
    get running() {
      return running;
    },
    start,
    update({ nextRealm, nextIntensity } = {}) {
      if (nextRealm && REALM_HARMONICS[nextRealm]) realm = nextRealm;
      if (typeof nextIntensity === 'number' && Number.isFinite(nextIntensity)) {
        intensity = Math.min(1, Math.max(0, nextIntensity));
      }
      if (!running && !paused && !muted && !hidden) {
        start({ nextRealm: realm, nextIntensity: intensity });
        return;
      }
      applyTargets(false);
    },
    setPaused(nextPaused) {
      paused = Boolean(nextPaused);
      applyTargets(false);
    },
    setMuted(nextMuted) {
      muted = Boolean(nextMuted);
      if (muted && running) {
        teardownNodes();
        return;
      }
      applyTargets(false);
    },
    stop() {
      teardownNodes();
    },
    dispose() {
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
      teardownNodes();
    },
  };
}
