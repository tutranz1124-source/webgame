// bridgebound/g16-pins/a/src/core/bridgebound-pity.ts
// G151: Valve/Dota 2 Pseudo-Random Distribution (PRD) & Bounded Pity Escalation Engine.
// Eliminates extreme dry streaks and lucky clumps while preserving long-run target probability.
// Design references:
// - Liquipedia Dota 2 Wiki: https://liquipedia.net/dota2/Random_Distribution
//   (P(N) = C * N, Max N = ceil(1/C); e.g. p = 0.25 -> C ~= 0.0847, Max N = 12;
//    ineligible attempts do not increment the streak counter).
// - lxsmnsyc/PRD: https://github.com/lxsmnsyc/PRD
// - StackExchange derivation: https://gaming.stackexchange.com/questions/161430/calculating-the-constant-c-in-dota-2-pseudo-random-distribution
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type PityChannelId =
  | 'crit'
  | 'reaction_bonus'
  | 'rare_boon'
  | 'elite_relic'
  | 'shrine_offer';

export interface PityChannelConfig {
  readonly id: PityChannelId;
  readonly targetProbability: number;
  /** Optional attempt count where additive soft-pity escalation begins (0 = pure PRD). */
  readonly softPityStart: number;
  /** Optional additive bonus per attempt past softPityStart. */
  readonly softPityStep: number;
  /** Optional guaranteed cap overriding natural ceil(1/C) if lower. */
  readonly hardPityCap: number | null;
}

export interface PityCheckpointState {
  /** Failed eligible attempts since last proc, keyed by channel ID. */
  streaks: Record<PityChannelId, number>;
}

export interface PityRollResult {
  channel: PityChannelId;
  proc: boolean;
  effectiveChance: number;
  prdConstant: number;
  attemptNumber: number;
  guaranteed: boolean;
  streakAfter: number;
}

export const PITY_CHANNEL_IDS: readonly PityChannelId[] = [
  'crit',
  'reaction_bonus',
  'rare_boon',
  'elite_relic',
  'shrine_offer',
] as const;

export const DEFAULT_PITY_CONFIGS: Readonly<Record<PityChannelId, PityChannelConfig>> = {
  crit: { id: 'crit', targetProbability: 0.2, softPityStart: 0, softPityStep: 0, hardPityCap: null },
  reaction_bonus: { id: 'reaction_bonus', targetProbability: 0.25, softPityStart: 0, softPityStep: 0, hardPityCap: 10 },
  rare_boon: { id: 'rare_boon', targetProbability: 0.18, softPityStart: 6, softPityStep: 0.08, hardPityCap: 12 },
  elite_relic: { id: 'elite_relic', targetProbability: 0.12, softPityStart: 8, softPityStep: 0.06, hardPityCap: 16 },
  shrine_offer: { id: 'shrine_offer', targetProbability: 0.3, softPityStart: 0, softPityStep: 0, hardPityCap: 5 },
} as const;

const PRD_CONSTANT_CACHE = new Map<number, number>();
const MAX_PRD_ITER = 2000;

/**
 * Compute the long-run realized proc probability P(A) = 1 / E[X] for a given PRD step C
 * where P(proc on k-th attempt) = min(1, C * k).
 */
export function expectedProbabilityFromC(c: number): number {
  if (!Number.isFinite(c) || c <= 0) return 0;
  if (c >= 1) return 1;

  let expectedAttempts = 0;
  let survival = 1;
  const maxN = Math.min(MAX_PRD_ITER, Math.ceil(1 / c));

  for (let k = 1; k <= maxN; k += 1) {
    const pK = Math.min(1, c * k);
    const probExactK = survival * pK;
    expectedAttempts += k * probExactK;
    survival *= 1 - pK;
    if (pK >= 1 || survival <= 1e-12) break;
  }

  return expectedAttempts > 0 ? 1 / expectedAttempts : 0;
}

/**
 * Solve the exact Dota 2 PRD constant C for target average probability `p` via binary search.
 * Memoized at 1e-4 precision so repeated runtime rolls are O(1).
 */
export function solvePrdConstant(targetProbability: number): number {
  if (!Number.isFinite(targetProbability) || targetProbability <= 0) return 0;
  if (targetProbability >= 1) return 1;

  const p = Math.min(0.9999, Math.max(0.0005, targetProbability));
  const cacheKey = Math.round(p * 10000);
  const cached = PRD_CONSTANT_CACHE.get(cacheKey);
  if (cached !== undefined) return cached;

  // Since min(1, k*p) >= p for all k >= 1, expectedProbabilityFromC(p) >= p always brackets [0, p].
  let lo = 0;
  let hi = p;
  let mid = p * 0.5;

  for (let iter = 0; iter < 42; iter += 1) {
    mid = (lo + hi) * 0.5;
    const realized = expectedProbabilityFromC(mid);
    if (Math.abs(realized - p) < 1e-7) break;
    if (realized < p) lo = mid;
    else hi = mid;
  }

  PRD_CONSTANT_CACHE.set(cacheKey, mid);
  return mid;
}

export function createDefaultPityState(): PityCheckpointState {
  return {
    streaks: {
      crit: 0,
      reaction_bonus: 0,
      rare_boon: 0,
      elite_relic: 0,
      shrine_offer: 0,
    },
  };
}

/** Backward-compatible hydration (~70-120 B optional sibling checkpoint field `pity`). */
export function hydratePityState(raw: unknown): PityCheckpointState {
  const base = createDefaultPityState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  const map = obj.streaks && typeof obj.streaks === 'object' ? (obj.streaks as Record<string, unknown>) : obj;

  for (const id of PITY_CHANNEL_IDS) {
    const val = map[id];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
      base.streaks[id] = Math.min(999, Math.floor(val));
    }
  }
  return base;
}

export function serializePityState(state: PityCheckpointState): PityCheckpointState {
  const streaks = {} as Record<PityChannelId, number>;
  for (const id of PITY_CHANNEL_IDS) {
    const val = state.streaks[id];
    streaks[id] = typeof val === 'number' && Number.isFinite(val) && val >= 0
      ? Math.min(999, Math.floor(val))
      : 0;
  }
  return { streaks };
}

/** Compute the active proc chance for the upcoming eligible attempt without mutating state. */
export function peekPityChance(
  state: PityCheckpointState,
  channel: PityChannelId,
  overrideConfig?: Partial<PityChannelConfig>
): { chance: number; prdConstant: number; attemptNumber: number; guaranteed: boolean } {
  const base = DEFAULT_PITY_CONFIGS[channel];
  const targetP = overrideConfig?.targetProbability ?? base.targetProbability;
  const softStart = overrideConfig?.softPityStart ?? base.softPityStart;
  const softStep = overrideConfig?.softPityStep ?? base.softPityStep;
  const hardCap = overrideConfig?.hardPityCap !== undefined ? overrideConfig.hardPityCap : base.hardPityCap;

  const prdConstant = solvePrdConstant(targetP);
  const attemptNumber = Math.max(0, Math.floor(state.streaks[channel] ?? 0)) + 1;

  if (hardCap !== null && hardCap > 0 && attemptNumber >= hardCap) {
    return { chance: 1, prdConstant, attemptNumber, guaranteed: true };
  }

  let chance = prdConstant * attemptNumber;
  if (softStart > 0 && softStep > 0 && attemptNumber >= softStart) {
    chance += (attemptNumber - softStart + 1) * softStep;
  }
  chance = Math.min(1, Math.max(0, chance));

  return {
    chance,
    prdConstant,
    attemptNumber,
    guaranteed: chance >= 1,
  };
}

/**
 * Resolve one deterministic roll in `[0, 1)`.
 * Per Dota 2 PRD rules, ineligible attempts (e.g. target immune or ability on cooldown)
 * do NOT advance or reset the streak counter.
 */
export function rollPityChannel(
  state: PityCheckpointState,
  channel: PityChannelId,
  roll01: number,
  options?: { eligible?: boolean; overrideConfig?: Partial<PityChannelConfig> }
): PityRollResult {
  const eligible = options?.eligible !== false;
  const peek = peekPityChance(state, channel, options?.overrideConfig);

  if (!eligible) {
    return {
      channel,
      proc: false,
      effectiveChance: peek.chance,
      prdConstant: peek.prdConstant,
      attemptNumber: peek.attemptNumber - 1,
      guaranteed: false,
      streakAfter: Math.max(0, Math.floor(state.streaks[channel] ?? 0)),
    };
  }

  const safeRoll = Number.isFinite(roll01) ? Math.min(0.999999999, Math.max(0, roll01)) : 0.999999999;
  const proc = peek.guaranteed || safeRoll < peek.chance;

  state.streaks[channel] = proc ? 0 : Math.min(999, peek.attemptNumber);

  return {
    channel,
    proc,
    effectiveChance: Number(peek.chance.toFixed(4)),
    prdConstant: Number(peek.prdConstant.toFixed(5)),
    attemptNumber: peek.attemptNumber,
    guaranteed: peek.guaranteed,
    streakAfter: state.streaks[channel],
  };
}

export function resetPityChannel(state: PityCheckpointState, channel: PityChannelId): void {
  if (Object.prototype.hasOwnProperty.call(state.streaks, channel)) {
    state.streaks[channel] = 0;
  }
}
