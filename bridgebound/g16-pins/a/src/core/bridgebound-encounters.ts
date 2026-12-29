// bridgebound/g16-pins/a/src/core/bridgebound-encounters.ts
// G105D: Mid-Bridge Dynamic Encounters & Cursed Shrines (checkpoint event director).
// Distinct from `bridgebound-g21-encounters.ts` (which handles projectile/ring hazards).
// Uses an explicit finite state machine (idle -> offered -> active -> completed|failed|skipped),
// generous grace decay when dodging outside the caravan ring, and pause-safe dtMs ticking.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type BridgeEncounterType = 'cursed_shrine' | 'caravan_ambush' | 'rift_surge';

export type BridgeEncounterPhase = 'idle' | 'offered' | 'active' | 'completed' | 'failed' | 'skipped';

export type ShrineCurseVariant = 'enemy_haste' | 'healing_damp';

export interface BridgeEncounterDef {
  readonly id: BridgeEncounterType;
  readonly title: string;
  readonly rewardLabel: string;
  readonly riskLabel: string;
  readonly durationMs: number;
  readonly holdGoalMs: number;
  readonly accentHex: string;
}

export interface ActiveBridgeEncounter {
  type: BridgeEncounterType;
  phase: BridgeEncounterPhase;
  zoneBlock: number;
  remainingMs: number;
  durationMs: number;
  /** Progress inside caravan hold ring or Rift Surge DPS damage accumulated. */
  progress: number;
  goal: number;
  /** Grace ms left before Caravan Ambush ring hold begins gently decaying. */
  outsideGraceMs: number;
  curseVariant: ShrineCurseVariant | null;
}

export interface EncounterCheckpointState {
  completedTotal: number;
  failedTotal: number;
  skippedTotal: number;
  /** Free Waygate Boon rerolls earned from Caravan Ambush (consumed by bridgebound-waygate.ts). */
  freeWaygateRerolls: number;
  /** Bonus Paragon Altar progress tokens earned from Rift Surge. */
  altarBonusProgress: number;
  /** Last zoneBlock where an offer was presented (prevents repeat spam in the same block). */
  lastOfferBlock: number;
}

export interface EncounterCombatModifiers {
  active: boolean;
  type: BridgeEncounterType | null;
  sealGainMult: number;
  enemySpeedMult: number;
  healingMult: number;
}

export interface EncounterTickResult {
  phaseChanged: boolean;
  outcome: 'completed' | 'failed' | null;
  completedType: BridgeEncounterType | null;
  refillFlasksFull: boolean;
  grantedWaygateReroll: boolean;
  grantedAltarProgress: number;
  eventName: 'bridge_encounter_completed' | 'bridge_encounter_failed' | null;
}

export const ENCOUNTER_SAVE_EVENTS = [
  'bridge_encounter_completed',
  'bridge_encounter_failed',
  'bridge_encounter_reroll_spent',
] as const;

export const CARAVAN_OUTSIDE_GRACE_MS = 650;
export const CARAVAN_DECAY_RATE = 0.5;
export const ENCOUNTER_OFFER_TIMEOUT_MS = 20000;

export const BRIDGE_ENCOUNTER_DEFS: Readonly<Record<BridgeEncounterType, BridgeEncounterDef>> = {
  cursed_shrine: {
    id: 'cursed_shrine',
    title: 'Cursed Shrine',
    rewardLabel: '2x Seals + Full Flask Refill',
    riskLabel: '25s pact (+35% enemy speed or -20% healing)',
    durationMs: 25000,
    holdGoalMs: 0,
    accentHex: '#ff6f61',
  },
  caravan_ambush: {
    id: 'caravan_ambush',
    title: 'Caravan Ambush',
    rewardLabel: 'Free Waygate Boon Reroll',
    riskLabel: 'Hold inside caravan ring for 12s against surge wave',
    durationMs: 28000,
    holdGoalMs: 12000,
    accentHex: '#f2c66e',
  },
  rift_surge: {
    id: 'rift_surge',
    title: 'Rift Surge',
    rewardLabel: '+1 Paragon Altar Progress',
    riskLabel: '15s burst-DPS check against Rift Anchor',
    durationMs: 15000,
    holdGoalMs: 0,
    accentHex: '#8d7bff',
  },
} as const;

const ENCOUNTER_ORDER: readonly BridgeEncounterType[] = [
  'cursed_shrine',
  'caravan_ambush',
  'rift_surge',
] as const;

/** Deterministic FNV-1a hash used for offer selection without touching global Math.random. */
function hashStr(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function createDefaultEncounterState(): EncounterCheckpointState {
  return {
    completedTotal: 0,
    failedTotal: 0,
    skippedTotal: 0,
    freeWaygateRerolls: 0,
    altarBonusProgress: 0,
    lastOfferBlock: -1,
  };
}

export function createIdleBridgeEncounter(): ActiveBridgeEncounter {
  return {
    type: 'cursed_shrine',
    phase: 'idle',
    zoneBlock: -1,
    remainingMs: 0,
    durationMs: 0,
    progress: 0,
    goal: 0,
    outsideGraceMs: 0,
    curseVariant: null,
  };
}

/** Backward-compatible hydration for optional sibling checkpoint field `encounters`. */
export function hydrateEncounterState(raw: unknown): EncounterCheckpointState {
  const base = createDefaultEncounterState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  base.completedTotal = clampInt(obj.completedTotal, 0, 1_000_000);
  base.failedTotal = clampInt(obj.failedTotal, 0, 1_000_000);
  base.skippedTotal = clampInt(obj.skippedTotal, 0, 1_000_000);
  base.freeWaygateRerolls = clampInt(obj.freeWaygateRerolls, 0, 99);
  base.altarBonusProgress = clampInt(obj.altarBonusProgress, 0, 10_000);
  base.lastOfferBlock = clampInt(obj.lastOfferBlock, -1, 1_000_000);
  return base;
}

/** Compact serialization (~110 B) for optional sibling checkpoint storage. */
export function serializeEncounterState(state: EncounterCheckpointState): EncounterCheckpointState {
  return {
    completedTotal: clampInt(state.completedTotal, 0, 1_000_000),
    failedTotal: clampInt(state.failedTotal, 0, 1_000_000),
    skippedTotal: clampInt(state.skippedTotal, 0, 1_000_000),
    freeWaygateRerolls: clampInt(state.freeWaygateRerolls, 0, 99),
    altarBonusProgress: clampInt(state.altarBonusProgress, 0, 10_000),
    lastOfferBlock: clampInt(state.lastOfferBlock, -1, 1_000_000),
  };
}

/**
 * Deterministic checkpoint offer when entering a new zoneBlock (every 5 stages, non-boss block start).
 * Opt-in only: never interrupts combat or auto-starts a curse pact without player consent.
 */
export function offerBridgeEncounter(
  checkpoint: EncounterCheckpointState,
  active: ActiveBridgeEncounter,
  params: { runSeed: string | number; zoneBlock: number; stage: number; rushTier: number; expectedDps: number }
): ActiveBridgeEncounter | null {
  if (active.phase === 'active' || active.phase === 'offered') return null;
  const block = Math.max(0, Math.floor(params.zoneBlock));
  if (block <= checkpoint.lastOfferBlock) return null;

  const h = hashStr(`${params.runSeed}:enc:${block}:${params.rushTier}`);
  const type = ENCOUNTER_ORDER[h % ENCOUNTER_ORDER.length];
  const def = BRIDGE_ENCOUNTER_DEFS[type];
  const curseVariant: ShrineCurseVariant | null =
    type === 'cursed_shrine'
      ? (h & 1) === 0
        ? 'enemy_haste'
        : 'healing_damp'
      : null;

  // Bounded DPS goal scaled from expectedDps so Rift Surge is tense yet consistently achievable.
  const safeDps = Math.max(20, Number.isFinite(params.expectedDps) ? params.expectedDps : 20);
  const tierFactor = 1 + Math.min(0.5, Math.max(0, params.rushTier) * 0.06);
  const goal =
    type === 'caravan_ambush'
      ? def.holdGoalMs
      : type === 'rift_surge'
        ? Math.round(safeDps * 11.5 * tierFactor)
        : def.durationMs;

  checkpoint.lastOfferBlock = block;
  active.type = type;
  active.phase = 'offered';
  active.zoneBlock = block;
  active.remainingMs = ENCOUNTER_OFFER_TIMEOUT_MS;
  active.durationMs = def.durationMs;
  active.progress = 0;
  active.goal = goal;
  active.outsideGraceMs = CARAVAN_OUTSIDE_GRACE_MS;
  active.curseVariant = curseVariant;
  return active;
}

export function acceptBridgeEncounter(active: ActiveBridgeEncounter): boolean {
  if (active.phase !== 'offered') return false;
  const def = BRIDGE_ENCOUNTER_DEFS[active.type];
  active.phase = 'active';
  active.remainingMs = def.durationMs;
  active.durationMs = def.durationMs;
  active.progress = 0;
  active.outsideGraceMs = CARAVAN_OUTSIDE_GRACE_MS;
  return true;
}

export function skipBridgeEncounter(
  checkpoint: EncounterCheckpointState,
  active: ActiveBridgeEncounter
): boolean {
  if (active.phase !== 'offered') return false;
  active.phase = 'skipped';
  active.remainingMs = 0;
  checkpoint.skippedTotal += 1;
  return true;
}

/** Feed hero burst damage into active Rift Surge check. */
export function recordRiftSurgeDamage(active: ActiveBridgeEncounter, damage: number): void {
  if (active.phase !== 'active' || active.type !== 'rift_surge') return;
  if (!Number.isFinite(damage) || damage <= 0) return;
  active.progress = Math.min(active.goal, active.progress + damage);
}

/** Consume 1 free Waygate Boon reroll token earned from Caravan Ambush. */
export function consumeFreeWaygateReroll(
  checkpoint: EncounterCheckpointState
): { spent: boolean; remaining: number; eventName: 'bridge_encounter_reroll_spent' | null } {
  if (checkpoint.freeWaygateRerolls <= 0) {
    return { spent: false, remaining: 0, eventName: null };
  }
  checkpoint.freeWaygateRerolls -= 1;
  return {
    spent: true,
    remaining: checkpoint.freeWaygateRerolls,
    eventName: 'bridge_encounter_reroll_spent',
  };
}

/**
 * Pause-safe state machine tick.
 * Call only when `!paused`. For `caravan_ambush`, pass `insideCaravanRing` from arena distance check.
 */
export function tickBridgeEncounter(
  checkpoint: EncounterCheckpointState,
  active: ActiveBridgeEncounter,
  dtMs: number,
  options?: { insideCaravanRing?: boolean; heroDefeated?: boolean }
): EncounterTickResult {
  const empty: EncounterTickResult = {
    phaseChanged: false,
    outcome: null,
    completedType: null,
    refillFlasksFull: false,
    grantedWaygateReroll: false,
    grantedAltarProgress: 0,
    eventName: null,
  };
  if (!Number.isFinite(dtMs) || dtMs <= 0) return empty;
  if (active.phase !== 'offered' && active.phase !== 'active') return empty;

  if (active.phase === 'offered') {
    active.remainingMs = Math.max(0, active.remainingMs - dtMs);
    if (active.remainingMs === 0) {
      active.phase = 'skipped';
      checkpoint.skippedTotal += 1;
      return { ...empty, phaseChanged: true };
    }
    return empty;
  }

  // Active phase: defeat fails the encounter cleanly without erasing prior checkpoint progress.
  if (options?.heroDefeated) {
    active.phase = 'failed';
    active.remainingMs = 0;
    checkpoint.failedTotal += 1;
    return {
      ...empty,
      phaseChanged: true,
      outcome: 'failed',
      eventName: 'bridge_encounter_failed',
    };
  }

  active.remainingMs = Math.max(0, active.remainingMs - dtMs);

  if (active.type === 'cursed_shrine') {
    active.progress = Math.min(active.goal, active.durationMs - active.remainingMs);
    if (active.remainingMs === 0) {
      return completeEncounter(checkpoint, active);
    }
    return empty;
  }

  if (active.type === 'caravan_ambush') {
    const inside = Boolean(options?.insideCaravanRing);
    if (inside) {
      active.outsideGraceMs = CARAVAN_OUTSIDE_GRACE_MS;
      active.progress = Math.min(active.goal, active.progress + dtMs);
    } else if (active.outsideGraceMs > 0) {
      // Generous grace window so dodging a hazard ring does not punish the player immediately.
      active.outsideGraceMs = Math.max(0, active.outsideGraceMs - dtMs);
    } else {
      active.progress = Math.max(0, active.progress - dtMs * CARAVAN_DECAY_RATE);
    }
    if (active.progress >= active.goal) {
      return completeEncounter(checkpoint, active);
    }
    if (active.remainingMs === 0) {
      active.phase = 'failed';
      checkpoint.failedTotal += 1;
      return {
        ...empty,
        phaseChanged: true,
        outcome: 'failed',
        eventName: 'bridge_encounter_failed',
      };
    }
    return empty;
  }

  // rift_surge
  if (active.progress >= active.goal) {
    return completeEncounter(checkpoint, active);
  }
  if (active.remainingMs === 0) {
    active.phase = 'failed';
    checkpoint.failedTotal += 1;
    return {
      ...empty,
      phaseChanged: true,
      outcome: 'failed',
      eventName: 'bridge_encounter_failed',
    };
  }
  return empty;
}

function completeEncounter(
  checkpoint: EncounterCheckpointState,
  active: ActiveBridgeEncounter
): EncounterTickResult {
  const completedType = active.type;
  active.phase = 'completed';
  active.remainingMs = 0;
  checkpoint.completedTotal += 1;

  let refillFlasksFull = false;
  let grantedWaygateReroll = false;
  let grantedAltarProgress = 0;

  if (completedType === 'cursed_shrine') {
    refillFlasksFull = true;
  } else if (completedType === 'caravan_ambush') {
    checkpoint.freeWaygateRerolls = Math.min(99, checkpoint.freeWaygateRerolls + 1);
    grantedWaygateReroll = true;
  } else if (completedType === 'rift_surge') {
    checkpoint.altarBonusProgress = Math.min(10_000, checkpoint.altarBonusProgress + 1);
    grantedAltarProgress = 1;
  }

  return {
    phaseChanged: true,
    outcome: 'completed',
    completedType,
    refillFlasksFull,
    grantedWaygateReroll,
    grantedAltarProgress,
    eventName: 'bridge_encounter_completed',
  };
}

export function computeEncounterModifiers(active: ActiveBridgeEncounter): EncounterCombatModifiers {
  if (active.phase !== 'active' || active.type !== 'cursed_shrine') {
    return {
      active: active.phase === 'active',
      type: active.phase === 'active' ? active.type : null,
      sealGainMult: 1,
      enemySpeedMult: 1,
      healingMult: 1,
    };
  }
  return {
    active: true,
    type: 'cursed_shrine',
    sealGainMult: 2,
    enemySpeedMult: active.curseVariant === 'enemy_haste' ? 1.35 : 1,
    healingMult: active.curseVariant === 'healing_damp' ? 0.8 : 1,
  };
}

export function getBridgeEncounterSnapshot(
  checkpoint: EncounterCheckpointState,
  active: ActiveBridgeEncounter
) {
  const def = BRIDGE_ENCOUNTER_DEFS[active.type];
  const progressRatio = active.goal > 0 ? Math.min(1, Math.max(0, active.progress / active.goal)) : 0;
  return {
    phase: active.phase,
    type: active.type,
    title: def.title,
    rewardLabel: def.rewardLabel,
    riskLabel: def.riskLabel,
    accentHex: def.accentHex,
    curseVariant: active.curseVariant,
    remainingMs: Math.round(active.remainingMs),
    progressRatio,
    freeWaygateRerolls: checkpoint.freeWaygateRerolls,
    altarBonusProgress: checkpoint.altarBonusProgress,
    completedTotal: checkpoint.completedTotal,
  };
}

function clampInt(value: unknown, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : min;
  return Math.min(max, Math.max(min, n));
}
