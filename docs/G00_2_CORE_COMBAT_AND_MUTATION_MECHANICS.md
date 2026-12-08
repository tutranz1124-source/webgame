# G00.2 — Core Combat and Mutation Mechanics

Status: pre-production design draft; builds on README.md and G00_1B_ART_AND_ENVIRONMENT_BIBLE.md. Owner-selected pillars remain adaptive physical evolution, ability fusion, power at a price, cartoon mutants and goofy environments. All quantities, names, timing and mechanics below are proposed, not validated or locked. No game code or engine selection.

## 1. Experience and controls

You don't collect weapons. You become the weapon. Begin as a weak, funny mutant and grow into an absurd biological disaster. Move freely in a top-down arena and auto-attack; positioning, build choices and reading threats are the skill expression. Mobile: dynamic one-thumb movement joystick starting in the play area, not in UI; desktop: WASD/arrows. Normalize diagonal movement; release stops movement, retain last facing if stationary. No mandatory aim, dash, stamina, manual attack or hotkeys. Pause during level-up and when the game loses focus; do not advance combat or timer while paused. Respect platform lifecycle, never treat tab/app backgrounding as death. Resume UX and input behavior need device testing.

Propose a bounded scrolling arena with readable low-contrast floor, landmarks and expressive border props. Camera follows with gentle smoothing, reduced-motion option, no dependence on off-screen visual cues. Same world-space movement, simulation, collision and encounter rules across portrait and landscape; viewport framing may differ. Minimum useful visibility and spawn warnings require testing on narrow phones. Avoid granting wider displays an unintended combat advantage; use common gameplay detection ranges and off-screen indicators where necessary.

## 2. Run loop and pacing

Start -> movement + one biological weapon -> kill/collect XP -> pause and choose one of three upgrades -> physical change -> resume -> elites and optional unstable mutation encounter -> fusion -> boss -> victory/defeat -> end-of-run build and discoveries. Standard target 10 minutes of active combat: 0–2 introduction, 2–4 new enemy behavior, 4–6 first elite/optional hazard, 6–8 mixed pressure, 8–10 boss. Boss entry reduces normal spawn pressure. A bounded overtime policy is still to be decided; do not imply victory just for reaching the timer if boss defeat is required. First meaningful upgrade target 15–30 seconds, first visible mutation by roughly 60 seconds, candidate first fusion around mid-run. These are playtest goals, not promises. No energy gates or forced ad interruption.

## 3. Biological weapon catalog

| Weapon | Attachment | Attack | Positioning / identity |
|---|---|---|---|
| Spit Gland | Mouth | Auto-aimed goo shot at nearest valid enemy | Reliable starter ranged damage |
| Slappy Arm | Sides | Short frontal sweep using current/last facing | Approach then retreat |
| Eyeball Beam | Eyes | Piercing beam aimed toward a valid target | Align enemy groups |
| Bubble Gut | Body | Slow drifting bubbles pop on contact or expiry | Control space, anticipate movement |
| Bad Wiring | Head | Discharge that chains across nearby enemies | Crowd clearing |
| Funky Fungus | Back/skin | Short-lived spore clouds deposited during movement | Kite around the arena |
| Acid Leak | Underside | Bounded damaging trail while moving | Route planning |
| Belly Blast | Body | Periodic radial shockwave | Close-range defense |

Start with Spit Gland and only three additional weapon prototypes (Slappy Arm, Bubble Gut, Bad Wiring); catalog is a design pool, not launch commitment. Each weapon has a readable cadence, target policy, range, shape, damage and an observable recovery. No target => do not waste targeted attack cooldown; self-centered abilities may trigger without a target according to their design. Target selection should use stable tie-breakers and weapon-specific ranges, not inconsistent screen visibility. Facing is presentation and directional attack input, not mandatory manual aim.

## 4. Mutation capacity vs. anatomy

Gameplay capacity and visual attachments are separate. Suggested run limit: four active biological weapon slots (starter included) and four passive mutation slots. No per-body-part hard equipment locks: two abilities can share a mouth region. Track logical effects independently of art. Draw dominant feature or compact merged parts by priority, never silently delete effects. A weapon's own ranks are upgrades, not additional slots. Passive mutations change global or tagged stats; weapon-specific ranks improve that weapon. Unstable mutations are an optional modifier category, initially at most two accepted in a run, not an extra weapon. Their drawback remains explicit in the build summary. Final counts and max ranks are subject to playtest.

| Region | Example | Visual rule |
|---|---|---|
| Eyes | Extra eyes | Distinct asymmetrical eyes |
| Mouth | Spit gland, extra mouth | Jaw/mouth shape or new appendage |
| Sides | Slappy arm | Oversized flipper or limb |
| Head/back | Bad wiring, fungus | Antennae, mushroom caps |
| Body/skin | Bubble gut, armor | Belly swelling, patches and colors |
| Underside | Acid leak, spring legs | Drips, legs, locomotion feedback |
| Aura | Charged/evolved effect | Restrained signature visual, not opaque |

Base hitbox remains stable even when sprite grows; an explicitly offered hitbox-changing tradeoff is deferred until collision/readability testing. Decorative limbs do not collide. Preserve player marker and critical telegraphs above obscuring VFX.

## 5. Upgrade and XP rules

Kills grant XP pickups. Collect them within a pickup radius; magnet effects may pull them in. Merge/aggregate nearby pickups or retain their total XP when density is excessive; no silent loss due to presentation caps. Define XP thresholds as editable balance data. Handle multi-level XP gains sequentially with combat paused, retain excess XP, no duplicate reward or lost level on interruption.

At each level, offer up to three distinct legal options: acquire eligible active/passive, rank existing, fusion if prerequisites met, or fallback enhancement. A proposed weighting favors at least one owned-weapon/passive upgrade when available, at least one build-expanding option when a legal slot exists, and one flexible option. Never show incompatible, max-ranked or full-slot acquisitions without an explicitly designed replacement mechanism. Do not force a mutation replacement or discard existing investment. If fewer options are legal, show only legal ones; if no normal upgrade is possible, use a bounded repeatable fallback such as small general stat improvement (or recovery) that cannot create a deadlock. Show what changes, current-to-new value, and visible body change; selection via touch or keyboard. No hidden penalties, fake rarity or mandatory rerolls. Consider one free reroll per run later, not required in prototype.

Suggested initial weapon rank limit 5 and passive limit 3. Rank improvements should sometimes change attack behavior (e.g. pierce, split, bounce), not just damage. Example Spit Gland: rank 1 base shot; rank 2 damage; rank 3 extra projectile; rank 4 piercing; rank 5 final damage/interval improvement. Exact values and thresholds open. Starter should remain viable without finding a specific recipe.

## 6. Fusion contract for G00.3

Explicit unordered recipes first, no arbitrary all-pairs promise. Fusion is an optional level-up choice when both required abilities and ranks are satisfied; recipe preview states resulting behavior and changes. Proposed prototype fusion: Bubble Gut + Bad Wiring -> Shock Bubbles. At acceptance, replace both inputs atomically with one fused weapon, free one active slot, transfer defined progression rather than inventing refund rules, remove old attack sources, retain unrelated passives, and update anatomy. No simultaneous old and fused attack unless explicitly part of the new weapon. One free slot encourages further build diversity; cap total fusion complexity and investigate whether this causes mandatory optimal builds. Exact rank transfer, fusion eligibility and post-fusion rank limits deferred to G00.3. No irreversible surprise fusion. Reject duplicates and illegal recipes. A fusion must preserve a clear role rather than guarantee higher DPS in every scenario.

## 7. Power at a price contract for G00.4

An optional unstable mutation encounter offers a large disclosed gain paired with a meaningful cost and a decline choice. Example: Overcharged, faster attacks but reduced max health; Absolute Unit, more health but slower movement. Keep the costs persistent for the run, not hidden or bypassed trivially by swapping weapon slots. Limit early prototypes to one encounter and two or three curated tradeoff types. Avoid random unexplained shutdowns, damage from ordinary friendly effects, mandatory choices, or unavoidable death. Declining must remain viable. Exact stacking and anti-exploit rules belong to G00.4.

## 8. Combat resolution and damage design

Keep combat rules independent of art and frame rate. A simulation hit uses a defined source, target, base amount, tags, crit eligibility, hit frequency and effects; apply relevant modifiers in a consistent order, mitigation, then health change and death once. A periodic cloud must damage at its configured tick interval, not every render frame. Contact damage has a visible cooldown/grace period; multiple overlapping contacts should not instantly drain all health. Projectiles and beams track hit history according to their pierce/chain policy. Knockback and slow have bounded duration and strength; bosses need legible resistance rather than undocumented immunities. No negative cooldowns, negative movement speed or accidental healing through negative damage. Clamp and validate balance values; avoid uncontrolled exponential growth. Proposed damage stat uses additive bonuses within the same group and explicitly defined multiplicative groups only; expose actual final stats. Attack speed increases attacks/second, not subtractive cooldown arithmetic.

Proc triggers have source tags, bounded chain depth and a per-event/interval budget; secondary effects cannot recursively self-trigger without explicit permission. Status effects define duration, stacking cap, refresh/expiry and source attribution. Prioritize actual hit/XP correctness over rendering every particle. Friendly attack visuals never imply hazards unless a future explicit tradeoff states otherwise.

## 9. Feedback and readability

Combat satisfaction: expressive recoil and squash/stretch, small hit flashes, distinct sounds for hits/kills/fusions, clear enemy health feedback where useful, XP pickup sounds, small configurable camera shake for big impacts. Avoid constant screen shake, full-screen flashes or obscuring boss attacks; reduced-motion and reduced-effects settings preserve gameplay info. Damage numbers optional or aggregated. Telegraphs use patterns/outlines/motion and audio where appropriate, not color alone. Reserve visual headroom for late-run mutations.

## 10. Example builds (not balance commitments)

- Bubble Disaster: Bubble Gut + Bad Wiring -> Shock Bubbles, add pickup radius and cooldown passive. Zone control and moving around clusters.
- Slap Machine: Slappy Arm, Belly Blast (later), armor and health, optional slower-but-tougher unstable mutation. Close-range sweeping and timing.
- Biological Gatling: Spit Gland ranks, extra mouths, projectile speed, movement. Directional kiting and focused fire.

All share one starting body and basic movement. Avoid making any single stat, fusion, or rare offer mandatory to win.

## 11. First gameplay design slice and review

One base mutant (Nib candidate), Oops Lab, four active weapon definitions, three passive types (movement, max health, attack speed), three visible attachment variants, one curated fusion and one optional tradeoff after basic loop works. Start with basic chaser and one telegraphed charger; add elite and boss after combat feel validation. No backend, ads, permanent stat grind, second map or elaborate inventory in the slice.

Planned checks: responsive movement/diagonal equality; pause and multi-level XP handling; no dead-end choices or silent replacement; correct cap handling, fusion source removal, and unchanged unrelated effects; no unbounded damage recursion; damage invariant to frame rate; clear mobile threat telegraphs even at high density; meaningful positioning with each weapon; viable no-fusion/no-unstable route. Playtest first-minute engagement, clarity, time to first upgrade and fusion, death causes, build diversity, accessibility and desire to replay. These are acceptance proposals, not test results.

Next: G00.3 ability fusion taxonomy, explicit recipes, rank transfer, compatibility and proc rules. Remaining open: exact slot counts, XP curve, numeric stats, initial roster, portrait framing, boss overtime, target policy details, art pipeline and engine. No gameplay tests or asset production in this milestone.
