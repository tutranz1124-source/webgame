// bridgebound/g222-envelope-audit.mjs
// G222: Save Envelope Quota & Schema Health Summary Formatter.
// Pairs G147 optional checkpoint field budgets with G135 storage mode telemetry
// so players and reviewers catch quota pressure early without exposing raw saves.

import { auditCheckpointFieldBudgets } from './g16-pins/a/src/core/bridgebound-telemetry-schema.ts';

/**
 * Summarize optional save byte usage, over-budget fields, and storage backend health.
 */
export function buildEnvelopeAuditSummary(snapshot, { storageMode = 'localStorage', softQuotaBytes = 256 * 1024 } = {}) {
  const report = auditCheckpointFieldBudgets(snapshot && typeof snapshot === 'object' ? snapshot : {});
  const overBudgetFields = report.entries.filter((e) => e.overBudget).map((e) => e.field);
  const invalidFields = report.entries.filter((e) => e.hasInvalidNumber).map((e) => e.field);
  const totalBytes = report.totalOptionalBytes;
  const nearQuota = totalBytes > softQuotaBytes * 0.8;

  const ok = report.ok && overBudgetFields.length === 0 && invalidFields.length === 0;
  const status = !ok ? 'WARN' : nearQuota ? 'NEAR_QUOTA' : 'OK';

  return {
    ok,
    status,
    storageMode: String(storageMode || 'unknown'),
    totalOptionalBytes: totalBytes,
    softQuotaBytes,
    overBudgetFields,
    invalidFields,
    unknownFields: report.unknownFields,
    text: `Save Audit [${status}] mode=${storageMode} optBytes=${totalBytes}B over=${overBudgetFields.length} invalid=${invalidFields.length}`,
  };
}
