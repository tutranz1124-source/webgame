// bridgebound/g137-realm-lighting.mjs
// G137: Perceptual OKLab Color-Space Realm & Boss-Phase Lighting Ramp.
// Design & math reference:
// - Björn Ottosson, "A perceptual color space for image processing" (Dec 2020, matrices updated Jan 2021)
//   https://bottosson.github.io/posts/oklab/
// - W3C CSS Color Module Level 4 / IEC 61966-2-1 sRGB transfer curves.
// Blends key/rim/fog tints smoothly without muddy linear-RGB midpoints, snapping cleanly
// when `prefers-reduced-motion: reduce` is active. Zero external dependencies.

const HEX6_RE = /^#?([0-9a-fA-F]{6})$/;

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(c) {
  const clamped = Math.min(1, Math.max(0, c));
  return clamped <= 0.0031308
    ? 12.92 * clamped
    : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
}

export function hexToRgb01(hex) {
  const m = HEX6_RE.exec(String(hex || '').trim());
  if (!m) return { r: 0.5, g: 0.5, b: 0.5 };
  const n = parseInt(m[1], 16);
  return {
    r: ((n >>> 16) & 0xff) / 255,
    g: ((n >>> 8) & 0xff) / 255,
    b: (n & 0xff) / 255,
  };
}

export function rgb01ToHex(rgb) {
  const r = Math.round(Math.min(1, Math.max(0, rgb.r)) * 255);
  const g = Math.round(Math.min(1, Math.max(0, rgb.g)) * 255);
  const b = Math.round(Math.min(1, Math.max(0, rgb.b)) * 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Convert sRGB [0, 1] triple to OKLab (Ottosson 2021-01-25 matrix constants). */
export function srgbToOklab(rgb) {
  const r = srgbToLinear(Math.min(1, Math.max(0, rgb.r)));
  const g = srgbToLinear(Math.min(1, Math.max(0, rgb.g)));
  const b = srgbToLinear(Math.min(1, Math.max(0, rgb.b)));

  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  return {
    L: 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_,
  };
}

/** Convert OKLab triple back to display-clamped sRGB [0, 1] (Ottosson 2021-01-25 matrix constants). */
export function oklabToSrgb(lab) {
  const l_ = lab.L + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
  const m_ = lab.L - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
  const s_ = lab.L - 0.0894841775 * lab.a - 1.2914855480 * lab.b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const rLin = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const gLin = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bLin = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;

  return {
    r: linearToSrgb(rLin),
    g: linearToSrgb(gLin),
    b: linearToSrgb(bLin),
  };
}

export function lerpOklab(a, b, t) {
  const k = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));
  return {
    L: a.L + (b.L - a.L) * k,
    a: a.a + (b.a - a.a) * k,
    b: a.b + (b.b - a.b) * k,
  };
}

export const REALM_LIGHT_PRESETS = Object.freeze({
  citadel: { key: '#f2d39b', rim: '#d98c45', fog: '#1f1c18', ambient: 0.78, fogDensity: 0.018 },
  frost: { key: '#cfefff', rim: '#56b4e9', fog: '#14202b', ambient: 0.84, fogDensity: 0.021 },
  hollow: { key: '#c9b4f0', rim: '#8d5fd3', fog: '#191424', ambient: 0.68, fogDensity: 0.025 },
});

const PHASE_RIM_TINTS = Object.freeze({
  standard: { 2: '#ff9642', 3: '#ff5247' },
  cud_okabe_ito: { 2: '#E69F00', 3: '#D55E00' },
  high_contrast: { 2: '#ffbf00', 3: '#ff3b00' },
});

/**
 * Create a smooth perceptual lighting controller for Three.js scene key/rim/fog nodes.
 * Uses framerate-independent exponential decay (`1 - exp(-speed * dtSec)`).
 */
export function createRealmLightingRamp({
  initialRealm = 'citadel',
  blendSpeed = 2.6,
} = {}) {
  const base = REALM_LIGHT_PRESETS[initialRealm] || REALM_LIGHT_PRESETS.citadel;
  let realm = REALM_LIGHT_PRESETS[initialRealm] ? initialRealm : 'citadel';
  let bossPhase = 1;
  let paletteMode = 'standard';

  let curKey = srgbToOklab(hexToRgb01(base.key));
  let curRim = srgbToOklab(hexToRgb01(base.rim));
  let curFog = srgbToOklab(hexToRgb01(base.fog));
  let curAmbient = base.ambient;
  let curFogDensity = base.fogDensity;

  function resolveTarget() {
    const preset = REALM_LIGHT_PRESETS[realm] || REALM_LIGHT_PRESETS.citadel;
    const phaseMap = PHASE_RIM_TINTS[paletteMode] || PHASE_RIM_TINTS.standard;
    const rimHex = bossPhase >= 2 && phaseMap[bossPhase] ? phaseMap[bossPhase] : preset.rim;
    const keyLab = srgbToOklab(hexToRgb01(preset.key));
    const rimLab = srgbToOklab(hexToRgb01(rimHex));
    const fogLab = srgbToOklab(hexToRgb01(preset.fog));
    const ambientBoost = bossPhase === 3 ? -0.06 : bossPhase === 2 ? -0.03 : 0;
    return {
      keyLab,
      rimLab,
      fogLab,
      ambient: Math.max(0.45, Math.min(1.0, preset.ambient + ambientBoost)),
      fogDensity: preset.fogDensity + (bossPhase === 3 ? 0.005 : bossPhase === 2 ? 0.002 : 0),
    };
  }

  function snapshotHex() {
    return {
      realm,
      bossPhase,
      keyHex: rgb01ToHex(oklabToSrgb(curKey)),
      rimHex: rgb01ToHex(oklabToSrgb(curRim)),
      fogHex: rgb01ToHex(oklabToSrgb(curFog)),
      ambient: Number(curAmbient.toFixed(3)),
      fogDensity: Number(curFogDensity.toFixed(4)),
    };
  }

  return {
    setTarget({ nextRealm, nextBossPhase, nextPaletteMode } = {}) {
      if (nextRealm && REALM_LIGHT_PRESETS[nextRealm]) realm = nextRealm;
      if (nextBossPhase === 1 || nextBossPhase === 2 || nextBossPhase === 3) {
        bossPhase = nextBossPhase;
      }
      if (nextPaletteMode && PHASE_RIM_TINTS[nextPaletteMode]) {
        paletteMode = nextPaletteMode;
      }
    },
    step(dtMs, { reducedMotion = false } = {}) {
      const target = resolveTarget();
      if (reducedMotion || !Number.isFinite(dtMs) || dtMs <= 0) {
        if (reducedMotion) {
          curKey = target.keyLab;
          curRim = target.rimLab;
          curFog = target.fogLab;
          curAmbient = target.ambient;
          curFogDensity = target.fogDensity;
        }
        return snapshotHex();
      }
      const dtSec = Math.min(0.1, dtMs / 1000);
      const alpha = 1 - Math.exp(-Math.max(0.2, blendSpeed) * dtSec);
      curKey = lerpOklab(curKey, target.keyLab, alpha);
      curRim = lerpOklab(curRim, target.rimLab, alpha);
      curFog = lerpOklab(curFog, target.fogLab, alpha);
      curAmbient += (target.ambient - curAmbient) * alpha;
      curFogDensity += (target.fogDensity - curFogDensity) * alpha;
      return snapshotHex();
    },
    getState: snapshotHex,
  };
}
