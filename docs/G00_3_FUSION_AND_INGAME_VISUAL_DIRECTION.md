# G00.3 — Ability fusion and in-game visual refinement

Status: pre-production draft. This extends G00.2 and refines the visual standard in G00.1B. The owner clarified that the desired increase in art richness applies to the actual in-game sprites, environments, combat effects and presentation, not just character concept sheets. No engine or playable game exists in the repository at this milestone.

## 1. In-game visual standard (priority clarification)

The supplied mutant references establish an illustrative target: organic, layered cartoon anatomy, uneven dark ink outlines, fleshy coral/peach lobes, contrasting teal limbs, funny half-lidded eyes and irregular mouths, folds, creases, vents, drips and subtle print-like texture. Use original designs; do not trace or publish the supplied references without rights. The earlier simple geometric vector mockups are layout studies only, not the art quality target.

The arena should resemble a richly illustrated goofy sci-fi cartoon that has become playable: angled top-down/three-quarter characters, crooked pipes and organic machines, wobbling tanks, expressive monitors, a swirling portal, textured painted floor tiles and playful warning signs. Render detail at runtime, not only on splash art or selection portraits. Avoid generic flat circles, stock emoji/primitive characters, sterile grid floors and conventional fantasy equipment as the final presentation.

- Character art: strong outer silhouette, secondary overlapping anatomical masses, tertiary wrinkles/pores/highlights where size allows. Mutations alter silhouette and visible anatomy; a fused body part should read as one organic structure, not disconnected icons floating over a blob.
- Common enemies: distinct shapes and expressions with lighter internal detail; bosses/elite sprites use richer anatomy. Do not make every creature coral or equally visually dominant.
- Environment: richer floor art with sparse hand-drawn cracks, stains and tiles; detailed animated props near edges and safe landmarks. Keep play lanes relatively quiet and low contrast. Distinguish collision and active danger from decoration.
- VFX: inked goo droplets, elastic shock bubbles, irregular electric arcs, cartoon impact bursts, short splatters; no generic uniform neon circles except where a readable danger boundary is needed.
- HUD: chunky illustrated frames, expressive mutation icons, readable timer/health/XP, unobtrusive layout. No excessive decorative chrome in combat; large touch targets and precise numeric upgrade descriptions.
- Camera: propose consistent top-down gameplay plane with slight three-quarter sprite presentation. Do not use the reference's side-on room composition as the movement plane. Mobile portrait and desktop landscape compositions must both be reviewed.

Proposed visual size studies (not final asset sizes): compare player at 48, 64 and 96 screen pixels on representative viewports; use smaller normal enemies with strong silhouettes. Create detailed masters and derive gameplay-sized variants, not unrelated concept art. Fine detail can simplify at distance while maintaining outline, anatomy and palette. Keep decorative appendages separate from hitboxes and preserve danger telegraphs under VFX. Review dense late-run scenes, small phone readability, reduced effects and color-vision differences before approving art. A mock screenshot is a visual target, not evidence of engine implementation.

### Vertical slice visual deliverables

One coherent in-game screen composition for The Oops Lab; one original detailed starting mutant; visible early and fused forms using shared anatomy; three common enemy designs; environment floor/walls and a few detailed props; goo, bubble, electric and impact effects; a minimal themed HUD. Test these in the same composition rather than judging isolated character sheets. Do not scope full map or character catalog until the visual slice is reviewed.

## 2. Fusion design

Fusion combines two owned biological weapons into one integrated mutation. The result should change both attack behavior and anatomy. It should not simply rename or recolor an attack.

Proposed initial rule: both source weapons reach rank 3 or higher, fusion is offered as an optional legal level-up choice, and the player explicitly accepts. Remove both inputs and their independent attack sources atomically; add the fused weapon, release one active slot, preserve unrelated passives and unstable effects. A duplicate fusion cannot be acquired while already owned. Declining preserves both input weapons and future eligibility. No fusion of already-fused weapons in first prototype; no forced replacement.

Rank transfer proposal: fused starting rank = min(3, 1 + min(source ranks) - 3 + floor((max(source ranks) - min(source ranks))/2)), for ranks 3–5. This gives (3,3)=1, (3,4)=1, (3,5)=2, (4,4)=2, (4,5)=2, (5,5)=3. The formula is provisional and intentionally favors investing in both sources; a simpler fixed lookup table is equivalent and may be easier to communicate. Preview the exact rank and behavior before acceptance. Fused rank cap 5 proposed; no hidden rank refund or carry-over. Source ranks, acquisition, and discovery history remain in the end-of-run report. Evaluate whether lost investment discourages fusion.

## 3. Candidate recipes

| Inputs | Output | Behavior | Visible anatomy |
|---|---|---|---|
| Bubble Gut + Bad Wiring | Shock Bubbles | Drifting bubbles pop on contact and emit limited chain discharge | Swollen translucent belly sacs with electrical antennae and little arcs |
| Spit Gland + Slappy Arm | Slobber Slapper | Sweeping limb ejects a fan of goo at its tip | Oversized bendy limb ending in an expressive mouth-like nozzle |
| Spit Gland + Bubble Gut | Acid Pop | Goo-filled bubbles burst into a bounded splash | Bulbous cheek sacs connected to drooling mouth |
| Slappy Arm + Bad Wiring | The Shocking Handshake | Sweeps trigger limited electrical arcs on hit | Lumpy elongated arm with charged nodules |
| Eyeball Beam + Bad Wiring | Eye of the Storm | Beam hits may arc to nearby targets | Multiple irregular eyes connected by fleshy conductive ridges |
| Funky Fungus + Acid Leak | Walking Biohazard | Trail periodically grows short-lived spore patches | Fungal back lobes and dripping underside |

Only Shock Bubbles is the initial implementation candidate; others remain design proposals. Each recipe is unordered with explicit input IDs, ranks, result definition and visual anatomy recipe. No implied arbitrary all-pairs fusion. Existing weapon combinations remain useful even without fusion.

## 4. Synergy versus fusion

Synergy is two independent weapons interacting without consuming slots: e.g. a goo trail groups slowed enemies for lightning, if the slow upgrade exists. Fusion is explicit replacement, with one new source and a different behavior. Keep both paths valuable. Do not advertise interactions unless the actual combat system supports them. Unstable mutations may interact with both, but retain their disclosed costs.

## 5. Combat and visual correctness

Shock Bubbles candidate: bubble lifetime and spawn limits; pop on contact or expiry according to explicit rule; pop generates bounded splash and chains to a limited number of valid targets; no repeated target in the same chain; no self-triggering chain recursion. Define whether direct and splash hits can affect the same target, proc eligibility and status refresh. Establish readable charge and pop stages through animation, silhouettes and sound; keep enemy telegraphs visible. Fused attacks should have a distinct silhouette and sound, not merely a bigger particle count. All exact damage, rates, ranks, caps and ranges are adjustable balancing proposals. Never silently cap gameplay damage because the rendering budget is exceeded.

## 6. Choice UX and discovery

A fusion choice card shows input icons and ranks, new organic body-part illustration, resulting behavior, freed slot, starting fused rank, and any changed attack coverage. Provide a cancel/decline choice. Discoveries unlock a codex entry only after actual acquisition; offer hints for undiscovered recipes rather than forcing paid discovery. End-of-run summary shows final mutant and discovered recipes. Avoid presenting unusable or duplicate options.

## 7. Review / open decisions

Design review: can players distinguish a basic, ranked, and fused weapon visually in motion? Is the fusion understandable without a guide? Does retaining two independent weapons remain viable? Can repeated effects avoid uncontrolled recursion? Are high-density mobile scenes readable? Validate exact rank transfer, fusion availability timing, slot limits and tradeoffs in playtests.

No source game, generated production asset, actual screenshot, engine test, visual readability test or license verification completed. Next milestone: G00.4 — Power at a Price. Keep the richer in-game art standard in all subsequent mockups and implementation acceptance criteria.
