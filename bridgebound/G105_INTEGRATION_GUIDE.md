# G105A–G225 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the **G105A–G225** standalone modules on top of `feat/deep-gameplay-expansion` (`d702e6fc`), while `feat/content-juice-endgame` remains unpushed (`404`).

## Module Counts
- **Core `.ts` modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe):** `55` (adds `bridgebound-relic-sets.ts` G224)
- **Browser/runtime/audio/3D/UI `.mjs` helpers (`bridgebound/`):** `66` (adds `g223-resistance-strip.mjs` G223)
- **Engineering docs & playbooks (`bridgebound/`):** `11` (adds `G225_HANDOFF_NOTES.md`; rubric upgraded to **70 gates**)
- **Persistence schema (`bridgebound-telemetry-schema.ts`):** `18` optional sibling checkpoint fields · `30` canonical save events

## Fast-Path Wiring
- Compute 2pc/3pc set bonuses with `evaluateRelicSets()` (`bridgebound-relic-sets.ts`).
- Display boss elemental pills via `buildBossResistanceStrip()` (`g223-resistance-strip.mjs`) and verify merge prerequisites with `G225_HANDOFF_NOTES.md`.

## Protected Files & Verification Policy
- Protected files (`bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, `*.test.*`, `*.spec.*`) are untouched.
- Zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
