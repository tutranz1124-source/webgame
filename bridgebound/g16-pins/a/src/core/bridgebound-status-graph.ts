// bridgebound/g16-pins/a/src/core/bridgebound-status-graph.ts
// G186: Authoritative Status-Effect Lifecycle Core (Stacking, Refresh, Snapshot & Dispel).
// Unifies buff/debuff handling across G104 elemental states, G105A hero debuffs, and G105C
// armor shred with explicit stacking policies, snapshot-strength protection, deterministic
// expiration ordering, and bounded instance caps (preventing Fever Mode unbounded growth).
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type StatusTag = 'elemental' | 'physical' | 'curse' | 'buff';

export type StatusStackPolicy =
  | 'refresh_max'          // Single slot: keeps highest magnitude & max remaining duration.
  | 'stack_intensity'      // Single slot: increments stacks up to maxStacks & refreshes duration.
  | 'extend_capped'        // Single slot: adds remaining duration up to maxDurationMs.
  | 'independent_instance';// Separate slots up to maxStacks (distinct timers/magnitudes).

export interface StatusDef {
  readonly id: string;
  readonly tag: StatusTag;
  readonly cleanseable: boolean;
  readonly stackPolicy: StatusStackPolicy;
  readonly maxStacks: number;
  readonly maxDurationMs: number;
}

export interface ActiveStatusInstance {
  readonly uid: number;
  readonly id: string;
  readonly tag: StatusTag;
  readonly cleanseable: boolean;
  stacks: number;
  magnitude: number;
  remainingMs: number;
}

export interface StatusContainerState {
  instances: ActiveStatusInstance[];
  maxInstances: number;
  nextUid: number;
  immuneTags: Partial<Record<StatusTag, number>>;
}

export interface StatusApplyResult {
  applied: boolean;
  reason: 'ok' | 'immune_tag' | 'invalid_duration' | 'evicted_weakest' | 'cap_full';
  instance: ActiveStatusInstance | null;
}

export const DEFAULT_MAX_STATUS_INSTANCES = 12;

export function createStatusContainer(maxInstances = DEFAULT_MAX_STATUS_INSTANCES): StatusContainerState {
  return {
    instances: [],
    maxInstances: Math.min(32, Math.max(2, Math.floor(Number.isFinite(maxInstances) ? maxInstances : DEFAULT_MAX_STATUS_INSTANCES))),
    nextUid: 1,
    immuneTags: {},
  };
}

/** Grant temporary immunity to a status tag (e.g., `'curse'` or `'elemental'` on Cleanse Ward). */
export function grantStatusTagImmunity(
  container: StatusContainerState,
  tag: StatusTag,
  durationMs: number
): void {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return;
  const prev = container.immuneTags[tag] ?? 0;
  container.immuneTags[tag] = Math.max(prev, Math.round(durationMs));
}

export function isTagImmune(container: StatusContainerState, tag: StatusTag): boolean {
  return (container.immuneTags[tag] ?? 0) > 0;
}

function makeSlot(container: StatusContainerState, def: StatusDef, magnitude: number, durationMs: number): ActiveStatusInstance {
  const safeDur = Math.min(def.maxDurationMs, Math.max(50, Math.round(durationMs)));
  const safeMag = Number.isFinite(magnitude) ? Math.max(0, magnitude) : 0;
  const slot: ActiveStatusInstance = {
    uid: container.nextUid,
    id: def.id,
    tag: def.tag,
    cleanseable: def.cleanseable,
    stacks: 1,
    magnitude: safeMag,
    remainingMs: safeDur,
  };
  container.nextUid += 1;
  return slot;
}

function evictWeakest(container: StatusContainerState, incomingId: string, incomingMag: number): boolean {
  let victimIdx = -1;
  let lowestScore = Infinity;

  for (let i = 0; i < container.instances.length; i += 1) {
    const inst = container.instances[i];
    // Prefer evicting same-id weaker instance first, else lowest remaining*magnitude.
    const samePenalty = inst.id === incomingId ? 0.5 : 1.0;
    const score = (inst.magnitude * inst.stacks + 0.01) * (inst.remainingMs / 1000) * samePenalty;
    if (score < lowestScore) {
      lowestScore = score;
      victimIdx = i;
    }
  }
  if (victimIdx === -1) return false;
  if (incomingMag <= 0 && container.instances[victimIdx].magnitude > 0) return false;
  container.instances.splice(victimIdx, 1);
  return true;
}

/**
 * Apply a status effect under its explicit stacking/refresh policy with snapshot protection.
 */
export function applyStatus(
  container: StatusContainerState,
  def: StatusDef,
  params: { magnitude: number; durationMs: number; stacksToAdd?: number }
): StatusApplyResult {
  if (!Number.isFinite(params.durationMs) || params.durationMs <= 0) {
    return { applied: false, reason: 'invalid_duration', instance: null };
  }
  if (isTagImmune(container, def.tag)) {
    return { applied: false, reason: 'immune_tag', instance: null };
  }

  const safeDur = Math.min(def.maxDurationMs, Math.max(50, Math.round(params.durationMs)));
  const safeMag = Number.isFinite(params.magnitude) ? Math.max(0, params.magnitude) : 0;
  const maxStacks = Math.max(1, Math.floor(def.maxStacks));
  const addStacks = Math.max(1, Math.floor(params.stacksToAdd ?? 1));

  if (def.stackPolicy !== 'independent_instance') {
    const existing = container.instances.find((inst) => inst.id === def.id);
    if (existing) {
      if (def.stackPolicy === 'refresh_max') {
        // Snapshot protection: retain stronger magnitude even if refreshed by a weaker proc.
        existing.magnitude = Math.max(existing.magnitude, safeMag);
        existing.remainingMs = Math.max(existing.remainingMs, safeDur);
      } else if (def.stackPolicy === 'stack_intensity') {
        existing.stacks = Math.min(maxStacks, existing.stacks + addStacks);
        existing.magnitude = Math.max(existing.magnitude, safeMag);
        existing.remainingMs = Math.max(existing.remainingMs, safeDur);
      } else {
        // extend_capped
        existing.magnitude = Math.max(existing.magnitude, safeMag);
        existing.remainingMs = Math.min(def.maxDurationMs, existing.remainingMs + safeDur);
      }
      return { applied: true, reason: 'ok', instance: existing };
    }
  } else {
    const sameList = container.instances.filter((inst) => inst.id === def.id);
    if (sameList.length >= maxStacks) {
      // Replace the weakest/soonest-expiring slot of the same ID.
      sameList.sort((a, b) => a.magnitude - b.magnitude || a.remainingMs - b.remainingMs);
      const weakest = sameList[0];
      if (safeMag >= weakest.magnitude || safeDur > weakest.remainingMs) {
        weakest.magnitude = safeMag;
        weakest.remainingMs = safeDur;
        return { applied: true, reason: 'ok', instance: weakest };
      }
      return { applied: false, reason: 'cap_full', instance: weakest };
    }
  }

  let evicted = false;
  if (container.instances.length >= container.maxInstances) {
    evicted = evictWeakest(container, def.id, safeMag);
    if (!evicted) {
      return { applied: false, reason: 'cap_full', instance: null };
    }
  }

  const slot = makeSlot(container, def, safeMag, safeDur);
  slot.stacks = def.stackPolicy === 'stack_intensity' ? Math.min(maxStacks, addStacks) : 1;
  container.instances.push(slot);
  return { applied: true, reason: evicted ? 'evicted_weakest' : 'ok', instance: slot };
}

/** Dispel cleanseable statuses matching optional tag filter (returns removed count). */
export function dispelStatuses(
  container: StatusContainerState,
  options?: { tags?: readonly StatusTag[]; maxRemoved?: number }
): ActiveStatusInstance[] {
  const tagSet = options?.tags ? new Set<StatusTag>(options.tags) : null;
  const maxRem = options?.maxRemoved ?? container.instances.length;
  const removed: ActiveStatusInstance[] = [];

  for (let i = container.instances.length - 1; i >= 0 && removed.length < maxRem; i -= 1) {
    const inst = container.instances[i];
    if (!inst.cleanseable) continue;
    if (tagSet && !tagSet.has(inst.tag)) continue;
    removed.push(inst);
    container.instances.splice(i, 1);
  }
  return removed;
}

/** Sum active intensity (`stacks * magnitude`) for a given status ID. */
export function getStatusTotalMagnitude(container: StatusContainerState, id: string): number {
  let sum = 0;
  for (let i = 0; i < container.instances.length; i += 1) {
    const inst = container.instances[i];
    if (inst.id === id && inst.remainingMs > 0) {
      sum += inst.magnitude * inst.stacks;
    }
  }
  return Number(sum.toFixed(4));
}

/** Advance all durations & tag immunities strictly via pause-safe `dtMs`. */
export function tickStatusContainer(
  container: StatusContainerState,
  dtMs: number,
  options?: { paused?: boolean }
): ActiveStatusInstance[] {
  const expired: ActiveStatusInstance[] = [];
  if (options?.paused || !Number.isFinite(dtMs) || dtMs <= 0) return expired;

  const tags: StatusTag[] = ['elemental', 'physical', 'curse', 'buff'];
  for (const tag of tags) {
    const rem = container.immuneTags[tag];
    if (rem && rem > 0) {
      const next = Math.max(0, rem - dtMs);
      if (next === 0) delete container.immuneTags[tag];
      else container.immuneTags[tag] = next;
    }
  }

  let writeIdx = 0;
  for (let i = 0; i < container.instances.length; i += 1) {
    const inst = container.instances[i];
    inst.remainingMs -= dtMs;
    if (inst.remainingMs <= 0) {
      expired.push(inst);
    } else {
      container.instances[writeIdx] = inst;
      writeIdx += 1;
    }
  }
  container.instances.length = writeIdx;
  return expired;
}
