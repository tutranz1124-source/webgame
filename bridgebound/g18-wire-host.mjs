// bridgebound/g18-wire-host.mjs
// Single-owner host bridge for compiled g18-reforged-review.html on GitHub Pages.
// Mounts the G238 unified game wire and G241 collapsible side-menu HUD (GUI Standard v1)
// unless another owner is already active on window.__BRIDGEBOUND_WIRE__.
// Reads live stage/HP/poise from legacy DOM nodes with pause-safe clamped dtMs.

import { mountBridgeboundGameWire } from './g238-game-wire.mjs';
import { mountSideMenuHud } from './g241-side-menu-hud.mjs';

const alreadyMounted =
  typeof window !== 'undefined' &&
  Boolean(window.__BRIDGEBOUND_WIRE__ && !window.__BRIDGEBOUND_WIRE__.disposed);

if (!alreadyMounted) {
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

  function readLiveHostTelemetry() {
    if (typeof document === 'undefined') {
      return { stage: 1, lowHpActive: false, bossPoiseRatio: 0, comicLine: '' };
    }
    const stageEl = document.getElementById('quick-stage');
    const stageMatch = stageEl?.textContent ? /(\d+)/.exec(stageEl.textContent) : null;
    const stage = stageMatch ? Math.max(1, Number(stageMatch[1])) : 1;

    const hpEl = document.getElementById('hp-meter');
    const hpMax = Number(hpEl?.max) || 0;
    const hpVal = Number(hpEl?.value) || 0;
    const lowHpActive = hpMax > 0 && hpVal / hpMax <= 0.3;

    const poiseEl = document.getElementById('boss-poise');
    const poiseMax = Number(poiseEl?.max) || 0;
    const poiseVal = Number(poiseEl?.value) || 0;
    const bossPoiseRatio = poiseMax > 0 ? Math.min(1, Math.max(0, poiseVal / poiseMax)) : 0;

    const latestLog = document.getElementById('g46-combat-log-list')?.firstElementChild?.textContent;
    const dmgFeedback = document.getElementById('damage-feedback')?.textContent;
    const comicLine = String(latestLog || dmgFeedback || '').trim();

    return { stage, lowHpActive, bossPoiseRatio, comicLine };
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
    onGetDiagnostics() {
      return wire.getRedactedDiagnostics?.() || null;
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
    const live = readLiveHostTelemetry();
    const wireCtx = {
      paused,
      reducedMotion: getReducedMotion(),
      equippedCatalysts: activeCatalysts,
      hasCleanseFlask: true,
      stage: live.stage,
      lowHpActive: live.lowHpActive,
      bossPoiseRatio: live.bossPoiseRatio,
      comicLine: live.comicLine,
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

  function onPageHide(e) {
    pageSuspended = true;
    lastPerfMs = null;
    if (!e.persisted) disposeWire();
  }

  function onPageShow(e) {
    if (!e.persisted || disposed) return;
    pageSuspended = false;
    lastPerfMs = null;
  }

  function disposeWire() {
    if (disposed) return;
    disposed = true;
    if (rafId && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
    }
    sideMenu.dispose();
    wire.dispose();
    if (typeof window !== 'undefined' && window.__BRIDGEBOUND_WIRE__?.owner === 'g18-wire-host') {
      delete window.__BRIDGEBOUND_WIRE__;
    }
  }

  if (typeof window !== 'undefined') {
    window.__BRIDGEBOUND_WIRE__ = Object.freeze({
      owner: 'g18-wire-host',
      get disposed() {
        return disposed;
      },
      wire,
      sideMenu,
      setRealm(realm) {
        wire.setRealm(realm);
      },
      setPaletteMode(mode) {
        wire.setPaletteMode?.(mode);
      },
      getOverlayCoverageMetrics() {
        return sideMenu.getOverlayCoverageMetrics?.() || null;
      },
      dispose: disposeWire,
    });

    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);

    if (typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(tick);
    }
  }
}
