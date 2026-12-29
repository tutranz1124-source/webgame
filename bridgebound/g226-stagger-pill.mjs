// bridgebound/g226-stagger-pill.mjs
// G226: Stagger Vulnerability Countdown Pill Formatter.
// Pairs G105B boss stagger windows with tabular numerals, shape/symbol cues,
// and G111 Okabe-Ito tokens so players can time burst reactions cleanly.

import { resolveCombatPalette } from './g111-accessibility-tokens.mjs';

/**
 * Build a compact HUD readout for active or charging boss stagger windows.
 */
export function buildStaggerWindowPill({
  staggered = false,
  remainingMs = 0,
  totalWindowMs = 3600,
  poiseRatio = 0,
  vulnMult = 1.35,
  paletteMode = 'standard',
} = {}) {
  const pal = resolveCombatPalette(paletteMode);
  const rem = Math.max(0, Number(remainingMs) || 0);
  const total = Math.max(100, Number(totalWindowMs) || 3600);
  const ratio = staggered
    ? Math.min(1, Math.max(0, rem / total))
    : Math.min(1, Math.max(0, Number(poiseRatio) || 0));

  if (staggered) {
    const sec = (rem / 1000).toFixed(1);
    return {
      state: 'exposed',
      symbol: '◈',
      hex: pal.ward,
      ratio: Number(ratio.toFixed(3)),
      label: `EXPOSED ${sec}s · x${Number(vulnMult || 1.35).toFixed(2)}`,
      ariaText: `Boss exposed for ${sec} seconds at ${Number(vulnMult || 1.35).toFixed(2)}x damage`,
    };
  }

  const pct = Math.round(ratio * 100);
  return {
    state: 'charging',
    symbol: '▲',
    hex: pal.bossPoise,
    ratio: Number(ratio.toFixed(3)),
    label: `POISE ${pct}%`,
    ariaText: `Boss poise at ${pct} percent`,
  };
}
