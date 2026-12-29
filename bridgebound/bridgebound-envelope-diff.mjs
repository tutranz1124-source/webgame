// bridgebound/bridgebound-envelope-diff.mjs
// G193: Compact Save Envelope Diff Formatter & ARIA-Safe Preview Builder.
// Formats `compareSaveSnapshots()` (G164) into concise, human-readable lines and
// non-color badge tokens before triggering a rollback-ring protected save import.
// Zero external dependencies; safe in headless/non-DOM environments.

function cleanText(value, maxLen = 80) {
  return String(value ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

const RECOMMENDATION_META = Object.freeze({
  safe_upgrade: Object.freeze({ symbol: '▲', badge: 'UPGRADE', severity: 'positive' }),
  mixed_review: Object.freeze({ symbol: '◆', badge: 'MIXED', severity: 'caution' }),
  warning_downgrade: Object.freeze({ symbol: '▼', badge: 'DOWNGRADE', severity: 'warning' }),
  identical: Object.freeze({ symbol: '●', badge: 'IDENTICAL', severity: 'neutral' }),
});

/**
 * Format a `SaveDiffReport` into a concise preview model for modals, toasts, and ARIA status text.
 */
export function formatSaveDiffSummary(report, { maxItems = 6 } = {}) {
  const cap = Math.min(20, Math.max(1, Math.floor(Number(maxItems) || 6)));
  if (!report || typeof report !== 'object') {
    return {
      valid: false,
      badge: 'INVALID',
      symbol: '!',
      severity: 'warning',
      headline: 'No save diff available.',
      lines: [],
      ariaText: 'Save preview unavailable.',
      requiresRollbackConfirm: false,
    };
  }

  if (!report.valid) {
    const err = cleanText(report.error || 'invalid_save', 48);
    return {
      valid: false,
      badge: 'REJECTED',
      symbol: '!',
      severity: 'warning',
      headline: `Import rejected (${err}).`,
      lines: report.hasInvalidNumbers ? ['Contains non-finite numbers (NaN/Infinity).'] : [],
      ariaText: `Save import rejected due to ${err}.`,
      requiresRollbackConfirm: false,
    };
  }

  const rec = report.recommendation || 'identical';
  const meta = RECOMMENDATION_META[rec] || RECOMMENDATION_META.identical;
  const upgrades = Array.isArray(report.upgrades) ? report.upgrades : [];
  const downgrades = Array.isArray(report.downgrades) ? report.downgrades : [];
  const changes = Array.isArray(report.changes) ? report.changes : [];

  const lines = [];
  for (let i = 0; i < downgrades.length && lines.length < cap; i += 1) {
    const d = downgrades[i];
    lines.push(`▼ ${cleanText(d.label, 28)}: ${cleanText(d.currentDisplay, 16)} -> ${cleanText(d.candidateDisplay, 16)}`);
  }
  for (let i = 0; i < upgrades.length && lines.length < cap; i += 1) {
    const d = upgrades[i];
    lines.push(`▲ ${cleanText(d.label, 28)}: ${cleanText(d.currentDisplay, 16)} -> ${cleanText(d.candidateDisplay, 16)}`);
  }
  for (let i = 0; i < changes.length && lines.length < cap; i += 1) {
    const d = changes[i];
    lines.push(`● ${cleanText(d.label, 28)}: ${cleanText(d.currentDisplay, 16)} -> ${cleanText(d.candidateDisplay, 16)}`);
  }

  const bytesKb = ((Number(report.candidateBytes) || 0) / 1024).toFixed(1);
  const headline = `${meta.symbol} ${meta.badge} · ${upgrades.length} up, ${downgrades.length} down, ${report.unchangedCount ?? 0} same (${bytesKb} KB)`;

  return {
    valid: true,
    badge: meta.badge,
    symbol: meta.symbol,
    severity: meta.severity,
    headline,
    lines,
    ariaText: `${headline}. ${lines.slice(0, 3).join('; ')}`,
    requiresRollbackConfirm: downgrades.length > 0,
  };
}
