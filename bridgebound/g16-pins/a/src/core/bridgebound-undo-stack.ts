// bridgebound/g16-pins/a/src/core/bridgebound-undo-stack.ts
// G181: Pure Deterministic Snapshot Undo/Redo Stack & Transaction Batcher.
// Powers reversible UI configuration edits (keybinds, loadout presets, Heat pact toggles,
// and salvage filter DSL drafts) with structural deduping, byte caps, and clone isolation.
// Zero wall-clock calls, zero external dependencies, 0 B live checkpoint overhead.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export interface UndoEntry {
  readonly seq: number;
  readonly label: string;
  readonly json: string;
  readonly bytes: number;
}

export interface UndoStackState<T> {
  readonly maxDepth: number;
  readonly maxTotalBytes: number;
  presentJson: string;
  presentBytes: number;
  presentLabel: string;
  past: UndoEntry[];
  future: UndoEntry[];
  nextSeq: number;
  totalBytes: number;
  /** Active transaction group holding pre-batch baseline (null when idle). */
  groupBaseline: { json: string; bytes: number; label: string } | null;
}

export interface UndoActionResult<T> {
  ok: boolean;
  changed: boolean;
  state: T | null;
  label: string | null;
  reason: string | null;
}

export const DEFAULT_UNDO_MAX_DEPTH = 20;
export const DEFAULT_UNDO_MAX_BYTES = 64 * 1024;

function utf8Bytes(str: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  return str.length;
}

function sanitizeLabel(label: unknown, fallback = 'Edit'): string {
  const clean = String(label ?? '').replace(/[\r\n\t<>]+/g, ' ').trim().slice(0, 48);
  return clean.length > 0 ? clean : fallback;
}

/** Deterministic canonical JSON serialization with sorted object keys for reliable deduping. */
function canonicalStringify(value: unknown, depth = 0): string {
  if (depth > 16) {
    throw new Error('max_snapshot_depth');
  }
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'number' && !Number.isFinite(value)) {
      throw new Error('non_finite_number');
    }
    return JSON.stringify(value) ?? 'null';
  }
  if (Array.isArray(value)) {
    const parts: string[] = [];
    for (let i = 0; i < value.length; i += 1) {
      parts.push(canonicalStringify(value[i], depth + 1));
    }
    return `[${parts.join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const pairs: string[] = [];
  for (let i = 0; i < keys.length; i += 1) {
    const k = keys[i];
    if (obj[k] === undefined) continue;
    pairs.push(`${JSON.stringify(k)}:${canonicalStringify(obj[k], depth + 1)}`);
  }
  return `{${pairs.join(',')}}`;
}

function parseClone<T>(json: string): T {
  return JSON.parse(json) as T;
}

function evictOverflow<T>(stack: UndoStackState<T>): void {
  while (stack.past.length > stack.maxDepth) {
    const removed = stack.past.shift();
    if (removed) stack.totalBytes -= removed.bytes;
  }
  while (stack.past.length > 0 && stack.totalBytes > stack.maxTotalBytes) {
    const removed = stack.past.shift();
    if (removed) stack.totalBytes -= removed.bytes;
  }
  if (stack.totalBytes < 0) stack.totalBytes = 0;
}

export function createUndoStack<T>(
  initialState: T,
  options?: { maxDepth?: number; maxTotalBytes?: number; initialLabel?: string }
): UndoStackState<T> {
  const maxDepth = Math.min(64, Math.max(2, Math.floor(options?.maxDepth ?? DEFAULT_UNDO_MAX_DEPTH)));
  const maxTotalBytes = Math.min(
    512 * 1024,
    Math.max(1024, Math.floor(options?.maxTotalBytes ?? DEFAULT_UNDO_MAX_BYTES))
  );
  const json = canonicalStringify(initialState);
  const bytes = utf8Bytes(json);

  return {
    maxDepth,
    maxTotalBytes,
    presentJson: json,
    presentBytes: bytes,
    presentLabel: sanitizeLabel(options?.initialLabel, 'Initial'),
    past: [],
    future: [],
    nextSeq: 1,
    totalBytes: bytes,
    groupBaseline: null,
  };
}

/** Commit a new state snapshot; skips no-op edits identically matching current state. */
export function pushUndoSnapshot<T>(
  stack: UndoStackState<T>,
  nextState: T,
  label = 'Edit'
): UndoActionResult<T> {
  let nextJson = '';
  try {
    nextJson = canonicalStringify(nextState);
  } catch {
    return { ok: false, changed: false, state: null, label: null, reason: 'unserializable_state' };
  }

  if (nextJson === stack.presentJson) {
    return { ok: true, changed: false, state: parseClone<T>(stack.presentJson), label: stack.presentLabel, reason: 'unchanged' };
  }

  const nextBytes = utf8Bytes(nextJson);
  if (nextBytes > stack.maxTotalBytes) {
    return { ok: false, changed: false, state: null, label: null, reason: 'snapshot_exceeds_budget' };
  }

  const cleanLabel = sanitizeLabel(label);

  // Inside an active transaction batch, update `present` without pushing intermediate entries.
  if (stack.groupBaseline !== null) {
    stack.totalBytes = stack.totalBytes - stack.presentBytes + nextBytes;
    stack.presentJson = nextJson;
    stack.presentBytes = nextBytes;
    stack.presentLabel = cleanLabel;
    return { ok: true, changed: true, state: parseClone<T>(nextJson), label: cleanLabel, reason: null };
  }

  stack.past.push({
    seq: stack.nextSeq,
    label: stack.presentLabel,
    json: stack.presentJson,
    bytes: stack.presentBytes,
  });
  stack.nextSeq += 1;

  // Drop stale redo entries when branching new history.
  for (let i = 0; i < stack.future.length; i += 1) {
    stack.totalBytes -= stack.future[i].bytes;
  }
  stack.future.length = 0;

  stack.presentJson = nextJson;
  stack.presentBytes = nextBytes;
  stack.presentLabel = cleanLabel;
  stack.totalBytes += nextBytes;

  evictOverflow(stack);
  return { ok: true, changed: true, state: parseClone<T>(nextJson), label: cleanLabel, reason: null };
}

/** Begin coalescing multiple edits into one reversible undo step. */
export function beginUndoGroup<T>(stack: UndoStackState<T>, label = 'Batch edit'): boolean {
  if (stack.groupBaseline !== null) return false;
  stack.groupBaseline = {
    json: stack.presentJson,
    bytes: stack.presentBytes,
    label: sanitizeLabel(label),
  };
  return true;
}

/** Commit an active transaction group as a single undo step (no-op if state returned to baseline). */
export function commitUndoGroup<T>(stack: UndoStackState<T>): UndoActionResult<T> {
  if (!stack.groupBaseline) {
    return { ok: false, changed: false, state: null, label: null, reason: 'no_active_group' };
  }
  const base = stack.groupBaseline;
  stack.groupBaseline = null;

  if (base.json === stack.presentJson) {
    return { ok: true, changed: false, state: parseClone<T>(stack.presentJson), label: stack.presentLabel, reason: 'unchanged' };
  }

  stack.past.push({
    seq: stack.nextSeq,
    label: base.label,
    json: base.json,
    bytes: base.bytes,
  });
  stack.nextSeq += 1;
  stack.totalBytes += base.bytes;

  for (let i = 0; i < stack.future.length; i += 1) {
    stack.totalBytes -= stack.future[i].bytes;
  }
  stack.future.length = 0;

  evictOverflow(stack);
  return { ok: true, changed: true, state: parseClone<T>(stack.presentJson), label: stack.presentLabel, reason: null };
}

/** Abort an active transaction group and restore its exact pre-batch state clone. */
export function abortUndoGroup<T>(stack: UndoStackState<T>): UndoActionResult<T> {
  if (!stack.groupBaseline) {
    return { ok: false, changed: false, state: null, label: null, reason: 'no_active_group' };
  }
  const base = stack.groupBaseline;
  stack.groupBaseline = null;
  stack.totalBytes = stack.totalBytes - stack.presentBytes + base.bytes;
  stack.presentJson = base.json;
  stack.presentBytes = base.bytes;
  stack.presentLabel = base.label;
  return { ok: true, changed: true, state: parseClone<T>(base.json), label: base.label, reason: null };
}

export function undoSnapshot<T>(stack: UndoStackState<T>): UndoActionResult<T> {
  if (stack.groupBaseline !== null) {
    return { ok: false, changed: false, state: null, label: null, reason: 'group_in_progress' };
  }
  const prev = stack.past.pop();
  if (!prev) {
    return { ok: false, changed: false, state: null, label: null, reason: 'nothing_to_undo' };
  }

  stack.future.push({
    seq: stack.nextSeq,
    label: stack.presentLabel,
    json: stack.presentJson,
    bytes: stack.presentBytes,
  });
  stack.nextSeq += 1;

  stack.presentJson = prev.json;
  stack.presentBytes = prev.bytes;
  stack.presentLabel = prev.label;
  return { ok: true, changed: true, state: parseClone<T>(prev.json), label: prev.label, reason: null };
}

export function redoSnapshot<T>(stack: UndoStackState<T>): UndoActionResult<T> {
  if (stack.groupBaseline !== null) {
    return { ok: false, changed: false, state: null, label: null, reason: 'group_in_progress' };
  }
  const next = stack.future.pop();
  if (!next) {
    return { ok: false, changed: false, state: null, label: null, reason: 'nothing_to_redo' };
  }

  stack.past.push({
    seq: stack.nextSeq,
    label: stack.presentLabel,
    json: stack.presentJson,
    bytes: stack.presentBytes,
  });
  stack.nextSeq += 1;

  stack.presentJson = next.json;
  stack.presentBytes = next.bytes;
  stack.presentLabel = next.label;
  return { ok: true, changed: true, state: parseClone<T>(next.json), label: next.label, reason: null };
}

export function getUndoSummary<T>(stack: UndoStackState<T>) {
  return {
    canUndo: stack.past.length > 0 && stack.groupBaseline === null,
    canRedo: stack.future.length > 0 && stack.groupBaseline === null,
    undoCount: stack.past.length,
    redoCount: stack.future.length,
    nextUndoLabel: stack.past.length > 0 ? stack.past[stack.past.length - 1].label : null,
    nextRedoLabel: stack.future.length > 0 ? stack.future[stack.future.length - 1].label : null,
    totalBytes: stack.totalBytes,
    inGroup: stack.groupBaseline !== null,
  };
}
