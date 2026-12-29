// bridgebound/g204-synergy-summary.mjs
// G204: Post-Run Synergy Highlight Card & Shareable Plain-Text Formatter.
// Summarizes active G199 relic synergies, G202 legacy perks, G105B stagger breaks,
// and G111 Okabe-Ito badge tokens without mutating simulation state.

import { resolveCombatPalette } from './g111-accessibility-tokens.mjs';

function cleanText(value, maxLen = 64) {
  return String(value ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

/**
 * Build a concise post-run synergy highlight summary (plain text + structured badge list).
 */
export function buildSynergyHighlightCard({
  realm = 'citadel',
  rushTier = 0,
  heat = 0,
  staggerBreaks = 0,
  activeSynergies = [],
  legacyMods = null,
  buildCode = '',
  paletteMode = 'standard',
} = {}) {
  const pal = resolveCombatPalette(paletteMode);
  const safeRealm = ['citadel', 'frost', 'hollow'].includes(realm) ? realm : 'citadel';
  const synNames = Array.isArray(activeSynergies)
    ? activeSynergies.map((s) => cleanText(s?.name || s?.id || s, 28)).filter(Boolean)
    : [];

  const badges = [
    { label: `Realm: ${safeRealm.toUpperCase()}`, hex: pal.caravan, shape: '◆' },
    { label: `Rush T${Math.max(0, Math.floor(Number(rushTier) || 0))}`, hex: pal.chill, shape: '▲' },
    { label: `Heat ${Math.max(0, Math.floor(Number(heat) || 0))}`, hex: pal.danger, shape: '■' },
    { label: `Breaks ${Math.max(0, Math.floor(Number(staggerBreaks) || 0))}`, hex: pal.ward, shape: '◎' },
  ];

  const legacyLine = legacyMods
    ? `Legacy x${Number(legacyMods.reactionDamageMult || 1).toFixed(2)} rxn · x${Number(legacyMods.poiseBreakMult || 1).toFixed(2)} poise · +${Math.round((Number(legacyMods.flaskRefundBonusRatio) || 0) * 100)}% flask`
    : 'Legacy baseline';

  const lines = [
    `Bridgebound Synergy Recap (${safeRealm.toUpperCase()})`,
    `Badges: ${badges.map((b) => `${b.shape} ${b.label}`).join(' | ')}`,
    `Synergies: ${synNames.length > 0 ? synNames.join(', ') : 'None active'}`,
    legacyLine,
  ];
  if (buildCode) {
    lines.push(`Code: ${cleanText(buildCode, 48)}`);
  }

  return {
    realm: safeRealm,
    badges,
    synergyNames: synNames,
    legacyLine,
    text: lines.join('\n'),
  };
}
