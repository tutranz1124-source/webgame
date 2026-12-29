# G105A–G123 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the complete **G105A–G123** standalone core modules, audio/performance/accessibility/security helpers, and the **16-Gate Quality Rubric** on top of `feat/deep-gameplay-expansion` (`d702e6fc`), because `feat/content-juice-endgame` (`d90a6d4` + uncommitted G104 working tree) has not been pushed to GitHub yet.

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

### Audio, Performance, Accessibility, Security, UI & 3D Helpers (`bridgebound/`)
- `g105-audio-bus.mjs` — `DynamicsCompressorNode` master limiter, priority-aware voice pool (`MAX_VOICES = 6`, steal-quietest eviction), seeded `±6%` pitch jitter, mute/pause safety, `dispose()`.
- `g109-ambient-drone.mjs` (**G109**) — Zero-asset adaptive dual-oscillator lowpass drone (`citadel` / `frost` / `hollow`, `visibilitychange` + mute + pause teardown/rebuild).
- `g110-soa-ring.mjs` (**G110**) — Zero-GC power-of-two SoA typed-array ring buffer for popups, rings, and telemetry.
- `g111-accessibility-tokens.mjs` (**G111**) — Okabe-Ito CUD & High-Contrast palettes paired with non-color shape/dash/symbol/text telegraph signifiers.
- `g115-timestep.mjs` (**G115**) — Clamped fixed-timestep accumulator (`maxFrameMs = 100`, `maxSubsteps = 5`) preventing spiral-of-death + interpolation `alpha`.
- `g117-telemetry-aria.mjs` (**G117**) — $O(1)$ P² online quantile estimator (P50/P95/P99) + throttled `role="status"` / `role="alert"` ARIA announcer (no double-speaking attributes).
- `g118-determinism-audit.mjs` (**G118**) — FSM-lexer static non-determinism auditor (handles comments, quotes, nested template `${...}`, and `@nondet-ok:` waivers with exact line/col offsets).
- `g120-build-card-svg.mjs` (**G120**) — XSS-hardened, accessible inline SVG Build Card generator (`<title>`, `<desc>`, `aria-labelledby`, zero `<foreignObject>`/external URLs) + `auditSvgSafety()`.
- `g121-hud-smoothing.mjs` (**G121**) — Dual-threshold Schmitt-trigger hysteresis gate, framerate-independent EMA trailing bar (`1 - exp(-speed * dtSec)`), and deduplicated toast pacer.
- `g105-adapters.mjs` — G105A/B HUD, editable-target `keydown` guard, pooled 3D fracture ring, camera feel bridge, synthesized cues, and flask ratio refill helper.
- `g105-hud-extensions.mjs` — G105C/D/E ARIA catalyst selector, non-modal encounter banner, collapsible daily challenge/chronicle panel with copy-summary fallback, and pooled 3D shrine beacon (`<= 3 Hz` WCAG 2.3.1 safe, reduced-motion compliant, `dispose()`).

### Standards & Backlog
- `G105_QUALITY_RUBRIC.md` — **16-Gate Quality Rubric**, verified open-source/industry references, delivery ledger, and G124–G126 backlog.

## Protected Files
Untouched: `bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, and all `*.test.*` / `*.spec.*` files.

## Wiring Steps Once G104 (`feat/content-juice-endgame`) Is Pushed
1. **Rebase/cherry-pick** this branch's commits onto `feat/content-juice-endgame`.
2. **`bridgebound-flasks.ts`:** wire `cleanseHeroDebuffs` inside `flaskDef.cleanse` and reuse `refillAllFlasksByRatio` for Stagger-Break (`15%`/`20%`), Sanguine Distill (`12%`), Perfect-Dodge Echo (`10%`), and Cursed Shrine clear (`100%`).
3. **`bridgebound-reactions.ts`:** route reactions through `applyCatalystModifiers` (with `depth + 1` and `nextSeenCatalysts`) and `unlockCodexEntry`.
4. **`bridgebound-idle.ts` & auto-save whitelist:**
   - Hydrate/serialize optional sibling checkpoint fields: `affixState`, `staggerStats`, `catalysts`, `encounters`, `contracts`, `heat`, `codex`, `splits`, `assist`, `keybinds` (overrides only via `serializeKeybindOverrides`).
   - Run `validateEconomyInvariants` prior to save emission and `wrapSaveEnvelope` / `unwrapAndMigrateSave` in companion storage.
   - Spread `AFFIX_SAVE_EVENTS`, `STAGGER_SAVE_EVENTS`, `CATALYST_SAVE_EVENTS`, `ENCOUNTER_SAVE_EVENTS`, `CONTRACT_SAVE_EVENTS`, `HEAT_SAVE_EVENTS`, `CODEX_SAVE_EVENTS`, `SPLITS_SAVE_EVENTS`, `ASSIST_SAVE_EVENTS`.
   - Drive `!paused` fixed simulation ticks with `createFixedTimestep` (`g115-timestep.mjs`), clearing buffered inputs (`clearAllBufferedActions`) on death, respawn, pause open/close, and menu transitions.
   - Reconcile `bridgebound-stagger.ts` with PR #82's tick-based `BossMechanics` (`bridgebound-g38-boss.ts`).
5. **UI / 3D / Audio / Accessibility / Safety:**
   - `g37-combat-identity-view.mjs`: fix `(br.total ?? 5)` fallback -> `Number.isFinite(br.total) ? br.total : 7`; mount `renderAffixDebuffStrip`, `renderBossPoiseBar`, live `getLiveSplitPace`, `createSoaEventRing`, `createTrailingBar`, `createHysteresisGate` (low-HP warning), and `createToastPacer`.
   - `g18-reforged-review.mjs`: guard WASD `keydown` (~line 352) with `isEditableEventTarget(event.target)` + `matchKeyEventAction`; mount `createStaggerFractureRing`, `createShrineBeaconPulse` (call `dispose()` on teardown; `MAX_HERO_HALO_LAYERS = 3` untouched), and `createSpatialHazardGrid` for safe-pocket rings & overlap label staggering.
   - `g26-camp-view.mjs` / `g21-content-view.mjs` / `g22-expedition-view.mjs`: mount `renderCatalystSelector`, Heat Pact / Codex `<details>`, Assist & EHP advisory readout (`computeHeroEhp`), `renderDailyChroniclePanel`, `?seed=` via `parseRunSeedToken`, `encodeReplayTape` copy button, and `generateBuildCardSvg` export button.
   - `#setup`: expose color-palette selector (`standard` / `cud_okabe_ito` / `high_contrast`) driven by `g111-accessibility-tokens.mjs` and keybind remapper (`bridgebound-keybinds.ts`).
   - Run `auditSourceDeterminism` (`g118-determinism-audit.mjs`) on new core `.ts` source text and `auditSvgSafety` (`g120-build-card-svg.mjs`) on generated card markup during code review.
   - Mount `createThrottledAriaAnnouncer` and `createP2Quantile` (`g117-telemetry-aria.mjs`) plus `createG105AudioBus` / `createRealmAmbientDrone`.

## Verification Policy
Per the project no-test directive, zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
