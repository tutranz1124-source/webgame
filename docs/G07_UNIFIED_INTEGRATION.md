# G07 unified integration — pinned acceptance candidate

Single integration target for the four workstreams. Preserve original branches; no main/Pages promotion. This branch started from the Creature Candidate G07 head 3f301ec0959caa8b14ee2ab7f1e196f3b055627e05dd5b4c4aa3c94869bfc73d. Its parent G06 pin 673387932ed0f554c2f4bbc3b85c19c45815141cb33a9adab67c7a8ab10aa02d passed exact checkout, npm ci, native suites, production build, Chromium acceptance and reproducibility (Actions 48313526716). G07 run 48320259134 failed two organic-limb angular cache tests after a representation change; all steps after native 3D were skipped.

## Pinned source heads
- A40: 96b4c21ec99742168c5f0cdc42d9d86a65c65387e8b4b2300bd63e5fb7ec0959
- B62: 354269ee4cd49a3dd0488a4e9bb7fef11ff511d3c1c82d21aa3ce457347a3020
- C: d761046e075f517d101d5fac08d599e55f898d02ddb4bbea204ad20ce77f9247 (UI/world/audio already present on candidate histories)
- D6B1: e4479bf9f4685c7d0f81359127e22d3495c8e9303c84799605ef7e520084c3c8 (ancestor of both candidates)
- Engine G06: 6092ebdc5b3d5bc59ab8c592302dd954aba615e0e8d020341cdb925971c05bf8 (checkout failure in Actions 48313023918)

## Implemented here
- Restore cosines/sines topology cache contract, keep identical-anchor upload/bounds short circuit; compare uncached geometry in the new test. 21 actual source test callbacks passed in JS assertion harness.
- Import B62 renderer-contract and both test files plus robust limb lifecycle. 14 actual source callbacks passed with the candidate pool implementation (mock scene graph, not WebGL).
- Wire normalized boss/ordinary warning geometry into existing warning adapter. Explicit locked X/Z and endpoints now used rather than actor coordinates; malformed warning fails closed. No change to combat damage. Pool reuse/discard attempts every cleanup task; no new geometry per warning.
- Require both B/D integration suites. Full existing CI gate explicitly includes this branch; committed dependency lock preserved. Main module syntax parsed, not executed.

## Remaining integration (not completed)
Compare against each pinned merge base, not a direct overwrite of newer candidate files. A40 delta: 57 files, 4 overlapping changes with G07 candidate (balance-probe, auto-pilot, auto-upgrade, visual-combat). Nonoverlap is not proof of semantic compatibility. Merge A core and tests as a coherent transaction; reconcile actual candidate variant/hazard/host behavior instead of dropping it. Confirm all 18 balance scenarios and manual/slow builds. Core/API owns tactical zones, shields, replay, archive and fusion state.
B62 delta: 22 files, 3 overlapping changes (anatomy, creature-presentation, species-face). Renderer contract/lifecycle subset imported above; remaining variants, preview and poses must be reconciled with candidate G06/G07 features, then actual renderer wiring. Support/tank/controller, handshake and locked warnings need end-to-end acceptance with A40.
Engine G06 delta: 45 files, 10 overlaps with G07 candidate including main, HTML, motion/weapon poses and limb cache. Reconcile with A40 before passive mutations, Neural, hazards, run journal and HUD changes; avoid two competing core schemas or mutation catalogs. Preserve existing accepted profile storage/lock contract. Review conflicts, do not take whole files blindly. Keep experimental flags default off until core, visual cues and UI are all wired.
Final: pinned checkout, npm ci, typecheck, native tests, combined contract, build, deterministic probe, browser smoke, persistence/restart/manual input, device profiling. Real mobile visual quality and FPS need physical device evidence. Only then promote a coherent candidate. Do not claim all branch changes merged or all features working on the basis of isolated tests.

## G07.1 — A40 fusion slice integration

Prior unified pin f6bc418a0f260d82b77d73f1ae95a592274baf2155168c0133017f744a08092d passed all GitHub Actions native, build, Chromium and reproducibility stages in run 48321342589 (job 148364577320). This is rollback evidence only, not validation of the new slice.

Imported A40 fusion catalog, progression and shop contracts; reconciled only relevant combat paths into the candidate core rather than replacing its existing experimental enemy variants or run-host interfaces. Acid Pop launches bounded fast splash projectiles; Shocking Handshake sweeps then chains to at most three other targets, excluding sweep victims. Both consume their ingredients, use the existing cooldown/event channels and can coexist. Emergence checks added to affected sweep/bubble/chain paths. XP can explicitly select any offered recipe; Gold quote identity and revalidation preserved. Candidate-specific Slobber automation style retained; acid/handshake rank scoring and melee/ranged movement classification added. Auto-upgrade still never confirms fusion.

Renderer uses actual Acid rules, Handshake sweep/arc cues, enlarged melee arm and existing electrical anatomy. HUD lists both ranks, journal recognizes both recipe IDs, XP UI exposes explicit alternatives, shop uses actual quotes. New practice fixtures at ?practice=1&fusion=1 (legacy ?slobber=1 also works) for acid, handshake and their legal combination; experimental recipes remain disabled in normal persistent play. New browser smoke checks all three preset HUDs; does not prove actual attack choreography or real mobile performance. Handshake uses existing arm and antenna presentation, not a unique fused organ rig; Acid shares existing bubble projectile batching. Further distinct art and combat-focused browser tests remain.

Five A40 native fusion suites copied, legacy catalog-length assertion updated consistently with A40, three new combined pose tests. 29 callbacks (26 existing player attack pose + 3 new pair cases) passed via JS assertion harness; modified JS module bodies parsed. Native combined CI for this slice not yet verified. Direct local git checkout still fails DNS. No dependency changes, main or Pages changes. Remaining A40 tactical ecosystem, boss attacks, run/archive/replay, B62 species/pose modules, divergent Engine G06 passives/hazards and UI reconciliation remain open. Do not import whole divergent VisualCombat source over this candidate.
