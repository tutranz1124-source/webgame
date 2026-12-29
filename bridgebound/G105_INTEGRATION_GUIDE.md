# G105A–G222 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the **G105A–G222** standalone modules on top of `feat/deep-gameplay-expansion` (`d702e6fc`), while `feat/content-juice-endgame` remains unpushed (`404`).

## Module Counts
- **Core `.ts` modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe):** `54`
- **Browser/runtime/audio/3D/UI `.mjs` helpers (`bridgebound/`):** `65` (adds `g220-affix-badges.mjs` G220, `g221-sky-dome.mjs` G221, and `g222-envelope-audit.mjs` G222)
- **Engineering docs & playbooks (`bridgebound/`):** `10` (rubric upgraded to **67 gates**)
- **Persistence schema (`bridgebound-telemetry-schema.ts`):** `18` optional sibling checkpoint fields · `30` canonical save events

## Fast-Path Wiring
- Format compound affix threats with `buildAffixThreatBadges()` (`g220-affix-badges.mjs`).
- Mount `createSkyDomeController()` (`g221-sky-dome.mjs`) with `dispose()` on teardown and audit quota health via `buildEnvelopeAuditSummary()` (`g222-envelope-audit.mjs`).

## Protected Files & Verification Policy
- Protected files (`bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, `*.test.*`, `*.spec.*`) are untouched.
- Zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
