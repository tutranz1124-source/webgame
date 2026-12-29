// bridgebound/g191-dom-batch.mjs
// G191: Frame-Budgeted DOM Read/Write Batch Flusher.
// Coalesces textContent, hidden, attribute, and data-* updates into a single write phase
// per frame to minimize layout thrashing across #g104-top-stack and drawer views.
// Zero external dependencies; safe in headless/non-DOM environments.

/**
 * Create a coalescing DOM batch flusher with per-element deduplication.
 */
export function createDomBatchFlusher({ maxOpsPerFlush = 128 } = {}) {
  const cap = Math.min(1024, Math.max(16, Math.floor(Number(maxOpsPerFlush) || 128)));
  /** @type {Map<any, { text?: string, hidden?: boolean, attrs?: Map<string, string>, data?: Map<string, string> }>} */
  const pending = new Map();
  let queuedCount = 0;
  let totalFlushed = 0;

  function ensureEntry(el) {
    let entry = pending.get(el);
    if (!entry) {
      if (pending.size >= cap) return null;
      entry = { attrs: new Map(), data: new Map() };
      pending.set(el, entry);
    }
    return entry;
  }

  function setText(el, value) {
    if (!el) return false;
    const entry = ensureEntry(el);
    if (!entry) return false;
    entry.text = String(value ?? '');
    queuedCount += 1;
    return true;
  }

  function setHidden(el, hidden) {
    if (!el) return false;
    const entry = ensureEntry(el);
    if (!entry) return false;
    entry.hidden = Boolean(hidden);
    queuedCount += 1;
    return true;
  }

  function setAttr(el, name, value) {
    if (!el || !name) return false;
    const entry = ensureEntry(el);
    if (!entry) return false;
    entry.attrs.set(String(name), String(value ?? ''));
    queuedCount += 1;
    return true;
  }

  function setData(el, key, value) {
    if (!el || !key) return false;
    const entry = ensureEntry(el);
    if (!entry) return false;
    entry.data.set(String(key), String(value ?? ''));
    queuedCount += 1;
    return true;
  }

  function flush() {
    let applied = 0;
    for (const [el, entry] of pending.entries()) {
      if (entry.text !== undefined && el.textContent !== entry.text) {
        el.textContent = entry.text;
        applied += 1;
      }
      if (entry.hidden !== undefined && el.hidden !== entry.hidden) {
        el.hidden = entry.hidden;
        applied += 1;
      }
      if (entry.attrs && entry.attrs.size > 0) {
        for (const [k, v] of entry.attrs.entries()) {
          if (typeof el.setAttribute === 'function') {
            el.setAttribute(k, v);
            applied += 1;
          }
        }
      }
      if (entry.data && entry.data.size > 0 && el.dataset) {
        for (const [k, v] of entry.data.entries()) {
          el.dataset[k] = v;
          applied += 1;
        }
      }
    }
    pending.clear();
    queuedCount = 0;
    totalFlushed += applied;
    return applied;
  }

  return {
    setText,
    setHidden,
    setAttr,
    setData,
    flush,
    clear() {
      pending.clear();
      queuedCount = 0;
    },
    getStats() {
      return {
        pendingElements: pending.size,
        queuedCount,
        totalFlushed,
      };
    },
  };
}
