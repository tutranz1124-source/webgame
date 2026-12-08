# G00.6 — Detailed map design and environmental gameplay

Status: pre-production draft. Builds on G00.1B art bible, G00.2 combat, G00.3 in-game visual refinement, G00.4 unstable mutations and G00.5 encounter director. The user selected cartoon mutants and detailed goofy hand-drawn environments. Specific dimensions, map layout, hazard timing, interactions and scope below are proposals. No game implementation or production artwork.

## 1. Map strategy

Handcrafted, bounded scrolling arenas with curated landmarks and randomized encounters/selected prop variations. Avoid fully random floor geometry initially: it harms illustrated composition, complicates safe routes, and increases production and test costs. All maps share gameplay primitives but have distinctive scenery, enemy families and one signature hazard. Only The Oops Lab is in the first visual/gameplay slice; Goo Drain Junction and Fungal Funhouse are expansion concepts.

The in-game aesthetic follows G00.3: richly inked irregular shapes, organic machinery, layered coral/teal mutant anatomy, textured painted tiles, expressive props, retro muted palette with vivid combat effects. The prior layout schematics are not production art quality targets. Original assets only; supplied references are not cleared for publication or tracing.

## 2. The Oops Lab — layout brief

Use a single connected rectangular-ish movement area with rounded irregular visual boundaries. Broad central floor and connected perimeter routes, no mandatory narrow corridors, no locked doors during combat. Place dense illustrative scenery at perimeter and selected low-profile landmarks rather than creating a maze. Proposed zones:
- North: Portal Chamber, large swirling portal as decorative landmark and candidate announced spawn source.
- Northwest: Containment Zone, glass tubes, goofy creatures, wobbly valves.
- Northeast: Control Room, bent consoles, expressive monitors, tangled wires.
- Southwest: Supply Area, living vending machine, discarded test tubes; optional recovery pickup site.
- Southeast: Mutation Lab, organic reactor, candidate Definitely Safe Machine location.
- Center: open starting and primary combat area, painted floor with quiet stains and cracks.
- Perimeter: candidate emergence points and optional pipe leak anchors. A visual portal does not itself imply danger; active spawn state has its own warning.

Proposed graybox sizing in logical world units (not pixels/assets): world 1200 x 1200, player collision radius 12, base movement 150 units/sec, initial camera vertical span about 420 units. These are independent of renderer, illustrative starting values for testing only. A center-to-edge trip takes about four seconds unobstructed at baseline, and diagonal travel is normalized. Compare smaller 900 and larger 1500 maps before deciding. Reserve clear central floor, keep candidate spawn/interaction anchors outside solid geometry and avoid mandatory traversal for rewards. Test perimeter visibility and actual enemy pressure rather than assume the dimensions work.

## 3. Camera, input and mobile framing

Top-down simulation plane, slight three-quarter sprite presentation, no true perspective-dependent collision. Camera follows player with gentle smoothing and clamps to map boundaries; reduce smoothing/shake via settings. Same world and combat rules across screens; portrait view may need a camera zoom policy or a common minimum visibility envelope. Do not stretch sprites or grant off-screen attacks to enemies solely due to viewport. Choose zoom by playtesting narrow phones: compare player sprite at 48/64/96 screen pixels per G00.3, measure visibility and safe warning distances at slow movement speed. Keep HUD outside critical movement/attack indicators and touch controls within safe areas; do not hide telegraphs under HUD or joystick. Camera clamp at corners must preserve player and actionable threats on screen; use edge indicators for relevant off-screen spawn/interaction events. Orientation change, focus loss and pause must not teleport entities or advance hazards.

## 4. Environment layers and collision

Separate: background/floor -> static decals -> ground hazard fill -> shadows -> y-sorted actors and props -> foreground occlusion handling -> player/enemy attacks and legible telegraph boundaries -> HUD. Draw danger outlines over potentially obscuring art as necessary. Stable world-space anchors, consistent scale, actor feet as sort point, collision footprints independent of decorative overhang. Foreground tall props fade or cut away when player or threat would be hidden. No collision on visual pipe extensions or decorative tentacles unless explicitly solid and readable. Use simple shapes; avoid complex mesh colliders in prototype. Distinguish solid props via visible bases/shadows/edge marks; never make decorative stains dangerous without a telegraph. Test all walkable regions connected, safe escape routes from ordinary legal positions, no inaccessible XP/health drops, no spawn through walls. Actor/prop/hazard collisions share simulation geometry; art layers may not change it.

## 5. Map interactions

| Element | Default behavior | Active behavior |
|---|---|---|
| Tank / blinking monitor | Decorative idle animation | None in initial slice |
| Portal / drain | Decorative | Spawn warning -> emerge -> recover, director-owned capacity |
| Leaky pipe | Harmless dripping | Optional temporary hazard using the hazard state contract |
| Definitely Safe Machine | Dormant animated prop | One optional G00.4 encounter, explicit interact, pause choice, consume once |
| Vending machine | Funny idle prop | Optional once-per-run recovery site; deferred until core combat validated |
| Floor signs / lab junk | Flavor | No collision or effects unless visually identified |

Do not scatter mandatory interaction buttons everywhere. Normal movement remains one-thumb; an explicit contextual interact control or keyboard prompt appears only near an available encounter. No auto-acceptance. Interacting with machine cannot create unsafe resume position; allow encounter scheduling with a breather and ensure active hazard is not underneath. Ignore/decline keeps run viable. Pickups, offers and interaction state persist within a run across pause/resume; no reward duplication. Recovery is finite, not infinitely farmable. Proposed vending recovery 20% max HP once per run, capped at missing health; no paid requirement, no need in first slice. If used at full HP, preserve availability or disable activation.

## 6. Environmental hazard contract

Dormant -> warning -> active -> recovery -> dormant/expired. Active simulation time only. Predeclare shape, target location, windup, duration, tick cadence, damage/slow, source, overlap group, cooldown. Ground indicators match actual hit geometry; do not rely on hue alone. Proposed first pipe event: 1.5s warning, 3s active, 2s visual recovery, 1 active ordinary map zone at a time, bounded slow or low periodic damage. These values are untested; compute minimum warning using distance to nearest reachable safe boundary / lowest legal player movement speed + input/visibility margin. For example, 120 units escape distance at 105 units/s needs ~1.14s movement before margin; a 1.5s warning could be insufficient with obstacles. Validate all placements and avoid trapping players between hazard, walls and boss attacks. Do not introduce slowdown before warning or secretly extend hitbox. Avoid spawning active hazards under player without feasible escape. Schedule hazard introduction separately from new enemy type and elite. Boss phase suppresses ordinary hazards unless director explicitly reserves a compatible safe pattern; boss-created hazards have a distinct source and shared concurrency limits. No hidden map resistance requirement or damage from decorative goo.

## 7. Controlled variation and pacing

Use authored anchor sets and deterministic seeded selection for eligible cosmetic props, spawn groups, hazard anchors and optional machine location. Maintain separate gameplay and cosmetic random streams; changing art detail must not change encounter selection. Do not randomize walkable geometry in first arena. Record seed and relevant gameplay config version for reproduction; exact deterministic replay is not promised. Use G00.5 budgets/caps, no spawn backlog dump, visible emergence warnings and valid positions. Begin with stable layout and one hazard family, add variety only after clarity and balance. Illustrative pacing: minutes 0–2 quiet onboarding; 2–4 teach new enemy behavior; 4–6 one optional machine and separate elite/hazard windows; 6–8 mixed pressure; 8+ boss encounter suppresses normal escalation. Timer and all hazard states pause with upgrades/focus loss.

## 8. Future map identities

| Map | Floor and landmark identity | Signature gameplay | Boss |
|---|---|---|---|
| Goo Drain Junction | Muted blue-green floor, crooked pipes, oversized talking drains, external goo channels, junk piles | Clearly marked expanding/retracting pools; preserve multiple routes, no forced narrow bridges | The Drain Brain |
| Fungal Funhouse | Muted lavender/earth floor, giant expressive mushrooms, pulsing spore pods, crooked roots | Bounded expanding fungal colonies that expire; no unbounded spread or required elemental resistance | The Big Fun Guy |

Reuse collision, hazards, interactables, encounter director and visual layers. Change actual illustration, silhouette, landmarks and enemy composition rather than recolor the same map. No new map requires a specific weapon/fusion to win.

## 9. Asset plan and production quality gates

First environment art slice: one seamless illustrated floor family (base + alternate crack/stain tiles), irregular wall/border pieces including corners, portal landmark, containment tank, pipe/valve kit, console, optional reactor, one hazard warning/active/recovery sequence and small decorative decals. One coherent gameplay composition with original detailed player at early/fused state, three enemy silhouettes, readable attacks, XP and themed HUD. Static painted art can be layered and cached; animate small expressive features (eyes, bubbles, portal swirl, valve wobble) rather than every pixel of every prop. Avoid excessive repeated texture patterns, generated inconsistent perspective, baked-in HUD or baked-in characters. Distinguish decorative visual scale from collider footprints. Keep provenance and editable source masters; no unauthorized reference uploads. Atlas/texture size, render batching and memory budgets depend on selected engine and measured target devices; do not promise frame rate before tests.

Review at desktop 16:9 and mobile portrait 9:16 including small phone and safe-area constraints. Test baseline and slow mutation builds, narrow viewport, corner camera, high enemy/VFX density, reduced motion/effects, color-vision variation, foreground occlusion, no hidden geometry, all warning phases and pause/resume. Verify camera changes don't change simulation, avoid unreachable pickups, ensure no duplicate interactions, and ensure no hazard overlaps create unavoidable damage. Use planned frame-time/memory measurements once a prototype exists. All reviews are future acceptance work, not completed.

## 10. Scope / open decisions

First playable slice: one authored Lab map, fixed layout, two basic enemy behaviors initially, simple perimeter props, one hazard after movement/combat validation, optional unstable machine only after its rules are implemented. No procedural dungeon, doors, quests, minimap, complex destructible environment, map-specific progression or expansion maps yet. Map size, camera zoom, prop solidity, actual hazard values, interaction timing, release map count and production art pipeline are open. No game code, production assets, actual runtime screen or performance testing in this milestone.

Next: G00.7 — permanent progression, discovery codex, character origins, unlock conditions and replayability without mandatory stat grind.
