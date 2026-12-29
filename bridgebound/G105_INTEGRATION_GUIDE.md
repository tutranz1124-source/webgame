# G105A–G201 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the **G105A–G201** standalone modules on top of `feat/deep-gameplay-expansion` (`d702e6fc`), while `feat/content-juice-endgame` remains unpushed (`404`).

## Module Counts
- **Core `.ts` modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe):** `48` (adds `bridgebound-relic-synergies.ts` G199)
- **Browser/runtime/audio/3D/UI `.mjs` helpers (`bridgebound/`):** `51` (adds `g200-fresnel-rim.mjs` G200 and `g201-telegraph-decals.mjs` G201)
- **Engineering docs & playbooks (`bridgebound/`):** `8` (rubric upgraded to **46 gates**)
- **Persistence schema (`bridgebound-telemetry-schema.ts`):** `17` optional sibling checkpoint fields · `28` canonical save events

## Fast-Path Wiring
- Evaluate tag synergies with `evaluateRelicSynergies()` (`bridgebound-relic-synergies.ts`) during reaction/poise resolution.
- Apply `createFresnelRimMaterial()` (`g200-fresnel-rim.mjs`) for boss/elite silhouette separation and `computeTelegraphDecalState()` (`g201-telegraph-decals.mjs`) for ground AoE readability.

## Protected Files & Verification Policy
- Protected files (`bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, `*.test.*`, `*.spec.*`) are untouched.
- Zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
