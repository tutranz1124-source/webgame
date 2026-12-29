# G105A–G216 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the **G105A–G216** standalone modules on top of `feat/deep-gameplay-expansion` (`d702e6fc`), while `feat/content-juice-endgame` remains unpushed (`404`).

## Module Counts
- **Core `.ts` modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe):** `53` (adds `bridgebound-milestones.ts` G215)
- **Browser/runtime/audio/3D/UI `.mjs` helpers (`bridgebound/`):** `61` (adds `g214-intent-strip.mjs` G214 and `g216-shader-audit.mjs` G216)
- **Engineering docs & playbooks (`bridgebound/`):** `9` (rubric upgraded to **61 gates**)
- **Persistence schema (`bridgebound-telemetry-schema.ts`):** `18` optional sibling checkpoint fields · `30` canonical save events

## Fast-Path Wiring
- Compute prestige ranks via `computePrestigeMilestones()` (`bridgebound-milestones.ts`).
- Render incoming threat strips via `buildIntentTelegraphStrip()` (`g214-intent-strip.mjs`) and guard uniforms with `auditShaderUniforms()` (`g216-shader-audit.mjs`).

## Protected Files & Verification Policy
- Protected files (`bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, `*.test.*`, `*.spec.*`) are untouched.
- Zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
