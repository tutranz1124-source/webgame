// Host bridge for g18-reforged-review.html on GitHub Pages.
// Mounts the G238 unified game wire alongside the compiled reforged bundle
// with reducedMotion support, pause-safe dtMs, and full dispose().

import { mountBridgeboundGameWire } from './g238-game-wire.mjs';

const mountEl = typeof document !== 'undefined' ? document.querySelector('main') : null;
const canvasEl = typeof document !== 'undefined' ? document.querySelector('#arena canvas') : null;

const wire = mountBridgeboundGameWire({
  canvas: canvasEl,
  mountEl,
  initialRealm: 'citadel',
  paletteMode: 'standard',
  locale: 'en',
});

let lastPerfMs = null;
let rafId = 0;
let disposed = false;
let pageSuspended = false;

function getReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function isHostPaused() {
  if (typeof document === 'undefined') return true;
  if (document.hidden || pageSuspended) return true;
  if (typeof document.hasFocus === 'function' && !document.hasFocus()) return true;
  const setupEl = document.getElementById('setup');
  if (setupEl && setupEl.open) return true;
  const pauseBtn = document.getElementById('pause');
  if (pauseBtn && pauseBtn.textContent === 'Resume') return true;
  return false;
}

function tick(nowMs) {
  rafId = 0;
  if (disposed) return;
  const paused = isHostPaused();
  if (paused) {
    lastPerfMs = null;
    wire.stepFrame(0, {
      paused: true,
      reducedMotion: getReducedMotion(),
    });
  } else {
    if (lastPerfMs === null) lastPerfMs = nowMs;
    const rawDtMs = Math.min(100, Math.max(0, nowMs - lastPerfMs));
    lastPerfMs = nowMs;
    wire.stepFrame(rawDtMs, {
      paused: false,
      reducedMotion: getReducedMotion(),
    });
  }
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    rafId = window.requestAnimationFrame(tick);
  }
}

function disposeWire() {
  if (disposed) return;
  disposed = true;
  if (rafId && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
    window.cancelAnimationFrame(rafId);
    rafId = 0;
  }
  wire.dispose();
}

if (typeof window !== 'undefined') {
  if (!window.__BRIDGEBOUND_WIRE__) {
    window.__BRIDGEBOUND_WIRE__ = Object.freeze({
      wire,
      setRealm(realm) {
        wire.setRealm(realm);
      },
      dispose: disposeWire,
    });
  }

  window.addEventListener('pagehide', (e) => {
    pageSuspended = true;
    lastPerfMs = null;
    if (!e.persisted) disposeWire();
  });

  window.addEventListener('pageshow', (e) => {
    if (!e.persisted || disposed) return;
    pageSuspended = false;
    lastPerfMs = null;
  });

  if (typeof window.requestAnimationFrame === 'function') {
    rafId = window.requestAnimationFrame(tick);
  }
}
