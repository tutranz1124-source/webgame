// bridgebound/g189-preflight-audit.mjs
// G189: Pure-JS Patch-Readiness Pre-Flight Audit Aggregator.
// Combines G118 (FSM determinism check), G120 (SVG safety check), G185 (CSS safety check),
// G161 (WCAG contrast audit), and G147 (28-event save whitelist check) into one
// deterministic report without running tests, Node, tsc, or external tools.

import { auditSourceDeterminism } from './g118-determinism-audit.mjs';
import { auditSvgSafety } from './g120-build-card-svg.mjs';
import { auditCssSafety } from './g185-css-token-sheet.mjs';
import { auditAllPaletteContrasts } from './g161-contrast-audit.mjs';
import { verifyEventWhitelist } from './g16-pins/a/src/core/bridgebound-telemetry-schema.ts';

/**
 * Run a static readiness audit over provided source/markup snippets and event whitelist.
 */
export function runPatchPreflightAudit({
  coreSources = [],
  svgSamples = [],
  cssSamples = [],
  eventWhitelist = null,
  minUiContrast = 3.0,
} = {}) {
  const determinismFindings = [];
  for (const item of coreSources) {
    if (!item || typeof item.source !== 'string') continue;
    const res = auditSourceDeterminism(item.source, { filename: item.filename || '<core.ts>' });
    if (!res.ok) determinismFindings.push(res);
  }

  const svgFindings = [];
  for (let i = 0; i < svgSamples.length; i += 1) {
    const res = auditSvgSafety(svgSamples[i]);
    if (!res.ok) svgFindings.push({ index: i, violations: res.violations });
  }

  const cssFindings = [];
  for (let i = 0; i < cssSamples.length; i += 1) {
    const res = auditCssSafety(cssSamples[i]);
    if (!res.ok) cssFindings.push({ index: i, violations: res.violations });
  }

  const contrastReport = auditAllPaletteContrasts({ minUiRatio: minUiContrast });
  const whitelistReport = Array.isArray(eventWhitelist)
    ? verifyEventWhitelist(eventWhitelist)
    : null;

  const ok =
    determinismFindings.length === 0 &&
    svgFindings.length === 0 &&
    cssFindings.length === 0 &&
    contrastReport.ok &&
    (whitelistReport === null || whitelistReport.ok);

  return {
    ok,
    determinism: { ok: determinismFindings.length === 0, findings: determinismFindings },
    svg: { ok: svgFindings.length === 0, findings: svgFindings },
    css: { ok: cssFindings.length === 0, findings: cssFindings },
    contrast: contrastReport,
    whitelist: whitelistReport,
  };
}
