// bridgebound/g208-preset-badges.mjs
// G208: Loadout Preset Diff Badge Formatter & Okabe-Ito Preview Strip.
// Turns G140 `resolveLoadoutPresetApply()` results into compact unlocked/locked
// readiness chips before applying presets to the active run.

import { resolveCombatPalette } from './g111-accessibility-tokens.mjs';

function cleanTag(value, maxLen = 28) {
  return String(value ?? '').replace(/[\r\n\t<>]+/g, ' ').trim().slice(0, maxLen);
}

/**
 * Build non-color-only status badges for a G140 preset apply preview.
 */
export function buildPresetDiffBadges(applyResult, { paletteMode = 'standard' } = {}) {
  const pal = resolveCombatPalette(paletteMode);
  if (!applyResult || !applyResult.ok) {
    return {
      ok: false,
      canApply: false,
      lockedCount: 0,
      changeCount: 0,
      badges: [{ symbol: '!', label: 'Preset unavailable', hex: pal.danger, kind: 'error' }],
    };
  }

  const skipped = Array.isArray(applyResult.skippedLockedCatalysts)
    ? applyResult.skippedLockedCatalysts
    : [];
  const changes = Array.isArray(applyResult.changes) ? applyResult.changes : [];
  const badges = [];

  for (let i = 0; i < skipped.length; i += 1) {
    badges.push({
      symbol: '⊘',
      label: `Locked: ${cleanTag(skipped[i], 20)}`,
      hex: pal.danger,
      kind: 'locked',
    });
  }

  for (let i = 0; i < Math.min(4, changes.length); i += 1) {
    const c = changes[i];
    badges.push({
      symbol: '⇄',
      label: `${cleanTag(c.field, 16)}: ${cleanTag(c.to, 16)}`,
      hex: pal.caravan,
      kind: 'change',
    });
  }

  if (badges.length === 0) {
    badges.push({
      symbol: '✓',
      label: 'Matches active loadout',
      hex: pal.ward,
      kind: 'ready',
    });
  }

  return {
    ok: true,
    canApply: true,
    lockedCount: skipped.length,
    changeCount: changes.length,
    badges,
  };
}
