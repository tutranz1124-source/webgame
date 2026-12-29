// bridgebound/g128-instanced-fx.mjs
// G128: Single-Draw-Call Three.js InstancedMesh Burst Spark & Reaction Mote Pool.
// Design references:
// - Utsubo (Sep 2026) "100 Three.js Tips That Actually Improve Performance"
// - hontran.dev (Jun 2026) & metadesignsolutions.com (Oct 2026) draw-call batching guides:
//   InstancedMesh (1 draw call), matrixAutoUpdate = false, DPR <= 2, zero per-frame allocations,
//   and explicit GPU resource dispose(). Separate from MAX_HERO_HALO_LAYERS = 3.

/** Recommended renderer pixel ratio cap (saves 4x-9x fill-rate on HiDPI screens). */
export function getSafePixelRatio(devicePixelRatio = 1, cap = 2) {
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.min(Math.max(1, cap), dpr);
}

/**
 * Create a single-draw-call pooled InstancedMesh particle emitter.
 * All scratch math objects (`Object3D`, `Color`) are allocated once at creation time.
 */
export function createInstancedSparkPool(THREE, scene, { maxParticles = 96, size = 0.14 } = {}) {
  const capacity = Math.min(256, Math.max(16, Math.floor(Number(maxParticles) || 96)));
  const geo = new THREE.OctahedronGeometry(size, 0);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, capacity);
  mesh.name = 'g128-instanced-spark-pool';
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);

  // Preallocated SoA buffers (zero GC per frame)
  const px = new Float32Array(capacity);
  const py = new Float32Array(capacity);
  const pz = new Float32Array(capacity);
  const vx = new Float32Array(capacity);
  const vy = new Float32Array(capacity);
  const vz = new Float32Array(capacity);
  const ageMs = new Float32Array(capacity);
  const lifeMs = new Float32Array(capacity);
  const active = new Uint8Array(capacity);

  const scratchDummy = new THREE.Object3D();
  const scratchColor = new THREE.Color();
  let cursor = 0;
  let dirty = false;

  /** Deterministic seeded golden-angle fan directions (zero Math.random calls). */
  function spawnBurst(x, y, z, { count = 8, colorHex = 0xffd166, speed = 3.2, life = 380, seedOffset = 0, reducedMotion = false } = {}) {
    const emitCount = reducedMotion ? Math.min(2, count) : Math.min(16, Math.max(1, count));
    scratchColor.setHex(colorHex);

    for (let i = 0; i < emitCount; i += 1) {
      const idx = cursor % capacity;
      cursor = (cursor + 1) | 0;

      const angle = ((i + seedOffset) * 2.399963229728653) % (Math.PI * 2); // Golden angle
      const upBias = 0.65 + ((i % 3) * 0.3);
      const radialSpeed = reducedMotion ? 0 : speed * (0.7 + ((i % 4) * 0.12));

      px[idx] = x;
      py[idx] = y;
      pz[idx] = z;
      vx[idx] = Math.cos(angle) * radialSpeed;
      vy[idx] = reducedMotion ? 0 : speed * upBias;
      vz[idx] = Math.sin(angle) * radialSpeed;
      ageMs[idx] = 0;
      lifeMs[idx] = reducedMotion ? Math.min(220, life) : life;
      active[idx] = 1;

      if (typeof mesh.setColorAt === 'function') {
        mesh.setColorAt(idx, scratchColor);
      }
      dirty = true;
    }

    if (dirty && mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
  }

  function step(dtMs) {
    if (!Number.isFinite(dtMs) || dtMs <= 0) return 0;
    const dtSec = Math.min(0.05, dtMs / 1000);
    let maxActiveIdx = -1;
    let liveCount = 0;

    for (let i = 0; i < capacity; i += 1) {
      if (active[i] === 0) continue;
      const nextAge = ageMs[i] + dtMs;
      if (nextAge >= lifeMs[i]) {
        active[i] = 0;
        scratchDummy.scale.setScalar(0);
        scratchDummy.updateMatrix();
        mesh.setMatrixAt(i, scratchDummy.matrix);
        dirty = true;
        continue;
      }

      ageMs[i] = nextAge;
      px[i] += vx[i] * dtSec;
      py[i] += vy[i] * dtSec;
      pz[i] += vz[i] * dtSec;
      vy[i] -= 7.5 * dtSec; // Crisp gravity arc

      const t = nextAge / lifeMs[i];
      const scale = Math.max(0.01, 1 - t);
      scratchDummy.position.set(px[i], py[i], pz[i]);
      scratchDummy.rotation.set(t * 4, t * 5, 0);
      scratchDummy.scale.setScalar(scale);
      scratchDummy.updateMatrix();
      mesh.setMatrixAt(i, scratchDummy.matrix);

      maxActiveIdx = i;
      liveCount += 1;
      dirty = true;
    }

    mesh.count = maxActiveIdx >= 0 ? maxActiveIdx + 1 : 0;
    if (dirty) {
      mesh.instanceMatrix.needsUpdate = true;
      dirty = false;
    }
    return liveCount;
  }

  return {
    mesh,
    spawnBurst,
    step,
    clear() {
      active.fill(0);
      mesh.count = 0;
      dirty = false;
    },
    dispose() {
      scene.remove(mesh);
      geo.dispose();
      mat.dispose();
    },
  };
}
