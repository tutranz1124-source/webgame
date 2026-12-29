// bridgebound/g16-pins/a/src/core/bridgebound-input-buffer.ts
// G106: Per-action pause-safe Input Buffer & Perfect-Dodge Echo window.
// Design references:
// - Maddy Thorson, "Celeste & Forgiveness" (100-150ms grace/buffer, tick/dt accounting, clear on death/pause)
// - madeyellow/InputBuffer (dedicated per-action buffers so actions never overwrite unrelated presses)
// - raduacg/game-mechanics-optimizations (150-200ms time-stamped buffer cap)
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type BufferedActionId = 'flask_1' | 'flask_2' | 'flask_3' | 'brace' | 'dash';

export interface ActionBufferSlot {
  remainingMs: number;
  queuedAtTick: number;
}

export interface PerfectDodgeState {
  /** Remaining ms during which hero's next hit deals bonus poise damage. */
  echoWindowMs: number;
  /** Last enemy attack ID that already granted a Perfect-Dodge refund (prevents double-farming). */
  lastDodgedAttackId: number;
  /** Transient combat counter for G108 codex / HUD feedback. */
  perfectDodgesThisRun: number;
}

export interface InputBufferState {
  holdMs: number;
  slots: Record<BufferedActionId, ActionBufferSlot>;
  dodge: PerfectDodgeState;
}

export interface PerfectDodgeResult {
  triggered: boolean;
  flaskRefillRatio: number;
  poiseBonusMult: number;
  echoWindowMs: number;
  eventName: 'perfect_dodge_echo' | null;
}

export const INPUT_BUFFER_DEFAULT_MS = 120;
export const INPUT_BUFFER_MAX_MS = 200;
export const PERFECT_DODGE_WINDOW_MS = 140;
export const PERFECT_DODGE_ECHO_DURATION_MS = 3000;
export const PERFECT_DODGE_FLASK_REFILL_RATIO = 0.1;
export const PERFECT_DODGE_POISE_MULT = 1.5;

export const BUFFERED_ACTION_IDS: readonly BufferedActionId[] = [
  'flask_1',
  'flask_2',
  'flask_3',
  'brace',
  'dash',
] as const;

export const INPUT_BUFFER_TRANSIENT_EVENTS = ['perfect_dodge_echo'] as const;

function emptySlot(): ActionBufferSlot {
  return { remainingMs: 0, queuedAtTick: -1 };
}

/** Create a dedicated per-action input buffer with 0 B checkpoint footprint. */
export function createInputBufferState(holdMs = INPUT_BUFFER_DEFAULT_MS): InputBufferState {
  const safeHold = Math.min(
    INPUT_BUFFER_MAX_MS,
    Math.max(50, Number.isFinite(holdMs) ? Math.round(holdMs) : INPUT_BUFFER_DEFAULT_MS)
  );
  return {
    holdMs: safeHold,
    slots: {
      flask_1: emptySlot(),
      flask_2: emptySlot(),
      flask_3: emptySlot(),
      brace: emptySlot(),
      dash: emptySlot(),
    },
    dodge: {
      echoWindowMs: 0,
      lastDodgedAttackId: -1,
      perfectDodgesThisRun: 0,
    },
  };
}

/** Queue an action press in its dedicated slot so it never clobbers other actions. */
export function queueBufferedAction(
  state: InputBufferState,
  action: BufferedActionId,
  currentTick = 0
): void {
  const slot = state.slots[action];
  if (!slot) return;
  slot.remainingMs = state.holdMs;
  slot.queuedAtTick = Math.max(0, Math.floor(Number.isFinite(currentTick) ? currentTick : 0));
}

export function hasBufferedAction(state: InputBufferState, action: BufferedActionId): boolean {
  const slot = state.slots[action];
  return Boolean(slot && slot.remainingMs > 0);
}

/** Consume a buffered press immediately when the action executes (prevents double-firing). */
export function consumeBufferedAction(state: InputBufferState, action: BufferedActionId): boolean {
  const slot = state.slots[action];
  if (!slot || slot.remainingMs <= 0) return false;
  slot.remainingMs = 0;
  slot.queuedAtTick = -1;
  return true;
}

/**
 * Mandatory safety reset: clear all queued presses on death, respawn, pause toggle, or menu open.
 * Prevents stale buffered presses from firing unexpectedly on resume.
 */
export function clearAllBufferedActions(state: InputBufferState): void {
  for (const id of BUFFERED_ACTION_IDS) {
    state.slots[id].remainingMs = 0;
    state.slots[id].queuedAtTick = -1;
  }
}

/** Full run reset (clears queued presses and Perfect-Dodge Echo state). */
export function resetInputBufferState(state: InputBufferState): void {
  clearAllBufferedActions(state);
  state.dodge.echoWindowMs = 0;
  state.dodge.lastDodgedAttackId = -1;
  state.dodge.perfectDodgesThisRun = 0;
}

/** Advance buffer lifetimes and Perfect-Dodge Echo window using pause-safe `dtMs`. */
export function tickInputBuffer(state: InputBufferState, dtMs: number): void {
  if (!Number.isFinite(dtMs) || dtMs <= 0) return;

  for (const id of BUFFERED_ACTION_IDS) {
    const slot = state.slots[id];
    if (slot.remainingMs > 0) {
      slot.remainingMs = Math.max(0, slot.remainingMs - dtMs);
      if (slot.remainingMs === 0) {
        slot.queuedAtTick = -1;
      }
    }
  }

  if (state.dodge.echoWindowMs > 0) {
    state.dodge.echoWindowMs = Math.max(0, state.dodge.echoWindowMs - dtMs);
  }
}

/**
 * Evaluate whether a dodge/dash executed just before impact qualifies as a Perfect Dodge.
 * Dedupes by `attackId` so a single telegraph can only grant one echo refund.
 */
export function evaluatePerfectDodge(
  state: InputBufferState,
  params: {
    attackId: number;
    timeUntilImpactMs: number;
    wasInsideThreatZone: boolean;
  }
): PerfectDodgeResult {
  const noHit: PerfectDodgeResult = {
    triggered: false,
    flaskRefillRatio: 0,
    poiseBonusMult: 1,
    echoWindowMs: state.dodge.echoWindowMs,
    eventName: null,
  };

  if (!params.wasInsideThreatZone) return noHit;
  if (!Number.isFinite(params.timeUntilImpactMs)) return noHit;
  if (params.timeUntilImpactMs < 0 || params.timeUntilImpactMs > PERFECT_DODGE_WINDOW_MS) return noHit;
  if (params.attackId === state.dodge.lastDodgedAttackId) return noHit;

  state.dodge.lastDodgedAttackId = params.attackId;
  state.dodge.echoWindowMs = PERFECT_DODGE_ECHO_DURATION_MS;
  state.dodge.perfectDodgesThisRun += 1;

  return {
    triggered: true,
    flaskRefillRatio: PERFECT_DODGE_FLASK_REFILL_RATIO,
    poiseBonusMult: PERFECT_DODGE_POISE_MULT,
    echoWindowMs: PERFECT_DODGE_ECHO_DURATION_MS,
    eventName: 'perfect_dodge_echo',
  };
}

/**
 * Consume the active Perfect-Dodge Echo buff on the player's next landed strike.
 * Returns 1.5 when consumed, or 1.0 when inactive.
 */
export function consumePerfectDodgePoiseBonus(state: InputBufferState): number {
  if (state.dodge.echoWindowMs <= 0) return 1;
  state.dodge.echoWindowMs = 0;
  return PERFECT_DODGE_POISE_MULT;
}
