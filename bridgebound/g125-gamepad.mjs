// bridgebound/g125-gamepad.mjs
// G125: W3C Standard Gamepad API Action Layer, Scaled Radial Deadzone & Multi-Family Glyphs.
// Design references:
// - MDN Web Docs: Controls_Gamepad_API & Gamepad.mapping ("standard")
// - adamjones.me/blog/gamepad-mapping (W3C standard button/axis index table)
// - ensemblejs/gamepad-api-mappings (scaled radial deadzone avoiding snap-jump & drift)

const BUTTON_GLYPHS = Object.freeze({
  xbox: { south: 'A', east: 'B', west: 'X', north: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', menu: 'Menu', view: 'View' },
  playstation: { south: '✕', east: '○', west: '□', north: '△', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', menu: 'Options', view: 'Share' },
  nintendo: { south: 'B', east: 'A', west: 'Y', north: 'X', lb: 'L', rb: 'R', lt: 'ZL', rt: 'ZR', menu: '+', view: '-' },
  generic: { south: 'B0', east: 'B1', west: 'B2', north: 'B3', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', menu: 'START', view: 'SELECT' },
});

/** Detect controller glyph family from `Gamepad.id`. */
export function detectControllerFamily(gamepadId = '') {
  const s = String(gamepadId || '').toLowerCase();
  if (s.includes('dualsense') || s.includes('dualshock') || s.includes('playstation') || s.includes('054c')) {
    return 'playstation';
  }
  if (s.includes('nintendo') || s.includes('joy-con') || s.includes('switch pro') || s.includes('057e')) {
    return 'nintendo';
  }
  if (s.includes('xbox') || s.includes('xinput') || s.includes('045e')) {
    return 'xbox';
  }
  return 'generic';
}

export function getControllerGlyphs(family = 'xbox') {
  return BUTTON_GLYPHS[family] || BUTTON_GLYPHS.generic;
}

/**
 * Scaled radial stick deadzone eliminating idle drift AND the snap jump at the deadzone edge.
 * Maps `[inner, outer]` smoothly onto `[0, 1]` with optional response curve (`curve >= 0.5`).
 */
export function applyScaledRadialDeadzone(
  rawX,
  rawY,
  { inner = 0.16, outer = 0.96, curve = 1.0 } = {}
) {
  const x = Number.isFinite(rawX) ? rawX : 0;
  const y = Number.isFinite(rawY) ? rawY : 0;
  const mag = Math.hypot(x, y);
  const safeInner = Math.min(0.8, Math.max(0, Number(inner) || 0.16));
  const safeOuter = Math.min(1, Math.max(safeInner + 0.05, Number(outer) || 0.96));

  if (mag <= safeInner || mag === 0) {
    return { x: 0, y: 0, magnitude: 0 };
  }

  const clampedMag = Math.min(safeOuter, mag);
  const linear = (clampedMag - safeInner) / (safeOuter - safeInner);
  const shaped = Math.pow(Math.min(1, Math.max(0, linear)), Math.max(0.5, Number(curve) || 1.0));
  const inv = 1 / mag;
  return {
    x: Number((x * inv * shaped).toFixed(4)),
    y: Number((y * inv * shaped).toFixed(4)),
    magnitude: Number(shaped.toFixed(4)),
  };
}

/**
 * Create a poll-based Gamepad action layer mapped to Bridgebound actions:
 * - Left Stick / D-Pad: move
 * - South (A/✕): dash
 * - East (B/○) or LB: brace
 * - West (X/□) / North (Y/△) / RB: flask_1 / flask_2 / flask_3
 * - Menu/Start: pause toggle
 */
export function createGamepadActionLayer({
  innerDeadzone = 0.16,
  outerDeadzone = 0.96,
  curve = 1.1,
  onStatusChange = null,
} = {}) {
  let activeIndex = -1;
  let family = 'generic';
  let inputMode = 'keyboard';
  let prevPressed = new Set();

  function bindEvents() {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    window.addEventListener('gamepadconnected', handleConnect);
    window.addEventListener('gamepaddisconnected', handleDisconnect);
  }

  function handleConnect(event) {
    const gp = event?.gamepad;
    if (!gp) return;
    activeIndex = gp.index;
    family = detectControllerFamily(gp.id);
    if (typeof onStatusChange === 'function') {
      onStatusChange({ connected: true, index: gp.index, family, id: gp.id });
    }
  }

  function handleDisconnect(event) {
    const gp = event?.gamepad;
    if (gp && gp.index === activeIndex) {
      activeIndex = -1;
      prevPressed.clear();
      inputMode = 'keyboard';
      if (typeof onStatusChange === 'function') {
        onStatusChange({ connected: false, index: gp.index, family, id: gp.id });
      }
    }
  }

  function pickGamepad() {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return null;
    const list = navigator.getGamepads();
    if (!list) return null;
    if (activeIndex >= 0 && list[activeIndex]?.connected) {
      return list[activeIndex];
    }
    for (let i = 0; i < list.length; i += 1) {
      const gp = list[i];
      if (gp && gp.connected) {
        activeIndex = gp.index;
        family = detectControllerFamily(gp.id);
        return gp;
      }
    }
    return null;
  }

  function isBtn(gp, idx) {
    const b = gp.buttons?.[idx];
    return Boolean(b && (b.pressed || b.value > 0.5));
  }

  bindEvents();

  return {
    getInputMode: () => inputMode,
    getFamily: () => family,
    getGlyphs: () => getControllerGlyphs(family),
    notifyKeyboardActivity() {
      inputMode = 'keyboard';
    },
    poll() {
      const gp = pickGamepad();
      if (!gp) {
        prevPressed.clear();
        return { connected: false, moveX: 0, moveY: 0, justPressed: [], held: [], family, inputMode };
      }

      const stick = applyScaledRadialDeadzone(gp.axes?.[0] ?? 0, gp.axes?.[1] ?? 0, {
        inner: innerDeadzone,
        outer: outerDeadzone,
        curve,
      });

      // Merge D-pad fallback (W3C indices 12..15)
      let moveX = stick.x;
      let moveY = stick.y;
      if (moveX === 0 && moveY === 0) {
        if (isBtn(gp, 14)) moveX -= 1;
        if (isBtn(gp, 15)) moveX += 1;
        if (isBtn(gp, 12)) moveY -= 1;
        if (isBtn(gp, 13)) moveY += 1;
      }

      const actionMap = [
        ['dash', isBtn(gp, 0)],
        ['brace', isBtn(gp, 1) || isBtn(gp, 4)],
        ['flask_1', isBtn(gp, 2)],
        ['flask_2', isBtn(gp, 3)],
        ['flask_3', isBtn(gp, 5)],
        ['pause', isBtn(gp, 9)],
      ];

      const held = [];
      const justPressed = [];
      const nextSet = new Set();

      for (const [action, active] of actionMap) {
        if (!active) continue;
        held.push(action);
        nextSet.add(action);
        if (!prevPressed.has(action)) justPressed.push(action);
      }

      if (Math.abs(moveX) > 0 || Math.abs(moveY) > 0 || justPressed.length > 0) {
        inputMode = 'gamepad';
      }
      prevPressed = nextSet;

      return { connected: true, moveX, moveY, justPressed, held, family, inputMode };
    },
    dispose() {
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('gamepadconnected', handleConnect);
        window.removeEventListener('gamepaddisconnected', handleDisconnect);
      }
      prevPressed.clear();
    },
  };
}
