# G105A–G186 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the complete **G105A–G186** standalone core modules, audio/foley/beat-grid/weather/textures/props/CSS-tokens/number-roll/animation/contrast/radial-HUD/minimap/GPU-budget/diagnostics/accessibility/camera/gamepad/haptics/multi-tab/storage/WebGL/facade helpers, the **36-Gate Quality Rubric**, the **G150 Merge Playbook**, the **G163 Integration Matrix**, the **G177 Integrity Manifest**, and the **G183 Module Graph** on top of `feat/deep-gameplay-expansion` (`d702e6fc`), because `feat/content-juice-endgame` (`d90a6d4` + uncommitted G104 working tree) has not been pushed to GitHub yet.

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
### Core Modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe — 44 modules)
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
- `bridgebound-draft-deck.ts` (**G169**), `bridgebound-event-bus.ts` (**G170**), `bridgebound-dr-tracker.ts` (**G172**), `bridgebound-build-code.ts` (**G174**)
- `bridgebound-filter-dsl.ts` (**G176**), `bridgebound-run-metrics.ts` (**G178**), `bridgebound-zone-mutators.ts` (**G180**)
- `bridgebound-undo-stack.ts` (**G181**) — Canonical-JSON-deduped undo/redo stack with byte budgets & transaction groups (`0 B`).
- `bridgebound-affix-synergy.ts` (**G184**) — 5 compound dual-affix combos with explicit player counter-play suppression windows (`0 B`).
- `bridgebound-status-graph.ts` (**G186**) — Authoritative status lifecycle core (`refresh_max`, `stack_intensity`, `extend_capped`, `independent_instance`), snapshot protection & tag immunities (`0 B`).

### Audio, Foley, Beat Grid, Weather, Textures, Props, CSS Tokens, HUD & Facade Helpers (`bridgebound/` — 42 modules)
- `g105-audio-bus.mjs`, `g109-ambient-drone.mjs` (**G109**), `g110-soa-ring.mjs` (**G110**), `g111-accessibility-tokens.mjs` (**G111**)
- `g115-timestep.mjs` (**G115**), `g117-telemetry-aria.mjs` (**G117**), `g118-determinism-audit.mjs` (**G118**), `g120-build-card-svg.mjs` (**G120**), `g121-hud-smoothing.mjs` (**G121**)
- `g124-spring-camera.mjs` (**G124**), `g125-gamepad.mjs` (**G125**), `g127-tab-sync-channel.mjs` (**G127**), `g128-instanced-fx.mjs` (**G128**)
- `g130-quality-governor.mjs` (**G130**), `g132-flight-recorder.mjs` (**G132**), `g133-feel-sequencer.mjs` (**G133**), `g135-storage-guard.mjs` (**G135**)
- `g136-runtime-facade.mjs` (**G136**), `g137-realm-lighting.mjs` (**G137**), `g139-webgl-lifecycle.mjs` (**G139**), `g141-a11y-focus-trap.mjs` (**G141**)
- `g142-haptics.mjs` (**G142**), `g144-edge-indicators.mjs` (**G144**), `g146-aria-shortcuts.mjs` (**G146**)
- `g148-audio-mixer.mjs` (**G148**), `g149-viewport-layout.mjs` (**G149**)
- `g155-diagnostics.mjs` (**G155**), `g156-foley-synth.mjs` (**G156**), `g158-callout-packer.mjs` (**G158**), `g159-realm-weather.mjs` (**G159**)
- `g161-contrast-audit.mjs` (**G161**), `g162-anim-curves.mjs` (**G162**), `g165-proc-textures.mjs` (**G165**), `g168-radial-hud.mjs` (**G168**)
- `g171-minimap-svg.mjs` (**G171**), `g173-gpu-budget.mjs` (**G173**), `g175-beat-quantizer.mjs` (**G175**), `g179-number-roll.mjs` (**G179**)
- `g182-bridge-props.mjs` (**G182**) — Sightline-guarded `InstancedMesh` side-parapet props scaled by G130 quality tier with full `dispose()`.
- `g185-css-token-sheet.mjs` (**G185**) — CSP-safe CSS custom-property sheet generator + `auditCssSafety()`.
- `g105-adapters.mjs`, `g105-hud-extensions.mjs`

### Standards, Matrix, Security, Graph & Merge Playbook
- `G105_QUALITY_RUBRIC.md` — **36-Gate Quality Rubric**, references, delivery ledger, and G187–G189 queue.
- `G150_MERGE_PLAYBOOK.md` — Exact rebase sequence, protected-file checks, and `BossMechanics` reconciliation matrix.
- `G163_INTEGRATION_MATRIX.md` — 12-scenario cross-module seam verification reference.
- `G177_INTEGRITY_MANIFEST.md` — GitHub Pages CSP baseline, zero-external-asset grep patterns & cache isolation checklist.
- `G183_MODULE_GRAPH.md` (**G183**) — Full acyclic import DAG & export index confirming max depth `2`.

## Protected Files
Untouched: `bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, and all `*.test.*` / `*.spec.*` files.

## Verification Policy
Per the project no-test directive, zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
