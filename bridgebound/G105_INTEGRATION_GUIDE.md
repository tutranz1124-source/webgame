# G105A–G213 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the **G105A–G213** standalone modules on top of `feat/deep-gameplay-expansion` (`d702e6fc`), while `feat/content-juice-endgame` remains unpushed (`404`).

## Module Counts
- **Core `.ts` modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe):** `52` (adds `bridgebound-relic-lore.ts` G212)
- **Browser/runtime/audio/3D/UI `.mjs` helpers (`bridgebound/`):** `59` (adds `g211-combo-hud.mjs` G211 and `g213-spike-classifier.mjs` G213)
- **Engineering docs & playbooks (`bridgebound/`):** `9` (rubric upgraded to **58 gates**)
- **Persistence schema (`bridgebound-telemetry-schema.ts`):** `18` optional sibling checkpoint fields · `30` canonical save events

## Fast-Path Wiring
- Surface spoiler-gated lore via `resolveRelicLoreDossiers()` (`bridgebound-relic-lore.ts`).
- Format combo/Fever HUD models with `buildComboHudModel()` (`g211-combo-hud.mjs`) and classify frame hitches with `classifyFrameSpike()` (`g213-spike-classifier.mjs`).

## Protected Files & Verification Policy
- Protected files (`bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, `*.test.*`, `*.spec.*`) are untouched.
- Zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
