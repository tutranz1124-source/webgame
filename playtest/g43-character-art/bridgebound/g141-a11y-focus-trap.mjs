// bridgebound/g141-a11y-focus-trap.mjs
// G141: WAI-ARIA APG Roving Tabindex Tabs & Modal Focus Trap / Restoration Manager.
// Design references:
// - W3C WAI-ARIA APG Tabs Pattern: https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
//   (horizontal tablists listen to Left/Right/Home/End and leave Up/Down for browser scroll)
// - W3C WAI-ARIA APG Dialog (Modal) Pattern: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
// - Orange Accessibility Audit Guide (Oct 2026): modal-dialogs focus restoration & Escape.

const TABBABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function getTabbableElements(root) {
  if (!root || typeof root.querySelectorAll !== 'function') return [];
  const candidates = root.querySelectorAll(TABBABLE_SELECTOR);
  const out = [];
  for (let i = 0; i < candidates.length; i += 1) {
    const el = candidates[i];
    if (el.hidden || el.getAttribute?.('aria-hidden') === 'true') continue;
    out.push(el);
  }
  return out;
}

/**
 * Attach WAI-ARIA APG roving tabindex navigation to a `role="tablist"` container.
 * Supports Left/Right (horizontal) or Up/Down (vertical), Home/End, Enter/Space, and clean dispose().
 */
export function createRovingTablist(
  tablistEl,
  {
    orientation = 'horizontal',
    autoActivate = true,
    onSelect = null,
  } = {}
) {
  if (!tablistEl || typeof tablistEl.querySelectorAll !== 'function') {
    return {
      setActiveIndex() {},
      cycleBy() {},
      dispose() {},
    };
  }

  const tabs = Array.from(tablistEl.querySelectorAll('[role="tab"]'));
  if (orientation === 'vertical') {
    tablistEl.setAttribute?.('aria-orientation', 'vertical');
  } else {
    tablistEl.setAttribute?.('aria-orientation', 'horizontal');
  }

  let activeIdx = Math.max(
    0,
    tabs.findIndex((t) => t.getAttribute?.('aria-selected') === 'true')
  );

  function applyTabIndex(focusTargetIdx = -1) {
    for (let i = 0; i < tabs.length; i += 1) {
      const isSelected = i === activeIdx;
      tabs[i].setAttribute?.('tabindex', isSelected ? '0' : '-1');
      tabs[i].setAttribute?.('aria-selected', String(isSelected));
    }
    if (focusTargetIdx >= 0 && tabs[focusTargetIdx]) {
      tabs[focusTargetIdx].focus?.();
    }
  }

  function activateIndex(nextIdx, shouldFocus = true) {
    if (tabs.length === 0) return;
    activeIdx = ((nextIdx % tabs.length) + tabs.length) % tabs.length;
    applyTabIndex(shouldFocus ? activeIdx : -1);
    if (typeof onSelect === 'function') {
      onSelect(activeIdx, tabs[activeIdx]);
    }
  }

  function handleKeyDown(event) {
    if (!event || tabs.length === 0) return;
    const currentIdx = tabs.indexOf(event.target);
    if (currentIdx === -1) return;

    const prevKey = orientation === 'vertical' ? 'ArrowUp' : 'ArrowLeft';
    const nextKey = orientation === 'vertical' ? 'ArrowDown' : 'ArrowRight';
    let targetIdx = -1;

    if (event.key === prevKey) {
      targetIdx = (currentIdx - 1 + tabs.length) % tabs.length;
    } else if (event.key === nextKey) {
      targetIdx = (currentIdx + 1) % tabs.length;
    } else if (event.key === 'Home') {
      targetIdx = 0;
    } else if (event.key === 'End') {
      targetIdx = tabs.length - 1;
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      activateIndex(currentIdx, true);
      return;
    } else {
      return; // Leave orthogonal arrow keys untouched for scrolling.
    }

    event.preventDefault();
    if (autoActivate) {
      activateIndex(targetIdx, true);
    } else {
      for (let i = 0; i < tabs.length; i += 1) {
        tabs[i].setAttribute?.('tabindex', i === targetIdx ? '0' : '-1');
      }
      tabs[targetIdx].focus?.();
    }
  }

  applyTabIndex(-1);
  tablistEl.addEventListener?.('keydown', handleKeyDown);

  return {
    setActiveIndex(idx, shouldFocus = false) {
      activateIndex(idx, shouldFocus);
    },
    cycleBy(delta, shouldFocus = false) {
      activateIndex(activeIdx + (Number(delta) || 0), shouldFocus);
    },
    getActiveIndex: () => activeIdx,
    dispose() {
      tablistEl.removeEventListener?.('keydown', handleKeyDown);
    },
  };
}

/**
 * Create a modal focus trap with capture-phase `Escape` dismissal and safe focus restoration.
 */
export function createModalFocusTrap(
  dialogEl,
  { onClose = null, initialFocusEl = null } = {}
) {
  let active = false;
  let previouslyFocused = null;

  function handleKeyDown(event) {
    if (!active || !dialogEl) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      if (typeof onClose === 'function') onClose('escape');
      return;
    }

    if (event.key !== 'Tab') return;
    const focusables = getTabbableElements(dialogEl);
    if (focusables.length === 0) {
      event.preventDefault();
      dialogEl.focus?.();
      return;
    }

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const current = typeof document !== 'undefined' ? document.activeElement : null;

    if (event.shiftKey) {
      if (current === first || !dialogEl.contains?.(current)) {
        event.preventDefault();
        last.focus?.();
      }
    } else if (current === last || !dialogEl.contains?.(current)) {
      event.preventDefault();
      first.focus?.();
    }
  }

  function open() {
    if (active || !dialogEl) return;
    active = true;
    previouslyFocused = typeof document !== 'undefined' ? document.activeElement : null;

    dialogEl.setAttribute?.('role', 'dialog');
    dialogEl.setAttribute?.('aria-modal', 'true');
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('keydown', handleKeyDown, true); // capture-phase Esc
    }

    const focusables = getTabbableElements(dialogEl);
    const target = initialFocusEl || focusables[0] || dialogEl;
    if (target === dialogEl && !dialogEl.hasAttribute?.('tabindex')) {
      dialogEl.setAttribute?.('tabindex', '-1');
    }
    target.focus?.();
  }

  function close() {
    if (!active) return;
    active = false;
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('keydown', handleKeyDown, true);
    }
    if (previouslyFocused && previouslyFocused.isConnected !== false) {
      previouslyFocused.focus?.();
    }
    previouslyFocused = null;
  }

  return {
    get active() {
      return active;
    },
    open,
    close,
    dispose: close,
  };
}
