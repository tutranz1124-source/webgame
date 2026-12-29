# G150 — End-to-End Integration & Merge Playbook (`feat/g105-affixes-stagger` → `feat/content-juice-endgame`)

This playbook guides merging **PR #83 (`feat/g105-affixes-stagger`)** into **`feat/content-juice-endgame` (G104)** once G104 is pushed to GitHub (or locally in Antigravity).

---

## 1. Branch & Rebase Sequence

```bash
# 1. Verify G104 is committed and clean on feat/content-juice-endgame
git status
git log -n 3 --oneline

# 2. Fetch PR #83 branch and cherry-pick or rebase cleanly
git fetch origin feat/g105-affixes-stagger
git checkout -b feat/g105-integrated feat/content-juice-endgame
git rebase --onto feat/content-juice-endgame d702e6fc origin/feat/g105-affixes-stagger
```

Because **every file in PR #83 is strictly additive** under `bridgebound/` and `bridgebound/g16-pins/a/src/core/`, the rebase should apply cleanly with minimal or zero file conflicts.

---

## 2. Protected File Verification (Must Remain Untouched)

Confirm zero diff on:
- `bridgebound/g16-pins/a/src/core/bridgebound-loot.ts`
- `bridgebound/g30-checkpoint-store.mjs`
- `bridgebound/g16-pins/a/src/core/bridgebound-g23.ts`
- Top-level `src/core/*`
- `package.json` / `package-lock.json`
- All `*.test.*` / `*.spec.*` files

---

## 3. Minimal Adapter Wiring Order (Lowest Risk → Highest Impact)

1. **Runtime Facade (`g18-reforged-review.mjs`)**
   - Mount `createBridgeboundG105Facade()` (`g136-runtime-facade.mjs`).
   - Drive `!paused` simulation updates via `g105.frame(rawDeltaMs, { paused, settings })`.
   - Pass `computeSafeViewportLayout()` (`g149-viewport-layout.mjs`) margins to `computeEdgeIndicators()` (`g144-edge-indicators.mjs`).
   - Guard WASD `keydown` (~line 352) with `isEditableEventTarget(event.target)` + `matchKeyEventAction` (`bridgebound-keybinds.ts`).
   - Call `g105.dispose()` on teardown (`MAX_HERO_HALO_LAYERS = 3` untouched).

2. **Flask Cleanse & Refill Hooks (`bridgebound-flasks.ts`)**
   - Replace the documented no-op `cleanse` flag with `cleanseHeroDebuffs(options.affixState)` (`bridgebound-affixes.ts`).
   - Reuse `refillAllFlasksByRatio` (`g105-adapters.mjs`) for Stagger-Break (`15%`/`20%`), Sanguine Distill (`12%`), Perfect-Dodge Echo (`10%`), and Cursed Shrine completion (`100%`).

3. **Reactions & Catalysts (`bridgebound-reactions.ts`)**
   - Route triggered reactions (`thermal_shatter`, `crimson_boil`, `rupture`) through `applyCatalystModifiers()` (`bridgebound-catalysts.ts`) passing `depth + 1` and `nextSeenCatalysts`.
   - Trigger `unlockCodexEntry()` (`bridgebound-codex.ts`) on first proc.

4. **Boss Reconciliation Matrix (`bridgebound-g38-boss.ts` vs `bridgebound-stagger.ts` / `bridgebound-choreography.ts`)**

| Concern | Existing PR #82 (`BossMechanics` in `bridgebound-g38-boss.ts`) | New G105B / G131 Modules | Recommended Owner |
|---|---|---|---|
| Poise accumulation & thresholds | Tick-based (`poise`, `threshold`, `exposedUntil`) | ms-based (`createBossPoiseState`, `REACTION_POISE_MULT`) | **7-Boss Rush:** `bridgebound-stagger.ts` forwards breaks to `BossMechanics.exposedUntil` |
| Attack windup / feint / strike | Hazard casts (`guardianPulse` / `guardianRing`) | `createBossChoreography()` (all 7 styles) | Use `bridgebound-choreography.ts` as phase beat driver, forwarding `strikeTriggered` into hazard cast |
| Boss HP phase gates | `bossPhase(hp, maxHp, style)` | `clampPhaseGateDamage()` (`bridgebound-director.ts`) | Wrap incoming damage with `clampPhaseGateDamage` so burst hits never skip Phase 2 |

5. **Auto-Save Event Whitelist & Optional Checkpoint Fields (`bridgebound-idle.ts`)**
   - Spread `CANONICAL_G105_SAVE_EVENTS` (22 events from `bridgebound-telemetry-schema.ts`) into the auto-save whitelist.
   - Hydrate/serialize the 12 optional sibling fields listed in `OPTIONAL_CHECKPOINT_FIELDS` with safe legacy defaults (`seals.upgrades.length === seals.spent` preserved).
   - Validate manually with `verifyEventWhitelist()` and `auditCheckpointFieldBudgets()` during review.

6. **HUD, Audio & Cosmetics**
   - `g37-combat-identity-view.mjs`: fix `(br.total ?? 5)` fallback → `Number.isFinite(br.total) ? br.total : 7`.
   - `g103-audio-juice.mjs` / `combat-audio.mjs`: mount `createG105AudioBus` + `createRealmAmbientDrone` + `createAudioDuckingMixer` (`g148-audio-mixer.mjs`).
   - `g26-camp-view.mjs` / `g22-expedition-view.mjs`: mount Catalysts, Heat, Codex, Presets, Titles (`formatActiveTitleBadge` → `generateBuildCardSvg`), Daily Chronicle, and Replay Tape export.

---

## 4. Zero-Test Static Audit Checklist (Run Manually / By Reviewer)

- **Determinism:** Scan new core `.ts` source with `auditSourceDeterminism()` (`g118-determinism-audit.mjs`).
- **SVG safety:** Scan generated Build Card markup with `auditSvgSafety()` (`g120-build-card-svg.mjs`).
- **Node 22 strip-types:** Confirm zero `enum`, `namespace`, or constructor parameter properties in `bridgebound/g16-pins/a/src/core/*.ts`.
- **Shortcuts & Focus:** Check `?` cheat-sheet rows come from `buildCheatSheetRows()` (`g146-aria-shortcuts.mjs`) inside `createModalFocusTrap()` (`g141-a11y-focus-trap.mjs`).
- **Test policy:** Zero tests, Playwright suites, linters, `tsc`, or CI workflows were executed during authoring; defer runtime verification until you explicitly request testing.
