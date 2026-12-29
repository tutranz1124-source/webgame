# G105A + G105B Integration Guide

This branch (`feat/g105-affixes-stagger`) adds the standalone G105A/G105B core modules and adapter helpers on top of `feat/deep-gameplay-expansion` (`d702e6fc`), because `feat/content-juice-endgame` (`d90a6d4` + uncommitted G104 working tree) has not been pushed to GitHub yet.

## Added Files
- `bridgebound/g16-pins/a/src/core/bridgebound-affixes.ts` — G105A realm-weighted elite/boss affixes, pause-safe hero debuffs, and live `cleanseHeroDebuffs` hook (`AFFIX_SAVE_EVENTS`).
- `bridgebound/g16-pins/a/src/core/bridgebound-stagger.ts` — G105B boss poise meter, elemental reaction poise multipliers (`thermal_shatter` 3.0x, `rupture` 2.5x, `crimson_boil` 2.0x), stagger vulnerability window (`+35%`), and flask refill trigger (`+15%`, `STAGGER_SAVE_EVENTS`).
- `bridgebound/g105-adapters.mjs` — Drop-in zero-dependency helpers: `isEditableEventTarget`, `renderAffixDebuffStrip`, `renderBossPoiseBar`, `createStaggerFractureRing`, `triggerStaggerBreakFeel`, `playCleanseChime`, `playStaggerBreakCue`, and `refillAllFlasksByRatio`.

## Protected Files
Untouched: `bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, and all `*.test.*` / `*.spec.*` files.

## Wiring Steps Once G104 (`feat/content-juice-endgame`) Is Pushed
1. **Rebase/cherry-pick** this commit onto `feat/content-juice-endgame`.
2. **`bridgebound-flasks.ts`:**
   - Import `cleanseHeroDebuffs` from `./bridgebound-affixes.ts`.
   - Call `cleanseHeroDebuffs(options.affixState)` inside the `flaskDef.cleanse` branch and return `cleanseResult` so the idle loop emits `'flask_cleanse_triggered'`.
   - Reuse `refillAllFlasksByRatio` on Boss Stagger-Break (or copy its TS equivalent into `bridgebound-flasks.ts`).
3. **`bridgebound-idle.ts` & auto-save whitelist:**
   - Hydrate/serialize optional sibling checkpoint fields `affixState` and `staggerStats` with safe defaults.
   - Spread `...AFFIX_SAVE_EVENTS` and `...STAGGER_SAVE_EVENTS` into the auto-save whitelist.
   - Tick `tickAffixState(state.affixState, dtMs)` and `tickBossPoise(state.bossPoise, dtMs)` only when `!paused`.
   - Apply `computeHeroDebuffEffects` (`dotDpsRatio`, `incomingDmgMult`, `flaskChargeMult`) and `computeStaggerModifiers` (`bossStunned`, `incomingDmgMult`).
   - Reconcile with existing tick-based `BossMechanics` in `bridgebound-g38-boss.ts` (`exposedUntil` / `shielded` / `poise`) so `bridgebound-stagger.ts` either drives the ms-based `rushTier` Boss Rush bar or forwards breaks cleanly into `BossMechanics`.
4. **`g37-combat-identity-view.mjs`:**
   - Update fallback `const total = br.total ?? 5;` to `const total = Number.isFinite(br.total) ? br.total : 7;`.
   - Mount `renderAffixDebuffStrip` and `renderBossPoiseBar` inside existing HUD containers (no new drawer tab).
5. **`g18-reforged-review.mjs`:**
   - Guard the WASD `keydown` handler (~line 352) with `if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;` and `if (isEditableEventTarget(event.target)) return;`.
   - Instantiate `createStaggerFractureRing(THREE, scene)` and call `dispose()` on teardown (`MAX_HERO_HALO_LAYERS = 3` remains unchanged).
6. **`g17-feel-camera.mjs` & `g103-audio-juice.mjs` / `combat-audio.mjs`:**
   - Route breaks through `triggerStaggerBreakFeel(cameraRig, settings)` and `playStaggerBreakCue(...)` (`MAX_VOICES = 6`).
   - Route flask cleanses through `playCleanseChime(...)`.

## Verification Policy
Per the project no-test directive, zero unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows were executed.
