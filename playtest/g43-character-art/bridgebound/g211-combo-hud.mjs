// bridgebound/g211-combo-hud.mjs
// G211: High-Legibility Combo, Fever & Cadence HUD Formatter.
// Uses tabular numerals, shape/symbol redundancy, and WCAG-safe contrast tokens
// (no color-only fever state; reduced-motion friendly).

import { resolveCombatPalette } from './g111-accessibility-tokens.mjs';

function cleanLabel(v, maxLen = 24) {
  return String(v ?? '').replace(/[\r\n\t<>]+/g, ' ').trim().slice(0, maxLen);
}

/**
 * Build a compact HUD state model for active combo chains, Fever Rampage, and beat cadence.
 */
export function buildComboHudModel({
  chainCount = 0,
  chainGoal = 4,
  surgeRank = 0,
  feverActive = false,
  feverRemainingMs = 0,
  bpm = 116,
  beatPulse = 0,
  paletteMode = 'standard',
  reducedMotion = false,
} = {}) {
  const pal = resolveCombatPalette(paletteMode);
  const safeCount = Math.max(0, Math.floor(Number(chainCount) || 0));
  const safeGoal = Math.max(1, Math.floor(Number(chainGoal) || 4));
  const safeSurge = Math.max(0, Math.min(3, Math.floor(Number(surgeRank) || 0)));
  const remSec = Math.max(0, Number(feverRemainingMs) || 0) / 1000;

  const mode = feverActive ? 'fever' : safeSurge >= 2 ? 'surge' : safeCount > 0 ? 'chaining' : 'idle';
  const symbol = feverActive ? '✦' : safeSurge >= 2 ? '▲' : safeCount > 0 ? '◆' : '●';
  const accentHex = feverActive ? pal.burn : safeSurge >= 2 ? pal.bossPoise : pal.chill;

  const headline = feverActive
    ? `${symbol} FEVER ${remSec.toFixed(1)}s`
    : safeSurge >= 2
      ? `${symbol} SURGE x${safeSurge}`
      : `${symbol} CHAIN ${safeCount}/${safeGoal}`;

  const pulseStrength = reducedMotion ? 0 : Math.min(1, Math.max(0, Number(beatPulse) || 0));

  return {
    mode,
    symbol,
    accentHex,
    headline: cleanLabel(headline, 28),
    bpmText: `${Math.round(Number(bpm) || 116)} BPM`,
    tabular: true,
    pulseScale: Number((1 + pulseStrength * 0.08).toFixed(3)),
    ariaLabel: `${headline}, ${Math.round(Number(bpm) || 116)} beats per minute`,
  };
}
