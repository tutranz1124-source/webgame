// bridgebound/g139-webgl-lifecycle.mjs
// G139: Resilient WebGL Context Loss / Restoration & Visibility Lifecycle Coordinator.
// Design reference:
// - Khronos WebGL Public Wiki: "HandlingContextLost"
//   https://wikis.khronos.org/webgl/HandlingContextLost
// Key principles applied:
// - Call `event.preventDefault()` on `webglcontextlost` so restoration is permitted.
// - Increment a monotonic `generation` counter on loss so stale async loads drop safely.
// - Pause rendering/animation immediately while context is lost and rebuild pools on restore.

/**
 * Attach lifecycle guards to a WebGL canvas and optionally document visibility events.
 * Safe in headless/non-DOM environments (no-op listeners when globals are absent).
 */
export function createWebglLifecycleGuard({
  canvas = null,
  onContextLost = null,
  onContextRestored = null,
  onVisibilityChange = null,
} = {}) {
  let contextLost = false;
  let tabHidden = typeof document !== 'undefined' ? Boolean(document.hidden) : false;
  let generation = 1;
  let lossCount = 0;
  let restoreCount = 0;

  function handleLost(event) {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault(); // Required by WebGL spec to allow later context restoration.
    }
    if (contextLost) return;
    contextLost = true;
    lossCount += 1;
    generation += 1;
    if (typeof onContextLost === 'function') {
      onContextLost({ generation, lossCount });
    }
  }

  function handleRestored() {
    if (!contextLost) return;
    contextLost = false;
    restoreCount += 1;
    if (typeof onContextRestored === 'function') {
      onContextRestored({ generation, restoreCount });
    }
  }

  function handleVisibility() {
    tabHidden = typeof document !== 'undefined' ? Boolean(document.hidden) : false;
    if (typeof onVisibilityChange === 'function') {
      onVisibilityChange({ hidden: tabHidden, generation });
    }
  }

  if (canvas && typeof canvas.addEventListener === 'function') {
    canvas.addEventListener('webglcontextlost', handleLost, false);
    canvas.addEventListener('webglcontextrestored', handleRestored, false);
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', handleVisibility);
  }

  return {
    get generation() {
      return generation;
    },
    get contextLost() {
      return contextLost;
    },
    get tabHidden() {
      return tabHidden;
    },
    isSafeToRender() {
      return !contextLost && !tabHidden;
    },
    /** Validate whether an async texture/shader load started in `capturedGen` is still fresh. */
    isGenerationCurrent(capturedGen) {
      return !contextLost && capturedGen === generation;
    },
    getStats() {
      return { generation, contextLost, tabHidden, lossCount, restoreCount };
    },
    /** Trigger synthetic context-loss/restore paths during diagnostics without WebGL extensions. */
    simulateLost() {
      handleLost(null);
    },
    simulateRestored() {
      handleRestored();
    },
    dispose() {
      if (canvas && typeof canvas.removeEventListener === 'function') {
        canvas.removeEventListener('webglcontextlost', handleLost, false);
        canvas.removeEventListener('webglcontextrestored', handleRestored, false);
      }
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    },
  };
}
