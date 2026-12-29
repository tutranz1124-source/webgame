// bridgebound/g201-telegraph-decals.mjs
// G201: Ground AoE Telegraph Decal Controller (Circle, Cone, Donut Safe-Zone, Corridor).
// Pairs crisp progress-fill readability with G111 Okabe-Ito shapes/dashes and
// prefers-reduced-motion static outlines so boss ground mechanics never confuse players.

import { formatTelegraphSignifier } from './g111-accessibility-tokens.mjs';

function escapeXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export const TELEGRAPH_DECAL_KINDS = Object.freeze([
  'danger_circle',
  'safe_donut',
  'cleave_cone',
  'charge_corridor',
]);

/**
 * Compute normalized fill/timing state for an active boss ground telegraph decal.
 * Strictly dtMs-driven with a 260ms fairness floor and 140ms dodge-window marker.
 */
export function computeTelegraphDecalState({
  id = 'tg-0',
  kind = 'danger_circle',
  elapsedMs = 0,
  totalDurationMs = 700,
  dodgeWindowMs = 140,
  paletteMode = 'standard',
  reducedMotion = false,
} = {}) {
  const safeTotal = Math.max(260, Number.isFinite(totalDurationMs) ? totalDurationMs : 700);
  const safeElapsed = Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0);
  const progress = Math.min(1, safeElapsed / safeTotal);
  const remainingMs = Math.max(0, Math.round(safeTotal - safeElapsed));
  const inDodgeWindow = progress < 1 && remainingMs <= Math.max(0, dodgeWindowMs);

  const sigKind = kind === 'safe_donut' ? 'ring' : kind === 'cleave_cone' ? 'melee' : 'pulse';
  const sig = formatTelegraphSignifier(sigKind, paletteMode);
  const safeKind = TELEGRAPH_DECAL_KINDS.includes(kind) ? kind : 'danger_circle';

  return {
    id: escapeXml(String(id).slice(0, 24)),
    kind: safeKind,
    progress: Number(progress.toFixed(3)),
    remainingMs,
    inDodgeWindow,
    strokeHex: sig.hex,
    dashArray: sig.dashArray,
    symbol: sig.symbol,
    fillOpacity: reducedMotion ? 0.22 : Number((0.12 + progress * 0.36).toFixed(3)),
    showExpandPulse: !reducedMotion && inDodgeWindow,
  };
}

/**
 * Build a minimal accessible SVG ground-telegraph preview/overlay badge for HUD & diagnostics.
 */
export function buildTelegraphDecalSvg(state, { sizePx = 88 } = {}) {
  const s = computeTelegraphDecalState(state);
  const size = Math.min(180, Math.max(56, Math.round(Number(sizePx) || 88)));
  const cx = size * 0.5;
  const cy = size * 0.5;
  const outerR = size * 0.38;
  const fillR = Math.max(3, outerR * s.progress);
  const innerR = s.kind === 'safe_donut' ? outerR * 0.42 : 0;

  const innerCutout =
    innerR > 0
      ? `<circle cx="${cx}" cy="${cy}" r="${innerR.toFixed(1)}" fill="#0e161f" stroke="#eef4f8" stroke-width="1.2"/>`
      : '';

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" ` +
    `role="img" aria-label="${s.kind} ${Math.round(s.progress * 100)}%">` +
    `<title>${s.kind}</title>` +
    `<circle cx="${cx}" cy="${cy}" r="${outerR.toFixed(1)}" fill="${s.strokeHex}" fill-opacity="${s.fillOpacity}" ` +
    `stroke="${s.strokeHex}" stroke-width="2" stroke-dasharray="${escapeXml(s.dashArray)}"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${fillR.toFixed(1)}" fill="none" stroke="#eef4f8" stroke-width="1.3" opacity="0.7"/>` +
    innerCutout +
    `<text x="${cx}" y="${(cy + 4).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="800" fill="#eef4f8">${s.symbol}</text>` +
    `</svg>`
  );
}
