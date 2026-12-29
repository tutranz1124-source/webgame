// bridgebound/g16-pins/a/src/core/bridgebound-replay-tape.ts
// G114: Compact deterministic Replay Input Tape codec using unsigned LEB128 delta encoding,
// pure-JS Base64url serialization, and IEEE CRC32 (0xEDB88320) integrity verification.
// Design references:
// - LEB128 unsigned varint encoding (minhducsun2002/leb128 pattern)
// - sx4im/chronos (deterministic replay capsule + static integrity checking)
// - CRC32 reversed polynomial 0xEDB88320 (zero dependencies, browser + Node compatible)
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type TapeActionId =
  | 'flask_1'
  | 'flask_2'
  | 'flask_3'
  | 'brace'
  | 'dash'
  | 'accept_encounter'
  | 'skip_encounter'
  | 'toggle_auto_flask'
  | 'waygate_pick_1'
  | 'waygate_pick_2'
  | 'waygate_pick_3';

export interface ReplayTapeEntry {
  tick: number;
  action: TapeActionId;
}

export interface ReplayTape {
  version: number;
  seedHash: number;
  entries: ReplayTapeEntry[];
}

export interface ReplayTapeDecodeResult {
  ok: boolean;
  tape: ReplayTape | null;
  error:
    | null
    | 'invalid_base64'
    | 'too_short'
    | 'bad_magic'
    | 'bad_version'
    | 'bad_checksum'
    | 'truncated_varint'
    | 'too_many_actions'
    | 'unknown_action';
}

export const TAPE_MAGIC_BYTE_0 = 0x42; // 'B' (Bridgebound)
export const TAPE_MAGIC_BYTE_1 = 0x54; // 'T' (Tape)
export const TAPE_FORMAT_VERSION = 1;
export const MAX_TAPE_ACTIONS = 2048;

const ACTION_TO_CODE: Readonly<Record<TapeActionId, number>> = {
  flask_1: 1,
  flask_2: 2,
  flask_3: 3,
  brace: 4,
  dash: 5,
  accept_encounter: 6,
  skip_encounter: 7,
  toggle_auto_flask: 8,
  waygate_pick_1: 9,
  waygate_pick_2: 10,
  waygate_pick_3: 11,
} as const;

const CODE_TO_ACTION: Readonly<Record<number, TapeActionId>> = {
  1: 'flask_1',
  2: 'flask_2',
  3: 'flask_3',
  4: 'brace',
  5: 'dash',
  6: 'accept_encounter',
  7: 'skip_encounter',
  8: 'toggle_auto_flask',
  9: 'waygate_pick_1',
  10: 'waygate_pick_2',
  11: 'waygate_pick_3',
} as const;

const B64URL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const B64URL_LOOKUP: ReadonlyMap<string, number> = (() => {
  const map = new Map<string, number>();
  for (let i = 0; i < B64URL_ALPHABET.length; i += 1) {
    map.set(B64URL_ALPHABET[i], i);
  }
  return map;
})();

const CRC32_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

/** Standard unsigned IEEE CRC32 (matches zlib / java.util.zip.CRC32). */
export function computeCrc32(bytes: Uint8Array, length = bytes.length): number {
  let crc = 0xffffffff;
  const limit = Math.min(bytes.length, Math.max(0, length));
  for (let i = 0; i < limit; i += 1) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Encode unsigned 32-bit integer as LEB128 varint bytes. */
export function encodeUleb128(value: number, target: number[]): void {
  let v = Math.floor(Number.isFinite(value) && value >= 0 ? value : 0) >>> 0;
  do {
    let byte = v & 0x7f;
    v >>>= 7;
    if (v !== 0) byte |= 0x80;
    target.push(byte);
  } while (v !== 0);
}

/** Decode unsigned 32-bit LEB128 varint with overflow & truncation guards. */
export function decodeUleb128(
  bytes: Uint8Array,
  offset: number
): { value: number; nextOffset: number } | null {
  let result = 0;
  let shift = 0;
  let idx = offset;
  while (idx < bytes.length) {
    const byte = bytes[idx];
    idx += 1;
    if (shift === 28 && (byte & 0xf0) !== 0) return null;
    result |= (byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) {
      return { value: result >>> 0, nextOffset: idx };
    }
    shift += 7;
    if (shift > 28) return null;
  }
  return null;
}

/** Pure-JS Base64url encoder (no padding, works identically in Node and browsers). */
export function bytesToBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;

    out += B64URL_ALPHABET[b0 >>> 2];
    out += B64URL_ALPHABET[((b0 & 0x03) << 4) | (b1 >>> 4)];
    if (has1) {
      out += B64URL_ALPHABET[((b1 & 0x0f) << 2) | (b2 >>> 6)];
    }
    if (has2) {
      out += B64URL_ALPHABET[b2 & 0x3f];
    }
  }
  return out;
}

/** Pure-JS strict Base64url decoder. */
export function base64UrlToBytes(input: string): Uint8Array | null {
  if (typeof input !== 'string') return null;
  const s = input.trim();
  if (s.length === 0 || s.length % 4 === 1) return null;

  const out: number[] = [];
  for (let i = 0; i < s.length; i += 4) {
    const c0 = B64URL_LOOKUP.get(s[i]);
    const c1 = B64URL_LOOKUP.get(s[i + 1]);
    if (c0 === undefined || c1 === undefined) return null;
    out.push(((c0 << 2) | (c1 >>> 4)) & 0xff);

    if (i + 2 < s.length) {
      const c2 = B64URL_LOOKUP.get(s[i + 2]);
      if (c2 === undefined) return null;
      out.push((((c1 & 0x0f) << 4) | (c2 >>> 2)) & 0xff);

      if (i + 3 < s.length) {
        const c3 = B64URL_LOOKUP.get(s[i + 3]);
        if (c3 === undefined) return null;
        out.push((((c2 & 0x03) << 6) | c3) & 0xff);
      }
    }
  }
  return new Uint8Array(out);
}

/** Encode a deterministic ReplayTape into a compact Base64url string (0 B saved checkpoint). */
export function encodeReplayTape(tape: ReplayTape): string {
  const bytes: number[] = [TAPE_MAGIC_BYTE_0, TAPE_MAGIC_BYTE_1, TAPE_FORMAT_VERSION];
  encodeUleb128(tape.seedHash >>> 0, bytes);

  const sorted = tape.entries
    .slice(0, MAX_TAPE_ACTIONS)
    .filter((e) => Number.isFinite(e.tick) && e.tick >= 0 && Object.prototype.hasOwnProperty.call(ACTION_TO_CODE, e.action))
    .sort((a, b) => a.tick - b.tick);

  encodeUleb128(sorted.length, bytes);
  let prevTick = 0;
  for (const entry of sorted) {
    const tick = Math.floor(entry.tick);
    const delta = Math.max(0, tick - prevTick);
    prevTick = tick;
    encodeUleb128(delta, bytes);
    bytes.push(ACTION_TO_CODE[entry.action]);
  }

  const body = new Uint8Array(bytes);
  const crc = computeCrc32(body);
  const withCrc = new Uint8Array(body.length + 4);
  withCrc.set(body, 0);
  withCrc[body.length] = (crc >>> 24) & 0xff;
  withCrc[body.length + 1] = (crc >>> 16) & 0xff;
  withCrc[body.length + 2] = (crc >>> 8) & 0xff;
  withCrc[body.length + 3] = crc & 0xff;
  return bytesToBase64Url(withCrc);
}

/** Decode & strictly verify magic bytes, version, CRC32, bounds, and action codes. */
export function decodeReplayTape(encoded: string): ReplayTapeDecodeResult {
  const bytes = base64UrlToBytes(encoded);
  if (!bytes) return { ok: false, tape: null, error: 'invalid_base64' };
  if (bytes.length < 9) return { ok: false, tape: null, error: 'too_short' };
  if (bytes[0] !== TAPE_MAGIC_BYTE_0 || bytes[1] !== TAPE_MAGIC_BYTE_1) {
    return { ok: false, tape: null, error: 'bad_magic' };
  }
  if (bytes[2] !== TAPE_FORMAT_VERSION) {
    return { ok: false, tape: null, error: 'bad_version' };
  }

  const payloadLen = bytes.length - 4;
  const storedCrc =
    ((bytes[payloadLen] << 24) |
      (bytes[payloadLen + 1] << 16) |
      (bytes[payloadLen + 2] << 8) |
      bytes[payloadLen + 3]) >>> 0;
  const computedCrc = computeCrc32(bytes, payloadLen);
  if (storedCrc !== computedCrc) {
    return { ok: false, tape: null, error: 'bad_checksum' };
  }

  const seedDec = decodeUleb128(bytes, 3);
  if (!seedDec || seedDec.nextOffset > payloadLen) {
    return { ok: false, tape: null, error: 'truncated_varint' };
  }
  const countDec = decodeUleb128(bytes, seedDec.nextOffset);
  if (!countDec || countDec.nextOffset > payloadLen) {
    return { ok: false, tape: null, error: 'truncated_varint' };
  }
  if (countDec.value > MAX_TAPE_ACTIONS) {
    return { ok: false, tape: null, error: 'too_many_actions' };
  }

  const entries: ReplayTapeEntry[] = [];
  let cursor = countDec.nextOffset;
  let tick = 0;

  for (let i = 0; i < countDec.value; i += 1) {
    const deltaDec = decodeUleb128(bytes, cursor);
    if (!deltaDec || deltaDec.nextOffset >= payloadLen) {
      return { ok: false, tape: null, error: 'truncated_varint' };
    }
    cursor = deltaDec.nextOffset;
    const code = bytes[cursor];
    cursor += 1;
    const action = CODE_TO_ACTION[code];
    if (!action) {
      return { ok: false, tape: null, error: 'unknown_action' };
    }
    tick += deltaDec.value;
    entries.push({ tick, action });
  }

  return {
    ok: true,
    tape: {
      version: TAPE_FORMAT_VERSION,
      seedHash: seedDec.value,
      entries,
    },
    error: null,
  };
}
