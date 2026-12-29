# G105A–G210 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the **G105A–G210** standalone modules on top of `feat/deep-gameplay-expansion` (`d702e6fc`), while `feat/content-juice-endgame` remains unpushed (`404`).

## Module Counts
- **Core `.ts` modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe):** `51` (adds `bridgebound-boss-phases.ts` G207)
- **Browser/runtime/audio/3D/UI `.mjs` helpers (`bridgebound/`):** `57` (adds `g208-preset-badges.mjs` G208 and `g209-biome-vignette.mjs` G209)
- **Engineering docs & playbooks (`bridgebound/`):** `9` (adds `G210_MERGE_NOTES.md`; rubric upgraded to **55 gates**)
- **Persistence schema (`bridgebound-telemetry-schema.ts`):** `18` optional sibling checkpoint fields · `30` canonical save events

## Fast-Path Wiring
- Tick boss enrage pressure via `tickBossEnrage()` (`bridgebound-boss-phases.ts`), pausing accumulation during stagger breaks.
- Render preset preview chips with `buildPresetDiffBadges()` (`g208-preset-badges.mjs`) and apply radial vignette styles via `computeBiomeVignetteStyle()` (`g209-biome-vignette.mjs`).

## Protected Files & Verification Policy
- Protected files (`bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, `*.test.*`, `*.spec.*`) are untouched.
- Zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
