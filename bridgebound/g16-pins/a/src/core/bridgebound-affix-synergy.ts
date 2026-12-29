// bridgebound/g16-pins/a/src/core/bridgebound-affix-synergy.ts
// G184: Dynamic Multi-Affix Compound Threat Combos & Tactical Counter-Play Windows.
// Gives dual-affix elites/bosses (rushTier >= 2 or `Dual Sigil` Heat pact) orthogonal compound
// behaviors paired with explicit player counter-play rewards rather than flat stat stacking.
// Zero checkpoint footprint (recomputed purely from active affix IDs).
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type AffixId =
  | 'cinderbound'
  | 'bulwark'
  | 'brittlechill'
  | 'hexveil'
  | 'leeching';

export type AffixComboId =
  | 'thermal_shock'
  | 'blood_bastion'
  | 'ashen_curse'
  | 'shattered_mind'
  | 'soul_siphon';

export type CounterTrigger =
  | 'cleanse_flask'
  | 'stagger_break'
  | 'perfect_dodge'
  | 'hold_charged_flask'
  | 'pattern_interrupt';

export interface AffixComboDef {
  readonly id: AffixComboId;
  readonly name: string;
  readonly pair: readonly [AffixId, AffixId];
  readonly threatNote: string;
  readonly counterTrigger: CounterTrigger;
  readonly counterRewardNote: string;
  /** Compound potency multipliers applied only while combo is not suppressed. */
  readonly extraDotMult: number;
  readonly extraLifestealMult: number;
  readonly extraIncomingDmgMult: number;
  /** Reward values granted when the player executes `counterTrigger`. */
  readonly suppressDurationMs: number;
  readonly flaskRefundRatio: number;
}

export interface ActiveAffixComboState {
  combo: AffixComboDef | null;
  suppressedMs: number;
}

export const AFFIX_COMBO_DEFS: readonly AffixComboDef[] = [
  {
    id: 'thermal_shock',
    name: 'Thermal Shock',
    pair: ['cinderbound', 'brittlechill'],
    threatNote: 'Scorch DoT ticks +20% stronger while Brittle is active.',
    counterTrigger: 'cleanse_flask',
    counterRewardNote: 'Cleansing both grants +10% flask charge refund & 4s combo suppression.',
    extraDotMult: 1.2,
    extraLifestealMult: 1.0,
    extraIncomingDmgMult: 1.08,
    suppressDurationMs: 4000,
    flaskRefundRatio: 0.1,
  },
  {
    id: 'blood_bastion',
    name: 'Blood Bastion',
    pair: ['bulwark', 'leeching'],
    threatNote: 'Unbroken armor fuels +35% stronger enemy lifesteal.',
    counterTrigger: 'stagger_break',
    counterRewardNote: 'Breaking poise disables lifesteal entirely for 5s.',
    extraDotMult: 1.0,
    extraLifestealMult: 1.35,
    extraIncomingDmgMult: 1.0,
    suppressDurationMs: 5000,
    flaskRefundRatio: 0,
  },
  {
    id: 'ashen_curse',
    name: 'Ashen Curse',
    pair: ['hexveil', 'cinderbound'],
    threatNote: 'Hexed stacks accelerate Scorch intensity by +15%.',
    counterTrigger: 'perfect_dodge',
    counterRewardNote: 'Perfect-Dodge Echo halves active Scorch ticks & pauses combo 3.5s.',
    extraDotMult: 1.15,
    extraLifestealMult: 1.0,
    extraIncomingDmgMult: 1.0,
    suppressDurationMs: 3500,
    flaskRefundRatio: 0.08,
  },
  {
    id: 'shattered_mind',
    name: 'Shattered Mind',
    pair: ['brittlechill', 'hexveil'],
    threatNote: 'Empty flask belt amplifies Brittle damage taken by +12%.',
    counterTrigger: 'hold_charged_flask',
    counterRewardNote: 'Keeping >= 1 charged flask suppresses amplification immediately.',
    extraDotMult: 1.0,
    extraLifestealMult: 1.0,
    extraIncomingDmgMult: 1.12,
    suppressDurationMs: 0,
    flaskRefundRatio: 0,
  },
  {
    id: 'soul_siphon',
    name: 'Soul Siphon',
    pair: ['leeching', 'hexveil'],
    threatNote: 'Leeching drains +40% extra HP while hero is Hexed.',
    counterTrigger: 'pattern_interrupt',
    counterRewardNote: 'Interrupting a boss pattern blocks siphon & grants 4.5s anti-heal.',
    extraDotMult: 1.0,
    extraLifestealMult: 1.4,
    extraIncomingDmgMult: 1.0,
    suppressDurationMs: 4500,
    flaskRefundRatio: 0,
  },
] as const;

/** Resolve the highest-priority compound combo triggered by an enemy's active affix pair. */
export function resolveAffixCombo(affixes: readonly string[]): AffixComboDef | null {
  if (!Array.isArray(affixes) || affixes.length < 2) return null;
  const set = new Set(affixes);
  for (let i = 0; i < AFFIX_COMBO_DEFS.length; i += 1) {
    const def = AFFIX_COMBO_DEFS[i];
    if (set.has(def.pair[0]) && set.has(def.pair[1])) {
      return def;
    }
  }
  return null;
}

export function createAffixComboState(affixes: readonly string[]): ActiveAffixComboState {
  return {
    combo: resolveAffixCombo(affixes),
    suppressedMs: 0,
  };
}

/** Pause-safe decay of active counter-play suppression window. */
export function tickAffixCombo(
  state: ActiveAffixComboState,
  dtMs: number,
  options?: { paused?: boolean }
): void {
  if (options?.paused || !Number.isFinite(dtMs) || dtMs <= 0 || state.suppressedMs <= 0) return;
  state.suppressedMs = Math.max(0, state.suppressedMs - dtMs);
}

/** Apply a player counter-play trigger; returns bonus flask refund ratio if matched. */
export function triggerAffixComboCounter(
  state: ActiveAffixComboState,
  trigger: CounterTrigger
): { countered: boolean; suppressedMs: number; flaskRefundRatio: number } {
  if (!state.combo || state.combo.counterTrigger !== trigger) {
    return { countered: false, suppressedMs: state.suppressedMs, flaskRefundRatio: 0 };
  }
  state.suppressedMs = Math.max(state.suppressedMs, state.combo.suppressDurationMs);
  return {
    countered: true,
    suppressedMs: state.suppressedMs,
    flaskRefundRatio: state.combo.flaskRefundRatio,
  };
}

/** Compute effective compound modifiers accounting for suppression & passive counter conditions. */
export function computeAffixComboModifiers(
  state: ActiveAffixComboState,
  context: { heroHasDebuff?: boolean; hasChargedFlask?: boolean }
): { active: boolean; comboName: string | null; dotMult: number; lifestealMult: number; incomingDmgMult: number } {
  const combo = state.combo;
  if (!combo) {
    return { active: false, comboName: null, dotMult: 1, lifestealMult: 1, incomingDmgMult: 1 };
  }

  // Passive suppression check for Shattered Mind.
  if (combo.id === 'shattered_mind' && context.hasChargedFlask) {
    return { active: false, comboName: combo.name, dotMult: 1, lifestealMult: 1, incomingDmgMult: 1 };
  }
  if (state.suppressedMs > 0) {
    return { active: false, comboName: combo.name, dotMult: 1, lifestealMult: 1, incomingDmgMult: 1 };
  }

  const isHexedOrDebuffed = Boolean(context.heroHasDebuff);
  const dotMult = isHexedOrDebuffed ? combo.extraDotMult : 1;
  const lifestealMult =
    combo.id === 'blood_bastion' || isHexedOrDebuffed ? combo.extraLifestealMult : 1;
  const incomingDmgMult =
    combo.id === 'shattered_mind' || isHexedOrDebuffed ? combo.extraIncomingDmgMult : 1;

  return {
    active: true,
    comboName: combo.name,
    dotMult,
    lifestealMult,
    incomingDmgMult,
  };
}
