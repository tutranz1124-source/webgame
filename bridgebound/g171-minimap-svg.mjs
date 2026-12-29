// bridgebound/g171-minimap-svg.mjs
// G171: Zero-Asset, XSS-Hardened Accessible Inline SVG Minimap Renderer.
// Projects world-space actors, hazards (with annulus innerRadius), caravan ring,
// shrine beacon, and G119 safe pocket using Okabe-Ito shapes (`▲`/`◆`/`■`/`◎`/`●`).
// Strictly omits <foreignObject>, scripts, event attrs, href, data:, and remote URLs.

import { formatTelegraphSignifier, resolveCombatPalette } from './g111-accessibility-tokens.mjs';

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
 * Render an accessible inline SVG tactical minimap projecting world bounds to `[pad..size-pad]`.
 */
export function buildMinimapSvg({
  sizePx = 156,
  bounds = { minX: -180, maxX: 180, minY: -120, maxY: 120 },
  hero = { x: 0, y: 0, facingRad: 0 },
  boss = null,
  elites = [],
  hazards = [],
  pois = [],
  safePocket = null,
  paletteMode = 'standard',
  realmLabel = 'Bridge',
} = {}) {
  const pal = resolveCombatPalette(paletteMode);
  const size = Math.min(280, Math.max(96, Math.round(Number(sizePx) || 156)));
  const pad = 12;
  const inner = size - pad * 2;
  const spanX = Math.max(1, (bounds.maxX ?? 180) - (bounds.minX ?? -180));
  const spanY = Math.max(1, (bounds.maxY ?? 120) - (bounds.minY ?? -120));
  const scale = Math.min(inner / spanX, inner / spanY);
  const offsetX = pad + (inner - spanX * scale) * 0.5;
  const offsetY = pad + (inner - spanY * scale) * 0.5;

  const mapX = (wx) => {
    const px = offsetX + (wx - bounds.minX) * scale;
    return Number(Math.min(size - pad, Math.max(pad, px)).toFixed(1));
  };
  const mapY = (wy) => {
    const py = offsetY + (wy - bounds.minY) * scale;
    return Number(Math.min(size - pad, Math.max(pad, py)).toFixed(1));
  };

  const parts = [];

  // Hazards (dashed outer rings; annulus rings show inner safe zone clearly)
  for (let i = 0; i < Math.min(16, hazards.length); i += 1) {
    const h = hazards[i];
    if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y)) continue;
    const sig = formatTelegraphSignifier(h.kind === 'guardianRing' ? 'ring' : 'pulse', paletteMode);
    const hx = mapX(h.x);
    const hy = mapY(h.y);
    const hr = Math.max(3, Math.round((Number(h.radius) || 24) * scale));
    parts.push(
      `<circle cx="${hx}" cy="${hy}" r="${hr}" fill="${safeHex(sig.hex, '#D55E00')}" fill-opacity="0.22" ` +
      `stroke="${safeHex(sig.hex, '#D55E00')}" stroke-width="1.4" stroke-dasharray="${escapeXml(sig.dashArray)}"/>`
    );
    if (Number.isFinite(h.innerRadius) && h.innerRadius > 0) {
      const ir = Math.max(2, Math.round(h.innerRadius * scale));
      parts.push(`<circle cx="${hx}" cy="${hy}" r="${ir}" fill="#131e29" stroke="#eef4f8" stroke-width="0.9"/>`);
    }
  }

  // POIs (shrine diamond, caravan square, rift star-dot)
  for (let i = 0; i < Math.min(8, pois.length); i += 1) {
    const p = pois[i];
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const px = mapX(p.x);
    const py = mapY(p.y);
    const kind = p.kind === 'shrine' || p.kind === 'caravan' || p.kind === 'rift' ? p.kind : 'shrine';
    const sig = formatTelegraphSignifier(kind, paletteMode);
    const col = safeHex(sig.hex, '#E69F00');
    if (kind === 'caravan') {
      parts.push(`<rect x="${px - 4}" y="${py - 4}" width="8" height="8" rx="1" fill="${col}" stroke="#0e161f" stroke-width="1"/>`);
    } else if (kind === 'shrine') {
      parts.push(`<polygon points="${px},${py - 5} ${px + 5},${py} ${px},${py + 5} ${px - 5},${py}" fill="${col}" stroke="#0e161f" stroke-width="1"/>`);
    } else {
      parts.push(`<circle cx="${px}" cy="${py}" r="4" fill="${col}" stroke="#ffffff" stroke-width="1"/>`);
    }
  }

  // Safe pocket marker (G119)
  if (safePocket && safePocket.found && Number.isFinite(safePocket.x) && Number.isFinite(safePocket.y)) {
    const sx = mapX(safePocket.x);
    const sy = mapY(safePocket.y);
    parts.push(
      `<circle cx="${sx}" cy="${sy}" r="5.5" fill="none" stroke="${safeHex(pal.ward, '#009E73')}" stroke-width="1.6" stroke-dasharray="2 2"/>`
    );
  }

  // Elites
  for (let i = 0; i < Math.min(12, elites.length); i += 1) {
    const e = elites[i];
    if (!e || !Number.isFinite(e.x) || !Number.isFinite(e.y)) continue;
    parts.push(`<circle cx="${mapX(e.x)}" cy="${mapY(e.y)}" r="3.2" fill="${safeHex(pal.burn, '#E69F00')}"/>`);
  }

  // Boss marker (high-contrast triangle)
  if (boss && Number.isFinite(boss.x) && Number.isFinite(boss.y)) {
    const bx = mapX(boss.x);
    const by = mapY(boss.y);
    parts.push(
      `<polygon points="${bx},${by - 6.5} ${bx + 6},${by + 5} ${bx - 6},${by + 5}" ` +
      `fill="${safeHex(pal.danger, '#D55E00')}" stroke="#ffffff" stroke-width="1.2"/>`
    );
  }

  // Hero marker + facing notch
  const heroX = mapX(Number(hero?.x) || 0);
  const heroY = mapY(Number(hero?.y) || 0);
  const angle = Number.isFinite(hero?.facingRad) ? hero.facingRad : 0;
  const tipX = Number((heroX + Math.cos(angle) * 7.5).toFixed(1));
  const tipY = Number((heroY + Math.sin(angle) * 7.5).toFixed(1));
  parts.push(
    `<line x1="${heroX}" y1="${heroY}" x2="${tipX}" y2="${tipY}" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>` +
    `<circle cx="${heroX}" cy="${heroY}" r="4.2" fill="${safeHex(pal.ward, '#009E73')}" stroke="#ffffff" stroke-width="1.3"/>`
  );

  const safeTitle = escapeXml(`Minimap: ${String(realmLabel).slice(0, 20)}`);
  const desc = escapeXml(`Hero at (${Math.round(Number(hero?.x) || 0)}, ${Math.round(Number(hero?.y) || 0)}), ${elites.length} elites, ${hazards.length} hazards, ${pois.length} landmarks.`);
  const bridgeX = Number(offsetX.toFixed(1));
  const bridgeY = Number(offsetY.toFixed(1));
  const bridgeW = Number((spanX * scale).toFixed(1));
  const bridgeH = Number((spanY * scale).toFixed(1));

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" ` +
    `role="img" aria-labelledby="g171-mm-title g171-mm-desc">` +
    `<title id="g171-mm-title">${safeTitle}</title>` +
    `<desc id="g171-mm-desc">${desc}</desc>` +
    `<rect x="1" y="1" width="${size - 2}" height="${size - 2}" rx="10" fill="#0e161f" stroke="#334759" stroke-width="1.5"/>` +
    `<rect x="${bridgeX}" y="${bridgeY}" width="${bridgeW}" height="${bridgeH}" rx="4" fill="#16222e" stroke="#485e72" stroke-width="1"/>` +
    parts.join('') +
    `</svg>`
  );
}
