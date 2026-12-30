// bridgebound/g238-game-wire.mjs
// Slim single-owner game wire for Bridgebound (GUI Standard v1 + Cartoonist GUI v1).
// Strips unused 3D layer and helper imports; keeps design token CSS, optional
// danger vignette, WebGL context recovery hook, pause-safe banner slot, and
// non-color-only HUD status formatters with full idempotent dispose().

import { buildDesignTokenCss, auditCssSafety } from './g185-css-token-sheet.mjs';
import { resolveCombatPalette } from './g111-accessibility-tokens.mjs';

const ACTIVE_WIRE_BY_DOC = new WeakMap();
const HEX6_RE = /^#?([0-9a-fA-F]{6})$/;

function hexToRgba(hex, alpha) {
  const m = HEX6_RE.exec(String(hex || '').trim());
  const n = parseInt(m ? m[1] : 'd55e00', 16);
  const a = Math.min(0.62, Math.max(0, Number.isFinite(alpha) ? alpha : 0));
  return `rgba(${(n >>> 16) & 255},${(n >>> 8) & 255},${n & 255},${a.toFixed(3)})`;
}

export function mountBridgeboundGameWire({
  canvas = null,
  mountEl = null,
  initialRealm = 'citadel',
  paletteMode = 'standard',
  locale = 'en',
  onWebglLost = null,
  onWebglRestored = null,
} = {}) {
  const doc = mountEl?.ownerDocument || null;
  if (doc && ACTIVE_WIRE_BY_DOC.has(doc)) {
    return ACTIVE_WIRE_BY_DOC.get(doc);
  }

  let currentRealm = initialRealm;
  let currentPaletteMode = paletteMode;
  let isDisposed = false;
  let activeBanner = null;
  let boundCanvas = null;

  const tokenCss = buildDesignTokenCss({ paletteMode, locale, touchSizePx: 44 });
  const cssAudit = auditCssSafety(tokenCss);
  let styleEl = null;
  let ownsStyleEl = false;
  if (doc && typeof doc.createElement === 'function' && cssAudit.ok) {
    styleEl = doc.querySelector?.('style[data-g185-wire="true"]') || null;
    if (!styleEl) {
      styleEl = doc.createElement('style');
      styleEl.setAttribute('data-g185-wire', 'true');
      styleEl.textContent = tokenCss;
      mountEl.appendChild(styleEl);
      ownsStyleEl = true;
    } else if (styleEl.textContent !== tokenCss) {
      styleEl.textContent = tokenCss;
    }
  }

  let vignetteEl = null;
  let ownsVignetteEl = false;
  if (doc && typeof doc.createElement === 'function') {
    vignetteEl = doc.querySelector?.('[data-g209-vignette="true"]') || null;
    if (!vignetteEl) {
      vignetteEl = doc.createElement('div');
      vignetteEl.setAttribute('data-g209-vignette', 'true');
      vignetteEl.setAttribute('aria-hidden', 'true');
      mountEl.appendChild(vignetteEl);
      ownsVignetteEl = true;
    }
    if (vignetteEl.style) {
      vignetteEl.style.display = 'none';
      vignetteEl.style.pointerEvents = 'none';
    }
  }

  const onContextLost = (e) => {
    e?.preventDefault?.();
    if (!isDisposed) onWebglLost?.(e);
  };
  const onContextRestored = () => {
    if (!isDisposed) onWebglRestored?.();
  };

  function attachCanvas(nextCanvas) {
    if (isDisposed) return false;
    if (nextCanvas === boundCanvas) return Boolean(boundCanvas);
    if (boundCanvas && typeof boundCanvas.removeEventListener === 'function') {
      boundCanvas.removeEventListener('webglcontextlost', onContextLost, false);
      boundCanvas.removeEventListener('webglcontextrestored', onContextRestored, false);
    }
    boundCanvas = nextCanvas || null;
    if (boundCanvas && typeof boundCanvas.addEventListener === 'function') {
      boundCanvas.addEventListener('webglcontextlost', onContextLost, false);
      boundCanvas.addEventListener('webglcontextrestored', onContextRestored, false);
      return true;
    }
    return false;
  }

  attachCanvas(canvas);

  function setRealm(nextRealm) {
    currentRealm = nextRealm || 'citadel';
  }

  function setPaletteMode(nextMode) {
    currentPaletteMode = nextMode || 'standard';
    if (styleEl) {
      const nextCss = buildDesignTokenCss({ paletteMode: currentPaletteMode, locale, touchSizePx: 44 });
      if (auditCssSafety(nextCss).ok) styleEl.textContent = nextCss;
    }
  }

  function enqueueBanner({ text = '', durationMs = 2400 } = {}) {
    const clean = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 72);
    if (!clean) return false;
    activeBanner = { text: clean, remainingMs: Math.max(300, Number(durationMs) || 2400) };
    return true;
  }

  function stepFrame(rawDtMs, ctx = {}) {
    const paused = Boolean(ctx.paused);
    const reducedMotion = Boolean(ctx.reducedMotion);
    const dt = !paused && Number.isFinite(rawDtMs) ? Math.min(100, Math.max(0, rawDtMs)) : 0;

    if (activeBanner && dt > 0) {
      activeBanner.remainingMs -= dt;
      if (activeBanner.remainingMs <= 0) activeBanner = null;
    }

    const pal = resolveCombatPalette(currentPaletteMode);
    if (vignetteEl?.style) {
      if (ctx.lowHpActive || ctx.bossEnraged) {
        const edgeAlpha = ctx.lowHpActive ? (reducedMotion ? 0.34 : 0.48) : (reducedMotion ? 0.22 : 0.32);
        vignetteEl.style.display = 'block';
        vignetteEl.style.position = 'fixed';
        vignetteEl.style.inset = '0';
        vignetteEl.style.zIndex = '1';
        vignetteEl.style.pointerEvents = 'none';
        vignetteEl.style.background = `radial-gradient(circle at 50% 50%,rgba(0,0,0,0) 52%,${hexToRgba(pal.danger, edgeAlpha)} 100%)`;
        vignetteEl.style.opacity = reducedMotion ? '0.6' : '0.82';
      } else {
        vignetteEl.style.display = 'none';
        vignetteEl.style.pointerEvents = 'none';
      }
    }

    const poiseRatio = Math.min(1, Math.max(0, Number(ctx.bossPoiseRatio) || 0));
    const poisePct = Math.round(poiseRatio * 100);
    const chain = Math.max(0, Math.floor(Number(ctx.chainCount) || 0));
    const affixes = Array.isArray(ctx.affixes) ? ctx.affixes.filter(Boolean).slice(0, 3) : [];

    return {
      realm: currentRealm,
      activeBanner,
      affixLine: {
        text: affixes.length ? `◆ ${affixes.join(' · ')}` : 'No active affixes',
        hex: pal.caravan,
      },
      staggerPill: {
        label: ctx.bossStaggered ? '◎ STAGGERED' : `◎ POISE ${poisePct}%`,
        hex: ctx.bossStaggered ? pal.ward : pal.bossPoise,
      },
      comboHud: {
        headline: ctx.feverActive ? '★ FEVER' : `● CHAIN ${chain}/4`,
        hex: ctx.feverActive ? pal.burn : pal.caravan,
      },
      cssAuditOk: cssAudit.ok,
    };
  }

  const api = {
    get disposed() {
      return isDisposed;
    },
    attachCanvas,
    setRealm,
    setPaletteMode,
    stepFrame,
    enqueueBanner,
    dispose() {
      if (isDisposed) return;
      isDisposed = true;
      if (doc && ACTIVE_WIRE_BY_DOC.get(doc) === api) ACTIVE_WIRE_BY_DOC.delete(doc);
      if (boundCanvas && typeof boundCanvas.removeEventListener === 'function') {
        boundCanvas.removeEventListener('webglcontextlost', onContextLost, false);
        boundCanvas.removeEventListener('webglcontextrestored', onContextRestored, false);
      }
      boundCanvas = null;
      activeBanner = null;
      if (ownsStyleEl && styleEl?.parentNode) styleEl.parentNode.removeChild(styleEl);
      if (ownsVignetteEl && vignetteEl?.parentNode) vignetteEl.parentNode.removeChild(vignetteEl);
    },
  };

  if (doc) ACTIVE_WIRE_BY_DOC.set(doc, api);
  return api;
}
