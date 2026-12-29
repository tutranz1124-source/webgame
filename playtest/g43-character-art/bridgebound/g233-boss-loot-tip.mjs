// bridgebound/g233-boss-loot-tip.mjs
// G233: Boss Encounter Loot & Vulnerability Preview Tooltip Builder.
// Combines G223 elemental resistance pills with G229 drop-curve forecasts so players
// can evaluate matchup risk and expected rewards before starting a 7-Boss Rush leg.

import { buildBossResistanceStrip } from './g223-resistance-strip.mjs';
import { buildEncounterRewardForecast } from './g229-reward-forecast.mjs';

/**
 * Build a structured tooltip model for a boss encounter card.
 */
export function buildBossLootTooltip({
  style = 'bulwark',
  stage = 1,
  rushTier = 0,
  heat = 0,
  zoneMutator = null,
  pityState = null,
  paletteMode = 'standard',
} = {}) {
  const resistance = buildBossResistanceStrip(style, { paletteMode });
  const forecast = buildEncounterRewardForecast({
    stage,
    rushTier,
    heat,
    isBoss: true,
    zoneMutator,
    pityState,
    paletteMode,
  });

  const summaryLine =
    `${resistance.pills.map((p) => p.label).join(' · ')} · ` +
    `${forecast.badges.map((b) => `${b.symbol} ${b.label}`).join(' · ')}`;

  return {
    style: resistance.style,
    resistancePills: resistance.pills,
    tacticalHint: resistance.hint,
    forecastBadges: forecast.badges,
    dominantRarity: forecast.dominantRarity,
    starvationWarning: forecast.starvationWarning,
    summaryLine,
    ariaText: `${resistance.style} boss. ${resistance.hint} ${forecast.ariaText}`,
  };
}
