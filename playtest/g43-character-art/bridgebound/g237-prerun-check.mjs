// bridgebound/g237-prerun-check.mjs
// G237: Pre-Run Readiness Checklist & Single-CTA Guidance Formatter.
// Inspired by pre-launch UX checklists (clear primary CTA, minimum 44x44 tap hints,
// concise readiness checks before starting a run or Boss Rush leg).

import { resolveCombatPalette } from './g111-accessibility-tokens.mjs';

/**
 * Evaluate pre-run readiness from equipped catalysts, cleanse flask availability,
 * active Heat pacts, and preset state.
 */
export function buildPreRunReadiness({
  equippedCatalysts = [],
  hasCleanseFlask = false,
  heatMask = 0,
  realm = 'citadel',
  paletteMode = 'standard',
} = {}) {
  const pal = resolveCombatPalette(paletteMode);
  const catCount = Array.isArray(equippedCatalysts) ? equippedCatalysts.length : 0;
  const heat = Math.max(0, Math.min(31, Math.floor(Number(heatMask) || 0)));

  const checks = [
    {
      id: 'catalysts',
      ok: catCount > 0,
      symbol: catCount > 0 ? '✓' : '●',
      hex: catCount > 0 ? pal.ward : pal.caravan,
      label: `Catalysts ${catCount}/2`,
    },
    {
      id: 'cleanse',
      ok: Boolean(hasCleanseFlask),
      symbol: hasCleanseFlask ? '✓' : '▲',
      hex: hasCleanseFlask ? pal.ward : pal.danger,
      label: hasCleanseFlask ? 'Cleanse Ready' : 'No Cleanse Flask',
    },
    {
      id: 'heat',
      ok: true,
      symbol: '◈',
      hex: heat >= 6 ? pal.burn : pal.chill,
      label: `Heat ${heat} · ${String(realm).toUpperCase()}`,
    },
  ];

  const blockers = checks.filter((c) => !c.ok).map((c) => c.id);
  const ready = blockers.length === 0 || (heat < 4 && catCount > 0);
  const primaryCta = ready ? 'Enter Bridge' : 'Equip Catalyst First';

  return {
    ready,
    primaryCta,
    minTapTargetPx: 44,
    blockers,
    checks,
    ariaText: `${primaryCta}. ${checks.map((c) => c.label).join(', ')}.`,
  };
}
