// bridgebound/g165-proc-textures.mjs
// G165: Zero-Asset Seeded Tileable Procedural Texture Generator (Albedo / Roughness / Normal).
// Generates seamless toroidal multi-octave value noise surfaces for `citadel` (stone slabs),
// `frost` (crystalline ice grain), and `hollow` (weathered moss-stone) as plain Uint8ClampedArrays
// plus optional Three.js CanvasTexture / DataTexture helpers with explicit cache & dispose().

export const REALM_TEXTURE_PRESETS = Object.freeze({
  citadel: Object.freeze({ baseRgb: [96, 88, 76], accentRgb: [138, 124, 102], roughMin: 165, roughMax: 235, crackStrength: 0.35 }),
  frost: Object.freeze({ baseRgb: [152, 188, 212], accentRgb: [212, 236, 250], roughMin: 60, roughMax: 145, crackStrength: 0.28 }),
  hollow: Object.freeze({ baseRgb: [58, 52, 74], accentRgb: [86, 98, 92], roughMin: 175, roughMax: 245, crackStrength: 0.32 }),
});

/** Deterministic 2D integer hash returning `[0, 1)`. */
function hash2D(ix, iy, seed) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

/**
 * Periodically wrapped 2D value noise (`period` ensures seamless tile edges).
 */
export function tileableValueNoise(x, y, period, seed) {
  const p = Math.max(1, Math.floor(period));
  const ix0 = Math.floor(x);
  const iy0 = Math.floor(y);
  const fx = smoothstep(x - ix0);
  const fy = smoothstep(y - iy0);

  const wx0 = ((ix0 % p) + p) % p;
  const wy0 = ((iy0 % p) + p) % p;
  const wx1 = (wx0 + 1) % p;
  const wy1 = (wy0 + 1) % p;

  const v00 = hash2D(wx0, wy0, seed);
  const v10 = hash2D(wx1, wy0, seed);
  const v01 = hash2D(wx0, wy1, seed);
  const v11 = hash2D(wx1, wy1, seed);

  const i0 = v00 + (v10 - v00) * fx;
  const i1 = v01 + (v11 - v01) * fx;
  return i0 + (i1 - i0) * fy;
}

/** Multi-octave tileable fBm returning normalized height in `[0, 1]`. */
export function tileableFbm(u, v, basePeriod = 4, octaves = 4, seed = 1337) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = basePeriod;

  for (let o = 0; o < octaves; o += 1) {
    sum += tileableValueNoise(u * freq, v * freq, freq, seed + o * 101) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return norm > 0 ? sum / norm : 0.5;
}

/**
 * Synthesize seamless RGBA pixel maps (`albedo`, `roughness`, `normal`) for a Bridgebound realm.
 * Pure JS (works identically without DOM or WebGL).
 */
export function generateRealmTextureMaps(realm = 'citadel', { size = 128, seed = 2026 } = {}) {
  const safeSize = Math.min(256, Math.max(32, Math.floor(Number(size) || 128)));
  const preset = REALM_TEXTURE_PRESETS[realm] || REALM_TEXTURE_PRESETS.citadel;
  const count = safeSize * safeSize;

  const height = new Float32Array(count);
  const albedo = new Uint8ClampedArray(count * 4);
  const roughness = new Uint8ClampedArray(count * 4);
  const normal = new Uint8ClampedArray(count * 4);

  for (let y = 0; y < safeSize; y += 1) {
    const v = y / safeSize;
    for (let x = 0; x < safeSize; x += 1) {
      const u = x / safeSize;
      const base = tileableFbm(u, v, 4, 4, seed);
      // Subtle slab/mortar line accent for Citadel stone clarity.
      const mortar =
        realm === 'citadel'
          ? (Math.min(Math.abs(((u * 4) % 1) - 0.5), Math.abs(((v * 2) % 1) - 0.5)) > 0.47 ? -preset.crackStrength : 0)
          : 0;
      const ridge = Math.abs(tileableFbm(u + 0.13, v + 0.27, 6, 2, seed + 55) - 0.5) * 2;
      const h = Math.min(1, Math.max(0, base * 0.8 + ridge * 0.2 + mortar));
      const idx = y * safeSize + x;
      height[idx] = h;

      const p4 = idx * 4;
      const blend = h;
      albedo[p4] = Math.round(preset.baseRgb[0] + (preset.accentRgb[0] - preset.baseRgb[0]) * blend);
      albedo[p4 + 1] = Math.round(preset.baseRgb[1] + (preset.accentRgb[1] - preset.baseRgb[1]) * blend);
      albedo[p4 + 2] = Math.round(preset.baseRgb[2] + (preset.accentRgb[2] - preset.baseRgb[2]) * blend);
      albedo[p4 + 3] = 255;

      const rByte = Math.round(preset.roughMax - (preset.roughMax - preset.roughMin) * blend);
      roughness[p4] = rByte;
      roughness[p4 + 1] = rByte;
      roughness[p4 + 2] = rByte;
      roughness[p4 + 3] = 255;
    }
  }

  // Sobel tangent-space normal derivation with wrap-around neighbor sampling.
  const strength = 2.6;
  const at = (x, y) => height[((y + safeSize) % safeSize) * safeSize + ((x + safeSize) % safeSize)];
  for (let y = 0; y < safeSize; y += 1) {
    for (let x = 0; x < safeSize; x += 1) {
      const gx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) -
        (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
      const gy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) -
        (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
      const nx = -gx * strength;
      const ny = -gy * strength;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);

      const p4 = (y * safeSize + x) * 4;
      normal[p4] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      normal[p4 + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      normal[p4 + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      normal[p4 + 3] = 255;
    }
  }

  return { realm, size: safeSize, albedo, roughness, normal };
}

/**
 * Wrap generated RGBA pixel data in a repeating Three.js `DataTexture` with explicit disposal.
 */
export function createRealmTextureCache(THREE, { size = 128, seed = 2026 } = {}) {
  const cache = new Map();

  function buildDataTexture(rgba, texSize, isColor) {
    const tex = new THREE.DataTexture(rgba, texSize, texSize, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    if (isColor && 'SRGBColorSpace' in THREE) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    return tex;
  }

  return {
    get(realm = 'citadel') {
      const key = REALM_TEXTURE_PRESETS[realm] ? realm : 'citadel';
      if (cache.has(key)) return cache.get(key);
      const maps = generateRealmTextureMaps(key, { size, seed });
      const bundle = {
        map: buildDataTexture(maps.albedo, maps.size, true),
        roughnessMap: buildDataTexture(maps.roughness, maps.size, false),
        normalMap: buildDataTexture(maps.normal, maps.size, false),
      };
      cache.set(key, bundle);
      return bundle;
    },
    dispose() {
      for (const bundle of cache.values()) {
        bundle.map?.dispose?.();
        bundle.roughnessMap?.dispose?.();
        bundle.normalMap?.dispose?.();
      }
      cache.clear();
    },
  };
}
