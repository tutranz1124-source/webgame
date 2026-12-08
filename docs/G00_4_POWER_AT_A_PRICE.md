# G00.4 — Power at a Price

Status: pre-production design draft. Continues G00.2 and G00.3. Preserve owner-selected adaptive evolution, ability fusion, optional high-risk mutations, detailed retro hand-drawn cartoon mutants and goofy illustrated environments. Numbers, names, encounter cadence, slot rules and balance targets below are proposals; no runtime implementation.

## 1. Design purpose

Normal mutations expand or improve abilities; fusion replaces two compatible active weapons with one integrated biological weapon; unstable mutations impose an explicitly disclosed persistent run tradeoff. The third category should change how the player moves, targets, survives or chooses upgrades, not merely present a hidden tax or an obviously superior option. Winning without an unstable mutation must remain viable. No paid access, paid reroll or forced choice is required to experiment.

## 2. Candidate unstable mutations

| ID / name | Gain | Cost | Visual anatomy and intent |
|---|---|---|---|
| eye_overdose / Eyeball Overdose | +2 projectiles per eligible attack | -25% movement speed | Several asymmetrical fleshy eyes; ranged crowd control |
| questionable_intelligence / Questionable Intelligence | +1 distinct legal upgrade choice per level | -25% max health | Oversized folded brain with expressive face; build flexibility |
| absolute_unit / Absolute Unit | +100% max health | -30% movement speed | Swollen layered belly, compressed legs; durable close-range play |
| badly_overcharged / Badly Overcharged | +60% attack speed | -25% max health | Organic conductive ridges and twitching antennae; rapid attacks |
| arm_day / Unnecessary Arm Day | +100% melee damage | -25% melee attack frequency | Lumpy oversized arms with elbow folds; deliberate heavy strikes |
| legs_mistake / Legs Were a Mistake | +50% movement speed | -25% attack range | Tangled long springy legs; short-range mobility |
| bubble_pressure / Excessive Gas | +50% eligible bubble area | -20% bubble frequency | Layered translucent belly sacs; broad but infrequent bursts |
| leaky_plumbing / Leaky Plumbing | +50% eligible trail duration | -20% max health | Dripping organic vents; movement-focused area control |

Candidate prototype: Absolute Unit, Badly Overcharged and Eyeball Overdose; latter only offered when an eligible owned attack exists. Others are expansion hypotheses. These are not balanced against actual weapons. All values editable; no arbitrary rarity or hidden random penalties. Effects must use explicit tags and scope, not names or art regions.

## 3. Encounter and choice flow

Propose one optional encounter around active-combat minute 4–6 in the first prototype; later test a second around minute 7, with at most two accepted per run. The Definitely Safe Machine appears in a reachable, clearly marked safe location, with no spawn on the player or mandatory hazardous approach. Interaction opens a paused choice screen with up to two eligible distinct offers and a decline option. Use a clear touch-friendly interact affordance near the machine; never trigger acceptance on collision. If encounter ignored, continue normal combat. Eligibility checked when offering and accepting. Do not offer an irrelevant mutation whose gain has no applicable current or guaranteed future behavior. If fewer than two choices are legal, show fewer; if none, skip encounter. No charge for declining; no repeated reopen to fish for offers. Preserve pause state and offer state through interruptions, and consume encounter exactly once on accepted or explicitly declined choice.

## 4. Modifier contract

Logical effects independent of anatomy and active slots. Unique IDs, explicit affected stat/tag, gain, cost, duration (run), conflict group, eligibility, source and display text. Apply both sides atomically; no partial acceptance. No hidden cooldown or rarity.

Proposed stacking: compute base plus flat changes, apply additive ordinary percent bonuses within the normal stat bucket, then apply disclosed unstable factors multiplicatively as a separate bucket, then validate and clamp to an approved stat range. Example movement base 100, ordinary +20%, Absolute Unit -30% => 84. If both Absolute Unit and Legs Were a Mistake were permitted, 100 * 1.20 * .70 * 1.50 = 126; opposite mobility tradeoffs should initially be mutually exclusive instead to prevent easy cancellation. A future broader catalog may allow cancellation only as an explicitly balanced interaction. Attack speed is attacks/second; interval = base interval / final speed multiplier. A -25% frequency factor multiplies speed by .75, not interval by 1.25. Additive projectile count applies only to attacks with an explicitly supported projectile count, not lightning chain targets or every proc. Preserve caps and show effective changes in preview. Scope a cost at least as broadly as its gain unless explicitly designed otherwise.

Health policy proposal: preserve current health fraction when max health changes, round consistently, keep living player at minimum 1 HP; accepting a tradeoff cannot kill directly and is not a full heal. Example 60/100 -> 45/75 or 120/200. If later max health modifiers change, follow the same policy. This scales absolute health but does not improve health fraction. Validate intended healing interactions before locking it.

Do not allow duplicates, conflicting group acquisitions, invalid negative speed/cooldown, or a choice with a fully capped/no-effect gain. Avoid silent clamps: show actual before/after numbers. Penalties persist through fusion; fusion inherits relevant effect eligibility via explicit output tags, not by copying modifiers from removed input sources. Global penalties remain even if a related weapon is later replaced. If fusion would remove all qualifying gain targets, preview that consequence or exclude the fusion until a safe rule is defined. No free removal or respec in the prototype. Do not punish users with an undocumented cost.

## 5. Tradeoffs and balancing

Compare effective benefit in real contexts rather than equating unlike percentages. Example arm_day gives 2 * .75 = 1.5 times nominal melee DPS before other changes, but reduces hit frequency and may worsen fast enemy coverage. Eyeball Overdose scales differently with starting projectile count; use an explicit projectile cap and test performance. Questionable Intelligence is valuable earlier and loses value near maximum ranks; assess timing, don't offer extra choices when all legal choices already shown. Absolute Unit trades escape ability for buffer, not automatic invulnerability. Keep at least one stable route viable for all bosses. Evaluate narrow mobile view, hazards, and slower builds; no unavoidable damage or forced specific ability. Prohibit duplicate or mutually conflicting mutations initially; no runaway proc chains, unlimited projectile count, or multiplication exploit.

## 6. Presentation and anatomy

Maintain the rich in-game illustration standard from G00.3: uneven dark ink, overlapping coral/teal organic masses, folds, pores, expression, small highlights. Each unstable mutation changes actual in-game silhouette and/or visible organ details, not just a portrait or floating icon. Use a short, expressive growth animation in paused choice confirmation, then resume with stable hitbox unless explicitly stated. Layered anatomy should coexist with fusion art; prioritize prominent unstable and fused features while preserving readable player marker. Avoid screen-filling bodies, hiding hazards, or expensive animation per combination. Asset review should show actual gameplay framing at base, early and late mutation states with representative enemies, effects and HUD. No reference art copied or committed without verified rights.

Choice card: illustrated organ preview; funny name/flavor line; gain and cost in plain language; actual current-to-new stats; affected weapons; persistent-for-run label; clear decline. Do not rely solely on red/green. HUD uses compact mutation marker and pause/detail screen lists all current costs. End screen shows final creature, tradeoffs and discoveries. No mandatory ad or premium bypass to remove a drawback.

## 7. Example build directions

- Biological Gatling: Spit Gland + Eyeball Overdose; slower projectile-heavy kiting, use ordinary movement upgrades if available.
- Absolute Slap Unit: Slappy Arm + Absolute Unit; deliberate close-range positioning, large health buffer but worse escape options.
- Shock Bubble Disaster: Bubble Gut + Bad Wiring -> Shock Bubbles + Badly Overcharged; faster eligible attacks, lower health; verify fusion tags and actual cadence.
- Stable survivor: independent weapons and normal passives; no unstable choices, reliable movement and health.

Ordinary upgrades may mitigate drawbacks through the disclosed stat formula; this is intended. Opposing unstable mutations are initially excluded by conflict group. Do not require unstable mutations for unlocks that gate essential gameplay.

## 8. Acceptance proposals

Check offer eligibility and fallback; decline/resume; exactly-once acceptance; no duplicate IDs or conflicts; correct combined modifier order; health fraction preservation; no negative or invalid stats; no cost bypass through fusion; stable hitbox and readable silhouette; no false descriptions; playable no-unstable route; useful risk-reward for each candidate; bounded projectile/effect density; narrow-screen readability. Measure pick/decline rate, death causes, win rate by build, time of acquisition, actual movement/attack stats and whether players understand the cost. No actual tests or metrics yet.

Open decisions: exact encounter cadence, candidate selection, effect magnitudes, stat caps, conflict catalog, whether future encounters support more than two accepted mutations, and how temporary buffs interact. No production assets or game code created here.

Next: G00.5 — enemy behavior, spawning and boss encounters; preserve fair counterplay for both fast and slow builds.
