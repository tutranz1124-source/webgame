# G105A–G147 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the complete **G105A–G147** standalone core modules, audio/performance/accessibility/security/camera/gamepad/haptics/multi-tab/storage/WebGL/facade helpers, and the **24-Gate Quality Rubric** on top of `feat/deep-gameplay-expansion` (`d702e6fc`), because `feat/content-juice-endgame` (`d90a6d4` + uncommitted G104 working tree) has not been pushed to GitHub yet.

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
- `bridgebound-replay-verify.ts` (**G143**) — Rolling quantized FNV-1a replay state digests & exact divergent-tick locator.
- `bridgebound-scaling.ts` (**G145**) — Piecewise endless scaling curve (`<= 1e12` clamp), Paragon cost progression & TTK/TTD cliff auditor.
- `bridgebound-telemetry-schema.ts` (**G147**) — Canonical 22-event save whitelist (`CANONICAL_G105_SAVE_EVENTS`) & 12-field checkpoint byte-budget auditor.

### Audio, Performance, Feel, Haptics, Diagnostics, Accessibility, Camera, Input, Storage, Sync, WebGL & UI Helpers (`bridgebound/`)
- `g105-audio-bus.mjs`, `g109-ambient-drone.mjs` (**G109**), `g110-soa-ring.mjs` (**G110**), `g111-accessibility-tokens.mjs` (**G111**)
- `g115-timestep.mjs` (**G115**), `g117-telemetry-aria.mjs` (**G117**), `g118-determinism-audit.mjs` (**G118**), `g120-build-card-svg.mjs` (**G120**), `g121-hud-smoothing.mjs` (**G121**)
- `g124-spring-camera.mjs` (**G124**), `g125-gamepad.mjs` (**G125**), `g127-tab-sync-channel.mjs` (**G127**), `g128-instanced-fx.mjs` (**G128**)
- `g130-quality-governor.mjs` (**G130**), `g132-flight-recorder.mjs` (**G132**), `g133-feel-sequencer.mjs` (**G133**), `g135-storage-guard.mjs` (**G135**)
- `g136-runtime-facade.mjs` (**G136**), `g137-realm-lighting.mjs` (**G137**), `g139-webgl-lifecycle.mjs` (**G139**), `g141-a11y-focus-trap.mjs` (**G141**)
- `g142-haptics.mjs` (**G142**) — Priority-arbitrated haptic pulse sequencer (`dual-rumble` + `navigator.vibrate`, `>= 120ms` cooldown, `<= 260ms` clamp).
- `g144-edge-indicators.mjs` (**G144**) — Off-screen ray-AABB edge-indicator projector with angular-sector decluttering & Okabe-Ito shapes.
- `g146-aria-shortcuts.mjs` (**G146**) — W3C `aria-keyshortcuts` formatter, platform key labels, SC 2.1.4 auditor & cheat-sheet row builder.
- `g105-adapters.mjs`, `g105-hud-extensions.mjs`

### Standards & Backlog
- `G105_QUALITY_RUBRIC.md` — **24-Gate Quality Rubric**, references, delivery ledger, and G148–G150 queue.

## Protected Files
Untouched: `bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, and all `*.test.*` / `*.spec.*` files.

## Remaining Wiring Steps Once G104 Is Pushed
1. **Rebase/cherry-pick** `feat/g105-affixes-stagger` onto `feat/content-juice-endgame`.
2. **`bridgebound-flasks.ts` / `bridgebound-reactions.ts`:** wire `cleanseHeroDebuffs`, `refillAllFlasksByRatio`, `applyCatalystModifiers`, and `unlockCodexEntry`.
3. **`bridgebound-idle.ts` & auto-save whitelist:**
   - Hydrate/serialize the 12 optional sibling fields in `OPTIONAL_CHECKPOINT_FIELDS` (`bridgebound-telemetry-schema.ts`).
   - Spread `CANONICAL_G105_SAVE_EVENTS` (22 events) into the auto-save whitelist and verify via `verifyEventWhitelist()` + `auditCheckpointFieldBudgets()`.
4. **Reconcile `bridgebound-stagger.ts` / `bridgebound-choreography.ts`** with PR #82's tick-based `BossMechanics` in `bridgebound-g38-boss.ts`.
5. **UI / Controls / Haptics / Edge Indicators / Review fixes:**
   - `g37-combat-identity-view.mjs`: fix `(br.total ?? 5)` fallback -> `Number.isFinite(br.total) ? br.total : 7`; attach `createRovingTablist` (`g141-a11y-focus-trap.mjs`) to the 4-tab drawer and mount `computeEdgeIndicators` (`g144-edge-indicators.mjs`) on an SVG overlay.
   - `g18-reforged-review.mjs`: guard WASD `keydown` (~line 352) with `isEditableEventTarget(event.target)` + `matchKeyEventAction`; generate `?` cheat-sheet rows via `buildCheatSheetRows` (`g146-aria-shortcuts.mjs`) inside `createModalFocusTrap`; trigger `createHapticsSequencer` (`g142-haptics.mjs`) alongside feel/audio cues; call `g105.dispose()` on teardown (`MAX_HERO_HALO_LAYERS = 3` untouched).
   - `g22-expedition-view.mjs`: pair `encodeReplayTape` (G114) with `createDigestRecorder` / `createPlaybackVerifier` (`bridgebound-replay-verify.ts`).
   - Balance check: call `auditScalingWindow` (`bridgebound-scaling.ts`) during manual review whenever adjusting stage multipliers.

## Verification Policy
Per the project no-test directive, zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
