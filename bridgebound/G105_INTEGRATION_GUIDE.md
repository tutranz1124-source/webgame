# G105A–G206 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the **G105A–G206** standalone modules on top of `feat/deep-gameplay-expansion` (`d702e6fc`), while `feat/content-juice-endgame` remains unpushed (`404`).

## Module Counts
- **Core `.ts` modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe):** `50` (adds `bridgebound-loadout-check.ts` G206)
- **Browser/runtime/audio/3D/UI `.mjs` helpers (`bridgebound/`):** `55` (adds `g204-synergy-summary.mjs` G204 and `g205-boss-banners.mjs` G205)
- **Engineering docs & playbooks (`bridgebound/`):** `8` (rubric upgraded to **52 gates**)
- **Persistence schema (`bridgebound-telemetry-schema.ts`):** `18` optional sibling checkpoint fields · `30` canonical save events

## Fast-Path Wiring
- Validate loadouts before saving or applying presets with `validateLoadoutInvariants()` (`bridgebound-loadout-check.ts`).
- Render post-run synergy cards via `buildSynergyHighlightCard()` (`g204-synergy-summary.mjs`) and pace boss phase/decal banners with `createBossBannerQueue()` (`g205-boss-banners.mjs`).

## Protected Files & Verification Policy
- Protected files (`bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, `*.test.*`, `*.spec.*`) are untouched.
- Zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
