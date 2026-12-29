// bridgebound/g16-pins/a/src/core/bridgebound-synergy-graph.ts
// G134: Pure Declarative Build Synergy Graph & Actionable Loadout Advisor.
// Evaluates active interactions across G104 elemental states/reactions, G105A realms/cleanse,
// G105B poise breaks, G105C reaction catalysts, and G107 Heat pacts with 0 B checkpoint footprint.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type SynergyRealm = 'citadel' | 'frost' | 'hollow';
export type SynergyStatus = 'burn' | 'bleed' | 'chill';
export type SynergyReaction = 'thermal_shatter' | 'crimson_boil' | 'rupture';
export type SynergyCatalyst =
  | 'glacial_splinter'
  | 'frostbite_breaker'
  | 'sanguine_distill'
  | 'fever_vapor'
  | 'sundered_plate'
  | 'arterial_echo';
export type SynergyHeatPact =
  | 'double_affix'
  | 'iron_poise'
  | 'scarcity_flasks'
  | 'brisk_telegraph'
  | 'boss_frenzy';

export interface SynergyLoadoutInput {
  realm: SynergyRealm;
  activeStatuses: readonly SynergyStatus[];
  equippedCatalysts: readonly SynergyCatalyst[];
  unlockedCatalysts?: readonly SynergyCatalyst[];
  hasCleanseFlask: boolean;
  activeHeatPacts: readonly SynergyHeatPact[];
}

export interface SynergyLink {
  readonly id: string;
  readonly label: string;
  readonly kind: 'reaction' | 'catalyst' | 'counter' | 'boss_break';
  readonly weight: number;
  readonly reason: string;
}

export interface SynergyRecommendation {
  readonly priority: 'high' | 'medium' | 'low';
  readonly code: string;
  readonly message: string;
}

export interface SynergyReport {
  synergyScore: number;
  activeReactions: SynergyReaction[];
  activeLinks: SynergyLink[];
  recommendations: SynergyRecommendation[];
}

const CATALYST_REACTION: Readonly<Record<SynergyCatalyst, SynergyReaction>> = {
  glacial_splinter: 'thermal_shatter',
  frostbite_breaker: 'thermal_shatter',
  sanguine_distill: 'crimson_boil',
  fever_vapor: 'crimson_boil',
  sundered_plate: 'rupture',
  arterial_echo: 'rupture',
} as const;

const CATALYST_LABEL: Readonly<Record<SynergyCatalyst, string>> = {
  glacial_splinter: 'Glacial Splinter',
  frostbite_breaker: 'Frostbite Breaker',
  sanguine_distill: 'Sanguine Distill',
  fever_vapor: 'Fever Vapor',
  sundered_plate: 'Sundered Plate',
  arterial_echo: 'Arterial Echo',
} as const;

/** Determine which G104 elemental reactions are reachable from equipped status sources. */
export function resolveReachableReactions(
  statuses: readonly SynergyStatus[]
): SynergyReaction[] {
  const has = (s: SynergyStatus) => statuses.includes(s);
  const out: SynergyReaction[] = [];
  if (has('burn') && has('chill')) out.push('thermal_shatter');
  if (has('burn') && has('bleed')) out.push('crimson_boil');
  if (has('bleed') && has('chill')) out.push('rupture');
  return out;
}

/**
 * Compute a deterministic synergy score (0..100), list of active cross-system combos,
 * and concrete upgrade/swap recommendations tailored to the active realm & Heat pacts.
 */
export function evaluateBuildSynergy(input: SynergyLoadoutInput): SynergyReport {
  const statuses = new Set<SynergyStatus>(input.activeStatuses || []);
  const equipped = [...new Set<SynergyCatalyst>(input.equippedCatalysts || [])].slice(0, 2);
  const unlocked = new Set<SynergyCatalyst>(input.unlockedCatalysts || equipped);
  const pacts = new Set<SynergyHeatPact>(input.activeHeatPacts || []);
  const activeReactions = resolveReachableReactions([...statuses]);

  const activeLinks: SynergyLink[] = [];
  const recommendations: SynergyRecommendation[] = [];
  let rawScore = 10;

  // 1. Reaction availability links
  for (const r of activeReactions) {
    if (r === 'thermal_shatter') {
      activeLinks.push({
        id: 'rx_thermal_shatter',
        label: 'Burn + Chill → Thermal Shatter',
        kind: 'reaction',
        weight: 22,
        reason: 'Highest base boss poise multiplier (3.0x).',
      });
      rawScore += 22;
    } else if (r === 'rupture') {
      activeLinks.push({
        id: 'rx_rupture',
        label: 'Bleed + Chill → Rupture',
        kind: 'reaction',
        weight: 20,
        reason: 'Strong 2.5x boss poise break with armor-shred synergy.',
      });
      rawScore += 20;
    } else if (r === 'crimson_boil') {
      activeLinks.push({
        id: 'rx_crimson_boil',
        label: 'Burn + Bleed → Crimson Boil',
        kind: 'reaction',
        weight: 18,
        reason: 'Burst reaction (2.0x poise) priming flask-refill catalysts.',
      });
      rawScore += 18;
    }
  }

  // 2. Catalyst matching vs dead-socket detection
  for (const cat of equipped) {
    const needed = CATALYST_REACTION[cat];
    if (activeReactions.includes(needed)) {
      activeLinks.push({
        id: `cat_${cat}`,
        label: `${CATALYST_LABEL[cat]} → ${needed}`,
        kind: 'catalyst',
        weight: 16,
        reason: 'Socketed catalyst actively amplifies a reachable reaction.',
      });
      rawScore += 16;
    } else {
      recommendations.push({
        priority: 'high',
        code: `dead_catalyst_${cat}`,
        message: `${CATALYST_LABEL[cat]} is idle without ${needed}; swap catalysts or add the missing status source.`,
      });
    }
  }

  // 3. Realm counter-play links (G105A)
  if (input.hasCleanseFlask) {
    const realmThreat =
      input.realm === 'hollow'
        ? 'Hexveil (flask-charge drain)'
        : input.realm === 'frost'
          ? 'Brittlechill (incoming damage amp)'
          : 'Cinderbound (scorch DoT)';
    activeLinks.push({
      id: 'realm_cleanse',
      label: `Cleanse Flask → ${input.realm} Ward`,
      kind: 'counter',
      weight: 14,
      reason: `Purges ${realmThreat} and opens 2.5s debuff immunity.`,
    });
    rawScore += 14;
  } else {
    recommendations.push({
      priority: input.realm === 'hollow' || input.realm === 'frost' ? 'high' : 'medium',
      code: 'missing_cleanse',
      message: `No cleanse flask equipped for ${input.realm} realm; Hexveil/Brittlechill stacks can snowball quickly.`,
    });
  }

  // 4. Heat-pact specific counter synergies (G107)
  if (pacts.has('iron_poise')) {
    if (equipped.includes('frostbite_breaker') && activeReactions.includes('thermal_shatter')) {
      activeLinks.push({
        id: 'pact_iron_breaker',
        label: 'Frostbite Breaker ↔ Iron Guard',
        kind: 'boss_break',
        weight: 12,
        reason: '+40% poise damage cuts through +25% Iron Guard to trigger +20% flask refills.',
      });
      rawScore += 12;
    } else if (unlocked.has('frostbite_breaker') && !equipped.includes('frostbite_breaker')) {
      recommendations.push({
        priority: 'high',
        code: 'equip_frostbite_breaker',
        message: 'Iron Guard (+25% boss poise) is active; socketing Frostbite Breaker improves break cadence.',
      });
    } else if (!activeReactions.includes('thermal_shatter')) {
      recommendations.push({
        priority: 'medium',
        code: 'aim_shatter_for_poise',
        message: 'Iron Guard is active; adding Burn + Chill unlocks 3.0x Thermal Shatter poise damage.',
      });
    }
  }

  if (pacts.has('scarcity_flasks')) {
    if (equipped.includes('sanguine_distill') && activeReactions.includes('crimson_boil')) {
      activeLinks.push({
        id: 'pact_dry_vial_distill',
        label: 'Sanguine Distill ↔ Dry Vial',
        kind: 'counter',
        weight: 12,
        reason: '+12% Crimson Boil flask refills offset the -25% Dry Vial kill-charge penalty.',
      });
      rawScore += 12;
    } else if (unlocked.has('sanguine_distill') && !equipped.includes('sanguine_distill')) {
      recommendations.push({
        priority: 'medium',
        code: 'equip_sanguine_distill',
        message: 'Dry Vial (-25% flask charge) is active; Sanguine Distill helps keep cleanse flasks topped up.',
      });
    }
  }

  if (pacts.has('double_affix') && !input.hasCleanseFlask) {
    recommendations.push({
      priority: 'high',
      code: 'double_affix_cleanse',
      message: 'Dual Sigil rolls 2 affixes per enemy; equipping a cleanse flask mitigates stacked debuffs.',
    });
  }

  // 5. General missing combo guidance
  if (activeReactions.length === 0) {
    recommendations.push({
      priority: 'high',
      code: 'no_reaction',
      message: 'Combine at least two status effects (burn, bleed, chill) to unlock G104 elemental reactions.',
    });
  } else if (equipped.length < 2 && unlocked.size > equipped.length) {
    recommendations.push({
      priority: 'low',
      code: 'open_catalyst_slot',
      message: 'An unlocked Reaction Catalyst socket is empty; equip one matching your active reaction.',
    });
  }

  return {
    synergyScore: Math.min(100, Math.max(0, rawScore)),
    activeReactions,
    activeLinks,
    recommendations,
  };
}
