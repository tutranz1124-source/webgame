// bridgebound/g16-pins/a/src/core/bridgebound-heat.ts
// G107: Modular Heat / Ascension Pact Dial (opt-in difficulty ladder with explicit tradeoffs).
// Design reference:
// - Supergiant Games' Hades "Pact of Punishment" (modular player-chosen risk-reward modifiers)
// - Slay the Spire Ascension (trackable difficulty milestone stratification)
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type HeatPactId =
  | 'double_affix'
  | 'iron_poise'
  | 'scarcity_flasks'
  | 'brisk_telegraph'
  | 'boss_frenzy';

export interface HeatPactDef {
  readonly id: HeatPactId;
  readonly bit: number;
  readonly heat: number;
  readonly name: string;
  readonly risk: string;
  readonly reward: string;
}

export interface HeatCheckpointState {
  /** Bitmask of active pacts (0..31). */
  enabledMask: number;
  /** Highest total Heat level cleared in a full 7-Boss Rush or Zone Finale. */
  bestHeatCleared: number;
}

export interface HeatModifiers {
  totalHeat: number;
  activePacts: HeatPactId[];
  forceDoubleAffix: boolean;
  bossPoiseMult: number;
  staggerFlaskRefillRatio: number;
  flaskChargeMult: number;
  bonusBossBlockSeals: number;
  telegraphWindupMult: number;
  bossCadenceMult: number;
  sealGainMult: number;
}

export const HEAT_SAVE_EVENTS = ['heat_pact_changed', 'heat_record_cleared'] as const;

export const HEAT_PACTS: readonly HeatPactDef[] = [
  {
    id: 'double_affix',
    bit: 1 << 0,
    heat: 2,
    name: 'Dual Sigil',
    risk: 'Elites & bosses roll 2 distinct affixes at any Rush Tier',
    reward: '+20% Seal gain',
  },
  {
    id: 'iron_poise',
    bit: 1 << 1,
    heat: 2,
    name: 'Iron Guard',
    risk: 'Bosses gain +25% max poise',
    reward: 'Stagger-break refills +20% flasks (up from 15%)',
  },
  {
    id: 'scarcity_flasks',
    bit: 1 << 2,
    heat: 2,
    name: 'Dry Vial',
    risk: 'Kill-charge flask gain reduced by 25%',
    reward: '+1 bonus Seal per boss block clear',
  },
  {
    id: 'brisk_telegraph',
    bit: 1 << 3,
    heat: 2,
    name: 'Keen Tempo',
    risk: 'Enemy attack windups 15% faster (260ms fairness floor)',
    reward: '+20% Seal gain',
  },
  {
    id: 'boss_frenzy',
    bit: 1 << 4,
    heat: 2,
    name: 'Sovereign Frenzy',
    risk: 'Boss Phase 2/3 attack cadence 15% faster',
    reward: '+20% Seal gain',
  },
] as const;

export const MAX_HEAT_MASK = (1 << HEAT_PACTS.length) - 1;
export const MIN_TELEGRAPH_WINDUP_MS = 260;

export function createDefaultHeatState(): HeatCheckpointState {
  return {
    enabledMask: 0,
    bestHeatCleared: 0,
  };
}

/** Backward-compatible hydration (~55 B optional sibling field `heat`). */
export function hydrateHeatState(raw: unknown): HeatCheckpointState {
  const base = createDefaultHeatState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  base.enabledMask = clampInt(obj.enabledMask, 0, MAX_HEAT_MASK);
  base.bestHeatCleared = clampInt(obj.bestHeatCleared, 0, 100);
  return base;
}

export function serializeHeatState(state: HeatCheckpointState): HeatCheckpointState {
  return {
    enabledMask: clampInt(state.enabledMask, 0, MAX_HEAT_MASK),
    bestHeatCleared: clampInt(state.bestHeatCleared, 0, 100),
  };
}

export function isHeatPactEnabled(state: HeatCheckpointState, id: HeatPactId): boolean {
  const pact = HEAT_PACTS.find((p) => p.id === id);
  if (!pact) return false;
  return (state.enabledMask & pact.bit) !== 0;
}

export function toggleHeatPact(
  state: HeatCheckpointState,
  id: HeatPactId
): { ok: boolean; enabled: boolean; totalHeat: number; eventName: 'heat_pact_changed' | null } {
  const pact = HEAT_PACTS.find((p) => p.id === id);
  if (!pact) {
    return { ok: false, enabled: false, totalHeat: computeTotalHeat(state.enabledMask), eventName: null };
  }
  state.enabledMask = (state.enabledMask ^ pact.bit) & MAX_HEAT_MASK;
  const enabled = (state.enabledMask & pact.bit) !== 0;
  return {
    ok: true,
    enabled,
    totalHeat: computeTotalHeat(state.enabledMask),
    eventName: 'heat_pact_changed',
  };
}

export function computeTotalHeat(enabledMask: number): number {
  const safeMask = clampInt(enabledMask, 0, MAX_HEAT_MASK);
  let total = 0;
  for (const pact of HEAT_PACTS) {
    if ((safeMask & pact.bit) !== 0) total += pact.heat;
  }
  return total;
}

export function computeHeatModifiers(state: HeatCheckpointState): HeatModifiers {
  const activePacts: HeatPactId[] = [];
  for (const pact of HEAT_PACTS) {
    if ((state.enabledMask & pact.bit) !== 0) {
      activePacts.push(pact.id);
    }
  }
  const has = (id: HeatPactId) => activePacts.includes(id);
  const totalHeat = computeTotalHeat(state.enabledMask);

  return {
    totalHeat,
    activePacts,
    forceDoubleAffix: has('double_affix'),
    bossPoiseMult: has('iron_poise') ? 1.25 : 1,
    staggerFlaskRefillRatio: has('iron_poise') ? 0.2 : 0.15,
    flaskChargeMult: has('scarcity_flasks') ? 0.75 : 1,
    bonusBossBlockSeals: has('scarcity_flasks') ? 1 : 0,
    telegraphWindupMult: has('brisk_telegraph') ? 0.85 : 1,
    bossCadenceMult: has('boss_frenzy') ? 1.15 : 1,
    sealGainMult: Number((1 + totalHeat * 0.1).toFixed(2)),
  };
}

/** Apply the fairness floor when scaling enemy telegraph windups under Keen Tempo. */
export function scaleTelegraphWindupMs(baseWindupMs: number, modifiers: HeatModifiers): number {
  const safeBase = Number.isFinite(baseWindupMs) && baseWindupMs > 0 ? baseWindupMs : MIN_TELEGRAPH_WINDUP_MS;
  return Math.max(MIN_TELEGRAPH_WINDUP_MS, Math.round(safeBase * modifiers.telegraphWindupMult));
}

export function recordHeatClear(
  state: HeatCheckpointState
): { newRecord: boolean; bestHeatCleared: number; eventName: 'heat_record_cleared' | null } {
  const current = computeTotalHeat(state.enabledMask);
  if (current > state.bestHeatCleared) {
    state.bestHeatCleared = current;
    return { newRecord: true, bestHeatCleared: current, eventName: 'heat_record_cleared' };
  }
  return { newRecord: false, bestHeatCleared: state.bestHeatCleared, eventName: null };
}

export function getHeatSnapshot(state: HeatCheckpointState) {
  const mods = computeHeatModifiers(state);
  return {
    enabledMask: state.enabledMask,
    totalHeat: mods.totalHeat,
    bestHeatCleared: state.bestHeatCleared,
    sealGainMult: mods.sealGainMult,
    pacts: HEAT_PACTS.map((p) => ({
      ...p,
      enabled: (state.enabledMask & p.bit) !== 0,
    })),
  };
}

function clampInt(value: unknown, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : min;
  return Math.min(max, Math.max(min, n));
}
