// bridgebound/g16-pins/a/src/core/bridgebound-event-bus.ts
// G170: Headless Tick-Clock Deterministic Event Bus.
// Decouples G105-G169 systems with priority-ordered listeners (tie-broken by insertion seq),
// bounded re-entrancy depth (<= 4), deferred end-of-tick flush queues, and error isolation.
// Zero external dependencies, zero Math.random(), zero wall-clock calls.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type BusHandler<TPayload = unknown> = (payload: TPayload, eventName: string) => void;

interface BusListenerEntry {
  id: number;
  eventName: string;
  priority: number;
  once: boolean;
  handler: BusHandler<unknown>;
}

interface DeferredBusEvent {
  eventName: string;
  payload: unknown;
}

export interface EventBusStats {
  emittedCount: number;
  deferredCount: number;
  droppedDeferred: number;
  listenerErrors: number;
  maxDepthReached: number;
  listenerCount: number;
}

export interface DeterministicEventBus {
  on<TPayload = unknown>(
    eventName: string,
    handler: BusHandler<TPayload>,
    options?: { priority?: number; once?: boolean }
  ): () => void;
  once<TPayload = unknown>(
    eventName: string,
    handler: BusHandler<TPayload>,
    options?: { priority?: number }
  ): () => void;
  emit<TPayload = unknown>(eventName: string, payload: TPayload): number;
  enqueue<TPayload = unknown>(eventName: string, payload: TPayload): boolean;
  flushDeferred(): number;
  clear(eventName?: string): void;
  getStats(): EventBusStats;
}

export const DEFAULT_MAX_REENTRANCY_DEPTH = 4;
export const DEFAULT_MAX_DEFERRED_QUEUE = 256;

/**
 * Create a deterministic priority-ordered event bus.
 * - Listeners run highest `priority` first; ties run strictly in registration order.
 * - Re-entrant emissions past `maxReentrancyDepth` queue safely into `flushDeferred()`.
 */
export function createDeterministicEventBus(options?: {
  maxReentrancyDepth?: number;
  maxDeferredQueue?: number;
  onListenerError?: (eventName: string, err: unknown) => void;
}): DeterministicEventBus {
  const maxDepth = Math.min(8, Math.max(1, Math.floor(options?.maxReentrancyDepth ?? DEFAULT_MAX_REENTRANCY_DEPTH)));
  const maxQueue = Math.min(2048, Math.max(16, Math.floor(options?.maxDeferredQueue ?? DEFAULT_MAX_DEFERRED_QUEUE)));
  const onError = options?.onListenerError;

  const byEvent = new Map<string, BusListenerEntry[]>();
  const deferredQueue: DeferredBusEvent[] = [];

  let nextListenerId = 1;
  let currentDepth = 0;
  let emittedCount = 0;
  let deferredCount = 0;
  let droppedDeferred = 0;
  let listenerErrors = 0;
  let maxDepthReached = 0;

  function sortBucket(bucket: BusListenerEntry[]): void {
    bucket.sort((a, b) => (b.priority !== a.priority ? b.priority - a.priority : a.id - b.id));
  }

  function totalListeners(): number {
    let sum = 0;
    for (const list of byEvent.values()) {
      sum += list.length;
    }
    return sum;
  }

  function removeListener(eventName: string, listenerId: number): void {
    const bucket = byEvent.get(eventName);
    if (!bucket) return;
    const idx = bucket.findIndex((e) => e.id === listenerId);
    if (idx >= 0) bucket.splice(idx, 1);
    if (bucket.length === 0) byEvent.delete(eventName);
  }

  function on<TPayload = unknown>(
    eventName: string,
    handler: BusHandler<TPayload>,
    opts?: { priority?: number; once?: boolean }
  ): () => void {
    const name = String(eventName ?? '').trim();
    if (!name || typeof handler !== 'function') {
      return () => {};
    }

    const entry: BusListenerEntry = {
      id: nextListenerId++,
      eventName: name,
      priority: Number.isFinite(opts?.priority) ? Math.floor(opts?.priority as number) : 0,
      once: Boolean(opts?.once),
      handler: handler as BusHandler<unknown>,
    };

    let bucket = byEvent.get(name);
    if (!bucket) {
      bucket = [];
      byEvent.set(name, bucket);
    }
    bucket.push(entry);
    sortBucket(bucket);

    let active = true;
    return () => {
      if (!active) return;
      active = false;
      removeListener(name, entry.id);
    };
  }

  function once<TPayload = unknown>(
    eventName: string,
    handler: BusHandler<TPayload>,
    opts?: { priority?: number }
  ): () => void {
    return on(eventName, handler, { priority: opts?.priority, once: true });
  }

  function enqueue<TPayload = unknown>(eventName: string, payload: TPayload): boolean {
    if (deferredQueue.length >= maxQueue) {
      droppedDeferred += 1;
      return false;
    }
    deferredQueue.push({ eventName, payload });
    deferredCount += 1;
    return true;
  }

  function emit<TPayload = unknown>(eventName: string, payload: TPayload): number {
    if (currentDepth >= maxDepth) {
      enqueue(eventName, payload);
      return 0;
    }

    const bucket = byEvent.get(eventName);
    emittedCount += 1;
    if (!bucket || bucket.length === 0) return 0;

    // Snapshot array so listener mutations during dispatch stay deterministic.
    const snapshot = bucket.slice();
    let invoked = 0;
    currentDepth += 1;
    if (currentDepth > maxDepthReached) {
      maxDepthReached = currentDepth;
    }

    try {
      for (let i = 0; i < snapshot.length; i += 1) {
        const entry = snapshot[i];
        if (entry.once) {
          removeListener(eventName, entry.id);
        }
        invoked += 1;
        try {
          entry.handler(payload, eventName);
        } catch (err) {
          listenerErrors += 1;
          if (typeof onError === 'function') {
            onError(eventName, err);
          }
        }
      }
    } finally {
      currentDepth -= 1;
    }

    return invoked;
  }

  /** Drain queued events at the end of a simulation tick (bounded loop prevents livelock). */
  function flushDeferred(): number {
    let processed = 0;
    const drainCap = maxQueue;
    while (deferredQueue.length > 0 && processed < drainCap) {
      const next = deferredQueue.shift();
      if (!next) break;
      emit(next.eventName, next.payload);
      processed += 1;
    }
    return processed;
  }

  function clear(eventName?: string): void {
    if (eventName !== undefined) {
      byEvent.delete(eventName);
      return;
    }
    byEvent.clear();
    deferredQueue.length = 0;
  }

  return {
    on,
    once,
    emit,
    enqueue,
    flushDeferred,
    clear,
    getStats(): EventBusStats {
      return {
        emittedCount,
        deferredCount,
        droppedDeferred,
        listenerErrors,
        maxDepthReached,
        listenerCount: totalListeners(),
      };
    },
  };
}
