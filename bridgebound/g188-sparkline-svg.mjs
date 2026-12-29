// bridgebound/g188-sparkline-svg.mjs
// G188: Zero-Asset, XSS-Hardened Inline SVG Sparkline & Split-Delta Chart Renderer.
// Renders P95 frame-time trends, DPS curves, or 7-Boss Rush split deltas using
// Okabe-Ito tokens (G111), <title>/<desc>/aria-labelledby, and strict #RRGGBB allowlisting.

import { resolveCombatPalette } from './g111-accessibility-tokens.mjs';

const HEX6_RE = /^#[0-9a-fA-F]{6}$/;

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
 * Render a sparkline or signed delta bar chart as accessible inline SVG.
 * `mode`: `'line'` for DPS/P95 series, `'delta'` for signed 7-Boss Rush split deltas.
 */
export function buildSparklineSvg({
  values = [],
  label = 'Telemetry Sparkline',
  mode = 'line',
  widthPx = 220,
  heightPx = 56,
  strokeHex = null,
  paletteMode = 'standard',
  baselineValue = null,
} = {}) {
  const pal = resolveCombatPalette(paletteMode);
  const w = Math.min(520, Math.max(96, Math.round(Number(widthPx) || 220)));
  const h = Math.min(180, Math.max(32, Math.round(Number(heightPx) || 56)));
  const padX = 6;
  const padY = 6;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;

  const clean = Array.isArray(values)
    ? values.filter((v) => typeof v === 'number' && Number.isFinite(v))
    : [];

  const titleSafe = escapeXml(String(label).slice(0, 40));

  if (clean.length === 0) {
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" ` +
      `role="img" aria-label="${titleSafe}">` +
      `<title>${titleSafe}</title>` +
      `<rect x="0" y="0" width="${w}" height="${h}" rx="6" fill="#0e161f" stroke="#2c3e50" stroke-width="1"/>` +
      `<line x1="${padX}" y1="${(h * 0.5).toFixed(1)}" x2="${w - padX}" y2="${(h * 0.5).toFixed(1)}" stroke="#485e72" stroke-dasharray="3 3"/>` +
      `</svg>`
    );
  }

  let bodySvg = '';
  let descText = `${clean.length} samples`;

  if (mode === 'delta') {
    const maxAbs = Math.max(1, ...clean.map((v) => Math.abs(v)));
    const midY = padY + innerH * 0.5;
    const slotW = innerW / clean.length;
    const barW = Math.max(3, slotW * 0.65);
    const bars = [];

    for (let i = 0; i < clean.length; i += 1) {
      const v = clean[i];
      const norm = Math.max(-1, Math.min(1, v / maxAbs));
      const barH = Math.max(2, Math.abs(norm) * (innerH * 0.46));
      const bx = padX + i * slotW + (slotW - barW) * 0.5;
      const by = v <= 0 ? midY - barH : midY;
      const col = v <= 0 ? safeHex(pal.ward, '#009E73') : safeHex(pal.danger, '#D55E00');
      bars.push(`<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="2" fill="${col}"/>`);
    }

    bodySvg =
      `<line x1="${padX}" y1="${midY.toFixed(1)}" x2="${w - padX}" y2="${midY.toFixed(1)}" stroke="#6c8296" stroke-width="1" stroke-dasharray="2 2"/>` +
      bars.join('');
    descText = `Signed delta bars across ${clean.length} splits (max magnitude ${maxAbs.toFixed(1)}).`;
  } else {
    let minV = Math.min(...clean);
    let maxV = Math.max(...clean);
    if (typeof baselineValue === 'number' && Number.isFinite(baselineValue)) {
      minV = Math.min(minV, baselineValue);
      maxV = Math.max(maxV, baselineValue);
    }
    const span = Math.max(1e-6, maxV - minV);
    const stepX = clean.length > 1 ? innerW / (clean.length - 1) : 0;

    const pts = clean.map((v, i) => {
      const x = padX + i * stepX;
      const y = padY + innerH - ((v - minV) / span) * innerH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    const stroke = safeHex(strokeHex || pal.chill, '#56B4E9');
    let baseLine = '';
    if (typeof baselineValue === 'number' && Number.isFinite(baselineValue)) {
      const by = padY + innerH - ((baselineValue - minV) / span) * innerH;
      baseLine = `<line x1="${padX}" y1="${by.toFixed(1)}" x2="${w - padX}" y2="${by.toFixed(1)}" stroke="#E69F00" stroke-width="1" stroke-dasharray="4 3"/>`;
    }

    bodySvg =
      baseLine +
      `<polyline fill="none" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${pts.join(' ')}"/>`;
    descText = `Trend line across ${clean.length} samples (min ${minV.toFixed(1)}, max ${maxV.toFixed(1)}).`;
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" ` +
    `role="img" aria-labelledby="g188-sp-title g188-sp-desc">` +
    `<title id="g188-sp-title">${titleSafe}</title>` +
    `<desc id="g188-sp-desc">${escapeXml(descText)}</desc>` +
    `<rect x="0" y="0" width="${w}" height="${h}" rx="6" fill="#0e161f" stroke="#2c3e50" stroke-width="1"/>` +
    bodySvg +
    `</svg>`
  );
}
