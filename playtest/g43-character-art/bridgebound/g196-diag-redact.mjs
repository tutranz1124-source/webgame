// bridgebound/g196-diag-redact.mjs
// G196: Privacy-Safe Diagnostic Bundle Redactor & Clipboard Formatter.
// Strips local filesystem paths, raw build strings, and non-numeric tags before
// sharing diagnostic snapshots while preserving numeric health counters.
// Zero external dependencies; safe in headless/non-DOM environments.

const ABS_PATH_RE = /(?:\/[A-Za-z0-9._-]+){2,}|[A-Za-z]:\\[^\s"'`]+/g;

function scrubPaths(value, maxLen = 40) {
  return String(value ?? '')
    .replace(ABS_PATH_RE, '<path>')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Return a redacted diagnostic bundle suitable for public issue reports or clipboard export.
 */
export function redactDiagnosticBundle(bundle, { includeWarnings = true } = {}) {
  if (!bundle || typeof bundle !== 'object') {
    return {
      structured: { healthy: false, warnings: ['missing_bundle'], runtime: {}, audits: {} },
      text: 'Bridgebound Diagnostics [redacted]\nStatus: WARN (missing_bundle)',
    };
  }

  const src = bundle.structured && typeof bundle.structured === 'object' ? bundle.structured : bundle;
  const rt = src.runtime && typeof src.runtime === 'object' ? src.runtime : {};
  const aud = src.audits && typeof src.audits === 'object' ? src.audits : {};
  const warnings = includeWarnings && Array.isArray(src.warnings)
    ? src.warnings.map((w) => scrubPaths(w, 48)).slice(0, 12)
    : [];

  const structured = {
    build: scrubPaths(src.build || 'redacted', 28),
    healthy: Boolean(src.healthy),
    warnings,
    runtime: {
      qualityTier: scrubPaths(rt.qualityTier || 'unknown', 16),
      p95Ms: Number.isFinite(rt.p95Ms) ? Number(rt.p95Ms) : 0,
      storageMode: scrubPaths(rt.storageMode || 'unknown', 16),
      viewportProfile: scrubPaths(rt.viewportProfile || 'unknown', 16),
      paletteMode: scrubPaths(rt.paletteMode || 'standard', 20),
      locale: scrubPaths(rt.locale || 'en', 8),
      reducedMotion: Boolean(rt.reducedMotion),
      tabLamport: Number.isFinite(rt.tabLamport) ? Number(rt.tabLamport) : null,
      webgl: rt.webgl && typeof rt.webgl === 'object'
        ? {
            generation: Number(rt.webgl.generation) || 0,
            contextLost: Boolean(rt.webgl.contextLost),
            lossCount: Number(rt.webgl.lossCount) || 0,
            restoreCount: Number(rt.webgl.restoreCount) || 0,
          }
        : null,
    },
    audits: {
      checkpointBytes: Number.isFinite(aud.checkpointBytes) ? Number(aud.checkpointBytes) : null,
      checkpointOk: aud.checkpointOk ?? null,
      whitelistOk: aud.whitelistOk ?? null,
      whitelistMissingCount: Array.isArray(aud.whitelistMissing) ? aud.whitelistMissing.length : 0,
      economyOk: aud.economyOk ?? null,
      economyIssuesCount: Array.isArray(aud.economyIssues) ? aud.economyIssues.length : 0,
      sc214Compliant: aud.sc214Compliant ?? null,
    },
  };

  const lines = [
    `Bridgebound Diagnostics [${structured.build}]`,
    `Status: ${structured.healthy ? 'HEALTHY' : `WARN (${warnings.join(', ') || 'check'})`}`,
    `Render: tier=${structured.runtime.qualityTier} p95=${structured.runtime.p95Ms}ms storage=${structured.runtime.storageMode} view=${structured.runtime.viewportProfile}`,
    `A11y: palette=${structured.runtime.paletteMode} locale=${structured.runtime.locale} reducedMotion=${structured.runtime.reducedMotion}`,
    `Audits: cpBytes=${structured.audits.checkpointBytes ?? 'n/a'} cpOk=${structured.audits.checkpointOk} wlOk=${structured.audits.whitelistOk} econOk=${structured.audits.economyOk}`,
  ];

  return { structured, text: lines.join('\n') };
}
