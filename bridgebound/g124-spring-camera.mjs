// bridgebound/g124-spring-camera.mjs
// G124: Exact Critically Damped Spring Solver & 3D Camera Rig.
// Design reference:
// - Daniel Holden, "Spring-It-On: The Game Developer's Spring-Roll-Call" (April 2021)
//   https://theorangeduck.com/page/spring-roll-call
// - Parameterized by `halflife` (seconds to cover ~half remaining distance with zero overshoot)
//   using exact exponential decay `Math.exp(-y * dtSec)` and velocity-preserving retargeting.

const TWO_LN2 = 2 * Math.LN2;
const MAX_STEP_SEC = 0.1; // Clamped against post-tab-switch dt spikes.

/**
 * Exact critically damped spring step for one scalar axis.
 * Returns `{ x, v }` so target switches preserve momentum without snapping or oscillating.
 */
export function stepCriticallyDampedSpring(x, v, xGoal, halflifeSec, dtSec) {
  if (!Number.isFinite(dtSec) || dtSec <= 0) {
    return { x: Number(x) || 0, v: Number(v) || 0 };
  }
  const safeDt = Math.min(MAX_STEP_SEC, dtSec);
  const safeHalf = Math.max(0.0001, Number.isFinite(halflifeSec) ? halflifeSec : 0.15);
  const y = TWO_LN2 / safeHalf;

  const j0 = x - xGoal;
  const j1 = v + j0 * y;
  const eydt = Math.exp(-y * safeDt);

  return {
    x: eydt * (j0 + j1 * safeDt) + xGoal,
    v: eydt * (v - j1 * y * safeDt),
  };
}

/**
 * Create a velocity-preserving 3D camera + zoom spring rig.
 * Snaps cleanly to target with zero velocity when `reducedMotion` is enabled.
 */
export function createSpringCameraRig({
  initialPos = { x: 0, y: 12, z: 18 },
  initialZoom = 1,
  posHalflifeSec = 0.18,
  zoomHalflifeSec = 0.24,
} = {}) {
  const pos = {
    x: Number(initialPos.x) || 0,
    y: Number(initialPos.y) || 12,
    z: Number(initialPos.z) || 18,
  };
  const vel = { x: 0, y: 0, z: 0 };
  const target = { ...pos };
  let zoom = Number.isFinite(initialZoom) ? initialZoom : 1;
  let zoomVel = 0;
  let targetZoom = zoom;

  return {
    setTarget(nextPos, nextZoom) {
      if (nextPos) {
        if (Number.isFinite(nextPos.x)) target.x = nextPos.x;
        if (Number.isFinite(nextPos.y)) target.y = nextPos.y;
        if (Number.isFinite(nextPos.z)) target.z = nextPos.z;
      }
      if (typeof nextZoom === 'number' && Number.isFinite(nextZoom) && nextZoom > 0.25) {
        targetZoom = nextZoom;
      }
    },
    step(dtMs, { reducedMotion = false } = {}) {
      if (reducedMotion) {
        pos.x = target.x;
        pos.y = target.y;
        pos.z = target.z;
        vel.x = vel.y = vel.z = 0;
        zoom = targetZoom;
        zoomVel = 0;
        return { position: { ...pos }, zoom };
      }

      const dtSec = Math.max(0, (Number(dtMs) || 0) / 1000);
      const sx = stepCriticallyDampedSpring(pos.x, vel.x, target.x, posHalflifeSec, dtSec);
      const sy = stepCriticallyDampedSpring(pos.y, vel.y, target.y, posHalflifeSec, dtSec);
      const sz = stepCriticallyDampedSpring(pos.z, vel.z, target.z, posHalflifeSec, dtSec);
      const zStep = stepCriticallyDampedSpring(zoom, zoomVel, targetZoom, zoomHalflifeSec, dtSec);

      pos.x = sx.x;
      pos.y = sy.x;
      pos.z = sz.x;
      vel.x = sx.v;
      vel.y = sy.v;
      vel.z = sz.v;
      zoom = zStep.x;
      zoomVel = zStep.v;

      return { position: { ...pos }, zoom };
    },
    snap(nextPos, nextZoom) {
      this.setTarget(nextPos, nextZoom);
      this.step(0, { reducedMotion: true });
    },
    getState() {
      return { position: { ...pos }, velocity: { ...vel }, zoom };
    },
  };
}
