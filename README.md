# Cartoon Mutant Survivor

**Working title:** Mutation Mayhem (not cleared for commercial use)  
**Milestone:** G00 — concept and art direction  
**Status:** Pre-production. No game implementation or engine commitment yet.

## Product vision

A colorful, weird-cute survivor roguelite for web and mobile. Start as a small mutant, survive escalating hordes, and become a ridiculous biological weapon through choices made during each run. The commercial goal is a low-cost solo-developed game with optional future monetization; revenue is not guaranteed.

## Agreed direction

- Genre: survivor roguelite, not a gate runner.
- Three signature pillars: adaptive physical evolution, ability fusion, and power at a price.
- Art: cartoon mutants, informed by the creator's supplied retro, hand-drawn mutant reference. Avoid medieval RPG/D&D aesthetics.
- Current work: concept and design first. Do not begin production implementation until the core design is reviewed.

## Proposed art direction

Organic irregular silhouettes, asymmetry, rounded masses, exaggerated mouths and eyes, floppy appendages, dark uneven outlines, flat color with limited highlights, expressive faces and elastic movement. Weird-cute rather than realistic gore. Character sprites should remain readable at small mobile sizes.

Suggested palette (not sampled or finalized): coral #F27D63, red #CE494C, teal #57B6A2, peach #F1B69B, cream #F6E8CC, ink #38413B. Use contrasting enemy telegraphs, neutral arena backgrounds, and brighter combat accents. Do not rely on hue alone to communicate attacks or status.

The supplied image is inspiration, not a production asset. Its ownership/license has not been verified; do not copy its distinctive character designs, trace it, or publish it in this public repository. Create original silhouettes, proportions, facial features and artwork. Keep source and licensing records for any third-party or generated production assets.

### Original concept candidates (proposed)

| Creature | Silhouette | Starting identity |
|---|---|---|
| Nib | Pear-shaped body, two uneven eye stalks, tiny feet | Basic spit projectile |
| Grumble | Squat bean with a wide jaw and little flipper arms | Short-range bite pulse |
| Wob | Droplet body with a single large eye and springy tail | Bouncing goo shot |
| Tangle | Soft triangular head, three curling limbs | Sweeping limb attack |
| Puff | Inflatable round body, tiny ears and vent-like cheeks | Slow expanding bubble |

Prototype with one creature first. Additional origins are candidates, not launch commitments.

### Modular mutation grammar

Use a small set of attachment regions: head, mouth, sides, back, underside, skin and aura. Mutation changes should affect visible anatomy as well as gameplay. Preserve a recognizable base silhouette and a clear player marker. Avoid visual clutter, mismatched art style, or collision changes that are not communicated. For overlapping mutations, prioritize the most significant visible features; never silently remove their gameplay effects. Use squash/stretch, bounce, recoil and secondary appendage motion instead of expensive bespoke animation for every combination.

## Core design pillars

1. **Adaptive evolution:** Upgrades alter both body and combat behavior. A build should be recognizable from its appearance.
2. **Ability fusion:** Compatible abilities unlock meaningful new behavior rather than only higher numbers. Explicit, discoverable recipes first; do not promise arbitrary combinations.
3. **Power at a price:** Optional unstable mutations offer a substantial benefit and a clearly disclosed cost. Costs should encourage a different playstyle, not create unavoidable failure.

Example connections: extra mouths add spit projectiles; a bubble gland plus electric antenna produces shock bubbles; an inflated body increases area control but reduces mobility. These are design hypotheses, not balanced mechanics.

## Core loop (proposed)

Move and dodge -> auto-attack -> collect XP -> choose a mutation -> discover synergies/fusions -> confront stronger enemies -> survive or die -> inspect final form and discoveries -> start another run.

Controls: one-handed touch movement and desktop keyboard/mouse support. Initial perspective: top-down with a slight front-facing view. Suggested run length: 10 minutes, subject to playtesting. Upgrades pause the action in solo play.

## Design boundaries

- No multiplayer, accounts, mandatory ads, cloud services or elaborate inventory in the first gameplay prototype.
- Avoid fixed fantasy classes, mandatory tradeoffs, hidden stat penalties, and random unavoidable deaths.
- Avoid implementing every conceivable fusion. Test a handful of explicit recipes and stable interactions first.
- Keep all numerical balance examples provisional.
- No external reference art committed without documented rights.

## Next design milestones

- G00.1: original creature silhouettes, attachment regions, palette and small-screen readability study.
- G00.2: combat feel, upgrade selection and mutation rules.
- G00.3: ability families, fusion rules and unstable mutation design.
- G00.4: enemy ecosystem, bosses and run pacing.
- G00.5: progression, UI, fair monetization and MVP feasibility.
- G01: prototype only after the concept is reviewed.

## Open decisions

Final title, exact world setting (laboratory, ecosystem or other), initial creature, camera/framing, portrait vs adaptive layout, ability catalog, run duration, art production workflow, and engine. The design choices above marked proposed are not owner-approved commitments. No runtime or gameplay tests have been performed.
