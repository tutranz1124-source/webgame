// bridgebound/g16-pins/a/src/core/bridgebound-hints.ts
// G157: Event-Gated One-Shot Adaptive Micro-Hint Director.
// Surfaces concise contextual tips ONLY when a player repeatedly misses a mechanic
// (never modal walls of text, never interrupting combat), with pause-safe cooldown
// pacing and a compact bitmask checkpoint footprint (~20-35 B).
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type HintId =
  | 'cleanse_stacked_debuffs'
  | 'unused_charged_flask'
  | 'reaction_for_poise'
  | 'perfect_dodge_timing'
  | 'empty_catalyst_slot'
  | 'shrine_pact_reward'
  | 'heat_scaling_intro'
  | 'preset_shortcut';

export interface HintDef {
  readonly id: HintId;
  readonly bit: number;
  readonly triggerThreshold: number;
  readonly priority: number;
  readonly maxDisplayMs: number;
  readonly text: string;
}

export interface HintCheckpointState {
  /** Bitmask of hints already shown or manually dismissed. */
  seenMask: number;
  /** Global player opt-out flag (`false` = hints enabled). */
  muted: boolean;
}

export interface HintRuntimeState {
  /** Transient per-session miss counters for each hint trigger. */
  counters: Record<HintId, number>;
  /** Pause-safe cooldown remaining before the next hint may appear. */
  cooldownMs: number;
  /** Currently active hint toast, if any. */
  activeHintId: HintId | null;
  activeRemainingMs: number;
}

export interface HintEventResult {
  shown: boolean;
  hint: HintDef | null;
  eventName: 'hint_completed' | null;
}

export const HINT_SAVE_EVENTS = ['hint_dismissed', 'hint_completed'] as const;
export const DEFAULT_HINT_COOLDOWN_MS = 12_000;

export const HINT_DEFS: readonly HintDef[] = [
  {
    id: 'cleanse_stacked_debuffs',
    bit: 1 << 0,
    triggerThreshold: 2,
    priority: 5,
    maxDisplayMs: 4200,
    text: 'Debuffs stacked — a Cleanse flask (1/2/3) purges them and grants 2.5s Ward.',
  },
  {
    id: 'unused_charged_flask',
    bit: 1 << 1,
    triggerThreshold: 2,
    priority: 5,
    maxDisplayMs: 4000,
    text: 'Charged flasks (1/2/3) are ready — toggle autoFlask in the belt bar for safety.',
  },
  {
    id: 'reaction_for_poise',
    bit: 1 << 2,
    triggerThreshold: 2,
    priority: 4,
    maxDisplayMs: 4200,
    text: 'Pair two statuses (burn/bleed/chill) for 2x-3x Boss Poise damage.',
  },
  {
    id: 'perfect_dodge_timing',
    bit: 1 << 3,
    triggerThreshold: 3,
    priority: 3,
    maxDisplayMs: 3800,
    text: 'Dash in the final 140ms of a windup for +10% flask charge and poise bonus.',
  },
  {
    id: 'empty_catalyst_slot',
    bit: 1 << 4,
    triggerThreshold: 1,
    priority: 3,
    maxDisplayMs: 4200,
    text: 'Reaction Catalyst unlocked — socket up to 2 inside the drawer.',
  },
  {
    id: 'shrine_pact_reward',
    bit: 1 << 5,
    triggerThreshold: 2,
    priority: 2,
    maxDisplayMs: 4000,
    text: 'Cursed Shrines offer 2x Seals and a full flask refill if you endure 25s.',
  },
  {
    id: 'heat_scaling_intro',
    bit: 1 << 6,
    triggerThreshold: 1,
    priority: 2,
    maxDisplayMs: 4000,
    text: 'Optional Heat Pacts multiply Boss Rush Seals with trackable Heat records.',
  },
  {
    id: 'preset_shortcut',
    bit: 1 << 7,
    triggerThreshold: 2,
    priority: 1,
    maxDisplayMs: 3800,
    text: 'Save Catalyst + Heat setups into 3 Loadout Presets for quick swapping.',
  },
] as const;

export const MAX_HINT_MASK = (1 << HINT_DEFS.length) - 1;
const HINT_BY_ID: ReadonlyMap<HintId, HintDef> = new Map(HINT_DEFS.map((h) => [h.id, h]));

export function createDefaultHintCheckpoint(): HintCheckpointState {
  return { seenMask: 0, muted: false };
}

export function createHintRuntimeState(): HintRuntimeState {
  return {
    counters: {
      cleanse_stacked_debuffs: 0,
      unused_charged_flask: 0,
      reaction_for_poise: 0,
      perfect_dodge_timing: 0,
      empty_catalyst_slot: 0,
      shrine_pact_reward: 0,
      heat_scaling_intro: 0,
      preset_shortcut: 0,
    },
    cooldownMs: 0,
    activeHintId: null,
    activeRemainingMs: 0,
  };
}

/** Backward-compatible hydration (~20-35 B optional sibling field `hints`). */
export function hydrateHintCheckpoint(raw: unknown): HintCheckpointState {
  const base = createDefaultHintCheckpoint();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  const rawMask = typeof obj.seenMask === 'number' && Number.isFinite(obj.seenMask)
    ? Math.floor(obj.seenMask)
    : 0;
  base.seenMask = Math.min(MAX_HINT_MASK, Math.max(0, rawMask));
  base.muted = Boolean(obj.muted);
  return base;
}

export function serializeHintCheckpoint(state: HintCheckpointState): HintCheckpointState {
  const safeMask = Number.isFinite(state.seenMask)
    ? Math.min(MAX_HINT_MASK, Math.max(0, Math.floor(state.seenMask)))
    : 0;
  return { seenMask: safeMask, muted: Boolean(state.muted) };
}

/**
 * Signal a missed opportunity or milestone cue.
 * Shows the hint strictly once after hitting `triggerThreshold` outside cooldown.
 */
export function recordHintSignal(
  checkpoint: HintCheckpointState,
  runtime: HintRuntimeState,
  hintId: HintId,
  options?: { paused?: boolean; step?: number }
): HintEventResult {
  const none: HintEventResult = { shown: false, hint: null, eventName: null };
  const def = HINT_BY_ID.get(hintId);
  if (!def || checkpoint.muted || options?.paused) return none;
  if ((checkpoint.seenMask & def.bit) !== 0) return none;

  const inc = Math.max(1, Math.floor(Number.isFinite(options?.step) ? (options?.step as number) : 1));
  runtime.counters[hintId] = Math.min(99, (runtime.counters[hintId] ?? 0) + inc);
  if (runtime.counters[hintId] < def.triggerThreshold) return none;

  // Respect cooldown unless nothing is active and a high-priority cue overrides silence.
  if (runtime.activeHintId !== null || runtime.cooldownMs > 0) {
    return none;
  }

  checkpoint.seenMask |= def.bit;
  runtime.activeHintId = def.id;
  runtime.activeRemainingMs = def.maxDisplayMs;
  runtime.cooldownMs = DEFAULT_HINT_COOLDOWN_MS;

  return { shown: true, hint: def, eventName: 'hint_completed' };
}

/** Manually dismiss the currently visible hint (marks seen so it never repeats). */
export function dismissActiveHint(
  checkpoint: HintCheckpointState,
  runtime: HintRuntimeState
): { dismissed: boolean; eventName: 'hint_dismissed' | null } {
  if (!runtime.activeHintId) return { dismissed: false, eventName: null };
  const def = HINT_BY_ID.get(runtime.activeHintId);
  if (def) checkpoint.seenMask |= def.bit;
  runtime.activeHintId = null;
  runtime.activeRemainingMs = 0;
  return { dismissed: true, eventName: 'hint_dismissed' };
}

export function setHintsMuted(
  checkpoint: HintCheckpointState,
  runtime: HintRuntimeState,
  muted: boolean
): void {
  checkpoint.muted = Boolean(muted);
  if (checkpoint.muted) {
    runtime.activeHintId = null;
    runtime.activeRemainingMs = 0;
  }
}

/** Pause-safe simulation tick decaying active hint display & inter-hint cooldown. */
export function tickHintRuntime(
  runtime: HintRuntimeState,
  dtMs: number,
  options?: { paused?: boolean }
): HintDef | null {
  if (options?.paused || !Number.isFinite(dtMs) || dtMs <= 0) {
    return runtime.activeHintId ? (HINT_BY_ID.get(runtime.activeHintId) ?? null) : null;
  }

  if (runtime.cooldownMs > 0) {
    runtime.cooldownMs = Math.max(0, runtime.cooldownMs - dtMs);
  }
  if (runtime.activeHintId !== null) {
    runtime.activeRemainingMs = Math.max(0, runtime.activeRemainingMs - dtMs);
    if (runtime.activeRemainingMs === 0) {
      runtime.activeHintId = null;
      return null;
    }
    return HINT_BY_ID.get(runtime.activeHintId) ?? null;
  }
  return null;
}

export function getHintProgress(checkpoint: HintCheckpointState) {
  let seenCount = 0;
  for (const h of HINT_DEFS) {
    if ((checkpoint.seenMask & h.bit) !== 0) seenCount += 1;
  }
  return { seenCount, totalCount: HINT_DEFS.length, muted: checkpoint.muted };
}
