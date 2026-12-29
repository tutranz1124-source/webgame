// bridgebound/g16-pins/a/src/core/bridgebound-replay-verify.ts
// G143: Rolling FNV-1a Replay State Digest & Divergent-Tick Locator.
// Companion to `bridgebound-replay-tape.ts` (G114): periodically snapshots quantized
// deterministic simulation digests (lockstep/rollback checksum pattern) so version
// drift or balance edits pinpoint the exact tick where playback diverges.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export interface ReplayDigestStateSample {
  tick: number;
  stage: number;
  realm: string;
  heroHp: number;
  heroMaxHp: number;
  bossHp: number;
  bossPoise: number;
  bossPhase: number;
  reactionCount: number;
  flaskChargesSum: number;
  rushTier: number;
  heatMask: number;
}

export interface ReplayDigestCheckpoint {
  tick: number;
  digest: number;
  hex: string;
}

export interface ReplayVerifyStatus {
  checked: boolean;
  ok: boolean;
  tick: number;
  expectedHex: string | null;
  actualHex: string | null;
  divergedAtTick: number | null;
}

export interface DigestManifest {
  version: number;
  intervalTicks: number;
  checkpoints: ReplayDigestCheckpoint[];
}

export const DIGEST_FORMAT_VERSION = 1;
export const DEFAULT_DIGEST_INTERVAL_TICKS = 60;
export const MAX_DIGEST_CHECKPOINTS = 512;

const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const HEX8_RE = /^[0-9a-f]{8}$/;

function mixByte(h: number, byte: number): number {
  return Math.imul(h ^ (byte & 0xff), FNV_PRIME) >>> 0;
}

/** Mix a signed 32-bit quantized integer in big-endian byte order. */
function mixInt32(h: number, value: number): number {
  const safe = Number.isFinite(value) ? (Math.round(value) | 0) : 0;
  let next = mixByte(h, (safe >>> 24) & 0xff);
  next = mixByte(next, (safe >>> 16) & 0xff);
  next = mixByte(next, (safe >>> 8) & 0xff);
  next = mixByte(next, safe & 0xff);
  return next;
}

/** Mix a fixed-point quantized float (scale=100, normalizing -0 -> 0 and clamping bounds). */
function mixQuantized(h: number, value: number, scale = 100): number {
  if (!Number.isFinite(value)) return mixInt32(h, 0);
  const scaled = Math.max(-2_000_000_000, Math.min(2_000_000_000, Math.round(value * scale)));
  return mixInt32(h, scaled === 0 ? 0 : scaled);
}

/** Length-prefixed string mixing prevents collisions across adjacent field boundaries. */
function mixString(h: number, value: string): number {
  const str = String(value ?? '');
  let next = mixInt32(h, str.length);
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    next = mixByte(next, (code >>> 8) & 0xff);
    next = mixByte(next, code & 0xff);
  }
  return next;
}

export function formatDigestHex(digest: number): string {
  return (digest >>> 0).toString(16).padStart(8, '0');
}

/** Compute canonical unsigned 32-bit FNV-1a digest over a quantized simulation sample. */
export function computeStateDigest(sample: ReplayDigestStateSample): number {
  let h = FNV_OFFSET_BASIS;
  h = mixInt32(h, sample.tick);
  h = mixInt32(h, sample.stage);
  h = mixString(h, sample.realm);
  h = mixQuantized(h, sample.heroHp);
  h = mixQuantized(h, sample.heroMaxHp);
  h = mixQuantized(h, sample.bossHp);
  h = mixQuantized(h, sample.bossPoise);
  h = mixInt32(h, sample.bossPhase);
  h = mixInt32(h, sample.reactionCount);
  h = mixQuantized(h, sample.flaskChargesSum);
  h = mixInt32(h, sample.rushTier);
  h = mixInt32(h, sample.heatMask);
  return h >>> 0;
}

/** Create a bounded periodic digest recorder aligned to simulation tick intervals. */
export function createDigestRecorder(
  intervalTicks = DEFAULT_DIGEST_INTERVAL_TICKS,
  maxCheckpoints = MAX_DIGEST_CHECKPOINTS
) {
  const interval = Math.max(1, Math.floor(Number.isFinite(intervalTicks) ? intervalTicks : DEFAULT_DIGEST_INTERVAL_TICKS));
  const cap = Math.min(MAX_DIGEST_CHECKPOINTS, Math.max(8, Math.floor(Number.isFinite(maxCheckpoints) ? maxCheckpoints : MAX_DIGEST_CHECKPOINTS)));
  const checkpoints: ReplayDigestCheckpoint[] = [];
  let lastRecordedTick = -1;

  return {
    intervalTicks: interval,
    maybeRecord(sample: ReplayDigestStateSample): ReplayDigestCheckpoint | null {
      const tick = Math.max(0, Math.floor(Number.isFinite(sample.tick) ? sample.tick : 0));
      if (tick === lastRecordedTick || tick % interval !== 0) return null;
      if (checkpoints.length >= cap) return null;
      const digest = computeStateDigest({ ...sample, tick });
      const cp: ReplayDigestCheckpoint = { tick, digest, hex: formatDigestHex(digest) };
      checkpoints.push(cp);
      lastRecordedTick = tick;
      return cp;
    },
    getManifest(): DigestManifest {
      return {
        version: DIGEST_FORMAT_VERSION,
        intervalTicks: interval,
        checkpoints: checkpoints.map((c) => ({ ...c })),
      };
    },
    reset(): void {
      checkpoints.length = 0;
      lastRecordedTick = -1;
    },
  };
}

/** Strictly hydrate a stored digest manifest, rejecting malformed or oversized entries. */
export function hydrateDigestManifest(raw: unknown): DigestManifest | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (obj.version !== DIGEST_FORMAT_VERSION) return null;
  if (typeof obj.intervalTicks !== 'number' || !Number.isInteger(obj.intervalTicks) || obj.intervalTicks < 1) {
    return null;
  }
  if (!Array.isArray(obj.checkpoints) || obj.checkpoints.length > MAX_DIGEST_CHECKPOINTS) {
    return null;
  }

  const checkpoints: ReplayDigestCheckpoint[] = [];
  let prevTick = -1;
  for (let i = 0; i < obj.checkpoints.length; i += 1) {
    const entry = obj.checkpoints[i];
    if (!entry || typeof entry !== 'object') return null;
    const e = entry as Record<string, unknown>;
    if (
      typeof e.tick !== 'number' ||
      !Number.isInteger(e.tick) ||
      e.tick <= prevTick ||
      typeof e.hex !== 'string' ||
      !HEX8_RE.test(e.hex)
    ) {
      return null;
    }
    const digest = parseInt(e.hex, 16) >>> 0;
    checkpoints.push({ tick: e.tick, digest, hex: e.hex });
    prevTick = e.tick;
  }

  return {
    version: DIGEST_FORMAT_VERSION,
    intervalTicks: obj.intervalTicks,
    checkpoints,
  };
}

/** Create a sequential replay verifier that latches the exact first divergent tick. */
export function createPlaybackVerifier(manifest: DigestManifest) {
  const byTick = new Map<number, ReplayDigestCheckpoint>();
  for (const cp of manifest.checkpoints) {
    byTick.set(cp.tick, cp);
  }
  let firstDivergedTick: number | null = null;
  let checkedCount = 0;

  return {
    verifySample(sample: ReplayDigestStateSample): ReplayVerifyStatus {
      const tick = Math.max(0, Math.floor(Number.isFinite(sample.tick) ? sample.tick : 0));
      const expected = byTick.get(tick);
      if (!expected) {
        return {
          checked: false,
          ok: firstDivergedTick === null,
          tick,
          expectedHex: null,
          actualHex: null,
          divergedAtTick: firstDivergedTick,
        };
      }

      checkedCount += 1;
      const actualDigest = computeStateDigest({ ...sample, tick });
      const actualHex = formatDigestHex(actualDigest);
      const match = actualDigest === expected.digest;
      if (!match && firstDivergedTick === null) {
        firstDivergedTick = tick;
      }

      return {
        checked: true,
        ok: match && firstDivergedTick === null,
        tick,
        expectedHex: expected.hex,
        actualHex,
        divergedAtTick: firstDivergedTick,
      };
    },
    getSummary() {
      return {
        checkedCount,
        totalCheckpoints: byTick.size,
        divergedAtTick: firstDivergedTick,
        inSync: firstDivergedTick === null,
      };
    },
    reset(): void {
      firstDivergedTick = null;
      checkedCount = 0;
    },
  };
}
