// bridgebound/g205-boss-banners.mjs
// G205: Throttled Boss Phase Banner & Ground Telegraph Queue Controller.
// Prevents overlapping boss-phase and safe-donut announcements while pairing
// G201 decal states with G194 deduplicated phase-cue dispatches.

import { computeTelegraphDecalState } from './g201-telegraph-decals.mjs';

export const DEFAULT_BANNER_MIN_GAP_MS = 900;

/**
 * Create a throttled, non-overlapping boss banner queue.
 */
export function createBossBannerQueue({ minGapMs = DEFAULT_BANNER_MIN_GAP_MS, maxQueue = 4 } = {}) {
  const gapMs = Math.min(4000, Math.max(250, Math.round(Number(minGapMs) || DEFAULT_BANNER_MIN_GAP_MS)));
  const cap = Math.min(12, Math.max(1, Math.floor(Number(maxQueue) || 4)));
  const queue = [];
  let active = null;
  let cooldownMs = 0;

  function enqueue({ id = 'banner', kind = 'phase', text = '', durationMs = 2200, priority = 1, decal = null } = {}) {
    const cleanText = String(text ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 96);
    if (!cleanText) return false;
    if (active && active.id === id) return false;
    if (queue.some((q) => q.id === id)) return false;

    const item = {
      id: String(id).slice(0, 32),
      kind,
      text: cleanText,
      priority: Number.isFinite(priority) ? priority : 1,
      remainingMs: Math.max(600, Math.min(5000, Number(durationMs) || 2200)),
      decal: decal ? computeTelegraphDecalState(decal) : null,
    };

    if (!active && cooldownMs <= 0) {
      active = item;
      cooldownMs = gapMs;
      return true;
    }

    if (queue.length >= cap) {
      queue.sort((a, b) => a.priority - b.priority);
      if (item.priority <= queue[0].priority) return false;
      queue.shift();
    }
    queue.push(item);
    queue.sort((a, b) => b.priority - a.priority);
    return true;
  }

  function step(dtMs, { paused = false } = {}) {
    if (paused || !Number.isFinite(dtMs) || dtMs <= 0) return active;

    if (cooldownMs > 0) {
      cooldownMs = Math.max(0, cooldownMs - dtMs);
    }

    if (active) {
      active.remainingMs = Math.max(0, active.remainingMs - dtMs);
      if (active.remainingMs === 0) {
        active = null;
      }
    }

    if (!active && cooldownMs <= 0 && queue.length > 0) {
      active = queue.shift();
      cooldownMs = gapMs;
    }

    return active;
  }

  return {
    get active() {
      return active;
    },
    get pendingCount() {
      return queue.length;
    },
    enqueue,
    step,
    clear() {
      active = null;
      queue.length = 0;
      cooldownMs = 0;
    },
  };
}
