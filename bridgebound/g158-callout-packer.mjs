// bridgebound/g158-callout-packer.mjs
// G158: Zero-GC Deterministic Floating Damage Lane Packer & Readability Declutterer.
// Keeps Fever Rampage callout bursts from obscuring the boss silhouette by:
// - Deduplicating identical low-priority spam hits within a short merge window (summing damage)
// - Assigning discrete staggered vertical lanes with boss-silhouette exclusion clearance
// - Evicting lowest-priority stale entries when saturated (stagger_break > reaction > crit > normal)

export const CALLOUT_PRIORITY = Object.freeze({
  normal: 1,
  crit: 2,
  cleanse: 3,
  reaction: 4,
  stagger_break: 5,
});

/**
 * Create a fixed-capacity floating callout packer backed by parallel typed arrays.
 */
export function createCalloutLanePacker({
  capacity = 24,
  laneCount = 5,
  laneHeightPx = 22,
  mergeWindowMs = 120,
  lifeMs = 760,
  riseSpeedPxPerSec = 42,
} = {}) {
  const cap = Math.min(64, Math.max(8, Math.floor(Number(capacity) || 24)));
  const lanes = Math.min(8, Math.max(3, Math.floor(Number(laneCount) || 5)));

  const active = new Uint8Array(cap);
  const priority = new Uint8Array(cap);
  const laneIdx = new Uint8Array(cap);
  const baseX = new Float32Array(cap);
  const baseY = new Float32Array(cap);
  const curY = new Float32Array(cap);
  const numericVal = new Float32Array(cap);
  const ageMs = new Float32Array(cap);
  const maxLifeMs = new Float32Array(cap);
  const mergeCount = new Uint16Array(cap);
  const targetIds = new Int32Array(cap);
  const labels = new Array(cap).fill('');
  const kinds = new Array(cap).fill('normal');

  let laneRoundRobin = 0;

  function findSlot(incomingPriority) {
    let victimIdx = -1;
    let lowestPrio = 255;
    let oldestAge = -1;

    for (let i = 0; i < cap; i += 1) {
      if (active[i] === 0) return i;
      if (priority[i] < lowestPrio || (priority[i] === lowestPrio && ageMs[i] > oldestAge)) {
        lowestPrio = priority[i];
        oldestAge = ageMs[i];
        victimIdx = i;
      }
    }
    return incomingPriority >= lowestPrio ? victimIdx : -1;
  }

  function pickClearLane(x, y, excludeRect) {
    const lane = laneRoundRobin % lanes;
    laneRoundRobin = (laneRoundRobin + 1) | 0;
    let offsetY = -lane * laneHeightPx;

    // Push callout cleanly above boss exclusion rect when anchored inside it.
    if (
      excludeRect &&
      x >= excludeRect.left &&
      x <= excludeRect.right &&
      y + offsetY >= excludeRect.top &&
      y + offsetY <= excludeRect.bottom
    ) {
      offsetY = excludeRect.top - y - (lane + 1) * (laneHeightPx * 0.65);
    }
    return { lane, offsetY };
  }

  /**
   * Push a callout; plain/crit hits sharing `(targetId, kind)` within `mergeWindowMs`
   * fold into the existing entry cleanly instead of creating overlapping spam stacks.
   */
  function push({
    x = 0,
    y = 0,
    value = 0,
    label = '',
    kind = 'normal',
    targetId = -1,
    durationMs = lifeMs,
    excludeRect = null,
    reducedMotion = false,
  } = {}) {
    const prio = CALLOUT_PRIORITY[kind] ?? 1;
    const isMergeable = kind === 'normal' || kind === 'crit';

    if (isMergeable && targetId >= 0) {
      for (let i = 0; i < cap; i += 1) {
        if (
          active[i] === 1 &&
          targetIds[i] === targetId &&
          kinds[i] === kind &&
          ageMs[i] <= mergeWindowMs
        ) {
          numericVal[i] += Number.isFinite(value) ? value : 0;
          mergeCount[i] = Math.min(999, mergeCount[i] + 1);
          ageMs[i] = Math.min(ageMs[i], 30);
          labels[i] = `${Math.round(numericVal[i])}`;
          return i;
        }
      }
    }

    const slot = findSlot(prio);
    if (slot === -1) return -1;

    const chosen = pickClearLane(x, y, excludeRect);
    active[slot] = 1;
    priority[slot] = prio;
    laneIdx[slot] = chosen.lane;
    baseX[slot] = x;
    baseY[slot] = y + chosen.offsetY;
    curY[slot] = baseY[slot];
    numericVal[slot] = Number.isFinite(value) ? value : 0;
    ageMs[slot] = 0;
    maxLifeMs[slot] = reducedMotion
      ? Math.max(300, Math.round(durationMs * 0.85))
      : Math.max(250, Number(durationMs) || lifeMs);
    mergeCount[slot] = 1;
    targetIds[slot] = Number.isInteger(targetId) ? targetId : -1;
    kinds[slot] = kind;
    labels[slot] = label ? String(label).slice(0, 24) : String(Math.round(numericVal[slot]));
    return slot;
  }

  function step(dtMs, { paused = false, reducedMotion = false } = {}) {
    if (paused || !Number.isFinite(dtMs) || dtMs <= 0) return;
    for (let i = 0; i < cap; i += 1) {
      if (active[i] === 0) continue;
      ageMs[i] += dtMs;
      if (ageMs[i] >= maxLifeMs[i]) {
        active[i] = 0;
        labels[i] = '';
        continue;
      }
      if (!reducedMotion) {
        curY[i] = baseY[i] - (ageMs[i] / 1000) * riseSpeedPxPerSec;
      } else {
        curY[i] = baseY[i];
      }
    }
  }

  function forEachActive(callback) {
    if (typeof callback !== 'function') return;
    for (let i = 0; i < cap; i += 1) {
      if (active[i] === 0) continue;
      const t = maxLifeMs[i] > 0 ? ageMs[i] / maxLifeMs[i] : 1;
      callback({
        slot: i,
        x: baseX[i],
        y: curY[i],
        value: numericVal[i],
        label: labels[i],
        kind: kinds[i],
        priority: priority[i],
        lane: laneIdx[i],
        mergeCount: mergeCount[i],
        opacity: Number(Math.max(0, 1 - t * t).toFixed(2)),
      });
    }
  }

  return {
    capacity: cap,
    push,
    step,
    forEachActive,
    getActiveCount() {
      let c = 0;
      for (let i = 0; i < cap; i += 1) if (active[i] === 1) c += 1;
      return c;
    },
    clear() {
      active.fill(0);
      labels.fill('');
      laneRoundRobin = 0;
    },
  };
}
