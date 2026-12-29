// Host bridge for g18-reforged-review.html on GitHub Pages.
// Mounts the G238 unified game wire and G241 collapsible side-menu HUD alongside
// the compiled reforged bundle with reducedMotion support, pause-safe dtMs, and full dispose().

import { mountBridgeboundGameWire } from './g238-game-wire.mjs';
import { mountSideMenuHud } from './g241-side-menu-hud.mjs';

const mountEl = typeof document !== 'undefined' ? document.querySelector('main') : null;
const canvasEl = typeof document !== 'undefined' ? document.querySelector('#arena canvas') : null;

let lastPerfMs = null;
let rafId = 0;
let disposed = false;
let pageSuspended = false;
let reducedOverride = null;
let activeCatalysts = ['brittle_edge', 'ward_prism'];

function getSystemReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function getReducedMotion() {
  return reducedOverride === null ? getSystemReducedMotion() : Boolean(reducedOverride);
}

const wire = mountBridgeboundGameWire({
  canvas: canvasEl,
  mountEl,
  initialRealm: 'citadel',
  paletteMode: 'standard',
  locale: 'en',
});

const sideMenu = mountSideMenuHud({
  mountEl,
  initialRealm: 'citadel',
  initialPaletteMode: 'standard',
  initialPaused: false,
  initialReducedMotion: getReducedMotion(),
  onPauseToggle() {
    const pauseBtn = typeof document !== 'undefined' ? document.getElementById('pause') : null;
    if (pauseBtn && !pauseBtn.disabled) pauseBtn.click();
    lastPerfMs = null;
  },
  onPaletteChange(nextMode) {
    wire.setPaletteMode?.(nextMode);
  },
  onReducedMotionChange(nextReduced) {
    reducedOverride = Boolean(nextReduced);
  },
  onClampDt() {
    lastPerfMs = null;
  },
  onPresetSwap(preset) {
    if (Array.isArray(preset?.snapshot?.catalystIds)) {
      activeCatalysts = preset.snapshot.catalystIds;
    }
  },
});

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
  const wireCtx = {
    paused,
    reducedMotion: getReducedMotion(),
    equippedCatalysts: activeCatalysts,
    hasCleanseFlask: true,
    stage: 1,
  };
  if (paused) {
    lastPerfMs = null;
    const wireOut = wire.stepFrame(0, wireCtx);
    sideMenu.update(wireOut, wireCtx);
  } else {
    if (lastPerfMs === null) lastPerfMs = nowMs;
    const rawDtMs = Math.min(100, Math.max(0, nowMs - lastPerfMs));
    lastPerfMs = nowMs;
    const wireOut = wire.stepFrame(rawDtMs, wireCtx);
    sideMenu.update(wireOut, wireCtx);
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
  sideMenu.dispose();
  wire.dispose();
}

if (typeof window !== 'undefined') {
  window.__BRIDGEBOUND_WIRE__ = Object.freeze({
    wire,
    sideMenu,
    setRealm(realm) {
      wire.setRealm(realm);
    },
    dispose: disposeWire,
  });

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
