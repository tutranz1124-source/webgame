// bridgebound/g148-audio-mixer.mjs
// G148: Adaptive Audio Ducking & Sidechain Mixer.
// Smoothly ducks the ambient drone (G109) ~-6 dB during high-priority SFX events
// (Stagger-Break, Boss Phase Shift, Critical Alerts) using pause-safe dtMs attack/release
// ramps so key cues remain clear without raising peak loudness. Zero external assets.

export const DEFAULT_DUCK_GAIN = 0.5; // ~-6.02 dB
export const DEFAULT_ATTACK_MS = 35;
export const DEFAULT_HOLD_MS = 450;
export const DEFAULT_RELEASE_MS = 380;

export const DUCK_PRESETS = Object.freeze({
  stagger_break: Object.freeze({ duckGain: 0.42, holdMs: 650, releaseMs: 420 }),
  boss_phase: Object.freeze({ duckGain: 0.48, holdMs: 800, releaseMs: 520 }),
  critical_alert: Object.freeze({ duckGain: 0.5, holdMs: 450, releaseMs: 360 }),
  cleanse_ward: Object.freeze({ duckGain: 0.7, holdMs: 260, releaseMs: 280 }),
});

function clamp01(value) {
  if (!Number.isFinite(value)) return 1;
  return Math.min(1, Math.max(0.05, value));
}

/**
 * Create a pause-safe sidechain gain controller for Web Audio ambient beds.
 * Returns normalized multiplier `[duckGain..1.0]` each step.
 */
export function createAudioDuckingMixer({
  defaultDuckGain = DEFAULT_DUCK_GAIN,
  attackMs = DEFAULT_ATTACK_MS,
  defaultHoldMs = DEFAULT_HOLD_MS,
  defaultReleaseMs = DEFAULT_RELEASE_MS,
  ambientNodeGain = null,
} = {}) {
  let baseAmbientGain = 1.0;
  let currentDuck = 1.0;
  let targetDuck = 1.0;
  let holdRemainingMs = 0;
  let activeReleaseMs = Math.max(50, defaultReleaseMs);
  let duckCount = 0;

  function applyGain(value) {
    if (ambientNodeGain && typeof ambientNodeGain.gain === 'object') {
      const next = Math.max(0, Math.min(1, baseAmbientGain * value));
      if (typeof ambientNodeGain.gain.setValueAtTime === 'function' && Number.isFinite(ambientNodeGain.context?.currentTime)) {
        ambientNodeGain.gain.setValueAtTime(next, ambientNodeGain.context.currentTime);
      } else {
        ambientNodeGain.gain.value = next;
      }
    }
  }

  function trigger(presetOrOpts = 'critical_alert') {
    const cfg =
      typeof presetOrOpts === 'string'
        ? DUCK_PRESETS[presetOrOpts] || DUCK_PRESETS.critical_alert
        : presetOrOpts || {};

    const nextTarget = clamp01(cfg.duckGain ?? defaultDuckGain);
    const nextHold = Math.max(0, Number.isFinite(cfg.holdMs) ? cfg.holdMs : defaultHoldMs);
    const nextRelease = Math.max(50, Number.isFinite(cfg.releaseMs) ? cfg.releaseMs : defaultReleaseMs);

    // Deeper or longer duck wins without popping upward mid-event.
    if (nextTarget < targetDuck || holdRemainingMs <= 0) {
      targetDuck = nextTarget;
    }
    holdRemainingMs = Math.max(holdRemainingMs, nextHold);
    activeReleaseMs = Math.max(activeReleaseMs, nextRelease);
    duckCount += 1;
    return targetDuck;
  }

  function step(dtMs, { paused = false, muted = false } = {}) {
    if (muted) {
      applyGain(0);
      return 0;
    }
    if (paused || !Number.isFinite(dtMs) || dtMs <= 0) {
      return currentDuck;
    }

    if (holdRemainingMs > 0) {
      holdRemainingMs = Math.max(0, holdRemainingMs - dtMs);
      const attackAlpha = 1 - Math.exp(-dtMs / Math.max(10, attackMs));
      currentDuck += (targetDuck - currentDuck) * attackAlpha;
      if (Math.abs(currentDuck - targetDuck) < 0.005) {
        currentDuck = targetDuck;
      }
    } else {
      targetDuck = 1.0;
      const releaseAlpha = 1 - Math.exp(-dtMs / Math.max(50, activeReleaseMs));
      currentDuck += (1.0 - currentDuck) * releaseAlpha;
      if (Math.abs(1.0 - currentDuck) < 0.005) {
        currentDuck = 1.0;
      }
    }

    applyGain(currentDuck);
    return Number(currentDuck.toFixed(4));
  }

  return {
    get duckMultiplier() {
      return currentDuck;
    },
    get duckCount() {
      return duckCount;
    },
    setBaseAmbientGain(value) {
      baseAmbientGain = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 1));
      applyGain(currentDuck);
    },
    trigger,
    step,
    reset() {
      currentDuck = 1.0;
      targetDuck = 1.0;
      holdRemainingMs = 0;
      activeReleaseMs = Math.max(50, defaultReleaseMs);
      applyGain(1.0);
    },
  };
}
