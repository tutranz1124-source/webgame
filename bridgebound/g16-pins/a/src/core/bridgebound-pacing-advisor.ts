// bridgebound/g16-pins/a/src/core/bridgebound-pacing-advisor.ts
// G197: Pure Read-Only Boss Encounter Pacing & Survival Advisor.
// Combines G123 EHP metrics, G145 TTK/TTD projections, and G184 compound affix combos
// into a single concise tactical note with zero mutations or checkpoint overhead.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

import { computeHeroEhp, type HeroDefenseStats } from './bridgebound-ehp.ts';
import { estimateEncounterPacing, type TtkTtdEstimate } from './bridgebound-scaling.ts';
import { resolveAffixCombo, type AffixComboDef } from './bridgebound-affix-synergy.ts';

export type PacingRiskLevel = 'comfortable' | 'tense' | 'critical';

export interface PacingAdvice {
  readonly risk: PacingRiskLevel;
  readonly headline: string;
  readonly actionHint: string;
  readonly activeCombo: AffixComboDef | null;
  readonly ehp: number;
  readonly ttkSeconds: number;
  readonly ttdSeconds: number;
}

/**
 * Derive a deterministic 1-line survival assessment for the current stage/boss encounter.
 */
export function adviseEncounterPacing(params: {
  defense: HeroDefenseStats;
  stage: number;
  isBoss: boolean;
  rushTier: number;
  heat: number;
  expectedHeroDps: number;
  affixes?: readonly string[];
  hasCleanseFlask?: boolean;
}): PacingAdvice {
  const ehpReadout = computeHeroEhp(params.defense);
  const pacing: TtkTtdEstimate = estimateEncounterPacing({
    stage: params.stage,
    isBoss: params.isBoss,
    rushTier: params.rushTier,
    heat: params.heat,
    expectedHeroDps: params.expectedHeroDps,
    heroEhp: ehpReadout.ehp,
  });
  const activeCombo = resolveAffixCombo(params.affixes ?? []);

  let risk: PacingRiskLevel = 'comfortable';
  if (pacing.status === 'one_shot_risk' || (activeCombo && !params.hasCleanseFlask)) {
    risk = 'critical';
  } else if (pacing.status === 'too_spongy' || activeCombo !== null) {
    risk = 'tense';
  }

  const headline =
    risk === 'critical'
      ? `CRITICAL · TTD ${pacing.ttdSeconds}s vs TTK ${pacing.ttkSeconds}s`
      : risk === 'tense'
        ? `TENSE · EHP ${ehpReadout.ehp} · TTK ${pacing.ttkSeconds}s`
        : `BALANCED · EHP ${ehpReadout.ehp} · TTD ${pacing.ttdSeconds}s`;

  let actionHint = 'Maintain reaction poise breaks and 140ms dodge windows.';
  if (activeCombo && !params.hasCleanseFlask) {
    actionHint = `${activeCombo.name} active — equip Cleanse (${activeCombo.counterTrigger}).`;
  } else if (pacing.status === 'one_shot_risk') {
    actionHint = `Prioritize ${ehpReadout.recommendedStat === 'armor' ? 'Armor' : 'Vitality/EHP'} or brace before boss strikes.`;
  } else if (pacing.status === 'too_spongy') {
    actionHint = 'Socket a Reaction Catalyst or lower Heat pacts to speed clears.';
  } else if (activeCombo) {
    actionHint = `${activeCombo.name}: ${activeCombo.counterRewardNote}`;
  }

  return {
    risk,
    headline,
    actionHint,
    activeCombo,
    ehp: ehpReadout.ehp,
    ttkSeconds: pacing.ttkSeconds,
    ttdSeconds: pacing.ttdSeconds,
  };
}
