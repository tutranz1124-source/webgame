# G105A–G195 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the complete **G105A–G195** standalone modules on top of `feat/deep-gameplay-expansion` (`d702e6fc`), because `feat/content-juice-endgame` (`d90a6d4` + uncommitted G104 working tree) has not been pushed to GitHub yet.

## Module Counts
- **Core `.ts` modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe):** `46`
- **Browser/runtime/audio/3D/UI `.mjs` helpers (`bridgebound/`):** `48` (adds `bridgebound-envelope-diff.mjs` G193 and `g194-phase-cues.mjs` G194)
- **Engineering docs & playbooks (`bridgebound/`):** `7` (adds `G195_PROTECTED_GUARD.md`; rubric upgraded to **41 gates**)
- **Persistence schema (`bridgebound-telemetry-schema.ts`):** `17` optional sibling checkpoint fields · `28` canonical save events

## Fast-Path Wiring
- Mount `createBridgeboundG105Facade()` (`g136-runtime-facade.mjs`) in `g18-reforged-review.mjs` and pass `createPhaseCueCoordinator()` (`g194-phase-cues.mjs`) to boss phase/break events.
- Preview save imports with `compareSaveSnapshots()` (`bridgebound-save-diff.ts`) + `formatSaveDiffSummary()` (`bridgebound-envelope-diff.mjs`), and verify zero protected-file edits with `G195_PROTECTED_GUARD.md`.

## Protected Files & Verification Policy
- Protected files (`bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, `*.test.*`, `*.spec.*`) are untouched.
- Zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
