# G105A–G162 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the complete **G105A–G162** standalone core modules, audio/foley/weather/animation/contrast/diagnostics/accessibility/camera/gamepad/haptics/multi-tab/storage/WebGL/facade helpers, and the **28-Gate Quality Rubric** on top of `feat/deep-gameplay-expansion` (`d702e6fc`), because `feat/content-juice-endgame` (`d90a6d4` + uncommitted G104 working tree) has not been pushed to GitHub yet.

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
- `bridgebound-replay-verify.ts` (**G143**), `bridgebound-scaling.ts` (**G145**), `bridgebound-telemetry-schema.ts` (**G147** — 16 fields, 26 save events)
- `bridgebound-pity.ts` (**G151**), `bridgebound-steering.ts` (**G152**), `bridgebound-offline.ts` (**G153**), `bridgebound-collision.ts` (**G154**)
- `bridgebound-hints.ts` (**G157**) — Event-gated one-shot adaptive micro-hint director (`hints`, `~20–35 B`, `HINT_SAVE_EVENTS`).
- `bridgebound-enc-memory.ts` (**G160**) — Compact tuple-serialized 7-boss mastery ledger with spoiler-gated informational counter-tips (`bestiary`, `<= 320 B`, `BESTIARY_SAVE_EVENTS`).

### Audio, Foley, Weather, Feel, Haptics, Callouts, Animation, Contrast, Diagnostics, Accessibility, Camera, Input, Storage, Sync, WebGL & UI Helpers (`bridgebound/`)
- `g105-audio-bus.mjs`, `g109-ambient-drone.mjs` (**G109**), `g110-soa-ring.mjs` (**G110**), `g111-accessibility-tokens.mjs` (**G111**)
- `g115-timestep.mjs` (**G115**), `g117-telemetry-aria.mjs` (**G117**), `g118-determinism-audit.mjs` (**G118**), `g120-build-card-svg.mjs` (**G120**), `g121-hud-smoothing.mjs` (**G121**)
- `g124-spring-camera.mjs` (**G124**), `g125-gamepad.mjs` (**G125**), `g127-tab-sync-channel.mjs` (**G127**), `g128-instanced-fx.mjs` (**G128**)
- `g130-quality-governor.mjs` (**G130**), `g132-flight-recorder.mjs` (**G132**), `g133-feel-sequencer.mjs` (**G133**), `g135-storage-guard.mjs` (**G135**)
- `g136-runtime-facade.mjs` (**G136**), `g137-realm-lighting.mjs` (**G137**), `g139-webgl-lifecycle.mjs` (**G139**), `g141-a11y-focus-trap.mjs` (**G141**)
- `g142-haptics.mjs` (**G142**), `g144-edge-indicators.mjs` (**G144**), `g146-aria-shortcuts.mjs` (**G146**)
- `g148-audio-mixer.mjs` (**G148**), `g149-viewport-layout.mjs` (**G149**)
- `g155-diagnostics.mjs` (**G155**), `g156-foley-synth.mjs` (**G156**)
- `g158-callout-packer.mjs` (**G158**) — Zero-GC typed-array floating damage lane packer with boss silhouette clearance & spam merging.
- `g159-realm-weather.mjs` (**G159**) — Single-draw-call `InstancedMesh` realm atmosphere scaled by G130 governor & OKLab color blend.
- `g161-contrast-audit.mjs` (**G161**) — W3C WCAG 2.x relative luminance & contrast ratio checker across all 3 `PALETTE_MODES`.
- `g162-anim-curves.mjs` (**G162**) — CSS-matching cubic-bezier solver, volume-preserving squash/stretch, and G131 combat pose envelopes.
- `g105-adapters.mjs`, `g105-hud-extensions.mjs`

### Standards & Merge Playbook
- `G105_QUALITY_RUBRIC.md` — **28-Gate Quality Rubric**, references, delivery ledger, and G163–G165 queue.
- `G150_MERGE_PLAYBOOK.md` — Exact rebase sequence, protected-file checks, and `BossMechanics` reconciliation matrix.

## Protected Files
Untouched: `bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, and all `*.test.*` / `*.spec.*` files.

## Verification Policy
Per the project no-test directive, zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
