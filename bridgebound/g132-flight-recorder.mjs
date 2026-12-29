// bridgebound/g132-flight-recorder.mjs
// G132: Zero-Allocation Typed-Array Diagnostic Flight Recorder & Post-Defeat Recap Builder.
// Records the most recent power-of-two window of discrete events using parallel typed arrays
// (no heap string/object churn during combat) and formats a concise factual death recap on demand.

export const FLIGHT_EVENT = Object.freeze({
  NONE: 0,
  ENEMY_HIT_HERO: 1,
  HERO_DEBUFF_APPLIED: 2,
  FLASK_USED: 3,
  FLASK_CLEANSE: 4,
  REACTION_TRIGGERED: 5,
  STAGGER_BREAK: 6,
  PERFECT_DODGE: 7,
  BOSS_PHASE_SHIFT: 8,
  DIRECTOR_PHASE_CLAMP: 9,
  ENCOUNTER_STARTED: 10,
  ENCOUNTER_FAILED: 11,
  SAVE_COMMITTED: 12,
  HERO_DEFEATED: 13,
});

const EVENT_NAMES = Object.freeze(
  Object.fromEntries(Object.entries(FLIGHT_EVENT).map(([k, v]) => [v, k]))
);

/**
 * Create a fixed-capacity SoA ring buffer storing `(code, tick, primaryVal, secondaryVal)`.
 */
export function createFlightRecorder(requestedCapacity = 128) {
  let capacity = 32;
  while (capacity < requestedCapacity && capacity < 1024) {
    capacity <<= 1;
  }
  const mask = capacity - 1;

  const codes = new Uint16Array(capacity);
  const ticks = new Uint32Array(capacity);
  const valA = new Int32Array(capacity);
  const valB = new Int32Array(capacity);

  let writeCursor = 0;
  let totalWritten = 0;

  return {
    capacity,
    get size() {
      return Math.min(capacity, totalWritten);
    },
    record(code, tick, primaryVal = 0, secondaryVal = 0) {
      const idx = writeCursor & mask;
      writeCursor = (writeCursor + 1) | 0;
      totalWritten += 1;
      codes[idx] = (code | 0) & 0xffff;
      ticks[idx] = (tick | 0) >>> 0;
      valA[idx] = primaryVal | 0;
      valB[idx] = secondaryVal | 0;
    },
    /** Read events in chronological order (oldest -> newest) strictly on demand. */
    readRecent({ minTick = 0, limit = capacity } = {}) {
      const count = Math.min(capacity, totalWritten);
      const start = totalWritten - count;
      const out = [];
      for (let i = 0; i < count; i += 1) {
        const idx = (start + i) & mask;
        const tick = ticks[idx];
        if (tick < minTick) continue;
        const code = codes[idx];
        out.push({
          code,
          name: EVENT_NAMES[code] || 'UNKNOWN',
          tick,
          primaryVal: valA[idx],
          secondaryVal: valB[idx],
        });
      }
      if (out.length > limit) {
        return out.slice(out.length - limit);
      }
      return out;
    },
    clear() {
      codes.fill(0);
      ticks.fill(0);
      valA.fill(0);
      valB.fill(0);
      writeCursor = 0;
      totalWritten = 0;
    },
  };
}

/**
 * Summarize the final moments before defeat from the flight recorder ring.
 * Produces concise, actionable notes grounded purely in recorded events.
 */
export function buildDeathRecap(
  recorder,
  { currentTick = 0, windowTicks = 180, hadChargedFlask = false } = {}
) {
  const minTick = Math.max(0, Math.floor(currentTick - windowTicks));
  const events = recorder ? recorder.readRecent({ minTick }) : [];

  let totalDamageTaken = 0;
  let largestHit = 0;
  let debuffsApplied = 0;
  let flasksUsed = 0;
  let cleanses = 0;
  let perfectDodges = 0;
  let staggerBreaks = 0;
  let phaseShifts = 0;

  for (const ev of events) {
    if (ev.code === FLIGHT_EVENT.ENEMY_HIT_HERO) {
      const dmg = Math.max(0, ev.primaryVal);
      totalDamageTaken += dmg;
      if (dmg > largestHit) largestHit = dmg;
    } else if (ev.code === FLIGHT_EVENT.HERO_DEBUFF_APPLIED) {
      debuffsApplied += 1;
    } else if (ev.code === FLIGHT_EVENT.FLASK_USED) {
      flasksUsed += 1;
    } else if (ev.code === FLIGHT_EVENT.FLASK_CLEANSE) {
      cleanses += 1;
    } else if (ev.code === FLIGHT_EVENT.PERFECT_DODGE) {
      perfectDodges += 1;
    } else if (ev.code === FLIGHT_EVENT.STAGGER_BREAK) {
      staggerBreaks += 1;
    } else if (ev.code === FLIGHT_EVENT.BOSS_PHASE_SHIFT) {
      phaseShifts += 1;
    }
  }

  const tips = [];
  if (hadChargedFlask && flasksUsed === 0) {
    tips.push('A charged flask was available (1/2/3 or autoFlask) during the final burst.');
  }
  if (debuffsApplied >= 2 && cleanses === 0) {
    tips.push('Multiple hero debuffs stacked before defeat; a cleanse flask resets incoming multipliers.');
  }
  if (phaseShifts > 0 && staggerBreaks === 0) {
    tips.push('Boss shifted phases during the exchange; save elemental reactions for a poise break.');
  }
  if (tips.length === 0 && largestHit > 0) {
    tips.push('Watch the final 140ms windup cue to trigger a Perfect-Dodge Echo refund.');
  }

  return {
    windowTicks,
    eventCount: events.length,
    totalDamageTaken,
    largestHit,
    debuffsApplied,
    flasksUsed,
    cleanses,
    perfectDodges,
    staggerBreaks,
    phaseShifts,
    tips,
  };
}
