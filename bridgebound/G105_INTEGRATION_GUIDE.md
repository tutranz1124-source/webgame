# G105A–G198 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the complete **G105A–G198** standalone modules on top of `feat/deep-gameplay-expansion` (`d702e6fc`), because `feat/content-juice-endgame` (`d90a6d4` + uncommitted G104 working tree) has not been pushed to GitHub yet.

## Module Counts
- **Core `.ts` modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe):** `47` (adds `bridgebound-pacing-advisor.ts` G197)
- **Browser/runtime/audio/3D/UI `.mjs` helpers (`bridgebound/`):** `49` (adds `g196-diag-redact.mjs` G196)
- **Engineering docs & playbooks (`bridgebound/`):** `8` (adds `G198_REBASE_NOTES.md`; rubric upgraded to **43 gates**)
- **Persistence schema (`bridgebound-telemetry-schema.ts`):** `17` optional sibling checkpoint fields · `28` canonical save events

## Fast-Path Wiring
- Redact diagnostic bundles with `redactDiagnosticBundle()` (`g196-diag-redact.mjs`) before clipboard export.
- Compute 1-line survival guidance with `adviseEncounterPacing()` (`bridgebound-pacing-advisor.ts`) and follow `G198_REBASE_NOTES.md` during integration.

## Protected Files & Verification Policy
- Protected files (`bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, `*.test.*`, `*.spec.*`) are untouched.
- Zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
