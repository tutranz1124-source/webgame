// bridgebound/g16-pins/a/src/core/bridgebound-cooldowns.ts
// G167: Pause-Safe Action Cooldown, Shared GCD & Multi-Charge Stack Arbiter.
// Unifies relic flask lockout, dash charges, brace cooldown, and refund hooks
// (e.g., Perfect-Dodge Echo or Stagger-Break refunds) under one dtMs-driven registry.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type CooldownGcdGroup = 'none' | 'flask' | 'defense' | 'movement';

export interface CooldownDef {
  readonly id: string;
  readonly baseCooldownMs: number;
  readonly maxCharges: number;
  readonly gcdGroup: CooldownGcdGroup;
  readonly gcdMs: number;
}

export interface CooldownSlotState {
  id: string;
  charges: number;
  maxCharges: number;
  baseCooldownMs: number;
  /** Remaining ms to recover the next single charge (0 when at full charges). */
  rechargeRemainingMs: number;
  gcdGroup: CooldownGcdGroup;
  gcdMs: number;
}

export interface CooldownRegistryState {
  slots: Record<string, CooldownSlotState>;
  gcdRemainingMs: Record<CooldownGcdGroup, number>;
}

export interface CooldownUseResult {
  ok: boolean;
  reason: 'ok' | 'unknown_action' | 'gcd_locked' | 'no_charges';
  chargesLeft: number;
  rechargeRemainingMs: number;
}

export interface CooldownHudReadout {
  id: string;
  charges: number;
  maxCharges: number;
  ready: boolean;
  gcdLocked: boolean;
  /** 0 = ready (sweep empty), 1 = full cooldown remaining (sweep full). */
  remainingRatio: number;
  remainingMs: number;
}

export const DEFAULT_BRIDGEBOUND_COOLDOWNS: readonly CooldownDef[] = [
  { id: 'flask_1', baseCooldownMs: 1200, maxCharges: 1, gcdGroup: 'flask', gcdMs: 320 },
  { id: 'flask_2', baseCooldownMs: 1200, maxCharges: 1, gcdGroup: 'flask', gcdMs: 320 },
  { id: 'flask_3', baseCooldownMs: 1200, maxCharges: 1, gcdGroup: 'flask', gcdMs: 320 },
  { id: 'dash', baseCooldownMs: 1800, maxCharges: 2, gcdGroup: 'movement', gcdMs: 180 },
  { id: 'brace', baseCooldownMs: 2400, maxCharges: 1, gcdGroup: 'defense', gcdMs: 220 },
] as const;

export function createCooldownRegistry(
  defs: readonly CooldownDef[] = DEFAULT_BRIDGEBOUND_COOLDOWNS
): CooldownRegistryState {
  const slots: Record<string, CooldownSlotState> = {};
  for (const d of defs) {
    const maxCharges = Math.max(1, Math.floor(d.maxCharges));
    slots[d.id] = {
      id: d.id,
      charges: maxCharges,
      maxCharges,
      baseCooldownMs: Math.max(50, Math.round(d.baseCooldownMs)),
      rechargeRemainingMs: 0,
      gcdGroup: d.gcdGroup,
      gcdMs: Math.max(0, Math.round(d.gcdMs)),
    };
  }
  return {
    slots,
    gcdRemainingMs: { none: 0, flask: 0, defense: 0, movement: 0 },
  };
}

/** Advance recharge timers and shared GCD lockouts strictly via pause-safe `dtMs`. */
export function tickCooldowns(
  state: CooldownRegistryState,
  dtMs: number,
  options?: { paused?: boolean; hasteMult?: number }
): void {
  if (options?.paused || !Number.isFinite(dtMs) || dtMs <= 0) return;

  const haste = Math.min(2.5, Math.max(0.4, Number.isFinite(options?.hasteMult) ? (options?.hasteMult as number) : 1));
  const scaledDt = dtMs * haste;

  // GCD lockouts decay at real simulation dtMs (unaffected by haste to prevent double-fires).
  const groups: CooldownGcdGroup[] = ['flask', 'defense', 'movement'];
  for (const g of groups) {
    if (state.gcdRemainingMs[g] > 0) {
      state.gcdRemainingMs[g] = Math.max(0, state.gcdRemainingMs[g] - dtMs);
    }
  }

  for (const id of Object.keys(state.slots)) {
    const slot = state.slots[id];
    if (slot.charges >= slot.maxCharges) {
      slot.rechargeRemainingMs = 0;
      continue;
    }

    let budget = scaledDt;
    while (slot.charges < slot.maxCharges && budget > 0) {
      if (slot.rechargeRemainingMs <= 0) {
        slot.rechargeRemainingMs = slot.baseCooldownMs;
      }
      if (budget < slot.rechargeRemainingMs) {
        slot.rechargeRemainingMs -= budget;
        budget = 0;
      } else {
        budget -= slot.rechargeRemainingMs;
        slot.charges += 1;
        slot.rechargeRemainingMs = slot.charges < slot.maxCharges ? slot.baseCooldownMs : 0;
      }
    }
  }
}

/** Attempt to consume 1 charge, respecting group GCD lockout. */
export function tryUseCooldown(state: CooldownRegistryState, id: string): CooldownUseResult {
  const slot = state.slots[id];
  if (!slot) {
    return { ok: false, reason: 'unknown_action', chargesLeft: 0, rechargeRemainingMs: 0 };
  }
  if (slot.gcdGroup !== 'none' && state.gcdRemainingMs[slot.gcdGroup] > 0) {
    return {
      ok: false,
      reason: 'gcd_locked',
      chargesLeft: slot.charges,
      rechargeRemainingMs: Math.round(state.gcdRemainingMs[slot.gcdGroup]),
    };
  }
  if (slot.charges <= 0) {
    return {
      ok: false,
      reason: 'no_charges',
      chargesLeft: 0,
      rechargeRemainingMs: Math.round(slot.rechargeRemainingMs),
    };
  }

  slot.charges -= 1;
  if (slot.rechargeRemainingMs <= 0) {
    slot.rechargeRemainingMs = slot.baseCooldownMs;
  }
  if (slot.gcdGroup !== 'none' && slot.gcdMs > 0) {
    state.gcdRemainingMs[slot.gcdGroup] = Math.max(state.gcdRemainingMs[slot.gcdGroup], slot.gcdMs);
  }

  return {
    ok: true,
    reason: 'ok',
    chargesLeft: slot.charges,
    rechargeRemainingMs: Math.round(slot.rechargeRemainingMs),
  };
}

/** Refund a fraction of an action's base cooldown (e.g., 0.25 on Perfect-Dodge Echo). */
export function refundCooldownRatio(
  state: CooldownRegistryState,
  id: string,
  ratio: number
): boolean {
  const slot = state.slots[id];
  if (!slot || slot.charges >= slot.maxCharges || !Number.isFinite(ratio) || ratio <= 0) {
    return false;
  }
  const refundMs = slot.baseCooldownMs * Math.min(1, ratio);
  if (refundMs >= slot.rechargeRemainingMs) {
    slot.charges += 1;
    slot.rechargeRemainingMs = slot.charges < slot.maxCharges ? slot.baseCooldownMs : 0;
  } else {
    slot.rechargeRemainingMs -= refundMs;
  }
  return true;
}

export function resetAllCooldowns(state: CooldownRegistryState): void {
  state.gcdRemainingMs.none = 0;
  state.gcdRemainingMs.flask = 0;
  state.gcdRemainingMs.defense = 0;
  state.gcdRemainingMs.movement = 0;
  for (const id of Object.keys(state.slots)) {
    const slot = state.slots[id];
    slot.charges = slot.maxCharges;
    slot.rechargeRemainingMs = 0;
  }
}

/** Produce normalized readout ready for G168 radial SVG cooldown sweeps. */
export function getCooldownReadout(state: CooldownRegistryState, id: string): CooldownHudReadout | null {
  const slot = state.slots[id];
  if (!slot) return null;
  const gcdLocked = slot.gcdGroup !== 'none' && state.gcdRemainingMs[slot.gcdGroup] > 0;
  const remMs = slot.charges >= slot.maxCharges
    ? (gcdLocked ? state.gcdRemainingMs[slot.gcdGroup] : 0)
    : slot.rechargeRemainingMs;
  const denom = slot.charges >= slot.maxCharges ? Math.max(1, slot.gcdMs) : slot.baseCooldownMs;
  const ratio = remMs > 0 ? Math.min(1, Math.max(0, remMs / denom)) : 0;

  return {
    id: slot.id,
    charges: slot.charges,
    maxCharges: slot.maxCharges,
    ready: slot.charges > 0 && !gcdLocked,
    gcdLocked,
    remainingRatio: Number(ratio.toFixed(3)),
    remainingMs: Math.round(remMs),
  };
}
