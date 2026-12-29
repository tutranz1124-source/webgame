// bridgebound/g229-reward-forecast.mjs
// G229: Encounter Reward Forecast Strip Builder.
// Combines G187 dry-run drop-curve projections with G180 zone mutator Seal bonuses
// and G111 Okabe-Ito tokens so players see expected rewards before entering a block.

import { resolveCombatPalette } from './g111-accessibility-tokens.mjs';

const DROP_TIERS = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

function projectDropCurvePure({
  stage = 1,
  rushTier = 0,
  heat = 0,
  isBoss = false,
  zoneSealBonusRatio = 0,
  titanTrialFloor = false,
  pityState = null,
} = {}) {
  const safeStage = Math.max(1, Math.floor(Number.isFinite(stage) ? stage : 1));
  const tier = Math.max(0, Math.floor(Number.isFinite(rushTier) ? rushTier : 0));
  const safeHeat = Math.max(0, Math.floor(Number.isFinite(heat) ? heat : 0));
  const sealBonus = Math.min(0.5, Math.max(0, Number(zoneSealBonusRatio) || 0));

  const stageBoost = Math.min(0.6, safeStage * 0.004);
  const tierBoost = Math.min(0.35, tier * 0.03);
  const pityBonus = pityState && Number.isFinite(Number(pityState.chance))
    ? Math.max(0, Math.min(1, Number(pityState.chance))) * 0.25
    : 0;

  let common = Math.max(0.02, 0.42 - stageBoost * 0.55 - (isBoss ? 0.25 : 0));
  let uncommon = Math.max(0.04, 0.26 - stageBoost * 0.2 - (isBoss ? 0.1 : 0));
  let rare = 0.18 + stageBoost * 0.15;
  let epic = 0.09 + stageBoost * 0.3 + tierBoost * 0.4 + (isBoss ? 0.14 : 0);
  let legendary = 0.04 + stageBoost * 0.22 + tierBoost * 0.4 + pityBonus * 0.6 + (isBoss ? 0.14 : 0);
  let mythic = 0.01 + stageBoost * 0.08 + tierBoost * 0.2 + pityBonus * 0.4 + (isBoss ? 0.07 : 0);

  if (titanTrialFloor) {
    epic += common + uncommon + rare;
    common = 0;
    uncommon = 0;
    rare = 0;
  }

  const sum = common + uncommon + rare + epic + legendary + mythic || 1;
  const rarityWeights = {
    common: Number((common / sum).toFixed(4)),
    uncommon: Number((uncommon / sum).toFixed(4)),
    rare: Number((rare / sum).toFixed(4)),
    epic: Number((epic / sum).toFixed(4)),
    legendary: Number((legendary / sum).toFixed(4)),
    mythic: Number((mythic / sum).toFixed(4)),
  };

  let dominantRarity = 'common';
  let bestW = -1;
  for (const t of DROP_TIERS) {
    if (rarityWeights[t] > bestW) {
      bestW = rarityWeights[t];
      dominantRarity = t;
    }
  }

  const baseMats = isBoss ? 8.5 : 1.35;
  const expectedMaterialsPerKill = Number(
    (baseMats * (1 + tier * 0.12) * (1 + safeHeat * 0.05) * (1 + sealBonus * 0.5)).toFixed(2)
  );
  const expectedSealsPerHour = Number((12 * (1 + safeHeat * 0.1) * (1 + sealBonus)).toFixed(2));
  const highTierShare = rarityWeights.epic + rarityWeights.legendary + rarityWeights.mythic;
  const starvationWarning = safeStage >= 40 && highTierShare < 0.22;

  return {
    rarityWeights,
    expectedMaterialsPerKill,
    expectedSealsPerHour,
    starvationWarning,
    dominantRarity,
  };
}

/**
 * Build a concise, non-color-only forecast strip for an upcoming bridge encounter.
 */
export function buildEncounterRewardForecast({
  stage = 1,
  rushTier = 0,
  heat = 0,
  isBoss = false,
  zoneMutator = null,
  pityState = null,
  paletteMode = 'standard',
} = {}) {
  const pal = resolveCombatPalette(paletteMode);
  const sealBonus = Number(zoneMutator?.sealBonusRatio) || 0;
  const proj = projectDropCurvePure({
    stage,
    rushTier,
    heat,
    isBoss,
    zoneSealBonusRatio: sealBonus,
    pityState: pityState || undefined,
  });

  const highTierPct = Math.round(
    ((proj.rarityWeights.epic || 0) +
      (proj.rarityWeights.legendary || 0) +
      (proj.rarityWeights.mythic || 0)) *
      100
  );

  const badges = [
    {
      symbol: '◈',
      label: `~${proj.expectedSealsPerHour.toFixed(1)} Seals/h`,
      hex: pal.bossPoise,
    },
    {
      symbol: '◆',
      label: `~${proj.expectedMaterialsPerKill.toFixed(1)} Mats`,
      hex: pal.caravan,
    },
    {
      symbol: proj.starvationWarning ? '▼' : '▲',
      label: `Epic+ ${highTierPct}%`,
      hex: proj.starvationWarning ? pal.danger : pal.ward,
    },
  ];

  return {
    stage: Math.max(1, Math.floor(Number(stage) || 1)),
    isBoss: Boolean(isBoss),
    dominantRarity: proj.dominantRarity,
    starvationWarning: proj.starvationWarning,
    badges,
    ariaText: `Forecast: about ${proj.expectedSealsPerHour.toFixed(1)} seals per hour, ${highTierPct}% epic or higher${proj.starvationWarning ? ', low high-tier odds warning' : ''}.`,
  };
}
