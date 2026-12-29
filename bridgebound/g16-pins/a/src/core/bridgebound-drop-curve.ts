// bridgebound/g16-pins/a/src/core/bridgebound-drop-curve.ts
// G187: Pure Dry-Run Drop-Curve, PRD Rarity Estimator & Reward-Starvation Auditor.
// Helps balance endless stage/rushTier/heat/zoneMutator economy projections without
// modifying protected `bridgebound-loot.ts`.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

import { peekPityChance, type PityCheckpointState } from './bridgebound-pity.ts';

export type DropRarityTier = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';

export interface DropCurveInput {
  stage: number;
  rushTier: number;
  heat: number;
  isBoss: boolean;
  zoneSealBonusRatio?: number;
  titanTrialFloor?: boolean;
  pityState?: PityCheckpointState;
}

export interface DropCurveProjection {
  rarityWeights: Record<DropRarityTier, number>;
  expectedMaterialsPerKill: number;
  expectedSealsPerHour: number;
  starvationWarning: boolean;
  dominantRarity: DropRarityTier;
}

const TIERS: readonly DropRarityTier[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'] as const;

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

/**
 * Compute deterministic dry-run rarity weights & expected Seal/material yield.
 * Does not mutate `pityState` or any loot inventory.
 */
export function projectDropCurve(input: DropCurveInput): DropCurveProjection {
  const stage = Math.max(1, Math.floor(Number.isFinite(input.stage) ? input.stage : 1));
  const tier = Math.max(0, Math.floor(Number.isFinite(input.rushTier) ? input.rushTier : 0));
  const heat = Math.max(0, Math.floor(Number.isFinite(input.heat) ? input.heat : 0));
  const sealBonus = Math.min(0.5, Math.max(0, Number(input.zoneSealBonusRatio) || 0));

  const stageBoost = Math.min(0.6, stage * 0.004);
  const tierBoost = Math.min(0.35, tier * 0.03);
  const pityBonus = input.pityState
    ? peekPityChance(input.pityState, 'elite_relic').chance * 0.25
    : 0;

  let common = Math.max(0.02, 0.42 - stageBoost * 0.55 - (input.isBoss ? 0.25 : 0));
  let uncommon = Math.max(0.04, 0.26 - stageBoost * 0.2 - (input.isBoss ? 0.1 : 0));
  let rare = 0.18 + stageBoost * 0.15;
  let epic = 0.09 + stageBoost * 0.3 + tierBoost * 0.4 + (input.isBoss ? 0.14 : 0);
  let legendary = 0.04 + stageBoost * 0.22 + tierBoost * 0.4 + pityBonus * 0.6 + (input.isBoss ? 0.14 : 0);
  let mythic = 0.01 + stageBoost * 0.08 + tierBoost * 0.2 + pityBonus * 0.4 + (input.isBoss ? 0.07 : 0);

  if (input.titanTrialFloor) {
    // Enforce Epic+ floor for dry-run projections matching Titan Trial mutator.
    epic += common + uncommon + rare;
    common = 0;
    uncommon = 0;
    rare = 0;
  }

  const sum = common + uncommon + rare + epic + legendary + mythic || 1;
  const weights: Record<DropRarityTier, number> = {
    common: Number((common / sum).toFixed(4)),
    uncommon: Number((uncommon / sum).toFixed(4)),
    rare: Number((rare / sum).toFixed(4)),
    epic: Number((epic / sum).toFixed(4)),
    legendary: Number((legendary / sum).toFixed(4)),
    mythic: Number((mythic / sum).toFixed(4)),
  };

  let dominantRarity: DropRarityTier = 'common';
  let bestW = -1;
  for (const t of TIERS) {
    if (weights[t] > bestW) {
      bestW = weights[t];
      dominantRarity = t;
    }
  }

  const baseMats = input.isBoss ? 8.5 : 1.35;
  const expectedMaterialsPerKill = Number(
    (baseMats * (1 + tier * 0.12) * (1 + heat * 0.05) * (1 + sealBonus * 0.5)).toFixed(2)
  );

  // Conservative active boss-block cadence (~12 blocks/hr baseline) scaled by Heat & zone bonus.
  const heatMult = 1 + heat * 0.1;
  const expectedSealsPerHour = Number((12 * heatMult * (1 + sealBonus)).toFixed(2));

  const highTierShare = weights.epic + weights.legendary + weights.mythic;
  const starvationWarning = stage >= 40 && highTierShare < 0.22;

  return {
    rarityWeights: weights,
    expectedMaterialsPerKill,
    expectedSealsPerHour,
    starvationWarning: clamp01(highTierShare) < 0.22 && starvationWarning,
    dominantRarity,
  };
}
