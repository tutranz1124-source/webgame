# G105A–G231 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the **G105A–G231** standalone modules on top of `feat/deep-gameplay-expansion` (`d702e6fc`), while `feat/content-juice-endgame` remains unpushed (`404`).

## Module Counts
- **Core `.ts` modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe):** `56`
- **Browser/runtime/audio/3D/UI `.mjs` helpers (`bridgebound/`):** `70` (adds `g229-reward-forecast.mjs` G229 and `g230-ward-ring.mjs` G230)
- **Engineering docs & playbooks (`bridgebound/`):** `12` (adds `G231_REBASE_DRYRUN.md`; rubric upgraded to **76 gates**)
- **Persistence schema (`bridgebound-telemetry-schema.ts`):** `18` optional sibling checkpoint fields · `30` canonical save events

## Fast-Path Wiring
- Render encounter reward forecasts via `buildEncounterRewardForecast()` (`g229-reward-forecast.mjs`).
- Show cleanse immunity via `buildWardRingSvg()` and `createWardAuraMesh()` (`g230-ward-ring.mjs`), and follow `G231_REBASE_DRYRUN.md` before rebasing.

## Protected Files & Verification Policy
- Protected files (`bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, `*.test.*`, `*.spec.*`) are untouched.
- Zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
