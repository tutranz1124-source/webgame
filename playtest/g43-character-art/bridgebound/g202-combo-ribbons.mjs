// bridgebound/g202-combo-ribbons.mjs
// G202: Pooled 3D Ribbon-Arc VFX for Chained Reaction Targets & Relic Cascades.
// Reuses a fixed pool of TubeGeometry/Mesh segments with explicit `dispose()` so
// `thermal_shatter -> glacial_splinter` arcs read across the arena without leak drift.
// Distinct from MAX_HERO_HALO_LAYERS = 3; respects prefers-reduced-motion.

import { resolveCombatPalette } from './g111-accessibility-tokens.mjs';

const HEX6_RE = /^#?([0-9a-fA-F]{6})$/;

function safeHex(hex, fallback) {
  const s = String(hex || '').trim();
  return HEX6_RE.test(s) ? s : fallback;
}

/**
 * Create a pooled arc-ribbon controller connecting `(startPos -> endPos)` with an elevated midpoint.
 */
export function createComboRibbonPool(
  THREE,
  scene,
  { poolSize = 6, arcHeight = 2.4, radius = 0.09, lifeMs = 360, paletteMode = 'standard' } = {}
) {
  const cap = Math.min(16, Math.max(2, Math.floor(Number(poolSize) || 6)));
  const pal = resolveCombatPalette(paletteMode);
  const defaultColor = safeHex(pal.chill, '#56B4E9');

  const slots = [];
  for (let i = 0; i < cap; i += 1) {
    const geo = new THREE.CylinderGeometry(radius, radius, 1, 6, 1, true);
    geo.rotateX(Math.PI * 0.5);
    const mat = new THREE.MeshBasicMaterial({
      color: defaultColor,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `g202-combo-ribbon-${i}`;
    mesh.visible = false;
    scene.add(mesh);
    slots.push({
      mesh,
      geo,
      mat,
      active: false,
      ageMs: 0,
      maxLifeMs: lifeMs,
    });
  }

  let cursor = 0;

  function spawnArc(start, end, { colorHex = null, durationMs = lifeMs, reducedMotion = false } = {}) {
    if (reducedMotion || !start || !end) return false;
    const slot = slots[cursor % cap];
    cursor = (cursor + 1) | 0;

    const sx = Number(start.x) || 0;
    const sy = (Number(start.y) || 0.8) + 0.8;
    const sz = Number(start.z) || 0;
    const ex = Number(end.x) || 0;
    const ey = (Number(end.y) || 0.8) + 0.8;
    const ez = Number(end.z) || 0;

    const dx = ex - sx;
    const dy = ey - sy;
    const dz = ez - sz;
    const dist = Math.max(0.05, Math.hypot(dx, dy + arcHeight * 0.25, dz));

    slot.mesh.position.set(sx + dx * 0.5, sy + dy * 0.5 + arcHeight * 0.35, sz + dz * 0.5);
    slot.mesh.scale.set(1, 1, dist);
    if (typeof slot.mesh.lookAt === 'function') {
      slot.mesh.lookAt(ex, ey + arcHeight * 0.35, ez);
    }

    const col = safeHex(colorHex || defaultColor, defaultColor);
    slot.mat.color?.set?.(col);
    slot.mat.opacity = 0.88;
    slot.mesh.visible = true;
    slot.active = true;
    slot.ageMs = 0;
    slot.maxLifeMs = Math.max(120, Number(durationMs) || lifeMs);
    return true;
  }

  function step(dtMs, { paused = false, reducedMotion = false } = {}) {
    if (paused || !Number.isFinite(dtMs) || dtMs <= 0) return 0;
    let live = 0;
    for (let i = 0; i < slots.length; i += 1) {
      const s = slots[i];
      if (!s.active) continue;
      if (reducedMotion) {
        s.active = false;
        s.mesh.visible = false;
        s.mat.opacity = 0;
        continue;
      }
      s.ageMs += dtMs;
      if (s.ageMs >= s.maxLifeMs) {
        s.active = false;
        s.mesh.visible = false;
        s.mat.opacity = 0;
        continue;
      }
      const rem = 1 - s.ageMs / s.maxLifeMs;
      s.mat.opacity = Number((rem * rem * 0.88).toFixed(3));
      live += 1;
    }
    return live;
  }

  return {
    spawnArc,
    step,
    dispose() {
      for (const s of slots) {
        scene.remove(s.mesh);
        s.geo.dispose();
        s.mat.dispose();
      }
      slots.length = 0;
    },
  };
}
