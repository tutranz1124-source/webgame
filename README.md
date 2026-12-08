# Cartoon Mutant Survivor

**Working title:** Mutation Mayhem (not cleared for commercial use)  
**Milestone:** G00.10 — consolidated pre-production draft  
**Status:** Design drafted; G01 feasibility and owner review pending. No game implementation or final engine commitment yet.

## Product vision

A colorful, weird-cute survivor roguelite for web and mobile. Start as a small mutant, survive escalating hordes, and become a ridiculous biological weapon through choices made during each run. The commercial goal is a low-cost solo-developed game with optional future monetization; revenue is not guaranteed.

## Agreed direction

- Genre: survivor roguelite, not a gate runner.
- Three signature pillars: adaptive physical evolution, ability fusion, and power at a price.
- Art: cartoon mutants, informed by the creator's supplied retro, hand-drawn mutant reference. Avoid medieval RPG/D&D aesthetics.
- Current work: concept and design first. Do not begin production implementation until the core design is reviewed.

## Proposed art direction

Richly illustrated organic silhouettes, overlapping anatomical masses, asymmetry, exaggerated mouths and eyes, floppy appendages, uneven dark ink, folds, creases, subtle print texture, expressive faces and elastic movement. Detailed original artwork must appear in actual gameplay, not merely concept sheets or menus. Earlier geometric mockups are wireframes only. Weird-cute rather than realistic gore. Character sprites should remain readable at small mobile sizes.

Suggested palette (not sampled or finalized): coral #F27D63, red #CE494C, teal #57B6A2, peach #F1B69B, cream #F6E8CC, ink #38413B. Use contrasting enemy telegraphs, neutral arena backgrounds, and brighter combat accents. Do not rely on hue alone to communicate attacks or status.

The supplied image is inspiration, not a production asset. Its ownership/license has not been verified; do not copy its distinctive character designs, trace it, or publish it in this public repository. Create original silhouettes, proportions, facial features and artwork. Keep source and licensing records for any third-party or generated production assets.

### Original concept candidates (proposed)

| Creature | Silhouette | Starting identity |
|---|---|---|
| Nib | Pear-shaped body, two uneven eye stalks, tiny feet | Basic spit projectile |
| Grumble | Squat bean with a wide jaw and little flipper arms | Slappy Arm — melee sweep |
| Wob | Droplet body with a single large eye and springy tail | Bubble Gut — area control |
| Tangle | Soft triangular head, three curling limbs | Tentacle Sweep (future) |
| Puff | Inflatable round body, tiny ears and vent-like cheeks | Belly Blast (future) |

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

## Design documentation

The [master GDD and technical feasibility review](docs/G00_10_MASTER_GDD_AND_TECHNICAL_FEASIBILITY.md) is the consolidated proposed baseline; earlier drafts remain supporting references.

| Milestone | Document |
|---|---|
| G00.1B | [Character and environment art bible](docs/G00_1B_ART_AND_ENVIRONMENT_BIBLE.md) |
| G00.2 | [Core combat and mutation mechanics](docs/G00_2_CORE_COMBAT_AND_MUTATION_MECHANICS.md) |
| G00.3 | [Fusion and in-game visual direction](docs/G00_3_FUSION_AND_INGAME_VISUAL_DIRECTION.md) |
| G00.4 | [Power at a Price](docs/G00_4_POWER_AT_A_PRICE.md) |
| G00.5 | [Enemy ecosystem and boss mechanics](docs/G00_5_ENEMY_ECOSYSTEM_AND_BOSS_MECHANICS.md) |
| G00.6 | [Detailed map and environment design](docs/G00_6_DETAILED_MAP_AND_ENVIRONMENT_DESIGN.md) |
| G00.7 | [Permanent progression and replayability](docs/G00_7_PERMANENT_PROGRESSION_AND_REPLAYABILITY.md) |
| G00.8 | [UX/UI and in-game interface](docs/G00_8_UX_UI_AND_INGAME_INTERFACE.md) |
| G00.9 | [Economy and monetization](docs/G00_9_ECONOMY_AND_MONETIZATION.md) |
| G00.10 | [Master GDD and technical feasibility](docs/G00_10_MASTER_GDD_AND_TECHNICAL_FEASIBILITY.md) |

## Next milestone

G01.0 — reversible browser feasibility spike after owner design review. Candidate stack: Phaser + TypeScript + Vite. Validate toolchain, browser boot, input, pause, viewport and mobile rendering before adoption. G01.1 requires a coherent detailed original in-game art slice, not just a playable geometric graybox.

## Open decisions

Commercial title clearance, final engine/version, original art workflow and rights, measured device performance budgets, exact balance, launch scope, portal terms, and Vietnam payout/tax feasibility remain open. Design quantities are proposals. No runtime, asset production or playtesting completed; no monetization or release approval.
