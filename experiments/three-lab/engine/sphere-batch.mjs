// Presentation-only batch: simulation owns membership and coordinates.
// One material per batch, shared geometry/material ownership stays with caller.
export function createSphereBatch({THREE, scene, geometry, material, height, size, initialCapacity = 16}) {
  if (!Number.isSafeInteger(initialCapacity) || initialCapacity < 1) throw new RangeError('Invalid batch capacity');
  let mesh = null, capacity = 0;
  const matrix = new THREE.Matrix4(), visibleIndices = [];
  function reserve(count) {
    if (count <= capacity) return;
    let next = capacity || initialCapacity;
    while (next < count) next *= 2;
    const replacement = new THREE.InstancedMesh(geometry, material, next);
    replacement.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Moving instances would otherwise require updating cached bounds.
    replacement.frustumCulled = false;
    replacement.count = 0;
    replacement.visible = false;
    scene.add(replacement);
    if (mesh) { scene.remove(mesh); mesh.dispose(); }
    mesh = replacement;
    capacity = next;
  }
  return {
    sync(items, isVisible) {
      // Compact only presentation indices; never mutate the simulation array.
      let count = items.length;
      if (isVisible) {
        visibleIndices.length = 0;
        for (let i = 0; i < count; i++) {
          const item = items[i];
          if (isVisible(item.x, height, item.y, size)) visibleIndices.push(i);
        }
        count = visibleIndices.length;
      }
      if (!count) { this.clear(); return 0; }
      reserve(count);
      matrix.makeScale(size, size, size);
      for (let i = 0; i < count; i++) {
        const item = items[isVisible ? visibleIndices[i] : i];
        matrix.setPosition(item.x, height, item.y);
        mesh.setMatrixAt(i, matrix);
      }
      mesh.count = count;
      mesh.visible = true;
      mesh.instanceMatrix.needsUpdate = true;
      return count;
    },
    clear() {
      if (mesh) { mesh.count = 0; mesh.visible = false; }
    },
    dispose() {
      if (mesh) { scene.remove(mesh); mesh.dispose(); }
      mesh = null;
      capacity = 0;
    }
  };
}
