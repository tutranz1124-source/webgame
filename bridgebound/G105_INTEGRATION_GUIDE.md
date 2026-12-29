# G105A–G174 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the complete **G105A–G174** standalone core modules, audio/foley/weather/textures/animation/contrast/radial-HUD/minimap/GPU-budget/diagnostics/accessibility/camera/gamepad/haptics/multi-tab/storage/WebGL/facade helpers, the **32-Gate Quality Rubric**, and the **G163 Integration Matrix** on top of `feat/deep-gameplay-expansion` (`d702e6fc`), because `feat/content-juice-endgame` (`d90a6d4` + uncommitted G104 working tree) has not been pushed to GitHub yet.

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
- `bridgebound-replay-verify.ts` (**G143**), `bridgebound-scaling.ts` (**G145**), `bridgebound-telemetry-schema.ts` (**G147** — 17 fields, 28 save events)
- `bridgebound-pity.ts` (**G151**), `bridgebound-steering.ts` (**G152**), `bridgebound-offline.ts` (**G153**), `bridgebound-collision.ts` (**G154**)
- `bridgebound-hints.ts` (**G157**), `bridgebound-enc-memory.ts` (**G160**)
- `bridgebound-save-diff.ts` (**G164**), `bridgebound-damage-pipeline.ts` (**G166**), `bridgebound-cooldowns.ts` (**G167**)
- `bridgebound-draft-deck.ts` (**G169**) — Deterministic 1-of-3 mid-run perk draft deck reusing G151 PRD pity (`draftDeck`, `<= 340 B`, `DRAFT_SAVE_EVENTS`).
- `bridgebound-event-bus.ts` (**G170**) — Priority-ordered deterministic event bus with re-entrancy cap (`<= 4`) & deferred end-of-tick flush queue (`0 B`).
- `bridgebound-dr-tracker.ts` (**G172**) — Category-based CC diminishing returns tracker (`100% → 50% → 25% → Immune`, pause-safe `dtMs` reset, `0 B`).
- `bridgebound-build-code.ts` (**G174**) — Compact `BB1-<base64url>` build share-code codec with CRC32 integrity check & human-readable diffs (`0 B`).

### Audio, Foley, Weather, Procedural Textures, Minimap, GPU Budget, Feel, Haptics, Callouts, Radial HUD, Animation, Contrast, Diagnostics & Facade Helpers (`bridgebound/`)
- `g105-audio-bus.mjs`, `g109-ambient-drone.mjs` (**G109**), `g110-soa-ring.mjs` (**G110**), `g111-accessibility-tokens.mjs` (**G111**)
- `g115-timestep.mjs` (**G115**), `g117-telemetry-aria.mjs` (**G117**), `g118-determinism-audit.mjs` (**G118**), `g120-build-card-svg.mjs` (**G120**), `g121-hud-smoothing.mjs` (**G121**)
- `g124-spring-camera.mjs` (**G124**), `g125-gamepad.mjs` (**G125**), `g127-tab-sync-channel.mjs` (**G127**), `g128-instanced-fx.mjs` (**G128**)
- `g130-quality-governor.mjs` (**G130**), `g132-flight-recorder.mjs` (**G132**), `g133-feel-sequencer.mjs` (**G133**), `g135-storage-guard.mjs` (**G135**)
- `g136-runtime-facade.mjs` (**G136**), `g137-realm-lighting.mjs` (**G137**), `g139-webgl-lifecycle.mjs` (**G139**), `g141-a11y-focus-trap.mjs` (**G141**)
- `g142-haptics.mjs` (**G142**), `g144-edge-indicators.mjs` (**G144**), `g146-aria-shortcuts.mjs` (**G146**)
- `g148-audio-mixer.mjs` (**G148**), `g149-viewport-layout.mjs` (**G149**)
- `g155-diagnostics.mjs` (**G155**), `g156-foley-synth.mjs` (**G156**), `g158-callout-packer.mjs` (**G158**), `g159-realm-weather.mjs` (**G159**)
- `g161-contrast-audit.mjs` (**G161**), `g162-anim-curves.mjs` (**G162**), `g165-proc-textures.mjs` (**G165**), `g168-radial-hud.mjs` (**G168**)
- `g171-minimap-svg.mjs` (**G171**) — Escaped inline SVG minimap projecting player, boss, elites, annulus hazards, POIs & G119 safe pocket with Okabe-Ito shapes.
- `g173-gpu-budget.mjs` (**G173**) — Typed-array GPU draw-call/triangle/geometry/texture budget monitor & monotonic leak streak detector.
- `g105-adapters.mjs`, `g105-hud-extensions.mjs`

### Standards, Matrix & Merge Playbook
- `G105_QUALITY_RUBRIC.md` — **32-Gate Quality Rubric**, references, delivery ledger, and G175–G177 queue.
- `G150_MERGE_PLAYBOOK.md` — Exact rebase sequence, protected-file checks, and `BossMechanics` reconciliation matrix.
- `G163_INTEGRATION_MATRIX.md` — 12-scenario cross-module seam verification reference.

## Protected Files
Untouched: `bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, and all `*.test.*` / `*.spec.*` files.

## Verification Policy
Per the project no-test directive, zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
