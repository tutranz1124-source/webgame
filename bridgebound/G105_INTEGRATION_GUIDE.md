# G105A–G135 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the complete **G105A–G135** standalone core modules, audio/performance/accessibility/security/camera/gamepad/multi-tab/storage/telemetry helpers, and the **20-Gate Quality Rubric** on top of `feat/deep-gameplay-expansion` (`d702e6fc`), because `feat/content-juice-endgame` (`d90a6d4` + uncommitted G104 working tree) has not been pushed to GitHub yet.

## Added Files
### Core Modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe)
- `bridgebound-affixes.ts` (**G105A**) — 5 realm-weighted elite/boss affixes, 3 pause-safe hero debuffs (`scorch`, `brittle`, `hexed`), live `cleanseHeroDebuffs` hook (`2500ms` immunity), `AFFIX_SAVE_EVENTS`.
- `bridgebound-stagger.ts` (**G105B**) — Boss poise meter, reaction poise multipliers (`thermal_shatter` 3.0x, `rupture` 2.5x, `crimson_boil` 2.0x), `+35%` stagger vulnerability window, `15%` flask refill trigger, `STAGGER_SAVE_EVENTS`.
- `bridgebound-catalysts.ts` (**G105C**) — 6 unlockable Reaction Catalysts (2 per reaction), 2-slot active sockets, proc coefficients & proc masks (`maxChainDepth = 1`), `CATALYST_SAVE_EVENTS`.
- `bridgebound-encounters.ts` (**G105D**) — Opt-in mid-bridge event FSM (`idle -> offered -> active -> completed|failed|skipped`) for `cursed_shrine`, `caravan_ambush` (`650ms` ring-exit grace decay), and `rift_surge`. Distinct from `bridgebound-g21-encounters.ts`. `ENCOUNTER_SAVE_EVENTS`.
- `bridgebound-contracts.ts` (**G105E**) — Daily Seeded Challenge Contracts (`SplitMix32` + `Mulberry32` seeded by UTC `YYYY-MM-DD` + `rushTier`), complementary to PR #82 `ExpeditionBounties` quotas, plus Best-Run Chronicle & plain-text summary formatter. `CONTRACT_SAVE_EVENTS`.
- `bridgebound-input-buffer.ts` (**G106**) — Per-action `120ms` pause-safe input buffer (`flask_1..3`, `brace`, `dash`) with `clearAllBufferedActions` safety reset and Perfect-Dodge Echo (`140ms` window, `+10%` flask refund, `1.5x` next poise hit, `0 B`).
- `bridgebound-heat.ts` (**G107**) — Modular 5-pact Heat / Ascension Dial (`enabledMask` `0..31`, fairness floor `>= 260ms` windup, Seal multiplier scaling, `bestHeatCleared`, `~55 B`). `HEAT_SAVE_EVENTS`.
- `bridgebound-codex.ts` (**G108**) — Organic bitmask Discovery Codex (`10` mechanics, spoiler-free until triggered) + strict `?seed=YYYY-MM-DD-T2-H6` URL token codec (`~50 B`). `CODEX_SAVE_EVENTS`.
- `bridgebound-splits.ts` (**G112**) — LiveSplit-style 7-Boss Rush delta splits, Gold Segments, Sum of Best, and Okabe-Ito non-color pace markers (`~45–100 B`). `SPLITS_SAVE_EVENTS`.
- `bridgebound-assist.ts` (**G113**) — IAUS Utility AI threat-priority target scoring (multiplicative zero-veto geometric mean) & proactive cleanse recommendations (`~50 B`). `ASSIST_SAVE_EVENTS`.
- `bridgebound-replay-tape.ts` (**G114**) — Compact deterministic Replay Input Tape codec: unsigned LEB128 delta varints + pure-JS Base64url + IEEE CRC32 (`0xEDB88320`) integrity check (`0 B` saved).
- `bridgebound-save-envelope.ts` (**G116**) — Versioned CRC32 save envelope & BFS-validated sequential migration chain (standalone companion to protected `g30-checkpoint-store.mjs`).
- `bridgebound-spatial-grid.ts` (**G119**) — Pooled power-of-two spatial hash grid with stamped query deduplication, safe-pocket escape solver, and telegraph overlap clustering (`0 B`).
- `bridgebound-keybinds.ts` (**G122**) — Physical `KeyboardEvent.code` remapper with swap conflict resolution, reserved-key guard, `key` fallback, and WCAG 2.5.8 touch target tokens (`0–120 B`).
- `bridgebound-ehp.ts` (**G123**) — Effective HP / hyperbolic armor DR analyzer, marginal HP-vs-Armor advisor, DoT survival horizon, and cross-system economy invariant validator (`0 B`).
- `bridgebound-director.ts` (**G126**) — Deterministic Combat Director: Attack Token Queue (`minStaggerMs >= 340`, lease expiration), boss HP phase-gate clamping, and credit-budget wave spawner. `DIRECTOR_SAVE_EVENTS`.
- `bridgebound-tab-sync.ts` (**G127**) — Pure Lamport logical clock, `senderTabId` echo rejection, and total ordering comparator for multi-tab save sync.
- `bridgebound-i18n.ts` (**G129**) — Zero-dependency `en` / `vi` localization micro-registry with `Intl.PluralRules` and stacked-diacritic line-height tokens.
- `bridgebound-choreography.ts` (**G131**) — Declarative 7-boss pattern sequencer (`windup -> feint -> strike -> recover`) with `260ms` windup floor, `140ms` Perfect-Dodge alignment, and interrupt payoff jumps. `CHOREO_SAVE_EVENTS`.
- `bridgebound-synergy-graph.ts` (**G134**) — Declarative build synergy graph scoring active reactions, catalysts, realm cleanse counters, and Heat-pact matchups with concrete recommendations (`0 B`).

### Audio, Performance, Feel, Diagnostics, Accessibility, Camera, Input, Storage, Sync & 3D Helpers (`bridgebound/`)
- `g105-audio-bus.mjs`, `g109-ambient-drone.mjs` (**G109**), `g110-soa-ring.mjs` (**G110**), `g111-accessibility-tokens.mjs` (**G111**)
- `g115-timestep.mjs` (**G115**), `g117-telemetry-aria.mjs` (**G117**), `g118-determinism-audit.mjs` (**G118**), `g120-build-card-svg.mjs` (**G120**), `g121-hud-smoothing.mjs` (**G121**)
- `g124-spring-camera.mjs` (**G124**), `g125-gamepad.mjs` (**G125**), `g127-tab-sync-channel.mjs` (**G127**), `g128-instanced-fx.mjs` (**G128**)
- `g130-quality-governor.mjs` (**G130**) — Adaptive P² P95 frame-budget governor (`ultra` / `balanced` / `saver`) reusing G117 + G121 hysteresis with warmup guard.
- `g132-flight-recorder.mjs` (**G132**) — Fixed-capacity typed-array flight recorder & factual post-defeat death recap builder.
- `g133-feel-sequencer.mjs` (**G133**) — Max-wins non-stacking hitstop (`<= 90ms`) + deterministic trauma² directional camera shake sequencer.
- `g135-storage-guard.mjs` (**G135**) — Quota-aware `localStorage` wrapper with CRC32 verification, `:bak` rotation, read-back verify, and in-memory fallback.
- `g105-adapters.mjs`, `g105-hud-extensions.mjs`

### Standards & Backlog
- `G105_QUALITY_RUBRIC.md` — **20-Gate Quality Rubric**, references, delivery ledger, and G136–G138 backlog.

## Protected Files
Untouched: `bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, and all `*.test.*` / `*.spec.*` files.

## Wiring Steps Once G104 (`feat/content-juice-endgame`) Is Pushed
1. **Rebase/cherry-pick** this branch's commits onto `feat/content-juice-endgame`.
2. **`bridgebound-flasks.ts`:** wire `cleanseHeroDebuffs` inside `flaskDef.cleanse` and reuse `refillAllFlasksByRatio` for Stagger-Break (`15%`/`20%`), Sanguine Distill (`12%`), Perfect-Dodge Echo (`10%`), and Cursed Shrine clear (`100%`).
3. **`bridgebound-reactions.ts`:** route reactions through `applyCatalystModifiers` (with `depth + 1` and `nextSeenCatalysts`), `unlockCodexEntry`, and `flightRecorder.record(FLIGHT_EVENT.REACTION_TRIGGERED, ...)`.
4. **`bridgebound-idle.ts` & auto-save whitelist:**
   - Hydrate/serialize optional sibling checkpoint fields: `affixState`, `staggerStats`, `catalysts`, `encounters`, `contracts`, `heat`, `codex`, `splits`, `assist`, `keybinds`.
   - Persist companion state via `createSafeStorageGuard` (`g135-storage-guard.mjs`) + `validateEconomyInvariants` (`bridgebound-ehp.ts`).
   - Route boss attacks/damage through `createBossChoreography`, `clampPhaseGateDamage`, and `createDirectorState`.
   - Spread `AFFIX_SAVE_EVENTS`, `STAGGER_SAVE_EVENTS`, `CATALYST_SAVE_EVENTS`, `ENCOUNTER_SAVE_EVENTS`, `CONTRACT_SAVE_EVENTS`, `HEAT_SAVE_EVENTS`, `CODEX_SAVE_EVENTS`, `SPLITS_SAVE_EVENTS`, `ASSIST_SAVE_EVENTS`, `DIRECTOR_SAVE_EVENTS`, `CHOREO_SAVE_EVENTS`.
   - Drive `!paused` fixed simulation ticks with `createFixedTimestep`, gating combat freeze via `feelSequencer.isFrozen`.
5. **UI / 3D / Audio / Feel / Diagnostics:**
   - `g37-combat-identity-view.mjs`: fix `(br.total ?? 5)` fallback -> `Number.isFinite(br.total) ? br.total : 7`; mount `renderAffixDebuffStrip`, `renderBossPoiseBar`, live `getLiveSplitPace`, `createSoaEventRing`, `createTrailingBar`, `createHysteresisGate`, `createToastPacer`, `buildDeathRecap` post-defeat panel, and `evaluateBuildSynergy` readout.
   - `g18-reforged-review.mjs` / `g17-feel-camera.mjs`: guard WASD `keydown` (~line 352) with `isEditableEventTarget(event.target)` + `matchKeyEventAction`; wire `createGamepadActionLayer`, `createSpringCameraRig`, `createFeelSequencer`, `createQualityGovernor`, `createInstancedSparkPool` + `getSafePixelRatio`, `createStaggerFractureRing`, `createShrineBeaconPulse`, and `createSpatialHazardGrid` (call `dispose()` on teardown; `MAX_HERO_HALO_LAYERS = 3` untouched).
   - `g26-camp-view.mjs` / `g21-content-view.mjs` / `g22-expedition-view.mjs`: mount `renderCatalystSelector`, Heat Pact / Codex `<details>`, Assist & EHP advisory readout, `renderDailyChroniclePanel`, `?seed=` via `parseRunSeedToken`, `encodeReplayTape`, and `generateBuildCardSvg` export button.
   - `#setup`: expose color-palette selector (`standard` / `cud_okabe_ito` / `high_contrast`), quality mode (`auto` / `ultra` / `balanced` / `saver`), locale selector (`en` / `vi`), and keybind remapper.
   - Run `auditSourceDeterminism` (`g118-determinism-audit.mjs`) on new core `.ts` source text and `auditSvgSafety` (`g120-build-card-svg.mjs`) on generated SVG markup during code review.

## Verification Policy
Per the project no-test directive, zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
