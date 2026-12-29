// bridgebound/g230-ward-ring.mjs
// G230: Pooled Cleanse-Ward Shield Aura & Radial Remaining-Time Indicator.
// Pairs G105A's 2500ms post-cleanse immunity window with a lightweight Three.js
// ring mesh (respecting reducedMotion & dispose()) plus an accessible SVG arc readout.

import { resolveCombatPalette } from './g111-accessibility-tokens.mjs';

const RING_R = 14;
const RING_CIRC = 2 * Math.PI * RING_R;

function escapeXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Build an accessible inline SVG ward ring for active cleanse immunity (`remainingMs`).
 */
export function buildWardRingSvg({
  remainingMs = 0,
  totalMs = 2500,
  sizePx = 36,
  paletteMode = 'standard',
} = {}) {
  const pal = resolveCombatPalette(paletteMode);
  const total = Math.max(100, Number(totalMs) || 2500);
  const rem = Math.max(0, Number(remainingMs) || 0);
  const ratio = Math.min(1, rem / total);
  const size = Math.min(72, Math.max(24, Math.round(Number(sizePx) || 36)));
  const offset = (RING_CIRC * (1 - ratio)).toFixed(2);
  const sec = (rem / 1000).toFixed(1);
  const active = rem > 0;
  const stroke = active ? pal.ward : '#485e72';

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="${size}" height="${size}" ` +
    `role="img" aria-label="${active ? `Ward ${sec}s remaining` : 'Ward inactive'}">` +
    `<title>${active ? `Ward ${sec}s` : 'Ward Ready'}</title>` +
    `<circle cx="18" cy="18" r="${RING_R}" fill="#0e161f" stroke="#2c3e50" stroke-width="3"/>` +
    `<circle cx="18" cy="18" r="${RING_R}" fill="none" stroke="${stroke}" stroke-width="3" ` +
    `stroke-dasharray="${RING_CIRC.toFixed(2)}" stroke-dashoffset="${offset}" transform="rotate(-90 18 18)"/>` +
    `<text x="18" y="22" text-anchor="middle" font-size="9" font-weight="800" fill="#eef4f8">${active ? `${sec}s` : '⛨'}</text>` +
    `</svg>`
  );
}

/**
 * Create a lightweight Three.js hero ward ring mesh with `reducedMotion` and `dispose()`.
 */
export function createWardAuraMesh(THREE, scene, { paletteMode = 'standard', radius = 1.25 } = {}) {
  const pal = resolveCombatPalette(paletteMode);
  const hasThree = Boolean(THREE && typeof THREE.TorusGeometry === 'function' && typeof THREE.MeshBasicMaterial === 'function');
  const geo = hasThree ? new THREE.TorusGeometry(radius, 0.05, 8, 32) : null;
  if (geo && typeof geo.rotateX === 'function') geo.rotateX(Math.PI * 0.5);

  const mat = hasThree
    ? new THREE.MeshBasicMaterial({
        color: pal.ward,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    : null;
  const mesh = hasThree && typeof THREE.Mesh === 'function' ? new THREE.Mesh(geo, mat) : null;

  if (mesh && scene && typeof scene.add === 'function') {
    mesh.name = 'g230-hero-ward-ring';
    mesh.visible = false;
    scene.add(mesh);
  }

  return {
    mesh,
    update({ remainingMs = 0, totalMs = 2500, heroPos = null, reducedMotion = false, clockSec = 0 } = {}) {
      if (!mesh || !mat) return false;
      const rem = Math.max(0, Number(remainingMs) || 0);
      if (rem <= 0) {
        mesh.visible = false;
        mat.opacity = 0;
        return false;
      }
      const ratio = Math.min(1, rem / Math.max(100, Number(totalMs) || 2500));
      if (heroPos) {
        mesh.position.set(Number(heroPos.x) || 0, (Number(heroPos.y) || 0) + 0.18, Number(heroPos.z) || 0);
      }
      const pulse = reducedMotion ? 1 : 0.94 + 0.06 * Math.sin(clockSec * 5);
      mesh.scale.setScalar(pulse);
      mat.opacity = Number((0.25 + ratio * 0.55).toFixed(3));
      mesh.visible = true;
      return true;
    },
    dispose() {
      if (mesh && scene && typeof scene.remove === 'function') scene.remove(mesh);
      geo?.dispose?.();
      mat?.dispose?.();
    },
  };
}
