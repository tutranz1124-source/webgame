// bridgebound/g220-affix-badges.mjs
// G220: Compound Affix Threat Badge Strip & Counter-Play Signifier Builder.
// Pairs G184 dual-affix combos with G111 Okabe-Ito color/shape tokens so elites
// and bosses communicate exact counter-triggers without relying on color alone.

import { resolveCombatPalette, formatTelegraphSignifier } from './g111-accessibility-tokens.mjs';

function cleanTag(value, maxLen = 28) {
  return String(value ?? '').replace(/[\r\n\t<>]+/g, ' ').trim().slice(0, maxLen);
}

const TRIGGER_GLYPHS = Object.freeze({
  cleanse_flask: '✚',
  stagger_break: '◈',
  perfect_dodge: '△',
  hold_charged_flask: '⛨',
  pattern_interrupt: '✦',
});

/**
 * Build compact HUD badges for active affixes and an optional G184 compound combo.
 */
export function buildAffixThreatBadges({
  affixes = [],
  combo = null,
  suppressedMs = 0,
  paletteMode = 'standard',
} = {}) {
  const pal = resolveCombatPalette(paletteMode);
  const sig = formatTelegraphSignifier('pulse', paletteMode);
  const list = Array.isArray(affixes) ? affixes.slice(0, 4) : [];

  const affixChips = list.map((a) => ({
    kind: 'affix',
    symbol: sig.symbol,
    label: cleanTag(a, 18),
    hex: pal.caravan,
    ariaText: `Affix ${cleanTag(a, 18)}`,
  }));

  let comboChip = null;
  if (combo && typeof combo === 'object') {
    const isSuppressed = Number(suppressedMs) > 0;
    const glyph = TRIGGER_GLYPHS[combo.counterTrigger] || '◆';
    const name = cleanTag(combo.name || combo.id || 'Combo', 20);
    comboChip = {
      kind: 'combo',
      symbol: isSuppressed ? '✓' : glyph,
      label: isSuppressed ? `${name} (SUPPRESSED)` : `${name} · ${cleanTag(combo.counterTrigger, 18)}`,
      hex: isSuppressed ? pal.ward : pal.danger,
      suppressed: isSuppressed,
      ariaText: isSuppressed
        ? `${name} suppressed`
        : `${name}, counter with ${cleanTag(combo.counterTrigger, 20)}`,
    };
  }

  return {
    affixChips,
    comboChip,
    hasActiveCombo: Boolean(comboChip && !comboChip.suppressed),
  };
}
