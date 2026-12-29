// bridgebound/g179-number-roll.mjs
// G179: Framerate-Independent Rolling HUD Counter & Compact Idle Number Formatter.
// Gives Gold, DPS, Seal, and Peak Reaction readouts tactile chase feedback without layout jitter
// (pair with CSS `font-variant-numeric: tabular-nums`), snapping cleanly under reducedMotion.

const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa'];

/** Compact readable formatter (`950`, `1.2K`, `4.5M`, `3.1B`, handling negatives & non-finite). */
export function formatCompactIdleNumber(value) {
  if (!Number.isFinite(value)) return '0';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs < 1000) return `${sign}${Math.round(abs)}`;

  let tier = 0;
  let scaled = abs;
  while (scaled >= 1000 && tier < SUFFIXES.length - 1) {
    scaled /= 1000;
    tier += 1;
  }
  const formatted = scaled >= 100 ? scaled.toFixed(0) : scaled >= 10 ? scaled.toFixed(1) : scaled.toFixed(2);
  // Trim trailing zeros after decimal point cleanly (`1.20K` -> `1.2K`, `2.00K` -> `2K`).
  const trimmed = formatted.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
  return `${sign}${trimmed}${SUFFIXES[tier]}`;
}

/**
 * Create a framerate-independent rolling numeric counter with a subtle pop-scale envelope.
 */
export function createRollingCounter({
  initial = 0,
  chaseSpeed = 9.0,
  popDecaySpeed = 7.5,
  snapThreshold = 0.4,
  maxPopScale = 1.18,
} = {}) {
  let target = Number.isFinite(initial) ? initial : 0;
  let display = target;
  let pop = 0; // [0..1]

  return {
    get target() {
      return target;
    },
    get display() {
      return display;
    },
    set(nextValue, { reducedMotion = false, immediate = false } = {}) {
      const clean = Number.isFinite(nextValue) ? nextValue : target;
      const delta = Math.abs(clean - target);
      if (reducedMotion || immediate) {
        target = clean;
        display = clean;
        pop = 0;
        return;
      }
      if (delta > 0.001) {
        const magBoost = Math.min(1, 0.25 + Math.log10(1 + delta) * 0.2);
        pop = Math.max(pop, magBoost);
      }
      target = clean;
    },
    step(dtMs, { paused = false, reducedMotion = false } = {}) {
      if (reducedMotion) {
        display = target;
        pop = 0;
        return { value: display, formatted: formatCompactIdleNumber(display), scale: 1 };
      }
      if (paused || !Number.isFinite(dtMs) || dtMs <= 0) {
        const scale = 1 + (maxPopScale - 1) * pop;
        return { value: display, formatted: formatCompactIdleNumber(display), scale: Number(scale.toFixed(3)) };
      }

      const dtSec = Math.min(0.1, dtMs / 1000);
      const chaseAlpha = 1 - Math.exp(-Math.max(0.5, chaseSpeed) * dtSec);
      display += (target - display) * chaseAlpha;
      if (Math.abs(target - display) <= snapThreshold) {
        display = target;
      }

      pop *= Math.exp(-Math.max(0.5, popDecaySpeed) * dtSec);
      if (pop < 0.005) pop = 0;

      const scale = 1 + (maxPopScale - 1) * pop;
      return {
        value: display,
        formatted: formatCompactIdleNumber(display),
        scale: Number(scale.toFixed(3)),
      };
    },
    reset(value = 0) {
      target = Number.isFinite(value) ? value : 0;
      display = target;
      pop = 0;
    },
  };
}
