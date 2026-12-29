// bridgebound/g239-playtest-entry.mjs
// G239/G241: Zero-Dependency Browser Playtest Entrypoint (GUI Standard v1).
// Enforces single-owner mounting, wires pause-safe dtMs clamping, offline/tab-sync,
// Okabe-Ito & reducedMotion controls, overlay metrics, and clean dispose().

import { mountBridgeboundGameWire } from './g238-game-wire.mjs';
import { mountSideMenuHud } from './g241-side-menu-hud.mjs';

const alreadyMounted =
  typeof window !== 'undefined' &&
  Boolean(window.__BRIDGEBOUND_WIRE__ && !window.__BRIDGEBOUND_WIRE__.disposed);

if (!alreadyMounted) {
  const rootEl = typeof document !== 'undefined' ? document.getElementById('bridgebound-playtest-root') : null;
  const canvasEl = typeof document !== 'undefined' ? document.getElementById('bb-wire-canvas') : null;
  const politeEl = typeof document !== 'undefined' ? document.getElementById('g105-live-polite') : null;
  const alertEl = typeof document !== 'undefined' ? document.getElementById('g105-live-alert') : null;

  let paused = false;
  let lastPerfMs = null;
  let rafId = 0;
  let disposed = false;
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
    mountEl: rootEl,
    politeLiveEl: politeEl,
    alertLiveEl: alertEl,
    initialRealm: 'citadel',
    paletteMode: 'standard',
    locale: 'en',
  });

  const sideMenu = mountSideMenuHud({
    mountEl: rootEl,
    initialRealm: 'citadel',
    initialPaletteMode: 'standard',
    initialPaused: paused,
    initialReducedMotion: getReducedMotion(),
    onPauseToggle(nextPaused) {
      paused = Boolean(nextPaused);
      lastPerfMs = null;
      if (!paused && !rafId && !disposed && typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        rafId = window.requestAnimationFrame(tick);
      }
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
    onGetDiagnostics() {
      return wire.getRedactedDiagnostics?.() || null;
    },
  });

  function tick(nowMs) {
    rafId = 0;
    if (disposed) return;
    if (lastPerfMs === null) lastPerfMs = nowMs;
    const rawDtMs = paused ? 0 : Math.min(100, Math.max(0, nowMs - lastPerfMs));
    lastPerfMs = nowMs;

    const ctx = {
      paused,
      reducedMotion: getReducedMotion(),
      equippedCatalysts: activeCatalysts,
      hasCleanseFlask: true,
      bossStyle: 'bulwark',
      stage: 1,
      rushTier: 0,
      heat: 0,
    };

    const wireOut = wire.stepFrame(rawDtMs, ctx);
    sideMenu.update(wireOut, ctx);

    if (!paused && typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(tick);
    }
  }

  function disposeAll() {
    if (disposed) return;
    disposed = true;
    if (rafId && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    sideMenu.dispose();
    wire.dispose();
    if (typeof window !== 'undefined' && window.__BRIDGEBOUND_WIRE__?.owner === 'g239-playtest-entry') {
      delete window.__BRIDGEBOUND_WIRE__;
    }
  }

  if (typeof window !== 'undefined') {
    window.__BRIDGEBOUND_WIRE__ = Object.freeze({
      owner: 'g239-playtest-entry',
      get disposed() {
        return disposed;
      },
      wire,
      sideMenu,
      setPaused(next) {
        paused = Boolean(next);
        lastPerfMs = null;
        if (!paused && !rafId && !disposed && typeof window.requestAnimationFrame === 'function') {
          rafId = window.requestAnimationFrame(tick);
        }
      },
      setRealm(realm) {
        wire.setRealm(realm);
        if (rootEl) rootEl.dataset.realm = String(realm);
      },
      setPaletteMode(mode) {
        wire.setPaletteMode?.(mode);
      },
      getOverlayCoverageMetrics() {
        return sideMenu.getOverlayCoverageMetrics?.() || null;
      },
      dispose: disposeAll,
    });

    window.addEventListener('pagehide', (e) => {
      lastPerfMs = null;
      if (!e.persisted) disposeAll();
    });

    if (typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(tick);
    }
  }
}
