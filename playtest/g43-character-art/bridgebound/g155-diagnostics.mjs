// bridgebound/g155-diagnostics.mjs
// G155: Zero-Network, Privacy-Safe Self-Diagnostic Bundle Builder.
// Aggregates read-only health snapshots across G123 (economy invariants), G127 (tab sync),
// G130 (P95 frame budget), G135 (storage mode), G139 (WebGL context stats),
// G146 (SC 2.1.4 shortcut audit), and G147 (checkpoint byte budgets).
// Zero PII, zero tokens, zero external telemetry requests.

import { auditCheckpointFieldBudgets, verifyEventWhitelist } from './g16-pins/a/src/core/bridgebound-telemetry-schema.ts';
import { validateEconomyInvariants } from './g16-pins/a/src/core/bridgebound-ehp.ts';
import { auditShortcutsSc214 } from './g146-aria-shortcuts.mjs';

/** Strip control chars and truncate diagnostic labels defensively. */
function cleanTag(value, maxLen = 48) {
  return String(value ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

/**
 * Produce a structured diagnostic report object + human-readable plain-text summary
 * suitable for clipboard export during bug reports (zero external transmission).
 */
export function buildDiagnosticBundle({
  buildLabel = 'g105-g156-standalone',
  checkpoint = null,
  whitelist = null,
  keybinds = null,
  facade = null,
  tabSync = null,
  viewport = null,
  paletteMode = 'standard',
  locale = 'en',
  reducedMotion = false,
} = {}) {
  const cpReport = checkpoint ? auditCheckpointFieldBudgets(checkpoint) : null;
  const wlReport = Array.isArray(whitelist) ? verifyEventWhitelist(whitelist) : null;
  const econReport = checkpoint ? validateEconomyInvariants(checkpoint) : null;
  const shortcutReport = keybinds ? auditShortcutsSc214(keybinds) : null;

  const qualityTier = facade?.quality?.getTierId?.() ?? 'unknown';
  const p95Ms = facade?.quality?.getP95Ms?.() ?? 0;
  const storageMode = facade?.storage?.getMode?.() ?? 'unknown';
  const webglStats = facade?.webgl?.getStats?.() ?? null;
  const tabLamport = tabSync?.getLamport?.() ?? null;

  const warnings = [];
  if (cpReport && !cpReport.ok) warnings.push('checkpoint_budget_or_numeric_issue');
  if (wlReport && !wlReport.ok) warnings.push('whitelist_missing_or_duplicate_events');
  if (econReport && !econReport.ok) warnings.push('economy_invariant_violation');
  if (webglStats && webglStats.lossCount > 0) warnings.push(`webgl_context_lost_x${webglStats.lossCount}`);
  if (shortcutReport && shortcutReport.browseKeyWarnings.length > 0) {
    warnings.push(`shortcut_browse_overlap_${shortcutReport.browseKeyWarnings.length}`);
  }

  const structured = {
    build: cleanTag(buildLabel, 40),
    healthy: warnings.length === 0,
    warnings,
    runtime: {
      qualityTier,
      p95Ms,
      storageMode,
      webgl: webglStats,
      tabLamport,
      viewportProfile: viewport?.profile ?? 'unknown',
      paletteMode: cleanTag(paletteMode, 24),
      locale: cleanTag(locale, 8),
      reducedMotion: Boolean(reducedMotion),
    },
    audits: {
      checkpointBytes: cpReport?.totalOptionalBytes ?? null,
      checkpointOk: cpReport?.ok ?? null,
      whitelistOk: wlReport?.ok ?? null,
      whitelistMissing: wlReport?.missingFromWhitelist ?? [],
      economyOk: econReport?.ok ?? null,
      economyIssues: econReport?.issues ?? [],
      sc214Compliant: shortcutReport?.sc214Compliant ?? null,
    },
  };

  const lines = [
    `Bridgebound Diagnostics [${structured.build}]`,
    `Status: ${structured.healthy ? 'HEALTHY' : `WARN (${warnings.join(', ')})`}`,
    `Render: tier=${qualityTier} p95=${p95Ms}ms storage=${storageMode} view=${structured.runtime.viewportProfile}`,
    `A11y: palette=${structured.runtime.paletteMode} locale=${structured.runtime.locale} reducedMotion=${structured.runtime.reducedMotion}`,
  ];
  if (webglStats) {
    lines.push(`WebGL: gen=${webglStats.generation} lost=${webglStats.lossCount} restored=${webglStats.restoreCount}`);
  }
  if (cpReport) {
    lines.push(`Checkpoint Optional Bytes: ${cpReport.totalOptionalBytes}B (ok=${cpReport.ok})`);
  }
  if (wlReport) {
    lines.push(`Save Whitelist: ok=${wlReport.ok} missing=${wlReport.missingFromWhitelist.length} dupes=${wlReport.duplicates.length}`);
  }
  if (econReport && !econReport.ok) {
    lines.push(`Economy Issues: ${econReport.issues.join('; ')}`);
  }

  return {
    structured,
    text: lines.join('\n'),
  };
}
