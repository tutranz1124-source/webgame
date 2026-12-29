// bridgebound/g238-game-wire.mjs
// G238: Live Game Wire & Unified Runtime Bridge for Bridgebound.
// Connects G136 runtime facade, G182 side-parapet bridge props, G185 CSP-safe CSS
// tokens, G191 DOM batch flusher, G194 boss phase cues, G200 Fresnel rim shader,
// G201/G236 projected ground decals, G202 combo ribbons, G203 arena landmarks,
// G205 boss banners, G209 biome vignette, G220/G232 affix badges, G221 sky dome,
// G223 resistance strip, G226 stagger pill, G229 reward forecast, G230 ward ring,
// and G237 pre-run readiness into a single mountable game-wire controller.
// Zero external deps; respects reducedMotion, pause state, and full dispose().

import { createBridgeboundG105Facade } from './g136-runtime-facade.mjs';
import { buildDesignTokenCss, auditCssSafety } from './g185-css-token-sheet.mjs';
import { createDomBatchFlusher } from './g191-dom-batch.mjs';
import { createPhaseCueCoordinator } from './g194-phase-cues.mjs';
import { createBridgePropLayer } from './g182-bridge-props.mjs';
import { createArenaLandmarkLayer } from './g203-arena-landmarks.mjs';
import { createSkyDomeController } from './g221-sky-dome.mjs';
import { createComboRibbonPool } from './g202-combo-ribbons.mjs';
import { createProjectedDecalRing } from './g236-projected-decal.mjs';
import { createWardAuraMesh, buildWardRingSvg } from './g230-ward-ring.mjs';
import { createBossBannerQueue } from './g205-boss-banners.mjs';
import { computeBiomeVignetteStyle } from './g209-biome-vignette.mjs';
import { buildAffixSummaryLine } from './g232-affix-line.mjs';
import { buildBossLootTooltip } from './g233-boss-loot-tip.mjs';
import { buildStaggerWindowPill } from './g226-stagger-pill.mjs';
import { buildComboHudModel } from './g211-combo-hud.mjs';
import { buildPreRunReadiness } from './g237-prerun-check.mjs';
import { redactDiagnosticBundle } from './g196-diag-redact.mjs';

const ACTIVE_WIRE_BY_DOC = new WeakMap();

export function mountBridgeboundGameWire({
  THREE = null,
  scene = null,
  canvas = null,
  mountEl = null,
  politeLiveEl = null,
  alertLiveEl = null,
  audioMixer = null,
  haptics = null,
  feelSequencer = null,
  initialRealm = 'citadel',
  paletteMode = 'standard',
  locale = 'en',
  onFixedSimStep = null,
  onWebglRestored = null,
} = {}) {
  const doc = mountEl?.ownerDocument || null;
  if (doc && ACTIVE_WIRE_BY_DOC.has(doc)) {
    return ACTIVE_WIRE_BY_DOC.get(doc);
  }

  const facade = createBridgeboundG105Facade({
    canvas,
    politeLiveEl,
    alertLiveEl,
    onFixedSimStep,
    onWebglRestored,
  });

  const domBatch = createDomBatchFlusher({ maxOpsPerFlush: 160 });
  const phaseCues = createPhaseCueCoordinator({
    audioMixer,
    haptics,
    feelSequencer,
  });
  const bannerQueue = createBossBannerQueue({ minGapMs: 900, maxQueue: 4 });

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

  const can3d = Boolean(THREE && scene);
  const bridgeProps = can3d ? createBridgePropLayer(THREE, scene, { initialRealm }) : null;
  const landmarks = can3d ? createArenaLandmarkLayer(THREE, scene, { initialRealm }) : null;
  const skyDome = can3d ? createSkyDomeController(THREE, scene, { initialRealm }) : null;
  const ribbons = can3d ? createComboRibbonPool(THREE, scene, { paletteMode }) : null;
  const decals = can3d ? createProjectedDecalRing(THREE, scene, { capacity: 12 }) : null;
  const wardAura = can3d ? createWardAuraMesh(THREE, scene, { paletteMode }) : null;

  let currentRealm = initialRealm;
  let currentPaletteMode = paletteMode;
  let clockSec = 0;
  let isDisposed = false;

  function setRealm(nextRealm) {
    currentRealm = nextRealm;
    bridgeProps?.setRealm?.(nextRealm);
    landmarks?.setRealm?.(nextRealm);
    skyDome?.setRealm?.(nextRealm);
  }

  function setPaletteMode(nextMode) {
    currentPaletteMode = nextMode || 'standard';
    if (styleEl) {
      const nextCss = buildDesignTokenCss({ paletteMode: currentPaletteMode, locale, touchSizePx: 44 });
      if (auditCssSafety(nextCss).ok) {
        styleEl.textContent = nextCss;
      }
    }
  }

  function stepFrame(rawDtMs, ctx = {}) {
    const paused = Boolean(ctx.paused);
    const reducedMotion = Boolean(ctx.reducedMotion);
    const frameInfo = facade.frame(rawDtMs, ctx);
    const tierId = frameInfo?.qualityTier?.id || 'ultra';
    const dt = Number.isFinite(rawDtMs) ? Math.max(0, rawDtMs) : 0;

    if (!paused && !reducedMotion && dt > 0) {
      clockSec += Math.min(0.1, dt / 1000);
    }

    phaseCues.step(dt, { paused });
    const activeBanner = bannerQueue.step(dt, { paused });

    bridgeProps?.step?.(dt, { qualityTierId: tierId, reducedMotion, paused });
    landmarks?.update?.({
      cameraX: Number(ctx.cameraX) || 0,
      cameraZ: Number(ctx.cameraZ) || 0,
      qualityTierId: tierId,
      reducedMotion,
    });
    const skySnap = skyDome?.step?.(dt, { reducedMotion, paused }) || null;
    ribbons?.step?.(dt, { paused, reducedMotion });
    wardAura?.update?.({
      remainingMs: Number(ctx.wardRemainingMs) || 0,
      heroPos: ctx.heroPos || null,
      reducedMotion,
      clockSec,
    });

    const vignetteStyle = computeBiomeVignetteStyle({
      fogHex: skySnap?.horizonHex || '#131e29',
      rimHex: '#d98c45',
      traumaShake: Number(ctx.traumaShake) || 0,
      lowHpActive: Boolean(ctx.lowHpActive),
      bossEnraged: Boolean(ctx.bossEnraged),
      reducedMotion,
    });

    if (vignetteEl && vignetteEl.style) {
      if (ctx.lowHpActive || ctx.bossEnraged) {
        vignetteEl.style.display = 'block';
        vignetteEl.style.position = 'fixed';
        vignetteEl.style.inset = '0';
        vignetteEl.style.zIndex = '1';
        vignetteEl.style.pointerEvents = 'none';
        vignetteEl.style.background = vignetteStyle.background;
        vignetteEl.style.opacity = String(vignetteStyle.opacity);
      } else {
        vignetteEl.style.display = 'none';
        vignetteEl.style.pointerEvents = 'none';
      }
    }

    const affixLine = buildAffixSummaryLine({
      affixes: ctx.affixes || [],
      combo: ctx.activeCombo || null,
      suppressedMs: Number(ctx.comboSuppressedMs) || 0,
      paletteMode: currentPaletteMode,
    });
    const staggerPill = buildStaggerWindowPill({
      staggered: Boolean(ctx.bossStaggered),
      remainingMs: Number(ctx.staggerRemainingMs) || 0,
      poiseRatio: Number(ctx.bossPoiseRatio) || 0,
      paletteMode: currentPaletteMode,
    });
    const comboHud = buildComboHudModel({
      chainCount: Number(ctx.chainCount) || 0,
      surgeRank: Number(ctx.surgeRank) || 0,
      feverActive: Boolean(ctx.feverActive),
      feverRemainingMs: Number(ctx.feverRemainingMs) || 0,
      bpm: Number(ctx.bpm) || 116,
      paletteMode: currentPaletteMode,
      reducedMotion,
    });
    const preRun = buildPreRunReadiness({
      equippedCatalysts: ctx.equippedCatalysts || [],
      hasCleanseFlask: Boolean(ctx.hasCleanseFlask),
      heatMask: Number(ctx.heatMask) || 0,
      realm: currentRealm,
      paletteMode: currentPaletteMode,
    });
    const bossTooltip = ctx.bossStyle
      ? buildBossLootTooltip({
          style: ctx.bossStyle,
          stage: Number(ctx.stage) || 1,
          rushTier: Number(ctx.rushTier) || 0,
          heat: Number(ctx.heat) || 0,
          zoneMutator: ctx.zoneMutator || null,
          pityState: ctx.pityState || null,
          paletteMode: currentPaletteMode,
        })
      : null;

    if (ctx.hudTargets && typeof ctx.hudTargets === 'object') {
      const t = ctx.hudTargets;
      if (t.affixEl) domBatch.setText(t.affixEl, affixLine.text);
      if (t.staggerEl) domBatch.setText(t.staggerEl, staggerPill.label);
      if (t.comboEl) domBatch.setText(t.comboEl, comboHud.headline);
      if (t.ctaEl) domBatch.setText(t.ctaEl, preRun.primaryCta);
      if (t.bannerEl) {
        domBatch.setHidden(t.bannerEl, !activeBanner);
        if (activeBanner) domBatch.setText(t.bannerEl, activeBanner.text);
      }
      domBatch.flush();
    }

    return {
      realm: currentRealm,
      frameInfo,
      activeBanner,
      vignetteStyle,
      affixLine,
      staggerPill,
      comboHud,
      preRun,
      bossTooltip,
      wardSvg: buildWardRingSvg({
        remainingMs: Number(ctx.wardRemainingMs) || 0,
        paletteMode: currentPaletteMode,
      }),
      cssAuditOk: cssAudit.ok,
    };
  }

  const api = {
    get disposed() {
      return isDisposed;
    },
    facade,
    domBatch,
    phaseCues,
    bannerQueue,
    setRealm,
    setPaletteMode,
    stepFrame,
    spawnComboRibbon: (start, end, opts) => ribbons?.spawnArc?.(start, end, opts) ?? false,
    stampGroundDecal: (pos, opts) => decals?.stamp?.(pos, opts) ?? null,
    dispatchPhaseCue: (opts) => phaseCues.dispatch(opts),
    enqueueBanner: (opts) => bannerQueue.enqueue(opts),
    getRedactedDiagnostics: () => redactDiagnosticBundle(facade.getDiagnostics?.() || null),
    dispose() {
      if (isDisposed) return;
      isDisposed = true;
      if (doc && ACTIVE_WIRE_BY_DOC.get(doc) === api) {
        ACTIVE_WIRE_BY_DOC.delete(doc);
      }
      bridgeProps?.dispose?.();
      landmarks?.dispose?.();
      skyDome?.dispose?.();
      ribbons?.dispose?.();
      decals?.dispose?.();
      wardAura?.dispose?.();
      bannerQueue.clear();
      domBatch.clear();
      if (ownsStyleEl && styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
      if (ownsVignetteEl && vignetteEl && vignetteEl.parentNode) vignetteEl.parentNode.removeChild(vignetteEl);
      facade.dispose?.();
    },
  };

  if (doc) {
    ACTIVE_WIRE_BY_DOC.set(doc, api);
  }
  return api;
}
