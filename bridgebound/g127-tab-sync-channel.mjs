// bridgebound/g127-tab-sync-channel.mjs
// G127 (Browser Adapter): Zero-disk BroadcastChannel IPC with localStorage `storage` fallback,
// echo rejection via senderTabId, and monotonic Lamport sequence ordering.
// Design references:
// - dev.to (Mar 2026) "Real-time React: Syncing State Across Browser Tabs"
// - dpopstudio.co (Oct 2026) multi-tab BroadcastChannel envelope pattern

export function createTabSyncChannel({
  channelId = 'bridgebound-sync',
  tabId,
  schemaVersion = 1,
  storageKey = 'bridgebound_sync_ping',
  onMessage = null,
} = {}) {
  if (!tabId) {
    throw new Error('createTabSyncChannel requires an explicit unique tabId');
  }

  let lamport = 0;
  let lastAppliedLamport = 0;
  let lastAppliedSender = tabId;

  const channel =
    typeof BroadcastChannel === 'function' ? new BroadcastChannel(channelId) : null;

  function handleEnvelope(raw) {
    if (!raw || typeof raw !== 'object') return;
    if (raw.channelId !== channelId) return;
    if (raw.senderTabId === tabId) return; // Echo guard
    if (raw.schemaVersion !== schemaVersion) return;
    if (!Number.isInteger(raw.lamport) || raw.lamport < 0) return;

    const cmp =
      raw.lamport !== lastAppliedLamport
        ? raw.lamport - lastAppliedLamport
        : raw.senderTabId === lastAppliedSender
          ? 0
          : raw.senderTabId < lastAppliedSender
            ? -1
            : 1;
    if (cmp <= 0) return; // Reject stale / out-of-order

    lamport = Math.max(lamport, raw.lamport) + 1;
    lastAppliedLamport = raw.lamport;
    lastAppliedSender = raw.senderTabId;
    if (typeof onMessage === 'function') onMessage(raw);
  }

  const onChannelMsg = (event) => handleEnvelope(event?.data);
  const onStorageMsg = (event) => {
    if (!event || event.key !== storageKey || !event.newValue) return;
    try {
      handleEnvelope(JSON.parse(event.newValue));
    } catch {
      // Ignore malformed storage entries safely.
    }
  };

  if (channel) {
    channel.addEventListener('message', onChannelMsg);
  } else if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('storage', onStorageMsg);
  }

  return {
    publish(type, payload) {
      lamport += 1;
      lastAppliedLamport = lamport;
      lastAppliedSender = tabId;
      const envelope = {
        channelId,
        senderTabId: tabId,
        lamport,
        type,
        schemaVersion,
        payload,
      };
      if (channel) {
        channel.postMessage(envelope);
        return true;
      }
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(storageKey, JSON.stringify(envelope));
          return true;
        } catch {
          return false;
        }
      }
      return false;
    },
    getLamport: () => lamport,
    dispose() {
      if (channel) {
        channel.removeEventListener('message', onChannelMsg);
        channel.close();
      } else if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('storage', onStorageMsg);
      }
    },
  };
}
