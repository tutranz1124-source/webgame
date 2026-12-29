// bridgebound/g130-quality-governor.mjs
// G130: Adaptive Render-Quality Governor pairing streaming P2 P95 frame times (G117)
// with dual-threshold Schmitt-trigger hysteresis (G121) to scale DPR, spark bursts,
// and ambient mote density smoothly without cold-start thrashing.

import { createP2Quantile } from './g117-telemetry-aria.mjs';
import { createHysteresisGate } from './g121-hud-smoothing.mjs';

export const QUALITY_TIERS = Object.freeze({
  ultra: Object.freeze({
    id: 'ultra',
    maxDpr: 2.0,
    sparkScale: 1.0,
    ambientMotes: 16,
    shadowsEnabled: true,
  }),
  balanced: Object.freeze({
    id: 'balanced',
    maxDpr: 1.5,
    sparkScale: 0.65,
    ambientMotes: 10,
    shadowsEnabled: true,
  }),
  saver: Object.freeze({
    id: 'saver',
    maxDpr: 1.0,
    sparkScale: 0.35,
    ambientMotes: 4,
    shadowsEnabled: false,
  }),
});

const TIER_ORDER = ['ultra', 'balanced', 'saver'];

/**
 * Create an adaptive quality governor.
 * Waits for `minWarmupSamples` frames before adjusting so initial shader-compile spikes
 * do not immediately force `saver` mode.
 */
export function createQualityGovernor({
  initialMode = 'auto',
  minWarmupSamples = 36,
  windowResetIntervalMs = 15000,
  onTierChange = null,
} = {}) {
  let mode = initialMode === 'auto' || QUALITY_TIERS[initialMode] ? initialMode : 'auto';
  let currentTierIdx = 0; // Start at `ultra` (or `balanced` on low-core devices if overridden).
  let windowElapsedMs = 0;

  const p95 = createP2Quantile(0.95);

  // Drop a tier if P95 stays >= 24ms (~<42 FPS); recover only once P95 <= 17.5ms (~>=57 FPS).
  const downgradeGate = createHysteresisGate({
    enterAt: 24.0,
    exitAt: 19.0,
    direction: 'above',
    minHoldMs: 2500,
  });
  const upgradeGate = createHysteresisGate({
    enterAt: 16.8,
    exitAt: 18.8,
    direction: 'below',
    minHoldMs: 6000,
  });

  function resolveEffectiveTier({ reducedMotion = false } = {}) {
    const base = mode === 'auto' ? QUALITY_TIERS[TIER_ORDER[currentTierIdx]] : QUALITY_TIERS[mode];
    if (!reducedMotion) return base;
    return {
      ...base,
      sparkScale: Math.min(base.sparkScale, 0.3),
      ambientMotes: Math.min(base.ambientMotes, 4),
    };
  }

  return {
    getMode: () => mode,
    getTierId: () => (mode === 'auto' ? TIER_ORDER[currentTierIdx] : mode),
    getP95Ms: () => Number(p95.estimate().toFixed(2)),
    setMode(nextMode) {
      if (nextMode !== 'auto' && !QUALITY_TIERS[nextMode]) return false;
      mode = nextMode;
      if (typeof onTierChange === 'function') {
        onTierChange(resolveEffectiveTier());
      }
      return true;
    },
    /** Feed raw frame duration in ms (skip while paused, tab-hidden, or manual override). */
    recordFrame(frameMs, { paused = false, hidden = false, reducedMotion = false } = {}) {
      if (paused || hidden || !Number.isFinite(frameMs) || frameMs <= 0 || frameMs > 250) {
        return resolveEffectiveTier({ reducedMotion });
      }
      if (mode !== 'auto') {
        return resolveEffectiveTier({ reducedMotion });
      }

      p95.push(frameMs);
      windowElapsedMs += frameMs;

      if (p95.count >= minWarmupSamples) {
        const est = p95.estimate();
        const shouldDrop = downgradeGate.update(est, frameMs);
        const shouldRaise = upgradeGate.update(est, frameMs);

        if (shouldDrop && currentTierIdx < TIER_ORDER.length - 1) {
          currentTierIdx += 1;
          downgradeGate.reset(false);
          upgradeGate.reset(false);
          p95.reset();
          windowElapsedMs = 0;
          if (typeof onTierChange === 'function') {
            onTierChange(resolveEffectiveTier({ reducedMotion }));
          }
        } else if (shouldRaise && !shouldDrop && currentTierIdx > 0) {
          currentTierIdx -= 1;
          downgradeGate.reset(false);
          upgradeGate.reset(false);
          p95.reset();
          windowElapsedMs = 0;
          if (typeof onTierChange === 'function') {
            onTierChange(resolveEffectiveTier({ reducedMotion }));
          }
        }
      }

      // Periodically refresh estimator window so old spikes fade out naturally.
      if (windowElapsedMs >= windowResetIntervalMs) {
        p95.reset();
        windowElapsedMs = 0;
      }

      return resolveEffectiveTier({ reducedMotion });
    },
    getConfig: resolveEffectiveTier,
    reset() {
      currentTierIdx = 0;
      windowElapsedMs = 0;
      p95.reset();
      downgradeGate.reset(false);
      upgradeGate.reset(false);
    },
  };
}
