// bridgebound/g16-pins/a/src/core/bridgebound-steering.ts
// G152: Context-Based Steering & Anti-Stacking Separation Solver.
// Prevents melee enemies from collapsing into one blob while orbiting around G126 attack tokens
// and smoothly avoiding bridge parapets & active hazards without frame-to-frame jitter.
// Design references:
// - Andrew Fray, Game AI Pro 2 Chapter 18: "Context Steering: Behavior-Driven Steering at the Macro Scale"
//   https://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter18_Context_Steering_Behavior-Driven_Steering_at_the_Macro_Scale.pdf
// - Andrew Fray blog: https://andrewfray.wordpress.com/2013/03/26/context-behaviours-know-how-to-share/
//   (non-cumulative max-merge, danger masking, temporal hysteresis, sub-slot parabolic interpolation).
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export interface Vec2 {
  x: number;
  y: number;
}

export interface SteeringObstacle {
  x: number;
  y: number;
  radius: number;
  weight?: number;
}

export interface SteeringBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  margin: number;
}

export interface SteeringSolution {
  dirX: number;
  dirY: number;
  /** Desired movement speed ratio [0..1] derived from winning slot interest. */
  speedRatio: number;
  winningSlot: number;
  allSlotsBlocked: boolean;
}

export interface ContextSteeringSolver {
  readonly slotCount: number;
  clear(): void;
  writeSeek(ex: number, ey: number, tx: number, ty: number, weight?: number, minDist?: number): void;
  writeOrbit(ex: number, ey: number, tx: number, ty: number, desiredRadius: number, cwSign?: 1 | -1, weight?: number): void;
  writeSeparateAllies(ex: number, ey: number, allies: readonly SteeringObstacle[], personalRadius?: number, weight?: number): void;
  writeAvoidHazards(ex: number, ey: number, hazards: readonly SteeringObstacle[], clearance?: number): void;
  writeAvoidBounds(ex: number, ey: number, bounds: SteeringBounds, weight?: number): void;
  solve(options?: { dangerThreshold?: number; hysteresis?: number }): SteeringSolution;
}

/**
 * Create a reusable zero-GC Context Steering solver backed by preallocated Float32Arrays.
 */
export function createContextSteeringSolver(requestedSlots = 16): ContextSteeringSolver {
  const slotCount = Math.min(24, Math.max(8, Math.floor(Number.isFinite(requestedSlots) ? requestedSlots : 16)));
  const sectorStepRad = (Math.PI * 2) / slotCount;

  const dirX = new Float32Array(slotCount);
  const dirY = new Float32Array(slotCount);
  for (let i = 0; i < slotCount; i += 1) {
    const a = i * sectorStepRad;
    dirX[i] = Math.cos(a);
    dirY[i] = Math.sin(a);
  }

  const interest = new Float32Array(slotCount);
  const danger = new Float32Array(slotCount);
  const prevInterest = new Float32Array(slotCount);
  const blendedInterest = new Float32Array(slotCount);
  const maskedInterest = new Float32Array(slotCount);
  let hasPrev = false;

  /** Non-cumulative max-merge: strongest individual opinion wins per slot. */
  function writeMax(target: Float32Array, idx: number, value: number): void {
    const clamped = value <= 0 ? 0 : value >= 1 ? 1 : value;
    if (clamped > target[idx]) target[idx] = clamped;
  }

  function clear(): void {
    interest.fill(0);
    danger.fill(0);
  }

  function writeSeek(ex: number, ey: number, tx: number, ty: number, weight = 1, minDist = 18): void {
    const dx = tx - ex;
    const dy = ty - ey;
    const dist = Math.hypot(dx, dy);
    if (dist <= minDist || dist < 1e-4) return;
    const nx = dx / dist;
    const ny = dy / dist;
    const w = Math.min(1, Math.max(0, weight));

    for (let i = 0; i < slotCount; i += 1) {
      const dot = dirX[i] * nx + dirY[i] * ny;
      if (dot > 0) writeMax(interest, i, dot * w);
    }
  }

  /** Tangent orbiting behavior used when an enemy is waiting on a G126 attack token. */
  function writeOrbit(
    ex: number,
    ey: number,
    tx: number,
    ty: number,
    desiredRadius: number,
    cwSign: 1 | -1 = 1,
    weight = 0.85
  ): void {
    const dx = tx - ex;
    const dy = ty - ey;
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-4) return;
    const nx = dx / dist;
    const ny = dy / dist;
    // Perpendicular tangent rotated by cwSign.
    const tanX = -ny * cwSign;
    const tanY = nx * cwSign;
    // Radial correction keeps entity near desiredRadius ring.
    const radError = Math.max(-1, Math.min(1, (dist - desiredRadius) / Math.max(16, desiredRadius)));
    const mixX = tanX + nx * radError * 0.7;
    const mixY = tanY + ny * radError * 0.7;
    const mixLen = Math.hypot(mixX, mixY) || 1;
    const ux = mixX / mixLen;
    const uy = mixY / mixLen;
    const w = Math.min(1, Math.max(0, weight));

    for (let i = 0; i < slotCount; i += 1) {
      const dot = dirX[i] * ux + dirY[i] * uy;
      if (dot > 0) writeMax(interest, i, dot * w);
    }
  }

  /** Write nearby ally repulsion directly into the danger map (prevents blobbing/stacking). */
  function writeSeparateAllies(
    ex: number,
    ey: number,
    allies: readonly SteeringObstacle[],
    personalRadius = 38,
    weight = 0.9
  ): void {
    const baseR = Math.max(8, personalRadius);
    for (let a = 0; a < allies.length; a += 1) {
      const other = allies[a];
      const dx = other.x - ex;
      const dy = other.y - ey;
      const dist = Math.hypot(dx, dy);
      const minSep = baseR + Math.max(0, other.radius);
      if (dist >= minSep || dist < 1e-4) continue;
      const strength = (1 - dist / minSep) * weight * (other.weight ?? 1);
      const nx = dx / dist;
      const ny = dy / dist;

      for (let i = 0; i < slotCount; i += 1) {
        const dot = dirX[i] * nx + dirY[i] * ny;
        if (dot > 0.1) writeMax(danger, i, dot * strength);
      }
    }
  }

  function writeAvoidHazards(
    ex: number,
    ey: number,
    hazards: readonly SteeringObstacle[],
    clearance = 24
  ): void {
    for (let h = 0; h < hazards.length; h += 1) {
      const haz = hazards[h];
      const dx = haz.x - ex;
      const dy = haz.y - ey;
      const dist = Math.hypot(dx, dy);
      const threatR = Math.max(4, haz.radius) + Math.max(4, clearance);
      if (dist >= threatR || dist < 1e-4) continue;
      const urgency = Math.min(1, (1 - dist / threatR) * 1.35) * (haz.weight ?? 1);
      const nx = dx / dist;
      const ny = dy / dist;

      for (let i = 0; i < slotCount; i += 1) {
        const dot = dirX[i] * nx + dirY[i] * ny;
        if (dot > -0.15) {
          // Include a slight skirt on flanking slots to encourage decisive sidestepping.
          const shaped = Math.max(0, (dot + 0.15) / 1.15);
          writeMax(danger, i, shaped * urgency);
        }
      }
    }
  }

  function writeAvoidBounds(ex: number, ey: number, bounds: SteeringBounds, weight = 1.0): void {
    const m = Math.max(8, bounds.margin);
    const leftRatio = ex < bounds.minX + m ? 1 - Math.max(0, ex - bounds.minX) / m : 0;
    const rightRatio = ex > bounds.maxX - m ? 1 - Math.max(0, bounds.maxX - ex) / m : 0;
    const topRatio = ey < bounds.minY + m ? 1 - Math.max(0, ey - bounds.minY) / m : 0;
    const botRatio = ey > bounds.maxY - m ? 1 - Math.max(0, bounds.maxY - ey) / m : 0;

    for (let i = 0; i < slotCount; i += 1) {
      if (leftRatio > 0 && dirX[i] < 0) writeMax(danger, i, -dirX[i] * leftRatio * weight);
      if (rightRatio > 0 && dirX[i] > 0) writeMax(danger, i, dirX[i] * rightRatio * weight);
      if (topRatio > 0 && dirY[i] < 0) writeMax(danger, i, -dirY[i] * topRatio * weight);
      if (botRatio > 0 && dirY[i] > 0) writeMax(danger, i, dirY[i] * botRatio * weight);
    }
  }

  function solve(options?: { dangerThreshold?: number; hysteresis?: number }): SteeringSolution {
    const threshold = Math.min(0.95, Math.max(0.05, options?.dangerThreshold ?? 0.35));
    const hyst = Math.min(0.85, Math.max(0, options?.hysteresis ?? 0.25));

    // Temporal blend prevents oscillation when two slots tie near obstacles.
    for (let i = 0; i < slotCount; i += 1) {
      blendedInterest[i] = hasPrev ? prevInterest[i] * hyst + interest[i] * (1 - hyst) : interest[i];
      prevInterest[i] = blendedInterest[i];
    }
    hasPrev = true;

    let bestSlot = -1;
    let bestValue = -1;
    for (let i = 0; i < slotCount; i += 1) {
      if (danger[i] <= threshold) {
        maskedInterest[i] = blendedInterest[i];
        if (maskedInterest[i] > bestValue) {
          bestValue = maskedInterest[i];
          bestSlot = i;
        }
      } else {
        maskedInterest[i] = 0;
      }
    }

    // Fallback: if all directions exceed dangerThreshold, flee toward lowest-danger slot.
    let allSlotsBlocked = false;
    if (bestSlot === -1) {
      allSlotsBlocked = true;
      let minDanger = 2;
      for (let i = 0; i < slotCount; i += 1) {
        if (danger[i] < minDanger) {
          minDanger = danger[i];
          bestSlot = i;
        }
      }
      bestValue = Math.max(0.25, 1 - minDanger);
      return {
        dirX: Number(dirX[bestSlot].toFixed(4)),
        dirY: Number(dirY[bestSlot].toFixed(4)),
        speedRatio: Number(Math.min(1, bestValue).toFixed(3)),
        winningSlot: bestSlot,
        allSlotsBlocked,
      };
    }

    // Sub-slot parabolic interpolation for smooth continuous headings.
    const prevIdx = (bestSlot - 1 + slotCount) % slotCount;
    const nextIdx = (bestSlot + 1) % slotCount;
    const yL = maskedInterest[prevIdx];
    const yC = maskedInterest[bestSlot];
    const yR = maskedInterest[nextIdx];
    const denom = yL - 2 * yC + yR;
    let offset = 0;
    if (Math.abs(denom) > 1e-5) {
      offset = Math.max(-0.5, Math.min(0.5, (0.5 * (yL - yR)) / denom));
    }
    const angle = (bestSlot + offset) * sectorStepRad;

    return {
      dirX: Number(Math.cos(angle).toFixed(4)),
      dirY: Number(Math.sin(angle).toFixed(4)),
      speedRatio: Number(Math.min(1, Math.max(0, yC)).toFixed(3)),
      winningSlot: bestSlot,
      allSlotsBlocked,
    };
  }

  return {
    slotCount,
    clear,
    writeSeek,
    writeOrbit,
    writeSeparateAllies,
    writeAvoidHazards,
    writeAvoidBounds,
    solve,
  };
}
