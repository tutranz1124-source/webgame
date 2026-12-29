# G105A–G111 Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the complete **G105A–E** and **G106–G111** standalone core modules, shared Web Audio limiting bus + adaptive ambient drone, zero-GC SoA ring buffer, Okabe-Ito accessibility tokens, HUD/3D adapter helpers, and the **12-Gate Quality Rubric** on top of `feat/deep-gameplay-expansion` (`d702e6fc`), because `feat/content-juice-endgame` (`d90a6d4` + uncommitted G104 working tree) has not been pushed to GitHub yet.

## Added Files
### Core Modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe)
- `bridgebound-affixes.ts` (**G105A**) — 5 realm-weighted elite/boss affixes, 3 pause-safe hero debuffs (`scorch`, `brittle`, `hexed`), live `cleanseHeroDebuffs` hook (`2500ms` immunity), `AFFIX_SAVE_EVENTS`.
- `bridgebound-stagger.ts` (**G105B**) — Boss poise meter, reaction poise multipliers (`thermal_shatter` 3.0x, `rupture` 2.5x, `crimson_boil` 2.0x), `+35%` stagger vulnerability window, `15%` flask refill trigger, `STAGGER_SAVE_EVENTS`.
- `bridgebound-catalysts.ts` (**G105C**) — 6 unlockable Reaction Catalysts (2 per reaction), 2-slot active sockets, proc coefficients & proc masks (`maxChainDepth = 1`), `CATALYST_SAVE_EVENTS`.
- `bridgebound-encounters.ts` (**G105D**) — Opt-in mid-bridge event FSM (`idle -> offered -> active -> completed|failed|skipped`) for `cursed_shrine`, `caravan_ambush` (`650ms` ring-exit grace decay), and `rift_surge`. Distinct from `bridgebound-g21-encounters.ts`. `ENCOUNTER_SAVE_EVENTS`.
- `bridgebound-contracts.ts` (**G105E**) — Daily Seeded Challenge Contracts (`SplitMix32` + `Mulberry32` seeded by UTC `YYYY-MM-DD` + `rushTier`), complementary to PR #82 `ExpeditionBounties` quotas, plus Best-Run Chronicle & plain-text summary formatter. `CONTRACT_SAVE_EVENTS`.
- `bridgebound-input-buffer.ts` (**G106**) — Per-action `120ms` pause-safe input buffer (`flask_1..3`, `brace`, `dash`) with `clearAllBufferedActions` safety reset and Perfect-Dodge Echo (`140ms` window, `+10%` flask refund, `1.5x` next poise hit, `0 B` save delta).
- `bridgebound-heat.ts` (**G107**) — Modular 5-pact Heat / Ascension Dial (`enabledMask` `0..31`, fairness floor `>= 260ms` windup, Seal multiplier scaling, `bestHeatCleared`, `~55 B`). `HEAT_SAVE_EVENTS`.
- `bridgebound-codex.ts` (**G108**) — Organic bitmask Discovery Codex (`10` mechanics, zero spoilers until triggered) + strict `?seed=YYYY-MM-DD-T2-H6` URL token codec (`~50 B`). `CODEX_SAVE_EVENTS`.

### Audio, Performance, Accessibility, UI & 3D Helpers (`bridgebound/`)
- `g105-audio-bus.mjs` — `DynamicsCompressorNode` master limiter, priority-aware voice pool (`MAX_VOICES = 6`, steal-quietest eviction), seeded `±6%` pitch jitter, mute/pause safety, `dispose()`.
- `g109-ambient-drone.mjs` (**G109**) — Zero-asset adaptive dual-oscillator lowpass drone (`citadel` / `frost` / `hollow` harmonics, `visibilitychange` + mute + pause teardown/rebuild).
- `g110-soa-ring.mjs` (**G110**) — Zero-GC power-of-two SoA typed-array ring buffer (`Float32Array` / `Uint16Array` / `Uint8Array`) for popups, rings, and telemetry.
- `g111-accessibility-tokens.mjs` (**G111**) — Okabe-Ito CUD & High-Contrast palettes paired with non-color shape/dash/symbol/text telegraph signifiers.
- `g105-adapters.mjs` — G105A/B helpers: `isEditableEventTarget`, `renderAffixDebuffStrip`, `renderBossPoiseBar`, `createStaggerFractureRing`, `triggerStaggerBreakFeel`, `playCleanseChime`, `playStaggerBreakCue`, `refillAllFlasksByRatio`.
- `g105-hud-extensions.mjs` — G105C/D/E helpers: `renderCatalystSelector`, `renderEncounterBanner`, `renderDailyChroniclePanel`, `createShrineBeaconPulse` (separate from Hero Halo layers, WCAG 2.3.1 safe, `dispose()`).

### Standards & Backlog
- `G105_QUALITY_RUBRIC.md` — 12-gate engineering/design rubric, verified open-source/industry references, delivery ledger, and G112–G114 backlog.

## Protected Files
Untouched: `bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, and all `*.test.*` / `*.spec.*` files.

## Wiring Steps Once G104 (`feat/content-juice-endgame`) Is Pushed
1. **Rebase/cherry-pick** this branch's commits onto `feat/content-juice-endgame`.
2. **`bridgebound-flasks.ts`:**
   - Wire `cleanseHeroDebuffs(options.affixState)` inside the `flaskDef.cleanse` branch and emit `'flask_cleanse_triggered'`.
   - Reuse `refillAllFlasksByRatio` for Boss Stagger-Break (`15%` or `20%` under `iron_poise`), Sanguine Distill (`12%`), Perfect-Dodge Echo (`10%`), and Cursed Shrine clear (`100%`).
3. **`bridgebound-reactions.ts`:**
   - Route triggered reactions through `applyCatalystModifiers(state.catalysts, state.catalystRuntime, input)` using `depth + 1` and `nextSeenCatalysts`.
   - Call `unlockCodexEntry(state.codex, reactionKind)` on first trigger.
4. **`bridgebound-idle.ts` & auto-save whitelist:**
   - Hydrate/serialize optional sibling checkpoint fields: `affixState`, `staggerStats`, `catalysts`, `encounters`, `contracts`, `heat`, `codex`.
   - Spread `AFFIX_SAVE_EVENTS`, `STAGGER_SAVE_EVENTS`, `CATALYST_SAVE_EVENTS`, `ENCOUNTER_SAVE_EVENTS`, `CONTRACT_SAVE_EVENTS`, `HEAT_SAVE_EVENTS`, `CODEX_SAVE_EVENTS` into the auto-save whitelist.
   - Tick `tickAffixState`, `tickBossPoise`, `tickCatalystRuntime`, `tickBridgeEncounter`, and `tickInputBuffer` only when `!paused` via `dtMs`.
   - Call `clearAllBufferedActions(state.inputBuffer)` on death, respawn, pause open/close, and modal focus changes.
   - Reconcile `bridgebound-stagger.ts` with PR #82's tick-based `BossMechanics` (`bridgebound-g38-boss.ts`).
   - Apply `computeHeatModifiers` (`forceDoubleAffix`, `bossPoiseMult`, `flaskChargeMult`, `scaleTelegraphWindupMs`, `sealGainMult`) and `bonusSealsEarned` cleanly without altering `seals.upgrades.length === seals.spent`.
   - Connect `consumeFreeWaygateReroll` to `bridgebound-waygate.ts` and `altarBonusProgress` to `bridgebound-altar.ts`.
5. **UI / 3D / Audio:**
   - `g37-combat-identity-view.mjs`: fix `(br.total ?? 5)` fallback -> `Number.isFinite(br.total) ? br.total : 7`, mount `renderAffixDebuffStrip`, `renderBossPoiseBar`, and replace ad-hoc popup allocations with `createSoaEventRing`.
   - `g18-reforged-review.mjs`: guard WASD `keydown` (~line 352) with `isEditableEventTarget(event.target)`; mount `createStaggerFractureRing` and `createShrineBeaconPulse` (call `dispose()` on teardown; `MAX_HERO_HALO_LAYERS = 3` untouched).
   - `g26-camp-view.mjs` / `g21-content-view.mjs`: mount `renderCatalystSelector` + optional Heat Pact / Codex `<details>` panels.
   - `g22-expedition-view.mjs`: mount `renderDailyChroniclePanel` and pass `?seed=` via `parseRunSeedToken`.
   - `#setup`: expose color-palette selector (`standard` / `cud_okabe_ito` / `high_contrast`) driven by `g111-accessibility-tokens.mjs`.
   - `g103-audio-juice.mjs` / `combat-audio.mjs`: initialize `createG105AudioBus` + `createRealmAmbientDrone` (routed cleanly through mute/pause/visibilitychange).

## Verification Policy
Per the project no-test directive, zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
