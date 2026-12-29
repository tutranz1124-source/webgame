// bridgebound/g16-pins/a/src/core/bridgebound-dr-tracker.ts
// G172: Category-Based Crowd-Control Diminishing Returns (DR) Tracker.
// Prevents stunlock exploits when Stagger-Break, Thermal Shatter chill/slow, and Pattern Interrupts
// chain rapidly against bosses or elites.
// Standard ARPG DR ladder: 100% -> 50% -> 25% -> Immune (0%), resetting cleanly after a
// pause-safe dtMs cooldown window without wall-clock Date.now() dependencies.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type DrCategory = 'stagger' | 'slow' | 'interrupt';

export interface DrCategoryState {
  tier: 0 | 1 | 2 | 3;
  resetRemainingMs: number;
  resetWindowMs: number;
}

export interface DrTrackerState {
  categories: Record<DrCategory, DrCategoryState>;
}

export interface DrApplyResult {
  category: DrCategory;
  multiplier: number;
  effectiveDurationMs: number;
  immune: boolean;
  previousTier: 0 | 1 | 2 | 3;
  nextTier: 0 | 1 | 2 | 3;
}

export const DR_CATEGORIES: readonly DrCategory[] = ['stagger', 'slow', 'interrupt'] as const;
export const DR_MULTIPLIERS: readonly [1, 0.5, 0.25, 0] = [1, 0.5, 0.25, 0] as const;

export const DR_RESET_WINDOWS_MS: Readonly<Record<DrCategory, number>> = {
  stagger: 15_000,
  slow: 12_000,
  interrupt: 15_000,
} as const;

function freshCategory(cat: DrCategory): DrCategoryState {
  return {
    tier: 0,
    resetRemainingMs: 0,
    resetWindowMs: DR_RESET_WINDOWS_MS[cat],
  };
}

/** Create a per-enemy/boss transient DR tracker (0 B checkpoint footprint). */
export function createDrTrackerState(): DrTrackerState {
  return {
    categories: {
      stagger: freshCategory('stagger'),
      slow: freshCategory('slow'),
      interrupt: freshCategory('interrupt'),
    },
  };
}

/** Inspect the upcoming DR multiplier without advancing tiers. */
export function peekDrFactor(state: DrTrackerState, category: DrCategory): { tier: 0 | 1 | 2 | 3; multiplier: number; immune: boolean } {
  const slot = state.categories[category];
  if (!slot) return { tier: 0, multiplier: 1, immune: false };
  const mult = DR_MULTIPLIERS[slot.tier] ?? 0;
  return { tier: slot.tier, multiplier: mult, immune: mult === 0 };
}

/**
 * Apply a crowd-control effect in `category`, returning the DR-scaled duration
 * and advancing the tier (1.0 -> 0.5 -> 0.25 -> 0.0 immune).
 */
export function applyDrEffect(
  state: DrTrackerState,
  category: DrCategory,
  baseDurationMs: number
): DrApplyResult {
  const slot = state.categories[category];
  const safeBase = Number.isFinite(baseDurationMs) && baseDurationMs > 0 ? baseDurationMs : 0;
  if (!slot || safeBase <= 0) {
    return {
      category,
      multiplier: slot ? (DR_MULTIPLIERS[slot.tier] ?? 0) : 1,
      effectiveDurationMs: 0,
      immune: slot ? slot.tier >= 3 : false,
      previousTier: slot ? slot.tier : 0,
      nextTier: slot ? slot.tier : 0,
    };
  }

  const previousTier = slot.tier;
  const multiplier = DR_MULTIPLIERS[previousTier] ?? 0;
  const immune = multiplier === 0;
  const effectiveDurationMs = immune ? 0 : Math.max(150, Math.round(safeBase * multiplier));

  if (!immune) {
    slot.tier = Math.min(3, previousTier + 1) as 0 | 1 | 2 | 3;
    slot.resetRemainingMs = slot.resetWindowMs;
  }

  return {
    category,
    multiplier,
    effectiveDurationMs,
    immune,
    previousTier,
    nextTier: slot.tier,
  };
}

/** Advance category reset timers strictly via pause-safe simulation `dtMs`. */
export function tickDrState(
  state: DrTrackerState,
  dtMs: number,
  options?: { paused?: boolean }
): void {
  if (options?.paused || !Number.isFinite(dtMs) || dtMs <= 0) return;

  for (const cat of DR_CATEGORIES) {
    const slot = state.categories[cat];
    if (slot.resetRemainingMs <= 0) continue;
    slot.resetRemainingMs = Math.max(0, slot.resetRemainingMs - dtMs);
    if (slot.resetRemainingMs === 0) {
      slot.tier = 0;
    }
  }
}

export function resetDrTracker(state: DrTrackerState): void {
  for (const cat of DR_CATEGORIES) {
    state.categories[cat].tier = 0;
    state.categories[cat].resetRemainingMs = 0;
  }
}
