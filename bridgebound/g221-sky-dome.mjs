// bridgebound/g221-sky-dome.mjs
// G221: Procedural Horizon-to-Zenith Sky-Dome Controller for Three.js.
// Syncs atmospheric sky gradients with G137 OKLab realm lighting so horizon and fog
// stay coherent without external HDRI assets, honoring reduced-motion and dispose().

import { hexToRgb01, lerpOklab, oklabToSrgb, rgb01ToHex, srgbToOklab } from './g137-realm-lighting.mjs';

export const SKY_DOME_PRESETS = Object.freeze({
  citadel: Object.freeze({ zenith: '#171923', horizon: '#5a4332', nadir: '#1c1815' }),
  frost: Object.freeze({ zenith: '#0e1d2c', horizon: '#365f7d', nadir: '#111c24' }),
  hollow: Object.freeze({ zenith: '#130f24', horizon: '#453366', nadir: '#15111e' }),
});

/**
 * Create a lightweight sky-dome gradient material/mesh controller.
 * Safe in headless/mock THREE environments; explicitly disposes geometry & material.
 */
export function createSkyDomeController(
  THREE,
  scene,
  { initialRealm = 'citadel', radius = 90, blendSpeed = 2.0 } = {}
) {
  const safeRealm = SKY_DOME_PRESETS[initialRealm] ? initialRealm : 'citadel';
  const preset = SKY_DOME_PRESETS[safeRealm];

  let curZenith = srgbToOklab(hexToRgb01(preset.zenith));
  let curHorizon = srgbToOklab(hexToRgb01(preset.horizon));
  let targetRealm = safeRealm;

  const uniforms = {
    uZenithColor: { value: [0.09, 0.1, 0.14] },
    uHorizonColor: { value: [0.35, 0.26, 0.2] },
  };

  const vertexShader = [
    'varying vec3 vWorldPos;',
    'void main() {',
    '  vec4 wp = modelMatrix * vec4(position, 1.0);',
    '  vWorldPos = wp.xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}',
  ].join('\n');

  const fragmentShader = [
    'uniform vec3 uZenithColor;',
    'uniform vec3 uHorizonColor;',
    'varying vec3 vWorldPos;',
    'void main() {',
    '  float h = clamp(normalize(vWorldPos).y * 0.5 + 0.5, 0.0, 1.0);',
    '  vec3 col = mix(uHorizonColor, uZenithColor, smoothstep(0.45, 1.0, h));',
    '  gl_FragColor = vec4(col, 1.0);',
    '}',
  ].join('\n');

  const hasThree = Boolean(THREE && typeof THREE.SphereGeometry === 'function' && typeof THREE.ShaderMaterial === 'function');
  const geo = hasThree ? new THREE.SphereGeometry(Math.max(24, Number(radius) || 90), 24, 16) : null;
  const mat = hasThree
    ? new THREE.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        side: THREE.BackSide ?? 1,
        depthWrite: false,
      })
    : null;
  const mesh = hasThree && typeof THREE.Mesh === 'function' ? new THREE.Mesh(geo, mat) : null;

  if (mesh && scene && typeof scene.add === 'function') {
    mesh.name = 'g221-sky-dome';
    scene.add(mesh);
  }

  function snapshot() {
    return {
      realm: targetRealm,
      zenithHex: rgb01ToHex(oklabToSrgb(curZenith)),
      horizonHex: rgb01ToHex(oklabToSrgb(curHorizon)),
    };
  }

  return {
    mesh,
    uniforms,
    setRealm(nextRealm) {
      if (SKY_DOME_PRESETS[nextRealm]) {
        targetRealm = nextRealm;
      }
    },
    step(dtMs, { reducedMotion = false, paused = false } = {}) {
      const target = SKY_DOME_PRESETS[targetRealm] || SKY_DOME_PRESETS.citadel;
      const tZen = srgbToOklab(hexToRgb01(target.zenith));
      const tHor = srgbToOklab(hexToRgb01(target.horizon));

      if (reducedMotion) {
        curZenith = tZen;
        curHorizon = tHor;
      } else if (!paused && Number.isFinite(dtMs) && dtMs > 0) {
        const alpha = 1 - Math.exp(-Math.max(0.2, blendSpeed) * Math.min(0.1, dtMs / 1000));
        curZenith = lerpOklab(curZenith, tZen, alpha);
        curHorizon = lerpOklab(curHorizon, tHor, alpha);
      }

      const zRgb = oklabToSrgb(curZenith);
      const hRgb = oklabToSrgb(curHorizon);
      uniforms.uZenithColor.value = [zRgb.r, zRgb.g, zRgb.b];
      uniforms.uHorizonColor.value = [hRgb.r, hRgb.g, hRgb.b];
      return snapshot();
    },
    dispose() {
      if (mesh && scene && typeof scene.remove === 'function') {
        scene.remove(mesh);
      }
      geo?.dispose?.();
      mat?.dispose?.();
    },
  };
}
