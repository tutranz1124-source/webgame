// bridgebound/g121-hud-smoothing.mjs
// G121: Anti-Flicker HUD Primitives — Schmitt-Trigger Hysteresis Gate,
// Framerate-Independent Trailing Bar (EMA "chip damage" ghost drain), and Toast Pacer.
// Design references:
// - Game UI timing guidelines (100ms feedback floor, 2–5s toast linger, no noisy constant animation)
// - Framerate-independent exponential smoothing: alpha = 1 - exp(-speed * dtSec)

/**
 * Dual-threshold Schmitt-trigger gate preventing HUD danger warnings from strobing
 * when a metric oscillates right around a single threshold (e.g., HP hovering at 30%).
 */
export function createHysteresisGate({
  enterAt = 0.3,
  exitAt = 0.38,
  direction = 'below',
  minHoldMs = 400,
} = {}) {
  let active = false;
  let holdMs = 0;

  return {
    get active() {
      return active;
    },
    update(value, dtMs = 0) {
      if (holdMs > 0 && Number.isFinite(dtMs) && dtMs > 0) {
        holdMs = Math.max(0, holdMs - dtMs);
      }
      if (!Number.isFinite(value)) return active;

      if (!active) {
        const shouldEnter = direction === 'below' ? value <= enterAt : value >= enterAt;
        if (shouldEnter) {
          active = true;
          holdMs = Math.max(0, minHoldMs);
        }
      } else if (holdMs === 0) {
        const shouldExit = direction === 'below' ? value >= exitAt : value <= exitAt;
        if (shouldExit) {
          active = false;
        }
      }
      return active;
    },
    reset(initial = false) {
      active = Boolean(initial);
      holdMs = 0;
    },
  };
}

/**
 * Smooth trailing ghost bar (classic fighting/ARPG chip-damage catch-up bar).
 * Uses framerate-independent exponential decay and snaps immediately under `reducedMotion`.
 */
export function createTrailingBar({ initial = 1, speed = 5.5, delayMs = 240 } = {}) {
  let current = clamp01(initial);
  let trailing = current;
  let holdTimerMs = 0;

  return {
    get current() {
      return current;
    },
    get trailing() {
      return trailing;
    },
    set(nextRatio, { reducedMotion = false } = {}) {
      const clamped = clamp01(nextRatio);
      if (reducedMotion || clamped >= trailing) {
        trailing = clamped;
        holdTimerMs = 0;
      } else if (clamped < current) {
        holdTimerMs = Math.max(holdTimerMs, Math.max(0, delayMs));
      }
      current = clamped;
    },
    step(dtMs, { reducedMotion = false } = {}) {
      if (!Number.isFinite(dtMs) || dtMs <= 0) return trailing;
      if (reducedMotion) {
        trailing = current;
        holdTimerMs = 0;
        return trailing;
      }
      if (trailing <= current) {
        trailing = current;
        return trailing;
      }
      if (holdTimerMs > 0) {
        holdTimerMs = Math.max(0, holdTimerMs - dtMs);
        return trailing;
      }
      const alpha = 1 - Math.exp(-Math.max(0.1, speed) * (dtMs / 1000));
      trailing += (current - trailing) * alpha;
      if (Math.abs(trailing - current) < 0.002) trailing = current;
      return trailing;
    },
    reset(value = 1) {
      current = clamp01(value);
      trailing = current;
      holdTimerMs = 0;
    },
  };
}

/**
 * Bounded toast pacer enforcing 2–4.5s linger, deduplication, and max concurrent visible slots
 * so intense Fever Mode waves never stack unreadable notification piles.
 */
export function createToastPacer({ minMs = 2000, maxMs = 4500, maxVisible = 2, maxQueue = 6 } = {}) {
  /** @type {Array<{id:number,text:string,kind:string,remainingMs:number}>} */
  const visible = [];
  /** @type {Array<{id:number,text:string,kind:string,durationMs:number}>} */
  const queue = [];
  let nextId = 1;

  function push(text, { kind = 'info', durationMs = 2800 } = {}) {
    const clean = String(text ?? '').trim();
    if (!clean) return false;
    if (visible.some((t) => t.text === clean) || queue.some((t) => t.text === clean)) {
      return false;
    }
    const clampedDur = Math.min(maxMs, Math.max(minMs, Number(durationMs) || 2800));
    if (visible.length < maxVisible) {
      visible.push({ id: nextId++, text: clean, kind, remainingMs: clampedDur });
      return true;
    }
    if (queue.length >= maxQueue) queue.shift();
    queue.push({ id: nextId++, text: clean, kind, durationMs: clampedDur });
    return true;
  }

  function step(dtMs) {
    if (!Number.isFinite(dtMs) || dtMs <= 0) return visible;
    for (let i = visible.length - 1; i >= 0; i -= 1) {
      visible[i].remainingMs -= dtMs;
      if (visible[i].remainingMs <= 0) {
        visible.splice(i, 1);
      }
    }
    while (visible.length < maxVisible && queue.length > 0) {
      const next = queue.shift();
      visible.push({ id: next.id, text: next.text, kind: next.kind, remainingMs: next.durationMs });
    }
    return visible;
  }

  return {
    push,
    step,
    getVisible() {
      return visible.map((t) => ({ ...t }));
    },
    clear() {
      visible.length = 0;
      queue.length = 0;
    },
  };
}

function clamp01(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}
