// bridgebound/g110-soa-ring.mjs
// G110: Zero-GC Struct-of-Arrays (SoA) typed-array ring buffer for floating damage popups,
// reaction burst rings, stagger cues, and telemetry events during dense Fever Mode waves.
// Design references:
// - padenot/ringbuf.js (preallocated typed-array ring indexing without copies/allocations)
// - NateTheGreatt/bitECS (cache-friendly SoA typed-array layout)
// - Robert Nystrom, Game Programming Patterns: Object Pool

export const SOA_EVENT_KIND = Object.freeze({
  NORMAL: 0,
  CRIT: 1,
  THERMAL_SHATTER: 2,
  CRIMSON_BOIL: 3,
  RUPTURE: 4,
  STAGGER_BREAK: 5,
  CLEANSE_WARD: 6,
  PERFECT_DODGE: 7,
  ECHO_DETONATION: 8,
});

export const SOA_EVENT_FLAG = Object.freeze({
  NONE: 0,
  BOSS_TARGET: 1 << 0,
  CHAINED_PROC: 1 << 1,
  HIGH_CONTRAST: 1 << 2,
});

/**
 * Create a fixed-capacity SoA ring buffer rounded to the next power of two.
 * Overwrites oldest entries cleanly when full without allocating heap objects.
 */
export function createSoaEventRing(requestedCapacity = 128) {
  let capacity = 16;
  while (capacity < requestedCapacity && capacity < 4096) {
    capacity <<= 1;
  }
  const mask = capacity - 1;

  const x = new Float32Array(capacity);
  const y = new Float32Array(capacity);
  const value = new Float32Array(capacity);
  const ageMs = new Float32Array(capacity);
  const lifeMs = new Float32Array(capacity);
  const kindCode = new Uint16Array(capacity);
  const flags = new Uint8Array(capacity);
  const active = new Uint8Array(capacity);

  let writeCursor = 0;
  let activeCount = 0;

  return {
    capacity,
    get activeCount() {
      return activeCount;
    },
    /** Push a transient event into the ring slot (0 heap allocations). */
    push(posX, posY, numericValue, kind = SOA_EVENT_KIND.NORMAL, durationMs = 700, eventFlags = 0) {
      const idx = writeCursor & mask;
      writeCursor = (writeCursor + 1) | 0;
      if (active[idx] === 0) {
        activeCount += 1;
      }
      x[idx] = posX;
      y[idx] = posY;
      value[idx] = numericValue;
      ageMs[idx] = 0;
      lifeMs[idx] = durationMs > 0 ? durationMs : 700;
      kindCode[idx] = kind & 0xffff;
      flags[idx] = eventFlags & 0xff;
      active[idx] = 1;
      return idx;
    },
    /** Advance active events using pause-safe `dtMs`. */
    step(dtMs) {
      if (!Number.isFinite(dtMs) || dtMs <= 0 || activeCount === 0) return;
      for (let i = 0; i < capacity; i += 1) {
        if (active[i] === 0) continue;
        const nextAge = ageMs[i] + dtMs;
        if (nextAge >= lifeMs[i]) {
          active[i] = 0;
          ageMs[i] = 0;
          activeCount -= 1;
        } else {
          ageMs[i] = nextAge;
        }
      }
    },
    /** Iterate active slots without allocating wrapper objects. */
    forEachActive(callback) {
      if (activeCount === 0 || typeof callback !== 'function') return;
      for (let i = 0; i < capacity; i += 1) {
        if (active[i] === 0) continue;
        const t = lifeMs[i] > 0 ? ageMs[i] / lifeMs[i] : 1;
        callback(i, x[i], y[i], value[i], kindCode[i], flags[i], t);
      }
    },
    clear() {
      active.fill(0);
      ageMs.fill(0);
      writeCursor = 0;
      activeCount = 0;
    },
  };
}
