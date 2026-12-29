// bridgebound/g16-pins/a/src/core/bridgebound-tab-sync.ts
// G127 (Core): Pure Lamport Logical Clock & Echo-Safe Envelope Resolver for Multi-Tab Sync.
// Design references:
// - dpopstudio.co (Oct 2026) multi-tab BroadcastChannel envelope pattern:
//   senderTabId echo rejection + monotonic sequence check against out-of-order updates.
// - dev.to (Mar 2026) pairing localStorage persistence with BroadcastChannel IPC.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type TabSyncMessageType = 'SAVE_COMMITTED' | 'TAB_PING' | 'LEADER_CLAIM' | 'SETTINGS_UPDATED';

export interface TabSyncEnvelope<T = unknown> {
  channelId: string;
  senderTabId: string;
  /** Monotonic Lamport logical timestamp (never relies on wall-clock Date.now()). */
  lamport: number;
  type: TabSyncMessageType;
  schemaVersion: number;
  payload: T;
}

export interface TabSyncClockState {
  channelId: string;
  tabId: string;
  lamport: number;
  lastAppliedLamport: number;
  lastAppliedSender: string;
  schemaVersion: number;
  rejectedEchoes: number;
  rejectedStale: number;
}

export interface TabSyncEvalResult<T = unknown> {
  accept: boolean;
  reason: 'accepted' | 'invalid_envelope' | 'wrong_channel' | 'echo' | 'version_mismatch' | 'stale';
  envelope: TabSyncEnvelope<T> | null;
}

const VALID_TYPES: ReadonlySet<string> = new Set([
  'SAVE_COMMITTED',
  'TAB_PING',
  'LEADER_CLAIM',
  'SETTINGS_UPDATED',
]);

export function createTabSyncClock(params: {
  channelId: string;
  tabId: string;
  schemaVersion?: number;
  initialLamport?: number;
}): TabSyncClockState {
  const safeLamport = clampNonNegInt(params.initialLamport ?? 0);
  return {
    channelId: String(params.channelId || 'bridgebound-sync'),
    tabId: String(params.tabId || 'tab-0'),
    lamport: safeLamport,
    lastAppliedLamport: safeLamport,
    lastAppliedSender: String(params.tabId || 'tab-0'),
    schemaVersion: Math.max(1, clampNonNegInt(params.schemaVersion ?? 1)),
    rejectedEchoes: 0,
    rejectedStale: 0,
  };
}

/** Deterministic total ordering for Lamport timestamps with lexicographic `senderTabId` tie-break. */
export function compareLamportOrder(
  aLamport: number,
  aSender: string,
  bLamport: number,
  bSender: string
): number {
  if (aLamport !== bLamport) return aLamport - bLamport;
  if (aSender === bSender) return 0;
  return aSender < bSender ? -1 : 1;
}

/** Advance local Lamport clock and wrap an outgoing payload in an echo-safe envelope. */
export function stampOutgoingEnvelope<T>(
  state: TabSyncClockState,
  type: TabSyncMessageType,
  payload: T
): TabSyncEnvelope<T> {
  state.lamport += 1;
  state.lastAppliedLamport = state.lamport;
  state.lastAppliedSender = state.tabId;
  return {
    channelId: state.channelId,
    senderTabId: state.tabId,
    lamport: state.lamport,
    type,
    schemaVersion: state.schemaVersion,
    payload,
  };
}

/**
 * Validate and order an incoming cross-tab message.
 * Rejects echoes, wrong channels, mismatched schemas, and stale/out-of-order deliveries.
 */
export function evaluateIncomingEnvelope<T = unknown>(
  state: TabSyncClockState,
  raw: unknown
): TabSyncEvalResult<T> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { accept: false, reason: 'invalid_envelope', envelope: null };
  }
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.channelId !== 'string' ||
    typeof obj.senderTabId !== 'string' ||
    typeof obj.lamport !== 'number' ||
    !Number.isInteger(obj.lamport) ||
    obj.lamport < 0 ||
    typeof obj.type !== 'string' ||
    !VALID_TYPES.has(obj.type) ||
    typeof obj.schemaVersion !== 'number' ||
    !Number.isInteger(obj.schemaVersion)
  ) {
    return { accept: false, reason: 'invalid_envelope', envelope: null };
  }

  if (obj.channelId !== state.channelId) {
    return { accept: false, reason: 'wrong_channel', envelope: null };
  }
  if (obj.senderTabId === state.tabId) {
    state.rejectedEchoes += 1;
    return { accept: false, reason: 'echo', envelope: null };
  }
  if (obj.schemaVersion !== state.schemaVersion) {
    return { accept: false, reason: 'version_mismatch', envelope: null };
  }

  const order = compareLamportOrder(
    obj.lamport,
    obj.senderTabId,
    state.lastAppliedLamport,
    state.lastAppliedSender
  );
  if (order <= 0) {
    state.rejectedStale += 1;
    // Still advance local Lamport clock conservatively? No for stale replay; only accept newer.
    return { accept: false, reason: 'stale', envelope: null };
  }

  state.lamport = Math.max(state.lamport, obj.lamport) + 1;
  state.lastAppliedLamport = obj.lamport;
  state.lastAppliedSender = obj.senderTabId;

  return {
    accept: true,
    reason: 'accepted',
    envelope: {
      channelId: obj.channelId,
      senderTabId: obj.senderTabId,
      lamport: obj.lamport,
      type: obj.type as TabSyncMessageType,
      schemaVersion: obj.schemaVersion,
      payload: obj.payload as T,
    },
  };
}

function clampNonNegInt(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.floor(value);
}
