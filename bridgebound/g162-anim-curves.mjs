// bridgebound/g162-anim-curves.mjs
// G162: Analytical Cubic-Bezier Solver, Volume-Preserving Squash/Stretch & Pose Phase Blender.
// Matches CSS cubic-bezier(x1, y1, x2, y2) timing semantics using Newton-Raphson with
// bisection fallback, plus volume-preserving 3D anticipation/overshoot rigs honoring reducedMotion.

function cubicSample(t, p1, p2) {
  const u = 1 - t;
  return 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t;
}

function cubicDerivative(t, p1, p2) {
  const u = 1 - t;
  return 3 * u * u * p1 + 6 * u * t * (p2 - p1) + 3 * t * t * (1 - p2);
}

/**
 * Create a CSS-compatible `cubic-bezier(x1, y1, x2, y2)` easing function.
 * Allows overshoot y values (`y1`/`y2` outside `[0, 1]`) while keeping x clamped to `[0, 1]`.
 */
export function createCubicBezier(x1, y1, x2, y2) {
  const cx1 = Math.min(1, Math.max(0, Number(x1) || 0));
  const cx2 = Math.min(1, Math.max(0, Number(x2) || 1));
  const cy1 = Number.isFinite(y1) ? y1 : 0;
  const cy2 = Number.isFinite(y2) ? y2 : 1;

  return function ease(x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;

    // Newton-Raphson solve for parameter u where B_x(u) = x.
    let u = x;
    for (let i = 0; i < 6; i += 1) {
      const err = cubicSample(u, cx1, cx2) - x;
      if (Math.abs(err) < 1e-5) {
        return cubicSample(u, cy1, cy2);
      }
      const slope = cubicDerivative(u, cx1, cx2);
      if (Math.abs(slope) < 1e-6) break;
      const nextU = u - err / slope;
      if (nextU < 0 || nextU > 1) break;
      u = nextU;
    }

    // Guaranteed convergence bisection fallback.
    let lo = 0;
    let hi = 1;
    u = x;
    for (let i = 0; i < 12; i += 1) {
      const val = cubicSample(u, cx1, cx2);
      if (Math.abs(val - x) < 1e-5) break;
      if (val < x) lo = u;
      else hi = u;
      u = (lo + hi) * 0.5;
    }
    return cubicSample(u, cy1, cy2);
  };
}

export const EASING_PRESETS = Object.freeze({
  easeOutCrisp: createCubicBezier(0.22, 1, 0.36, 1),
  anticipate: createCubicBezier(0.36, -0.35, 0.65, 1),
  overshoot: createCubicBezier(0.34, 1.42, 0.64, 1),
  sharpStrike: createCubicBezier(0.75, 0, 0.9, 0.3),
});

/**
 * Compute volume-preserving 3D squash & stretch scale triplet (`scaleX * scaleY * scaleZ === 1`).
 * Positive `stretchAmount` elongates vertically; negative squashes wide on impact.
 */
export function squashStretchPreserveVolume(stretchAmount, { reducedMotion = false, maxStretch = 0.32 } = {}) {
  if (reducedMotion || !Number.isFinite(stretchAmount) || Math.abs(stretchAmount) < 0.001) {
    return { scaleX: 1, scaleY: 1, scaleZ: 1 };
  }
  const clamped = Math.max(-maxStretch, Math.min(maxStretch, stretchAmount));
  const scaleY = Math.max(0.5, 1 + clamped);
  const scaleXZ = 1 / Math.sqrt(scaleY);
  return {
    scaleX: Number(scaleXZ.toFixed(4)),
    scaleY: Number(scaleY.toFixed(4)),
    scaleZ: Number(scaleXZ.toFixed(4)),
  };
}

/**
 * Sample an expressive melee / slam rig envelope across normalized beat progress `[0, 1]`.
 * Pairs cleanly with G131 (`bridgebound-choreography.ts`) beats: windup, strike, feint, recover.
 */
export function sampleCombatPoseEnvelope(kind, normalizedProgress, { reducedMotion = false } = {}) {
  const t = Math.min(1, Math.max(0, Number.isFinite(normalizedProgress) ? normalizedProgress : 0));
  if (reducedMotion) {
    return { leanRad: 0, liftY: 0, scaleX: 1, scaleY: 1, scaleZ: 1 };
  }

  if (kind === 'windup') {
    const e = EASING_PRESETS.anticipate(t);
    const sq = squashStretchPreserveVolume(-0.18 * Math.sin(t * Math.PI * 0.5));
    return { leanRad: Number((-0.26 * e).toFixed(4)), liftY: Number((0.08 * e).toFixed(4)), ...sq };
  }
  if (kind === 'strike') {
    const e = EASING_PRESETS.sharpStrike(t);
    const sq = squashStretchPreserveVolume(0.24 * Math.sin(t * Math.PI));
    return { leanRad: Number((-0.26 + 0.62 * e).toFixed(4)), liftY: Number((-0.05 * e).toFixed(4)), ...sq };
  }
  if (kind === 'feint') {
    const wave = Math.sin(t * Math.PI * 2);
    const sq = squashStretchPreserveVolume(-0.08 * Math.abs(wave));
    return { leanRad: Number((-0.14 * wave).toFixed(4)), liftY: Number((0.05 * Math.sin(t * Math.PI)).toFixed(4)), ...sq };
  }
  // recover
  const e = EASING_PRESETS.easeOutCrisp(t);
  const sq = squashStretchPreserveVolume(-0.12 * (1 - e));
  return { leanRad: Number((0.36 * (1 - e)).toFixed(4)), liftY: 0, ...sq };
}
