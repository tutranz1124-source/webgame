# G105A–G203 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the **G105A–G203** standalone modules on top of `feat/deep-gameplay-expansion` (`d702e6fc`), while `feat/content-juice-endgame` remains unpushed (`404`).

## Module Counts
- **Core `.ts` modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe):** `49` (adds `bridgebound-legacy-perks.ts` G202 core)
- **Browser/runtime/audio/3D/UI `.mjs` helpers (`bridgebound/`):** `53` (adds `g202-combo-ribbons.mjs` G202 VFX and `g203-arena-landmarks.mjs` G203)
- **Engineering docs & playbooks (`bridgebound/`):** `8` (rubric upgraded to **49 gates**)
- **Persistence schema (`bridgebound-telemetry-schema.ts`):** `18` optional sibling checkpoint fields · `30` canonical save events

## Fast-Path Wiring
- Evaluate cross-run legacy perks with `computeLegacyPerkModifiers()` (`bridgebound-legacy-perks.ts`) and keep `seals.upgrades.length === seals.spent` untouched.
- Mount `createComboRibbonPool()` (`g202-combo-ribbons.mjs`) and `createArenaLandmarkLayer()` (`g203-arena-landmarks.mjs`) with explicit `dispose()` on teardown.

## Protected Files & Verification Policy
- Protected files (`bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, `*.test.*`, `*.spec.*`) are untouched.
- Zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
