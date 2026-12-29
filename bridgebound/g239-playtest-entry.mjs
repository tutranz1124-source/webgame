// bridgebound/g239-playtest-entry.mjs
// G239: Zero-Dependency Browser Playtest Entrypoint for PR #83.
// Mounts the G238 unified game-wire controller onto `playtest.html` (or any host
// container), wires keyboard/pointer pause-safe stepping, and exposes a clean
// debug handle on `window.__BRIDGEBOUND_WIRE__` for quick manual testing.

import { mountBridgeboundGameWire } from './g238-game-wire.mjs';

const rootEl = typeof document !== 'undefined' ? document.getElementById('bridgebound-playtest-root') : null;
const canvasEl = typeof document !== 'undefined' ? document.getElementById('bb-wire-canvas') : null;
const politeEl = typeof document !== 'undefined' ? document.getElementById('g105-live-polite') : null;
const alertEl = typeof document !== 'undefined' ? document.getElementById('g105-live-alert') : null;

const hudTargets = typeof document !== 'undefined'
  ? {
      affixEl: document.getElementById('bb-wire-affix'),
      staggerEl: document.getElementById('bb-wire-stagger'),
      comboEl: document.getElementById('bb-wire-combo'),
      ctaEl: document.getElementById('bb-wire-cta'),
      bannerEl: document.getElementById('bb-wire-banner'),
    }
  : null;

const wire = mountBridgeboundGameWire({
  canvas: canvasEl,
  mountEl: rootEl,
  politeLiveEl: politeEl,
  alertLiveEl: alertEl,
  initialRealm: 'citadel',
  paletteMode: 'standard',
  locale: 'en',
});

let paused = false;
let lastPerfMs = null;
let rafId = 0;

function getReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function tick(nowMs) {
  if (lastPerfMs === null) lastPerfMs = nowMs;
  const rawDtMs = Math.min(100, Math.max(0, nowMs - lastPerfMs));
  lastPerfMs = nowMs;

  wire.stepFrame(rawDtMs, {
    paused,
    reducedMotion: getReducedMotion(),
    hudTargets,
    equippedCatalysts: ['brittle_edge'],
    hasCleanseFlask: true,
    bossStyle: 'bulwark',
    stage: 1,
    rushTier: 0,
    heat: 0,
  });

  if (!paused && typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    rafId = window.requestAnimationFrame(tick);
  }
}

if (typeof window !== 'undefined') {
  window.__BRIDGEBOUND_WIRE__ = Object.freeze({
    wire,
    setPaused(next) {
      paused = Boolean(next);
      lastPerfMs = null;
      if (!paused && typeof window.requestAnimationFrame === 'function') {
        rafId = window.requestAnimationFrame(tick);
      }
    },
    setRealm(realm) {
      wire.setRealm(realm);
      if (rootEl) rootEl.dataset.realm = String(realm);
    },
    dispose() {
      if (rafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      wire.dispose();
    },
  });

  if (typeof window.requestAnimationFrame === 'function') {
    rafId = window.requestAnimationFrame(tick);
  }
}
