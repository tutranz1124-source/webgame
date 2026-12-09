// Presentation-only batch: simulation owns membership and coordinates.
// One material per batch, shared geometry/material ownership stays with caller.
export function createSphereBatch({THREE, scene, geometry, material, height, size, initialCapacity = 16}) {
  if (!Number.isSafeInteger(initialCapacity) || initialCapacity < 1) throw new RangeError('Invalid batch capacity');
  let mesh = null, capacity = 0;
  const matrix = new THREE.Matrix4();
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
    sync(items) {
      const count = items.length;
      if (!count) { this.clear(); return; }
      reserve(count);
      matrix.makeScale(size, size, size);
      for (let i = 0; i < count; i++) {
        const item = items[i];
        matrix.setPosition(item.x, height, item.y);
        mesh.setMatrixAt(i, matrix);
      }
      mesh.count = count;
      mesh.visible = true;
      mesh.instanceMatrix.needsUpdate = true;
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
