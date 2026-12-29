// bridgebound/g209-biome-vignette.mjs
// G209: Zero-Asset Atmospheric Vignette & Realm Tint Overlay Controller.
// Composes a lightweight radial-gradient CSS vignette layer reacting to G137 OKLab
// realm/phase tints, G133 trauma^2 shake intensity, and low-HP hysteresis gates while
// dimming cleanly under prefers-reduced-motion: reduce (WCAG 2.3.1 safe).

const HEX6_RE = /^#?([0-9a-fA-F]{6})$/;

function hexToRgba(hex, alpha) {
  const m = HEX6_RE.exec(String(hex || '').trim());
  const n = parseInt(m ? m[1] : '0e161f', 16);
  const r = (n >>> 16) & 0xff;
  const g = (n >>> 8) & 0xff;
  const b = n & 0xff;
  const a = Math.min(0.85, Math.max(0, Number.isFinite(alpha) ? alpha : 0));
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
}

/**
 * Compute vignette CSS properties from realm lighting state & combat telemetry.
 */
export function computeBiomeVignetteStyle({
  fogHex = '#131e29',
  rimHex = '#d98c45',
  dangerHex = '#D55E00',
  traumaShake = 0,
  lowHpActive = false,
  bossEnraged = false,
  reducedMotion = false,
} = {}) {
  const shakeBoost = reducedMotion ? 0 : Math.min(0.22, (Number(traumaShake) || 0) * 0.25);
  const dangerAlpha = lowHpActive
    ? (reducedMotion ? 0.24 : 0.34 + shakeBoost * 0.5)
    : bossEnraged
      ? (reducedMotion ? 0.14 : 0.2 + shakeBoost * 0.4)
      : 0;

  const innerColor = dangerAlpha > 0 ? hexToRgba(dangerHex, dangerAlpha * 0.35) : 'rgba(0, 0, 0, 0)';
  const midColor = hexToRgba(fogHex, reducedMotion ? 0.25 : 0.36 + shakeBoost * 0.3);
  const edgeColor = dangerAlpha > 0
    ? hexToRgba(dangerHex, Math.min(0.62, 0.32 + dangerAlpha))
    : hexToRgba(rimHex, reducedMotion ? 0.38 : 0.52 + shakeBoost * 0.4);

  return {
    background: `radial-gradient(circle at 50% 50%, ${innerColor} 48%, ${midColor} 78%, ${edgeColor} 100%)`,
    opacity: reducedMotion ? 0.55 : Number(Math.min(0.92, 0.65 + shakeBoost).toFixed(3)),
    pointerEvents: 'none',
  };
}
