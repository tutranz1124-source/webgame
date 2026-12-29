// bridgebound/g168-radial-hud.mjs
// G168: Zero-Asset, XSS-Hardened Inline SVG Radial Cooldown Sweep & Boss Castbar Builders.
// Uses normalized SVG stroke-dashoffset math (r=16) so radial cooldowns avoid layout thrash,
// renders an explicit Perfect-Dodge notch on boss windup castbars for non-color readability,
// and inherits strict XML escaping & #RRGGBB allowlisting consistent with G120.

import { resolveCombatPalette } from './g111-accessibility-tokens.mjs';

const HEX6_RE = /^#[0-9a-fA-F]{6}$/;
const RADIAL_R = 16;
const RADIAL_CIRCUMFERENCE = 2 * Math.PI * RADIAL_R; // ~100.53096

function escapeXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function safeHex(candidate, fallback) {
  return typeof candidate === 'string' && HEX6_RE.test(candidate) ? candidate : fallback;
}

/**
 * Generate an accessible inline SVG radial cooldown clock for flask/dash/brace slots.
 * `remainingRatio` in `[0, 1]` (0 = ready, 1 = full cooldown).
 */
export function buildRadialCooldownSvg({
  label = 'Action',
  keyGlyph = '',
  remainingRatio = 0,
  charges = 1,
  maxCharges = 1,
  sizePx = 44,
  accentHex = null,
  paletteMode = 'standard',
} = {}) {
  const pal = resolveCombatPalette(paletteMode);
  const ratio = Math.min(1, Math.max(0, Number.isFinite(remainingRatio) ? remainingRatio : 0));
  const safeSize = Math.min(96, Math.max(24, Math.round(Number(sizePx) || 44)));
  const ReadyPct = Math.round((1 - ratio) * 100);
  const ringColor = ratio <= 0 ? safeHex(accentHex || pal.ward, '#009E73') : safeHex(pal.caravan, '#E69F00');
  const dashOffset = (RADIAL_CIRCUMFERENCE * (1 - ratio)).toFixed(2);
  const safeLabel = escapeXml(String(label).slice(0, 28));
  const safeKey = escapeXml(String(keyGlyph).slice(0, 6));
  const showCharges = Number.isInteger(maxCharges) && maxCharges > 1;
  const chargeText = showCharges ? `${Math.max(0, charges)}/${maxCharges}` : '';

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="${safeSize}" height="${safeSize}" ` +
    `role="progressbar" aria-label="${safeLabel}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${ReadyPct}" font-family="system-ui,sans-serif">` +
    `<title>${safeLabel}</title>` +
    `<circle cx="20" cy="20" r="${RADIAL_R}" fill="#131e29" stroke="#2c3e50" stroke-width="3.5"/>` +
    `<circle cx="20" cy="20" r="${RADIAL_R}" fill="none" stroke="${ringColor}" stroke-width="3.5" ` +
    `stroke-dasharray="${RADIAL_CIRCUMFERENCE.toFixed(2)}" stroke-dashoffset="${dashOffset}" ` +
    `transform="rotate(-90 20 20)"/>` +
    `<text x="20" y="${showCharges ? '19' : '24'}" text-anchor="middle" font-size="11" font-weight="800" fill="#eef4f8">${safeKey || '●'}</text>` +
    (showCharges ? `<text x="20" y="30" text-anchor="middle" font-size="8" font-weight="700" fill="${ringColor}">${escapeXml(chargeText)}</text>` : '') +
    `</svg>`
  );
}

/**
 * Generate a segmented inline SVG boss windup castbar showing the final `perfectDodgeMs`
 * notch clearly with shape + text marker (WCAG non-color redundancy).
 */
export function buildBossCastbarSvg({
  label = 'STRIKE',
  progress = 0,
  totalDurationMs = 700,
  perfectDodgeMs = 140,
  interruptible = false,
  paletteMode = 'standard',
  widthPx = 280,
} = {}) {
  const pal = resolveCombatPalette(paletteMode);
  const w = Math.min(480, Math.max(160, Math.round(Number(widthPx) || 280)));
  const h = 28;
  const p = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0));
  const total = Math.max(260, Number.isFinite(totalDurationMs) ? totalDurationMs : 700);
  const dodgeFrac = Math.min(0.45, Math.max(0, (Number(perfectDodgeMs) || 140) / total));

  const barX = 4;
  const barW = w - 8;
  const fillW = Math.round(barW * p);
  const dodgeStartX = Math.round(barX + barW * (1 - dodgeFrac));
  const dodgeW = Math.max(6, barX + barW - dodgeStartX);

  const inDodgeZone = p >= 1 - dodgeFrac && p < 1;
  const fillHex = inDodgeZone
    ? safeHex(pal.bossPoise, '#F0E442')
    : interruptible
      ? safeHex(pal.rift, '#56B4E9')
      : safeHex(pal.danger, '#D55E00');
  const safeLabel = escapeXml(String(label).slice(0, 32));
  const mark = inDodgeZone ? '△ DODGE' : interruptible ? '◈ INT' : '▲';

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" ` +
    `role="progressbar" aria-label="${safeLabel}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p * 100)}" font-family="system-ui,sans-serif">` +
    `<title>${safeLabel}</title>` +
    `<rect x="0" y="0" width="${w}" height="${h}" rx="6" fill="#0e161f" stroke="#334759" stroke-width="1"/>` +
    `<rect x="${dodgeStartX}" y="3" width="${dodgeW}" height="${h - 6}" rx="3" fill="#2c3a47"/>` +
    `<rect x="${barX}" y="3" width="${fillW}" height="${h - 6}" rx="3" fill="${fillHex}"/>` +
    `<line x1="${dodgeStartX}" y1="2" x2="${dodgeStartX}" y2="${h - 2}" stroke="#ffffff" stroke-width="2" stroke-dasharray="3 2"/>` +
    `<text x="10" y="18" font-size="11" font-weight="800" fill="#0e161f" stroke="#eef4f8" stroke-width="2" paint-order="stroke">${mark} ${safeLabel}</text>` +
    `</svg>`
  );
}
