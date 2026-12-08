# G00.1B — Character and Environment Art Bible

Status: pre-production design draft. Continues README.md; no engine selection or production implementation. The creator has selected survivor roguelite, cartoon mutants, adaptive evolution, ability fusion, power at a price, and goofy hand-drawn environments. All specific names, map mechanics, pacing, palette values, and release scope below are proposals.

## 1. World and tone

A weird-cute biological disaster universe: escaped experiments, crooked machines, biological machinery, toxic runoff, strange ecosystems, and absurd scientific humor. The maps should feel as if they belong to the same cartoon world, without limiting future maps to laboratories. Avoid medieval RPG visual language, realistic gore, sterile realistic sci-fi, and uniformly dark environments.

Use the creator's two reference images as mood and style guidance only: retro organic cartoon mutants and a colorful, cluttered laboratory with a swirling portal. Neither source's license/ownership is verified. Do not publish, trace or copy distinctive designs from those images. Create original artwork and document rights/provenance for production assets.

## 2. Art grammar

| Layer | Shape / color / motion |
|---|---|
| Player | Rounded asymmetric mass, expressive eyes and mouth, contrasting outline, small player marker; preserve a clear silhouette during evolution |
| Common enemies | One strongly recognizable silhouette and one characteristic motion per family; simpler detail than player |
| Elites/bosses | Oversized recognizable anatomy, readable attack windups, exaggerated reaction animation |
| Floor | Broad low-contrast color fields, irregular tile seams, sparse stains; quiet under combat |
| Walls/props | Bent pipes, fleshy machinery, dumb faces, tanks, valves, hand-lettered signs; denser detail near edges |
| Decorative animation | Wobble, breathing, blinking, bubbling and small idle loops; no fake attack telegraphs |
| Attacks/hazards | High contrast, clear boundary or direction, windup and impact cues; no reliance on hue alone |
| UI | Rounded uneven frames, chunky legible type, handwritten style only for decorative labels; gameplay numbers and descriptions prioritize legibility |

Proposed palette: ink #38413B, coral #F27D63, red #CE494C, teal #57B6A2, peach #F1B69B, cream #F6E8CC, acid #A9D83E, purple #8C668E. Colors are suggested, not sampled or validated. Distinguish player projectiles, enemy attacks, pickups, and environmental hazards using outline, shape and motion as well as color. Reduced-effects option should retain telegraphs.

### Mutation attachment rules

Head/eyes, mouth, sides/arms, back, underside/legs, skin, aura. Each important physical mutation should produce an identifiable change; overlapping features use deliberate priority or compact visual forms without losing gameplay effects. Keep the player's collision shape stable by default, communicate any explicit size/hitbox tradeoff, and never infer hitbox from decorative tentacles. Layer order and attachment regions should be defined per original base silhouette. Start with one base body and a few interchangeable parts, not exhaustive combinations. Use squash/stretch, recoil, secondary appendage motion, blinks and exaggerated expressions.

## 3. Proposed map lineup

| Arena | Palette identity | Enemy ecosystem | Signature hazard | Boss |
|---|---|---|---|---|
| The Oops Lab | Muted green floor, purple walls, coral/teal machinery, acid accents | Escaped experiments, tiny malfunctioning lab devices | Announced pipe leaks and machine bursts | Professor Blunder |
| Goo Drain Junction | Muted blue-green floor, mossy pipes, mustard highlights | Slimes, drain crawlers, scavengers | Expanding/retracting telegraphed goo pools | The Drain Brain |
| Fungal Funhouse | Muted lavender/earth floor, coral and orange fungi | Sporelings, cap runners, living plants | Clearly bounded fungal colonies | The Big Fun Guy |

Only The Oops Lab is recommended for the earliest playable prototype; the other two are expansion concepts. Maps share a combat engine and asset grammar. No map-specific build is required to win.

### 3.1 The Oops Lab

Premise: science was attempted. A portal backdrop, bubbling tanks, crooked monitors, leaking pipes, warning lights, living vending machine, discarded test tubes, and reactor props. Keep high-detail decoration near the edges and broad movement routes open. Environmental hazards have a distinct windup, active boundary and recovery state. Harmless props must not imitate danger markers.

Enemy family:
- Test Subject 404: round escaped blob; basic chaser; wobbly approach.
- Beaker Biter: squat wide-jawed creature; pauses then lunges along a visible direction.
- Panic Button: jittering small lab device; announces a short radial burst.
- Eyeball Intern: tall eye stalk creature; stationary windup, aimed ranged shot.
- Containment Reject (elite): large lumpy specimen; slow, telegraphed slam.

Boss: Professor Blunder, a giant swollen lab mutant fused with an absurd machine. Three proposed phases: telegraphed arm sweeps; temporary machine malfunction zones; final mixed attack patterns with clear recovery windows. Do not introduce unavoidable arena-wide damage. No boss immunity or mandatory weapon recipe.

### 3.2 Goo Drain Junction

Premise: the lab flushed its problems away and they grew teeth. Crooked pipes, drain faces, animated harmless bubbles, odd refuse, slime tanks, and goo channels beyond playable boundaries. Keep passable floor distinguishable from hazardous pools.

Enemy family:
- Gloop: slow splitting slime; limited offspring depth/count.
- Pipe Peeker: worm creature emerging from a visibly marked drain.
- Sticky Feet: short-legged goo runner; leaves a temporary, clearly marked slow trail.
- Burp Fish: waddling mutant that spits a directional bubble.
- Fatberg Fred (elite): chunky trash mutant; pushes forward after a windup.

Boss: The Drain Brain, a huge slime with a brain-like mass and too many mouths. Telegraph pool placement, split briefly into bounded smaller threats, then reassemble. Keep multiple safe routes around pools.

### 3.3 Fungal Funhouse

Premise: the mushrooms have started running the facility. Giant caps, blinking fungal growth, crooked roots, spore pods, living vents, and goofy plant faces. Decorate with lower contrast mushrooms; only active colony zones use the dangerous outline.

Enemy family:
- Sporeling: basic small bouncing chaser.
- Cap Racer: fast mushroom with a visible sprint windup.
- Puffball: slow creature releasing a short-lived, bounded cloud.
- Root Noodle: emerging root attacker with ground telegraph.
- Moldy Maurice (elite): armored-looking large fungus with a readable slam; no required elemental counter.

Boss: The Big Fun Guy, an enormous mushroom with a grumpy face and flailing roots. Telegraph spore bursts, summon limited offspring and temporarily create colonies; preserve escape gaps and cap simultaneous hazards.

## 4. Arena composition and hazard rules

Use a top-down movement plane with slight frontal sprite presentation; camera/framing remains open. Separate non-colliding decoration, clearly solid props, pickups, actors, effects, and HUD. Place major scenery near borders, use subtle floor landmarks for orientation, and avoid narrow chokepoints in the first arena. No decorative collision surprises, unavoidable spawn overlaps or hazards hidden by foreground art. Enemy spawns need safe distance and appropriate warning when appearing inside the camera view. Hazards should be bounded, temporary, limited in overlap and nonessential to winning. Start with one optional hazard family per map.

Suggested encounter pacing for a 10-minute prototype: 0–2 min onboarding; 2–4 min introduce a new enemy behavior; 4–6 min first elite and hazard; 6–8 min mixed pressure; 8–10 min boss encounter. Exact timing, encounter sizes and boss transition require playtests. Consider ending normal spawn escalation at boss entry, rather than demanding simultaneous maximum horde and boss difficulty.

## 5. Tie maps to signature pillars

Environmental opportunities may reward a risky mutation choice or provide a fusion opportunity, but must be optional and must not gate a viable build. Example: malfunctioning mutation reactor offers one clearly disclosed unstable upgrade with a decline option. Map-specific enemies pressure different movement/targeting habits; no mandatory elemental counters. Hazard resistance may alter playstyle, but environmental hazards must remain understandable without it. Mutations and discoveries should remain useful across maps.

## 6. Production asset plan and readability review

For a first art vertical slice: one original player base, idle/move/recoil animation, three visible mutation parts, three normal enemy silhouettes, one elite, a floor tile set, wall/border art, a portal, two tank/pipe props, one hazard telegraph and three distinguishable VFX types. Boss art and other maps follow once composition is proven. Prefer reusable layers/variants over bespoke full-character sheets for every mutation.

Review at desktop and small mobile dimensions, with representative late-run enemy density, overlapping attacks, reduced effects and color-vision simulations. Verify that the player, threatening areas, XP, solid obstacles and enemy attacks remain identifiable. Verify safe movement paths and legible upgrade tradeoffs. These are planned acceptance checks, not completed tests.

## 7. Next step

G00.2 — define core combat feel, movement, upgrade selection, mutation slot/attachment rules, run pacing and collision principles. Continue pre-production. Do not start implementing the engine until the core design is reviewed.

Open decisions: final universe name, map order and release scope, fixed versus scrolling arena, portrait/adaptive layout, starting creature, boss art, hazard frequencies, run length, production art workflow and final palette. No production sprites, playtests, license verification or runtime checks have been completed.
