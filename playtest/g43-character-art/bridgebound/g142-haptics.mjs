// bridgebound/g142-haptics.mjs
// G142: Priority-Arbitrated Procedural Haptic Pulse Sequencer.
// Complements Web Audio & visual cues via W3C Gamepad `vibrationActuator` ("dual-rumble")
// and mobile `navigator.vibrate`, strictly gated by #setup toggle, prefers-reduced-motion,
// pause state, document.hidden, clamped durations (<= 260ms), and dtMs-based cooldown throttling.

export const MAX_HAPTIC_DURATION_MS = 260;
export const DEFAULT_HAPTIC_COOLDOWN_MS = 120;

export const HAPTIC_PATTERNS = Object.freeze({
  perfect_dodge: Object.freeze({
    priority: 3,
    durationMs: 48,
    weakMagnitude: 0.65,
    strongMagnitude: 0.15,
    vibrateSeq: Object.freeze([24]),
  }),
  stagger_break: Object.freeze({
    priority: 5,
    durationMs: 150,
    weakMagnitude: 0.45,
    strongMagnitude: 0.9,
    vibrateSeq: Object.freeze([55, 25, 40]),
  }),
  reaction_proc: Object.freeze({
    priority: 2,
    durationMs: 75,
    weakMagnitude: 0.55,
    strongMagnitude: 0.4,
    vibrateSeq: Object.freeze([32]),
  }),
  cleanse_ward: Object.freeze({
    priority: 2,
    durationMs: 60,
    weakMagnitude: 0.4,
    strongMagnitude: 0.12,
    vibrateSeq: Object.freeze([20, 20, 20]),
  }),
  hero_hit: Object.freeze({
    priority: 4,
    durationMs: 85,
    weakMagnitude: 0.25,
    strongMagnitude: 0.6,
    vibrateSeq: Object.freeze([42]),
  }),
  boss_phase: Object.freeze({
    priority: 5,
    durationMs: 180,
    weakMagnitude: 0.5,
    strongMagnitude: 0.8,
    vibrateSeq: Object.freeze([70, 40, 70]),
  }),
});

function clamp01(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function resolveGamepadActuator(preferredIndex = -1) {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
    return null;
  }
  const pads = navigator.getGamepads();
  if (!pads) return null;
  if (preferredIndex >= 0 && pads[preferredIndex]?.connected) {
    const act = pads[preferredIndex].vibrationActuator;
    if (act && typeof act.playEffect === 'function') return act;
  }
  for (let i = 0; i < pads.length; i += 1) {
    const p = pads[i];
    if (p && p.connected && p.vibrationActuator && typeof p.vibrationActuator.playEffect === 'function') {
      return p.vibrationActuator;
    }
  }
  return null;
}

/**
 * Create a pause-safe, dtMs-throttled haptic sequencer.
 * Higher-priority impacts (e.g., stagger_break) may preempt lower-priority pulses during cooldown.
 */
export function createHapticsSequencer({
  enabled = true,
  intensityScale = 1.0,
  minCooldownMs = DEFAULT_HAPTIC_COOLDOWN_MS,
  gamepadIndex = -1,
} = {}) {
  let isEnabled = Boolean(enabled);
  let scale = clamp01(intensityScale);
  let cooldownRemainingMs = 0;
  let activePriority = 0;
  let activeGamepadIndex = gamepadIndex;
  let pulseCount = 0;

  function canRun({ paused = false, reducedMotion = false, hidden = false } = {}) {
    if (!isEnabled || scale <= 0 || paused || reducedMotion) return false;
    const isHidden = hidden || (typeof document !== 'undefined' && Boolean(document.hidden));
    return !isHidden;
  }

  function stopHardware() {
    const act = resolveGamepadActuator(activeGamepadIndex);
    if (act && typeof act.reset === 'function') {
      try {
        act.reset();
      } catch {
        // Ignore unsupported reset errors.
      }
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(0);
      } catch {
        // Ignore blocked vibrate calls.
      }
    }
    activePriority = 0;
    cooldownRemainingMs = 0;
  }

  function trigger(patternName, context = {}) {
    if (!canRun(context)) return false;
    const def = HAPTIC_PATTERNS[patternName];
    if (!def) return false;

    if (cooldownRemainingMs > 0 && def.priority <= activePriority) {
      return false;
    }

    const durationMs = Math.min(MAX_HAPTIC_DURATION_MS, Math.max(10, Math.round(def.durationMs)));
    const weakMagnitude = clamp01(def.weakMagnitude * scale);
    const strongMagnitude = clamp01(def.strongMagnitude * scale);
    let dispatched = false;

    // Prefer dual-rumble Gamepad actuator when connected, else mobile Vibration API.
    const act = resolveGamepadActuator(activeGamepadIndex);
    if (act) {
      try {
        const res = act.playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          weakMagnitude,
          strongMagnitude,
        });
        if (res && typeof res.catch === 'function') res.catch(() => {});
        dispatched = true;
      } catch {
        dispatched = false;
      }
    } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        const scaledSeq = def.vibrateSeq.map((ms) =>
          Math.min(MAX_HAPTIC_DURATION_MS, Math.max(8, Math.round(ms * (0.6 + 0.4 * scale))))
        );
        dispatched = Boolean(navigator.vibrate(scaledSeq));
      } catch {
        dispatched = false;
      }
    }

    if (dispatched) {
      activePriority = def.priority;
      cooldownRemainingMs = Math.max(minCooldownMs, durationMs);
      pulseCount += 1;
    }
    return dispatched;
  }

  return {
    get enabled() {
      return isEnabled;
    },
    get pulseCount() {
      return pulseCount;
    },
    get cooldownRemainingMs() {
      return cooldownRemainingMs;
    },
    setEnabled(next) {
      isEnabled = Boolean(next);
      if (!isEnabled) stopHardware();
    },
    setIntensity(next) {
      scale = clamp01(next);
      if (scale <= 0) stopHardware();
    },
    setGamepadIndex(idx) {
      activeGamepadIndex = Number.isInteger(idx) ? idx : -1;
    },
    /** Advance cooldown strictly via pause-safe simulation `dtMs`. */
    step(dtMs, { paused = false } = {}) {
      if (paused) return;
      if (!Number.isFinite(dtMs) || dtMs <= 0) return;
      if (cooldownRemainingMs > 0) {
        cooldownRemainingMs = Math.max(0, cooldownRemainingMs - dtMs);
        if (cooldownRemainingMs === 0) {
          activePriority = 0;
        }
      }
    },
    trigger,
    stop: stopHardware,
    dispose: stopHardware,
  };
}
