# G105A–G219 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the **G105A–G219** standalone modules on top of `feat/deep-gameplay-expansion` (`d702e6fc`), while `feat/content-juice-endgame` remains unpushed (`404`).

## Module Counts
- **Core `.ts` modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe):** `54` (adds `bridgebound-cadence-note.ts` G218)
- **Browser/runtime/audio/3D/UI `.mjs` helpers (`bridgebound/`):** `62` (adds `g217-palette-preview.mjs` G217)
- **Engineering docs & playbooks (`bridgebound/`):** `10` (adds `G219_INTEGRATION_STATUS.md`; rubric upgraded to **64 gates**)
- **Persistence schema (`bridgebound-telemetry-schema.ts`):** `18` optional sibling checkpoint fields · `30` canonical save events

## Fast-Path Wiring
- Advise interrupt vs. dodge cadence via `adviseBossCadence()` (`bridgebound-cadence-note.ts`).
- Render `#setup` palette contrast cards via `buildPalettePreviewCards()` (`g217-palette-preview.mjs`).

## Protected Files & Verification Policy
- Protected files (`bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, `*.test.*`, `*.spec.*`) are untouched.
- Zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
