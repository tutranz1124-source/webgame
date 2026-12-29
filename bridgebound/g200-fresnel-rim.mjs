// bridgebound/g200-fresnel-rim.mjs
// G200: Zero-Asset Fresnel Rim-Light Shader & Threat-Contour Material Controller.
// Inspired by Three.js grazing-angle Fresnel rim shaders (separating foreground silhouettes
// from dark backgrounds) while honoring G111 Okabe-Ito palettes, G139 WebGL context
// generation guards, prefers-reduced-motion, and explicit GPU disposal().

import { resolveCombatPalette } from './g111-accessibility-tokens.mjs';

const HEX6_RE = /^#?([0-9a-fA-F]{6})$/;

function hexToColorTuple(hex, fallback) {
  const raw = String(hex || fallback || '#56B4E9').trim();
  const m = HEX6_RE.exec(raw);
  const n = parseInt(m ? m[1] : '56B4E9', 16);
  return [
    ((n >>> 16) & 0xff) / 255,
    ((n >>> 8) & 0xff) / 255,
    (n & 0xff) / 255,
  ];
}

export const RIM_PRESETS = Object.freeze({
  boss_telegraph: Object.freeze({ power: 2.6, intensity: 1.55, token: 'danger' }),
  elite_affix: Object.freeze({ power: 3.1, intensity: 1.25, token: 'burn' }),
  stagger_exposed: Object.freeze({ power: 2.2, intensity: 1.75, token: 'ward' }),
  hero_ward: Object.freeze({ power: 3.4, intensity: 1.35, token: 'chill' }),
});

/**
 * Create a lightweight Three.js ShaderMaterial with Fresnel rim illumination.
 * Safe when called with a minimal mock THREE in static/headless environments.
 */
export function createFresnelRimMaterial(
  THREE,
  {
    preset = 'elite_affix',
    paletteMode = 'standard',
    baseHex = '#15202b',
    rimPower,
    rimIntensity,
  } = {}
) {
  const spec = RIM_PRESETS[preset] || RIM_PRESETS.elite_affix;
  const pal = resolveCombatPalette(paletteMode);
  const [br, bg, bb] = hexToColorTuple(baseHex, '#15202b');
  const [rr, rg, rb] = hexToColorTuple(pal[spec.token], '#56B4E9');

  const uniforms = {
    uBaseColor: { value: [br, bg, bb] },
    uRimColor: { value: [rr, rg, rb] },
    uRimPower: { value: Number.isFinite(rimPower) ? rimPower : spec.power },
    uRimIntensity: { value: Number.isFinite(rimIntensity) ? rimIntensity : spec.intensity },
    uPulse: { value: 1.0 },
  };

  const vertexShader = [
    'varying vec3 vNormalView;',
    'varying vec3 vViewDir;',
    'void main() {',
    '  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);',
    '  vNormalView = normalize(normalMatrix * normal);',
    '  vViewDir = normalize(-mvPos.xyz);',
    '  gl_Position = projectionMatrix * mvPos;',
    '}',
  ].join('\n');

  const fragmentShader = [
    'uniform vec3 uBaseColor;',
    'uniform vec3 uRimColor;',
    'uniform float uRimPower;',
    'uniform float uRimIntensity;',
    'uniform float uPulse;',
    'varying vec3 vNormalView;',
    'varying vec3 vViewDir;',
    'void main() {',
    '  float ndotv = clamp(dot(normalize(vNormalView), normalize(vViewDir)), 0.0, 1.0);',
    '  float rim = pow(1.0 - ndotv, uRimPower) * uRimIntensity * uPulse;',
    '  vec3 color = uBaseColor + uRimColor * rim;',
    '  gl_FragColor = vec4(color, 1.0);',
    '}',
  ].join('\n');

  const material =
    THREE && typeof THREE.ShaderMaterial === 'function'
      ? new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader })
      : { uniforms, dispose() {} };

  return {
    material,
    uniforms,
    setState({ nextPreset, nextPaletteMode, pulse = 1.0, reducedMotion = false } = {}) {
      const nextSpec = nextPreset ? RIM_PRESETS[nextPreset] || spec : spec;
      const nextPal = resolveCombatPalette(nextPaletteMode || paletteMode);
      const [nr, ng, nb] = hexToColorTuple(nextPal[nextSpec.token], '#56B4E9');
      uniforms.uRimColor.value = [nr, ng, nb];
      uniforms.uRimPower.value = nextSpec.power;
      uniforms.uRimIntensity.value = reducedMotion ? nextSpec.intensity * 0.65 : nextSpec.intensity;
      uniforms.uPulse.value = reducedMotion ? 1.0 : Math.max(0.4, Math.min(1.5, Number(pulse) || 1.0));
    },
    dispose() {
      material?.dispose?.();
    },
  };
}
