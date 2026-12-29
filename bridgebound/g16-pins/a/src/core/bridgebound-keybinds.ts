// bridgebound/g16-pins/a/src/core/bridgebound-keybinds.ts
// G122: Physical `KeyboardEvent.code` Remapper, Conflict-Graph Validator & WCAG 2.5.8 Touch Tokens.
// Design references:
// - MDN Web Docs: KeyboardEvent.code (physical layout-independent key position, e.g. WASD/ZQSD)
//   with safe KeyboardEvent.key fallback for older environments.
// - W3C WCAG 2.2 SC 2.5.8 Target Size (Minimum 24x24px; Enhanced SC 2.5.5 44x44px touch targets).
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type BindableActionId =
  | 'move_up'
  | 'move_down'
  | 'move_left'
  | 'move_right'
  | 'flask_1'
  | 'flask_2'
  | 'flask_3'
  | 'brace'
  | 'dash'
  | 'spend_sp'
  | 'mute_audio'
  | 'toggle_help'
  | 'tab_summary'
  | 'tab_gear'
  | 'tab_salvage'
  | 'tab_growth';

export interface KeyBinding {
  code: string;
  shift: boolean;
  ctrl: boolean;
  alt: boolean;
}

export interface KeybindConflict {
  signature: string;
  actions: BindableActionId[];
}

export interface KeybindCheckpointState {
  bindings: Record<BindableActionId, KeyBinding>;
}

export interface KeybindActionMeta {
  readonly id: BindableActionId;
  readonly label: string;
  readonly group: 'Movement' | 'Combat' | 'HUD';
  readonly defaultBinding: KeyBinding;
}

/** WCAG 2.2 target size tokens for mobile/touch action buttons. */
export const TOUCH_TARGET_TOKENS = Object.freeze({
  wcagMinimumPx: 24,
  wcagEnhancedPx: 44,
  recommendedCombatPx: 48,
  minSpacingPx: 8,
});

const RESERVED_CODES: ReadonlySet<string> = new Set([
  'Escape',
  'Tab',
  'MetaLeft',
  'MetaRight',
  'ControlLeft',
  'ControlRight',
  'ShiftLeft',
  'ShiftRight',
  'AltLeft',
  'AltRight',
  'F5',
  'F11',
  'F12',
]);

export const KEYBIND_ACTIONS: readonly KeybindActionMeta[] = [
  { id: 'move_up', label: 'Move Up', group: 'Movement', defaultBinding: { code: 'KeyW', shift: false, ctrl: false, alt: false } },
  { id: 'move_down', label: 'Move Down', group: 'Movement', defaultBinding: { code: 'KeyS', shift: false, ctrl: false, alt: false } },
  { id: 'move_left', label: 'Move Left', group: 'Movement', defaultBinding: { code: 'KeyA', shift: false, ctrl: false, alt: false } },
  { id: 'move_right', label: 'Move Right', group: 'Movement', defaultBinding: { code: 'KeyD', shift: false, ctrl: false, alt: false } },
  { id: 'flask_1', label: 'Relic Flask 1', group: 'Combat', defaultBinding: { code: 'Digit1', shift: false, ctrl: false, alt: false } },
  { id: 'flask_2', label: 'Relic Flask 2', group: 'Combat', defaultBinding: { code: 'Digit2', shift: false, ctrl: false, alt: false } },
  { id: 'flask_3', label: 'Relic Flask 3', group: 'Combat', defaultBinding: { code: 'Digit3', shift: false, ctrl: false, alt: false } },
  { id: 'brace', label: 'Brace / Guard', group: 'Combat', defaultBinding: { code: 'KeyQ', shift: false, ctrl: false, alt: false } },
  { id: 'dash', label: 'Dash / Dodge', group: 'Combat', defaultBinding: { code: 'Space', shift: false, ctrl: false, alt: false } },
  // Preserves G104 hotkey migration: Spend SP moved S -> K, M mute, Shift+1..4 tabs, ? help.
  { id: 'spend_sp', label: 'Spend Skill Point', group: 'HUD', defaultBinding: { code: 'KeyK', shift: false, ctrl: false, alt: false } },
  { id: 'mute_audio', label: 'Toggle Mute', group: 'HUD', defaultBinding: { code: 'KeyM', shift: false, ctrl: false, alt: false } },
  { id: 'toggle_help', label: 'Controls Cheat Sheet', group: 'HUD', defaultBinding: { code: 'Slash', shift: true, ctrl: false, alt: false } },
  { id: 'tab_summary', label: 'Tab: Summary', group: 'HUD', defaultBinding: { code: 'Digit1', shift: true, ctrl: false, alt: false } },
  { id: 'tab_gear', label: 'Tab: Gear', group: 'HUD', defaultBinding: { code: 'Digit2', shift: true, ctrl: false, alt: false } },
  { id: 'tab_salvage', label: 'Tab: Salvage', group: 'HUD', defaultBinding: { code: 'Digit3', shift: true, ctrl: false, alt: false } },
  { id: 'tab_growth', label: 'Tab: Growth', group: 'HUD', defaultBinding: { code: 'Digit4', shift: true, ctrl: false, alt: false } },
] as const;

const VALID_ACTION_IDS: ReadonlySet<string> = new Set(KEYBIND_ACTIONS.map((a) => a.id));
const CODE_FORMAT_RE = /^[A-Za-z][A-Za-z0-9]{0,20}$/;

export function createDefaultKeybinds(): KeybindCheckpointState {
  const bindings = {} as Record<BindableActionId, KeyBinding>;
  for (const meta of KEYBIND_ACTIONS) {
    bindings[meta.id] = { ...meta.defaultBinding };
  }
  return { bindings };
}

/** Deterministic modifier-normalized binding signature (`Ctrl+Alt+Shift+Code`). */
export function bindingSignature(binding: KeyBinding): string {
  const parts: string[] = [];
  if (binding.ctrl) parts.push('Ctrl');
  if (binding.alt) parts.push('Alt');
  if (binding.shift) parts.push('Shift');
  parts.push(binding.code);
  return parts.join('+');
}

/** Compact display glyph (e.g., `KeyK` -> `K`, `Digit1` -> `1`, `Shift+Slash` -> `?`). */
export function formatBindingLabel(binding: KeyBinding): string {
  if (binding.shift && !binding.ctrl && !binding.alt && binding.code === 'Slash') return '?';
  let base = binding.code;
  if (base.startsWith('Key') && base.length === 4) base = base.slice(3);
  else if (base.startsWith('Digit') && base.length === 6) base = base.slice(5);
  else if (base === 'Space') base = 'SPACE';
  else if (base === 'Slash') base = '/';

  const prefix: string[] = [];
  if (binding.ctrl) prefix.push('Ctrl');
  if (binding.alt) prefix.push('Alt');
  if (binding.shift) prefix.push('Shift');
  prefix.push(base);
  return prefix.join('+');
}

/** Detect all actions sharing the exact same modifier+code combination. */
export function detectKeybindConflicts(state: KeybindCheckpointState): KeybindConflict[] {
  const bySig = new Map<string, BindableActionId[]>();
  for (const meta of KEYBIND_ACTIONS) {
    const b = state.bindings[meta.id];
    if (!b) continue;
    const sig = bindingSignature(b);
    let list = bySig.get(sig);
    if (!list) {
      list = [];
      bySig.set(sig, list);
    }
    list.push(meta.id);
  }
  const conflicts: KeybindConflict[] = [];
  for (const [signature, actions] of bySig.entries()) {
    if (actions.length > 1) {
      conflicts.push({ signature, actions });
    }
  }
  return conflicts;
}

/**
 * Rebind an action while refusing reserved OS/browser/a11y keys.
 * If another action already occupies `next`, swaps them cleanly unless `allowSwap` is false.
 */
export function setKeyBinding(
  state: KeybindCheckpointState,
  action: BindableActionId,
  next: KeyBinding,
  allowSwap = true
): { ok: boolean; swappedWith: BindableActionId | null; reason: string | null } {
  if (!VALID_ACTION_IDS.has(action)) {
    return { ok: false, swappedWith: null, reason: 'unknown_action' };
  }
  if (!CODE_FORMAT_RE.test(next.code) || RESERVED_CODES.has(next.code)) {
    return { ok: false, swappedWith: null, reason: 'reserved_or_invalid_code' };
  }

  const normalized: KeyBinding = {
    code: next.code,
    shift: Boolean(next.shift),
    ctrl: Boolean(next.ctrl),
    alt: Boolean(next.alt),
  };
  const nextSig = bindingSignature(normalized);
  const current = state.bindings[action];
  if (current && bindingSignature(current) === nextSig) {
    return { ok: true, swappedWith: null, reason: null };
  }

  let occupier: BindableActionId | null = null;
  for (const meta of KEYBIND_ACTIONS) {
    if (meta.id === action) continue;
    if (bindingSignature(state.bindings[meta.id]) === nextSig) {
      occupier = meta.id;
      break;
    }
  }

  if (occupier && !allowSwap) {
    return { ok: false, swappedWith: occupier, reason: 'conflict' };
  }

  if (occupier && current) {
    state.bindings[occupier] = { ...current };
  }
  state.bindings[action] = normalized;
  return { ok: true, swappedWith: occupier, reason: null };
}

/** Resolve a DOM-like key event (`{ code, key, shiftKey, ctrlKey, altKey }`) to an action ID. */
export function matchKeyEventAction(
  state: KeybindCheckpointState,
  event: { code?: string; key?: string; shiftKey?: boolean; ctrlKey?: boolean; altKey?: boolean }
): BindableActionId | null {
  const code = resolveCodeFallback(event);
  if (!code) return null;
  const sig = bindingSignature({
    code,
    shift: Boolean(event.shiftKey),
    ctrl: Boolean(event.ctrlKey),
    alt: Boolean(event.altKey),
  });
  for (const meta of KEYBIND_ACTIONS) {
    if (bindingSignature(state.bindings[meta.id]) === sig) {
      return meta.id;
    }
  }
  return null;
}

/** Fallback mapper for older browsers lacking `KeyboardEvent.code`. */
function resolveCodeFallback(event: { code?: string; key?: string }): string | null {
  if (typeof event.code === 'string' && event.code.length > 0) return event.code;
  if (typeof event.key !== 'string' || event.key.length === 0) return null;
  if (event.key === ' ') return 'Space';
  if (event.key === '?' || event.key === '/') return 'Slash';
  if (/^[a-zA-Z]$/.test(event.key)) return `Key${event.key.toUpperCase()}`;
  if (/^[0-9]$/.test(event.key)) return `Digit${event.key}`;
  return null;
}

/** Backward-compatible hydration of optional `keybinds` sibling field (only overrides stored). */
export function hydrateKeybinds(raw: unknown): KeybindCheckpointState {
  const state = createDefaultKeybinds();
  if (!raw || typeof raw !== 'object') return state;
  const obj = raw as Record<string, unknown>;
  const map = obj.bindings && typeof obj.bindings === 'object' ? (obj.bindings as Record<string, unknown>) : obj;

  for (const meta of KEYBIND_ACTIONS) {
    const entry = map[meta.id];
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Record<string, unknown>;
    if (typeof e.code !== 'string' || !CODE_FORMAT_RE.test(e.code) || RESERVED_CODES.has(e.code)) {
      continue;
    }
    state.bindings[meta.id] = {
      code: e.code,
      shift: Boolean(e.shift),
      ctrl: Boolean(e.ctrl),
      alt: Boolean(e.alt),
    };
  }
  return state;
}

/** Store only non-default overrides (~0-120 B typical checkpoint delta). */
export function serializeKeybindOverrides(state: KeybindCheckpointState): Record<string, KeyBinding> {
  const overrides: Record<string, KeyBinding> = {};
  for (const meta of KEYBIND_ACTIONS) {
    const cur = state.bindings[meta.id];
    if (bindingSignature(cur) !== bindingSignature(meta.defaultBinding)) {
      overrides[meta.id] = { ...cur };
    }
  }
  return overrides;
}
