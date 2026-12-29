// bridgebound/g173-gpu-budget.mjs
// G173: GPU Draw-Call Budget Monitor & Monotonic Geometry/Texture Leak Detector.
// Tracks Three.js `renderer.info` counters inside fixed typed-array rings (zero heap churn),
// checking mobile/desktop ceilings and flagging monotonic resource growth across waves.

export const GPU_BUDGETS = Object.freeze({
  mobile: Object.freeze({ maxDrawCalls: 100, maxTriangles: 150_000, maxGeometries: 160, maxTextures: 32 }),
  desktop: Object.freeze({ maxDrawCalls: 220, maxTriangles: 450_000, maxGeometries: 280, maxTextures: 64 }),
});

/**
 * Create a lightweight GPU budget & leak tracker.
 * Sample once per wave or every few seconds (not every frame) for drift accuracy.
 */
export function createGpuBudgetMonitor({ profile = 'desktop', historySize = 16, monotonicStreakThreshold = 5 } = {}) {
  const cap = Math.min(64, Math.max(8, Math.floor(Number(historySize) || 16)));
  const budget = GPU_BUDGETS[profile] || GPU_BUDGETS.desktop;
  const geomRing = new Uint32Array(cap);
  const texRing = new Uint32Array(cap);
  const callRing = new Uint32Array(cap);
  const triRing = new Uint32Array(cap);

  let count = 0;
  let cursor = 0;
  let geomRiseStreak = 0;
  let texRiseStreak = 0;
  let lastGeom = 0;
  let lastTex = 0;

  function record(rendererInfo) {
    const calls = Math.max(0, Math.floor(Number(rendererInfo?.render?.calls) || 0));
    const triangles = Math.max(0, Math.floor(Number(rendererInfo?.render?.triangles) || 0));
    const geometries = Math.max(0, Math.floor(Number(rendererInfo?.memory?.geometries) || 0));
    const textures = Math.max(0, Math.floor(Number(rendererInfo?.memory?.textures) || 0));

    if (count > 0) {
      geomRiseStreak = geometries > lastGeom ? geomRiseStreak + 1 : 0;
      texRiseStreak = textures > lastTex ? texRiseStreak + 1 : 0;
    }
    lastGeom = geometries;
    lastTex = textures;

    const idx = cursor % cap;
    cursor = (cursor + 1) | 0;
    geomRing[idx] = geometries;
    texRing[idx] = textures;
    callRing[idx] = calls;
    triRing[idx] = triangles;
    if (count < cap) count += 1;

    return evaluate();
  }

  function slopeOf(ring) {
    if (count < 2) return 0;
    const newestIdx = (cursor - 1 + cap) % cap;
    const oldestIdx = count < cap ? 0 : cursor % cap;
    return Number(((ring[newestIdx] - ring[oldestIdx]) / (count - 1)).toFixed(2));
  }

  function evaluate() {
    const warnings = [];
    const latestIdx = count > 0 ? (cursor - 1 + cap) % cap : 0;
    const calls = count > 0 ? callRing[latestIdx] : 0;
    const triangles = count > 0 ? triRing[latestIdx] : 0;
    const geometries = count > 0 ? geomRing[latestIdx] : 0;
    const textures = count > 0 ? texRing[latestIdx] : 0;

    if (calls > budget.maxDrawCalls) warnings.push(`draw_calls_over_budget:${calls}/${budget.maxDrawCalls}`);
    if (triangles > budget.maxTriangles) warnings.push(`triangles_over_budget:${triangles}/${budget.maxTriangles}`);
    if (geometries > budget.maxGeometries) warnings.push(`geometries_over_budget:${geometries}/${budget.maxGeometries}`);
    if (textures > budget.maxTextures) warnings.push(`textures_over_budget:${textures}/${budget.maxTextures}`);
    if (geomRiseStreak >= monotonicStreakThreshold) warnings.push(`geometry_leak_suspect_streak:${geomRiseStreak}`);
    if (texRiseStreak >= monotonicStreakThreshold) warnings.push(`texture_leak_suspect_streak:${texRiseStreak}`);

    return {
      ok: warnings.length === 0,
      profile: profile in GPU_BUDGETS ? profile : 'desktop',
      latest: { calls, triangles, geometries, textures },
      driftPerSample: {
        geometries: slopeOf(geomRing),
        textures: slopeOf(texRing),
      },
      warnings,
    };
  }

  return {
    record,
    evaluate,
    reset() {
      geomRing.fill(0);
      texRing.fill(0);
      callRing.fill(0);
      triRing.fill(0);
      count = 0;
      cursor = 0;
      geomRiseStreak = 0;
      texRiseStreak = 0;
      lastGeom = 0;
      lastTex = 0;
    },
  };
}
