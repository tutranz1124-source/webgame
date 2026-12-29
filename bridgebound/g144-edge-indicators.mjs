// bridgebound/g144-edge-indicators.mjs
// G144: Off-Screen Threat & POI Viewport Edge-Indicator Projector.
// Projects off-frustum entities onto a safe-area-inset perimeter rectangle with
// angular-sector decluttering, priority sorting, and Okabe-Ito shape/symbol redundancy.

import { formatTelegraphSignifier } from './g111-accessibility-tokens.mjs';

const PRIORITY_BY_KIND = Object.freeze({
  boss: 100,
  shrine: 85,
  elite: 78,
  caravan: 72,
  rift: 64,
  pulse: 56,
  ring: 52,
  melee: 48,
});

function signifierKindFor(entityKind) {
  if (entityKind === 'boss' || entityKind === 'elite') return 'melee';
  if (entityKind === 'shrine' || entityKind === 'caravan' || entityKind === 'rift' || entityKind === 'ring' || entityKind === 'pulse') {
    return entityKind;
  }
  return 'pulse';
}

function normalizeAngleDiff(a, b) {
  let diff = a - b;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff);
}

/**
 * Project a single screen-space point `(screenX, screenY)` (or NDC-converted coordinate)
 * onto the inset viewport border when it falls outside visible bounds.
 * Returns `null` when the entity is already inside the viewport.
 */
export function projectPointToViewportEdge(
  screenX,
  screenY,
  viewportW,
  viewportH,
  { marginTop = 58, marginBottom = 42, marginSide = 32 } = {}
) {
  const w = Math.max(64, Number(viewportW) || 1280);
  const h = Math.max(64, Number(viewportH) || 720);
  const left = Math.min(w * 0.4, Math.max(0, Number(marginSide) || 0));
  const right = Math.max(left + 16, w - left);
  const top = Math.min(h * 0.4, Math.max(0, Number(marginTop) || 0));
  const bottom = Math.max(top + 16, h - Math.max(0, Number(marginBottom) || 0));

  // Already comfortably inside the viewport.
  if (screenX >= left && screenX <= right && screenY >= top && screenY <= bottom) {
    return null;
  }

  const cx = (left + right) * 0.5;
  const cy = (top + bottom) * 0.5;
  const dx = screenX - cx;
  const dy = screenY - cy;

  // Degenerate center safeguard.
  if (Math.abs(dx) < 0.0001 && Math.abs(dy) < 0.0001) {
    return null;
  }

  // Exact ray-AABB intersection from box center `(cx, cy)` to inset edges.
  const halfW = (right - left) * 0.5;
  const halfH = (bottom - top) * 0.5;
  const tx = Math.abs(dx) > 0.0001 ? halfW / Math.abs(dx) : Infinity;
  const ty = Math.abs(dy) > 0.0001 ? halfH / Math.abs(dy) : Infinity;
  const t = Math.min(tx, ty);

  const edgeX = Math.min(right, Math.max(left, cx + dx * t));
  const edgeY = Math.min(bottom, Math.max(top, cy + dy * t));
  const distPx = Math.hypot(dx, dy);
  const edgeDistPx = Math.hypot(edgeX - cx, edgeY - cy);
  const overflowPx = Math.max(0, distPx - edgeDistPx);

  return {
    x: Number(edgeX.toFixed(1)),
    y: Number(edgeY.toFixed(1)),
    angleRad: Number(Math.atan2(dy, dx).toFixed(4)),
    overflowPx: Math.round(overflowPx),
  };
}

/**
 * Project, prioritize, and angular-declutter off-screen entity markers.
 * Each returned item contains color + shape + symbol + label from `g111-accessibility-tokens.mjs`.
 */
export function computeEdgeIndicators(
  entities,
  viewportW,
  viewportH,
  {
    paletteMode = 'standard',
    marginTop = 58,
    marginBottom = 42,
    marginSide = 32,
    maxVisible = 8,
    clusterAngleRad = 0.22,
    maxFadeDistPx = 1200,
    reducedMotion = false,
  } = {}
) {
  if (!Array.isArray(entities) || entities.length === 0) return [];

  const projected = [];
  for (let i = 0; i < entities.length; i += 1) {
    const e = entities[i];
    if (!e || !Number.isFinite(e.screenX) || !Number.isFinite(e.screenY)) continue;

    // Entities behind the camera (`behindCamera: true`) invert direction so arrows point backward accurately.
    const sx = e.behindCamera ? viewportW - e.screenX : e.screenX;
    const sy = e.behindCamera ? viewportH - e.screenY : e.screenY;

    const hit = projectPointToViewportEdge(sx, sy, viewportW, viewportH, {
      marginTop,
      marginBottom,
      marginSide,
    });
    if (!hit) continue;

    const kind = typeof e.kind === 'string' ? e.kind : 'elite';
    const basePriority = PRIORITY_BY_KIND[kind] ?? 40;
    const sig = formatTelegraphSignifier(signifierKindFor(kind), paletteMode);
    const fadeRatio = Math.min(1, hit.overflowPx / Math.max(100, maxFadeDistPx));
    const opacity = Number((1 - fadeRatio * 0.55).toFixed(2));
    const scale = reducedMotion ? 1 : Number((1 - fadeRatio * 0.2).toFixed(2));

    projected.push({
      id: e.id ?? i,
      kind,
      priority: basePriority + (Number.isFinite(e.priorityBonus) ? e.priorityBonus : 0),
      x: hit.x,
      y: hit.y,
      angleRad: hit.angleRad,
      overflowPx: hit.overflowPx,
      opacity,
      scale,
      hex: sig.hex,
      shape: sig.shape,
      symbol: sig.symbol,
      label: typeof e.label === 'string' && e.label.trim() ? e.label.trim().slice(0, 16) : sig.label,
      clusterCount: 1,
    });
  }

  projected.sort((a, b) => b.priority - a.priority || a.overflowPx - b.overflowPx);

  // Angular-sector clustering avoids overlapping pills on crowded mobile edges.
  const kept = [];
  for (let i = 0; i < projected.length; i += 1) {
    const candidate = projected[i];
    let merged = false;
    for (let j = 0; j < kept.length; j += 1) {
      if (normalizeAngleDiff(candidate.angleRad, kept[j].angleRad) <= clusterAngleRad) {
        kept[j].clusterCount += 1;
        merged = true;
        break;
      }
    }
    if (!merged && kept.length < Math.max(1, maxVisible)) {
      kept.push(candidate);
    }
  }

  return kept;
}
