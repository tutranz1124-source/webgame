// bridgebound/g16-pins/a/src/core/bridgebound-relic-sets.ts
// G224: Pure Deterministic Relic Set-Bonus & Resonance Evaluator.
// Computes 2-piece and 3-piece set thresholds across equipped Catalysts, Draft Cards,
// and Legacy Perks so players can plan thematic builds without mutating save state
// or adding any checkpoint bytes.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type RelicSetId = 'pyre_foundry' | 'rime_ward' | 'sanguine_oath';

export interface RelicSetBonusTier {
  readonly pieces: 2 | 3;
  readonly label: string;
  readonly reactionMult: number;
  readonly poiseMult: number;
  readonly flaskRefundRatio: number;
  readonly wardBonusMs: number;
}

export interface RelicSetDef {
  readonly id: RelicSetId;
  readonly name: string;
  readonly memberIds: readonly string[];
  readonly bonuses: readonly [RelicSetBonusTier, RelicSetBonusTier];
}

export interface ActiveRelicSetSummary {
  readonly setId: RelicSetId;
  readonly name: string;
  readonly count: number;
  readonly activeTier: 0 | 2 | 3;
  readonly reactionMult: number;
  readonly poiseMult: number;
  readonly flaskRefundRatio: number;
  readonly wardBonusMs: number;
}

export const RELIC_SETS: readonly RelicSetDef[] = [
  {
    id: 'pyre_foundry',
    name: 'Pyre Foundry',
    memberIds: ['brittle_edge', 'ashen_tempo', 'shatter_lens', 'fever_vapor', 'forge_temper_1'],
    bonuses: [
      { pieces: 2, label: '2pc: +12% reaction damage', reactionMult: 1.12, poiseMult: 1.0, flaskRefundRatio: 0, wardBonusMs: 0 },
      { pieces: 3, label: '3pc: +20% reaction & +15% poise', reactionMult: 1.2, poiseMult: 1.15, flaskRefundRatio: 0.04, wardBonusMs: 0 },
    ],
  },
  {
    id: 'rime_ward',
    name: 'Rime Ward',
    memberIds: ['frost_anchor', 'focused_ward', 'quick_step', 'glacial_splinter', 'frostbite_breaker'],
    bonuses: [
      { pieces: 2, label: '2pc: +12% poise break & +400ms ward', reactionMult: 1.0, poiseMult: 1.12, flaskRefundRatio: 0, wardBonusMs: 400 },
      { pieces: 3, label: '3pc: +22% poise & +6% flask refund', reactionMult: 1.08, poiseMult: 1.22, flaskRefundRatio: 0.06, wardBonusMs: 700 },
    ],
  },
  {
    id: 'sanguine_oath',
    name: 'Sanguine Oath',
    memberIds: ['blood_pact', 'echo_sigil', 'sanguine_distill', 'arterial_echo', 'ward_bastion_1'],
    bonuses: [
      { pieces: 2, label: '2pc: +5% flask refund & +250ms ward', reactionMult: 1.0, poiseMult: 1.06, flaskRefundRatio: 0.05, wardBonusMs: 250 },
      { pieces: 3, label: '3pc: +10% flask refund & +16% rxn', reactionMult: 1.16, poiseMult: 1.12, flaskRefundRatio: 0.1, wardBonusMs: 500 },
    ],
  },
] as const;

/**
 * Evaluate active set pieces from deduplicated equipped/draft/legacy IDs.
 * Caps total multipliers so set bonuses stack safely with G199 relic synergies.
 */
export function evaluateRelicSets(equippedIds: readonly string[]): {
  sets: readonly ActiveRelicSetSummary[];
  totalReactionMult: number;
  totalPoiseMult: number;
  totalFlaskRefundRatio: number;
  totalWardBonusMs: number;
} {
  const unique = new Set((equippedIds || []).filter((x): x is string => typeof x === 'string'));
  const sets: ActiveRelicSetSummary[] = [];

  let reactionMult = 1;
  let poiseMult = 1;
  let flaskRefund = 0;
  let wardBonusMs = 0;

  for (const def of RELIC_SETS) {
    let count = 0;
    for (const id of def.memberIds) {
      if (unique.has(id)) count += 1;
    }

    const tier3 = def.bonuses[1];
    const tier2 = def.bonuses[0];
    const active = count >= 3 ? tier3 : count >= 2 ? tier2 : null;

    if (active) {
      reactionMult *= active.reactionMult;
      poiseMult *= active.poiseMult;
      flaskRefund += active.flaskRefundRatio;
      wardBonusMs += active.wardBonusMs;
    }

    sets.push({
      setId: def.id,
      name: def.name,
      count,
      activeTier: count >= 3 ? 3 : count >= 2 ? 2 : 0,
      reactionMult: active ? active.reactionMult : 1,
      poiseMult: active ? active.poiseMult : 1,
      flaskRefundRatio: active ? active.flaskRefundRatio : 0,
      wardBonusMs: active ? active.wardBonusMs : 0,
    });
  }

  return {
    sets,
    totalReactionMult: Number(Math.min(1.75, reactionMult).toFixed(3)),
    totalPoiseMult: Number(Math.min(1.75, poiseMult).toFixed(3)),
    totalFlaskRefundRatio: Number(Math.min(0.25, flaskRefund).toFixed(3)),
    totalWardBonusMs: Math.min(1500, wardBonusMs),
  };
}
