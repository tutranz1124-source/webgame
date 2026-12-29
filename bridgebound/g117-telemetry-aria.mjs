// bridgebound/g117-telemetry-aria.mjs
// G117: Streaming O(1) P² Quantile Estimator (Jain & Chlamtac 1985) for zero-memory-growth
// P50 / P95 / P99 frame-time & reaction-spike analytics, plus a throttled ARIA live region
// announcer following MDN & 2026 VoiceOver/NVDA guidance (never pairing role="alert" with
// redundant aria-live="assertive" to prevent double-speaking).

/**
 * Online P² quantile estimator tracking any target percentile (e.g., 0.50, 0.95, 0.99)
 * in O(1) time and constant memory without storing sample arrays.
 */
export function createP2Quantile(targetQuantile = 0.95) {
  const p = Math.min(0.999, Math.max(0.001, Number.isFinite(targetQuantile) ? targetQuantile : 0.95));
  const initial = [];
  const q = [0, 0, 0, 0, 0];
  const n = [1, 2, 3, 4, 5];
  const np = [1, 1 + 2 * p, 1 + 4 * p, 3 + 2 * p, 5];
  const dn = [0, p / 2, p, (1 + p) / 2, 1];
  let count = 0;

  return {
    get count() {
      return count;
    },
    push(sample) {
      if (!Number.isFinite(sample)) return;
      count += 1;

      if (count <= 5) {
        initial.push(sample);
        if (count === 5) {
          initial.sort((a, b) => a - b);
          for (let i = 0; i < 5; i += 1) {
            q[i] = initial[i];
            n[i] = i + 1;
          }
          np[0] = 1;
          np[1] = 1 + 2 * p;
          np[2] = 1 + 4 * p;
          np[3] = 3 + 2 * p;
          np[4] = 5;
        }
        return;
      }

      let k = 0;
      if (sample < q[0]) {
        q[0] = sample;
        k = 0;
      } else if (sample < q[1]) {
        k = 0;
      } else if (sample < q[2]) {
        k = 1;
      } else if (sample < q[3]) {
        k = 2;
      } else if (sample <= q[4]) {
        k = 3;
      } else {
        q[4] = sample;
        k = 3;
      }

      for (let i = k + 1; i < 5; i += 1) {
        n[i] += 1;
      }
      for (let i = 0; i < 5; i += 1) {
        np[i] += dn[i];
      }

      for (let i = 1; i <= 3; i += 1) {
        const d = np[i] - n[i];
        if ((d >= 1 && n[i + 1] - n[i] > 1) || (d <= -1 && n[i - 1] - n[i] < -1)) {
          const ds = d >= 0 ? 1 : -1;
          const qp =
            q[i] +
            (ds / (n[i + 1] - n[i - 1])) *
              (((n[i] - n[i - 1] + ds) * (q[i + 1] - q[i])) / (n[i + 1] - n[i]) +
                ((n[i + 1] - n[i] - ds) * (q[i] - q[i - 1])) / (n[i] - n[i - 1]));

          if (q[i - 1] < qp && qp < q[i + 1]) {
            q[i] = qp;
          } else {
            q[i] = q[i] + (ds * (q[i + ds] - q[i])) / (n[i + ds] - n[i]);
          }
          n[i] += ds;
        }
      }
    },
    estimate() {
      if (count === 0) return 0;
      if (count < 5) {
        const sorted = [...initial].sort((a, b) => a - b);
        const idx = Math.min(sorted.length - 1, Math.floor(p * sorted.length));
        return sorted[idx];
      }
      return q[2];
    },
    reset() {
      initial.length = 0;
      count = 0;
    },
  };
}

/**
 * Throttled screen-reader announcer for fast-paced games.
 * - Uses `role="status"` (polite) by default to avoid interrupting play.
 * - Uses `role="alert"` (assertive, WITHOUT redundant aria-live="assertive") only for critical alerts.
 * - Throttles polite announcements (`minPoliteGapMs = 1200`) and deduplicates identical strings.
 */
export function createThrottledAriaAnnouncer({
  politeEl = null,
  alertEl = null,
  minPoliteGapMs = 1200,
} = {}) {
  if (politeEl && !politeEl.getAttribute?.('role')) {
    politeEl.setAttribute?.('role', 'status');
  }
  if (alertEl && !alertEl.getAttribute?.('role')) {
    alertEl.setAttribute?.('role', 'alert');
  }

  let politeCooldownMs = 0;
  let lastPoliteText = '';
  let lastAlertText = '';
  let pendingPolite = null;

  return {
    /** Call each simulation tick (`dtMs`) to pace queued polite updates smoothly. */
    tick(dtMs) {
      if (!Number.isFinite(dtMs) || dtMs <= 0) return;
      if (politeCooldownMs > 0) {
        politeCooldownMs = Math.max(0, politeCooldownMs - dtMs);
      }
      if (politeCooldownMs === 0 && pendingPolite && politeEl) {
        politeEl.textContent = pendingPolite;
        lastPoliteText = pendingPolite;
        pendingPolite = null;
        politeCooldownMs = minPoliteGapMs;
      }
    },
    announce(message, { assertive = false } = {}) {
      const text = String(message ?? '').trim();
      if (!text) return false;

      if (assertive) {
        if (!alertEl || text === lastAlertText) return false;
        alertEl.textContent = text;
        lastAlertText = text;
        return true;
      }

      if (!politeEl || text === lastPoliteText) return false;
      if (politeCooldownMs > 0) {
        pendingPolite = text; // Coalesce rapid updates to latest meaningful state.
        return false;
      }
      politeEl.textContent = text;
      lastPoliteText = text;
      politeCooldownMs = minPoliteGapMs;
      return true;
    },
    clear() {
      pendingPolite = null;
      lastPoliteText = '';
      lastAlertText = '';
      politeCooldownMs = 0;
      if (politeEl) politeEl.textContent = '';
      if (alertEl) alertEl.textContent = '';
    },
  };
}
