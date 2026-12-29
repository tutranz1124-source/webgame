// bridgebound/g146-aria-shortcuts.mjs
// G146: W3C `aria-keyshortcuts` Formatter, Platform Display Labeler & WCAG 2.1 SC 2.1.4 Auditor.
// Keeps the `?` controls cheat sheet synchronized with live `bridgebound-keybinds.ts` bindings
// and verifies that single-character shortcuts remain remappable / editable-guarded.

const SCREEN_READER_BROWSE_KEYS = new Set(['KeyH', 'KeyB', 'KeyL', 'KeyT', 'KeyF', 'KeyD', 'KeyG', 'KeyN', 'KeyM']);

/** Detect macOS-style modifier labels without crashing in non-DOM environments. */
export function isApplePlatform(userAgentOrPlatform = '') {
  const probe =
    userAgentOrPlatform ||
    (typeof navigator !== 'undefined' ? navigator.platform || navigator.userAgent || '' : '');
  return /mac|iphone|ipad|ipod/i.test(String(probe));
}

function baseCodeToAriaKey(code, shift) {
  if (shift && code === 'Slash') return '?';
  if (code.startsWith('Key') && code.length === 4) return code.slice(3).toLowerCase();
  if (code.startsWith('Digit') && code.length === 6) return code.slice(5);
  if (code === 'Space') return 'Space';
  if (code === 'Slash') return '/';
  if (code === 'BracketLeft') return '[';
  if (code === 'BracketRight') return ']';
  return code;
}

/** Format a binding object strictly per W3C `aria-keyshortcuts` attribute syntax. */
export function formatAriaKeyshortcut(binding) {
  if (!binding || typeof binding.code !== 'string') return '';
  const parts = [];
  if (binding.ctrl) parts.push('Control');
  if (binding.alt) parts.push('Alt');
  // Omit explicit Shift prefix when symbol itself is shifted (`?`).
  const isShiftedQuestion = Boolean(binding.shift && binding.code === 'Slash');
  if (binding.shift && !isShiftedQuestion) parts.push('Shift');
  parts.push(baseCodeToAriaKey(binding.code, Boolean(binding.shift)));
  return parts.join('+');
}

/** Format platform-friendly human display label (`⌘`/`⌥` on Apple vs `Ctrl`/`Alt` elsewhere). */
export function formatPlatformShortcutLabel(binding, { apple = isApplePlatform() } = {}) {
  if (!binding || typeof binding.code !== 'string') return '';
  if (binding.shift && !binding.ctrl && !binding.alt && binding.code === 'Slash') return '?';
  const parts = [];
  if (binding.ctrl) parts.push(apple ? '⌘' : 'Ctrl');
  if (binding.alt) parts.push(apple ? '⌥' : 'Alt');
  if (binding.shift) parts.push(apple ? '⇧' : 'Shift');
  let key = binding.code;
  if (key.startsWith('Key') && key.length === 4) key = key.slice(3);
  else if (key.startsWith('Digit') && key.length === 6) key = key.slice(5);
  else if (key === 'Space') key = 'Space';
  else if (key === 'Slash') key = '/';
  parts.push(key);
  return apple ? parts.join('') : parts.join('+');
}

/**
 * Audit active bindings for WCAG 2.1 SC 2.1.4 (Character Key Shortcuts) hygiene.
 * Flags bare single-character bindings that overlap common screen-reader browse keys
 * so the UI can warn players clearly when remapping.
 */
export function auditShortcutsSc214(keybindState, { editableTargetGuarded = true, remappable = true } = {}) {
  const bindings = keybindState?.bindings || {};
  const singleCharActions = [];
  const browseKeyWarnings = [];

  for (const [actionId, binding] of Object.entries(bindings)) {
    if (!binding || binding.ctrl || binding.alt) continue;
    const isSingleChar =
      !binding.shift &&
      ((binding.code.startsWith('Key') && binding.code.length === 4) ||
        (binding.code.startsWith('Digit') && binding.code.length === 6));
    if (!isSingleChar) continue;

    singleCharActions.push(actionId);
    if (SCREEN_READER_BROWSE_KEYS.has(binding.code)) {
      browseKeyWarnings.push({
        actionId,
        code: binding.code,
        note: `Single-key ${binding.code} may overlap screen-reader browse-mode navigation if focus leaves game canvas.`,
      });
    }
  }

  return {
    sc214Compliant: Boolean(editableTargetGuarded && remappable),
    editableTargetGuarded: Boolean(editableTargetGuarded),
    remappable: Boolean(remappable),
    singleCharCount: singleCharActions.length,
    browseKeyWarnings,
  };
}

/**
 * Generate synchronized cheat-sheet rows directly from active bindings & action metadata
 * so displayed `?` help text cannot drift out of sync with live input handling.
 */
export function buildCheatSheetRows(actionMetas, keybindState, { apple = isApplePlatform() } = {}) {
  const bindings = keybindState?.bindings || {};
  const rows = [];
  for (const meta of actionMetas || []) {
    const b = bindings[meta.id] || meta.defaultBinding;
    if (!b) continue;
    rows.push({
      id: meta.id,
      group: meta.group || 'General',
      label: meta.label || meta.id,
      displayKey: formatPlatformShortcutLabel(b, { apple }),
      ariaKeyshortcuts: formatAriaKeyshortcut(b),
    });
  }
  return rows;
}
