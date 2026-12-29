// bridgebound/g229-reward-forecast.mjs
// G229: Encounter Reward Forecast Strip Builder.
// Combines G187 dry-run drop-curve projections with G180 zone mutator Seal bonuses
// and G111 Okabe-Ito tokens so players see expected rewards before entering a block.

import { projectDropCurve } from './g16-pins/a/src/core/bridgebound-drop-curve.ts';
import { resolveCombatPalette } from './g111-accessibility-tokens.mjs';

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
  const proj = projectDropCurve({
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
