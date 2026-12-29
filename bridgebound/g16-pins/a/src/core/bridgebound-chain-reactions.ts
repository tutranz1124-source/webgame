// bridgebound/g16-pins/a/src/core/bridgebound-chain-reactions.ts
// G235: Bounded Multi-Stage Elemental Reaction Chain & Spread Planner.
// Inspired by surface-and-reaction combat systems (e.g., elemental combos spreading
// across nearby targets) with strict `maxSpreadTargets`, `procCoefficient` decay,
// and `seenTargetMask` loop guards so cascades stay exciting without frame lockups.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type ReactionKind = 'thermal_shatter' | 'crimson_boil' | 'rupture';

export interface ChainReactionCandidate {
  readonly targetId: number;
  readonly distance: number;
  readonly hasStatusMatch: boolean;
}

export interface ChainSpreadNode {
  readonly targetId: number;
  readonly hop: number;
  readonly damageMult: number;
  readonly poiseMult: number;
  readonly triggerSecondaryReaction: ReactionKind | null;
}

export interface ChainReactionPlan {
  readonly originReaction: ReactionKind;
  readonly maxHopDepth: number;
  readonly totalDamageMult: number;
  readonly spreadNodes: readonly ChainSpreadNode[];
  readonly tickerLabel: string;
}

const REACTION_CHAIN_DEFAULTS: Readonly<Record<ReactionKind, {
  readonly symbol: string;
  readonly baseSpreadDamageMult: number;
  readonly baseSpreadPoiseMult: number;
  readonly secondaryReaction: ReactionKind | null;
  readonly maxRange: number;
}>> = {
  thermal_shatter: {
    symbol: '❄',
    baseSpreadDamageMult: 0.55,
    baseSpreadPoiseMult: 0.7,
    secondaryReaction: 'rupture',
    maxRange: 140,
  },
  crimson_boil: {
    symbol: '♨',
    baseSpreadDamageMult: 0.5,
    baseSpreadPoiseMult: 0.55,
    secondaryReaction: 'thermal_shatter',
    maxRange: 120,
  },
  rupture: {
    symbol: '◈',
    baseSpreadDamageMult: 0.48,
    baseSpreadPoiseMult: 0.65,
    secondaryReaction: null,
    maxRange: 110,
  },
} as const;

/**
 * Plan a deterministic, bounded reaction chain across nearby enemies.
 * Enforces `maxHopDepth <= 2`, `maxSpreadTargets <= 4`, and duplicate-target exclusion.
 */
export function planReactionChain(params: {
  originReaction: ReactionKind;
  originTargetId: number;
  candidates: readonly ChainReactionCandidate[];
  procCoefficient?: number;
  maxSpreadTargets?: number;
  maxHopDepth?: number;
}): ChainReactionPlan {
  const spec = REACTION_CHAIN_DEFAULTS[params.originReaction] ?? REACTION_CHAIN_DEFAULTS.thermal_shatter;
  const procCoeff = Math.min(1.5, Math.max(0.1, Number.isFinite(params.procCoefficient) ? (params.procCoefficient as number) : 0.75));
  const targetCap = Math.min(4, Math.max(0, Math.floor(params.maxSpreadTargets ?? 3)));
  const hopCap = Math.min(2, Math.max(1, Math.floor(params.maxHopDepth ?? 2)));

  const seen = new Set<number>([params.originTargetId]);
  const sorted = [...(params.candidates || [])]
    .filter((c) => c && Number.isInteger(c.targetId) && !seen.has(c.targetId) && c.distance <= spec.maxRange)
    .sort((a, b) => a.distance - b.distance || a.targetId - b.targetId);

  const spreadNodes: ChainSpreadNode[] = [];
  let totalDamageMult = 1;

  for (let i = 0; i < sorted.length && spreadNodes.length < targetCap; i += 1) {
    const c = sorted[i];
    seen.add(c.targetId);
    const hop = i < 2 ? 1 : Math.min(hopCap, 2);
    const hopDecay = hop === 1 ? 1 : 0.65;
    const damageMult = Number((spec.baseSpreadDamageMult * procCoeff * hopDecay).toFixed(3));
    const poiseMult = Number((spec.baseSpreadPoiseMult * procCoeff * hopDecay).toFixed(3));
    const secondary = c.hasStatusMatch && hop < hopCap ? spec.secondaryReaction : null;

    totalDamageMult += damageMult;
    spreadNodes.push({
      targetId: c.targetId,
      hop,
      damageMult,
      poiseMult,
      triggerSecondaryReaction: secondary,
    });
  }

  const tickerLabel = `${spec.symbol} ${params.originReaction.replace('_', ' ').toUpperCase()} ×${1 + spreadNodes.length}`;

  return {
    originReaction: params.originReaction,
    maxHopDepth: hopCap,
    totalDamageMult: Number(Math.min(3.2, totalDamageMult).toFixed(3)),
    spreadNodes,
    tickerLabel,
  };
}
