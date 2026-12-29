// bridgebound/g16-pins/a/src/core/bridgebound-relic-synergies.ts
// G199: Deterministic Relic Synergy Matrix & Trigger-Chain Evaluator.
// Inspired by tactical roguelite relic synergies (tag-based resonance, slot tradeoffs,
// and bounded reaction triggers) with explicit proc-depth caps so combos stay exciting
// without crashing or locking the frame budget.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type RelicTag = 'ember' | 'frost' | 'crimson' | 'aegis' | 'gilded' | 'tempo';

export interface RelicSynergyDef {
  readonly id: string;
  readonly name: string;
  readonly tagA: RelicTag;
  readonly tagB: RelicTag;
  readonly tier: 1 | 2 | 3;
  readonly effectSummary: string;
  readonly reactionDamageMult: number;
  readonly poiseBreakMult: number;
  readonly flaskRefundRatio: number;
  readonly maxTriggerDepth: 1 | 2;
}

export interface RelicSynergyEvaluation {
  readonly activeSynergies: readonly RelicSynergyDef[];
  readonly totalReactionMult: number;
  readonly totalPoiseMult: number;
  readonly totalFlaskRefundRatio: number;
  readonly tagCounts: Readonly<Record<RelicTag, number>>;
}

export const RELIC_SYNERGIES: readonly RelicSynergyDef[] = [
  {
    id: 'thermal_cascade',
    name: 'Thermal Cascade',
    tagA: 'ember',
    tagB: 'frost',
    tier: 2,
    effectSummary: 'Burn + Chill triggers amplify reaction damage & poise shatter.',
    reactionDamageMult: 1.24,
    poiseBreakMult: 1.18,
    flaskRefundRatio: 0,
    maxTriggerDepth: 1,
  },
  {
    id: 'sanguine_vanguard',
    name: 'Sanguine Vanguard',
    tagA: 'crimson',
    tagB: 'aegis',
    tier: 2,
    effectSummary: 'Bleed + Guard converts brace windows into small flask refunds.',
    reactionDamageMult: 1.12,
    poiseBreakMult: 1.1,
    flaskRefundRatio: 0.08,
    maxTriggerDepth: 1,
  },
  {
    id: 'gilded_overclock',
    name: 'Gilded Overclock',
    tagA: 'gilded',
    tagB: 'tempo',
    tier: 3,
    effectSummary: 'High-tempo streaks elevate reward cadence and reaction follow-ups.',
    reactionDamageMult: 1.16,
    poiseBreakMult: 1.14,
    flaskRefundRatio: 0.05,
    maxTriggerDepth: 2,
  },
] as const;

const ALL_TAGS: readonly RelicTag[] = ['ember', 'frost', 'crimson', 'aegis', 'gilded', 'tempo'];

/**
 * Evaluate tag-driven relic synergies from equipped catalysts/draft tags.
 * Caps combined multipliers and respects `chainDepth` to prevent recursive cascades.
 */
export function evaluateRelicSynergies(
  tags: readonly RelicTag[],
  chainDepth = 0
): RelicSynergyEvaluation {
  const counts: Record<RelicTag, number> = {
    ember: 0,
    frost: 0,
    crimson: 0,
    aegis: 0,
    gilded: 0,
    tempo: 0,
  };
  for (const t of tags || []) {
    if (Object.prototype.hasOwnProperty.call(counts, t)) {
      counts[t] += 1;
    }
  }

  const safeDepth = Math.max(0, Math.floor(Number.isFinite(chainDepth) ? chainDepth : 0));
  const activeSynergies: RelicSynergyDef[] = [];
  let reactionMult = 1;
  let poiseMult = 1;
  let flaskRefund = 0;

  for (const def of RELIC_SYNERGIES) {
    if (safeDepth >= def.maxTriggerDepth) continue;
    const hasA = counts[def.tagA] >= 1;
    const hasB = counts[def.tagB] >= 1;
    if (!hasA || !hasB) continue;

    activeSynergies.push(def);
    reactionMult *= def.reactionDamageMult;
    poiseMult *= def.poiseBreakMult;
    flaskRefund = Math.min(0.25, flaskRefund + def.flaskRefundRatio);
  }

  return {
    activeSynergies,
    totalReactionMult: Number(Math.min(1.85, reactionMult).toFixed(3)),
    totalPoiseMult: Number(Math.min(1.75, poiseMult).toFixed(3)),
    totalFlaskRefundRatio: Number(flaskRefund.toFixed(3)),
    tagCounts: counts,
  };
}

export function listSupportedRelicTags(): readonly RelicTag[] {
  return ALL_TAGS;
}
