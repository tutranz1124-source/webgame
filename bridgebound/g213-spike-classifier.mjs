// bridgebound/g213-spike-classifier.mjs
// G213: Frame-Time Spike Root-Cause Classifier for G136 Diagnostics.
// Distinguishes expected simulation pauses, WebGL context-loss stalls, initial warm-up
// spikes, and sustained render/particle hitches so tuning focuses on real bottlenecks.

export const SPIKE_BUCKETS = Object.freeze([
  'normal',
  'paused_or_hidden',
  'webgl_context_lost',
  'cold_warmup',
  'sustained_hitch',
]);

/**
 * Classify a single observed frame delta against runtime context.
 */
export function classifyFrameSpike({
  frameMs = 16.6,
  targetFrameMs = 16.67,
  sampleCount = 0,
  warmupSamples = 36,
  paused = false,
  hidden = false,
  contextLost = false,
  consecutiveSpikes = 0,
} = {}) {
  const dt = Number.isFinite(frameMs) && frameMs > 0 ? frameMs : 0;
  const target = Math.max(8, Number(targetFrameMs) || 16.67);
  const ratio = Number((dt / target).toFixed(2));

  if (contextLost) {
    return { bucket: 'webgl_context_lost', ratio, actionable: false, note: 'Paused during WebGL context loss.' };
  }
  if (paused || hidden) {
    return { bucket: 'paused_or_hidden', ratio, actionable: false, note: 'Expected pause or background tab.' };
  }
  if (dt <= target * 1.5) {
    return { bucket: 'normal', ratio, actionable: false, note: 'Within frame budget.' };
  }
  if (sampleCount < warmupSamples) {
    return { bucket: 'cold_warmup', ratio, actionable: false, note: 'Warm-up / shader compile spike.' };
  }
  if (consecutiveSpikes >= 3 || dt >= target * 3.0) {
    return {
      bucket: 'sustained_hitch',
      ratio,
      actionable: true,
      note: 'Check InstancedMesh counts, particle bursts, or quality governor tier.',
    };
  }
  return { bucket: 'normal', ratio, actionable: false, note: 'Transient minor variance.' };
}
