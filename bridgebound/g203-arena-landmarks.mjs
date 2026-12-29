// bridgebound/g203-arena-landmarks.mjs
// G203: Deterministic Realm Arena Landmarks & Depth-Parallax Obelisk Layer.
// Places background flanking obelisks outside the combat camera cone (z beyond corridor
// with subtle parallax drift) so arenas feel grounded without blocking player sightlines.
// Zero Math.random(); respects prefers-reduced-motion and G130 quality tiers; full dispose().

export const LANDMARK_THEMES = Object.freeze({
  citadel: Object.freeze({ stoneHex: '#3b3630', runeHex: '#e69f00', countPerSide: 3, offsetZ: 13.5 }),
  frost: Object.freeze({ stoneHex: '#4f6d82', runeHex: '#56b4e9', countPerSide: 3, offsetZ: 14.5 }),
  hollow: Object.freeze({ stoneHex: '#2f293d', runeHex: '#cc79a7', countPerSide: 3, offsetZ: 14.0 }),
});

/**
 * Compute deterministic obelisk placements along both flanks of the bridge.
 */
export function computeArenaLandmarks({
  realm = 'citadel',
  spanX = 32,
  corridorClearanceZ = 8.0,
} = {}) {
  const theme = LANDMARK_THEMES[realm] || LANDMARK_THEMES.citadel;
  const zPos = Math.max(theme.offsetZ, corridorClearanceZ + 5.0);
  const n = theme.countPerSide;
  const step = spanX / Math.max(1, n);
  const items = [];

  for (let i = 0; i < n; i += 1) {
    const x = Number((-spanX * 0.5 + (i + 0.5) * step).toFixed(2));
    const height = Number((3.6 + ((i * 1.15) % 1.8)).toFixed(2));
    items.push({ x, y: 0, z: -zPos, height, side: -1 });
    items.push({ x, y: 0, z: zPos, height: Number((height * 0.92).toFixed(2)), side: 1 });
  }

  return { realm: LANDMARK_THEMES[realm] ? realm : 'citadel', theme, items };
}

/**
 * Create a single-draw-call InstancedMesh landmark layer with parallax camera shift.
 */
export function createArenaLandmarkLayer(
  THREE,
  scene,
  { initialRealm = 'citadel', spanX = 32, corridorClearanceZ = 8.0 } = {}
) {
  let layout = computeArenaLandmarks({ realm: initialRealm, spanX, corridorClearanceZ });
  const total = layout.items.length;

  const geo = new THREE.BoxGeometry(1.15, 1.0, 1.15);
  const mat = new THREE.MeshStandardMaterial({
    color: layout.theme.stoneHex,
    roughness: 0.9,
    metalness: 0.08,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, total);
  mesh.name = 'g203-arena-landmarks';
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  scene.add(mesh);

  const dummy = new THREE.Object3D();

  function applyLayout(visibleCount, parallaxX = 0, parallaxZ = 0) {
    const count = Math.min(total, Math.max(0, visibleCount));
    mesh.count = count;
    for (let i = 0; i < count; i += 1) {
      const it = layout.items[i];
      dummy.position.set(it.x + parallaxX, it.height * 0.5, it.z + parallaxZ);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, it.height, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  applyLayout(total, 0, 0);

  return {
    mesh,
    setRealm(nextRealm) {
      layout = computeArenaLandmarks({ realm: nextRealm, spanX, corridorClearanceZ });
      mat.color?.set?.(layout.theme.stoneHex);
      applyLayout(layout.items.length, 0, 0);
    },
    update({ cameraX = 0, cameraZ = 0, qualityTierId = 'ultra', reducedMotion = false } = {}) {
      const cap =
        qualityTierId === 'saver'
          ? 2
          : qualityTierId === 'balanced'
            ? Math.min(4, total)
            : total;
      const factor = reducedMotion ? 0 : 0.08;
      applyLayout(cap, -cameraX * factor, -cameraZ * factor * 0.5);
    },
    dispose() {
      scene.remove(mesh);
      geo.dispose();
      mat.dispose();
    },
  };
}
