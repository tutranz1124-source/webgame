// Experimental renderer-only bounds. Review whenever creature topology changes.
// Generous world-space radii include stretched limbs, hit displacement and scale.
const radii = Object.freeze({enemy:160,biter:160,intern:160,reject:220});
export function createCreatureVisibility({THREE, enabled=false}) {
  const projection = new THREE.Matrix4(), frustum = new THREE.Frustum(), sphere = new THREE.Sphere();
  let ready = false;
  const stale = new WeakSet();
  return {
    updateCamera(camera) {
      if (!enabled) return;
      camera.updateMatrixWorld();
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projection);
      ready = frustum.planes.every(p=>Number.isFinite(p.constant)&&Number.isFinite(p.normal.x)&&Number.isFinite(p.normal.y)&&Number.isFinite(p.normal.z));
    },
    shouldPose(kind,x,z) {
      const radius = Object.hasOwn(radii,kind) ? radii[kind] : undefined;
      if (!enabled || !ready || radius === undefined || !Number.isFinite(x) || !Number.isFinite(z)) return true;
      sphere.center.set(x,30,z); sphere.radius=radius;
      return frustum.intersectsSphere(sphere);
    },
    skip(actor) {
      stale.add(actor);
      actor.root.visible=false;
      actor.feet=null;
    },
    consumeStale(actor) {
      return stale.delete(actor);
    }
  };
}
