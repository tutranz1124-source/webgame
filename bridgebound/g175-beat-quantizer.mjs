// bridgebound/g175-beat-quantizer.mjs
// G175: Pause-Safe Deterministic Beat-Grid Quantizer & Audio-Visual Pulse Clock.
// Coordinates boss pulse rings, ambient drone swells, and telegraph accents along a
// cohesive BPM grid while honoring prefers-reduced-motion and the >= 260ms windup floor.
// Zero Date.now(), zero Math.random(), zero external dependencies.

export const MIN_QUANTIZER_BPM = 40;
export const MAX_QUANTIZER_BPM = 200;
export const DEFAULT_QUANTIZER_BPM = 116;
export const MIN_QUANTIZED_WINDUP_MS = 260;

function clampBpm(bpm) {
  const n = Number.isFinite(bpm) ? bpm : DEFAULT_QUANTIZER_BPM;
  return Math.min(MAX_QUANTIZER_BPM, Math.max(MIN_QUANTIZER_BPM, n));
}

function normalizeSubdivision(sub) {
  if (sub === 1 || sub === 2 || sub === 4) return sub;
  return 2;
}

/**
 * Create a pause-safe beat-grid quantizer advancing strictly via explicit `dtMs`.
 * Supports smooth BPM transitions (e.g., 116 BPM standard -> 132 BPM Phase 3 / Fever).
 */
export function createBeatQuantizer({
  initialBpm = DEFAULT_QUANTIZER_BPM,
  beatsPerBar = 4,
  subdivisions = 2,
  bpmGlideSpeed = 3.0,
} = {}) {
  let currentBpm = clampBpm(initialBpm);
  let targetBpm = currentBpm;
  const barLen = Math.min(8, Math.max(2, Math.floor(Number(beatsPerBar) || 4)));
  const subPerBeat = normalizeSubdivision(subdivisions);

  let phaseInSub = 0; // [0, 1) within current sub-beat
  let totalSubBeats = 0;
  let totalBeats = 0;
  let totalBars = 0;
  let beatPulse = 0;
  let barPulse = 0;

  function getBeatDurationMs() {
    return 60_000 / currentBpm;
  }

  function getSubDurationMs() {
    return getBeatDurationMs() / subPerBeat;
  }

  function setTargetBpm(nextBpm, { immediate = false } = {}) {
    targetBpm = clampBpm(nextBpm);
    if (immediate) currentBpm = targetBpm;
  }

  /**
   * Advance the beat clock by pause-safe `dtMs`.
   * Bounded transition cap (16) protects against huge frame deltas after tab wake.
   */
  function step(dtMs, { paused = false, reducedMotion = false } = {}) {
    if (paused || !Number.isFinite(dtMs) || dtMs <= 0) {
      return {
        bpm: Number(currentBpm.toFixed(2)),
        beatPhase: Number(((totalSubBeats % subPerBeat + phaseInSub) / subPerBeat).toFixed(4)),
        beatIndexInBar: totalBeats % barLen,
        subBeatTriggered: false,
        beatTriggered: false,
        barTriggered: false,
        beatPulse: reducedMotion ? 0 : Number(beatPulse.toFixed(3)),
        barPulse: reducedMotion ? 0 : Number(barPulse.toFixed(3)),
      };
    }

    const safeDtMs = Math.min(1000, dtMs);
    const dtSec = safeDtMs / 1000;

    if (Math.abs(targetBpm - currentBpm) > 0.05) {
      const alpha = 1 - Math.exp(-Math.max(0.2, bpmGlideSpeed) * dtSec);
      currentBpm += (targetBpm - currentBpm) * alpha;
    } else {
      currentBpm = targetBpm;
    }

    // Decay visual pulses exponentially (WCAG-safe slow fade, zero strobing).
    const pulseFade = Math.exp(-6.5 * dtSec);
    beatPulse *= pulseFade;
    barPulse *= pulseFade;
    if (beatPulse < 0.004) beatPulse = 0;
    if (barPulse < 0.004) barPulse = 0;

    let remainingMs = safeDtMs;
    let subBeatTriggered = false;
    let beatTriggered = false;
    let barTriggered = false;
    let guard = 0;

    while (remainingMs > 0 && guard < 16) {
      guard += 1;
      const subMs = getSubDurationMs();
      const neededMs = Math.max(0.5, (1 - phaseInSub) * subMs);

      if (remainingMs < neededMs) {
        phaseInSub += remainingMs / subMs;
        remainingMs = 0;
        break;
      }

      remainingMs -= neededMs;
      phaseInSub = 0;
      totalSubBeats += 1;
      subBeatTriggered = true;

      if (totalSubBeats % subPerBeat === 0) {
        totalBeats += 1;
        beatTriggered = true;
        beatPulse = 1.0;

        if (totalBeats % barLen === 0) {
          totalBars += 1;
          barTriggered = true;
          barPulse = 1.0;
        }
      }
    }

    return {
      bpm: Number(currentBpm.toFixed(2)),
      beatPhase: Number(((totalSubBeats % subPerBeat + phaseInSub) / subPerBeat).toFixed(4)),
      beatIndexInBar: totalBeats % barLen,
      subBeatTriggered,
      beatTriggered,
      barTriggered,
      beatPulse: reducedMotion ? 0 : Number(beatPulse.toFixed(3)),
      barPulse: reducedMotion ? 0 : Number(barPulse.toFixed(3)),
    };
  }

  /**
   * Compute a quantized delay >= `minDelayMs` snapped up to the next sub-beat boundary
   * so boss rings and audio swells align without violating fairness windup floors.
   */
  function quantizeDelayMs(minDelayMs = MIN_QUANTIZED_WINDUP_MS) {
    const floorMs = Math.max(MIN_QUANTIZED_WINDUP_MS, Number.isFinite(minDelayMs) ? minDelayMs : MIN_QUANTIZED_WINDUP_MS);
    const subMs = getSubDurationMs();
    const toNextSubMs = (1 - phaseInSub) * subMs;
    if (toNextSubMs >= floorMs) {
      return Math.round(toNextSubMs);
    }
    const extraSubs = Math.ceil((floorMs - toNextSubMs) / subMs);
    return Math.round(toNextSubMs + extraSubs * subMs);
  }

  function reset(bpm = targetBpm) {
    currentBpm = clampBpm(bpm);
    targetBpm = currentBpm;
    phaseInSub = 0;
    totalSubBeats = 0;
    totalBeats = 0;
    totalBars = 0;
    beatPulse = 0;
    barPulse = 0;
  }

  return {
    get bpm() {
      return currentBpm;
    },
    get totalBeats() {
      return totalBeats;
    },
    get totalBars() {
      return totalBars;
    },
    getBeatDurationMs,
    getSubDurationMs,
    setTargetBpm,
    quantizeDelayMs,
    step,
    reset,
  };
}
