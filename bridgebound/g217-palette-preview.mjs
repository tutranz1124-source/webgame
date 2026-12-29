// bridgebound/g217-palette-preview.mjs
// G217: Accessible Palette Swatch & WCAG Contrast Preview Builder for #setup.
// Evaluates `PALETTE_MODES` (`standard`, `cud_okabe_ito`, `high_contrast`) using
// G161 contrast checks and surfaces non-color preview metadata so players can
// pick accessible combat visuals with confidence.

import { PALETTE_MODES } from './g111-accessibility-tokens.mjs';
import { computeContrastRatio } from './g161-contrast-audit.mjs';

const MODE_LABELS = Object.freeze({
  standard: 'Standard Realm',
  cud_okabe_ito: 'Okabe-Ito CVD',
  high_contrast: 'High Contrast',
});

/**
 * Build swatch cards with verified contrast ratios against `#131e29` HUD surfaces.
 */
export function buildPalettePreviewCards({ backgroundHex = '#131e29', minUiRatio = 3.0 } = {}) {
  const cards = [];
  for (const mode of Object.keys(PALETTE_MODES)) {
    const tokens = PALETTE_MODES[mode];
    const entries = Object.entries(tokens).map(([key, hex]) => {
      const ratio = computeContrastRatio(hex, backgroundHex) ?? 1;
      return {
        key,
        hex,
        ratio,
        pass: ratio >= minUiRatio,
      };
    });
    const minRatio = entries.reduce((acc, e) => Math.min(acc, e.ratio), 21);
    const allPass = entries.every((e) => e.pass);

    cards.push({
      mode,
      label: MODE_LABELS[mode] || mode,
      minContrastRatio: Number(minRatio.toFixed(2)),
      allPass,
      swatches: entries,
    });
  }
  return cards;
}
