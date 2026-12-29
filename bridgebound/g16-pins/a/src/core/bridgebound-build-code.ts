// bridgebound/g16-pins/a/src/core/bridgebound-build-code.ts
// G174: Compact Versioned Build Share Code Codec (`BB1-<base64url>`) with CRC32 Integrity.
// Distinct from G114 (action replay tape) and G108 (daily seed URL token): packs a player's
// active build configuration into a short shareable string (~20-28 chars) plus structural diffing.
// Reuses `computeCrc32`, `bytesToBase64Url`, and `base64UrlToBytes` from `bridgebound-replay-tape.ts`.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

import {
  base64UrlToBytes,
  bytesToBase64Url,
  computeCrc32,
} from './bridgebound-replay-tape.ts';

export type BuildRealmCode = 'citadel' | 'frost' | 'hollow';
export type BuildWeaponStyle = 'impact' | 'flurry' | 'hunt';

export interface BuildSnapshotInput {
  realm: BuildRealmCode;
  weaponStyle: BuildWeaponStyle;
  rushTier: number;
  heatMask: number;
  autoFlask: boolean;
  assistEnabled: boolean;
  catalystIds: readonly string[];
  draftCardIds: readonly string[];
  activeTitleId?: string | null;
}

export interface BuildDecodeResult {
  ok: boolean;
  build: BuildSnapshotInput | null;
  error:
    | null
    | 'bad_prefix'
    | 'invalid_base64'
    | 'too_short'
    | 'bad_magic'
    | 'bad_version'
    | 'bad_checksum'
    | 'malformed_field';
}

export const BUILD_CODE_PREFIX = 'BB1-';
export const BUILD_MAGIC_0 = 0x42; // 'B'
export const BUILD_MAGIC_1 = 0x42; // 'B'
export const BUILD_CODE_VERSION = 1;

const REALMS: readonly BuildRealmCode[] = ['citadel', 'frost', 'hollow'] as const;
const STYLES: readonly BuildWeaponStyle[] = ['impact', 'flurry', 'hunt'] as const;

const CATALYST_TABLE: readonly string[] = [
  'glacial_splinter',
  'frostbite_breaker',
  'sanguine_distill',
  'fever_vapor',
  'sundered_plate',
  'arterial_echo',
] as const;

const DRAFT_TABLE: readonly string[] = [
  'brittle_edge',
  'iron_vow',
  'volatile_vial',
  'ashen_tempo',
  'frost_anchor',
  'blood_pact',
  'focused_ward',
  'quick_step',
  'shatter_lens',
  'gilded_burden',
  'echo_sigil',
  'thin_margin',
] as const;

const TITLE_TABLE: readonly string[] = [
  'guard_breaker',
  'hex_breaker',
  'shrine_survivor',
  'caravan_warden',
  'gold_split_runner',
  'pact_ascendant',
  'catalyst_architect',
  'razor_slip',
  'chronicle_keeper',
  'phase_master',
] as const;

/** Encode a build configuration into a compact `BB1-<base64url>` share code with CRC32 tail. */
export function encodeBuildCode(build: BuildSnapshotInput): string {
  const realmIdx = Math.max(0, REALMS.indexOf(build.realm));
  const styleIdx = Math.max(0, STYLES.indexOf(build.weaponStyle));
  const tier = Math.min(999, Math.max(0, Math.floor(Number.isFinite(build.rushTier) ? build.rushTier : 0)));
  const heatMask = Math.min(31, Math.max(0, Math.floor(Number.isFinite(build.heatMask) ? build.heatMask : 0)));
  const flags = (build.autoFlask ? 1 : 0) | (build.assistEnabled ? 2 : 0);

  const catBytes: number[] = [];
  for (const cid of build.catalystIds) {
    const idx = CATALYST_TABLE.indexOf(cid);
    if (idx >= 0 && !catBytes.includes(idx) && catBytes.length < 2) {
      catBytes.push(idx);
    }
  }

  const draftBytes: number[] = [];
  for (const did of build.draftCardIds) {
    const idx = DRAFT_TABLE.indexOf(did);
    if (idx >= 0 && !draftBytes.includes(idx) && draftBytes.length < 3) {
      draftBytes.push(idx);
    }
  }

  const titleIdx = build.activeTitleId ? TITLE_TABLE.indexOf(build.activeTitleId) : -1;
  const titleByte = titleIdx >= 0 ? titleIdx + 1 : 0;

  const payload = [
    BUILD_MAGIC_0,
    BUILD_MAGIC_1,
    BUILD_CODE_VERSION,
    realmIdx & 0xff,
    styleIdx & 0xff,
    (tier >>> 8) & 0xff,
    tier & 0xff,
    heatMask & 0x1f,
    flags & 0xff,
    titleByte & 0xff,
    catBytes.length,
    ...catBytes,
    draftBytes.length,
    ...draftBytes,
  ];

  const body = new Uint8Array(payload);
  const crc = computeCrc32(body);
  const packed = new Uint8Array(body.length + 4);
  packed.set(body, 0);
  packed[body.length] = (crc >>> 24) & 0xff;
  packed[body.length + 1] = (crc >>> 16) & 0xff;
  packed[body.length + 2] = (crc >>> 8) & 0xff;
  packed[body.length + 3] = crc & 0xff;

  return `${BUILD_CODE_PREFIX}${bytesToBase64Url(packed)}`;
}

/** Decode and strictly verify a `BB1-...` build share code. */
export function decodeBuildCode(raw: string): BuildDecodeResult {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (!s.startsWith(BUILD_CODE_PREFIX)) {
    return { ok: false, build: null, error: 'bad_prefix' };
  }
  const bytes = base64UrlToBytes(s.slice(BUILD_CODE_PREFIX.length));
  if (!bytes) return { ok: false, build: null, error: 'invalid_base64' };
  if (bytes.length < 16) return { ok: false, build: null, error: 'too_short' };
  if (bytes[0] !== BUILD_MAGIC_0 || bytes[1] !== BUILD_MAGIC_1) {
    return { ok: false, build: null, error: 'bad_magic' };
  }
  if (bytes[2] !== BUILD_CODE_VERSION) {
    return { ok: false, build: null, error: 'bad_version' };
  }

  const payloadLen = bytes.length - 4;
  const storedCrc =
    ((bytes[payloadLen] << 24) |
      (bytes[payloadLen + 1] << 16) |
      (bytes[payloadLen + 2] << 8) |
      bytes[payloadLen + 3]) >>> 0;
  if (storedCrc !== computeCrc32(bytes, payloadLen)) {
    return { ok: false, build: null, error: 'bad_checksum' };
  }

  const realm = REALMS[bytes[3]];
  const weaponStyle = STYLES[bytes[4]];
  if (!realm || !weaponStyle) {
    return { ok: false, build: null, error: 'malformed_field' };
  }

  const rushTier = Math.min(999, (bytes[5] << 8) | bytes[6]);
  const heatMask = bytes[7] & 0x1f;
  const flags = bytes[8];
  const titleByte = bytes[9];
  if (titleByte > TITLE_TABLE.length) {
    return { ok: false, build: null, error: 'malformed_field' };
  }

  let cursor = 10;
  const catCount = bytes[cursor];
  cursor += 1;
  if (catCount > 2 || cursor + catCount >= payloadLen) {
    return { ok: false, build: null, error: 'malformed_field' };
  }
  const catalystIds: string[] = [];
  for (let i = 0; i < catCount; i += 1) {
    const cid = CATALYST_TABLE[bytes[cursor]];
    cursor += 1;
    if (!cid) return { ok: false, build: null, error: 'malformed_field' };
    catalystIds.push(cid);
  }

  const draftCount = bytes[cursor];
  cursor += 1;
  if (draftCount > 3 || cursor + draftCount !== payloadLen) {
    return { ok: false, build: null, error: 'malformed_field' };
  }
  const draftCardIds: string[] = [];
  for (let i = 0; i < draftCount; i += 1) {
    const did = DRAFT_TABLE[bytes[cursor]];
    cursor += 1;
    if (!did) return { ok: false, build: null, error: 'malformed_field' };
    draftCardIds.push(did);
  }

  return {
    ok: true,
    build: {
      realm,
      weaponStyle,
      rushTier,
      heatMask,
      autoFlask: (flags & 1) !== 0,
      assistEnabled: (flags & 2) !== 0,
      catalystIds,
      draftCardIds,
      activeTitleId: titleByte > 0 ? TITLE_TABLE[titleByte - 1] : null,
    },
    error: null,
  };
}

/** Return concise human-readable field differences between two builds. */
export function diffBuildSnapshots(a: BuildSnapshotInput, b: BuildSnapshotInput): string[] {
  const diffs: string[] = [];
  if (a.realm !== b.realm) diffs.push(`Realm: ${a.realm} → ${b.realm}`);
  if (a.weaponStyle !== b.weaponStyle) diffs.push(`Style: ${a.weaponStyle} → ${b.weaponStyle}`);
  if (a.rushTier !== b.rushTier) diffs.push(`Rush Tier: ${a.rushTier} → ${b.rushTier}`);
  if (a.heatMask !== b.heatMask) diffs.push(`Heat Mask: ${a.heatMask} → ${b.heatMask}`);
  if (a.autoFlask !== b.autoFlask) diffs.push(`Auto-Flask: ${a.autoFlask ? 'ON' : 'OFF'} → ${b.autoFlask ? 'ON' : 'OFF'}`);
  if (a.catalystIds.join(',') !== b.catalystIds.join(',')) {
    diffs.push(`Catalysts: [${a.catalystIds.join(', ') || 'none'}] → [${b.catalystIds.join(', ') || 'none'}]`);
  }
  if (a.draftCardIds.join(',') !== b.draftCardIds.join(',')) {
    diffs.push(`Draft Perks: [${a.draftCardIds.join(', ') || 'none'}] → [${b.draftCardIds.join(', ') || 'none'}]`);
  }
  return diffs;
}
