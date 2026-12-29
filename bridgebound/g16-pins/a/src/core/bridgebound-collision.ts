// bridgebound/g16-pins/a/src/core/bridgebound-collision.ts
// G154: Continuous Swept Circle-vs-Circle CCD, Slide Response & Melee Arc Geometry.
// Prevents fast dashes or ravager lunges from tunneling through narrow hazards or targets.
// Design reference:
// - Unity Sweep-based Continuous Collision Detection (TOI linear sweep):
//   https://docs.unity.com/en-us/engine/6000.0/manual/physics-section/physics-overview/collision-section/collision-detection/continuous/sweep-based-ccd
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export interface SweptHitResult {
  hit: boolean;
  /** Normalized Time-Of-Impact in `[0, 1]` along the displacement step (0 = initially overlapping). */
  t: number;
  /** Unit surface normal pointing from circle B toward circle A at impact. */
  normalX: number;
  normalY: number;
  contactX: number;
  contactY: number;
}

export interface SlideMoveResult {
  x: number;
  y: number;
  collided: boolean;
  t: number;
  normalX: number;
  normalY: number;
}

const SKIN_EPSILON = 0.002;

/**
 * Exact quadratic Time-Of-Impact test between moving circle A `(ax,ay,avx,avy,ar)`
 * and moving circle B `(bx,by,bvx,bvy,br)` over unit interval `t ∈ [0, 1]`.
 */
export function sweptCircleVsCircle(
  ax: number,
  ay: number,
  avx: number,
  avy: number,
  ar: number,
  bx: number,
  by: number,
  bvx: number,
  bvy: number,
  br: number
): SweptHitResult {
  const miss: SweptHitResult = { hit: false, t: 1, normalX: 0, normalY: 0, contactX: 0, contactY: 0 };

  const dx = ax - bx;
  const dy = ay - by;
  const sumR = Math.max(0, ar) + Math.max(0, br);
  const sumR2 = sumR * sumR;

  const c = dx * dx + dy * dy - sumR2;
  if (c <= 0) {
    const dist = Math.hypot(dx, dy);
    const nx = dist > 1e-6 ? dx / dist : 1;
    const ny = dist > 1e-6 ? dy / dist : 0;
    return {
      hit: true,
      t: 0,
      normalX: nx,
      normalY: ny,
      contactX: bx + nx * Math.max(0, br),
      contactY: by + ny * Math.max(0, br),
    };
  }

  const rvx = avx - bvx;
  const rvy = avy - bvy;
  const a = rvx * rvx + rvy * rvy;
  if (a < 1e-10) return miss;

  const b = dx * rvx + dy * rvy;
  // Moving apart or parallel receding trajectory.
  if (b >= 0) return miss;

  const disc = b * b - a * c;
  if (disc < 0) return miss;

  const t = (-b - Math.sqrt(disc)) / a;
  if (t < 0 || t > 1) return miss;

  const iax = ax + avx * t;
  const iay = ay + avy * t;
  const ibx = bx + bvx * t;
  const iby = by + bvy * t;
  const ndx = iax - ibx;
  const ndy = iay - iby;
  const nd = Math.hypot(ndx, ndy);
  const nx = nd > 1e-6 ? ndx / nd : 1;
  const ny = nd > 1e-6 ? ndy / nd : 0;

  return {
    hit: true,
    t,
    normalX: nx,
    normalY: ny,
    contactX: ibx + nx * Math.max(0, br),
    contactY: iby + ny * Math.max(0, br),
  };
}

/**
 * Advance circle A against a static circular obstacle B, sliding along the tangent
 * for the remaining fraction of velocity instead of stopping dead or tunneling.
 */
export function resolveSweptCircleSlide(
  ax: number,
  ay: number,
  dx: number,
  dy: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): SlideMoveResult {
  const hit = sweptCircleVsCircle(ax, ay, dx, dy, ar, bx, by, 0, 0, br);
  if (!hit.hit) {
    return { x: ax + dx, y: ay + dy, collided: false, t: 1, normalX: 0, normalY: 0 };
  }

  const safeT = Math.max(0, hit.t - SKIN_EPSILON);
  const impactX = ax + dx * safeT;
  const impactY = ay + dy * safeT;

  const remFrac = 1 - safeT;
  const remX = dx * remFrac;
  const remY = dy * remFrac;
  // Remove velocity component pointing into surface normal.
  const dotN = remX * hit.normalX + remY * hit.normalY;
  const slideX = dotN < 0 ? remX - dotN * hit.normalX : remX;
  const slideY = dotN < 0 ? remY - dotN * hit.normalY : remY;

  return {
    x: impactX + slideX,
    y: impactY + slideY,
    collided: true,
    t: hit.t,
    normalX: hit.normalX,
    normalY: hit.normalY,
  };
}

/** Test whether line segment `P0 -> P1` intersects circle `(cx, cy, r)`. */
export function segmentIntersectsCircle(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  radius: number
): boolean {
  const r = Math.max(0, radius);
  const vx = x1 - x0;
  const vy = y1 - y0;
  const lenSq = vx * vx + vy * vy;
  let t = 0;
  if (lenSq > 1e-10) {
    t = Math.max(0, Math.min(1, ((cx - x0) * vx + (cy - y0) * vy) / lenSq));
  }
  const closestX = x0 + vx * t;
  const closestY = y0 + vy * t;
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}

/** Test whether circular target `(tx, ty, tr)` falls inside a melee sweep cone. */
export function circleInMeleeArc(
  originX: number,
  originY: number,
  facingAngleRad: number,
  range: number,
  halfArcRad: number,
  tx: number,
  ty: number,
  targetRadius = 0
): boolean {
  const dx = tx - originX;
  const dy = ty - originY;
  const dist = Math.hypot(dx, dy);
  const maxDist = Math.max(0, range) + Math.max(0, targetRadius);
  if (dist > maxDist) return false;
  if (dist <= Math.max(0, targetRadius)) return true;

  const fx = Math.cos(facingAngleRad);
  const fy = Math.sin(facingAngleRad);
  const dot = (dx * fx + dy * fy) / dist;
  return dot >= Math.cos(Math.min(Math.PI, Math.max(0, halfArcRad)));
}
