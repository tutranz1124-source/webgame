// bridgebound/g192-release-notes.mjs
// G192: Deterministic Release Readiness & Changelog Markdown Formatter.
// Generates a clean, scannable Markdown release summary for PR descriptions and handoffs
// from gate counts, module tallies, schema stats, and optional pre-flight audit results.

function cleanText(value, maxLen = 96) {
  return String(value ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen);
}

/**
 * Build a deterministic Markdown release note block for Bridgebound branches.
 */
export function buildReleaseNotesMarkdown({
  branch = 'feat/g105-affixes-stagger',
  base = 'feat/deep-gameplay-expansion',
  rangeLabel = 'G105A–G192',
  gateCount = 38,
  coreModuleCount = 45,
  helperModuleCount = 45,
  docCount = 6,
  checkpointFields = 17,
  saveEvents = 28,
  highlights = [],
  preflight = null,
} = {}) {
  const lines = [
    `## Release Summary (${cleanText(rangeLabel, 32)})`,
    `- **Branch:** \`${cleanText(branch, 64)}\` (base: \`${cleanText(base, 64)}\`)`,
    `- **Quality Bar:** ${Math.max(1, Math.round(gateCount))}-Gate Rubric`,
    `- **Inventory:** ${Math.max(0, Math.round(coreModuleCount))} core \`.ts\` modules · ${Math.max(0, Math.round(helperModuleCount))} \`.mjs\` helpers · ${Math.max(0, Math.round(docCount))} docs`,
    `- **Persistence Schema:** ${Math.max(0, Math.round(checkpointFields))} optional sibling fields · ${Math.max(0, Math.round(saveEvents))} canonical save events`,
  ];

  if (Array.isArray(highlights) && highlights.length > 0) {
    lines.push('', '### Highlights');
    for (let i = 0; i < highlights.length; i += 1) {
      const h = highlights[i];
      if (!h) continue;
      lines.push(`- ${cleanText(h, 140)}`);
    }
  }

  if (preflight && typeof preflight === 'object') {
    const status = preflight.ok ? 'PASS' : 'WARN';
    const contrastOk = preflight.contrast?.ok ? 'ok' : 'warn';
    const wlOk = preflight.whitelist == null ? 'n/a' : preflight.whitelist.ok ? 'ok' : 'warn';
    lines.push(
      '',
      '### Static Pre-Flight',
      `- Overall: **${status}** · Contrast: **${contrastOk}** · Whitelist: **${wlOk}**`
    );
  }

  lines.push('', '- **Verification:** Static audit only; zero tests, Playwright, linters, `tsc`, or `node` executed.');
  return lines.join('\n');
}
