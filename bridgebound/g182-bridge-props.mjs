// bridgebound/g182-bridge-props.mjs
// G182: Deterministic Single-Batch InstancedMesh Side-Parapet Bridge Props & Sightline Guard.
// Places subtle atmospheric landmarks strictly OUTSIDE the playable combat corridor
// (`|z| >= corridorHalfWidth + clearance`) and away from the center camera sightline cone
// so visual richness improves depth without obscuring enemy telegraphs or hazards.
// Distinct from MAX_HERO_HALO_LAYERS = 3; zero Math.random(); full GPU dispose().

export const PROP_PRESETS = Object.freeze({
  citadel: Object.freeze({ baseHex: '#4f4a44', glowHex: '#ff9d42', pillarHeight: 1.45, spacing: 5.5 }),
  frost: Object.freeze({ baseHex: '#7d9db5', glowHex: '#7fd4ff', pillarHeight: 1.25, spacing: 6.0 }),
  hollow: Object.freeze({ baseHex: '#3f3852', glowHex: '#b784ff', pillarHeight: 1.55, spacing: 5.8 }),
});

/**
 * Pure deterministic layout generator returning parapet prop coordinates verified
 * to clear the playable corridor by at least `clearance`.
 */
export function computeBridgePropLayout({
  realm = 'citadel',
  bridgeHalfLength = 18,
  corridorHalfWidth = 5.5,
  clearance = 1.6,
  maxPairs = 8,
} = {}) {
  const preset = PROP_PRESETS[realm] || PROP_PRESETS.citadel;
  const safeHalfLen = Math.max(4, Number.isFinite(bridgeHalfLength) ? bridgeHalfLength : 18);
  const sideZ = Math.max(2, Number(corridorHalfWidth) || 5.5) + Math.max(0.8, Number(clearance) || 1.6);
  const spacing = Math.max(2.5, preset.spacing);
  const pairs = Math.min(Math.max(1, Math.floor(maxPairs)), Math.floor((safeHalfLen * 2) / spacing));

  const positions = [];
  const startX = -((pairs - 1) * spacing) * 0.5;
  for (let i = 0; i < pairs; i += 1) {
    const x = Number((startX + i * spacing).toFixed(2));
    positions.push({ x, y: 0, z: Number((-sideZ).toFixed(2)), side: -1, index: i * 2 });
    positions.push({ x, y: 0, z: Number(sideZ.toFixed(2)), side: 1, index: i * 2 + 1 });
  }
  return { realm: PROP_PRESETS[realm] ? realm : 'citadel', sideZ, positions, preset };
}

/**
 * Create a 2-draw-call pooled InstancedMesh prop set (base pedestals + emissive caps/flames).
 * Dynamically trims visible instances under G130 quality governor `saver` mode and freezes
 * gentle <= 0.5 Hz flicker cleanly under `prefers-reduced-motion: reduce`.
 */
export function createBridgePropLayer(
  THREE,
  scene,
  {
    initialRealm = 'citadel',
    bridgeHalfLength = 18,
    corridorHalfWidth = 5.5,
    clearance = 1.6,
    maxPairs = 8,
  } = {}
) {
  const maxCount = Math.max(2, Math.floor(maxPairs) * 2);
  const baseGeo = new THREE.CylinderGeometry(0.28, 0.38, 1.0, 6);
  const baseMat = new THREE.MeshStandardMaterial({
    color: PROP_PRESETS[initialRealm]?.baseHex ?? '#4f4a44',
    roughness: 0.85,
    metalness: 0.12,
  });
  const baseMesh = new THREE.InstancedMesh(baseGeo, baseMat, maxCount);
  baseMesh.name = 'g182-bridge-props-base';
  baseMesh.matrixAutoUpdate = false;
  baseMesh.frustumCulled = false;

  const glowGeo = new THREE.OctahedronGeometry(0.22, 0);
  const glowMat = new THREE.MeshBasicMaterial({
    color: PROP_PRESETS[initialRealm]?.glowHex ?? '#ff9d42',
    transparent: true,
    opacity: 0.86,
  });
  const glowMesh = new THREE.InstancedMesh(glowGeo, glowMat, maxCount);
  glowMesh.name = 'g182-bridge-props-glow';
  glowMesh.matrixAutoUpdate = false;
  glowMesh.frustumCulled = false;

  scene.add(baseMesh);
  scene.add(glowMesh);

  let realm = PROP_PRESETS[initialRealm] ? initialRealm : 'citadel';
  let layout = computeBridgePropLayout({ realm, bridgeHalfLength, corridorHalfWidth, clearance, maxPairs });
  const dummy = new THREE.Object3D();
  let clockSec = 0;

  function applyMatrices(visibleCount, { reducedMotion = false } = {}) {
    const count = Math.min(layout.positions.length, Math.max(0, visibleCount));
    baseMesh.count = count;
    glowMesh.count = count;

    const h = layout.preset.pillarHeight;
    for (let i = 0; i < count; i += 1) {
      const p = layout.positions[i];
      dummy.position.set(p.x, h * 0.5, p.z);
      dummy.rotation.set(0, (i * 0.7854), 0);
      dummy.scale.set(1, h, 1);
      dummy.updateMatrix();
      baseMesh.setMatrixAt(i, dummy.matrix);

      // Gentle <= 0.45 Hz breathing pulse (well below WCAG 2.3.1 3 Hz ceiling).
      const pulse = reducedMotion ? 1.0 : 0.9 + 0.14 * Math.sin(clockSec * 2.8 + i * 1.3);
      dummy.position.set(p.x, h + 0.34, p.z);
      dummy.rotation.set(0, reducedMotion ? 0 : clockSec * 0.5 + i, 0);
      dummy.scale.setScalar(pulse);
      dummy.updateMatrix();
      glowMesh.setMatrixAt(i, dummy.matrix);
    }

    baseMesh.instanceMatrix.needsUpdate = true;
    glowMesh.instanceMatrix.needsUpdate = true;
  }

  function setRealm(nextRealm) {
    if (!PROP_PRESETS[nextRealm]) return;
    realm = nextRealm;
    layout = computeBridgePropLayout({ realm, bridgeHalfLength, corridorHalfWidth, clearance, maxPairs });
    baseMat.color?.set?.(layout.preset.baseHex);
    glowMat.color?.set?.(layout.preset.glowHex);
    applyMatrices(layout.positions.length, { reducedMotion: true });
  }

  function step(dtMs, { qualityTierId = 'ultra', reducedMotion = false, paused = false } = {}) {
    const visibleCap =
      qualityTierId === 'saver'
        ? Math.min(4, layout.positions.length)
        : qualityTierId === 'balanced'
          ? Math.min(10, layout.positions.length)
          : layout.positions.length;

    if (!paused && !reducedMotion && Number.isFinite(dtMs) && dtMs > 0) {
      clockSec += Math.min(0.1, dtMs / 1000);
    }
    applyMatrices(visibleCap, { reducedMotion });
    return visibleCap;
  }

  applyMatrices(layout.positions.length, { reducedMotion: true });

  return {
    baseMesh,
    glowMesh,
    getLayout: () => layout,
    setRealm,
    step,
    dispose() {
      scene.remove(baseMesh);
      scene.remove(glowMesh);
      baseGeo.dispose();
      baseMat.dispose();
      glowGeo.dispose();
      glowMat.dispose();
    },
  };
}
