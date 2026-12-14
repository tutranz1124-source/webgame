# G20.0 Combat Evolution — implementation handoff

Status: experimental source candidate, NOT validated or published. User authorized G20 development and parallel Codex implementation/test/benchmark. No change to Pages/main/G19 default.

## Pins and ownership
- G19 latest development parent: b57c837f78a7d4a4895b017b34439c5a5a071e20c1841a7e1cb2441a08c78b6f (not asserted validated).
- G19 published control source: 1f4e39a10a19a2748beb608f054249d8e266ed64c5f3393bfb4da7ba8e851ae7; CI 49260611753.
- G20 core source: 63b19ebe9e76ff54a989cada5f527843ccdd39f0320ab04f97eb6f231aa02193.
- ChatGPT owns authoritative gameplay: bridgebound/g16-pins/a/src/core/**. Codex owns host/adapter/animation/VFX/HUD, tests, benchmark harness and isolated CI. Branch codex/g20-runtime from this handoff's branch head; report core defects with reproducible failing tests instead of overlapping writes. Only touch core after explicit ownership handoff.
- Existing G19.2 candidate includes another compact/contact experiment; do not conflate with published geometry. Use exact pins and record each visual configuration.

## Implemented contract
BridgeboundRun trailing optional combatEvolution=false after playtestFeel. Enable only for G17 Open Crossing playtest starters; Dual/Claws require skillTrial. Existing call sites unchanged. Snapshot adds combatEvolution.profile='g20' and pressure {stage,gap,cap} only when enabled.
- Active ticks 0–1800: existing opening gap/cap. 1801–3600: 72-tick minimum start gap, two ordinary committed attackers. After 3600: 40s assault (existing 18-tick gap and two cap), 10s respite (72-tick gap, one cap), repeating. Gap derives from prior commitment tick; cap gates new commitments, not cancellation. Max two concurrent windups retained; elite separate. This is a timing director, not added spawn demand or new enemy AI.
- Dual Blades Cross Cut: existing primary effects plus a second 6-damage window at tick 32 of commitment; base cycle +12 ticks. Existing geometry/cap applies per window, target selection and receipts remain authoritative. Follow-through must fit even at maximum legal cycle reduction.
- Claws Predator Step: existing reach plus nonfatal ordinary crawler windup interrupt, once per enemy lifetime (existing interrupt contract). No elite/guardian stun or damage from animation.
- Gauntlets use existing Double Strike, guard/counter and elemental signatures. No added Gauntlet mechanics yet.
- All values are tunable starting hypotheses. No change to XP, blessings, reach scale, enemy HP, spawn demand, arena, assets or disabled-mode snapshot.

## Codex execution (implementation, not report-only)
1. Reuse current host wiring; add an explicit opt-in G20 candidate switch, default off, thread constructor flag correctly for all starters. Expose pressure stage and earned skill state unobtrusively. Do not add fake hit or use wall time for gameplay.
2. Reproduce intermittent stopped locomotion/animation discontinuity before patching. Inspect changed animation adapter, mixer lifecycle, clip priority/phase, pooled rig reset, pause/resume, tab visibility, interrupted attack, low/variable FPS and restart. Fix actual causes; keep deterministic core authority and accepted contact/grounding, camera, body/head scale. Add regression with failure before fix where possible.
3. Implement visible earned second contact for Cross Cut, meaningful Claws interrupt recoil/cue, and improve existing Double Strike, guard/counter, bleed/signature visual feedback. Every hit cue keyed by real receipt and target/window identity; no cue for misses unless explicitly whiff trail. Bounded pooled effects, low quality fallback, reduced-motion, audio dedupe. No new assets/framework unless necessary and licensed. Never fake second strike by replaying first damage or hiding contact errors.
4. Add targeted pure/core integration tests: default omitted vs explicit false byte-equivalent snapshots/events on identical legal inputs; invalid options fail closed; phase boundaries 1800/1801,3600/3601,6000/6001,6600/6601; preserved commitment gap across boundaries, no cancellations; cap gates ordinary grants (existing commitments can finish), no duplicate target/window receipts, second window legal timing and earned ownership, no unearned echo, miss/fatal behavior, interruption once and not elite, no extra XP. Compare no-purchase vs legal earned-purchase same inputs, report concrete event outcomes. No private-state hacks for end-to-end acceptance.
5. Reuse workflow .github/workflows/g18-combined-playtest.yml for commands/artifact setup ONLY: npm ci; npm run typecheck; existing node --experimental-strip-types --test ...; scripts/g18-user-feel-core.mjs; npx vite build --config vite.g18.config.mjs; scripts/g18-d-build-check.mjs; scripts/g18-user-feel-browser.mjs. Verify curated Knight artifact/license hashes. G19 workflow is branch/path scoped and hard-pinned to prior core/rig; do not weaken it. If needed use separate no-deploy G20 workflow with explicit candidate pins. Reuse existing matched contact and perf harnesses, adapting comparisons for G20 receipts without treating changed counts as failed parity in enabled mode. Disabled mode must preserve G19.
6. Benchmark G19 published control and G20 candidate, same hardware/browser/seed/input scripts, dimensions/quality, warmed-up runs. Use 3 repetitions for meaningful candidates; desktop and portrait, all 3 starters, 60/120/300 active seconds (long scenario only if earlier gates pass). Collect frame p50/p95/p99, worst stalls, missed animation transitions, actor/effect counts, CPU/fixed tick timings, asset transfer/build size, HP, kills, damage, first point, XP, incoming hits, earned skill receipts, interrupt counts and survival. Separate software WebGL from real GPU. Existing target p95 ratio <=1.20 vs matched control, no fake perf gains from lowering default quality. No forced pass if target fails. Preserve published contact/grounding baseline with geometry-normalized comparisons.
7. Submit scoped commits and one concise Markdown handoff in docs/G20_CODEX_RESULTS.md: base and head, files, root cause, fixes, tests command/results, numeric comparisons, failures/blockers, remaining issues, integration recommendation. Push branch; no merge/publish until exact integrated candidate accepted.

## Token discipline
Inspect git status, diff/log from exact base and this handoff first. No complete history/ledger reread, no full-repo audit or unrelated refactoring. Use targeted rg, reuse existing scripts/artifacts, one install, run small regressions before costly browser suites, benchmark only meaningful candidates. Keep reports factual and concise. No fabricated results. If missing curated asset or environment, mark blocked and complete feasible tests.


## G20.1 delta — earned weapon mastery (core commit 64b8e3aef79b68482a2038e4185093814af46dfe6870655f63e2305469cac5ca)
Additive contract; runtime branch can finish G20.0 first, then fetch/cherry-pick the core delta before final integration. No new event kinds or host file writes.
- `snapshot.combatEvolution.mastery` is null before unlocking, otherwise {id,charge,threshold,expiresTick,ready}. Charge uses active ticks; terminal clears meter, pause cannot advance it.
- `attackStarted.attack.g20Mastery`, active attack view and direct contact receipt optionally carry {id,empowered}. Locked at commitment; skill purchase mid-attack does not retroactively change existing attack. Empowered charge consumed at commitment even on miss; no recharge from empowered attack. No metadata in disabled mode.
- Momentum: Double Strike unlocks; three distinct landed unempowered attack IDs, successive five-active-second expiry. Next attack gets +10 raw first-window damage; existing second window unchanged.
- Blade Dance: Flow unlocks; three distinct landed unempowered attack IDs, successive five-second expiry. Incoming damage or fully missed unempowered commitment resets meter. Next attack broadens arc to 240 degrees and adds one eligible target per window (max four). No reach change.
- Predator Frenzy: Twin Rake unlocks; two distinct directly lethal unempowered attack IDs (not DOT kills), successive seven-second expiry. Next attack +4 raw first-window damage, cycle reduced up to eight ticks while preserving final follow-through. No extra windows.
- Multi-target and second-window hits cannot charge twice per commitment; all damage, kill and XP receipts remain existing authoritative types. No new splash damage, healing or invulnerability.
- Codex VFX: display optional meter and ready state, use committed empowered flag for windup/trail; target-local impact only on actual hit/fatal receipts. Blade Dance must show widened arc without false hits. Keep existing contact geometry gate meaningful (disabled comparison + enabled legal windows).
- Add focused tests: skill gate, mid-commit purchase, unique attack ID charge, full whiff/incoming reset for blades, expiry/pause, consumption on miss, no empowered recharge, first-window-only bonus, blade arc/cap, claw recovery floor, direct fatal vs bleed kill, terminal reset and disabled parity. Benchmark G20.0 and G20.1 independently only when necessary; final matched candidate is priority.
- Static diff reviewed; no native tests in ChatGPT environment (GitHub network unavailable from shell). Values provisional pending Codex acceptance.


## G20.2–G20.7 full core batch — additive delta
Core commits: 2b659db23f138f389cf424dfed43f854fa04dd000f19d01207e381bd1a9e4505 (specialization, formations, fusion, pacts); 376369001eecac9a1b71e5fb9dd99794f1314a5117d8e747d7061e28f3df02c6 (rating and Guardian). All are experimental opt-in; no runtime files changed. Use latest compatible core head for final integration; do not restart completed G20.0/1 animation work or rerun all previous benchmarks.

### G20.2 specialization
- Existing legal Assault/Resolve purchase, prerequisites and exclusive choice retained. On empowered commitments, Assault adds 4 nominal damage to first window only; Resolve adds 2 guard mitigation (cap 9), readied on real landed contacts. Existing specialization stats remain. Optional g20Specialization on committed player attack/contact identifies chosen path. No new purchase API. Gauntlets still use existing skill branches rather than the weapon trial specialization.
- Test exact point cost, exclusivity, no mid-commit retiming, no effects before purchase, first-window bonus and guard cap/consumption.

### G20.3 encounter coordination
- G20 formation begins active tick 3601 for all encounter profiles, including steady. Existing deterministic siege order and ingress/anchor clearance; odd slots flank. For ordered spawns, assault interval clamps existing cadence to 90–165 ticks; respite interval at least 210 ticks. Existing actor/ingress caps and dropped-demand semantics retained.
- Breach profile only: first elite eligibility 10801 (180s), and one active ordinary crawler may coexist when elite queues. No more than two actors while elite exists, except pre-existing state cannot be deleted. Other profiles do not gain automatic elite. No increased HP or changed enemy damage from encounter director.
- Test same seed repeatability, opening parity, cap and queue bounds, no lost/replayed orders, valid anchors, stage transitions, elite mixed engagement, manual escape opportunities.

### G20.4 elemental fusion
- Existing attune command and fire/earth IDs reused. Gauntlet attunement unchanged; Dual Blades/Claws require level 4 and their G20 mastery unlock (Flow/Twin Rake). One permanent element per run.
- Non-gauntlet Ember: real nonlethal second-window OR empowered contact applies existing burn event and two finite 4-damage ticks, no refresh; no recursive effects. Stone: landed second-window OR empowered contact readies standard four-second stationary Earth ward. Existing Earth recovery rules apply. Non-gauntlets have no Resonant Impact signature; snapshot signature null.
- Existing contact.element can be set on ordinary contacts even if fusion doesn't proc; present impact status from burnApplied, wardUntil transition, and actual mitigation, not simply element presence. Expose attunement UI for eligible weapons.
- Test gate, permanent selection, committed element, qualifying window only, no refresh, DOT cap, ward expiry/consumption, signature isolation and existing Gauntlet parity within disabled mode.

### G20.5 voluntary cursed pacts
- One independent choice per run, offered at tick 5400 (90s), expires at tick 6000 (100s). Snapshot combatEvolution.curse contains status, selected, offeredTick, expiresTick, options, available. No automatic selection. Input curse:{runId,choice:'glassPact'|'bloodPact'|'decline'}. Strict run ID and active offer window; cannot replace choice. On exact offer tick command is ignored until next active tick; expiry boundary exclusive. Pause freezes clock.
- Glass Pact: +25% raw direct attack damage both outgoing and incoming (integer floor, before mitigation). Blood Pact: +20% raw outgoing direct damage; Vitality requested heal is floor(25*0.5)=12. No direct curse modifier to burn/bleed/signature damage. Existing Fury calculation uses committed window damage before curse modifier; counter/recovery bonus independent.
- Curse ID locked on new attacks only; contact includes g20Curse and nominal g20CurseDamageBonus (zero on miss; actual HP damage can be capped). Window damage remains base before curse bonus. Snapshot transition is selection feedback; no new event union variants. Provide optional unobtrusive HUD choice, explicit cost, decline, expiry; no automatic curse or pausing solely to exploit timer.
- Test early/late/stale/duplicate commands, opt-in, both benefits/costs, no retroactive damage, rounding and mitigation, fatal cap, no bonus on miss, healing, pause and terminal.

### G20.6 combat rating
- Snapshot combatEvolution.rating {score,rank,bestScore,bestRank,chain,bestChain}. Range 0–100; D <20, C >=20, B >=45, A >=65, S >=85.
- +8 per distinct player attack with successful direct contact (not per target/window), +12 per actual kill, +10 per attackInterrupted. Incoming actual HP damage subtracts 30 and resets chain; fully missed completed player commitment subtracts 10 and resets chain. Score decay starts after 180 active ticks without positive event, then -5 every 60 ticks; at zero chain clears. Best values retained on terminal. No XP, damage, healing or reward changes from rating. HUD can display rank and best chain without new combat event types.
- Test dedup, score bounds, reset/decay, terminal/pause, kills from DOT, no reward feedback loop.

### G20.7 Guardian
- Only if existing finale profile enabled (requires breach). G20 normal finale eligibility tick 32401 (~9m), waits for legal drain then existing guardian ingress. Existing practice compatibility/validation unchanged. Above half HP heavy; at/below half quick except every third total guardian commitment heavy. Pattern locked at attack start, no mid-commit retiming. Existing rig, HP, damage and contact rules retained.
- No environmental hazard geometry, new enemy species, bridge destruction, Frost/Lightning/Void, or extra class implemented. These need later integrated visual/authoritative contracts, not speculative changes in this batch.
- Test both HP bands, commitment pattern stability, finale eligibility/drain/victory/abort, terminal cleanup. Long-run test can use existing supported practice harness where legal; don't bypass actual rules for acceptance.

### Integration notes
- Current runtime lane may already be working on older G20 contract. Finish that work then integrate these additive deltas. Verify all new optional metadata is consumed correctly, existing G19 disabled mode stays identical, and report actual G20 effect compared to no purchase. Do not assume previous static claims are validated. Run final combined native suite once and matched browser benchmark only on meaningful integrated candidates.
- New values are provisional and all implementation remains untested natively in ChatGPT's GitHub-only workflow. No Pages/main writes or release authorization in this batch.
