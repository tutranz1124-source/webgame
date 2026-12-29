// bridgebound/g161-contrast-audit.mjs
// G161: Zero-Dependency WCAG 2.1/2.2 Relative Luminance & Contrast Ratio Auditor.
// Implements W3C WCAG 2.x linearized sRGB luminance formula:
//   L = 0.2126 * R + 0.7152 * G + 0.0722 * B
//   CR = (L1 + 0.05) / (L2 + 0.05)
// Audits `PALETTE_MODES` (`standard`, `cud_okabe_ito`, `high_contrast`) from
// `g111-accessibility-tokens.mjs` against SC 1.4.3 (4.5:1 text) & SC 1.4.11 (3.0:1 UI graphics).

import { PALETTE_MODES } from './g111-accessibility-tokens.mjs';

const HEX6_RE = /^#?([0-9a-fA-F]{6})$/;

function srgbChannelToLinear(byteVal) {
  const c = Math.min(1, Math.max(0, byteVal / 255));
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Parse `#RRGGBB` into `{ r, g, b }` bytes (0..255) or null. */
export function parseHexColor(hex) {
  const m = HEX6_RE.exec(String(hex ?? '').trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >>> 16) & 0xff, g: (n >>> 8) & 0xff, b: n & 0xff };
}

/** Compute W3C relative luminance in `[0, 1]`. */
export function computeRelativeLuminance(hex) {
  const rgb = parseHexColor(hex);
  if (!rgb) return null;
  const r = srgbChannelToLinear(rgb.r);
  const g = srgbChannelToLinear(rgb.g);
  const b = srgbChannelToLinear(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Compute WCAG 2.x contrast ratio in `[1, 21]`. */
export function computeContrastRatio(fgHex, bgHex) {
  const lA = computeRelativeLuminance(fgHex);
  const lB = computeRelativeLuminance(bgHex);
  if (lA === null || lB === null) return null;
  const lighter = Math.max(lA, lB);
  const darker = Math.min(lA, lB);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function checkWcagContrast(fgHex, bgHex, { level = 'ui' } = {}) {
  const ratio = computeContrastRatio(fgHex, bgHex);
  const required = level === 'text_aa' ? 4.5 : level === 'text_aaa' ? 7.0 : 3.0;
  return {
    fgHex,
    bgHex,
    ratio,
    required,
    pass: ratio !== null && ratio >= required,
  };
}

/**
 * Audit all semantic accent tokens across `standard`, `cud_okabe_ito`, and `high_contrast`
 * against typical dark HUD panel backgrounds (`#131e29`, `#0e161f`).
 */
export function auditAllPaletteContrasts({
  backgrounds = ['#131e29', '#0e161f'],
  minUiRatio = 3.0,
} = {}) {
  const findings = [];
  let checked = 0;

  for (const [modeName, tokens] of Object.entries(PALETTE_MODES)) {
    for (const [tokenName, hex] of Object.entries(tokens)) {
      for (const bg of backgrounds) {
        checked += 1;
        const ratio = computeContrastRatio(hex, bg);
        if (ratio === null || ratio < minUiRatio) {
          findings.push({
            mode: modeName,
            token: tokenName,
            fgHex: hex,
            bgHex: bg,
            ratio,
            required: minUiRatio,
          });
        }
      }
    }
  }

  return {
    ok: findings.length === 0,
    checkedCount: checked,
    findings,
  };
}
