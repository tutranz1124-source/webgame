# G00.5 — Enemy ecosystem, horde pacing and boss encounters

Status: pre-production design draft. Continues G00.1B, G00.2, G00.3 and G00.4. Preserve adaptive evolution, ability fusion, optional high-risk mutations, detailed hand-inked cartoon mutants and goofy illustrated environments. All stats, encounter timing, names and scope below are proposals. No implementation or balance testing.

## 1. Design goals

Enemies are inhabitants of a ridiculous biological disaster world, not palette-swapped health pools. Each species has a recognizable silhouette, expression, locomotion, attack tell and combat role. Difficulty increases through pressure, composition and spatial decisions, not only HP scaling. Different builds must remain viable, including slow Absolute Unit, fast ranged, melee, fusion-free and unstable-free builds. Do not require a specific recipe, mandatory dash, manual aim or paid revive.

## 2. Reusable enemy archetypes

Swarm (pursuit), charger (locked direction after windup), shooter (range preference), exploder (telegraphed radius), splitter (bounded children), controller (temporary bounded zones), support (limited buff), tank (durable slow threat), ambusher (marked emergence), elite (curated combinations). Prototype uses only swarm and charger first; add shooter, elite and boss after basic combat feels good. Other archetypes are expansion designs.

### Oops Lab roster

| Species | Role | Behavior | In-game visual tell |
|---|---|---|---|
| Test Subject 404 | Swarm | Wobbly pursuit, bounded contact damage | Uneven coral lobes, teal feet, confused eyes |
| Beaker Biter | Charger | Aim, lock direction, lunge, recovery | Jaw expands, feet brace, directional warning |
| Panic Button | Exploder | Swell, warn, detonate once | Organic emergency-light organ, rhythmic squeak, outlined radius |
| Eyeball Intern | Shooter | Hold preferred range, aim, fire, recover | Large eye squints, beam direction marker, distinguishable hostile shot |
| Containment Reject | Elite | Slow pursuit, telegraphed slam and recovery | Heavy overlapping folds, oversized limbs, clear ground impact boundary |

All visual assets must follow G00.3: layered organic forms, irregular ink lines, folds and highlights, expressive eyes/mouths, original designs. These should be gameplay sprites, not only portraits. Use distinct palettes and silhouettes for player/enemies; stronger outline and stable marker for player. Avoid copying supplied reference artwork; rights unverified.

### Future map ecosystem

Goo Drain Junction: Gloop (splitter), Pipe Peeker (marked ambusher), Sticky Feet (slow trail controller), Burp Fish (bubble shooter), Fatberg Fred (charging elite). Fungal Funhouse: Sporeling (swarm), Cap Racer (charger), Puffball (cloud controller), Root Noodle (marked ground attacker), Moldy Maurice (durable slam elite). Preserve names and themes from G00.1B. These are not first prototype requirements.

## 3. Enemy behavior and hit contracts

Use small state cycles: spawn warning if needed -> approach/position -> windup -> attack -> recovery -> repeat, or death. Swarms may simply pursue; no unnecessary per-enemy complex decision tree. Locked attacks do not secretly retarget after their tell; attack hit area and timing match visuals. Enemies die exactly once, cancel unreleased attacks on death, and grant XP once. Released projectiles may continue according to declared behavior. Exploder death and detonation rules must distinguish voluntary detonation from player defeat; proposed: player kill cancels blast, completed self-detonation grants its XP once, no duplicated blast. Split children are capped, spawn with safe separation and consume reserved threat capacity; no recursive splitting in prototype. No repeated XP farm from respawns or boss summons (explicit finite reward budgets). Contact uses the player damage grace policy from G00.2; attack overlap cannot silently bypass it. Enemy attack intervals, movement and hit windows use active simulation time, not frame count.

Movement uses simple pursuit plus local separation and obstacle avoidance; no large CPU-heavy navigation mesh initially. Limit hard blocking by hordes to prevent unavoidable pinning; visible solid obstacles use known collision shapes. Enemies may overlap softly but cannot stack unlimited damage. Death animations are noncolliding presentation, and cosmetics never alter hitboxes. Enemy shots use distinct shape/outline/motion from friendly attacks and XP.

## 4. Encounter director

Use authored time bands with constrained seeded variation, rather than unrestricted random spawning or real-time punishment for a successful build. Separate alive threat cap, spawn budget per time interval, ranged/charger/controller caps, projectile cap, and telegraph concurrency. Example threat costs (editable): swarm 1, charger 3, shooter 3, exploder 3, controller 4, elite 10; boss uses a separate encounter allocation. Threat cost is not XP or damage. Spawn using legal arena positions, outside player safety radius and solid geometry, prefer outside visible combat view when practical. If spawn must be visible, announce emergence before contact or attack. Never spawn on player or directly within unavoidable hazard. No valid point => defer and bound accumulated budget; never dump a backlog after pause, resume or low FPS. Spawn caps are simulation constraints independent of rendering budgets, not silent removal of active enemies. Ordinary density budgets can change by difficulty preset, not viewport width.

Illustrative director bands for 10-minute active-combat target:

| Time | Content | Starting threat cap (test only) |
|---|---|---|
| 0–2m | Swarm onboarding, first charge introduced near end | 18 |
| 2–4m | Swarm + chargers, then a few shooters | 36 |
| 4–6m | First elite, optional unstable machine, controlled hazard window | 55 |
| 6–8m | Mixed horde, bounded specials | 90 |
| 8m+ | Professor Blunder; normal spawn reduced, limited adds | Separate boss budget + 20 add threat |

Caps are not counts, benchmarks or final balance; use lower counts for prototype tests. Do not schedule elite, hazard, machine and new enemy introduction simultaneously. Provide breather windows after significant encounters without eliminating all pressure. Director should not automatically increase difficulty because player accepts unstable mutation/fusion; powerful builds should feel powerful. Use explicit difficulty selections or authored challenge variants later, not hidden build-based countering.

## 5. Boss 01 — Professor Blunder

A swollen scientist fused with an absurd organic reactor; drooping eyelids, tangled teal limbs, fleshy vents, crooked gauges and unstable tubing. Detailed boss art frames the actual gameplay and preserves readable footprint. Intro line: "Good news! The experiment worked. Bad news: it's me."

Proposed boss appears around active minute 8. Camera remains playable, no input-stealing cutscene during combat. Boss HP bands (70% / 35%) are candidates; transitions complete current attack safely or cancel it with a clear cue; do not stack attacks when damage crosses multiple thresholds. Boss has no required elemental counter or long invulnerability. All builds can damage it during ordinary attack and recovery windows.

| Attack | Tell | Active behavior | Counterplay |
|---|---|---|---|
| Peer Review | Raised arm, outlined arc | Short sweeping strike | Move outside arc or behind boss |
| Occupational Hazard | Reactor shakes, outlined circles appear | Temporary goo bursts at locked locations | Choose clear lane; hazards expire |
| Unscheduled Inspection | Eye narrows, dotted line | Short linear projectile sequence | Move perpendicular or use clear gaps |
| Emergency Procedure | Vents expand, segmented ring | Expanding wave with readable safe gaps | Move through gap; no dash required |
| Science Was a Mistake | Boss stumbles, dramatic windup | Curated sequence of prior attacks | React to each cue, then attack during recovery |

Prototype boss uses first two attacks plus recovery; third/fourth and mixed sequence are expansions. Phase 1 teaches arm sweep; phase 2 adds machine hazard; phase 3 alternates already learned patterns, not simultaneous unavoidable layers. Keep reachable safe zones for slow builds. Telegraph duration must satisfy tested worst-case legal movement speed, starting distance to safe boundary, player radius and input latency margin. If no feasible escape route from legitimate prior position, adjust placement, windup, or overlap. Boss damage, range, movement, knockback resistance, and attack durations remain editable.

## 6. Run completion and failure

Victory requires boss defeat, not merely timer expiration. Proposed initial overtime policy: after minute 10, stop escalation and continue a bounded boss-only/add-light encounter until victory, death or minute 12 hard limit; time limit is disclosed before run and in HUD, no surprise instant kill. If time expires, end as timeout (not a damage event), preserve earned discoveries, distinguish it from defeat by HP loss. Evaluate whether limit unfairly punishes defensive builds; alternative is no hard limit with a stable pressure floor. No permanent power gates or forced ads in prototype. Record run result, final build, boss progress, death cause where attributable and discoveries. Pause freezes all timers and attacks.

## 7. Future bosses

The Drain Brain: giant goo creature with too many mouths. Pool placement and bounded temporary splits, then reassemble. Split units cannot produce infinite XP; maintain multiple movement routes. The Big Fun Guy: grumpy giant mushroom with flailing roots, spore clouds and limited offspring. Colonies expire and have capped overlap; no hidden mandatory resistance. Both are later designs and reuse established attack primitives.

## 8. Fairness and performance review

Test baseline, Absolute Unit (-30% movement), Eyeball Overdose (-25% movement), Badly Overcharged (lower HP), melee and fusion-free builds. Use narrow mobile and desktop camera layouts. Check spawn safety, warning/readability, attack lock consistency, grace windows, one death/XP award, bounded splits/adds and telegraphs, pause/resume, boss transition skips, safe lanes and timeout outcomes. Track deaths by cause, damage sources, time-to-kill, player path, active threat budget, enemy counts, frame-time and perceived fairness. No performance or win-rate claims before actual testing.

First implementation candidate later: one lab arena, basic chaser + charger, then elite and boss; use illustrated in-game sprite standard from G00.3. Boss and elite require additional art and playtest gates. No production artwork, source game, benchmark or runtime test created here.

Next: G00.6 — detailed map design, camera framing, arena layout, modular props, environment collision and hazard patterns.
