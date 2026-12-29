// bridgebound/g194-phase-cues.mjs
// G194: Boss Phase-Transition & Break Cue Coordinator.
// Deduplicates rapid phase-shift notifications and fans out a single cohesive
// multi-channel cue across G131 choreography interrupts, G148 audio ducking,
// G142 haptics, and G133 trauma^2 camera/hit-stop feel while respecting
// prefers-reduced-motion, pause state, and duplicate-event suppression.

export const DEFAULT_PHASE_CUE_DEDUP_MS = 350;

/**
 * Create a deduplicated phase-transition cue coordinator.
 */
export function createPhaseCueCoordinator({
  dedupWindowMs = DEFAULT_PHASE_CUE_DEDUP_MS,
  audioMixer = null,
  haptics = null,
  feelSequencer = null,
  onCueDispatched = null,
} = {}) {
  const windowMs = Math.min(2000, Math.max(50, Math.round(Number(dedupWindowMs) || DEFAULT_PHASE_CUE_DEDUP_MS)));
  let lastKey = '';
  let cooldownMs = 0;
  let dispatchedCount = 0;
  let suppressedCount = 0;

  function step(dtMs, { paused = false } = {}) {
    if (paused || !Number.isFinite(dtMs) || dtMs <= 0) return;
    if (cooldownMs > 0) {
      cooldownMs = Math.max(0, cooldownMs - dtMs);
      if (cooldownMs === 0) lastKey = '';
    }
  }

  function dispatch({
    bossId = 0,
    kind = 'phase_shift',
    phase = 2,
    settings = null,
    dirX = 0,
    dirY = 0,
  } = {}) {
    const key = `${bossId}:${kind}:${phase}`;
    if (cooldownMs > 0 && key === lastKey) {
      suppressedCount += 1;
      return { dispatched: false, reason: 'deduped', key };
    }

    lastKey = key;
    cooldownMs = windowMs;
    dispatchedCount += 1;

    const isBreak = kind === 'stagger_break' || kind === 'pattern_interrupt';
    const duckPreset = isBreak ? 'stagger_break' : 'boss_phase';
    const hapticPattern = kind === 'stagger_break' ? 'stagger_break' : 'boss_phase';
    const hitStopMs = isBreak ? 58 : 35;
    const traumaAdd = isBreak ? 0.42 : 0.28;

    audioMixer?.trigger?.(duckPreset);
    haptics?.trigger?.(hapticPattern, { settings });
    feelSequencer?.triggerImpact?.({
      hitStopMs,
      traumaAdd,
      dirX,
      dirY,
      settings,
    });

    const payload = {
      key,
      bossId,
      kind,
      phase,
      duckPreset,
      hapticPattern,
      hitStopMs,
      traumaAdd,
    };
    if (typeof onCueDispatched === 'function') {
      onCueDispatched(payload);
    }

    return { dispatched: true, reason: 'ok', ...payload };
  }

  return {
    get dispatchedCount() {
      return dispatchedCount;
    },
    get suppressedCount() {
      return suppressedCount;
    },
    step,
    dispatch,
    reset() {
      lastKey = '';
      cooldownMs = 0;
    },
  };
}
