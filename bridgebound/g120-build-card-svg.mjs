// bridgebound/g120-build-card-svg.mjs
// G120: Zero-asset, XSS-hardened, Accessible Inline SVG End-of-Run Build Card Generator.
// Design & Security references:
// - MDN SVG in HTML: viewBox, <title> as first child, <desc>, role="img", aria-labelledby.
// - mgifford/ACCESSIBILITY.md SVG Best Practices.
// - OWASP XSS Prevention Cheat Sheet & SVG foreignObject security checklist:
//   NO <foreignObject>, NO <script>, NO on* event attrs, NO href/xlink:href/remote URLs/data: URLs,
//   strict XML entity escaping, and strict #RRGGBB hex color allowlist.

import { resolveCombatPalette } from './g111-accessibility-tokens.mjs';

const HEX6_RE = /^#[0-9a-fA-F]{6}$/;

export function escapeXml(value) {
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

function safeShortText(value, maxLen = 40) {
  return escapeXml(String(value ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen));
}

function formatDsCard(ds) {
  if (typeof ds !== 'number' || !Number.isFinite(ds) || ds <= 0) return '—';
  const totalSec = Math.floor(Math.round(ds) / 10);
  const tenths = Math.round(ds) % 10;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return mins > 0 ? `${mins}:${String(secs).padStart(2, '0')}.${tenths}s` : `${secs}.${tenths}s`;
}

/**
 * Render a self-contained 640x340 inline SVG Build Card with zero external assets.
 * Supports `standard`, `cud_okabe_ito`, and `high_contrast` palettes.
 */
export function generateBuildCardSvg(params = {}) {
  const paletteMode = params.paletteMode || 'standard';
  const pal = resolveCombatPalette(paletteMode);
  const realm = ['citadel', 'frost', 'hollow'].includes(params.realm) ? params.realm : 'citadel';
  const realmColors = {
    citadel: safeHex('#d8b46a', pal.caravan),
    frost: safeHex('#7fd4ff', pal.chill),
    hollow: safeHex('#b784ff', pal.rift),
  };
  const accent = realmColors[realm];
  const rushTier = Math.max(0, Math.floor(Number.isFinite(params.rushTier) ? params.rushTier : 0));
  const heat = Math.max(0, Math.floor(Number.isFinite(params.heat) ? params.heat : 0));
  const bestTotalDs = params.bestTotalDs ?? null;
  const seedToken = safeShortText(params.seedToken || 'DAILY', 28);
  const titleText = safeShortText(params.title || 'Bridgebound Run Card', 44);
  const catalysts = Array.isArray(params.catalysts) ? params.catalysts.slice(0, 2) : [];
  const splitDs = Array.isArray(params.splitDs) ? params.splitDs.slice(0, 7) : [];
  const goldFlags = Array.isArray(params.goldFlags) ? params.goldFlags.slice(0, 7) : [];

  const titleId = 'g120-card-title';
  const descId = 'g120-card-desc';
  const descSummary = `Realm ${realm}, Rush Tier ${rushTier}, Heat ${heat}, Best ${formatDsCard(bestTotalDs)}, Seed ${seedToken}.`;

  // 7-Boss Rush split bar segments
  const segWidth = 76;
  const segGap = 6;
  const startX = 36;
  const segmentsSvg = Array.from({ length: 7 }, (_, i) => {
    const x = startX + i * (segWidth + segGap);
    const val = typeof splitDs[i] === 'number' && Number.isFinite(splitDs[i]) && splitDs[i] > 0 ? splitDs[i] : null;
    const isGold = Boolean(goldFlags[i]);
    const fill = val === null ? '#1f2d3a' : isGold ? safeHex(pal.bossPoise, '#F0E442') : safeHex(pal.ward, '#009E73');
    const textFill = val === null ? '#9fb2c3' : '#0f1720';
    const label = val === null ? '—' : formatDsCard(val);
    const mark = isGold ? '◆' : val === null ? '○' : '●';
    return (
      `<rect x="${x}" y="176" width="${segWidth}" height="44" rx="6" fill="${fill}" stroke="#334759" stroke-width="1"/>` +
      `<text x="${x + segWidth / 2}" y="194" text-anchor="middle" font-size="10" font-weight="700" fill="${textFill}">B${i + 1} ${mark}</text>` +
      `<text x="${x + segWidth / 2}" y="211" text-anchor="middle" font-size="11" font-weight="700" fill="${textFill}">${escapeXml(label)}</text>`
    );
  }).join('');

  const catalystChips =
    catalysts.length > 0
      ? catalysts
          .map((cat, idx) => {
            const cx = 36 + idx * 210;
            return (
              `<rect x="${cx}" y="250" width="198" height="30" rx="6" fill="#182430" stroke="${accent}" stroke-width="1"/>` +
              `<text x="${cx + 12}" y="269" font-size="12" font-weight="600" fill="#eef4f8">✦ ${safeShortText(cat, 24)}</text>`
            );
          })
          .join('')
      : `<text x="36" y="269" font-size="12" fill="#9fb2c3">No Reaction Catalysts socketed</text>`;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 340" width="640" height="340" role="img" aria-labelledby="${titleId} ${descId}" font-family="system-ui,-apple-system,sans-serif">` +
    `<title id="${titleId}">${titleText}</title>` +
    `<desc id="${descId}">${escapeXml(descSummary)}</desc>` +
    `<rect x="0" y="0" width="640" height="340" rx="14" fill="#0e161f"/>` +
    `<rect x="10" y="10" width="620" height="320" rx="10" fill="#131e29" stroke="${accent}" stroke-width="2"/>` +
    `<rect x="10" y="10" width="620" height="62" rx="10" fill="#192836"/>` +
    `<text x="36" y="42" font-size="22" font-weight="800" fill="#f7f2e8">${titleText}</text>` +
    `<text x="36" y="61" font-size="12" font-weight="600" fill="${accent}">REALM: ${realm.toUpperCase()} · RUSH TIER ${rushTier} · HEAT ${heat}</text>` +
    `<text x="604" y="46" text-anchor="end" font-size="20" font-weight="800" fill="${safeHex(pal.bossPoise, '#F0E442')}">${escapeXml(formatDsCard(bestTotalDs))}</text>` +
    `<text x="604" y="62" text-anchor="end" font-size="10" font-weight="600" fill="#a8bccd">BEST 7-BOSS RUSH</text>` +
    `<text x="36" y="108" font-size="12" font-weight="700" fill="#cbd8e3">RUN HIGHLIGHTS</text>` +
    `<text x="36" y="130" font-size="13" fill="#e6edf3">Peak Reaction: ${Math.max(0, Math.round(Number(params.peakReaction) || 0))} · Stagger Breaks: ${Math.max(0, Math.round(Number(params.staggerBreaks) || 0))} · Cleanses: ${Math.max(0, Math.round(Number(params.cleanses) || 0))}</text>` +
    `<text x="36" y="164" font-size="12" font-weight="700" fill="#cbd8e3">7-BOSS RUSH SPLITS (◆ GOLD SEGMENT)</text>` +
    segmentsSvg +
    `<text x="36" y="240" font-size="12" font-weight="700" fill="#cbd8e3">SOCKETED CATALYSTS</text>` +
    catalystChips +
    `<line x1="36" y1="296" x2="604" y2="296" stroke="#2c3e50" stroke-width="1"/>` +
    `<text x="36" y="316" font-size="11" fill="#a8bccd">SEED: ${seedToken}</text>` +
    `<text x="604" y="316" text-anchor="end" font-size="11" fill="#a8bccd">PALETTE: ${escapeXml(paletteMode)}</text>` +
    `</svg>`
  );
}

/** Static XSS & external-resource safety verifier for generated inline SVG markup. */
export function auditSvgSafety(svgString) {
  const raw = String(svgString ?? '');
  const withoutXmlns = raw.replaceAll('xmlns="http://www.w3.org/2000/svg"', '');
  const checks = [
    { id: 'script_tag', re: /<\s*script\b/i },
    { id: 'foreign_object', re: /<\s*foreignObject\b/i },
    { id: 'event_attr', re: /\bon[a-z]+\s*=/i },
    { id: 'href_attr', re: /\b(?:xlink:)?href\s*=/i },
    { id: 'src_attr', re: /\bsrc\s*=/i },
    { id: 'js_scheme', re: /javascript\s*:/i },
    { id: 'data_scheme', re: /data\s*:/i },
    { id: 'remote_url', re: /https?:\/\//i },
    { id: 'css_url', re: /url\s*\(/i },
  ];

  const violations = [];
  for (const c of checks) {
    if (c.re.test(withoutXmlns)) {
      violations.push(c.id);
    }
  }
  return { ok: violations.length === 0, violations };
}
