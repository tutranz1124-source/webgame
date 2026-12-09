// One RAF owner. Blockers are independent (visibility, context loss, etc.).
export function createFrameLoop({request, cancel, step, onError = error => { throw error; }}) {
  let running = false, pending = null, previous = null;
  const blockers = new Set();
  function schedule() {
    if (running && !blockers.size && pending === null) pending = request(tick);
  }
  function unschedule() {
    if (pending !== null) cancel(pending);
    pending = null;
    previous = null;
  }
  function tick(now) {
    pending = null;
    if (!running || blockers.size) return;
    const frameMs = previous === null ? 0 : Math.max(0, now - previous);
    previous = now;
    try {
      step(now, Math.min(.1, frameMs / 1000), frameMs);
    } catch (error) {
      running = false;
      unschedule();
      onError(error);
      return;
    }
    schedule();
  }
  return {
    start() { running = true; schedule(); },
    stop() { running = false; unschedule(); },
    resetClock() { previous = null; },
    setBlocked(reason, blocked) {
      if (blocked) { blockers.add(reason); unschedule(); }
      else if (blockers.delete(reason)) schedule();
    },
    get blocked() { return blockers.size > 0; }
  };
}

// Rolling, bounded sample window; sort only when the HUD reads a snapshot.
export function createFrameMetrics(capacity = 120) {
  if (!Number.isInteger(capacity) || capacity < 1) throw new RangeError('Invalid sample capacity');
  const samples = new Float64Array(capacity);
  let count = 0, cursor = 0;
  return {
    record(ms) {
      if (!Number.isFinite(ms) || ms <= 0) return;
      samples[cursor] = ms;
      cursor = (cursor + 1) % capacity;
      count = Math.min(count + 1, capacity);
    },
    reset() { count = cursor = 0; },
    snapshot() {
      if (!count) return null;
      const sorted = samples.slice(0, count).sort();
      const meanMs = sorted.reduce((sum, n) => sum + n, 0) / count;
      return { count, fps: 1000 / meanMs, meanMs, p95Ms: sorted[Math.ceil(count * .95) - 1] };
    }
  };
}
