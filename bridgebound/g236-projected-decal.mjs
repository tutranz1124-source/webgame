// bridgebound/g236-projected-decal.mjs
// G236: Projective Ground Decal & Polygon-Offset Safety Controller.
// Inspired by Three.js projective decal techniques (negative polygonOffset to avoid
// Z-fighting without floating off surfaces at grazing angles, bounded ring recycling,
// and reduced-motion static rendering) while pairing with G201 ground telegraphs.

import { computeTelegraphDecalState } from './g201-telegraph-decals.mjs';

/**
 * Compute polygon-offset and opacity settings for a ground-projected telegraph decal.
 * Uses negative `polygonOffsetFactor` so decals stay flush against bridge terrain.
 */
export function computeProjectedDecalSpec(input = {}) {
  const state = computeTelegraphDecalState(input);
  const offsetFactor = state.kind === 'safe_donut' ? -2.5 : -1.8;
  const offsetUnits = -1.5;

  return {
    id: state.id,
    kind: state.kind,
    progress: state.progress,
    remainingMs: state.remainingMs,
    inDodgeWindow: state.inDodgeWindow,
    strokeHex: state.strokeHex,
    dashArray: state.dashArray,
    symbol: state.symbol,
    opacity: state.fillOpacity,
    polygonOffset: true,
    polygonOffsetFactor: offsetFactor,
    polygonOffsetUnits: offsetUnits,
    pulseScale: state.showExpandPulse ? 1.04 : 1.0,
  };
}

/**
 * Create a bounded ring manager for projected ground decals with explicit `dispose()`.
 */
export function createProjectedDecalRing(THREE, scene, { capacity = 12, radius = 2.6 } = {}) {
  const cap = Math.min(24, Math.max(2, Math.floor(Number(capacity) || 12)));
  const hasThree = Boolean(THREE && typeof THREE.RingGeometry === 'function' && typeof THREE.MeshBasicMaterial === 'function');
  const slots = [];

  for (let i = 0; i < cap; i += 1) {
    const geo = hasThree ? new THREE.RingGeometry(radius * 0.65, radius, 28) : null;
    if (geo && typeof geo.rotateX === 'function') geo.rotateX(-Math.PI * 0.5);
    const mat = hasThree
      ? new THREE.MeshBasicMaterial({
          color: '#D55E00',
          transparent: true,
          opacity: 0,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1.8,
          polygonOffsetUnits: -1.5,
        })
      : null;
    const mesh = hasThree && typeof THREE.Mesh === 'function' ? new THREE.Mesh(geo, mat) : null;
    if (mesh && scene && typeof scene.add === 'function') {
      mesh.name = `g236-projected-decal-${i}`;
      mesh.visible = false;
      scene.add(mesh);
    }
    slots.push({ mesh, geo, mat, active: false, spec: null });
  }

  let cursor = 0;

  return {
    stamp(pos, decalInput = {}) {
      const slot = slots[cursor % cap];
      cursor = (cursor + 1) | 0;
      const spec = computeProjectedDecalSpec(decalInput);
      slot.spec = spec;
      slot.active = true;
      if (slot.mesh && slot.mat && pos) {
        slot.mesh.position.set(Number(pos.x) || 0, (Number(pos.y) || 0) + 0.03, Number(pos.z) || 0);
        slot.mesh.scale.setScalar(spec.pulseScale);
        slot.mat.color?.set?.(spec.strokeHex);
        slot.mat.opacity = spec.opacity;
        slot.mat.polygonOffsetFactor = spec.polygonOffsetFactor;
        slot.mat.polygonOffsetUnits = spec.polygonOffsetUnits;
        slot.mesh.visible = true;
      }
      return spec;
    },
    clearAll() {
      for (const s of slots) {
        s.active = false;
        s.spec = null;
        if (s.mesh) s.mesh.visible = false;
        if (s.mat) s.mat.opacity = 0;
      }
    },
    dispose() {
      for (const s of slots) {
        if (s.mesh && scene && typeof scene.remove === 'function') scene.remove(s.mesh);
        s.geo?.dispose?.();
        s.mat?.dispose?.();
      }
      slots.length = 0;
    },
  };
}
