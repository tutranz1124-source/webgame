// bridgebound/g16-pins/a/src/core/bridgebound-spatial-grid.ts
// G119: Zero-allocation Spatial Hash Grid & Telegraph Safe-Pocket / Overlap Resolver.
// Design references:
// - Altanis/spatial-hashgrid (TypeScript spatial hashgrid broadphase)
// - grumpypixel/SpatialHash-js (power-of-two cellShift bucketing)
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type HazardShapeKind =
  | 'guardianPulse'
  | 'guardianRing'
  | 'shrine'
  | 'caravan'
  | 'rift'
  | 'generic';

export interface SpatialHazardEntry {
  id: number;
  kind: HazardShapeKind;
  x: number;
  y: number;
  radius: number;
  /** Optional inner safe radius for annulus hazards (e.g., guardianRing). */
  innerRadius: number;
  /** Danger severity weight (0 = benign/friendly landmark like caravan ring). */
  severity: number;
}

export interface SafePocketResult {
  found: boolean;
  x: number;
  y: number;
  clearance: number;
  dangerScore: number;
  heroCurrentlySafe: boolean;
}

export interface TelegraphOverlapCluster {
  ids: number[];
  centerX: number;
  centerY: number;
  count: number;
}

export interface SpatialGrid {
  readonly cellShift: number;
  readonly cellSize: number;
  clear(): void;
  insert(entry: SpatialHazardEntry): number;
  queryCircle(x: number, y: number, radius: number, outIds: number[]): number;
  getEntry(handle: number): SpatialHazardEntry | null;
  getActiveCount(): number;
  pointDanger(x: number, y: number, entityRadius?: number): number;
  findSafestPocket(
    heroX: number,
    heroY: number,
    bounds: { minX: number; maxX: number; minY: number; maxY: number },
    options?: { entityRadius?: number; searchRadius?: number; rings?: number; directions?: number }
  ): SafePocketResult;
  detectTelegraphOverlaps(labelRadius?: number): TelegraphOverlapCluster[];
}

function packCellKey(cx: number, cy: number): number {
  return ((cx & 0xffff) << 16) | (cy & 0xffff);
}

/**
 * Create a reusable power-of-two spatial hash grid with bucket array pooling
 * and stamped query deduplication (avoids Set allocations inside hot ticks).
 */
export function createSpatialHazardGrid(cellShift = 6, maxEntries = 128): SpatialGrid {
  const shift = Math.min(10, Math.max(3, Math.floor(Number.isFinite(cellShift) ? cellShift : 6)));
  const cellSize = 1 << shift;
  const capacity = Math.min(1024, Math.max(16, Math.floor(Number.isFinite(maxEntries) ? maxEntries : 128)));

  /** Preallocated pool of hazard records to avoid per-frame object churn. */
  const entries: SpatialHazardEntry[] = Array.from({ length: capacity }, () => ({
    id: 0,
    kind: 'generic',
    x: 0,
    y: 0,
    radius: 0,
    innerRadius: 0,
    severity: 0,
  }));
  const queryStamps = new Uint32Array(capacity);
  let stampCounter = 1;
  let activeCount = 0;

  /** @type {Map<number, number[]>} */
  const buckets = new Map<number, number[]>();
  /** @type {number[]} */
  const usedKeys: number[] = [];

  function cellCoord(worldVal: number): number {
    return Math.floor(worldVal) >> shift;
  }

  function clear(): void {
    for (let i = 0; i < usedKeys.length; i += 1) {
      const list = buckets.get(usedKeys[i]);
      if (list) list.length = 0;
    }
    usedKeys.length = 0;
    activeCount = 0;
  }

  function insert(entry: SpatialHazardEntry): number {
    if (activeCount >= capacity) return -1;
    const handle = activeCount;
    activeCount += 1;

    const slot = entries[handle];
    slot.id = entry.id;
    slot.kind = entry.kind;
    slot.x = entry.x;
    slot.y = entry.y;
    slot.radius = Math.max(0, Number.isFinite(entry.radius) ? entry.radius : 0);
    slot.innerRadius = Math.max(
      0,
      Math.min(slot.radius, Number.isFinite(entry.innerRadius) ? entry.innerRadius : 0)
    );
    slot.severity = Math.max(0, Number.isFinite(entry.severity) ? entry.severity : 0);

    const minCx = cellCoord(slot.x - slot.radius);
    const maxCx = cellCoord(slot.x + slot.radius);
    const minCy = cellCoord(slot.y - slot.radius);
    const maxCy = cellCoord(slot.y + slot.radius);

    for (let cx = minCx; cx <= maxCx; cx += 1) {
      for (let cy = minCy; cy <= maxCy; cy += 1) {
        const key = packCellKey(cx, cy);
        let list = buckets.get(key);
        if (!list) {
          list = [];
          buckets.set(key, list);
        }
        if (list.length === 0) usedKeys.push(key);
        list.push(handle);
      }
    }
    return handle;
  }

  function nextStamp(): number {
    stampCounter = (stampCounter + 1) >>> 0;
    if (stampCounter === 0) {
      queryStamps.fill(0);
      stampCounter = 1;
    }
    return stampCounter;
  }

  function queryCircle(x: number, y: number, radius: number, outHandles: number[]): number {
    outHandles.length = 0;
    if (activeCount === 0) return 0;
    const r = Math.max(0, Number.isFinite(radius) ? radius : 0);
    const minCx = cellCoord(x - r);
    const maxCx = cellCoord(x + r);
    const minCy = cellCoord(y - r);
    const maxCy = cellCoord(y + r);
    const stamp = nextStamp();

    for (let cx = minCx; cx <= maxCx; cx += 1) {
      for (let cy = minCy; cy <= maxCy; cy += 1) {
        const list = buckets.get(packCellKey(cx, cy));
        if (!list || list.length === 0) continue;
        for (let i = 0; i < list.length; i += 1) {
          const handle = list[i];
          if (queryStamps[handle] === stamp) continue;
          queryStamps[handle] = stamp;

          const h = entries[handle];
          const dx = h.x - x;
          const dy = h.y - y;
          const sumR = h.radius + r;
          if (dx * dx + dy * dy <= sumR * sumR) {
            outHandles.push(handle);
          }
        }
      }
    }
    return outHandles.length;
  }

  const scratchHandles: number[] = [];

  function hazardSignedMargin(h: SpatialHazardEntry, px: number, py: number, entityRadius: number): number {
    const dist = Math.hypot(px - h.x, py - h.y);
    if (h.innerRadius > 0) {
      // Annulus hazard: safe either well inside the inner ring or well outside outer radius.
      const insideMargin = h.innerRadius - entityRadius - dist;
      const outsideMargin = dist - (h.radius + entityRadius);
      return Math.max(insideMargin, outsideMargin);
    }
    return dist - (h.radius + entityRadius);
  }

  function pointDanger(x: number, y: number, entityRadius = 10): number {
    const count = queryCircle(x, y, entityRadius, scratchHandles);
    let danger = 0;
    for (let i = 0; i < count; i += 1) {
      const h = entries[scratchHandles[i]];
      if (h.severity <= 0) continue;
      if (hazardSignedMargin(h, x, y, entityRadius) < 0) {
        danger += h.severity;
      }
    }
    return danger;
  }

  function evaluateClearance(x: number, y: number, entityRadius: number): number {
    if (activeCount === 0) return 9999;
    let minMargin = 9999;
    for (let i = 0; i < activeCount; i += 1) {
      const h = entries[i];
      if (h.severity <= 0) continue;
      const m = hazardSignedMargin(h, x, y, entityRadius);
      if (m < minMargin) minMargin = m;
    }
    return minMargin;
  }

  function findSafestPocket(
    heroX: number,
    heroY: number,
    bounds: { minX: number; maxX: number; minY: number; maxY: number },
    options?: { entityRadius?: number; searchRadius?: number; rings?: number; directions?: number }
  ): SafePocketResult {
    const entityRadius = Math.max(0, options?.entityRadius ?? 10);
    const searchRadius = Math.max(16, options?.searchRadius ?? 110);
    const rings = Math.min(4, Math.max(1, Math.floor(options?.rings ?? 3)));
    const directions = Math.min(16, Math.max(6, Math.floor(options?.directions ?? 12)));

    const heroDanger = pointDanger(heroX, heroY, entityRadius);
    const heroClearance = evaluateClearance(heroX, heroY, entityRadius);
    const heroCurrentlySafe = heroDanger <= 0;

    let bestX = heroX;
    let bestY = heroY;
    let bestDanger = heroDanger;
    let bestClearance = heroClearance;
    let bestDistSq = 0;

    for (let rIdx = 1; rIdx <= rings; rIdx += 1) {
      const dist = (searchRadius * rIdx) / rings;
      for (let dIdx = 0; dIdx < directions; dIdx += 1) {
        const angle = (Math.PI * 2 * dIdx) / directions;
        const cx = Math.min(bounds.maxX, Math.max(bounds.minX, heroX + Math.cos(angle) * dist));
        const cy = Math.min(bounds.maxY, Math.max(bounds.minY, heroY + Math.sin(angle) * dist));
        const dScore = pointDanger(cx, cy, entityRadius);
        const clr = evaluateClearance(cx, cy, entityRadius);
        const distSq = (cx - heroX) * (cx - heroX) + (cy - heroY) * (cy - heroY);

        const betterDanger = dScore < bestDanger;
        const sameDangerSafer = dScore === bestDanger && clr > bestClearance + 2;
        const tieCloser =
          dScore === bestDanger &&
          Math.abs(clr - bestClearance) <= 2 &&
          distSq < bestDistSq;

        if (betterDanger || sameDangerSafer || tieCloser) {
          bestX = cx;
          bestY = cy;
          bestDanger = dScore;
          bestClearance = clr;
          bestDistSq = distSq;
        }
      }
    }

    return {
      found: bestDanger <= 0,
      x: Math.round(bestX * 10) / 10,
      y: Math.round(bestY * 10) / 10,
      clearance: Math.round(bestClearance * 10) / 10,
      dangerScore: Number(bestDanger.toFixed(2)),
      heroCurrentlySafe,
    };
  }

  function detectTelegraphOverlaps(labelRadius = 42): TelegraphOverlapCluster[] {
    const r = Math.max(8, Number.isFinite(labelRadius) ? labelRadius : 42);
    const visited = new Uint8Array(activeCount);
    const clusters: TelegraphOverlapCluster[] = [];
    const localHits: number[] = [];

    for (let i = 0; i < activeCount; i += 1) {
      if (visited[i] !== 0) continue;
      const seed = entries[i];
      const hitCount = queryCircle(seed.x, seed.y, r, localHits);
      if (hitCount < 2) continue;

      const ids: number[] = [];
      let sumX = 0;
      let sumY = 0;
      for (let j = 0; j < hitCount; j += 1) {
        const hIdx = localHits[j];
        if (visited[hIdx] !== 0) continue;
        visited[hIdx] = 1;
        const item = entries[hIdx];
        ids.push(item.id);
        sumX += item.x;
        sumY += item.y;
      }

      if (ids.length >= 2) {
        clusters.push({
          ids,
          centerX: Math.round((sumX / ids.length) * 10) / 10,
          centerY: Math.round((sumY / ids.length) * 10) / 10,
          count: ids.length,
        });
      }
    }
    return clusters;
  }

  return {
    cellShift: shift,
    cellSize,
    clear,
    insert,
    queryCircle,
    getEntry(handle: number) {
      return handle >= 0 && handle < activeCount ? entries[handle] : null;
    },
    getActiveCount() {
      return activeCount;
    },
    pointDanger,
    findSafestPocket,
    detectTelegraphOverlaps,
  };
}
