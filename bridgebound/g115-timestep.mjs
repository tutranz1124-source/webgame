// bridgebound/g115-timestep.mjs
// G115: Fixed-timestep accumulator with clamped frame deltas & spiral-of-death protection.
// Design reference: Glenn Fiedler, "Fix Your Timestep!" (gafferongames.com/post/fix_your_timestep/).

/**
 * Create a pause-safe fixed-timestep driver suitable for requestAnimationFrame loops.
 * Discards excessive backlog (e.g., post-tab-switch stalls) so simulations cannot spiral.
 */
export function createFixedTimestep({
  fixedStepMs = 1000 / 60,
  maxFrameMs = 100,
  maxSubsteps = 5,
} = {}) {
  const stepMs = Number.isFinite(fixedStepMs) && fixedStepMs > 0 ? fixedStepMs : 1000 / 60;
  const frameCapMs = Number.isFinite(maxFrameMs) && maxFrameMs > 0 ? maxFrameMs : 100;
  const substepCap = Math.max(1, Math.floor(Number.isFinite(maxSubsteps) ? maxSubsteps : 5));
  let accumulatorMs = 0;

  return {
    stepMs,
    /**
     * Consume raw `rawDeltaMs`, run up to `maxSubsteps` fixed steps via `onFixedStep(stepMs)`,
     * and return `{ stepsRun, alpha, droppedMs }` for smooth visual interpolation.
     */
    advance(rawDeltaMs, onFixedStep, { paused = false } = {}) {
      if (paused || !Number.isFinite(rawDeltaMs) || rawDeltaMs <= 0) {
        if (paused) accumulatorMs = 0;
        return { stepsRun: 0, alpha: 0, droppedMs: 0 };
      }

      const clampedMs = Math.min(frameCapMs, rawDeltaMs);
      let droppedMs = Math.max(0, rawDeltaMs - clampedMs);
      accumulatorMs += clampedMs;

      let stepsRun = 0;
      while (accumulatorMs >= stepMs && stepsRun < substepCap) {
        if (typeof onFixedStep === 'function') {
          onFixedStep(stepMs);
        }
        accumulatorMs -= stepMs;
        stepsRun += 1;
      }

      // If still behind after hitting maxSubsteps, drop excess to prevent spiral-of-death.
      if (accumulatorMs >= stepMs) {
        droppedMs += accumulatorMs;
        accumulatorMs = 0;
      }

      return {
        stepsRun,
        alpha: Math.min(1, Math.max(0, accumulatorMs / stepMs)),
        droppedMs,
      };
    },
    reset() {
      accumulatorMs = 0;
    },
  };
}
