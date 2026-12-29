// bridgebound/g185-css-token-sheet.mjs
// G185: Centralized Zero-Asset Design Token, Typography & Reduced-Motion CSS Generator.
// Ties together Okabe-Ito palettes (G111), stacked-diacritic line-heights for Vietnamese (G129),
// WCAG 2.2 SC 2.5.8 touch target sizing, tabular-nums (G179), focus-visible outlines,
// and prefers-reduced-motion resets into one CSP-safe stylesheet string + static safety audit.

import { PALETTE_MODES } from './g111-accessibility-tokens.mjs';

const HEX6_RE = /^#[0-9a-fA-F]{6}$/;

function safeHex(val, fallback) {
  return typeof val === 'string' && HEX6_RE.test(val) ? val : fallback;
}

/**
 * Generate a self-contained CSS token & component sheet for G105-G185 HUD elements.
 * Zero remote fonts, zero @import, zero url() references (CSP-friendly per G177).
 */
export function buildDesignTokenCss({
  paletteMode = 'standard',
  locale = 'en',
  touchSizePx = 44,
} = {}) {
  const mode = PALETTE_MODES[paletteMode] ? paletteMode : 'standard';
  const pal = PALETTE_MODES[mode];
  const isVi = String(locale || '').toLowerCase().startsWith('vi');
  const lineHeight = isVi ? 1.4 : 1.25;
  const minPillH = isVi ? 24 : 22;
  const safeTouch = Math.min(64, Math.max(24, Math.round(Number(touchSizePx) || 44)));

  return [
    ':root {',
    `  --bb-danger: ${safeHex(pal.danger, '#ff5e57')};`,
    `  --bb-burn: ${safeHex(pal.burn, '#ff7a3d')};`,
    `  --bb-chill: ${safeHex(pal.chill, '#7fd4ff')};`,
    `  --bb-bleed: ${safeHex(pal.bleed, '#e6496b')};`,
    `  --bb-ward: ${safeHex(pal.ward, '#7ef5c9')};`,
    `  --bb-poise: ${safeHex(pal.bossPoise, '#ffd166')};`,
    `  --bb-shrine: ${safeHex(pal.shrine, '#ff6f61')};`,
    `  --bb-caravan: ${safeHex(pal.caravan, '#f2c66e')};`,
    `  --bb-rift: ${safeHex(pal.rift, '#8d7bff')};`,
    '  --bb-surface: #131e29;',
    '  --bb-surface-deep: #0e161f;',
    '  --bb-border: #334759;',
    '  --bb-ink: #eef4f8;',
    `  --bb-line-height: ${lineHeight};`,
    `  --bb-pill-min-h: ${minPillH}px;`,
    `  --bb-touch-min: ${safeTouch}px;`,
    '}',
    '.g105-pill {',
    '  display: inline-flex; align-items: center; gap: 4px;',
    '  min-height: var(--bb-pill-min-h); padding: 2px 8px; border-radius: 999px;',
    '  border: 1px solid var(--bb-border); background: var(--bb-surface); color: var(--bb-ink);',
    '  font-size: 11px; font-weight: 700; line-height: var(--bb-line-height);',
    '  font-variant-numeric: tabular-nums;',
    '}',
    '.g105-immune { border-color: var(--bb-ward); color: var(--bb-ward); }',
    '.g105-debuff { border-color: var(--bb-danger); }',
    '.g105-affix { border-color: var(--bb-caravan); }',
    '.g105b-poise-wrap {',
    '  position: relative; height: 18px; border-radius: 6px; overflow: hidden;',
    '  background: var(--bb-surface-deep); border: 1px solid var(--bb-border);',
    '}',
    '.g105b-poise-fill {',
    '  height: 100%; background: var(--bb-poise); transition: width 100ms linear;',
    '}',
    '.g105b-poise-wrap[data-mode="staggered"] .g105b-poise-fill { background: var(--bb-ward); }',
    '.g105b-poise-label {',
    '  position: relative; z-index: 1; font-size: 10px; font-weight: 800;',
    '  line-height: var(--bb-line-height); font-variant-numeric: tabular-nums;',
    '}',
    '.g105c-cat-btn, .g105d-accept, .g105d-skip, .g105e-copy {',
    '  min-height: var(--bb-touch-min); min-width: var(--bb-touch-min);',
    '  line-height: var(--bb-line-height); font-variant-numeric: tabular-nums;',
    '}',
    '.g105c-cat-btn:focus-visible, .g105d-accept:focus-visible, .g105d-skip:focus-visible, .g105e-copy:focus-visible {',
    '  outline: 2px solid var(--bb-poise); outline-offset: 2px;',
    '}',
    '.g105d-banner {',
    '  padding: 6px 10px; border-radius: 8px; background: var(--bb-surface);',
    '  border: 1px solid var(--bb-caravan); color: var(--bb-ink);',
    '  line-height: var(--bb-line-height); font-variant-numeric: tabular-nums;',
    '}',
    '@media (prefers-reduced-motion: reduce) {',
    '  .g105b-poise-fill, .g105d-fill, .g105-pill { transition: none !important; animation: none !important; }',
    '}',
  ].join('\n');
}

/** Static CSP safety audit confirming zero external imports, url(), expressions, or scripts. */
export function auditCssSafety(cssText) {
  const raw = String(cssText ?? '');
  const rules = [
    { id: 'at_import', re: /@import\b/i },
    { id: 'css_url', re: /url\s*\(/i },
    { id: 'css_expression', re: /expression\s*\(/i },
    { id: 'remote_http', re: /https?:\/\//i },
    { id: 'script_tag', re: /<\s*script\b/i },
  ];
  const violations = [];
  for (const r of rules) {
    if (r.re.test(raw)) violations.push(r.id);
  }
  return { ok: violations.length === 0, violations };
}
