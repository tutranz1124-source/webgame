# G105A–G228 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the **G105A–G228** standalone modules on top of `feat/deep-gameplay-expansion` (`d702e6fc`), while `feat/content-juice-endgame` remains unpushed (`404`).

## Module Counts
- **Core `.ts` modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe):** `56` (adds `bridgebound-weather-curve.ts` G227)
- **Browser/runtime/audio/3D/UI `.mjs` helpers (`bridgebound/`):** `68` (adds `g226-stagger-pill.mjs` G226 and `g228-preset-compare.mjs` G228)
- **Engineering docs & playbooks (`bridgebound/`):** `11` (rubric upgraded to **73 gates**)
- **Persistence schema (`bridgebound-telemetry-schema.ts`):** `18` optional sibling checkpoint fields · `30` canonical save events

## Fast-Path Wiring
- Format boss poise/exposure pills with `buildStaggerWindowPill()` (`g226-stagger-pill.mjs`).
- Scale G159 weather budgets via `computeWeatherCurve()` (`bridgebound-weather-curve.ts`) and compare G140 slots with `comparePresetSnapshots()` (`g228-preset-compare.mjs`).

## Protected Files & Verification Policy
- Protected files (`bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, `*.test.*`, `*.spec.*`) are untouched.
- Zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
