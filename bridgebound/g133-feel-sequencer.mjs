// bridgebound/g133-feel-sequencer.mjs
// G133: Priority-Arbitrated Hitstop & Directional Trauma-Squared Screen-Shake Sequencer.
// Design references:
// - Squirrel Eiserloh (GDC 2016), "Math for Game Programmers: Juicing Your Cameras with Math"
//   (`shake = trauma^2`, linear trauma decay, smooth trigonometric pseudo-noise).
// - Steve Swink, "Game Feel": non-stacking max-wins hitstop capped <= 90ms so multi-hits stay snappy.
// Zero Math.random() calls; respects #setup toggles (`full` / `subtle` / `off`) & reduced-motion.

export const MAX_HITSTOP_MS = 90;
export const SHAKE_SCALE_BY_MODE = Object.freeze({
  full: 1.0,
  subtle: 0.4,
  off: 0.0,
});

export function createFeelSequencer({
  traumaDecayPerSec = 1.9,
  maxOffsetPx = 10,
  maxRollRad = 0.028,
} = {}) {
  let hitStopRemainingMs = 0;
  let trauma = 0;
  let impulseX = 0;
  let impulseY = 0;
  let noisePhase = 0;

  return {
    get trauma() {
      return trauma;
    },
    get isFrozen() {
      return hitStopRemainingMs > 0;
    },
    get hitStopRemainingMs() {
      return hitStopRemainingMs;
    },
    /**
     * Trigger an impact event with max-wins hitstop arbitration (prevents multi-hit lockups)
     * and additive capped trauma (`0..1`) with optional directional kick vector.
     */
    triggerImpact({
      hitStopMs = 0,
      traumaAdd = 0,
      dirX = 0,
      dirY = 0,
      settings = null,
    } = {}) {
      const reducedMotion = Boolean(settings?.reducedMotion);
      const hitStopEnabled = settings?.hitStopEnabled !== false && !reducedMotion;
      const shakeMode = reducedMotion ? 'off' : (settings?.shakeMode ?? 'full');

      if (hitStopEnabled && Number.isFinite(hitStopMs) && hitStopMs > 0) {
        const clamped = Math.min(MAX_HITSTOP_MS, hitStopMs);
        // Max-wins arbitration instead of additive stacking.
        if (clamped > hitStopRemainingMs) {
          hitStopRemainingMs = clamped;
        }
      }

      if (shakeMode !== 'off' && Number.isFinite(traumaAdd) && traumaAdd > 0) {
        trauma = Math.min(1, trauma + traumaAdd);
        const mag = Math.hypot(dirX, dirY);
        if (mag > 0.001) {
          impulseX = Math.max(-1, Math.min(1, impulseX + (dirX / mag) * traumaAdd * 1.4));
          impulseY = Math.max(-1, Math.min(1, impulseY + (dirY / mag) * traumaAdd * 1.4));
        }
      }
    },
    /** Advance hit-stop and trauma using raw clamped `dtMs` (runs even during hit-stop). */
    step(dtMs, settings = null) {
      const reducedMotion = Boolean(settings?.reducedMotion);
      const shakeMode = reducedMotion ? 'off' : (settings?.shakeMode ?? 'full');
      const modeScale = SHAKE_SCALE_BY_MODE[shakeMode] ?? 1.0;

      if (Number.isFinite(dtMs) && dtMs > 0) {
        const safeDtMs = Math.min(100, dtMs);
        const dtSec = safeDtMs / 1000;

        if (hitStopRemainingMs > 0) {
          hitStopRemainingMs = Math.max(0, hitStopRemainingMs - safeDtMs);
        }
        if (trauma > 0) {
          trauma = Math.max(0, trauma - traumaDecayPerSec * dtSec);
        }
        // Exponential decay on directional recoil punch.
        const recoilFade = Math.exp(-12 * dtSec);
        impulseX *= recoilFade;
        impulseY *= recoilFade;
        noisePhase += dtSec * 42;
      }

      if (modeScale === 0 || (trauma <= 0.0001 && Math.abs(impulseX) < 0.001 && Math.abs(impulseY) < 0.001)) {
        return { frozen: hitStopRemainingMs > 0, offsetX: 0, offsetY: 0, rollRad: 0, shake: 0 };
      }

      // Trauma-squared curve gives crisp high-energy peaks and gentle fade tails.
      const shake = trauma * trauma * modeScale;
      // Deterministic multi-frequency pseudo-noise (no Math.random()).
      const nx = Math.sin(noisePhase * 1.37) * 0.65 + Math.sin(noisePhase * 3.11 + 1.1) * 0.35;
      const ny = Math.cos(noisePhase * 1.73 + 0.7) * 0.65 + Math.sin(noisePhase * 2.89 + 2.3) * 0.35;
      const nr = Math.sin(noisePhase * 2.13 + 0.4);

      return {
        frozen: hitStopRemainingMs > 0,
        shake: Number(shake.toFixed(4)),
        offsetX: Number((nx * maxOffsetPx * shake + impulseX * maxOffsetPx * 0.55 * modeScale).toFixed(3)),
        offsetY: Number((ny * maxOffsetPx * shake + impulseY * maxOffsetPx * 0.55 * modeScale).toFixed(3)),
        rollRad: Number((nr * maxRollRad * shake).toFixed(5)),
      };
    },
    reset() {
      hitStopRemainingMs = 0;
      trauma = 0;
      impulseX = 0;
      impulseY = 0;
      noisePhase = 0;
    },
  };
}
