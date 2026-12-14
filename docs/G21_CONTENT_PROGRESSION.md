# G21 Content & Progression — first integrated candidate

## Source and scope

- Base: G20 release source 2faf3d92df47336d3c03c65ba784ffad3a27a124d336c56d55844535a0c3782b (verified gameplay artifact source a202509d4fdd547f49ec7f69a4d6f2d168924b99af15cba540da9afa315e2c74).
- Branch: dev/g21-content-progression. Opt-in G21 requires G20 and Open Crossing. G20 and older profiles remain available. Browser URL flag: g21=1. No merge or publication in this development batch.
- Scope: G21.0/.1/.2/.4 initial content, G21.3 two existing-rig archetypes. No claim of new enemy species, full skill evolutions, projectile combat, merchant, persistent meta-progression, new map, or new boss acceptance.

## Player loop
- 20 XP (two ordinary kills): first talent draft gives Keen Edge (+2 first-contact raw damage), Fleetfoot (+10% speed), Field Medicine (up to 12 HP). The draft is separate from G20 weapon points; existing skills and specialization remain unchanged.
- Further draft thresholds: 80, 180, 320, 500, 720, 1000, 1340 XP. One deterministic option per category (offense, mobility, sustain), capped at two ranks per talent; a pending offer persists until selected, no automatic choice or time penalty. Nine possible talents.
- Q Dash: 240-tick cooldown, 10-tick 2.5x movement using swept clearance in last manual direction, no invulnerability, no teleport, no attack cancellation. Quickstep/Longstride modify cooldown/duration.
- E Brace: 480-tick cooldown, 18-tick single-hit window, up to six mitigation plus Iron Will and Ward Rune bonuses, respecting the existing one-HP floor and legacy guard/counter charge semantics.
- R Weapon Art: 900-tick cooldown, primes next new attack for 240 ticks. Titan Strike +10 first contact; Crosswind +5 first/+3 second contact where that second window is earned; Blood Hunt +6 first contact and up to four HP for one actual direct kill per empowered attack. Art Mastery reduces cooldown; Hunter Sigil increases first-contact bonus. Existing windows and geometry unchanged; all direct damage from authoritative contact receipts.
- 12s Supply Cache (reach gold marker), 45s Rune Circle (remain inside for 180 consecutive active ticks), 90s Hunt (five actual kills within 30 seconds). Additional scheduled events at 150, 210, 270, 330, 390 and 450 seconds, cycling types. Supply and Rune expire after 20 seconds. Field Kit heals on pickup and boosts later G21 recovery; Ward Rune boosts Brace; Hunter Sigil boosts Art. Relics max rank two. Blood Pact halves new G21 recovery, in addition to existing Vitality cost.
- From 45s: Stalker, existing Crawler rig with faster flanking approach, cyan floor ring. From 120s: Ironbound, slower approach and three raw damage armor during committed windup, amber ring. Same HP, existing contact timing, ingress and caps. These are archetypes, not new species or meshes.
- Chapter labels are presentation milestones, not a complete scripted campaign. Guardian finale remains disabled by default, as in G20.

## Contracts
- G21 core module bridgebound/g16-pins/a/src/core/bridgebound-g21.ts owns bounded run-local progression state.
- BridgeboundRun constructor trailing contentProgression boolean; optional snapshot.contentProgression; inputs talent:{runId,sequence,id}, ability:{runId,id}. Core rejects stale run IDs, unavailable choices and cooldown violations. New receipts g21TalentOffered/Chosen, g21AbilityUsed, g21ObjectiveStarted/Ended, g21Recovery. Existing receipt ID continuity retained.
- Optional committed attack.g21 metadata locks talent and art damage. Contact g21DamageBonus and g21ArmorMitigation are nominal modifiers; g21BraceMitigation is included in guardMitigation. No new damage-producing presentation code. No G21 properties in disabled mode.
- UI: g21-content-view.mjs with bounded world markers (one objective ring/cache, one hero ring, up to eight archetype rings); responsive HUD, keyboard and touch controls. Markers disposed on retry. Existing VFX pool uses receipt-driven art variants.
- First candidate validation: workflow .github/workflows/g21-content.yml; run 49300021291. New seven targeted tests, old G20 suite, G19 core regression, build and G20/G21 browser smoke. No deployment. Actual CI results must be read rather than inferred from this handoff.

## Next integration targets
1. Verify the first candidate and fix faults before expanding content. Validate dash motion, first choice, touch layout, objective reachability and cooldown/receipt semantics. Compare manual and auto runs, actual human difficulty, then one matched benchmark candidate vs G20.
2. Introduce a true ranged archetype (Hexcaster) only with authoritative projectile commitment, contact receipt, dodge/telegraph and bounded pooled render contracts; then defender and support archetypes with distinct silhouettes.
3. Add more objectives and meaningful evolution decisions, then enable/test a multi-phase Guardian finale and local meta-progression. Do not silently turn placeholder chapter labels into claims of completed content.


## G21.5 evolution candidate (incremental follow-up)
- Initial G21 release: PR #9 merged to release/g21-playtest-source; exact verified artifact 16758141798 from CI 49300021291; Pages commit 8a2f7d7f7fd1091ce482301697d387d1ed5063b8db1462be370de513a6783e70. Public URL availability not independently confirmed. Initial release remains available and G20.7 retained.
- Evolution branch dev/g21-weapon-evolution, implementation CI source 088a976e87be17b276817ec68918acd59199ffa676b0b8d06a701f5fd000a045; run 49312248038. Do not claim results until read. New evolution choice at 180 XP, one of three matching starter paths, permanent for the run, no skill-point cost; stale run IDs and cross-weapon choices rejected. Existing talent offers retained while evolution has UI priority.
- Gauntlets: Titan Brawler (Art +8 first-contact and +4 nominal knockback, subject to collision and existing cooldown); Flame Monk (Art finite two-tick burn, no refresh, existing fire receipt); Counter Guardian (Brace +4 mitigation, real absorption reduces remaining Art cooldown by 180 ticks).
- Dual Blades: Blade Dancer (Art cooldown -180 ticks, earned second contact +6 damage); Storm Assassin (Dash cooldown -90 ticks, Art commitment within 120 ticks of dash adds +6 first-contact); Blood Swordsman (actual direct Art kill restores 6 HP once per attack).
- Claws: Apex Predator (+5 first-contact raw damage on half-HP target; Art +5 first contact); Venom Reaper (Art nonfatal contacts apply existing finite bleed even before Deep Wounds); Shadow Beast (Dash +4 ticks, cooldown -60 ticks, Art committed within 120 ticks of dash +6 first-contact).
- Optional committed attack.g21.evolution and contact.g21Evolution drive nine existing-pool VFX styles. No new damage windows, rig meshes, invulnerability, or automatic evolution selection. Existing G20 disabled behavior remains subject to regressions.
- Tests: four additional evolution cases, including nine real earned core runs and existing suite; browser evolution selection Flame Monk, restart, and touch smoke. After passing CI, merge into a new release source from previous release and stage the exact artifact under a new path (e.g. playtest/g21-evolution), preserving the initial G21 path. Do not reuse prior build or claim actual GPU benchmark. User requests incremental merge/publish of each validated batch, not a single end-of-roadmap release.
