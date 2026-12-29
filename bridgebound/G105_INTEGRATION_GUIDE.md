# G105A–G234 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the **G105A–G234** standalone modules on top of `feat/deep-gameplay-expansion` (`d702e6fc`), while `feat/content-juice-endgame` remains unpushed (`404`).

## Module Counts
- **Core `.ts` modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe):** `56`
- **Browser/runtime/audio/3D/UI `.mjs` helpers (`bridgebound/`):** `72` (adds `g232-affix-line.mjs` G232 and `g233-boss-loot-tip.mjs` G233)
- **Engineering docs & playbooks (`bridgebound/`):** `13` (adds `G234_ARTIFACTS.md`; rubric upgraded to **79 gates**)
- **Persistence schema (`bridgebound-telemetry-schema.ts`):** `18` optional sibling checkpoint fields · `30` canonical save events

## Fast-Path Wiring
- Format compact HUD affix lines via `buildAffixSummaryLine()` (`g232-affix-line.mjs`).
- Render boss encounter tooltips via `buildBossLootTooltip()` (`g233-boss-loot-tip.mjs`) and confirm handoff counts in `G234_ARTIFACTS.md`.

## Protected Files & Verification Policy
- Protected files (`bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, `*.test.*`, `*.spec.*`) are untouched.
- Zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
