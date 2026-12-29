// bridgebound/g136-runtime-facade.mjs
// G136: Unified Runtime Facade composing G115 (fixed timestep), G117 (ARIA announcer),
// G121 (toast pacer), G130 (quality governor), G132 (flight recorder), G133 (feel sequencer),
// G135 (safe storage), G137 (OKLab lighting ramp), and G139 (WebGL context lifecycle).
// Reduces integration into `feat/content-juice-endgame` to one cohesive API object.

import { createFixedTimestep } from './g115-timestep.mjs';
import { createThrottledAriaAnnouncer } from './g117-telemetry-aria.mjs';
import { createToastPacer } from './g121-hud-smoothing.mjs';
import { createQualityGovernor } from './g130-quality-governor.mjs';
import { createFlightRecorder, buildDeathRecap, FLIGHT_EVENT } from './g132-flight-recorder.mjs';
import { createFeelSequencer } from './g133-feel-sequencer.mjs';
import { createSafeStorageGuard } from './g135-storage-guard.mjs';
import { createRealmLightingRamp } from './g137-realm-lighting.mjs';
import { createWebglLifecycleGuard } from './g139-webgl-lifecycle.mjs';

/**
 * Create the consolidated G105+ runtime facade.
 * All subsystems remain zero-dependency and pause/reduced-motion aware.
 */
export function createBridgeboundG105Facade({
  canvas = null,
  politeLiveEl = null,
  alertLiveEl = null,
  storageKey = 'bridgebound_g105_ext',
  initialRealm = 'citadel',
  initialQualityMode = 'auto',
  onFixedSimStep = null,
  onWebglRestored = null,
  onToastChange = null,
} = {}) {
  const timestep = createFixedTimestep({ fixedStepMs: 1000 / 60, maxFrameMs: 100, maxSubsteps: 5 });
  const feel = createFeelSequencer();
  const recorder = createFlightRecorder(128);
  const quality = createQualityGovernor({ initialMode: initialQualityMode });
  const storage = createSafeStorageGuard({ key: storageKey });
  const lighting = createRealmLightingRamp({ initialRealm });
  const toasts = createToastPacer({ minMs: 2000, maxMs: 4500, maxVisible: 2, maxQueue: 6 });
  const announcer = createThrottledAriaAnnouncer({
    politeEl: politeLiveEl,
    alertEl: alertLiveEl,
    minPoliteGapMs: 1200,
  });

  const webgl = createWebglLifecycleGuard({
    canvas,
    onContextLost: () => {
      timestep.reset();
      feel.reset();
      announcer.announce('Graphics context paused; waiting to restore.', { assertive: true });
    },
    onContextRestored: (info) => {
      quality.reset();
      if (typeof onWebglRestored === 'function') {
        onWebglRestored(info);
      }
      toasts.push('Graphics context restored', { kind: 'info' });
    },
  });

  /**
   * Advance one browser animation frame safely across feel, lighting, quality, ARIA,
   * toasts, and clamped fixed-timestep simulation steps.
   */
  function frame(rawDeltaMs, { paused = false, settings = null } = {}) {
    const reducedMotion = Boolean(settings?.reducedMotion);
    const safeToRender = webgl.isSafeToRender();

    // Feel sequencer ticks even during hit-stop freeze so the freeze ends on time.
    const feelState = feel.step(paused ? 0 : rawDeltaMs, settings);
    const simPaused = paused || !safeToRender || feelState.frozen;

    const stepResult = timestep.advance(
      rawDeltaMs,
      (fixedDtMs) => {
        if (typeof onFixedSimStep === 'function') {
          onFixedSimStep(fixedDtMs);
        }
      },
      { paused: simPaused }
    );

    const lightState = lighting.step(paused ? 0 : rawDeltaMs, { reducedMotion });
    const qualityTier = quality.recordFrame(rawDeltaMs, {
      paused,
      hidden: !safeToRender,
      reducedMotion,
    });
    const activeToasts = toasts.step(paused ? 0 : rawDeltaMs);
    announcer.tick(paused ? 0 : rawDeltaMs);

    if (typeof onToastChange === 'function') {
      onToastChange(activeToasts);
    }

    return {
      safeToRender,
      feel: feelState,
      stepsRun: stepResult.stepsRun,
      alpha: stepResult.alpha,
      lighting: lightState,
      qualityTier,
      toasts: activeToasts,
    };
  }

  return {
    FLIGHT_EVENT,
    feel,
    recorder,
    quality,
    storage,
    lighting,
    toasts,
    announcer,
    webgl,
    frame,
    recordCombatEvent(code, tick, primaryVal = 0, secondaryVal = 0) {
      recorder.record(code, tick, primaryVal, secondaryVal);
    },
    getDeathRecap({ currentTick = 0, windowTicks = 180, hadChargedFlask = false } = {}) {
      return buildDeathRecap(recorder, { currentTick, windowTicks, hadChargedFlask });
    },
    dispose() {
      webgl.dispose();
      announcer.clear();
      toasts.clear();
      recorder.clear();
      feel.reset();
      timestep.reset();
    },
  };
}
