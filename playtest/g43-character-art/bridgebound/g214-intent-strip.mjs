// bridgebound/g214-intent-strip.mjs
// G214: Multi-Enemy Intent Telegraph Strip & Non-Color Shape Model.
// Summarizes incoming melee/ring/pulse/feint/recover intents ahead of strike frames
// using G111 Okabe-Ito tokens, G131 choreography metadata, and finite numeric guards.

import { formatTelegraphSignifier } from './g111-accessibility-tokens.mjs';

function cleanTag(value, maxLen = 20) {
  return String(value ?? '').replace(/[\r\n\t<>]+/g, ' ').trim().slice(0, maxLen);
}

/**
 * Build a compact ordered intent strip (capped to `maxSlots`) from active enemy/boss intents.
 */
export function buildIntentTelegraphStrip(
  intents = [],
  { paletteMode = 'standard', maxSlots = 5, dodgeWindowMs = 140 } = {}
) {
  const cap = Math.min(8, Math.max(1, Math.floor(Number(maxSlots) || 5)));
  const safeDodge = Math.max(0, Number(dodgeWindowMs) || 140);
  const list = Array.isArray(intents) ? intents : [];

  const normalized = [];
  for (let i = 0; i < list.length; i += 1) {
    const it = list[i];
    if (!it || typeof it !== 'object') continue;
    const remMs = Number.isFinite(it.remainingMs) ? Math.max(0, Math.round(it.remainingMs)) : 9999;
    const kind = it.kind === 'ring' || it.kind === 'pulse' || it.kind === 'melee' ? it.kind : 'melee';
    const sig = formatTelegraphSignifier(kind, paletteMode);
    const inDodge = it.phaseKind === 'windup' && remMs <= safeDodge;
    const badgeSymbol = inDodge ? '△' : it.interruptible ? '◈' : sig.symbol;

    normalized.push({
      id: cleanTag(it.id ?? `intent-${i}`, 18),
      label: cleanTag(it.label ?? kind.toUpperCase(), 16),
      kind,
      remainingMs: remMs,
      interruptible: Boolean(it.interruptible),
      inDodge,
      symbol: badgeSymbol,
      hex: sig.hex,
      dashArray: sig.dashArray,
      ariaText: `${cleanTag(it.label ?? kind, 16)} in ${remMs}ms${inDodge ? ', dodge window' : ''}`,
    });
  }

  normalized.sort((a, b) => a.remainingMs - b.remainingMs);
  return normalized.slice(0, cap);
}
