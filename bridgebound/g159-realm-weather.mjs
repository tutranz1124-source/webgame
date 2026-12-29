// bridgebound/g159-realm-weather.mjs
// G159: Single-Draw-Call InstancedMesh Realm Weather & Atmosphere Layer.
// Distinct from MAX_HERO_HALO_LAYERS = 3: renders gentle realm-tuned particles
// (`citadel`: drifting embers, `frost`: angled snowdrift, `hollow`: rising spores)
// dynamically capped by G130 quality governor `ambientMotes`, smoothly blended in OKLab (G137),
// zero Math.random() calls, frozen cleanly under `prefers-reduced-motion: reduce`, full dispose().

import { hexToRgb01, lerpOklab, oklabToSrgb, rgb01ToHex, srgbToOklab } from './g137-realm-lighting.mjs';

export const WEATHER_PRESETS = Object.freeze({
  citadel: Object.freeze({ colorHex: '#ffad5e', driftX: 0.35, driftY: 0.85, driftZ: 0.15, size: 0.11 }),
  frost: Object.freeze({ colorHex: '#cfefff', driftX: -0.75, driftY: -1.1, driftZ: 0.2, size: 0.1 }),
  hollow: Object.freeze({ colorHex: '#a580ff', driftX: 0.18, driftY: 0.42, driftZ: -0.22, size: 0.12 }),
});

function createMulberry32(seed = 0x3b8c21af) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Create a single-draw-call pooled weather layer wrapped in a centered world volume.
 * Pass `ambientMotesCap` from `createQualityGovernor().getConfig().ambientMotes`.
 */
export function createRealmWeatherLayer(
  THREE,
  scene,
  {
    maxParticles = 32,
    volumeWidth = 26,
    volumeHeight = 14,
    volumeDepth = 20,
    initialRealm = 'citadel',
    seed = 0x3b8c21af,
  } = {}
) {
  const cap = Math.min(64, Math.max(4, Math.floor(Number(maxParticles) || 32)));
  const halfW = volumeWidth * 0.5;
  const halfH = volumeHeight * 0.5;
  const halfD = volumeDepth * 0.5;

  const geo = new THREE.OctahedronGeometry(0.11, 0);
  const mat = new THREE.MeshBasicMaterial({
    color: WEATHER_PRESETS[initialRealm]?.colorHex ?? '#ffad5e',
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, cap);
  mesh.name = 'g159-realm-weather-layer';
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);

  const rand = createMulberry32(seed);
  const px = new Float32Array(cap);
  const py = new Float32Array(cap);
  const pz = new Float32Array(cap);
  const speedScale = new Float32Array(cap);
  const phase = new Float32Array(cap);

  for (let i = 0; i < cap; i += 1) {
    px[i] = (rand() * 2 - 1) * halfW;
    py[i] = (rand() * 2 - 1) * halfH;
    pz[i] = (rand() * 2 - 1) * halfD;
    speedScale[i] = 0.65 + rand() * 0.7;
    phase[i] = rand() * Math.PI * 2;
  }

  let realm = WEATHER_PRESETS[initialRealm] ? initialRealm : 'citadel';
  let curColorLab = srgbToOklab(hexToRgb01(WEATHER_PRESETS[realm].colorHex));
  const dummy = new THREE.Object3D();
  let clockSec = 0;

  function wrap(val, half) {
    if (val > half) return -half + ((val - half) % (half * 2));
    if (val < -half) return half - ((-half - val) % (half * 2));
    return val;
  }

  function setRealm(nextRealm) {
    if (WEATHER_PRESETS[nextRealm]) {
      realm = nextRealm;
    }
  }

  function step(dtMs, { ambientMotesCap = cap, centerX = 0, centerY = 4, centerZ = 0, reducedMotion = false, paused = false } = {}) {
    const preset = WEATHER_PRESETS[realm] || WEATHER_PRESETS.citadel;
    const count = Math.min(cap, Math.max(0, Math.floor(Number(ambientMotesCap) || 0)));
    mesh.count = reducedMotion ? Math.min(count, 4) : count;

    if (mesh.count === 0) return 0;

    const targetLab = srgbToOklab(hexToRgb01(preset.colorHex));
    const safeDtSec = !paused && Number.isFinite(dtMs) && dtMs > 0 ? Math.min(0.05, dtMs / 1000) : 0;

    if (reducedMotion) {
      curColorLab = targetLab;
      mat.opacity = 0.28;
    } else {
      mat.opacity = 0.48;
      if (safeDtSec > 0) {
        clockSec += safeDtSec;
        const alpha = 1 - Math.exp(-2.2 * safeDtSec);
        curColorLab = lerpOklab(curColorLab, targetLab, alpha);
      }
    }

    if (typeof mat.color?.set === 'function') {
      mat.color.set(rgb01ToHex(oklabToSrgb(curColorLab)));
    }

    for (let i = 0; i < mesh.count; i += 1) {
      if (!reducedMotion && safeDtSec > 0) {
        const sp = speedScale[i];
        const sway = Math.sin(clockSec * 0.9 + phase[i]) * 0.28;
        px[i] = wrap(px[i] + (preset.driftX * sp + sway) * safeDtSec, halfW);
        py[i] = wrap(py[i] + preset.driftY * sp * safeDtSec, halfH);
        pz[i] = wrap(pz[i] + preset.driftZ * sp * safeDtSec, halfD);
      }

      dummy.position.set(centerX + px[i], centerY + py[i], centerZ + pz[i]);
      const baseScale = preset.size / 0.11;
      const pulse = reducedMotion ? 1 : 0.8 + 0.25 * Math.sin(clockSec * 1.4 + phase[i]);
      dummy.scale.setScalar(baseScale * pulse);
      dummy.rotation.set(0, phase[i] + (reducedMotion ? 0 : clockSec * 0.6), 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
    return mesh.count;
  }

  return {
    mesh,
    setRealm,
    step,
    dispose() {
      scene.remove(mesh);
      geo.dispose();
      mat.dispose();
    },
  };
}
