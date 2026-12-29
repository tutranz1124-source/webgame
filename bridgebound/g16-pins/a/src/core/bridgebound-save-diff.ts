// bridgebound/g16-pins/a/src/core/bridgebound-save-diff.ts
// G164: Pure Save Import/Export Diff Previewer & Pre-Import Rollback Ring.
// Compares a candidate imported checkpoint payload against the active run across
// G105-G160 optional fields and flags potential progress regressions before overwriting.
// Also maintains a bounded in-memory/serializable rollback ring (up to 3 pre-import snapshots)
// tagged with IEEE CRC32 digests so imports remain reversible.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

import { computeCrc32 } from './bridgebound-replay-tape.ts';

export type DiffDirection = 'upgrade' | 'downgrade' | 'equal' | 'changed';

export interface SaveFieldDiff {
  readonly key: string;
  readonly label: string;
  readonly currentDisplay: string;
  readonly candidateDisplay: string;
  readonly direction: DiffDirection;
}

export interface SaveDiffReport {
  valid: boolean;
  error: string | null;
  recommendation: 'safe_upgrade' | 'mixed_review' | 'warning_downgrade' | 'identical';
  upgrades: SaveFieldDiff[];
  downgrades: SaveFieldDiff[];
  changes: SaveFieldDiff[];
  unchangedCount: number;
  hasInvalidNumbers: boolean;
  candidateBytes: number;
}

export interface RollbackEntry {
  slotId: number;
  label: string;
  crc32Hex: string;
  bytes: number;
  payloadJson: string;
}

export interface RollbackRing {
  maxSlots: number;
  entries: RollbackEntry[];
  nextSlotId: number;
}

export const DEFAULT_ROLLBACK_SLOTS = 3;
export const MAX_IMPORT_BYTES = 512 * 1024;

function utf8Bytes(str: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str);
  }
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i += 1) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

function toHex8(n: number): string {
  return (n >>> 0).toString(16).padStart(8, '0');
}

function popcount(mask: number): number {
  let v = (Number.isFinite(mask) ? Math.floor(mask) : 0) >>> 0;
  let count = 0;
  while (v !== 0) {
    v &= v - 1;
    count += 1;
  }
  return count;
}

function hasNonFiniteNumber(value: unknown, depth = 0): boolean {
  if (depth > 10) return false;
  if (typeof value === 'number') return !Number.isFinite(value);
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      if (hasNonFiniteNumber(value[i], depth + 1)) return true;
    }
    return false;
  }
  const obj = value as Record<string, unknown>;
  for (const k of Object.keys(obj)) {
    if (hasNonFiniteNumber(obj[k], depth + 1)) return true;
  }
  return false;
}

function readPath(obj: Record<string, unknown>, path: readonly string[]): unknown {
  let cur: unknown = obj;
  for (const seg of path) {
    if (!cur || typeof cur !== 'object' || Array.isArray(cur)) return undefined;
    cur = (cur as Record<string, unknown>)[seg];
  }
  return cur;
}

function asNonNegNum(val: unknown): number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : 0;
}

function sumBestiaryKills(raw: unknown): number {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return 0;
  const obj = raw as Record<string, unknown>;
  const map = obj.t && typeof obj.t === 'object' && !Array.isArray(obj.t)
    ? (obj.t as Record<string, unknown>)
    : obj;
  let total = 0;
  for (const k of Object.keys(map)) {
    const entry = map[k];
    if (Array.isArray(entry) && typeof entry[0] === 'number' && Number.isFinite(entry[0])) {
      total += Math.max(0, Math.floor(entry[0]));
    }
  }
  return total;
}

function formatDs(val: unknown): string {
  if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) return 'unset';
  return `${(val / 10).toFixed(1)}s`;
}

function classifyNumeric(cur: number, next: number, lowerIsBetter = false): DiffDirection {
  if (cur === next) return 'equal';
  if (lowerIsBetter) {
    if (cur <= 0 && next > 0) return 'upgrade';
    if (cur > 0 && next <= 0) return 'downgrade';
    return next < cur ? 'upgrade' : 'downgrade';
  }
  return next > cur ? 'upgrade' : 'downgrade';
}

/**
 * Pure structural diff comparing `candidate` against `current` checkpoint object.
 * Flags regressions so players see clearly before overwriting deeper progress.
 */
export function compareSaveSnapshots(
  current: unknown,
  candidate: unknown
): SaveDiffReport {
  const emptyErr = (error: string, bytes = 0, hasInvalidNumbers = false): SaveDiffReport => ({
    valid: false,
    error,
    recommendation: 'warning_downgrade',
    upgrades: [],
    downgrades: [],
    changes: [],
    unchangedCount: 0,
    hasInvalidNumbers,
    candidateBytes: bytes,
  });

  if (!current || typeof current !== 'object' || Array.isArray(current)) {
    return emptyErr('invalid_current_save');
  }
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return emptyErr('invalid_candidate_save');
  }

  let candidateJson = '';
  try {
    candidateJson = JSON.stringify(candidate);
  } catch {
    return emptyErr('candidate_unserializable');
  }

  const candidateBytes = utf8Bytes(candidateJson).length;
  if (candidateBytes > MAX_IMPORT_BYTES) {
    return emptyErr('candidate_too_large', candidateBytes);
  }

  const invalidNums = hasNonFiniteNumber(candidate);
  if (invalidNums) {
    return emptyErr('candidate_non_finite_number', candidateBytes, true);
  }

  const cur = current as Record<string, unknown>;
  const cand = candidate as Record<string, unknown>;

  const metrics: Array<{
    key: string;
    label: string;
    curVal: number;
    nextVal: number;
    curStr: string;
    nextStr: string;
    lowerIsBetter?: boolean;
  }> = [
    {
      key: 'sealsEarned',
      label: 'Seals Earned',
      curVal: asNonNegNum(readPath(cur, ['idle', 'seals', 'earned']) ?? readPath(cur, ['seals', 'earned'])),
      nextVal: asNonNegNum(readPath(cand, ['idle', 'seals', 'earned']) ?? readPath(cand, ['seals', 'earned'])),
      curStr: String(asNonNegNum(readPath(cur, ['idle', 'seals', 'earned']) ?? readPath(cur, ['seals', 'earned']))),
      nextStr: String(asNonNegNum(readPath(cand, ['idle', 'seals', 'earned']) ?? readPath(cand, ['seals', 'earned']))),
    },
    {
      key: 'rushTier',
      label: 'Max Rush Tier',
      curVal: asNonNegNum(readPath(cur, ['contracts', 'chronicle', 'maxRushTier']) ?? cur.rushTier),
      nextVal: asNonNegNum(readPath(cand, ['contracts', 'chronicle', 'maxRushTier']) ?? cand.rushTier),
      curStr: String(asNonNegNum(readPath(cur, ['contracts', 'chronicle', 'maxRushTier']) ?? cur.rushTier)),
      nextStr: String(asNonNegNum(readPath(cand, ['contracts', 'chronicle', 'maxRushTier']) ?? cand.rushTier)),
    },
    {
      key: 'bestHeat',
      label: 'Best Heat Cleared',
      curVal: asNonNegNum(readPath(cur, ['heat', 'bestHeatCleared'])),
      nextVal: asNonNegNum(readPath(cand, ['heat', 'bestHeatCleared'])),
      curStr: String(asNonNegNum(readPath(cur, ['heat', 'bestHeatCleared']))),
      nextStr: String(asNonNegNum(readPath(cand, ['heat', 'bestHeatCleared']))),
    },
    {
      key: 'catalystsUnlocked',
      label: 'Catalysts Unlocked',
      curVal: Array.isArray(readPath(cur, ['catalysts', 'unlocked'])) ? (readPath(cur, ['catalysts', 'unlocked']) as unknown[]).length : 0,
      nextVal: Array.isArray(readPath(cand, ['catalysts', 'unlocked'])) ? (readPath(cand, ['catalysts', 'unlocked']) as unknown[]).length : 0,
      curStr: String(Array.isArray(readPath(cur, ['catalysts', 'unlocked'])) ? (readPath(cur, ['catalysts', 'unlocked']) as unknown[]).length : 0),
      nextStr: String(Array.isArray(readPath(cand, ['catalysts', 'unlocked'])) ? (readPath(cand, ['catalysts', 'unlocked']) as unknown[]).length : 0),
    },
    {
      key: 'titlesUnlocked',
      label: 'Milestone Titles',
      curVal: popcount(asNonNegNum(readPath(cur, ['titles', 'unlockedMask']))),
      nextVal: popcount(asNonNegNum(readPath(cand, ['titles', 'unlockedMask']))),
      curStr: String(popcount(asNonNegNum(readPath(cur, ['titles', 'unlockedMask'])))),
      nextStr: String(popcount(asNonNegNum(readPath(cand, ['titles', 'unlockedMask'])))),
    },
    {
      key: 'codexUnlocked',
      label: 'Codex Entries',
      curVal: popcount(asNonNegNum(readPath(cur, ['codex', 'unlockedMask']))),
      nextVal: popcount(asNonNegNum(readPath(cand, ['codex', 'unlockedMask']))),
      curStr: String(popcount(asNonNegNum(readPath(cur, ['codex', 'unlockedMask'])))),
      nextStr: String(popcount(asNonNegNum(readPath(cand, ['codex', 'unlockedMask'])))),
    },
    {
      key: 'bestiaryKills',
      label: 'Bestiary Boss Kills',
      curVal: sumBestiaryKills(cur.bestiary),
      nextVal: sumBestiaryKills(cand.bestiary),
      curStr: String(sumBestiaryKills(cur.bestiary)),
      nextStr: String(sumBestiaryKills(cand.bestiary)),
    },
    {
      key: 'bestRushSplit',
      label: 'Best 7-Boss Rush',
      curVal: asNonNegNum(readPath(cur, ['splits', 'bestTotalDs'])),
      nextVal: asNonNegNum(readPath(cand, ['splits', 'bestTotalDs'])),
      curStr: formatDs(readPath(cur, ['splits', 'bestTotalDs'])),
      nextStr: formatDs(readPath(cand, ['splits', 'bestTotalDs'])),
      lowerIsBetter: true,
    },
    {
      key: 'staggerBreaks',
      label: 'Stagger Breaks',
      curVal: asNonNegNum(readPath(cur, ['staggerStats', 'breaksTotal'])),
      nextVal: asNonNegNum(readPath(cand, ['staggerStats', 'breaksTotal'])),
      curStr: String(asNonNegNum(readPath(cur, ['staggerStats', 'breaksTotal']))),
      nextStr: String(asNonNegNum(readPath(cand, ['staggerStats', 'breaksTotal']))),
    },
    {
      key: 'gold',
      label: 'Gold',
      curVal: asNonNegNum(cur.gold ?? readPath(cur, ['idle', 'gold'])),
      nextVal: asNonNegNum(cand.gold ?? readPath(cand, ['idle', 'gold'])),
      curStr: String(Math.floor(asNonNegNum(cur.gold ?? readPath(cur, ['idle', 'gold'])))),
      nextStr: String(Math.floor(asNonNegNum(cand.gold ?? readPath(cand, ['idle', 'gold'])))),
    },
  ];

  const upgrades: SaveFieldDiff[] = [];
  const downgrades: SaveFieldDiff[] = [];
  const changes: SaveFieldDiff[] = [];
  let unchangedCount = 0;

  for (const m of metrics) {
    const direction = classifyNumeric(m.curVal, m.nextVal, m.lowerIsBetter);
    if (direction === 'equal') {
      unchangedCount += 1;
      continue;
    }
    const diff: SaveFieldDiff = {
      key: m.key,
      label: m.label,
      currentDisplay: m.curStr,
      candidateDisplay: m.nextStr,
      direction,
    };
    if (direction === 'upgrade') upgrades.push(diff);
    else if (direction === 'downgrade') downgrades.push(diff);
    else changes.push(diff);
  }

  let recommendation: SaveDiffReport['recommendation'] = 'identical';
  if (downgrades.length > 0 && upgrades.length === 0) recommendation = 'warning_downgrade';
  else if (downgrades.length > 0 && upgrades.length > 0) recommendation = 'mixed_review';
  else if (upgrades.length > 0 || changes.length > 0) recommendation = 'safe_upgrade';

  return {
    valid: true,
    error: null,
    recommendation,
    upgrades,
    downgrades,
    changes,
    unchangedCount,
    hasInvalidNumbers: false,
    candidateBytes,
  };
}

/** Create a bounded pre-import rollback ring storing CRC32-verified JSON snapshots. */
export function createRollbackRing(maxSlots = DEFAULT_ROLLBACK_SLOTS): RollbackRing {
  return {
    maxSlots: Math.min(8, Math.max(1, Math.floor(Number.isFinite(maxSlots) ? maxSlots : DEFAULT_ROLLBACK_SLOTS))),
    entries: [],
    nextSlotId: 1,
  };
}

/** Push the active checkpoint into the rollback ring before applying an import. */
export function pushRollbackSnapshot(
  ring: RollbackRing,
  snapshot: unknown,
  label = 'Pre-import snapshot'
): RollbackEntry | null {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return null;
  let payloadJson = '';
  try {
    payloadJson = JSON.stringify(snapshot);
  } catch {
    return null;
  }
  const bytes = utf8Bytes(payloadJson);
  if (bytes.length > MAX_IMPORT_BYTES) return null;

  const entry: RollbackEntry = {
    slotId: ring.nextSlotId,
    label: String(label ?? '').replace(/[\r\n\t<>]/g, '').trim().slice(0, 32) || 'Snapshot',
    crc32Hex: toHex8(computeCrc32(bytes)),
    bytes: bytes.length,
    payloadJson,
  };
  ring.nextSlotId += 1;
  ring.entries.push(entry);
  while (ring.entries.length > ring.maxSlots) {
    ring.entries.shift();
  }
  return entry;
}

/** Restore and CRC32-verify a snapshot from the rollback ring by `slotId` (or most recent). */
export function restoreRollbackSnapshot<T = Record<string, unknown>>(
  ring: RollbackRing,
  slotId?: number
): { ok: boolean; data: T | null; error: string | null } {
  if (ring.entries.length === 0) {
    return { ok: false, data: null, error: 'ring_empty' };
  }
  const entry =
    slotId !== undefined
      ? ring.entries.find((e) => e.slotId === slotId)
      : ring.entries[ring.entries.length - 1];
  if (!entry) return { ok: false, data: null, error: 'slot_not_found' };

  const actualCrc = toHex8(computeCrc32(utf8Bytes(entry.payloadJson)));
  if (actualCrc !== entry.crc32Hex) {
    return { ok: false, data: null, error: 'checksum_mismatch' };
  }

  try {
    const parsed = JSON.parse(entry.payloadJson);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, data: null, error: 'invalid_payload' };
    }
    return { ok: true, data: parsed as T, error: null };
  } catch {
    return { ok: false, data: null, error: 'invalid_json' };
  }
}
