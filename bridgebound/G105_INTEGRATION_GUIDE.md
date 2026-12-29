# G105A–G156 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the complete **G105A–G156** standalone core modules, audio/foley/performance/accessibility/security/camera/gamepad/haptics/multi-tab/storage/WebGL/diagnostics/facade helpers, and the **26-Gate Quality Rubric** on top of `feat/deep-gameplay-expansion` (`d702e6fc`), because `feat/content-juice-endgame` (`d90a6d4` + uncommitted G104 working tree) has not been pushed to GitHub yet.

## Fast-Path Wiring (Recommended: via `g136-runtime-facade.mjs`)
Once `feat/content-juice-endgame` is pushed and this branch is cherry-picked onto it, mount **one** orchestrator (`createBridgeboundG105Facade`) in `g18-reforged-review.mjs` instead of wiring 9 separate helpers manually:
```js
import { createBridgeboundG105Facade } from './g136-runtime-facade.mjs';
const g105 = createBridgeboundG105Facade({
  canvas: renderer.domElement,
  politeLiveEl: document.getElementById('g105-live-polite'),
  alertLiveEl: document.getElementById('g105-live-alert'),
  onFixedSimStep: (fixedDtMs) => tickCoreExtensions(fixedDtMs),
  onWebglRestored: () => rebuildPooledFxMeshes(),
});
// Inside animation loop:
const frameInfo = g105.frame(rawDeltaMs, { paused, settings });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, frameInfo.qualityTier.maxDpr));
```

## Full Module Inventory
### Core Modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe)
- `bridgebound-affixes.ts` (**G105A**), `bridgebound-stagger.ts` (**G105B**), `bridgebound-catalysts.ts` (**G105C**), `bridgebound-encounters.ts` (**G105D**), `bridgebound-contracts.ts` (**G105E**)
- `bridgebound-input-buffer.ts` (**G106**), `bridgebound-heat.ts` (**G107**), `bridgebound-codex.ts` (**G108**)
- `bridgebound-splits.ts` (**G112**), `bridgebound-assist.ts` (**G113**), `bridgebound-replay-tape.ts` (**G114**), `bridgebound-save-envelope.ts` (**G116**)
- `bridgebound-spatial-grid.ts` (**G119**), `bridgebound-keybinds.ts` (**G122**), `bridgebound-ehp.ts` (**G123**)
- `bridgebound-director.ts` (**G126**), `bridgebound-tab-sync.ts` (**G127**), `bridgebound-i18n.ts` (**G129**)
- `bridgebound-choreography.ts` (**G131**), `bridgebound-synergy-graph.ts` (**G134**)
- `bridgebound-titles.ts` (**G138**), `bridgebound-loadout-presets.ts` (**G140**)
- `bridgebound-replay-verify.ts` (**G143**), `bridgebound-scaling.ts` (**G145**), `bridgebound-telemetry-schema.ts` (**G147** — 14 fields, 23 events)
- `bridgebound-pity.ts` (**G151**) — Binary-search-solved Dota 2 PRD + soft/hard pity escalation (`pity`, `~70–120 B`).
- `bridgebound-steering.ts` (**G152**) — Zero-GC Context Steering solver (interest/danger max-merge, ally separation, token orbiting, hysteresis, parabolic sub-slot interpolation).
- `bridgebound-offline.ts` (**G153**) — Deterministic bounded offline catch-up simulator (`4h/8h/12h` diminishing yield, clock-skew guard, boss-gate pause, Well-Rested Vigor buff, `offlineMeta`, `~60 B`). `OFFLINE_SAVE_EVENTS`.
- `bridgebound-collision.ts` (**G154**) — Continuous swept circle-vs-circle CCD, tangent slide response, segment-circle & melee arc tests.

### Audio, Foley, Performance, Feel, Haptics, Diagnostics, Accessibility, Camera, Input, Storage, Sync, WebGL & UI Helpers (`bridgebound/`)
- `g105-audio-bus.mjs`, `g109-ambient-drone.mjs` (**G109**), `g110-soa-ring.mjs` (**G110**), `g111-accessibility-tokens.mjs` (**G111**)
- `g115-timestep.mjs` (**G115**), `g117-telemetry-aria.mjs` (**G117**), `g118-determinism-audit.mjs` (**G118**), `g120-build-card-svg.mjs` (**G120**), `g121-hud-smoothing.mjs` (**G121**)
- `g124-spring-camera.mjs` (**G124**), `g125-gamepad.mjs` (**G125**), `g127-tab-sync-channel.mjs` (**G127**), `g128-instanced-fx.mjs` (**G128**)
- `g130-quality-governor.mjs` (**G130**), `g132-flight-recorder.mjs` (**G132**), `g133-feel-sequencer.mjs` (**G133**), `g135-storage-guard.mjs` (**G135**)
- `g136-runtime-facade.mjs` (**G136**), `g137-realm-lighting.mjs` (**G137**), `g139-webgl-lifecycle.mjs` (**G139**), `g141-a11y-focus-trap.mjs` (**G141**)
- `g142-haptics.mjs` (**G142**), `g144-edge-indicators.mjs` (**G144**), `g146-aria-shortcuts.mjs` (**G146**)
- `g148-audio-mixer.mjs` (**G148**), `g149-viewport-layout.mjs` (**G149**)
- `g155-diagnostics.mjs` (**G155**) — Zero-network privacy-safe self-diagnostic bundle builder (JSON + clipboard text).
- `g156-foley-synth.mjs` (**G156**) — Pooled Paul Kellet pink/white noise procedural foley synthesizer (`slash_whoosh`, `ice_shatter`, `burn_sizzle`, `shield_parry`, `stone_step`).
- `g105-adapters.mjs`, `g105-hud-extensions.mjs`

### Standards & Merge Playbook
- `G105_QUALITY_RUBRIC.md` — **26-Gate Quality Rubric**, verified references, delivery ledger, and G157–G159 queue.
- `G150_MERGE_PLAYBOOK.md` — Exact rebase sequence, protected-file checks, and `BossMechanics` reconciliation matrix.

## Protected Files
Untouched: `bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, and all `*.test.*` / `*.spec.*` files.

## Verification Policy
Per the project no-test directive, zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
