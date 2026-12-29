// bridgebound/g16-pins/a/src/core/bridgebound-loadout-check.ts
// G206: Pure Deterministic Loadout Invariant & Cap Validator.
// Checks active catalysts, draft cards, legacy perks, and optional seal counts
// before save emission or preset application — zero mutation, zero external deps.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

import { MAX_EQUIPPED_CATALYSTS } from './bridgebound-catalysts.ts';
import { MAX_DRAFT_TAKEN } from './bridgebound-draft-deck.ts';
import { computeLegacyPerkModifiers, type LegacyPerkCheckpointState } from './bridgebound-legacy-perks.ts';

export interface LoadoutValidationInput {
  equippedCatalysts: readonly string[];
  unlockedCatalysts?: readonly string[];
  draftTakenIds: readonly string[];
  heatMask: number;
  legacyPerks?: LegacyPerkCheckpointState | null;
  seals?: { earned: number; spent: number; upgrades: readonly string[] } | null;
}

export interface LoadoutValidationReport {
  readonly ok: boolean;
  readonly violations: readonly string[];
  readonly warnings: readonly string[];
  readonly effectiveLegacy: {
    readonly reactionDamageMult: number;
    readonly poiseBreakMult: number;
    readonly flaskRefundBonusRatio: number;
    readonly offlineEfficiencyBonus: number;
  };
}

export function validateLoadoutInvariants(input: LoadoutValidationInput): LoadoutValidationReport {
  const violations: string[] = [];
  const warnings: string[] = [];

  const equipped = Array.isArray(input.equippedCatalysts) ? input.equippedCatalysts : [];
  if (equipped.length > MAX_EQUIPPED_CATALYSTS) {
    violations.push(`equipped_catalysts_exceed_cap:${equipped.length}/${MAX_EQUIPPED_CATALYSTS}`);
  }
  const uniqueEquipped = new Set(equipped);
  if (uniqueEquipped.size !== equipped.length) {
    violations.push('duplicate_equipped_catalysts');
  }
  if (Array.isArray(input.unlockedCatalysts)) {
    const unlockedSet = new Set(input.unlockedCatalysts);
    for (const cid of uniqueEquipped) {
      if (!unlockedSet.has(cid)) violations.push(`equipped_catalyst_locked:${cid}`);
    }
  }

  const draftIds = Array.isArray(input.draftTakenIds) ? input.draftTakenIds : [];
  if (draftIds.length > MAX_DRAFT_TAKEN) {
    violations.push(`draft_taken_exceed_cap:${draftIds.length}/${MAX_DRAFT_TAKEN}`);
  }
  if (new Set(draftIds).size !== draftIds.length) {
    warnings.push('duplicate_draft_card_entries');
  }

  const heatMask = Number.isFinite(input.heatMask) ? Math.floor(input.heatMask) : 0;
  if (heatMask < 0 || heatMask > 31) {
    violations.push(`heat_mask_out_of_range:${heatMask}`);
  }

  if (input.seals) {
    const { earned, spent, upgrades } = input.seals;
    if (!Number.isInteger(earned) || earned < 0) violations.push('seals_earned_invalid');
    if (!Number.isInteger(spent) || spent < 0 || spent > earned) violations.push('seals_spent_invalid');
    if (!Array.isArray(upgrades) || upgrades.length !== spent) {
      violations.push(`seals_upgrades_mismatch:${Array.isArray(upgrades) ? upgrades.length : -1}/${spent}`);
    }
  }

  let effectiveLegacy = {
    reactionDamageMult: 1,
    poiseBreakMult: 1,
    flaskRefundBonusRatio: 0,
    offlineEfficiencyBonus: 0,
  };

  if (input.legacyPerks) {
    const lp = input.legacyPerks;
    if (lp.legacyPointsSpent > lp.legacyPointsEarned) {
      violations.push(`legacy_spent_exceeds_earned:${lp.legacyPointsSpent}/${lp.legacyPointsEarned}`);
    }
    const mods = computeLegacyPerkModifiers(lp);
    effectiveLegacy = {
      reactionDamageMult: mods.reactionDamageMult,
      poiseBreakMult: mods.poiseBreakMult,
      flaskRefundBonusRatio: mods.flaskRefundBonusRatio,
      offlineEfficiencyBonus: mods.offlineEfficiencyBonus,
    };
  }

  return {
    ok: violations.length === 0,
    violations,
    warnings,
    effectiveLegacy,
  };
}
