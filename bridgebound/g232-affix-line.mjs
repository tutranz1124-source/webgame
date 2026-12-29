// bridgebound/g232-affix-line.mjs
// G232: Single-Line Elite & Boss Affix Threat Summary Formatter.
// Compresses active affixes, G184 compound combo suppression state, and G172/G105B
// counter-play into a compact, non-color-only readout for narrow/mobile HUDs.

import { buildAffixThreatBadges } from './g220-affix-badges.mjs';

/**
 * Format a compact HUD line for elites/bosses with ARIA summary text.
 */
export function buildAffixSummaryLine({
  affixes = [],
  combo = null,
  suppressedMs = 0,
  paletteMode = 'standard',
} = {}) {
  const strip = buildAffixThreatBadges({ affixes, combo, suppressedMs, paletteMode });
  const affixLabels = strip.affixChips.map((c) => `${c.symbol} ${c.label}`);
  const parts = [];

  if (affixLabels.length > 0) {
    parts.push(affixLabels.join(' · '));
  }
  if (strip.comboChip) {
    parts.push(`${strip.comboChip.symbol} ${strip.comboChip.label}`);
  }

  const text = parts.length > 0 ? parts.join('  |  ') : 'No active affixes';
  const ariaText = strip.comboChip
    ? `${text}. ${strip.comboChip.ariaText}`
    : text;

  return {
    text,
    ariaText,
    hasActiveCombo: strip.hasActiveCombo,
    affixCount: strip.affixChips.length,
    comboChip: strip.comboChip,
  };
}
