// bridgebound/g16-pins/a/src/core/bridgebound-save-envelope.ts
// G116: Versioned Save Integrity Envelope & Sequential Migration Chain (standalone companion
// to protected `g30-checkpoint-store.mjs`).
// Design references:
// - Saleae's typescript-migration (sequential pure upgrade functions per schema version)
// - React Text Game migration validation (shortest-path chaining, orphan/cycle checks)
// - IEEE CRC32 (0xEDB88320) payload verification to detect localStorage truncation/corruption.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

import { computeCrc32 } from './bridgebound-replay-tape.ts';

export interface SaveEnvelope<T = unknown> {
  v: number;
  crc32: string;
  data: T;
}

export interface SaveMigrationStep {
  from: number;
  to: number;
  description: string;
  migrate: (data: Record<string, unknown>) => Record<string, unknown>;
}

export interface SaveUnwrapResult<T = Record<string, unknown>> {
  ok: boolean;
  data: T | null;
  migratedFrom: number | null;
  appliedSteps: number;
  error:
    | null
    | 'invalid_json'
    | 'invalid_envelope'
    | 'checksum_mismatch'
    | 'missing_migration_path'
    | 'migration_failed';
}

const CRC_HEX_RE = /^[0-9a-f]{8}$/;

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

function toHex8(value: number): string {
  return (value >>> 0).toString(16).padStart(8, '0');
}

/** Wrap a plain checkpoint object with version + CRC32 checksum string. */
export function wrapSaveEnvelope<T extends Record<string, unknown>>(
  data: T,
  version: number
): string {
  const safeVersion = Math.max(1, Math.floor(Number.isFinite(version) ? version : 1));
  const canonicalJson = JSON.stringify(data);
  const crc32 = toHex8(computeCrc32(utf8Bytes(canonicalJson)));
  const envelope: SaveEnvelope<T> = { v: safeVersion, crc32, data };
  return JSON.stringify(envelope);
}

/**
 * Find the shortest sequential migration path from `fromVersion` to `targetVersion` via BFS.
 * Returns null if unreachable or cyclic.
 */
export function findMigrationPath(
  migrations: readonly SaveMigrationStep[],
  fromVersion: number,
  targetVersion: number
): SaveMigrationStep[] | null {
  if (fromVersion === targetVersion) return [];
  const queue: Array<{ version: number; path: SaveMigrationStep[] }> = [
    { version: fromVersion, path: [] },
  ];
  const visited = new Set<number>([fromVersion]);

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    for (const step of migrations) {
      if (step.from !== current.version || visited.has(step.to)) continue;
      const nextPath = [...current.path, step];
      if (step.to === targetVersion) return nextPath;
      visited.add(step.to);
      queue.push({ version: step.to, path: nextPath });
    }
  }
  return null;
}

/**
 * Safely parse, CRC32-verify, and migrate a versioned save envelope string.
 * Never throws or silently discards corrupted data; caller decides fallback behavior.
 */
export function unwrapAndMigrateSave<T = Record<string, unknown>>(
  rawJson: string,
  targetVersion: number,
  migrations: readonly SaveMigrationStep[] = []
): SaveUnwrapResult<T> {
  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    return { ok: false, data: null, migratedFrom: null, appliedSteps: 0, error: 'invalid_json' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, data: null, migratedFrom: null, appliedSteps: 0, error: 'invalid_json' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, data: null, migratedFrom: null, appliedSteps: 0, error: 'invalid_envelope' };
  }

  const env = parsed as Record<string, unknown>;
  const version = env.v;
  const crc = env.crc32;
  const data = env.data;

  if (
    typeof version !== 'number' ||
    !Number.isInteger(version) ||
    version < 1 ||
    typeof crc !== 'string' ||
    !CRC_HEX_RE.test(crc) ||
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data)
  ) {
    return { ok: false, data: null, migratedFrom: null, appliedSteps: 0, error: 'invalid_envelope' };
  }

  const recomputed = toHex8(computeCrc32(utf8Bytes(JSON.stringify(data))));
  if (recomputed !== crc) {
    return {
      ok: false,
      data: null,
      migratedFrom: version,
      appliedSteps: 0,
      error: 'checksum_mismatch',
    };
  }

  if (version === targetVersion) {
    return {
      ok: true,
      data: data as T,
      migratedFrom: null,
      appliedSteps: 0,
      error: null,
    };
  }

  const path = findMigrationPath(migrations, version, targetVersion);
  if (!path) {
    return {
      ok: false,
      data: null,
      migratedFrom: version,
      appliedSteps: 0,
      error: 'missing_migration_path',
    };
  }

  let working: Record<string, unknown> = { ...(data as Record<string, unknown>) };
  try {
    for (const step of path) {
      working = step.migrate(working);
    }
  } catch {
    return {
      ok: false,
      data: null,
      migratedFrom: version,
      appliedSteps: 0,
      error: 'migration_failed',
    };
  }

  return {
    ok: true,
    data: working as T,
    migratedFrom: version,
    appliedSteps: path.length,
    error: null,
  };
}
