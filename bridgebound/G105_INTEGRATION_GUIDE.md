# G105A–G237 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the **G105A–G237** standalone modules on top of `feat/deep-gameplay-expansion` (`d702e6fc`), while `feat/content-juice-endgame` remains unpushed (`404`).

## Module Counts
- **Core `.ts` modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe):** `57` (adds `bridgebound-chain-reactions.ts` G235)
- **Browser/runtime/audio/3D/UI `.mjs` helpers (`bridgebound/`):** `74` (adds `g236-projected-decal.mjs` G236 and `g237-prerun-check.mjs` G237)
- **Engineering docs & playbooks (`bridgebound/`):** `13` (rubric upgraded to **82 gates**)
- **Persistence schema (`bridgebound-telemetry-schema.ts`):** `18` optional sibling checkpoint fields · `30` canonical save events

## Fast-Path Wiring
- Plan multi-target reaction cascades with `planReactionChain()` (`bridgebound-chain-reactions.ts`).
- Stamp polygon-offset ground decals via `createProjectedDecalRing()` (`g236-projected-decal.mjs`) and check launch readiness via `buildPreRunReadiness()` (`g237-prerun-check.mjs`).

## Protected Files & Verification Policy
- Protected files (`bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, `*.test.*`, `*.spec.*`) are untouched.
- Zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
